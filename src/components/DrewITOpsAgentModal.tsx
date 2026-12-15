import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  AudioLines,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  Loader2,
  Lock,
  Mail,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  AuthenticatedRedbudUser,
  DREW_IT_ALERT_EMAIL,
  isAuthorizedDrewITSession,
  redbudAuth,
} from '../services/authService';
import {
  auth as firebaseAuth,
  getAccessToken,
  googleSignIn,
  initAuth,
} from '../services/googleDriveService';
import {
  askDrewITAgent,
  executeApprovedITProposal,
  fetchITSystemHealth,
  fetchRecentITAlertEmails,
  ITAlertEmailDraft,
  ITAlertPreferences,
  ITChangeProposal,
  ITGmailAlertMessage,
  ITSystemHealthSnapshot,
  recordITGmailAlertAudit,
  rejectITProposal,
  saveITAlertPreferences,
  sendITAlertEmailViaGmail,
} from '../services/itOpsService';
import {
  GeminiLiveVoiceName,
  useGeminiLiveVoice,
} from '../hooks/useGeminiLiveVoice';
import { NavigationTab, OperatorId } from '../types';
import { offlineQueue } from '../services/offlineQueueService';

interface DrewITOpsAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  authUser: AuthenticatedRedbudUser | null;
  activeOperatorId: OperatorId;
  currentTab: NavigationTab;
  clientCount: number;
  quoteCount: number;
  taskCount: number;
  captureCount: number;
  onSelectOperator?: (operatorId: OperatorId, displayName: string) => void;
  onExecuteClientEffect?: (effect: { type: string; payload?: Record<string, unknown> }) => void;
}

type ITOpsTab = 'agent' | 'monitor' | 'approvals' | 'alerts';

interface ITChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: string;
  proposalId?: string;
}

const VOICE_OPTIONS: GeminiLiveVoiceName[] = ['Charon', 'Zephyr', 'Puck', 'Kore', 'Fenrir'];

function formatUptime(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${s}s`;
  if (mins > 0) return `${mins}m ${s}s`;
  return `${s}s`;
}

export const DrewITOpsAgentModal: React.FC<DrewITOpsAgentModalProps> = ({
  isOpen,
  onClose,
  authUser,
  activeOperatorId,
  currentTab,
  clientCount,
  quoteCount,
  taskCount,
  captureCount,
  onSelectOperator,
  onExecuteClientEffect,
}) => {
  const isAuthorized = isAuthorizedDrewITSession(authUser, activeOperatorId);
  const verifiedEmail = isAuthorized ? authUser?.email || DREW_IT_ALERT_EMAIL : '';

  const [activeTab, setActiveTab] = useState<ITOpsTab>('agent');

  // IT Security Gate login state (when not signed in as Drew's IT account)
  const [loginEmail, setLoginEmail] = useState<string>(DREW_IT_ALERT_EMAIL);
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Live telemetry & approval state
  const [health, setHealth] = useState<ITSystemHealthSnapshot | null>(null);
  const [isLoadingHealth, setIsLoadingHealth] = useState<boolean>(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ITChatEntry[]>([
    {
      id: 'it-welcome',
      role: 'assistant',
      content: `Drew IT Operations & Security Agent online. Linked alert target: ${DREW_IT_ALERT_EMAIL}. Ask me to inspect system health, audit security, diagnose code/sync issues, or stage a repair or Gmail alert — all serious changes and outgoing emails strictly require your explicit approval first.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      source: 'system',
    },
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Approval confirmation inputs keyed by proposalId
  const [confirmInputs, setConfirmInputs] = useState<Record<string, string>>({});
  const [processingProposalId, setProcessingProposalId] = useState<string | null>(null);

  // Gmail real OAuth token & alert drafts state (strictly in memory)
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(null);
  const [gmailAccountEmail, setGmailAccountEmail] = useState<string | null>(null);
  const [isConnectingGmail, setIsConnectingGmail] = useState<boolean>(false);
  const [stagedAlertDrafts, setStagedAlertDrafts] = useState<ITAlertEmailDraft[]>([]);
  const [sendingDraftId, setSendingDraftId] = useState<string | null>(null);
  const [recentGmailAlerts, setRecentGmailAlerts] = useState<ITGmailAlertMessage[]>([]);
  const [loadingGmailInbox, setLoadingGmailInbox] = useState<boolean>(false);

  // Manual alert composer (stages into approval card before sending!)
  const [composeSubject, setComposeSubject] = useState<string>(
    '[RedBud IT Ops] System Operations & Security Update'
  );
  const [composeSeverity, setComposeSeverity] = useState<'info' | 'warning' | 'critical'>('info');
  const [composeBody, setComposeBody] = useState<string>('');

  // Alert preferences
  const [alertPrefs, setAlertPrefs] = useState<ITAlertPreferences>({
    recipientEmail: DREW_IT_ALERT_EMAIL,
    alertOnCriticalErrors: true,
    alertOnSyncDrift: true,
    alertOnUnauthorizedAccess: true,
    alertOnChangeApprovals: true,
    digestFrequency: 'immediate',
  });
  const [savingPrefs, setSavingPrefs] = useState<boolean>(false);

  const clientTelemetry = useMemo(
    () => ({
      activeScreen: currentTab,
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
      offlineQueuePending: offlineQueue.getPendingCount(),
      clientCount,
      quoteCount,
      taskCount,
      captureCount,
      authGateRequired: redbudAuth.isAuthGateRequired(),
      gmailLinkedInMemory: Boolean(gmailAccessToken),
    }),
    [currentTab, clientCount, quoteCount, taskCount, captureCount, gmailAccessToken]
  );

  const liveWorkspaceContext = useMemo(() => {
    const pendingCount =
      health?.proposals.filter((p) => p.status === 'pending_approval').length ?? 0;
    return [
      `Screen: ${currentTab}.`,
      `Online: ${clientTelemetry.online}, OfflineQueue: ${clientTelemetry.offlineQueuePending}.`,
      `Clients: ${clientCount}, Quotes: ${quoteCount}, Tasks: ${taskCount}, Captures: ${captureCount}.`,
      `Pending IT Approvals: ${pendingCount}.`,
      `Gmail linked: ${Boolean(gmailAccessToken)} (target: ${DREW_IT_ALERT_EMAIL}).`,
    ].join(' ');
  }, [
    currentTab,
    clientTelemetry.online,
    clientTelemetry.offlineQueuePending,
    clientCount,
    quoteCount,
    taskCount,
    captureCount,
    health?.proposals,
    gmailAccessToken,
  ]);

  const liveVoice = useGeminiLiveVoice({
    mode: 'drew_it_ops',
    operatorName: 'Drew',
    operatorRole: 'IT Systems Architect',
    workspaceContext: liveWorkspaceContext,
    onTurnCommitted: ({ userText, modelText }) => {
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const entries: ITChatEntry[] = [];
      if (userText) {
        entries.push({
          id: `lv-u-${Date.now()}`,
          role: 'user',
          content: userText,
          timestamp: now,
          source: 'live-voice',
        });
      }
      if (modelText) {
        entries.push({
          id: `lv-a-${Date.now() + 1}`,
          role: 'assistant',
          content: modelText,
          timestamp: now,
          source: 'gemini-3.8-live',
        });
      }
      if (entries.length > 0) {
        setChatMessages((prev) => [...prev, ...entries]);
      }
    },
  });

  // Stop live voice automatically if modal closes or IT session logs out
  const liveVoiceDisconnectRef = useRef(liveVoice.disconnect);
  liveVoiceDisconnectRef.current = liveVoice.disconnect;
  useEffect(() => {
    if (!isOpen || !isAuthorized) {
      liveVoiceDisconnectRef.current();
    }
  }, [isOpen, isAuthorized]);

  // Keep Gmail OAuth in-memory token synced with Firebase Auth
  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    getAccessToken().then((token) => {
      if (mounted && token) {
        setGmailAccessToken(token);
        setGmailAccountEmail(firebaseAuth.currentUser?.email || DREW_IT_ALERT_EMAIL);
      }
    });
    const unsub = initAuth(
      (user, token) => {
        if (!mounted) return;
        setGmailAccessToken(token);
        setGmailAccountEmail(user.email || DREW_IT_ALERT_EMAIL);
      },
      () => {
        if (!mounted) return;
        setGmailAccessToken(null);
      }
    );
    return () => {
      mounted = false;
      unsub();
    };
  }, [isOpen]);

  const loadHealth = useCallback(async () => {
    if (!isAuthorized || !verifiedEmail) return;
    setIsLoadingHealth(true);
    setHealthError(null);
    try {
      const snapshot = await fetchITSystemHealth(verifiedEmail);
      setHealth(snapshot);
      if (snapshot.alertPreferences) {
        setAlertPrefs(snapshot.alertPreferences);
      }
    } catch (err) {
      setHealthError(err instanceof Error ? err.message : 'Unable to load IT system health.');
    } finally {
      setIsLoadingHealth(false);
    }
  }, [isAuthorized, verifiedEmail]);

  useEffect(() => {
    if (isOpen && isAuthorized) {
      loadHealth();
    }
  }, [isOpen, isAuthorized, loadHealth]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, liveVoice.liveUserTranscript, liveVoice.liveModelTranscript]);

  const loadGmailInboxAlerts = useCallback(async (token: string) => {
    setLoadingGmailInbox(true);
    try {
      const items = await fetchRecentITAlertEmails(token);
      setRecentGmailAlerts(items);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not fetch recent Gmail IT alerts.',
      });
    } finally {
      setLoadingGmailInbox(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && isAuthorized && gmailAccessToken && activeTab === 'alerts') {
      loadGmailInboxAlerts(gmailAccessToken);
    }
  }, [isOpen, isAuthorized, gmailAccessToken, activeTab, loadGmailInboxAlerts]);

  if (!isOpen) return null;

  const pendingProposals = (health?.proposals || []).filter(
    (p) => p.status === 'pending_approval'
  );
  const completedProposals = (health?.proposals || []).filter(
    (p) => p.status !== 'pending_approval'
  );

  // Handlers for IT Security Lock Screen
  const handleITEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (cleanEmail !== DREW_IT_ALERT_EMAIL) {
      setLoginError(`Access restricted: Only Drew's IT account (${DREW_IT_ALERT_EMAIL}) may unlock IT Operations.`);
      return;
    }
    setLoginLoading(true);
    try {
      const user = await redbudAuth.loginWithEmailPassword(cleanEmail, loginPassword);
      if (!isAuthorizedDrewITSession(user, 'it-support')) {
        setLoginError(`Signed-in account does not hold IT Support privileges.`);
        return;
      }
      onSelectOperator?.('it-support', user.displayName);
      setLoginPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'IT login failed.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleITGoogleSignIn = async () => {
    setLoginError(null);
    setIsConnectingGmail(true);
    try {
      const res = await googleSignIn();
      if (!res) throw new Error('Google Sign-In did not return a session.');
      const signedEmail = (res.user.email || '').trim().toLowerCase();
      setGmailAccessToken(res.accessToken);
      setGmailAccountEmail(res.user.email || DREW_IT_ALERT_EMAIL);

      if (!isAuthorized) {
        if (signedEmail !== DREW_IT_ALERT_EMAIL) {
          setLoginError(
            `Signed into Google as ${res.user.email}, but IT Operations is locked exclusively to ${DREW_IT_ALERT_EMAIL}.`
          );
          return;
        }
        onSelectOperator?.('it-support', res.user.displayName || 'Drew (IT Support)');
      } else {
        setStatusBanner({
          type: 'success',
          text: `Connected Gmail Workspace (${res.user.email || DREW_IT_ALERT_EMAIL}) for approved IT alerts.`,
        });
        loadGmailInboxAlerts(res.accessToken);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.';
      if (!isAuthorized) setLoginError(msg);
      else setStatusBanner({ type: 'error', text: msg });
    } finally {
      setIsConnectingGmail(false);
    }
  };

  const handleSendAgentPrompt = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? chatInput).trim();
    if (!text || isSendingChat || !isAuthorized) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: text, timestamp: now },
    ]);
    if (!overridePrompt) setChatInput('');
    setIsSendingChat(true);
    setStatusBanner(null);

    try {
      const historyPayload = chatMessages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await askDrewITAgent({
        operatorEmail: verifiedEmail,
        prompt: text,
        clientTelemetry,
        history: historyPayload,
      });

      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          source: res.source,
          proposalId: res.proposedAction?.id,
        },
      ]);

      setHealth((prev) =>
        prev
          ? {
              ...prev,
              proposals: res.proposals,
              auditLog: res.auditLog,
            }
          : prev
      );

      if (res.suggestedAlertEmail) {
        setStagedAlertDrafts((prev) => [
          {
            ...res.suggestedAlertEmail!,
            to: DREW_IT_ALERT_EMAIL,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev,
        ]);
        setStatusBanner({
          type: 'info',
          text: `Staged Gmail alert draft for ${DREW_IT_ALERT_EMAIL} — review & approve in the Gmail Alerts tab before sending.`,
        });
      } else if (res.proposedAction) {
        setStatusBanner({
          type: 'info',
          text: `Staged approval-required action "${res.proposedAction.title}" — nothing executed until you approve it.`,
        });
      }
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `IT Ops Agent error: ${err instanceof Error ? err.message : 'Request failed.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleApproveProposal = async (proposal: ITChangeProposal) => {
    setProcessingProposalId(proposal.id);
    setStatusBanner(null);
    try {
      const phrase = confirmInputs[proposal.id] || '';
      const result = await executeApprovedITProposal({
        operatorEmail: verifiedEmail,
        proposalId: proposal.id,
        confirmationPhrase: phrase,
      });
      setHealth(result.health);
      if (result.clientEffect) {
        onExecuteClientEffect?.(result.clientEffect);
      }
      setConfirmInputs((prev) => {
        const next = { ...prev };
        delete next[proposal.id];
        return next;
      });
      setStatusBanner({
        type: 'success',
        text: `Approved & executed "${proposal.title}": ${result.executionResult}`,
      });

      // Stage an optional confirmation email draft to majikmyc@gmail.com if alertOnChangeApprovals is enabled
      if (alertPrefs.alertOnChangeApprovals) {
        setStagedAlertDrafts((prev) => [
          {
            id: `alert-exec-${Date.now()}`,
            to: DREW_IT_ALERT_EMAIL,
            subject: `[RedBud IT Ops] Change Executed: ${proposal.title}`,
            severity: proposal.severity === 'critical' || proposal.severity === 'high' ? 'warning' : 'info',
            body: [
              `Approved IT Operations Change Confirmation`,
              `Action: ${proposal.title} (${proposal.actionType})`,
              `Severity: ${proposal.severity.toUpperCase()}`,
              `Approved By: ${verifiedEmail}`,
              `Result: ${result.executionResult}`,
              result.backupFile ? `Pre-Change Backup: ${result.backupFile}` : '',
              `Timestamp: ${new Date().toISOString()}`,
            ]
              .filter(Boolean)
              .join('\n'),
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev,
        ]);
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to execute approved change.',
      });
    } finally {
      setProcessingProposalId(null);
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    setProcessingProposalId(proposalId);
    setStatusBanner(null);
    try {
      const res = await rejectITProposal({
        operatorEmail: verifiedEmail,
        proposalId,
      });
      setHealth((prev) =>
        prev
          ? {
              ...prev,
              proposals: res.proposals,
              auditLog: res.auditLog,
            }
          : prev
      );
      setStatusBanner({
        type: 'info',
        text: 'Change proposal rejected and logged to the IT security audit trail. No modifications made.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not reject proposal.',
      });
    } finally {
      setProcessingProposalId(null);
    }
  };

  const handleStageManualAlertDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeSubject.trim() || !composeBody.trim()) return;
    setStagedAlertDrafts((prev) => [
      {
        id: `manual-alert-${Date.now()}`,
        to: DREW_IT_ALERT_EMAIL,
        subject: composeSubject.trim(),
        severity: composeSeverity,
        body: composeBody.trim(),
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev,
    ]);
    setComposeBody('');
    setStatusBanner({
      type: 'info',
      text: `Staged alert email for ${DREW_IT_ALERT_EMAIL}. Review and click "Approve & Send via Gmail" below.`,
    });
  };

  const handleStageQuickHealthDigest = () => {
    const h = health;
    const summaryLines = h
      ? [
          `RedBud Lawn Maintenance Hub — Live IT System & Security Digest`,
          `Timestamp: ${h.checkedAt}`,
          `Health Status: ${h.status.toUpperCase()}`,
          `Release: v${h.server.appVersion} (build ${h.server.buildCode}, ID ${h.server.releaseId})`,
          `Server Uptime: ${formatUptime(h.server.uptimeSec)} · Heap: ${h.server.heapUsedMb}/${h.server.heapTotalMb} MB · Live Voice Sockets: ${h.server.activeLiveVoiceSockets}`,
          `Sync Storage: ${h.syncStorage.clientCount} clients, ${h.syncStorage.quoteCount} quotes, ${h.syncStorage.taskCount} tasks (${h.syncStorage.sizeKb} KB)`,
          `Integrity Issues: ${h.syncStorage.integrityIssues.length === 0 ? 'None' : h.syncStorage.integrityIssues.join('; ')}`,
          `Pending Security Approvals: ${pendingProposals.length}`,
          `Offline Outbox Queue (this device): ${clientTelemetry.offlineQueuePending}`,
        ]
      : ['RedBud Lawn Maintenance Hub — IT Health Digest requested by Drew.'];

    setStagedAlertDrafts((prev) => [
      {
        id: `digest-${Date.now()}`,
        to: DREW_IT_ALERT_EMAIL,
        subject: `[RedBud IT Ops] Live Health & Security Digest (${h?.status.toUpperCase() || 'STATUS'})`,
        severity: h?.status === 'healthy' ? 'info' : 'warning',
        body: summaryLines.join('\n'),
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev,
    ]);
    setActiveTab('alerts');
  };

  const handleApproveAndSendGmailDraft = async (draft: ITAlertEmailDraft) => {
    if (!gmailAccessToken) {
      setStatusBanner({
        type: 'error',
        text: 'Connect Google Workspace Gmail first using "Sign in with Google" to send real alerts.',
      });
      return;
    }
    setSendingDraftId(draft.id);
    setStatusBanner(null);
    try {
      const sent = await sendITAlertEmailViaGmail(gmailAccessToken, {
        ...draft,
        to: DREW_IT_ALERT_EMAIL,
      });
      setStagedAlertDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      const auditRes = await recordITGmailAlertAudit({
        operatorEmail: verifiedEmail,
        subject: draft.subject,
        messageId: sent.id,
      });
      setHealth((prev) => (prev ? { ...prev, auditLog: auditRes.auditLog } : prev));
      setStatusBanner({
        type: 'success',
        text: `Alert email approved and sent via Gmail API to ${DREW_IT_ALERT_EMAIL} (ID: ${sent.id}).`,
      });
      loadGmailInboxAlerts(gmailAccessToken);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send Gmail alert.',
      });
    } finally {
      setSendingDraftId(null);
    }
  };

  const handleSaveAlertPrefs = async (nextPrefs: ITAlertPreferences) => {
    setAlertPrefs(nextPrefs);
    setSavingPrefs(true);
    try {
      const res = await saveITAlertPreferences({
        operatorEmail: verifiedEmail,
        alertPreferences: nextPrefs,
      });
      setAlertPrefs(res.alertPreferences);
      setHealth((prev) => (prev ? { ...prev, auditLog: res.auditLog } : prev));
      setStatusBanner({
        type: 'success',
        text: `Saved alert notification preferences for ${DREW_IT_ALERT_EMAIL}.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save alert preferences.',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const activeLevel = liveVoice.isModelSpeaking ? liveVoice.outputLevel : liveVoice.inputLevel;
  const barMultipliers = [0.45, 0.85, 1.0, 0.72, 0.92, 0.55];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Drew IT Operations, Security and Developer Agent"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] bg-slate-950 text-slate-100 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Console Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-400/40 text-indigo-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-sans font-bold text-sm sm:text-base text-white tracking-tight truncate">
                  Drew IT Operations, Security &amp; Dev Agent
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-200 border border-indigo-700/70">
                  IT-ONLY · APPROVAL GATED
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Linked Alert Inbox: <span className="font-mono text-emerald-300">{DREW_IT_ALERT_EMAIL}</span>
                {isAuthorized && authUser ? ` · Verified Session: ${authUser.email}` : ' · Locked'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAuthorized && (
              <button
                type="button"
                onClick={loadHealth}
                disabled={isLoadingHealth}
                className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-700 cursor-pointer disabled:opacity-50"
                title="Refresh live system telemetry"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHealth ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close Drew IT Operations Console"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* HARD SECURITY LOCK GATE when not authenticated as Drew's IT account */}
        {!isAuthorized ? (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 flex items-center justify-center bg-slate-950">
            <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-rose-950/70 border border-rose-700/60 text-rose-300 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    IT Account Authentication Required
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Drew&apos;s live voice ops agent, system monitor, Gmail alerts, and approval-gated change controls are restricted strictly to <span className="font-mono text-emerald-300">{DREW_IT_ALERT_EMAIL}</span>.
                  </p>
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-700/60 text-rose-200 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              {/* Official Google Sign-In Button */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleITGoogleSignIn}
                  disabled={isConnectingGmail}
                  className="w-full h-11 px-4 rounded-lg bg-white hover:bg-slate-100 text-slate-800 font-medium text-sm border border-slate-300 shadow-xs inline-flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>
                    {isConnectingGmail ? 'Verifying Google IT Account...' : 'Sign in with Google (majikmyc@gmail.com)'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-400 text-center">
                  Signs into Drew&apos;s IT session and links Gmail alerts simultaneously.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-800" />
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  or IT Vault Credentials
                </span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              <form onSubmit={handleITEmailLogin} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    IT Account Email
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder={DREW_IT_ALERT_EMAIL}
                    className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    IT Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter Drew IT password"
                      className="w-full h-10 px-3 pr-10 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full h-10 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loginLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>Unlock Drew IT Operations</span>
                </button>
              </form>
            </div>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="px-4 bg-slate-900/90 border-b border-slate-800 flex items-center gap-1 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('agent')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'agent'
                    ? 'border-indigo-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <AudioLines className="w-3.5 h-3.5 text-indigo-400" />
                <span>Live Voice &amp; Ops Agent</span>
                {liveVoice.isLive && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('monitor')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'monitor'
                    ? 'border-indigo-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>System Monitor</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('approvals')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'approvals'
                    ? 'border-indigo-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span>Approval Queue</span>
                {pendingProposals.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 text-[10px] font-mono font-bold">
                    {pendingProposals.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('alerts')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'alerts'
                    ? 'border-indigo-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Mail className="w-3.5 h-3.5 text-sky-400" />
                <span>Gmail Alerts ({DREW_IT_ALERT_EMAIL})</span>
                {stagedAlertDrafts.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-200 border border-sky-500/40 text-[10px] font-mono font-bold">
                    {stagedAlertDrafts.length}
                  </span>
                )}
              </button>
            </div>

            {/* Status / Error Banner */}
            {(statusBanner || healthError) && (
              <div
                className={`px-4 py-2 text-xs flex items-center justify-between gap-2 border-b shrink-0 ${
                  healthError || statusBanner?.type === 'error'
                    ? 'bg-rose-950/70 text-rose-200 border-rose-800/70'
                    : statusBanner?.type === 'success'
                    ? 'bg-emerald-950/70 text-emerald-200 border-emerald-800/70'
                    : 'bg-indigo-950/70 text-indigo-200 border-indigo-800/70'
                }`}
              >
                <span>{healthError || statusBanner?.text}</span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusBanner(null);
                    setHealthError(null);
                  }}
                  className="text-current opacity-75 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* TAB 1: LIVE VOICE & OPS / SECURITY / DEV CHAT */}
            {activeTab === 'agent' && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* Real-Time Gemini 3.8 Live Voice Bar */}
                <div
                  className={`px-4 py-3 border-b shrink-0 transition-colors ${
                    liveVoice.isLive
                      ? 'bg-indigo-950/80 border-indigo-700/70'
                      : 'bg-slate-900/70 border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          liveVoice.isLive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-indigo-300 border border-slate-700'
                        }`}
                      >
                        {liveVoice.isConnecting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <AudioLines className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-2">
                          <span>Drew IT Ops Live Voice</span>
                          {liveVoice.isLive && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              {liveVoice.isModelSpeaking ? 'SPEAKING' : 'LISTENING'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {liveVoice.isLive
                            ? 'Real-time voice connected · Ask for security checks, repairs, or alert drafts'
                            : 'Start hands-free live voice conversation for system ops, security & dev help'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label="IT Agent Voice"
                        value={liveVoice.voiceName}
                        onChange={(e) =>
                          liveVoice.setVoiceName(e.target.value as GeminiLiveVoiceName)
                        }
                        disabled={liveVoice.isLive || liveVoice.isConnecting}
                        className="h-8 px-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 font-medium disabled:opacity-50"
                      >
                        {VOICE_OPTIONS.map((v) => (
                          <option key={v} value={v}>
                            Voice: {v}
                          </option>
                        ))}
                      </select>

                      {liveVoice.isLive && (
                        <button
                          type="button"
                          onClick={liveVoice.toggleMicMute}
                          className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                            liveVoice.isMicMuted
                              ? 'bg-amber-950 text-amber-200 border-amber-700'
                              : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                          }`}
                        >
                          {liveVoice.isMicMuted ? (
                            <MicOff className="w-3.5 h-3.5" />
                          ) : (
                            <Mic className="w-3.5 h-3.5" />
                          )}
                          <span>{liveVoice.isMicMuted ? 'Muted' : 'Mute'}</span>
                        </button>
                      )}

                      {liveVoice.isLive || liveVoice.isConnecting ? (
                        <button
                          type="button"
                          onClick={liveVoice.disconnect}
                          className="h-8 px-3 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <PhoneOff className="w-3.5 h-3.5" />
                          <span>End Voice</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => liveVoice.connect('Charon')}
                          className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>Start IT Live Voice</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {liveVoice.isLive && (
                    <div className="mt-2.5 pt-2.5 border-t border-indigo-800/60 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-end gap-1 h-5">
                        {barMultipliers.map((mult, idx) => {
                          const hPct = Math.max(
                            20,
                            Math.min(100, Math.round(activeLevel * mult * 100))
                          );
                          return (
                            <span
                              key={idx}
                              style={{ height: `${hPct}%` }}
                              className={`w-1 rounded-full transition-all duration-75 ${
                                liveVoice.isModelSpeaking ? 'bg-indigo-400' : 'bg-emerald-400'
                              }`}
                            />
                          );
                        })}
                      </div>
                      <div className="flex-1 min-w-[200px] text-[11px] text-slate-200 truncate">
                        {liveVoice.liveModelTranscript
                          ? `Agent: ${liveVoice.liveModelTranscript}`
                          : liveVoice.liveUserTranscript
                          ? `Drew: ${liveVoice.liveUserTranscript}`
                          : 'Listening to Drew...'}
                      </div>
                    </div>
                  )}

                  {liveVoice.errorMessage && (
                    <div className="mt-2 p-2 rounded-lg bg-rose-950/70 border border-rose-700/60 text-rose-200 text-xs flex items-center justify-between gap-2">
                      <span>{liveVoice.errorMessage}</span>
                      <button
                        type="button"
                        onClick={liveVoice.clearError}
                        className="text-rose-300 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Quick IT Action Chips */}
                <div className="px-4 py-2 bg-slate-900/50 border-b border-slate-800 flex flex-wrap items-center gap-1.5 shrink-0">
                  {[
                    { label: 'Run Security Audit', prompt: 'Run a complete security audit of the app, auth gate, API isolation, and Firestore rules.' },
                    { label: 'Check & Repair Sync', prompt: 'Inspect cloud sync state integrity and propose a safe repair if needed.' },
                    { label: 'Backup Server State', prompt: 'Stage a verified backup snapshot of the server cloud state.' },
                    { label: 'Draft Gmail Health Report', prompt: 'Draft a full system health and security email report for majikmyc@gmail.com.' },
                    { label: 'Dev Diagnostics', prompt: 'Analyze server errors, performance, and offline queue status and provide developer recommendations.' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={isSendingChat}
                      onClick={() => handleSendAgentPrompt(item.prompt)}
                      className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium border border-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Conversation Feed */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-950">
                  {chatMessages.map((msg) => {
                    const linkedProposal = msg.proposalId
                      ? health?.proposals.find((p) => p.id === msg.proposalId)
                      : null;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          msg.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                            msg.role === 'user'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-900 text-slate-100 border border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-1 text-[10px] opacity-70 font-mono">
                            <span>{msg.role === 'user' ? 'Drew (IT Admin)' : 'IT Ops Agent'}</span>
                            <span>
                              {msg.source ? `${msg.source} · ` : ''}
                              {msg.timestamp}
                            </span>
                          </div>
                          <div>{msg.content}</div>

                          {linkedProposal && (
                            <div className="mt-2.5 p-2.5 rounded-lg bg-slate-950 border border-amber-600/50 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                                  <ShieldAlert className="w-3.5 h-3.5" />
                                  <span>Staged Proposal: {linkedProposal.title}</span>
                                </span>
                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
                                  {linkedProposal.status.replace('_', ' ')}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300">{linkedProposal.summary}</p>
                              {linkedProposal.status === 'pending_approval' && (
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('approvals')}
                                  className="mt-1 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Review &amp; Approve in Security Queue &rarr;
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendAgentPrompt();
                  }}
                  className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask Drew's IT Agent for diagnostics, security audits, repairs, code advice, or Gmail alerts..."
                    className="flex-1 h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={isSendingChat || !chatInput.trim()}
                    className="h-10 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {isSendingChat ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Send</span>
                  </button>
                </form>
              </div>
            )}

            {/* TAB 2: LIVE SYSTEM MONITOR & AUDIT LOG */}
            {activeTab === 'monitor' && (
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-950">
                {/* Top KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-emerald-400" />
                      <span>System Status</span>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span
                        className={`text-base font-bold uppercase ${
                          health?.status === 'healthy'
                            ? 'text-emerald-400'
                            : health?.status === 'critical'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {health?.status || 'Loading...'}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        v{health?.server.appVersion || '--'}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-1">
                      Uptime: {health ? formatUptime(health.server.uptimeSec) : '--'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Server Memory &amp; WS</span>
                    </div>
                    <div className="mt-1.5 text-base font-bold font-mono text-white">
                      {health ? `${health.server.heapUsedMb} / ${health.server.heapTotalMb} MB` : '--'}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-1">
                      RSS: {health?.server.rssMb ?? '--'} MB · Live Sockets: {health?.server.activeLiveVoiceSockets ?? 0}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-sky-400" />
                      <span>Sync Storage Health</span>
                    </div>
                    <div className="mt-1.5 text-base font-bold font-mono text-white">
                      {health ? `${health.syncStorage.sizeKb} KB` : '--'}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-1">
                      {health?.syncStorage.clientCount ?? clientCount} clients · {health?.syncStorage.quoteCount ?? quoteCount} quotes · {health?.syncStorage.integrityIssues.length ?? 0} issues
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                      <span>Security &amp; Queue</span>
                    </div>
                    <div className="mt-1.5 text-base font-bold font-mono text-white">
                      {pendingProposals.length} Pending
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-1">
                      Offline Outbox: {clientTelemetry.offlineQueuePending} · Node {health?.server.nodeVersion || '--'}
                    </div>
                  </div>
                </div>

                {/* Security Posture Checks */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Security &amp; Infrastructure Posture</span>
                    </h3>
                    <button
                      type="button"
                      onClick={handleStageQuickHealthDigest}
                      className="px-2.5 py-1 rounded-md bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/40 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-3 h-3" />
                      <span>Stage Digest to {DREW_IT_ALERT_EMAIL}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(health?.securityChecks || []).map((chk) => (
                      <div
                        key={chk.id}
                        className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-start gap-2.5"
                      >
                        {chk.status === 'pass' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white">{chk.label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{chk.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Server Events & Immutable Audit Trail */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <Terminal className="w-4 h-4 text-indigo-400" />
                      <span>Server Operations Feed</span>
                    </h3>
                    <div className="max-h-60 overflow-y-auto space-y-1.5 font-mono text-[11px]">
                      {(health?.recentEvents || []).map((ev) => (
                        <div
                          key={ev.id}
                          className="p-2 rounded bg-slate-950 border border-slate-800/80 flex items-start gap-2"
                        >
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] uppercase shrink-0 ${
                              ev.level === 'error'
                                ? 'bg-rose-950 text-rose-300'
                                : ev.level === 'security'
                                ? 'bg-amber-950 text-amber-300'
                                : ev.level === 'warn'
                                ? 'bg-yellow-950 text-yellow-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {ev.level}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-slate-200 break-words">{ev.message}</div>
                            <div className="text-[10px] text-slate-500">
                              {ev.source} · {new Date(ev.timestamp).toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <FileCode2 className="w-4 h-4 text-emerald-400" />
                      <span>Security &amp; Approval Audit Trail</span>
                    </h3>
                    <div className="max-h-60 overflow-y-auto space-y-1.5 font-mono text-[11px]">
                      {(health?.auditLog || []).map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2 rounded bg-slate-950 border border-slate-800/80 space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-indigo-300 truncate">{entry.action}</span>
                            <span className="text-[10px] text-slate-500 shrink-0">
                              {new Date(entry.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          <div className="text-slate-300">{entry.details}</div>
                          <div className="text-[10px] text-slate-500">Actor: {entry.actor}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: APPROVAL QUEUE (SECURITY GATE) */}
            {activeTab === 'approvals' && (
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-950">
                <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-700/50 text-xs text-amber-100 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>Zero-Trust Approval Guard:</strong> No serious repair, config mutation, security rule update, or data correction runs automatically. Every server state change writes a timestamped backup first, and High/Critical actions require typing <span className="font-mono font-bold text-amber-300">APPROVE</span>.
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Pending Your Explicit Approval ({pendingProposals.length})
                  </h3>

                  {pendingProposals.length === 0 ? (
                    <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 text-center space-y-2">
                      <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                      <div className="text-sm font-semibold text-white">No Pending Changes</div>
                      <p className="text-xs text-slate-400">
                        Ask the IT Ops Agent to inspect sync integrity, create a backup snapshot, harden auth gates, or propose a developer fix.
                      </p>
                    </div>
                  ) : (
                    pendingProposals.map((prop) => {
                      const isHighRisk =
                        prop.requiresDoubleConfirm ||
                        prop.severity === 'high' ||
                        prop.severity === 'critical';
                      const phraseReady =
                        !isHighRisk ||
                        (confirmInputs[prop.id] || '').trim().toUpperCase() === 'APPROVE';
                      const busy = processingProposalId === prop.id;

                      return (
                        <div
                          key={prop.id}
                          className="p-4 rounded-xl bg-slate-900 border border-slate-700 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-white">{prop.title}</span>
                                <span
                                  className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-bold ${
                                    prop.severity === 'critical' || prop.severity === 'high'
                                      ? 'bg-rose-950 text-rose-200 border border-rose-700'
                                      : prop.severity === 'medium'
                                      ? 'bg-amber-950 text-amber-200 border border-amber-700'
                                      : 'bg-emerald-950 text-emerald-200 border border-emerald-700'
                                  }`}
                                >
                                  {prop.severity}
                                </span>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                  {prop.actionType}
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 mt-1">{prop.summary}</p>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500">
                              {new Date(prop.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                              <div className="font-semibold text-slate-400 mb-0.5">Impact Analysis</div>
                              <div className="text-slate-200">{prop.impactAnalysis}</div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                              <div className="font-semibold text-slate-400 mb-0.5">Rollback &amp; Safety Plan</div>
                              <div className="text-slate-200">{prop.rollbackPlan}</div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                            {isHighRisk ? (
                              <input
                                type="text"
                                value={confirmInputs[prop.id] || ''}
                                onChange={(e) =>
                                  setConfirmInputs((prev) => ({
                                    ...prev,
                                    [prop.id]: e.target.value,
                                  }))
                                }
                                placeholder="Type APPROVE to unlock high-risk change"
                                className="h-9 px-3 rounded-lg bg-slate-950 border border-amber-600/60 text-xs font-mono text-amber-200 placeholder-slate-500 w-64 focus:outline-none focus:border-amber-400"
                              />
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                Explicit IT click confirmation required
                              </span>
                            )}

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRejectProposal(prop.id)}
                                className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer disabled:opacity-50"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={busy || !phraseReady}
                                onClick={() => handleApproveProposal(prop)}
                                className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                              >
                                {busy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                )}
                                <span>Approve &amp; Execute</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {completedProposals.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Decision History ({completedProposals.length})
                    </h3>
                    <div className="space-y-2">
                      {completedProposals.map((prop) => (
                        <div
                          key={prop.id}
                          className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-200">{prop.title}</div>
                            <div className="text-[11px] text-slate-400">
                              {prop.executionResult || `Status: ${prop.status}`}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-bold ${
                              prop.status === 'approved_executed'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}
                          >
                            {prop.status === 'approved_executed' ? 'Approved & Executed' : 'Rejected'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: GMAIL ALERTS LINKED TO majikmyc@gmail.com */}
            {activeTab === 'alerts' && (
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-950">
                {/* Gmail Connection Card */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        gmailAccessToken
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          : 'bg-slate-800 text-sky-300 border border-slate-700'
                      }`}
                    >
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Gmail Alert Link</span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                            gmailAccessToken
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                              : 'bg-amber-950 text-amber-200 border border-amber-700'
                          }`}
                        >
                          {gmailAccessToken ? 'CONNECTED' : 'SIGN IN REQUIRED'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Alert Target: <span className="font-mono text-emerald-300">{DREW_IT_ALERT_EMAIL}</span>
                        {gmailAccountEmail && gmailAccessToken ? ` · Authenticated as ${gmailAccountEmail}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!gmailAccessToken ? (
                      <button
                        type="button"
                        onClick={handleITGoogleSignIn}
                        disabled={isConnectingGmail}
                        className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 font-medium text-xs border border-slate-300 inline-flex items-center gap-2 cursor-pointer"
                      >
                        <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                        </svg>
                        <span>Sign in with Google</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => loadGmailInboxAlerts(gmailAccessToken)}
                        disabled={loadingGmailInbox}
                        className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingGmailInbox ? 'animate-spin' : ''}`} />
                        <span>Sync Gmail Alerts</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleStageQuickHealthDigest}
                      className="h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Stage Health Digest
                    </button>
                  </div>
                </div>

                {/* Staged Outgoing Email Approval Cards (MANDATORY CONFIRMATION BEFORE SEND) */}
                {stagedAlertDrafts.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                      Pending Gmail Alert Drafts — Approval Required Before Sending ({stagedAlertDrafts.length})
                    </h3>
                    {stagedAlertDrafts.map((draft) => (
                      <div
                        key={draft.id}
                        className="p-4 rounded-xl bg-slate-900 border border-sky-700/60 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white">{draft.subject}</div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-950 text-sky-200 border border-sky-700">
                            To: {DREW_IT_ALERT_EMAIL}
                          </span>
                        </div>
                        <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                          {draft.body}
                        </pre>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setStagedAlertDrafts((prev) => prev.filter((d) => d.id !== draft.id))
                            }
                            className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Discard</span>
                          </button>
                          <button
                            type="button"
                            disabled={sendingDraftId === draft.id}
                            onClick={() => handleApproveAndSendGmailDraft(draft)}
                            className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {sendingDraftId === draft.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>Approve &amp; Send to {DREW_IT_ALERT_EMAIL}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Alert Trigger Preferences + Manual Draft Composer */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        Alert Notification Rules
                      </h3>
                      {savingPrefs && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />}
                    </div>

                    <div className="space-y-2 text-xs">
                      {[
                        {
                          key: 'alertOnCriticalErrors' as const,
                          label: 'Stage alerts on server 5xx / critical runtime errors',
                        },
                        {
                          key: 'alertOnSyncDrift' as const,
                          label: 'Stage alerts on cloud sync integrity drift or corruption',
                        },
                        {
                          key: 'alertOnUnauthorizedAccess' as const,
                          label: 'Stage alerts on unauthorized IT access attempts',
                        },
                        {
                          key: 'alertOnChangeApprovals' as const,
                          label: 'Stage confirmation receipt after approved IT changes execute',
                        },
                      ].map((opt) => (
                        <label
                          key={opt.key}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                        >
                          <span className="text-slate-200">{opt.label}</span>
                          <input
                            type="checkbox"
                            checked={alertPrefs[opt.key]}
                            onChange={(e) =>
                              handleSaveAlertPrefs({
                                ...alertPrefs,
                                [opt.key]: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-indigo-500"
                          />
                        </label>
                      ))}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-slate-400">Digest Cadence</span>
                        <select
                          value={alertPrefs.digestFrequency}
                          onChange={(e) =>
                            handleSaveAlertPrefs({
                              ...alertPrefs,
                              digestFrequency: e.target.value as ITAlertPreferences['digestFrequency'],
                            })
                          }
                          className="h-8 px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                        >
                          <option value="immediate">Immediate (Critical &amp; Security)</option>
                          <option value="daily">Daily Operations Digest</option>
                          <option value="weekly">Weekly Summary</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handleStageManualAlertDraft}
                    className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5"
                  >
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Draft Custom IT Update to {DREW_IT_ALERT_EMAIL}
                    </h3>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={composeSubject}
                        onChange={(e) => setComposeSubject(e.target.value)}
                        placeholder="Email subject"
                        className="flex-1 h-9 px-3 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                      />
                      <select
                        value={composeSeverity}
                        onChange={(e) =>
                          setComposeSeverity(e.target.value as 'info' | 'warning' | 'critical')
                        }
                        className="h-9 px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                      >
                        <option value="info">Info</option>
                        <option value="warning">Warning</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={4}
                      value={composeBody}
                      onChange={(e) => setComposeBody(e.target.value)}
                      placeholder="Write operational notes, security advisory, or deployment update..."
                      className="w-full p-3 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 cursor-pointer"
                    >
                      Stage Draft for Approval (Never Auto-Sends)
                    </button>
                  </form>
                </div>

                {/* Recent Gmail Messages */}
                {gmailAccessToken && (
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Recent RedBud IT Emails in Gmail ({recentGmailAlerts.length})
                    </h3>
                    {recentGmailAlerts.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No RedBud IT Ops alerts found yet in Gmail.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {recentGmailAlerts.map((m) => (
                          <div
                            key={m.id}
                            className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-white truncate">{m.subject}</span>
                              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                {m.date}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-2">{m.snippet}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
