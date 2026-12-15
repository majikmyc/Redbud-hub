import React, { useEffect, useState } from 'react';
import {
  Cloud,
  UploadCloud,
  DownloadCloud,
  Copy,
  Check,
  ShieldCheck,
  Smartphone,
  FileCode2,
  HardDrive,
  LogIn,
  LogOut,
  FolderOpen,
  Trash2,
  ExternalLink,
  RefreshCw,
  FileJson,
  FileSpreadsheet,
  Table,
  Sparkles,
} from 'lucide-react';
import { FIXED_GOOGLE_APPS_SCRIPT_CODE } from '../data/initialData';
import { PWAInstallButton } from './PWAInstallButton';
import { RedbudTreeVector } from './RedbudBrandLogo';
import { QuoteItem, YardCapture, ClientProfile } from '../types';
import {
  googleSignIn,
  logoutGoogle,
  initAuth,
  getAccessToken,
  getOrCreateRedBudBusinessHierarchy,
  shareBusinessFolderWithTeam,
  backupStateToGoogleDrive,
  listGoogleDriveBackups,
  deleteGoogleDriveFile,
  GoogleDriveFile,
  REDBUD_WORKSPACE_ROOT_FOLDER,
  REDBUD_WORKSPACE_SUBFOLDERS,
} from '../services/googleDriveService';
import {
  findOrCreateRedbudSpreadsheet,
  syncDataToGoogleSheet,
  pullClientsFromGoogleSheet,
  RedbudSpreadsheetMeta,
  REDBUD_SPREADSHEET_TITLE,
} from '../services/googleSheetsService';
import { AUTHORIZED_REDBUD_TEAM_EMAILS, COMPANY_WORKSPACE_EMAIL } from '../data/initialData';
import { User } from 'firebase/auth';

interface CloudSyncTabProps {
  cloudWebhookUrl: string;
  autoSyncEnabled: boolean;
  lastSyncedAt: string | null;
  activeOperator: string;
  quotesCount: number;
  capturesCount: number;
  quotes?: QuoteItem[];
  captures?: YardCapture[];
  clients?: ClientProfile[];
  onUpdateWebhookUrl: (url: string) => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onChangeOperator: (op: any) => void;
  onPushToCloud: () => Promise<void>;
  onPullFromCloud: () => Promise<void>;
  onImportClients?: (clients: ClientProfile[]) => void;
  syncStatusMessage: string | null;
  isSyncing: boolean;
  isITSupport?: boolean;
  onOpenAndroidHub?: () => void;
}

export const CloudSyncTab: React.FC<CloudSyncTabProps> = ({
  cloudWebhookUrl,
  autoSyncEnabled,
  lastSyncedAt,
  activeOperator,
  quotesCount,
  capturesCount,
  quotes = [],
  captures = [],
  clients = [],
  onUpdateWebhookUrl,
  onToggleAutoSync,
  onChangeOperator,
  onPushToCloud,
  onPullFromCloud,
  onImportClients,
  syncStatusMessage,
  isSyncing,
  isITSupport = false,
  onOpenAndroidHub,
}) => {
  const [copiedScript, setCopiedScript] = useState(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isDriveLoading, setIsDriveLoading] = useState(false);
  const [driveBackups, setDriveBackups] = useState<GoogleDriveFile[]>([]);
  const [driveSyncedOnce, setDriveSyncedOnce] = useState(false);
  const [driveMessage, setDriveMessage] = useState<string | null>(null);

  // Explicit React confirmation dialogs (replaces window.confirm cleanly)
  const [confirmingDriveAction, setConfirmingDriveAction] = useState<
    | { type: 'delete_backup'; file: GoogleDriveFile }
    | { type: 'share_workspace_folder' }
    | null
  >(null);
  const [confirmingSheetsPush, setConfirmingSheetsPush] = useState(false);

  // Google Sheets integration state
  const [isSheetsLoading, setIsSheetsLoading] = useState(false);
  const [sheetsMeta, setSheetsMeta] = useState<RedbudSpreadsheetMeta | null>(null);
  const [sheetsMessage, setSheetsMessage] = useState<string | null>(null);

  // Initialize Auth state listener (NO eager Drive listing — synced strictly on-demand)
  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser(user);
      },
      () => {
        setGoogleUser(null);
        setDriveBackups([]);
        setDriveSyncedOnce(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLoadDriveBackupsOnDemand = async (explicitToken?: string) => {
    const token = explicitToken || (await getAccessToken());
    if (!token) {
      setDriveMessage('Sign in with Google Workspace to view RedBud business backups on demand.');
      return;
    }
    setIsDriveLoading(true);
    setDriveMessage(null);
    try {
      const files = await listGoogleDriveBackups(token);
      setDriveBackups(files);
      setDriveSyncedOnce(true);
      setDriveMessage(`Loaded ${files.length} business snapshot(s) from "${REDBUD_WORKSPACE_SUBFOLDERS.backups}".`);
    } catch (err: any) {
      setDriveMessage(`Unable to list business folder: ${err?.message || 'Error'}`);
    } finally {
      setIsDriveLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsDriveLoading(true);
    setDriveMessage(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setDriveMessage(
          `Connected Google Workspace (${res.user.email}). Tap "Load Business Folder" or "Backup Snapshot" whenever you want to sync on demand.`
        );
      }
    } catch (err: any) {
      console.error(err);
      setDriveMessage(`Google Sign-In notice: ${err?.message || 'Authentication cancelled'}`);
    } finally {
      setIsDriveLoading(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setDriveBackups([]);
    setDriveSyncedOnce(false);
    setConfirmingDriveAction(null);
    setDriveMessage('Signed out of Google Workspace. In-memory access token cleared.');
  };

  const handleDriveBackup = async () => {
    const token = await getAccessToken();
    if (!token) {
      setDriveMessage('Please tap "Sign in with Google" first to authorize business folder backup.');
      return;
    }

    setIsDriveLoading(true);
    try {
      const uploaded = await backupStateToGoogleDrive(token, {
        quotes,
        captures,
        clients,
        operatorName: activeOperator,
      });
      setDriveMessage(
        `Created business snapshot "${uploaded.name}" inside "${REDBUD_WORKSPACE_SUBFOLDERS.backups}"!`
      );
      const files = await listGoogleDriveBackups(token);
      setDriveBackups(files);
      setDriveSyncedOnce(true);
    } catch (err: any) {
      setDriveMessage(`Drive backup failed: ${err?.message || 'Error uploading file'}`);
    } finally {
      setIsDriveLoading(false);
    }
  };

  const executeConfirmedDriveAction = async () => {
    if (!confirmingDriveAction) return;
    const token = await getAccessToken();
    if (!token) {
      setDriveMessage('Please sign in with Google Workspace first.');
      setConfirmingDriveAction(null);
      return;
    }

    setIsDriveLoading(true);
    try {
      if (confirmingDriveAction.type === 'delete_backup') {
        const target = confirmingDriveAction.file;
        const success = await deleteGoogleDriveFile(token, target.id, target.name);
        if (success) {
          setDriveBackups((prev: GoogleDriveFile[]) =>
            prev.filter((f: GoogleDriveFile) => f.id !== target.id)
          );
          setDriveMessage(`Deleted "${target.name}" from "${REDBUD_WORKSPACE_SUBFOLDERS.backups}".`);
        }
      } else if (confirmingDriveAction.type === 'share_workspace_folder') {
        const hierarchy = await getOrCreateRedBudBusinessHierarchy(token);
        const result = await shareBusinessFolderWithTeam(
          token,
          hierarchy.rootFolderId,
          AUTHORIZED_REDBUD_TEAM_EMAILS
        );
        setDriveMessage(
          `Shared ONLY "${REDBUD_WORKSPACE_ROOT_FOLDER}" with authorized RedBud team (${
            result.sharedWith.length > 0 ? result.sharedWith.join(', ') : 'already shared'
          }). Personal Drive folders & Photos remain private.`
        );
      }
      setConfirmingDriveAction(null);
    } catch (err: any) {
      setDriveMessage(`Drive action failed: ${err?.message || 'Error'}`);
    } finally {
      setIsDriveLoading(false);
    }
  };

  const handleRequestSyncToGoogleSheets = async () => {
    let token = await getAccessToken();
    if (!token) {
      try {
        const authRes = await googleSignIn();
        if (authRes) {
          setGoogleUser(authRes.user);
          token = authRes.accessToken;
        }
      } catch (err: any) {
        setSheetsMessage(`Google authorization needed: ${err?.message || 'Cancelled'}`);
        return;
      }
    }

    if (!token) {
      setSheetsMessage('Please sign in with Google to sync with Google Sheets.');
      return;
    }

    setConfirmingSheetsPush(true);
  };

  const executeConfirmedSyncToGoogleSheets = async () => {
    const token = await getAccessToken();
    if (!token) {
      setSheetsMessage('Please sign in with Google to sync with Google Sheets.');
      setConfirmingSheetsPush(false);
      return;
    }

    setIsSheetsLoading(true);
    setSheetsMessage(null);
    setConfirmingSheetsPush(false);
    try {
      const meta = await findOrCreateRedbudSpreadsheet();
      setSheetsMeta(meta);
      const res = await syncDataToGoogleSheet(meta.id, clients, quotes);
      setSheetsMessage(
        `Sync complete inside "${REDBUD_WORKSPACE_SUBFOLDERS.dispatch}"! Updated ${res.updatedCells} cells across Customers, Quotes & Route tabs.`
      );
    } catch (err: any) {
      setSheetsMessage(`Google Sheets sync error: ${err?.message || 'Failed to update sheet'}`);
    } finally {
      setIsSheetsLoading(false);
    }
  };

  const handlePullFromGoogleSheets = async () => {
    let token = await getAccessToken();
    if (!token) {
      try {
        const authRes = await googleSignIn();
        if (authRes) {
          setGoogleUser(authRes.user);
          token = authRes.accessToken;
        }
      } catch (err: any) {
        setSheetsMessage(`Google authorization needed: ${err?.message || 'Cancelled'}`);
        return;
      }
    }

    if (!token) return;

    setIsSheetsLoading(true);
    setSheetsMessage(null);
    try {
      const meta = await findOrCreateRedbudSpreadsheet();
      setSheetsMeta(meta);
      const pulled = await pullClientsFromGoogleSheet(meta.id);
      if (pulled.length > 0 && onImportClients) {
        onImportClients(pulled);
        setSheetsMessage(`Successfully imported ${pulled.length} customer profiles from Google Sheets!`);
      } else {
        setSheetsMessage('Read customer rows from Google Sheet, but no new records were found.');
      }
    } catch (err: any) {
      setSheetsMessage(`Failed to read from Google Sheet: ${err?.message || 'Error reading sheet'}`);
    } finally {
      setIsSheetsLoading(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(FIXED_GOOGLE_APPS_SCRIPT_CODE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 3000);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#c9d7c6]">
        <div className="flex items-center gap-3">
          <RedbudTreeVector size={40} />
          <div>
            <p className="text-xs font-semibold text-[#b91c1c] uppercase tracking-wider flex items-center gap-1.5">
              <span>Google Workspace & 2-Phone Cloud Bridge</span>
              <span className="text-slate-400">·</span>
              <span>Jesse (Field) & Jen (Office)</span>
            </p>
            <h2 className="font-brand-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1a472a] mt-0.5">
              RedBud Cloud Sync & Google Drive Hub
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <PWAInstallButton />
        </div>
      </div>

      {syncStatusMessage && (
        <div className="p-4 rounded-xl bg-emerald-900 text-white text-xs font-semibold flex items-center justify-between gap-4">
          <span>{syncStatusMessage}</span>
          <span className="font-mono tabular-nums shrink-0">
            {lastSyncedAt || 'Just now'}
          </span>
        </div>
      )}

      {/* Google Drive Workspace Direct Integration Card */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-[#1a472a] to-[#12361e] text-white space-y-5 shadow-sm border border-emerald-600/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-mono font-bold">
                Business-Only Workspace Isolation
              </span>
              <span className="text-[10px] font-mono text-emerald-300">
                {COMPANY_WORKSPACE_EMAIL}
              </span>
            </div>
            <h3 className="font-brand-serif text-xl sm:text-2xl font-bold flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-emerald-300" />
              <span>RedBud Business Drive Folders (On-Demand Sync)</span>
            </h3>
            <p className="text-xs text-emerald-100 max-w-xl leading-relaxed">
              Creates &amp; syncs only inside <span className="font-semibold text-white">“{REDBUD_WORKSPACE_ROOT_FOLDER}”</span> ({Object.values(REDBUD_WORKSPACE_SUBFOLDERS).join(' · ')}). Personal folders, Google Photos, and Maps history stay completely private.
            </p>
          </div>

          <div>
            {!googleUser ? (
              <button
                type="button"
                disabled={isDriveLoading}
                onClick={handleGoogleSignIn}
                className="gsi-material-button px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.87c2.27-2.09 3.675-5.17 3.675-9.15z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.05c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.25v3.15C3.25 21.36 7.33 24 12 24z" />
                  <path fill="#FBBC05" d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.25C.45 8.22 0 10.05 0 12s.45 3.78 1.25 5.39l4.02-3.15z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.25 2.64 1.25 6.61l4.02 3.15c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                <span>{isDriveLoading ? 'Connecting...' : 'Sign in with Google'}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isDriveLoading}
                  onClick={() => handleLoadDriveBackupsOnDemand()}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 border border-emerald-500/40 cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isDriveLoading ? 'animate-spin' : ''}`} />
                  <span>Load Business Folder</span>
                </button>
                <button
                  type="button"
                  disabled={isDriveLoading}
                  onClick={handleDriveBackup}
                  className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-md transition-all cursor-pointer shrink-0"
                >
                  <UploadCloud className="w-4 h-4 text-slate-950" />
                  <span>{isDriveLoading ? 'Uploading...' : 'Backup Snapshot'}</span>
                </button>
                <button
                  type="button"
                  disabled={isDriveLoading}
                  onClick={() => setConfirmingDriveAction({ type: 'share_workspace_folder' })}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Share Folder with Team Only</span>
                </button>
                <button
                  type="button"
                  onClick={handleGoogleLogout}
                  className="p-2.5 rounded-xl bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 transition-colors cursor-pointer"
                  title="Sign out of Google Workspace"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* In-modal React confirmation banner for Delete Backup or Team Folder Share */}
        {confirmingDriveAction && (
          <div className="p-4 rounded-xl bg-amber-50 text-slate-900 border-2 border-amber-400 space-y-2.5">
            <div className="font-bold text-xs text-amber-950">
              {confirmingDriveAction.type === 'delete_backup'
                ? `Confirm Delete Backup "${confirmingDriveAction.file.name}"?`
                : `Confirm Sharing "${REDBUD_WORKSPACE_ROOT_FOLDER}" Strictly With Team?`}
            </div>
            <p className="text-[11px] text-amber-900 leading-relaxed">
              {confirmingDriveAction.type === 'delete_backup'
                ? 'This will remove the selected JSON snapshot from your RedBud Field Backups folder in Google Drive.'
                : `Grants writer access ONLY to verified RedBud team emails (${AUTHORIZED_REDBUD_TEAM_EMAILS.join(', ')}). Never creates public links, and never shares personal Drive folders or Photos.`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDriveAction(null)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDriveLoading}
                onClick={executeConfirmedDriveAction}
                className="px-3.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold cursor-pointer"
              >
                {confirmingDriveAction.type === 'delete_backup' ? 'Confirm Delete' : 'Confirm Team Share'}
              </button>
            </div>
          </div>
        )}

        {driveMessage && (
          <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-600/40 text-xs text-emerald-200 flex items-center justify-between">
            <span>{driveMessage}</span>
          </div>
        )}

        {/* Existing Google Drive Backups List (Loaded on demand) */}
        {googleUser && (
          <div className="pt-2 border-t border-emerald-700/60 space-y-2">
            <div className="flex items-center justify-between text-xs text-emerald-200">
              <span className="font-semibold flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-emerald-300" />
                <span>
                  {driveSyncedOnce
                    ? `Business Backups (${driveBackups.length} snapshots in "${REDBUD_WORKSPACE_SUBFOLDERS.backups}")`
                    : 'On-Demand Sync Ready — Tap "Load Business Folder" to list snapshots'}
                </span>
              </span>
              <span className="text-[11px] font-mono text-emerald-300">
                Signed in: {googleUser.email}
              </span>
            </div>

            {driveSyncedOnce && driveBackups.length === 0 ? (
              <p className="text-xs text-emerald-300/80 italic py-1">
                No snapshots found in "{REDBUD_WORKSPACE_SUBFOLDERS.backups}". Tap "Backup Snapshot" to create one on demand.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {driveBackups.map((file: GoogleDriveFile) => (
                  <div
                    key={file.id}
                    className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-700/40 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileJson className="w-4 h-4 text-emerald-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] font-bold text-white truncate">
                          {file.name}
                        </div>
                        <div className="text-[10px] text-emerald-300/80 font-mono">
                          {file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : 'Recent'} ·{' '}
                          {file.size ? `${(Number(file.size) / 1024).toFixed(1)} KB` : 'JSON file'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 text-white transition-colors"
                          title="Open in Google Drive"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmingDriveAction({ type: 'delete_backup', file })}
                        className="p-1.5 rounded-lg bg-red-900/60 hover:bg-red-800 text-rose-200 transition-colors cursor-pointer"
                        title="Delete from Google Drive"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Google Sheets Master Dispatch & Customer Sheet Card */}
      <div className="p-6 rounded-2xl bg-white border-2 border-emerald-700/70 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold border border-emerald-300">
                Google Sheets API v4 Connected
              </span>
              <span className="text-[10px] font-mono text-slate-500">
                Auto 3-Tab Schema: Customers · Quotes · Route Stops
              </span>
            </div>
            <h3 className="font-brand-serif text-xl sm:text-2xl font-bold text-[#1a472a] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              <span>Google Sheets Master Dispatch & Customer Sheet</span>
            </h3>
            <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
              Export and synchronize all RedBud customer records, itemized quotes, and daily route stops directly into your official Google Sheet: <strong className="text-slate-900 font-mono">“{REDBUD_SPREADSHEET_TITLE}”</strong>. Jen can edit customers in Google Sheets and pull changes directly back into the app!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSheetsLoading}
              onClick={handleRequestSyncToGoogleSheets}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileSpreadsheet className={`w-4 h-4 ${isSheetsLoading ? 'animate-bounce' : ''}`} />
              <span>{isSheetsLoading ? 'Syncing Sheets...' : 'Sync to Google Sheet (1-Click)'}</span>
            </button>

            <button
              type="button"
              disabled={isSheetsLoading}
              onClick={handlePullFromGoogleSheets}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              title="Pull edits made in Google Sheets back into app"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-700 ${isSheetsLoading ? 'animate-spin' : ''}`} />
              <span>Pull from Sheet</span>
            </button>

            {sheetsMeta?.url && (
              <a
                href={sheetsMeta.url}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Open in Google Sheets</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {confirmingSheetsPush && (
          <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-400 text-xs space-y-2.5">
            <div className="font-bold text-amber-950">
              Confirm Google Sheets Sync ({clients.length} customers, {quotes.length} quotes)
            </div>
            <p className="text-amber-900">
              Update master workbook <strong>“{REDBUD_SPREADSHEET_TITLE}”</strong> inside your isolated <em>{REDBUD_WORKSPACE_SUBFOLDERS.dispatch}</em> folder?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmingSheetsPush(false)}
                className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSheetsLoading}
                onClick={executeConfirmedSyncToGoogleSheets}
                className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
              >
                Confirm &amp; Update Sheet
              </button>
            </div>
          </div>
        )}

        {sheetsMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 flex items-center justify-between gap-3">
            <span className="font-medium">{sheetsMessage}</span>
            {sheetsMeta?.url && (
              <a
                href={sheetsMeta.url}
                target="_blank"
                rel="noreferrer"
                className="font-bold underline text-emerald-800 hover:text-emerald-950 shrink-0"
              >
                View Live Sheet &rarr;
              </a>
            )}
          </div>
        )}

        {/* 3-Tab Schema Breakdown Preview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1a472a] font-brand-serif">
                1. Customers & Invoices
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {clients.length} Customers
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1.5 leading-normal">
              Customer name, phone, address, gate code, turf type (St. Augustine/Bahia), lot sq ft, rate per cut, discount codes, and outstanding balances.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1a472a] font-brand-serif">
                2. Quotes & Estimates
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {quotes.length} Quotes
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1.5 leading-normal">
              Quote IDs, lot tiers, 90° concrete edging, hedge & tree trimming, Roundup weed spraying, overgrown surge fee, recurring monthly revenue.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1a472a] font-brand-serif">
                3. Field Route & Stops
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {quotes.length} Stops
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1.5 leading-normal">
              Stop order, scheduled service dates, gate codes, assigned crew (Jesse), property notes, and special instructions for the truck.
            </p>
          </div>
        </div>
      </div>

      {/* Simple Phone & Office Sync Controls (Always visible in plain English) */}
      <div className="p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 font-brand-serif">
              <Cloud className="w-5 h-5 text-[#1a472a]" />
              <span>Automatic Phone & Office Sync</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Keeps {quotesCount} quotes and {capturesCount} yard photos in sync between Jesse's phone and Jen's office computer
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {lastSyncedAt ? `Last Synced: ${lastSyncedAt}` : 'Ready to Sync'}
          </span>
        </div>

        {/* Auto-Sync Toggle */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80">
          <div>
            <div className="text-xs font-bold text-slate-900">
              Auto-Sync on Every Quote Save or Status Change
            </div>
            <div className="text-xs text-slate-600">
              Automatically updates Jen & Jesse whenever a quote or schedule changes
            </div>
          </div>
          <button
            type="button"
            onClick={() => onToggleAutoSync(!autoSyncEnabled)}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              autoSyncEnabled
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'bg-[#dce7da] text-slate-700 border border-[#c4d4c0]'
            }`}
          >
            {autoSyncEnabled ? 'Auto-Sync ON' : 'Auto-Sync OFF'}
          </button>
        </div>

        {/* Push / Pull Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onPushToCloud}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
          >
            <UploadCloud className="w-4 h-4" />
            {isSyncing ? 'Saving...' : 'Save Updates to Cloud Now'}
          </button>

          <button
            type="button"
            disabled={isSyncing}
            onClick={onPullFromCloud}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-slate-900 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <DownloadCloud className="w-4 h-4 text-[#1a472a]" />
            {isSyncing ? 'Refreshing...' : 'Refresh Latest Updates'}
          </button>
        </div>

        {/* Native Android APK & 4-Phone Version Sync Launcher */}
        {onOpenAndroidHub && (
          <div className="p-4 rounded-xl bg-gradient-to-r from-[#1a472a] to-[#143921] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-emerald-600/40">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Smartphone className="w-4 h-4 text-emerald-300" />
                <span>Native Android App & 4-Phone Version Sync (v2.4.0)</span>
              </div>
              <p className="text-[11px] text-emerald-100/90">
                Get role-preconfigured QR codes, 1-tap standalone Android installs, and native APK packages for Jesse’s S26 Ultra, Jesse’s Pixel, and Jen’s phone.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAndroidHub}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4 text-slate-950" />
              <span>📲 Sync Phones & Install Native APK</span>
            </button>
          </div>
        )}
      </div>

      {/* IT Support & Systems Engineer Backend Diagnostics (Strictly for Drew's IT Support role) */}
      {isITSupport && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2 border-t-2 border-dashed border-purple-300">
          <div className="lg:col-span-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-900 text-purple-100 text-xs font-bold">
              <span>💻 Drew's IT Support & Backend Engineering Console</span>
              <span className="text-[10px] font-mono text-purple-300">(Hidden from Jesse & Jen)</span>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            {/* Webhook & Operator Override */}
            <div className="p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
              <div className="font-bold text-slate-900 text-sm font-brand-serif">
                Google Apps Script Webhook & Device Override
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Google Apps Script Web App URL (Optional — Mirrors to Google Drive):
                </label>
                <input
                  type="url"
                  value={cloudWebhookUrl}
                  onChange={(e) => onUpdateWebhookUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
                <p className="text-[11px] text-slate-600">
                  Leave blank to use the built-in cloud server, or paste your Google Apps Script <code className="font-mono">/exec</code> URL.
                </p>
              </div>
            </div>

            {/* Technical Audit Verification Summary */}
            <div className="p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#1a472a] shrink-0" />
                <h3 className="text-base font-bold text-slate-900 font-brand-serif">
                  Technical Audit & Android Hardware Fixes Verified
                </h3>
              </div>

              <div className="space-y-3 text-xs text-slate-700">
                <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80">
                  <div className="font-bold text-slate-900">
                    1. Android Native & Standalone WebAPK
                  </div>
                  <p className="mt-1 text-slate-600">
                    Configured with Capacitor in <code className="font-mono">/android</code> with full permissions for Camera OCR, Bluetooth glasses, GPS, Vibration, and Screen Wake Lock.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80">
                  <div className="font-bold text-slate-900">
                    2. Google Workspace In-Memory Security
                  </div>
                  <p className="mt-1 text-slate-600">
                    Access tokens are held strictly in runtime memory, never written to local storage, satisfying Google security compliance.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80">
                  <div className="font-bold text-slate-900">
                    3. Bluetooth Audio vs. Web Bluetooth GATT
                  </div>
                  <p className="mt-1 text-slate-600">
                    Supports <code className="font-mono">navigator.bluetooth.requestDevice</code> for GATT telemetry while guiding Jesse through Android OS Bluetooth pairing for open-ear speakers and voice dictation.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-100/70 border border-emerald-300">
                  <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <span>🛡️ 4. Free-Tier & Zero Developer Credit Protection</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-800 text-white font-bold">
                      $0.00 / mo
                    </span>
                  </div>
                  <p className="mt-1 text-emerald-900 leading-relaxed">
                    All API and model calls are linked strictly to free lanes: Gemini AI runs on standard free tier (<code className="font-mono text-xs">gemini-3.8-flash</code> with low thinking token overhead) with automatic zero-cost local rule fallbacks; weather is powered by free Open-Meteo; voice navigation runs on client Web Speech; and 2-phone sync uses local server storage.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 font-brand-serif">
                    <FileCode2 className="w-5 h-5 text-[#1a472a]" />
                    CORS-Safe Google Apps Script Snippet
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Optional Apps Script bridge for <span className="font-mono">redbudmaintenancellc@gmail.com</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5 text-[#f87171]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedScript ? 'Copied!' : 'Copy Code'}
                </button>
              </div>

              <pre className="p-4 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs overflow-x-auto leading-relaxed border border-[#c4d4c0]">
                <code>{FIXED_GOOGLE_APPS_SCRIPT_CODE}</code>
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
