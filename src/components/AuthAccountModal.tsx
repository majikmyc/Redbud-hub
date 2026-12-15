import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Mail,
  Lock,
  UserPlus,
  LogIn,
  LogOut,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  KeyRound,
  X,
  User,
  Smartphone,
  FolderLock,
} from 'lucide-react';
import {
  AuthenticatedRedbudUser,
  canSwitchOperatorWithoutCredentials,
  detectDeviceLabel,
  DREW_IT_ALERT_EMAIL,
  FIREBASE_CONSOLE_AUTH_PROVIDERS_URL,
  getCurrentDeviceBinding,
  getOrCreateDeviceId,
  redbudAuth,
} from '../services/authService';
import {
  COMPANY_WORKSPACE_EMAIL,
  REGISTERED_OPERATORS,
} from '../data/initialData';
import { OperatorId, OperatorRole } from '../types';
import { RedbudBrandLogo, RedbudLeaf } from './RedbudBrandLogo';

interface AuthAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AuthenticatedRedbudUser | null;
  onSelectOperator?: (operatorId: OperatorId, displayName: string) => void;
  isFullScreenGate?: boolean;
  initialLoginHintEmail?: string | null;
  initialPreferredOperatorId?: OperatorId | null;
}

export const AuthAccountModal: React.FC<AuthAccountModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSelectOperator,
  isFullScreenGate = false,
  initialLoginHintEmail = null,
  initialPreferredOperatorId = null,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('');
  const [operatorRole, setOperatorRole] = useState<OperatorRole>('field_lead');
  const [selectedDeviceSlot, setSelectedDeviceSlot] = useState<OperatorId>(() => {
    const existing = getCurrentDeviceBinding();
    return existing?.boundOperatorId || 'jesse-s26';
  });
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [requireGateOnLogout, setRequireGateOnLogout] = useState<boolean>(() =>
    redbudAuth.isAuthGateRequired()
  );
  const [showConsoleGuide, setShowConsoleGuide] = useState<boolean>(false);

  const detectedDevice = detectDeviceLabel();
  const hardwareDeviceId = getOrCreateDeviceId();
  const existingBinding = getCurrentDeviceBinding();
  const isDrewSignedIn = canSwitchOperatorWithoutCredentials(currentUser);

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (initialPreferredOperatorId) {
      setSelectedDeviceSlot(initialPreferredOperatorId);
      const op = REGISTERED_OPERATORS.find((o) => o.id === initialPreferredOperatorId);
      if (op) {
        setOperatorRole(op.role);
      }
    }
    if (initialLoginHintEmail) {
      setEmail(initialLoginHintEmail);
    }
  }, [authMode, isOpen, initialLoginHintEmail, initialPreferredOperatorId]);

  if (!isOpen && !isFullScreenGate) return null;

  const handleToggleGate = (checked: boolean) => {
    setRequireGateOnLogout(checked);
    redbudAuth.setAuthGateRequired(checked);
  };

  const handleSlotChange = (opId: OperatorId) => {
    setSelectedDeviceSlot(opId);
    const op = REGISTERED_OPERATORS.find((o) => o.id === opId);
    if (op) {
      setOperatorRole(op.role);
      if (!email.trim()) {
        setEmail(op.email);
      }
    }
  };

  const handleSubmitEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (authMode === 'register' && password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      let user: AuthenticatedRedbudUser;
      if (authMode === 'register') {
        user = await redbudAuth.registerWithEmailPassword({
          email,
          password,
          displayName: displayName.trim() || email.split('@')[0] || 'RedBud Operator',
          operatorRole,
          preferredOperatorId: selectedDeviceSlot,
        });
        setSuccessMsg(
          `Account created, linked to this device, and signed in as ${user.displayName} (${user.email}).`
        );
      } else {
        user = await redbudAuth.loginWithEmailPassword(email, password, selectedDeviceSlot);
        setSuccessMsg(`Signed in and linked device to ${user.displayName} (${user.email}).`);
      }

      if (user.consoleProviderNotice) {
        setShowConsoleGuide(true);
      }

      onSelectOperator?.(user.mappedOperatorId, user.displayName);
      setPassword('');
      setConfirmPassword('');
      if (!isFullScreenGate) {
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      const loginHint = email.trim().includes('@') ? email.trim() : undefined;
      const user = await redbudAuth.loginWithGooglePopup(
        operatorRole,
        loginHint,
        selectedDeviceSlot
      );
      setSuccessMsg(
        `Connected Google Workspace & linked device as ${user.displayName} (${user.email}).`
      );
      onSelectOperator?.(user.mappedOperatorId, user.displayName);
      if (!isFullScreenGate) {
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Google Workspace Sign-In popup was closed or blocked by the browser.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrefillTeamEmail = (preset: 'jesse-s26' | 'jesse-pixel' | 'jen-office' | 'it-support') => {
    setAuthMode('login');
    setErrorMsg(null);
    setSelectedDeviceSlot(preset);
    const op = REGISTERED_OPERATORS.find((o) => o.id === preset);
    if (op) {
      setOperatorRole(op.role);
      setEmail(op.email);
    }
    setPassword('');
  };

  const handlePasswordReset = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const msg = await redbudAuth.sendPasswordReset(email);
      setSuccessMsg(msg);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not send password reset email.');
    }
  };

  const handleLogout = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await redbudAuth.logout();
      setSuccessMsg('Signed out securely. In-memory Workspace credentials cleared.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="RedBud Workspace & Device Sign-In"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl bg-[#f8f8f3] rounded-3xl border-2 border-[#1c4c2b] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto">
        {/* Top Branded Header */}
        <div className="bg-[#1c4c2b] text-[#f8f8f3] px-5 sm:px-6 py-4 border-b border-[#14381f] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#9e2220] text-white flex items-center justify-center shrink-0 shadow-xs border border-white/15">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#14381f] text-emerald-300 border border-emerald-700/60">
                  Workspace &amp; Device Gate
                </span>
                {currentUser && (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                    ● Signed In
                  </span>
                )}
              </div>
              <h2 className="font-brand-serif text-xl sm:text-2xl font-bold text-[#f8f8f3] mt-0.5">
                RedBud Workspace &amp; Device Sign-In
              </h2>
            </div>
          </div>

          {!isFullScreenGate && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-emerald-100/80 hover:text-white hover:bg-[#14381f] transition-colors cursor-pointer"
              aria-label="Close sign-in dialog"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Brand Logo + Detected Device Card */}
          <div className="p-3.5 rounded-2xl bg-white border border-[#c5d3c0] flex flex-wrap items-center justify-between gap-3">
            <RedbudBrandLogo size="sm" showTagline={true} showDivider={false} variant="dark" />
            <div className="text-right text-[11px] text-slate-600 font-sans">
              <div className="font-bold text-[#1c4c2b] inline-flex items-center gap-1 justify-end">
                <Smartphone className="w-3.5 h-3.5 text-emerald-700" />
                <span>{detectedDevice.deviceLabel}</span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                Device ID: {hardwareDeviceId.slice(0, 12)}… · Company: {COMPANY_WORKSPACE_EMAIL}
              </div>
            </div>
          </div>

          {/* Privacy & Business-Only Workspace Isolation Guarantee */}
          <div className="p-3.5 rounded-2xl bg-[#eef2e8] border border-[#c5d3c0] text-xs text-slate-800 space-y-1.5">
            <div className="font-bold text-[#1c4c2b] flex items-center gap-1.5">
              <FolderLock className="w-4 h-4 text-[#1c4c2b]" />
              <span>Business-Only Workspace Isolation &amp; Personal Privacy Protection</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-700">
              Signing in links <strong>this device</strong> to your Google Workspace account strictly for RedBud’s shared business folders (<em>Field Backups</em>, <em>Customer Agreements</em>, <em>Dispatch Sheets</em>, <em>Invoices</em>), the dedicated <em>RedBud Dispatch</em> calendar, and company billing email (<strong>{COMPANY_WORKSPACE_EMAIL}</strong>) synced on demand. <strong>Personal Drive folders, Google Photos, personal Calendar, and Google Maps history remain private</strong> and are never shared across accounts or exposed on the web.
            </p>
            <p className="text-[11px] text-[#9e2220] font-semibold">
              Access Rule: Only Drew ({DREW_IT_ALERT_EMAIL}) can preview or switch to another operator without entering credentials.
            </p>
          </div>

          {/* Feedback Banners */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{errorMsg}</div>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="flex-1 font-semibold">{successMsg}</div>
            </div>
          )}

          {/* Signed-in Active Account Profile & Device Binding View */}
          {currentUser ? (
            <div className="space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#eef2e8] border-2 border-[#1c4c2b] space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#1c4c2b] text-[#f8f8f3] font-brand-serif font-bold text-xl flex items-center justify-center shadow-xs">
                      {currentUser.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-brand-serif font-bold text-lg text-[#1c4c2b]">
                          {currentUser.displayName}
                        </h3>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#1c4c2b] text-white">
                          {currentUser.operatorRole === 'field_lead'
                            ? 'Field Lead'
                            : currentUser.operatorRole === 'office_billing'
                            ? 'Office & Billing'
                            : 'IT Support'}
                        </span>
                        {isDrewSignedIn && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-900 text-white">
                            IT Switch Privilege
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-slate-700 mt-0.5">
                        {currentUser.email}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Bound Device:{' '}
                        <span className="font-semibold text-[#1c4c2b]">
                          {existingBinding?.deviceLabel || detectedDevice.deviceLabel}
                        </span>{' '}
                        · Workspace:{' '}
                        <span className="font-semibold text-emerald-800">
                          {existingBinding?.workspaceConnected ? 'Connected' : 'Ready (Sign in with Google)'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {currentUser.consoleProviderNotice && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                      <span>Workspace &amp; Account Notice</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {currentUser.consoleProviderNotice}
                    </p>
                  </div>
                )}

                <div className="pt-2 border-t border-[#c5d3c0] flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireGateOnLogout}
                      onChange={(e) => handleToggleGate(e.target.checked)}
                      className="rounded border-[#c5d3c0] text-[#1c4c2b] focus:ring-[#1c4c2b]"
                    />
                    <span>Always require sign-in at app startup</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleSignIn}
                      className="gsi-material-button h-[38px] px-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-2xs"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      </svg>
                      <span>{isSubmitting ? 'Connecting...' : 'Switch / Refresh Google Workspace'}</span>
                    </button>

                    {!isFullScreenGate && (
                      <button
                        type="button"
                        onClick={onClose}
                        className="h-[38px] px-4 rounded-xl bg-[#1c4c2b] hover:bg-[#14381f] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                        <span>Continue</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleLogout}
                      className="h-[38px] px-4 rounded-xl bg-[#9e2220] hover:bg-[#811b19] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Logged Out View: Primary Google Workspace + Device Binding + Email Fallback */
            <div className="space-y-4">
              {/* Step 1: Assign Which RedBud Device Slot This Hardware Uses */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#c5d3c0] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1c4c2b]">
                    1. Link This Device Slot
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    Binds to your signed-in account
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {REGISTERED_OPERATORS.map((op) => {
                    const active = selectedDeviceSlot === op.id;
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => handleSlotChange(op.id)}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1c4c2b] text-white border-[#1c4c2b] shadow-2xs'
                            : 'bg-[#f8f8f3] hover:bg-[#eef2e8] text-slate-800 border-[#c5d3c0]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <span>{op.avatarEmoji}</span>
                          <span className="truncate">{op.shortName}</span>
                        </div>
                        <div
                          className={`text-[10px] truncate mt-0.5 ${
                            active ? 'text-emerald-200' : 'text-slate-500'
                          }`}
                        >
                          {op.id === 'jesse-pixel'
                            ? 'Pixel Backup'
                            : op.id === 'jesse-s26'
                            ? 'Galaxy S26'
                            : op.id === 'jen-office'
                            ? 'Office Dispatch'
                            : 'IT Admin'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Official Google Sign-In Button (Recommended Single-Step Workspace Connect) */}
              <div className="p-4 rounded-2xl bg-white border-2 border-[#1c4c2b]/30 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-brand-serif font-bold text-sm text-[#1c4c2b]">
                      2. Sign in with Google Workspace (Recommended)
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      Authenticates your account, links this device, and connects business-only Drive folders, Calendar &amp; Gmail on demand.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleGoogleSignIn}
                    className="gsi-material-button min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-sm text-xs font-bold inline-flex items-center justify-center gap-2.5 cursor-pointer shrink-0 transition-all"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                    <span>{isSubmitting ? 'Connecting Google Workspace...' : 'Sign in with Google'}</span>
                  </button>
                </div>

                {/* Email-Hint Shortcut Buttons (No hardcoded passwords!) */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500 mr-1">Pre-fill team email:</span>
                  <button
                    type="button"
                    onClick={() => handlePrefillTeamEmail('jesse-s26')}
                    className="h-[28px] px-2.5 rounded-lg bg-[#eef2e8] hover:bg-[#dce7da] text-[#1c4c2b] border border-[#c5d3c0] text-[11px] font-semibold cursor-pointer"
                  >
                    Jesse (jesse.redbudlawn@gmail.com)
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrefillTeamEmail('jen-office')}
                    className="h-[28px] px-2.5 rounded-lg bg-[#eef2e8] hover:bg-[#dce7da] text-[#1c4c2b] border border-[#c5d3c0] text-[11px] font-semibold cursor-pointer"
                  >
                    Jen ({COMPANY_WORKSPACE_EMAIL})
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrefillTeamEmail('it-support')}
                    className="h-[28px] px-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-semibold cursor-pointer"
                  >
                    Drew ({DREW_IT_ALERT_EMAIL})
                  </button>
                </div>
              </div>

              {/* Alternative: Email & Password Sign-In / Account Registration */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#eef2e8] rounded-xl border border-[#c5d3c0]">
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`h-[36px] rounded-lg text-xs font-sans font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    authMode === 'login'
                      ? 'bg-[#1c4c2b] text-[#f8f8f3] shadow-2xs'
                      : 'text-[#1c4c2b] hover:bg-white/70'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Log In with Email</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  className={`h-[36px] rounded-lg text-xs font-sans font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    authMode === 'register'
                      ? 'bg-[#9e2220] text-white shadow-2xs'
                      : 'text-[#1c4c2b] hover:bg-white/70'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Team Account</span>
                </button>
              </div>

              <form onSubmit={handleSubmitEmailAuth} className="space-y-3">
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1c4c2b] mb-1">
                        Operator Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          maxLength={120}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Jesse, Jen, or Drew"
                          className="w-full h-[38px] pl-9 pr-3 rounded-xl bg-white border border-[#c5d3c0] text-xs text-slate-900 focus:outline-none focus:border-[#1c4c2b]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1c4c2b] mb-1">
                        RedBud Role
                      </label>
                      <select
                        value={operatorRole}
                        onChange={(e) => setOperatorRole(e.target.value as OperatorRole)}
                        className="w-full h-[38px] px-3 rounded-xl bg-white border border-[#c5d3c0] text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#1c4c2b]"
                      >
                        <option value="field_lead">Field Lead (Jesse · Lawn &amp; Quotes)</option>
                        <option value="office_billing">Office &amp; Billing (Jen · Invoices)</option>
                        <option value="it_support">IT &amp; Cloud Admin (Drew Only)</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#1c4c2b] mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      maxLength={160}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jesse.redbudlawn@gmail.com"
                      className="w-full h-[38px] pl-9 pr-3 rounded-xl bg-white border border-[#c5d3c0] text-xs text-slate-900 focus:outline-none focus:border-[#1c4c2b]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className={authMode === 'login' ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs font-bold text-[#1c4c2b] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={
                          authMode === 'register' ? 'new-password' : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password (min 6 characters)"
                        className="w-full h-[38px] pl-9 pr-9 rounded-xl bg-white border border-[#c5d3c0] text-xs text-slate-900 focus:outline-none focus:border-[#1c4c2b]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {authMode === 'register' && (
                    <div>
                      <label className="block text-xs font-bold text-[#1c4c2b] mb-1">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Confirm password"
                          className="w-full h-[38px] pl-9 pr-3 rounded-xl bg-white border border-[#c5d3c0] text-xs text-slate-900 focus:outline-none focus:border-[#1c4c2b]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {authMode === 'login' ? (
                    <button
                      type="button"
                      onClick={handlePasswordReset}
                      className="text-[11px] font-semibold text-[#9e2220] hover:underline cursor-pointer"
                    >
                      Forgot password? Send reset link
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      Encrypted per-user profile &amp; device link
                    </span>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`h-[40px] px-5 rounded-xl text-white text-xs font-sans font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors ${
                      authMode === 'register'
                        ? 'bg-[#9e2220] hover:bg-[#801b19]'
                        : 'bg-[#1c4c2b] hover:bg-[#14381f]'
                    }`}
                  >
                    {authMode === 'register' ? (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        <span>{isSubmitting ? 'Signing In...' : 'Log In with Email'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Collapsible Firebase Console Setup Walkthrough */}
          <div className="pt-2 border-t border-[#c5d3c0]">
            <button
              type="button"
              onClick={() => setShowConsoleGuide((s) => !s)}
              className="w-full flex items-center justify-between text-left text-[11px] font-semibold text-[#1c4c2b] hover:text-[#9e2220] py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <RedbudLeaf size={11} color="#9e2220" />
                <span>How Business Workspace Isolation &amp; Account Sign-In Works</span>
              </span>
              <span className="font-mono text-[10px] underline">
                {showConsoleGuide ? 'Hide Details' : 'Show Details'}
              </span>
            </button>

            {showConsoleGuide && (
              <div className="mt-2 p-3.5 rounded-xl bg-[#eef2e8] border border-[#c5d3c0] text-xs text-slate-700 space-y-1.5">
                <p>
                  1. Each operator signs in once with their Google Workspace account and links this physical device.
                </p>
                <p>
                  2. Drive, Sheets, Docs, and Calendar access are scoped strictly to RedBud’s dedicated business folders and dispatch calendar—personal files, Google Photos, and Maps history never leave your private account.
                </p>
                <p>
                  3. Google Workspace sign-in credentials stay in active browser memory only and clear immediately on sign-out.
                </p>
                <a
                  href={FIREBASE_CONSOLE_AUTH_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9e2220] underline"
                >
                  <span>Open Authentication Providers Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
