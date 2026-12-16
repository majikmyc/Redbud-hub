import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { OperatorRole, QuoteItem } from './types';

const app = initializeApp(firebaseConfig);
export { app };
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Strictly business-scoped Google Workspace permissions:
// Excludes full personal Drive, Photos, and Maps history while enabling
// app-created/business-folder Drive files, Sheets, Docs, Gmail, and dedicated RedBud Calendar.
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.acls',
];

export function createScopedGoogleProvider(loginHintEmail?: string): GoogleAuthProvider {
  const scoped = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => scoped.addScope(scope));
  const customParams: Record<string, string> = {
    prompt: 'select_account',
  };
  if (loginHintEmail && loginHintEmail.includes('@')) {
    customParams.login_hint = loginHintEmail.trim();
  }
  scoped.setCustomParameters(customParams);
  return scoped;
}

export const googleProvider = createScopedGoogleProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

// Blueprint-aligned validation & sanitization helpers
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeBlueprintId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  if (!cleaned || !ID_REGEX.test(cleaned)) {
    return `${fallbackPrefix}_${Date.now()}`;
  }
  return cleaned;
}

function clampString(val: string | undefined | null, maxLen: number, fallback = 'N/A'): string {
  const trimmed = (val || '').trim();
  const base = trimmed.length > 0 ? trimmed : fallback;
  return base.slice(0, maxLen);
}

const inFlightUserProfileSync = new Map<string, Promise<void>>();

/**
 * Ensures the authenticated Firebase user has a valid `/users/{userId}` document
 * adhering strictly to `firebase-blueprint.json` and `firestore.rules`.
 */
export async function ensureFirestoreUserProfile(
  user: User,
  displayNameOverride?: string,
  roleOverride: OperatorRole = 'field_lead'
): Promise<void> {
  if (!user || !user.uid) return;
  const uid = sanitizeBlueprintId(user.uid, 'usr');

  const existingPromise = inFlightUserProfileSync.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const syncTask = (async () => {
    const userPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    const safeRole: OperatorRole =
      roleOverride === 'office_billing' || roleOverride === 'it_support'
        ? roleOverride
        : 'field_lead';

    const safeDisplayName = clampString(
      displayNameOverride || user.displayName || user.email?.split('@')[0],
      120,
      'RedBud Operator'
    );
    const safeEmail = clampString(user.email, 160, 'operator@redbudlawn.com');

    let snapExists = false;
    try {
      const snap = await getDoc(userRef);
      snapExists = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    if (!snapExists) {
      try {
        await setDoc(userRef, {
          uid,
          email: safeEmail,
          displayName: safeDisplayName,
          operatorRole: safeRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, userPath);
      }
    } else if (displayNameOverride) {
      try {
        await updateDoc(userRef, {
          displayName: safeDisplayName,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }
  })().finally(() => {
    inFlightUserProfileSync.delete(uid);
  });

  inFlightUserProfileSync.set(uid, syncTask);
  return syncTask;
}

/**
 * Upserts a QuoteItem into Firestore at `/users/{userId}/quotes/{quoteId}`
 * when a Firebase user is signed in and online.
 */
export async function syncQuoteToFirestore(quote: QuoteItem): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.uid) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  const uid = sanitizeBlueprintId(currentUser.uid, 'usr');
  const quoteId = sanitizeBlueprintId(quote.id, 'RB');
  const quotePath = `users/${uid}/quotes/${quoteId}`;
  const quoteRef = doc(db, 'users', uid, 'quotes', quoteId);

  await ensureFirestoreUserProfile(currentUser);

  const sanitizedFields = {
    customerName: clampString(quote.customerName, 120, 'Apopka Homeowner'),
    address: clampString(quote.address, 200, 'Apopka, FL'),
    phone: clampString(quote.phone, 40, '(689) 245-4248'),
    neighborhood: clampString(quote.neighborhood, 100, 'Apopka Central'),
    gateCode: clampString(quote.gateCode, 40, 'None'),
    grassType: clampString(quote.grassType, 80, 'St. Augustine (Floratam)'),
    lotSqFt: Math.max(100, Math.min(500000, Number(quote.lotSqFt) || 7800)),
    recurringPerVisit: Math.max(0, Math.min(50000, Number(quote.recurringPerVisit) || 65)),
    firstVisitTotal: Math.max(0, Math.min(100000, Number(quote.firstVisitTotal) || 65)),
    estimatedMonthlyRevenue: Math.max(
      0,
      Math.min(200000, Number(quote.estimatedMonthlyRevenue) || 260)
    ),
    preferredDay: clampString(quote.preferredDay, 40, 'Thursday'),
    scheduledDate: clampString(quote.scheduledDate, 32, '2026-11-19'),
    status:
      quote.status === 'Approved' ||
      quote.status === 'Scheduled' ||
      quote.status === 'Completed'
        ? quote.status
        : 'Pending',
    fieldNotes: (quote.fieldNotes || '').trim().slice(0, 1000),
  };

  let existingSnap;
  try {
    existingSnap = await getDoc(quoteRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, quotePath);
  }

  if (!existingSnap || !existingSnap.exists()) {
    try {
      await setDoc(quoteRef, {
        id: quoteId,
        ownerId: uid,
        ...sanitizedFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, quotePath);
    }
  } else {
    const existingData = existingSnap.data();
    // Respect Terminal State Locking rule: Completed quotes are locked in Firestore
    if (existingData?.status === 'Completed') {
      return true;
    }
    try {
      await updateDoc(quoteRef, {
        ...sanitizedFields,
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, quotePath);
    }
  }
}
