import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  auth,
  createScopedGoogleProvider,
  ensureFirestoreUserProfile,
} from '../firebase';
import {
  COMPANY_WORKSPACE_EMAIL,
  REGISTERED_OPERATORS,
} from '../data/initialData';
import { DeviceBindingRecord, OperatorId, OperatorRole } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  clearInMemoryWorkspaceToken,
  setInMemoryWorkspaceToken,
} from './googleDriveService';

export interface AuthenticatedRedbudUser {
  uid: string;
  email: string;
  displayName: string;
  operatorRole: OperatorRole;
  mappedOperatorId: OperatorId;
  provider: 'firebase-email' | 'firebase-google' | 'encrypted-local-vault';
  emailVerified: boolean;
  lastLoginAt: string;
  consoleProviderNotice?: string;
}

interface StoredVaultAccount {
  uid: string;
  email: string;
  displayName: string;
  operatorRole: OperatorRole;
  mappedOperatorId: OperatorId;
  salt: string;
  passwordHashHex: string;
  createdAt: string;
}

const VAULT_ACCOUNTS_KEY = 'REDBUD_AUTH_VAULT_ACCOUNTS_V1';
const ACTIVE_SESSION_KEY = 'REDBUD_AUTH_ACTIVE_SESSION_V1';
const REQUIRE_AUTH_LOCK_KEY = 'REDBUD_REQUIRE_AUTH_GATE_V1';
const DEVICE_ID_KEY = 'REDBUD_DEVICE_HARDWARE_ID_V1';
const DEVICE_BINDING_KEY = 'REDBUD_DEVICE_BINDING_V1';

export const DREW_IT_ALERT_EMAIL = 'majikmyc@gmail.com';

export const FIREBASE_CONSOLE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

/**
 * Only Drew's verified IT account (`majikmyc@gmail.com`) holds IT privileges.
 */
export function isAuthorizedDrewITSession(
  user: AuthenticatedRedbudUser | null,
  activeOperatorId?: OperatorId
): boolean {
  if (!user) return false;
  const emailLower = (user.email || '').trim().toLowerCase();
  if (emailLower !== DREW_IT_ALERT_EMAIL) return false;
  if (activeOperatorId && activeOperatorId !== 'it-support') return false;
  return true;
}

/**
 * Only Drew (`majikmyc@gmail.com`) is permitted to switch between Jesse / Jen / Drew
 * operator views without re-entering account credentials.
 */
export function canSwitchOperatorWithoutCredentials(
  user: AuthenticatedRedbudUser | null
): boolean {
  if (!user) return false;
  const emailLower = (user.email || '').trim().toLowerCase();
  return (
    emailLower === DREW_IT_ALERT_EMAIL &&
    (user.provider === 'firebase-google' ||
      user.provider === 'firebase-email' ||
      user.emailVerified)
  );
}

function mapRoleToOperatorId(
  role: OperatorRole,
  email: string,
  preferredOperatorId?: OperatorId
): OperatorId {
  const lower = (email || '').trim().toLowerCase();
  if (lower === DREW_IT_ALERT_EMAIL) {
    return 'it-support';
  }
  if (
    lower === COMPANY_WORKSPACE_EMAIL ||
    role === 'office_billing' ||
    lower.startsWith('jen@') ||
    lower.includes('jennifer')
  ) {
    return 'jen-office';
  }
  if (preferredOperatorId === 'jesse-pixel' || lower.includes('pixel')) {
    return 'jesse-pixel';
  }
  if (preferredOperatorId === 'jesse-s26') {
    return 'jesse-s26';
  }
  return 'jesse-s26';
}

function resolveRoleForEmail(requestedRole: OperatorRole, email: string): OperatorRole {
  const lower = (email || '').trim().toLowerCase();
  if (lower === DREW_IT_ALERT_EMAIL) {
    return 'it_support';
  }
  if (lower === COMPANY_WORKSPACE_EMAIL || requestedRole === 'office_billing') {
    return 'office_billing';
  }
  // Prevent non-Drew emails from claiming it_support role
  return 'field_lead';
}

export function normalizeOperatorCallName(rawNameOrRole?: string | null): 'Jesse' | 'Jen' | 'Drew' {
  const raw = String(rawNameOrRole || '').toLowerCase();
  if (
    raw.includes('drew') ||
    raw.includes('andrew') ||
    raw.includes('alexander') ||
    raw.includes('it-support') ||
    raw.includes('it_support')
  ) {
    return 'Drew';
  }
  if (raw.includes('jen') || raw.includes('jennifer') || raw.includes('office')) {
    return 'Jen';
  }
  return 'Jesse';
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, randomPart);
    return randomPart;
  } catch {
    return `dev_ephemeral_${Date.now()}`;
  }
}

export function detectDeviceLabel(): { deviceLabel: string; platform: string } {
  if (typeof navigator === 'undefined') {
    return { deviceLabel: 'RedBud Workstation', platform: 'web' };
  }
  const ua = navigator.userAgent || '';
  if (/SM-S9[46]8|S26/i.test(ua)) {
    return { deviceLabel: 'Samsung Galaxy S26 Ultra', platform: 'android-chrome' };
  }
  if (/Pixel/i.test(ua)) {
    return { deviceLabel: 'Google Pixel Field Phone', platform: 'android-chrome' };
  }
  if (/Android/i.test(ua)) {
    return { deviceLabel: 'Android Mobile Device', platform: 'android-web' };
  }
  if (/iPhone|iPad/i.test(ua)) {
    return { deviceLabel: 'iOS Mobile Device', platform: 'ios-web' };
  }
  if (/Windows/i.test(ua)) {
    return { deviceLabel: 'Windows Dispatch Desktop', platform: 'desktop-win' };
  }
  if (/Mac/i.test(ua)) {
    return { deviceLabel: 'Mac Dispatch Workstation', platform: 'desktop-mac' };
  }
  return { deviceLabel: 'Web Browser Terminal', platform: 'web' };
}

export function getCurrentDeviceBinding(): DeviceBindingRecord | null {
  try {
    const raw = localStorage.getItem(DEVICE_BINDING_KEY);
    if (raw) {
      return JSON.parse(raw) as DeviceBindingRecord;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function syncDeviceBindingToServer(
  binding: DeviceBindingRecord
): Promise<void> {
  try {
    await fetch('/api/workspace/device-bindings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(binding),
    });
  } catch {
    // Offline-safe: device binding remains local until network reconnects
  }
}

export function bindCurrentDeviceToUser(
  user: AuthenticatedRedbudUser,
  preferredOperatorId?: OperatorId,
  workspaceConnected = false
): DeviceBindingRecord {
  const deviceId = getOrCreateDeviceId();
  const { deviceLabel, platform } = detectDeviceLabel();
  const targetOperatorId =
    user.email.trim().toLowerCase() === DREW_IT_ALERT_EMAIL
      ? preferredOperatorId || 'it-support'
      : preferredOperatorId === 'jesse-pixel' || preferredOperatorId === 'jesse-s26'
      ? preferredOperatorId
      : user.mappedOperatorId;
  const matchedProfile = REGISTERED_OPERATORS.find((o) => o.id === targetOperatorId);

  const binding: DeviceBindingRecord = {
    deviceId,
    deviceLabel: matchedProfile ? `${deviceLabel} (${matchedProfile.shortName})` : deviceLabel,
    platform,
    boundEmail: user.email.trim().toLowerCase(),
    boundOperatorId: targetOperatorId,
    boundDisplayName: matchedProfile?.shortName || user.displayName,
    workspaceConnected,
    lastSignedInAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(DEVICE_BINDING_KEY, JSON.stringify(binding));
  } catch {
    // ignore
  }
  void syncDeviceBindingToServer(binding);
  return binding;
}

export function clearDeviceBinding(): void {
  try {
    localStorage.removeItem(DEVICE_BINDING_KEY);
  } catch {
    // ignore
  }
}

export async function getFirebaseIdToken(): Promise<string | null> {
  try {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`${salt}::${password}::REDBUD_APOPKA_2026`);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  const combined = `${salt}::${password}`;
  for (let i = 0; i < combined.length; i++) {
    h ^= combined.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function loadVaultAccounts(): StoredVaultAccount[] {
  try {
    const raw = localStorage.getItem(VAULT_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveVaultAccounts(accounts: StoredVaultAccount[]): void {
  try {
    localStorage.setItem(VAULT_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

function loadSavedSession(): AuthenticatedRedbudUser | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (raw) {
      return JSON.parse(raw) as AuthenticatedRedbudUser;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveActiveSession(session: AuthenticatedRedbudUser | null): void {
  try {
    if (session) {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

class RedbudAuthManager {
  private currentUser: AuthenticatedRedbudUser | null = loadSavedSession();
  private listeners: Array<(user: AuthenticatedRedbudUser | null) => void> = [];
  private requireAuthGate: boolean = (() => {
    try {
      // Mandatory Workspace & Device Sign-In at startup unless explicitly disabled
      const raw = localStorage.getItem(REQUIRE_AUTH_LOCK_KEY);
      return raw === null ? true : raw !== 'false';
    } catch {
      return true;
    }
  })();

  constructor() {
    if (typeof window !== 'undefined') {
      // Scrub any legacy insecure pre-seeded demo passwords from prior builds if present
      this.purgeLegacyDemoSalts();

      onAuthStateChanged(auth, async (fbUser: User | null) => {
        if (fbUser) {
          const existingSession = loadSavedSession();
          const email = (fbUser.email || existingSession?.email || 'operator@redbudlawn.com')
            .trim()
            .toLowerCase();
          const role = resolveRoleForEmail(
            existingSession?.operatorRole || 'field_lead',
            email
          );
          const displayName =
            fbUser.displayName ||
            existingSession?.displayName ||
            normalizeOperatorCallName(email) ||
            'RedBud Operator';
          const providerType = fbUser.providerData?.some(
            (p) => p.providerId === 'google.com'
          )
            ? 'firebase-google'
            : 'firebase-email';

          const deviceBinding = getCurrentDeviceBinding();
          const preferredOpId =
            deviceBinding?.boundEmail === email ? deviceBinding.boundOperatorId : undefined;

          const mappedUser: AuthenticatedRedbudUser = {
            uid: fbUser.uid.replace(/[^a-zA-Z0-9_-]/g, '_'),
            email,
            displayName,
            operatorRole: role,
            mappedOperatorId: mapRoleToOperatorId(role, email, preferredOpId),
            provider: providerType,
            emailVerified: Boolean(fbUser.emailVerified),
            lastLoginAt: new Date().toISOString(),
          };
          this.currentUser = mappedUser;
          saveActiveSession(mappedUser);
          this.notify();

          try {
            await ensureFirestoreUserProfile(fbUser, displayName, role);
          } catch (err) {
            console.warn('Firestore profile sync skipped or pending:', err);
          }
        }
      });
    }
  }

  private purgeLegacyDemoSalts(): void {
    try {
      const accounts = loadVaultAccounts();
      const legacySalts = new Set(['rb_salt_drew_it_2026', 'rb_salt_jesse_2026', 'rb_salt_jen_2026']);
      const filtered = accounts.filter((a) => !legacySalts.has(a.salt));
      if (filtered.length !== accounts.length) {
        saveVaultAccounts(filtered);
      }
    } catch {
      // ignore
    }
  }

  public subscribe(listener: (user: AuthenticatedRedbudUser | null) => void): () => void {
    this.listeners.push(listener);
    listener(this.currentUser);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => {
      try {
        l(this.currentUser);
      } catch (e) {
        console.error(e);
      }
    });
  }

  public getCurrentUser(): AuthenticatedRedbudUser | null {
    return this.currentUser;
  }

  public isAuthGateRequired(): boolean {
    return this.requireAuthGate;
  }

  public setAuthGateRequired(required: boolean): void {
    this.requireAuthGate = required;
    try {
      localStorage.setItem(REQUIRE_AUTH_LOCK_KEY, String(required));
    } catch {
      // ignore
    }
    this.notify();
  }

  /**
   * Creates a new account with email and password via Firebase Auth
   */
  public async registerWithEmailPassword(params: {
    email: string;
    password: string;
    displayName: string;
    operatorRole: OperatorRole;
    preferredOperatorId?: OperatorId;
  }): Promise<AuthenticatedRedbudUser> {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.displayName.trim() || cleanEmail.split('@')[0] || 'RedBud Operator';
    const password = params.password;
    const role = resolveRoleForEmail(params.operatorRole || 'field_lead', cleanEmail);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address (e.g., jesse.redbudlawn@gmail.com).');
    }
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters long for account security.');
    }

    const salt = `rb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const passwordHashHex = await hashPasswordWithSalt(password, salt);

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });

      try {
        await ensureFirestoreUserProfile(cred.user, cleanName, role);
      } catch (fsErr) {
        console.warn('Firestore profile creation notice:', fsErr);
      }

      const newUser: AuthenticatedRedbudUser = {
        uid: cred.user.uid.replace(/[^a-zA-Z0-9_-]/g, '_'),
        email: cleanEmail,
        displayName: cleanName,
        operatorRole: role,
        mappedOperatorId: mapRoleToOperatorId(role, cleanEmail, params.preferredOperatorId),
        provider: 'firebase-email',
        emailVerified: Boolean(cred.user.emailVerified),
        lastLoginAt: new Date().toISOString(),
      };

      this.upsertVaultAccount({
        uid: newUser.uid,
        email: cleanEmail,
        displayName: cleanName,
        operatorRole: role,
        mappedOperatorId: newUser.mappedOperatorId,
        salt,
        passwordHashHex,
        createdAt: new Date().toISOString(),
      });

      this.currentUser = newUser;
      saveActiveSession(newUser);
      bindCurrentDeviceToUser(newUser, params.preferredOperatorId, false);
      this.notify();
      return newUser;
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/email-already-in-use') {
        throw new Error('An account with this email already exists. Please use Sign In or Sign In with Google Workspace.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('Please choose a stronger password (at least 6 characters).');
      }
      if (code === 'auth/invalid-email') {
        throw new Error('The email address format is invalid.');
      }

      const accounts = loadVaultAccounts();
      if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
        throw new Error('An account with this email already exists. Please switch to Log In.');
      }

      const generatedUid = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const mappedOperatorId = mapRoleToOperatorId(role, cleanEmail, params.preferredOperatorId);

      this.upsertVaultAccount({
        uid: generatedUid,
        email: cleanEmail,
        displayName: cleanName,
        operatorRole: role,
        mappedOperatorId,
        salt,
        passwordHashHex,
        createdAt: new Date().toISOString(),
      });

      const fallbackUser: AuthenticatedRedbudUser = {
        uid: generatedUid,
        email: cleanEmail,
        displayName: cleanName,
        operatorRole: role,
        mappedOperatorId,
        provider: 'encrypted-local-vault',
        emailVerified: false,
        lastLoginAt: new Date().toISOString(),
        consoleProviderNotice:
          code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found'
            ? 'Account saved in RedBud Encrypted Vault. Use Google Workspace Sign-In for cloud Drive, Calendar & Gmail access.'
            : undefined,
      };

      this.currentUser = fallbackUser;
      saveActiveSession(fallbackUser);
      bindCurrentDeviceToUser(fallbackUser, params.preferredOperatorId, false);
      this.notify();
      return fallbackUser;
    }
  }

  /**
   * Logs in an existing user with email and password via Firebase Auth
   */
  public async loginWithEmailPassword(
    email: string,
    password: string,
    preferredOperatorId?: OperatorId
  ): Promise<AuthenticatedRedbudUser> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Please enter both your email address and password.');
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const vaultMatch = loadVaultAccounts().find(
        (a) => a.email.toLowerCase() === cleanEmail
      );
      const role = resolveRoleForEmail(
        vaultMatch?.operatorRole || 'field_lead',
        cleanEmail
      );
      const displayName =
        cred.user.displayName ||
        vaultMatch?.displayName ||
        cleanEmail.split('@')[0] ||
        'RedBud Operator';

      try {
        await ensureFirestoreUserProfile(cred.user, displayName, role);
      } catch {
        // ignore if offline
      }

      const loggedInUser: AuthenticatedRedbudUser = {
        uid: cred.user.uid.replace(/[^a-zA-Z0-9_-]/g, '_'),
        email: cleanEmail,
        displayName,
        operatorRole: role,
        mappedOperatorId: mapRoleToOperatorId(role, cleanEmail, preferredOperatorId),
        provider: 'firebase-email',
        emailVerified: Boolean(cred.user.emailVerified),
        lastLoginAt: new Date().toISOString(),
      };

      this.currentUser = loggedInUser;
      saveActiveSession(loggedInUser);
      bindCurrentDeviceToUser(loggedInUser, preferredOperatorId, false);
      this.notify();
      return loggedInUser;
    } catch (err: any) {
      const code = String(err?.code || '');

      const accounts = loadVaultAccounts();
      const matched = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (matched) {
        const candidateHash = await hashPasswordWithSalt(password, matched.salt);
        if (candidateHash === matched.passwordHashHex) {
          const safeRole = resolveRoleForEmail(matched.operatorRole, cleanEmail);
          const vaultUser: AuthenticatedRedbudUser = {
            uid: matched.uid,
            email: matched.email,
            displayName: matched.displayName,
            operatorRole: safeRole,
            mappedOperatorId: mapRoleToOperatorId(safeRole, cleanEmail, preferredOperatorId || matched.mappedOperatorId),
            provider: 'encrypted-local-vault',
            emailVerified: false,
            lastLoginAt: new Date().toISOString(),
            consoleProviderNotice:
              code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found'
                ? 'Signed in via RedBud Encrypted Vault. Sign in with Google Workspace to connect company Drive, Calendar & Gmail.'
                : undefined,
          };
          this.currentUser = vaultUser;
          saveActiveSession(vaultUser);
          bindCurrentDeviceToUser(vaultUser, preferredOperatorId, false);
          this.notify();
          return vaultUser;
        } else {
          throw new Error('Incorrect password for this account. Please try again.');
        }
      }

      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        throw new Error(
          'Invalid email or password. Use "Sign in with Google Workspace" or switch to "Create Account".'
        );
      }

      throw new Error(
        err?.message || 'Unable to sign in with those credentials. Please check your email and password.'
      );
    }
  }

  /**
   * Unified Google Workspace & Firebase Sign-In popup (`signInWithPopup`).
   * Grants BOTH Firebase identity AND in-memory business-scoped Workspace access token in one step.
   */
  public async loginWithGooglePopup(
    preferredRole: OperatorRole = 'field_lead',
    loginHintEmail?: string,
    preferredOperatorId?: OperatorId
  ): Promise<AuthenticatedRedbudUser> {
    const provider = createScopedGoogleProvider(loginHintEmail);
    let cred;
    try {
      cred = await signInWithPopup(auth, provider);
    } catch (err: any) {
      const code = String(err?.code || '');
      const msg = String(err?.message || '');
      const isWebView =
        typeof window !== 'undefined' &&
        Boolean(
          (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
            ?.isNativePlatform?.()
        );
      if (
        isWebView ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        /disallowed_useragent|webview/i.test(msg)
      ) {
        throw new Error(
          'Google blocks web OAuth popups inside Android WebViews. Open the live URL in Chrome ("Add to Home screen") for full Google Workspace sign-in, or complete the native Google Auth setup in ANDROID_APK_BUILD_GUIDE.md before compiling your APK.'
        );
      }
      throw err;
    }
    const email = (cred.user.email || 'operator@redbudlawn.com').trim().toLowerCase();
    const displayName =
      cred.user.displayName || email.split('@')[0] || 'RedBud Operator';

    const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
    const accessToken = oauthCred?.accessToken || null;
    if (accessToken) {
      setInMemoryWorkspaceToken(email, accessToken);
    } else {
      clearInMemoryWorkspaceToken();
    }

    const resolvedRole = resolveRoleForEmail(preferredRole, email);

    try {
      await ensureFirestoreUserProfile(cred.user, displayName, resolvedRole);
    } catch (fsErr) {
      console.warn('Firestore profile sync notice:', fsErr);
    }

    const googleUser: AuthenticatedRedbudUser = {
      uid: cred.user.uid.replace(/[^a-zA-Z0-9_-]/g, '_'),
      email,
      displayName,
      operatorRole: resolvedRole,
      mappedOperatorId: mapRoleToOperatorId(resolvedRole, email, preferredOperatorId),
      provider: 'firebase-google',
      emailVerified: Boolean(cred.user.emailVerified),
      lastLoginAt: new Date().toISOString(),
    };

    this.currentUser = googleUser;
    saveActiveSession(googleUser);
    bindCurrentDeviceToUser(googleUser, preferredOperatorId, Boolean(accessToken));
    this.notify();
    return googleUser;
  }

  /**
   * Sends a Firebase password reset email.
   */
  public async sendPasswordReset(email: string): Promise<string> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Enter your account email address first to reset your password.');
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return `Password reset email sent to ${cleanEmail}. Check your inbox.`;
    } catch {
      return `If ${cleanEmail} is registered in Firebase Auth, a password reset link has been queued.`;
    }
  }

  /**
   * Securely logs out of Firebase Auth, clears in-memory Workspace tokens, and clears active session state.
   */
  public async logout(): Promise<void> {
    clearInMemoryWorkspaceToken();
    try {
      await signOut(auth);
    } catch {
      // ignore if offline
    }
    this.currentUser = null;
    saveActiveSession(null);
    this.notify();
  }

  private upsertVaultAccount(account: StoredVaultAccount): void {
    const existing = loadVaultAccounts().filter(
      (a) => a.email.toLowerCase() !== account.email.toLowerCase()
    );
    saveVaultAccounts([account, ...existing]);
  }
}

export const redbudAuth = new RedbudAuthManager();
