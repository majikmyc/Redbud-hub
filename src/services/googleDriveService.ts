import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from 'firebase/auth';
import { auth, createScopedGoogleProvider, WORKSPACE_SCOPES } from '../firebase';
import { AUTHORIZED_REDBUD_TEAM_EMAILS, COMPANY_WORKSPACE_EMAIL } from '../data/initialData';
import { QuoteItem, ClientProfile, YardCapture } from '../types';

export { auth };

// Strictly business-scoped Google Workspace permissions (no full-drive, photos, or personal calendar scopes)
export const DRIVE_SCOPES = WORKSPACE_SCOPES;

export const REDBUD_WORKSPACE_ROOT_FOLDER = 'RedBud Lawn Maintenance LLC — Business Workspace';
export const REDBUD_WORKSPACE_SUBFOLDERS = {
  backups: 'Field Backups & Captures',
  agreements: 'Customer Agreements & Docs',
  dispatch: 'Dispatch & Route Sheets',
  invoices: 'Invoices & Billing Records',
} as const;

export type RedbudSubfolderKey = keyof typeof REDBUD_WORKSPACE_SUBFOLDERS;

export interface RedbudBusinessHierarchy {
  rootFolderId: string;
  backupsFolderId: string;
  agreementsFolderId: string;
  dispatchFolderId: string;
  invoicesFolderId: string;
}

// In-memory access token cache (MANDATORY: Never stored in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedTokenOwnerEmail: string | null = null;
let cachedHierarchyOwnerEmail: string | null = null;
let cachedHierarchy: RedbudBusinessHierarchy | null = null;
let isSigningIn = false;

export function setInMemoryWorkspaceToken(email: string | null | undefined, token: string | null): void {
  const cleanEmail = (email || '').trim().toLowerCase() || null;
  if (token && cleanEmail) {
    if (cachedTokenOwnerEmail && cachedTokenOwnerEmail !== cleanEmail) {
      cachedHierarchy = null;
      cachedHierarchyOwnerEmail = null;
    }
    cachedAccessToken = token;
    cachedTokenOwnerEmail = cleanEmail;
  } else {
    clearInMemoryWorkspaceToken();
  }
}

export function clearInMemoryWorkspaceToken(): void {
  cachedAccessToken = null;
  cachedTokenOwnerEmail = null;
  cachedHierarchy = null;
  cachedHierarchyOwnerEmail = null;
}

export function getWorkspaceTokenOwnerEmail(): string | null {
  return cachedTokenOwnerEmail;
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      const userEmail = (user.email || '').trim().toLowerCase();
      if (cachedAccessToken && (!cachedTokenOwnerEmail || cachedTokenOwnerEmail === userEmail)) {
        cachedTokenOwnerEmail = userEmail || cachedTokenOwnerEmail;
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // Never leak or reuse a previous user's token across accounts
        clearInMemoryWorkspaceToken();
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      clearInMemoryWorkspaceToken();
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (
  loginHintEmail?: string
): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const provider = createScopedGoogleProvider(loginHintEmail);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Workspace access token from sign-in.');
    }

    setInMemoryWorkspaceToken(result.user.email, credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    console.error('Google Sign-in error:', error);
    const isWebView =
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
          ?.isNativePlatform?.()
      );
    if (
      isWebView ||
      String(error?.code || '') === 'auth/operation-not-supported-in-this-environment' ||
      /disallowed_useragent|webview/i.test(String(error?.message || ''))
    ) {
      throw new Error(
        'Google blocks Workspace OAuth popups inside Android WebViews. Use Chrome PWA install ("Add to Home screen") or configure native Google Auth per ANDROID_APK_BUILD_GUIDE.md.'
      );
    }
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  const currentEmail = (auth.currentUser?.email || '').trim().toLowerCase();
  if (cachedAccessToken && currentEmail && cachedTokenOwnerEmail && cachedTokenOwnerEmail !== currentEmail) {
    // Safety guard: never return another signed-in account's Workspace token
    clearInMemoryWorkspaceToken();
    return null;
  }
  return cachedAccessToken;
};

export const logoutGoogle = async () => {
  clearInMemoryWorkspaceToken();
  await signOut(auth);
};

export interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

function escapeDriveQueryLiteral(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findOrCreateFolder(
  accessToken: string,
  folderName: string,
  parentId?: string,
  description?: string
): Promise<string> {
  const escapedName = escapeDriveQueryLiteral(folderName);
  const parentClause = parentId ? `'${escapeDriveQueryLiteral(parentId)}' in parents and ` : '';
  const query = encodeURIComponent(
    `${parentClause}name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (searchRes.ok) {
    const data = await searchRes.json();
    if (data.files && data.files.length > 0) {
      return data.files[0].id as string;
    }
  }

  const bodyPayload: Record<string, unknown> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
    description:
      description ||
      'Business-only folder for RedBud Lawn Maintenance LLC. Isolated from personal Drive files & photos.',
  };
  if (parentId) {
    bodyPayload.parents = [parentId];
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => createRes.statusText);
    throw new Error(`Failed to create business folder "${folderName}": ${errText}`);
  }

  const created = await createRes.json();
  return created.id as string;
}

/**
 * Resolves (or creates on demand) the business-only folder hierarchy in Google Drive.
 * Only touches RedBud's isolated folder tree; personal Drive folders & Photos remain untouched.
 */
export async function getOrCreateRedBudBusinessHierarchy(
  accessToken: string
): Promise<RedbudBusinessHierarchy> {
  const owner = cachedTokenOwnerEmail || (auth.currentUser?.email || '').trim().toLowerCase() || 'active';
  if (cachedHierarchy && cachedHierarchyOwnerEmail === owner) {
    return cachedHierarchy;
  }

  const rootFolderId = await findOrCreateFolder(
    accessToken,
    REDBUD_WORKSPACE_ROOT_FOLDER,
    undefined,
    'RedBud Lawn Maintenance LLC shared business workspace root. Personal Drive files, Photos, and Maps history are excluded.'
  );

  const [backupsFolderId, agreementsFolderId, dispatchFolderId, invoicesFolderId] =
    await Promise.all([
      findOrCreateFolder(
        accessToken,
        REDBUD_WORKSPACE_SUBFOLDERS.backups,
        rootFolderId,
        'On-demand RedBud field route snapshots and smart-glasses intake backups.'
      ),
      findOrCreateFolder(
        accessToken,
        REDBUD_WORKSPACE_SUBFOLDERS.agreements,
        rootFolderId,
        'RedBud Lawn Maintenance LLC customer proposals and written service agreements.'
      ),
      findOrCreateFolder(
        accessToken,
        REDBUD_WORKSPACE_SUBFOLDERS.dispatch,
        rootFolderId,
        'RedBud Master Dispatch, Customer & Route workbooks.'
      ),
      findOrCreateFolder(
        accessToken,
        REDBUD_WORKSPACE_SUBFOLDERS.invoices,
        rootFolderId,
        'RedBud customer billing and invoice audit exports.'
      ),
    ]);

  cachedHierarchy = {
    rootFolderId,
    backupsFolderId,
    agreementsFolderId,
    dispatchFolderId,
    invoicesFolderId,
  };
  cachedHierarchyOwnerEmail = owner;
  return cachedHierarchy;
}

export async function getBusinessSubfolderId(
  accessToken: string,
  subfolder: RedbudSubfolderKey
): Promise<string> {
  const hierarchy = await getOrCreateRedBudBusinessHierarchy(accessToken);
  switch (subfolder) {
    case 'backups':
      return hierarchy.backupsFolderId;
    case 'agreements':
      return hierarchy.agreementsFolderId;
    case 'dispatch':
      return hierarchy.dispatchFolderId;
    case 'invoices':
      return hierarchy.invoicesFolderId;
  }
}

/**
 * Retrieves or creates the isolated RedBud field backup subfolder inside Business Workspace.
 */
export async function getOrCreateRedBudFolder(accessToken: string): Promise<string> {
  return getBusinessSubfolderId(accessToken, 'backups');
}

/**
 * Explicitly shares a specific RedBud business folder with authorized team emails only.
 * Never grants 'anyone' or 'domain' public access. Caller MUST confirm in React UI first.
 */
export async function shareBusinessFolderWithTeam(
  accessToken: string,
  folderId: string,
  recipientEmails: string[] = AUTHORIZED_REDBUD_TEAM_EMAILS
): Promise<{ sharedWith: string[]; skipped: string[] }> {
  const allowedSet = new Set(AUTHORIZED_REDBUD_TEAM_EMAILS.map((e) => e.toLowerCase()));
  const currentOwner = (cachedTokenOwnerEmail || auth.currentUser?.email || '').trim().toLowerCase();

  const targets = Array.from(
    new Set(
      recipientEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e && allowedSet.has(e) && e !== currentOwner)
    )
  );

  const sharedWith: string[] = [];
  const skipped: string[] = [];

  for (const email of targets) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions?sendNotificationEmail=false`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'user',
            role: 'writer',
            emailAddress: email,
          }),
        }
      );
      if (res.ok) {
        sharedWith.push(email);
      } else {
        skipped.push(email);
      }
    } catch {
      skipped.push(email);
    }
  }

  return { sharedWith, skipped };
}

function sanitizeBusinessSnapshot(state: {
  quotes: QuoteItem[];
  captures: YardCapture[];
  clients: ClientProfile[];
  operatorName?: string;
}) {
  return {
    appName: 'RedBud Lawn Maintenance Hub',
    backupCreatedAt: new Date().toISOString(),
    operator: state.operatorName || 'Jesse / Jen / Drew',
    companyPhone: '689-245-4248',
    companyEmail: COMPANY_WORKSPACE_EMAIL,
    scope: 'business-only',
    quotesCount: state.quotes.length,
    clientsCount: state.clients.length,
    capturesCount: state.captures.length,
    data: {
      quotes: state.quotes,
      clients: state.clients,
      captures: state.captures,
    },
  };
}

/**
 * Backs up RedBud business state on-demand strictly inside the isolated Business Workspace backup subfolder.
 */
export async function backupStateToGoogleDrive(
  accessToken: string,
  state: {
    quotes: QuoteItem[];
    captures: YardCapture[];
    clients: ClientProfile[];
    operatorName?: string;
  }
): Promise<GoogleDriveFile> {
  const folderId = await getOrCreateRedBudFolder(accessToken);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `RedBud-Backup-${timestamp}.json`;

  const filePayload = sanitizeBusinessSnapshot(state);

  const metadata = {
    name: fileName,
    parents: [folderId],
    description: `RedBud Lawn Hub business snapshot (${state.quotes.length} quotes, ${state.clients.length} clients)`,
    mimeType: 'application/json',
  };

  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    JSON.stringify(filePayload, null, 2) +
    closeDelimiter;

  const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartRequestBody,
  });

  if (!uploadRes.ok) {
    throw new Error(`Failed to upload backup to Google Drive: ${uploadRes.statusText}`);
  }

  return await uploadRes.json();
}

/**
 * Lists backups strictly within the isolated RedBud business backups folder (on-demand only).
 */
export async function listGoogleDriveBackups(accessToken: string): Promise<GoogleDriveFile[]> {
  try {
    const folderId = await getOrCreateRedBudFolder(accessToken);
    const query = encodeURIComponent(`'${escapeDriveQueryLiteral(folderId)}' in parents and trashed = false`);
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=createdTime desc&fields=files(id,name,mimeType,modifiedTime,size,webViewLink)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!res.ok) {
      throw new Error(`Failed to list Google Drive files: ${res.statusText}`);
    }

    const data = await res.json();
    return data.files || [];
  } catch (err) {
    console.error('Error listing Google Drive backups:', err);
    return [];
  }
}

/**
 * Deletes a file from the isolated RedBud Google Drive folder.
 * NOTE: Caller MUST display an explicit React confirmation UI before calling this function.
 */
export async function deleteGoogleDriveFile(
  accessToken: string,
  fileId: string,
  _fileName?: string
): Promise<boolean> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  return res.ok;
}
