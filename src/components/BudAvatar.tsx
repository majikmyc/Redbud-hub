import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Volume2,
  VolumeX,
  Square,
  X,
  Minimize2,
  Maximize2,
  Sparkles,
  Key,
  DollarSign,
  Users,
  FileCheck,
  MessageSquare,
  Camera,
  Download,
  GripHorizontal,
  Mic,
  MicOff,
  Send,
  Zap,
  ShieldCheck,
  Flame,
  FileSpreadsheet,
  HelpCircle,
  Settings,
  Wrench,
  Cloud,
  EyeOff,
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  ArrowRight,
  Navigation,
  RefreshCw,
  CheckSquare,
  WifiOff,
  RotateCcw,
  Calendar,
  FileText,
} from 'lucide-react';
import {
  isStopListeningPhrase,
  OpenBudDraftRequest,
  OpenBudOptions,
  useVoiceGuidance,
} from '../context/VoiceGuidanceContext';
import {
  BudPendingDraft,
  ClientProfile,
  NavigationTab,
  OperatorProfile,
  OperatorTask,
  PricingConfig,
  QuoteItem,
  TeamChatMessage,
} from '../types';
import { offlineQueue } from '../services/offlineQueueService';
import { BudDraftApprovalCard } from './BudDraftApprovalCard';
import { useGeminiLiveVoice } from '../hooks/useGeminiLiveVoice';
import { BudLiveVoicePanel } from './BudLiveVoicePanel';

export interface BudAvatarProps {
  onOpenOcr?: () => void;
  onOpenJobCosting?: () => void;
  onOpenClientsOwing?: () => void;
  onOpenAgreement?: () => void;
  onOpenVoiceAssistant?: () => void;
  onOpenEasyMode?: () => void;
  onOpenInvoiceScanner?: () => void;
  onOpenInstallApp?: () => void;
  onOpenRouteOptimizer?: () => void;
  onOpenSync?: () => void;
  onOpenSettings?: () => void;
  onOpenTasks?: () => void;
  onOpenOperatorIdentity?: () => void;
  onOpenOfflineQueue?: () => void;
  onOpenGoogleCalendar?: () => void;
  onOpenGoogleDocs?: () => void;
  onOpenAuthAccount?: () => void;
  onNavigateTab?: (tab: NavigationTab) => void;
  onToggleTaskComplete?: (taskId: string) => void;
  onToggleAutoSync?: (enabled: boolean) => void;
  currentTab?: NavigationTab;
  clientsOwingCount?: number;
  activeOperatorProfile?: OperatorProfile;
  quotes?: QuoteItem[];
  clients?: ClientProfile[];
  tasks?: OperatorTask[];
  teamMessages?: TeamChatMessage[];
  autoSyncEnabled?: boolean;
  cloudWebhookUrl?: string;
  lastSyncedAt?: string | null;
  pricingConfig?: PricingConfig;
  onApproveQuoteDraft?: (draft: BudPendingDraft, mode: 'open_builder' | 'save_now') => void;
  onApproveInvoiceDraft?: (
    draft: BudPendingDraft,
    mode: 'record_only' | 'record_and_open_email'
  ) => void;
  onApproveClientNoteDraft?: (clientName: string, noteText: string) => void;
  onApproveTaskDraft?: (draft: BudPendingDraft) => void;
}

const LOCAL_STORAGE_BUD_POS = 'REDBUD_BUD_POSITION_V2';
const LOCAL_STORAGE_WINDOW_POS = 'REDBUD_BUD_WINDOW_POS_V3';
const LOCAL_STORAGE_WINDOW_SIZE = 'REDBUD_BUD_WINDOW_SIZE_V3';
const LOCAL_STORAGE_ACTIVE_TAB = 'REDBUD_BUD_WINDOW_ACTIVE_TAB_V2';

type BudWindowTab = 'live' | 'chat' | 'tools' | 'help';

interface LiveSetupCheckItem {
  id: string;
  title: string;
  liveStatusText: string;
  isConfigured: boolean;
  actionLabel: string;
  onAction: () => void;
}

interface LiveWorkflowSuggestion {
  id: string;
  badgeText: string;
  badgeTone: 'urgent' | 'amber' | 'emerald' | 'indigo';
  title: string;
  detail: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export const BudAvatar: React.FC<BudAvatarProps> = ({
  onOpenOcr,
  onOpenJobCosting,
  onOpenClientsOwing,
  onOpenAgreement,
  onOpenVoiceAssistant,
  onOpenEasyMode,
  onOpenInvoiceScanner,
  onOpenInstallApp,
  onOpenRouteOptimizer,
  onOpenSync,
  onOpenSettings,
  onOpenTasks,
  onOpenOperatorIdentity,
  onOpenOfflineQueue,
  onOpenGoogleCalendar,
  onOpenGoogleDocs,
  onOpenAuthAccount,
  onNavigateTab,
  onToggleTaskComplete,
  onToggleAutoSync,
  currentTab = 'glasses',
  clientsOwingCount = 0,
  activeOperatorProfile,
  quotes = [],
  clients = [],
  tasks = [],
  teamMessages = [],
  autoSyncEnabled = true,
  cloudWebhookUrl = '',
  lastSyncedAt = null,
  pricingConfig,
  onApproveQuoteDraft,
  onApproveInvoiceDraft,
  onApproveClientNoteDraft,
  onApproveTaskDraft,
}) => {
  const {
    isSpeaking,
    isPaused,
    voiceEnabled,
    currentTranscript,
    speechRate,
    setSpeechRate,
    speechPitch,
    setSpeechPitch,
    ttsEngine,
    setTtsEngine,
    neuralVoiceName,
    setNeuralVoiceName,
    ttsStylePreset,
    setTtsStylePreset,
    systemVoiceURI,
    setSystemVoiceURI,
    availableSystemVoices,
    refreshSystemVoices,
    lastTtsActiveSource,
    setVoiceEnabled,
    speak,
    stop,
    stopListening,
    interrupt,
    duplexActive,
    isListening,
    userSpeechTranscript,
    finalizedUtterance,
    consumeFinalizedUtterance,
    lastInterruption,
    conversationHistory: chatMessages,
    conversationSummary,
    appendConversationTurn,
    clearConversationHistory,
    getContextWindowPayload,
    ensureNonRepetitiveSpoken,
    setDuplexActive,
    clearUserSpeechTranscript,
    budVisible,
    setBudVisible,
    indicatorVisible,
    setIndicatorVisible,
    appInstallDismissed,
    setAppInstallDismissed,
    invoiceOnboardingDismissed,
    settingsWizardCompleted,
    completedWalkthroughs,
    isWalkthroughVisible,
    walkthroughScreen,
    resetOneTimeActions,
    wakeWordEnabled,
    setWakeWordEnabled,
    isAppForegroundActive,
    lastWakeWordDetectedAt,
    commandModeEnabled,
    setCommandModeEnabled,
    lastExecutedCommand,
    triggerVoiceCommand,
  } = useVoiceGuidance();

  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [showBubble, setShowBubble] = useState<boolean>(false);
  const [isBlinking, setIsBlinking] = useState<boolean>(false);
  const [mouthFrame, setMouthFrame] = useState<number>(0);
  const [activeWindowTab, setActiveWindowTab] = useState<BudWindowTab>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_ACTIVE_TAB);
      if (saved === 'live' || saved === 'chat' || saved === 'tools' || saved === 'help') {
        return saved;
      }
      return 'live';
    } catch {
      return 'live';
    }
  });

  const [offlinePendingCount, setOfflinePendingCount] = useState<number>(() =>
    offlineQueue.getPendingCount()
  );

  useEffect(() => {
    const unsub = offlineQueue.subscribe(() => {
      setOfflinePendingCount(offlineQueue.getPendingCount());
    });
    const onStopAllListening = (evt: Event) => {
      if (singleTurnRecRef.current) {
        try {
          singleTurnRecRef.current.abort();
        } catch {
          // ignore
        }
        singleTurnRecRef.current = null;
      }
      setIsSingleTurnListening(false);
      if ((evt as CustomEvent)?.detail?.dismissPanel) {
        setShowBubble(false);
      }
    };
    window.addEventListener('redbud-stop-all-listening', onStopAllListening);
    return () => {
      unsub();
      window.removeEventListener('redbud-stop-all-listening', onStopAllListening);
    };
  }, []);

  // Derive active operator role & identity (strictly call Jesse "Jesse", Jennifer "Jen", and Andrew Alexander "Drew")
  const operatorRole = activeOperatorProfile?.role || 'field_lead';
  const isFieldLead = operatorRole === 'field_lead';
  const isOfficeBilling = operatorRole === 'office_billing';
  const isITSupport = operatorRole === 'it_support';
  const operatorId = activeOperatorProfile?.id || 'jesse-s26';
  const operatorShortName: 'Jesse' | 'Jen' | 'Drew' = useMemo(() => {
    const raw = `${activeOperatorProfile?.shortName || ''} ${activeOperatorProfile?.name || ''} ${operatorId}`.toLowerCase();
    if (isITSupport || raw.includes('drew') || raw.includes('andrew') || raw.includes('alexander') || raw.includes('it-support')) {
      return 'Drew';
    }
    if (isOfficeBilling || raw.includes('jen') || raw.includes('jennifer') || raw.includes('office')) {
      return 'Jen';
    }
    return 'Jesse';
  }, [activeOperatorProfile?.shortName, activeOperatorProfile?.name, operatorId, isITSupport, isOfficeBilling]);

  // Live Task Filtering per Role
  const myPendingTasks = useMemo(() => {
    const filtered = tasks.filter((t) => {
      if (t.isCompleted) return false;
      if (isOfficeBilling) {
        return t.assignedTo === 'jen' || t.assignedTo === 'both' || t.assignedTo === 'all';
      }
      if (isITSupport) {
        return t.assignedTo === 'it' || t.assignedTo === 'all';
      }
      return t.assignedTo === 'jesse' || t.assignedTo === 'both' || t.assignedTo === 'all';
    });

    const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return [...filtered].sort(
      (a, b) => (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1)
    );
  }, [tasks, isOfficeBilling, isITSupport]);

  const liveWorkspaceContext = useMemo(() => {
    const tiers = pricingConfig?.lotTiers
      ? Object.entries(pricingConfig.lotTiers)
          .map(([tierKey, price]) => `${tierKey}: $${price}`)
          .join(', ')
      : '';
    return [
      `Screen: ${currentTab}.`,
      `Clients: ${clients.length} (${clientsOwingCount} owing).`,
      `Quotes: ${quotes.length}.`,
      `Pending tasks for ${operatorShortName}: ${myPendingTasks.length}.`,
      tiers ? `Lot tiers: ${tiers}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }, [
    currentTab,
    clients.length,
    clientsOwingCount,
    quotes.length,
    operatorShortName,
    myPendingTasks.length,
    pricingConfig?.lotTiers,
  ]);

  const liveVoice = useGeminiLiveVoice({
    operatorName: operatorShortName,
    operatorRole: isOfficeBilling
      ? 'Office & Billing'
      : isITSupport
      ? 'IT Support'
      : 'Field Crew',
    workspaceContext: liveWorkspaceContext,
    onSessionStarted: () => {
      interrupt('Switched to Gemini Live Voice');
    },
    onTurnCommitted: ({ userText, modelText }) => {
      if (userText) {
        appendConversationTurn({
          sender: 'user',
          text: userText,
          topicTag: 'live_voice',
        });
      }
      if (modelText) {
        appendConversationTurn({
          sender: 'bud',
          text: modelText,
          spokenText: modelText,
          topicTag: 'live_voice',
        });
      }
    },
    onStopCommandDetected: () => {
      stopListening({
        silent: true,
        reason: 'Stop command spoken in Gemini Live Voice',
      });
    },
  });

  const myCompletedTasksCount = useMemo(() => {
    return tasks.filter((t) => {
      if (!t.isCompleted) return false;
      if (isOfficeBilling) {
        return t.assignedTo === 'jen' || t.assignedTo === 'both' || t.assignedTo === 'all';
      }
      if (isITSupport) {
        return t.assignedTo === 'it' || t.assignedTo === 'all';
      }
      return t.assignedTo === 'jesse' || t.assignedTo === 'both' || t.assignedTo === 'all';
    }).length;
  }, [tasks, isOfficeBilling, isITSupport]);

  const teammatePendingTasks = useMemo(() => {
    return tasks.filter((t) => !t.isCompleted && !myPendingTasks.some((m) => m.id === t.id));
  }, [tasks, myPendingTasks]);

  const unreadMessages = useMemo(() => {
    return teamMessages.filter((m) => !m.readBy.includes(operatorId));
  }, [teamMessages, operatorId]);

  // Live Quotes & Client Balances
  const pendingQuotes = useMemo(
    () => quotes.filter((q) => q.status === 'Pending'),
    [quotes]
  );
  const scheduledQuotes = useMemo(
    () => quotes.filter((q) => q.status === 'Scheduled' || q.status === 'Approved'),
    [quotes]
  );
  const clientsOwing = useMemo(
    () => clients.filter((c) => (c.outstandingBalance || 0) > 0),
    [clients]
  );
  const totalOwedAmount = useMemo(
    () => clientsOwing.reduce((sum, c) => sum + (c.outstandingBalance || 0), 0),
    [clientsOwing]
  );
  const pendingPipelineMonthly = useMemo(
    () => pendingQuotes.reduce((sum, q) => sum + (q.estimatedMonthlyRevenue || 0), 0),
    [pendingQuotes]
  );

  // Live Setup & Configuration Checklist Customized per Role
  const roleSetupChecks = useMemo<LiveSetupCheckItem[]>(() => {
    const items: LiveSetupCheckItem[] = [
      {
        id: 'wizard',
        title: '5-Question App Preferences Setup',
        liveStatusText: settingsWizardCompleted
          ? 'Saved & configured for your phone ✓'
          : 'Needs setup — 5 quick plain-English questions',
        isConfigured: settingsWizardCompleted,
        actionLabel: settingsWizardCompleted ? 'Adjust' : 'Start Setup',
        onAction: () => {
          setShowBubble(false);
          onOpenSettings?.();
        },
      },
      {
        id: 'autosync',
        title: 'Automatic Google Sheets & Phone Sync',
        liveStatusText: autoSyncEnabled
          ? `Active (Auto-Sync ON)${lastSyncedAt ? ` · Synced ${lastSyncedAt}` : ''}`
          : 'Paused (Manual sync only) — Tap to turn ON',
        isConfigured: autoSyncEnabled,
        actionLabel: autoSyncEnabled ? 'Turn Off' : 'Turn On',
        onAction: () => {
          onToggleAutoSync?.(!autoSyncEnabled);
        },
      },
    ];

    if (isFieldLead) {
      items.push({
        id: 'mower-voice',
        title: 'Mower-Safe Voice & Talk-Over Mode',
        liveStatusText: `${voiceEnabled ? `Spoken Voice ON (${speechRate}x)` : 'Voice Muted'} · ${
          duplexActive ? 'Hands-Free Mic ON (Truck)' : 'Hands-Free Mic OFF (Mower Safe)'
        }`,
        isConfigured: true,
        actionLabel: duplexActive ? 'Mower Safe' : 'Truck Mic On',
        onAction: () => {
          setDuplexActive(!duplexActive);
        },
      });
      items.push({
        id: 'screen-tour',
        title: `Spoken Guide for Active Screen`,
        liveStatusText: !isWalkthroughVisible(currentTab)
          ? 'Already heard for this screen ✓'
          : 'Available — 20-sec spoken walkthrough',
        isConfigured: !isWalkthroughVisible(currentTab),
        actionLabel: 'Play Guide',
        onAction: () => {
          walkthroughScreen(currentTab);
        },
      });
    } else if (isOfficeBilling) {
      items.push({
        id: 'invoice-scanner',
        title: 'Paper Invoice Scanner & Client Import',
        liveStatusText: invoiceOnboardingDismissed
          ? `Configured · ${clients.length} customers active`
          : 'Pending setup — Scan paper invoices to import clients',
        isConfigured: invoiceOnboardingDismissed,
        actionLabel: invoiceOnboardingDismissed ? 'Scan Invoice' : 'Set Up Now',
        onAction: () => {
          setShowBubble(false);
          onOpenInvoiceScanner?.();
        },
      });
      items.push({
        id: 'office-voice',
        title: 'Office Desk Spoken Guidance',
        liveStatusText: voiceEnabled
          ? `Voice ON (${speechRate}x speed)`
          : 'Muted for quiet office work',
        isConfigured: true,
        actionLabel: voiceEnabled ? 'Mute Voice' : 'Unmute',
        onAction: () => {
          setVoiceEnabled(!voiceEnabled);
        },
      });
    } else {
      // Drew (IT Support)
      items.push({
        id: 'outbox-queue',
        title: 'Offline Outbox & Zero-Data-Loss Queue',
        liveStatusText:
          offlinePendingCount === 0
            ? 'Outbox clear (0 unsynced field records)'
            : `${offlinePendingCount} field record(s) queued for upload`,
        isConfigured: offlinePendingCount === 0,
        actionLabel: 'Inspect Queue',
        onAction: () => {
          setShowBubble(false);
          onOpenOfflineQueue?.();
        },
      });
      items.push({
        id: 'webhook-apk',
        title: 'Cloud Webhook & Android APK Build',
        liveStatusText: cloudWebhookUrl
          ? 'Custom Apps Script Webhook connected ✓'
          : 'Using built-in Express Cloud Sync server',
        isConfigured: true,
        actionLabel: 'IT Console',
        onAction: () => {
          setShowBubble(false);
          onNavigateTab?.('sync');
        },
      });
    }

    return items;
  }, [
    settingsWizardCompleted,
    autoSyncEnabled,
    lastSyncedAt,
    isFieldLead,
    isOfficeBilling,
    voiceEnabled,
    speechRate,
    duplexActive,
    currentTab,
    isWalkthroughVisible,
    invoiceOnboardingDismissed,
    clients.length,
    offlinePendingCount,
    cloudWebhookUrl,
    onOpenSettings,
    onToggleAutoSync,
    setDuplexActive,
    walkthroughScreen,
    onOpenInvoiceScanner,
    setVoiceEnabled,
    onOpenOfflineQueue,
    onNavigateTab,
  ]);

  const configuredCount = useMemo(
    () => roleSetupChecks.filter((c) => c.isConfigured).length,
    [roleSetupChecks]
  );

  // Live Role-Customized Next-Step Workflow Suggestions
  const roleWorkflowSuggestions = useMemo<LiveWorkflowSuggestion[]>(() => {
    const suggestions: LiveWorkflowSuggestion[] = [];

    if (isFieldLead) {
      // 1. Top Pending Field Task for Jesse
      if (myPendingTasks.length > 0) {
        const topTask = myPendingTasks[0];
        suggestions.push({
          id: `task-${topTask.id}`,
          badgeText: topTask.priority === 'high' ? 'High Priority Task' : 'Field To-Do',
          badgeTone: topTask.priority === 'high' ? 'urgent' : 'amber',
          title: topTask.title,
          detail: `${topTask.description}${topTask.dueDate ? ` · Due ${topTask.dueDate}` : ''}`,
          primaryLabel: '✓ Mark Done',
          onPrimary: () => onToggleTaskComplete?.(topTask.id),
          secondaryLabel: 'All Tasks',
          onSecondary: () => {
            setShowBubble(false);
            onOpenTasks?.();
          },
        });
      }

      // 2. Pending Yard Quotes needing Jesse's field review/pricing
      if (pendingQuotes.length > 0) {
        const firstPending = pendingQuotes[0];
        suggestions.push({
          id: 'pending-quotes',
          badgeText: `${pendingQuotes.length} Pending Quote${pendingQuotes.length > 1 ? 's' : ''}`,
          badgeTone: 'amber',
          title: `Review ${firstPending.customerName} (${firstPending.address.split(',')[0]})`,
          detail: `$${firstPending.recurringPerVisit}/visit · ${firstPending.grassType} · Gate ${firstPending.gateCode || 'None'}`,
          primaryLabel: 'Open Quote Builder',
          onPrimary: () => {
            setShowBubble(false);
            onNavigateTab?.('quote');
          },
          secondaryLabel: "Today's Route",
          onSecondary: () => {
            setShowBubble(false);
            onNavigateTab?.('hub');
          },
        });
      }

      // 3. Scheduled Stops on Jesse's Route
      if (scheduledQuotes.length > 0) {
        const nextStop = scheduledQuotes[0];
        suggestions.push({
          id: 'next-route-stop',
          badgeText: `${scheduledQuotes.length} Stop${scheduledQuotes.length > 1 ? 's' : ''} Ready`,
          badgeTone: 'emerald',
          title: `Next Stop: ${nextStop.customerName} — Gate ${nextStop.gateCode || 'None'}`,
          detail: `${nextStop.address} · ${nextStop.preferredDay} Route ($${nextStop.recurringPerVisit}/cut)`,
          primaryLabel: "Open Today's Route",
          onPrimary: () => {
            setShowBubble(false);
            onNavigateTab?.('hub');
          },
          secondaryLabel: 'Yard Camera',
          onSecondary: () => {
            setShowBubble(false);
            onNavigateTab?.('glasses');
          },
        });
      }
    } else if (isOfficeBilling) {
      // 1. Unpaid Client Balances for Jen
      if (clientsOwing.length > 0) {
        const names = clientsOwing.map((c) => c.name.split(' ')[0]).join(', ');
        suggestions.push({
          id: 'unpaid-balances',
          badgeText: `${clientsOwing.length} Unpaid ($${totalOwedAmount})`,
          badgeTone: 'urgent',
          title: `Follow up on $${totalOwedAmount} in unpaid balances`,
          detail: `Customers owing: ${names}. Send payment reminder or log Zelle/check payment.`,
          primaryLabel: 'Open Billing & Balances',
          onPrimary: () => {
            setShowBubble(false);
            onOpenClientsOwing?.();
          },
        });
      }

      // 2. Top Pending Office Task for Jen
      if (myPendingTasks.length > 0) {
        const topTask = myPendingTasks[0];
        suggestions.push({
          id: `task-${topTask.id}`,
          badgeText: topTask.priority === 'high' ? 'Priority Billing Task' : 'Office To-Do',
          badgeTone: topTask.priority === 'high' ? 'urgent' : 'amber',
          title: topTask.title,
          detail: `${topTask.description}${topTask.linkedAmount ? ` · $${topTask.linkedAmount}` : ''}`,
          primaryLabel: '✓ Mark Done',
          onPrimary: () => onToggleTaskComplete?.(topTask.id),
          secondaryLabel: 'View Tasks',
          onSecondary: () => {
            setShowBubble(false);
            onOpenTasks?.();
          },
        });
      }

      // 3. Pending Quotes awaiting Jen's customer approval follow-up
      if (pendingQuotes.length > 0) {
        suggestions.push({
          id: 'jen-quote-followup',
          badgeText: `${pendingQuotes.length} Awaiting Approval`,
          badgeTone: 'emerald',
          title: `Send estimate texts for ${pendingQuotes.length} pending quote${pendingQuotes.length > 1 ? 's' : ''}`,
          detail: `Represents $${pendingPipelineMonthly}/mo in new recurring lawn maintenance.`,
          primaryLabel: 'Open Schedule & Dispatch',
          onPrimary: () => {
            setShowBubble(false);
            onNavigateTab?.('hub');
          },
          secondaryLabel: 'Sync Sheets',
          onSecondary: () => {
            setShowBubble(false);
            onOpenSync?.();
          },
        });
      }
    } else {
      // Drew (IT Support)
      if (myPendingTasks.length > 0) {
        const topTask = myPendingTasks[0];
        suggestions.push({
          id: `it-task-${topTask.id}`,
          badgeText: 'Open IT Ticket',
          badgeTone: 'indigo',
          title: topTask.title,
          detail: topTask.description,
          primaryLabel: '✓ Resolve Ticket',
          onPrimary: () => onToggleTaskComplete?.(topTask.id),
          secondaryLabel: 'All Tickets',
          onSecondary: () => {
            setShowBubble(false);
            onOpenTasks?.();
          },
        });
      }

      suggestions.push({
        id: 'it-sync-audit',
        badgeText: autoSyncEnabled ? 'Auto-Sync Active' : 'Manual Sync',
        badgeTone: 'emerald',
        title: `2-Phone Sync & Google Sheets Health (${quotes.length} quotes, ${clients.length} clients)`,
        detail: `Last synced: ${lastSyncedAt || 'Ready'} · Offline queue: ${offlinePendingCount} item(s).`,
        primaryLabel: 'Open IT & Cloud Sync',
        onPrimary: () => {
          setShowBubble(false);
          onNavigateTab?.('sync');
        },
        secondaryLabel: 'APK Console',
        onSecondary: () => {
          setShowBubble(false);
          onOpenInstallApp?.();
        },
      });
    }

    // Unread Team Chat Alert for any role
    if (unreadMessages.length > 0) {
      const latestMsg = unreadMessages[unreadMessages.length - 1];
      suggestions.push({
        id: 'unread-chat',
        badgeText: `${unreadMessages.length} Unread Message${unreadMessages.length > 1 ? 's' : ''}`,
        badgeTone: 'indigo',
        title: `New message from ${latestMsg.senderName}: "${latestMsg.text.slice(0, 48)}..."`,
        detail: 'Quiet on-demand team chat — tap to read and reply.',
        primaryLabel: 'Open Team Chat',
        onPrimary: () => {
          setShowBubble(false);
          onOpenTasks?.();
        },
      });
    }

    return suggestions;
  }, [
    isFieldLead,
    isOfficeBilling,
    myPendingTasks,
    pendingQuotes,
    scheduledQuotes,
    clientsOwing,
    totalOwedAmount,
    pendingPipelineMonthly,
    autoSyncEnabled,
    quotes.length,
    clients.length,
    lastSyncedAt,
    offlinePendingCount,
    unreadMessages,
    onToggleTaskComplete,
    onOpenTasks,
    onNavigateTab,
    onOpenClientsOwing,
    onOpenSync,
    onOpenInstallApp,
  ]);

  // Role-Customized Quick Ask Prompts (Conversational, Walkthrough & Central FL Turf Help)
  const roleQuickPrompts = useMemo(() => {
    if (isOfficeBilling) {
      return [
        'Walk me through sending a Gmail invoice',
        'Check Patricia Holbrook’s balance & gate code',
        'Explain our 10% Military & Senior Citizen discount policy',
        'Schedule our route stops on Google Calendar',
        'Create a Google Doc customer agreement',
        'Who owes money right now?',
      ];
    }
    if (isITSupport) {
      return [
        "What's pending for Drew (IT) right now?",
        'Show live sync & offline outbox status',
        'Schedule IT maintenance on Google Calendar',
        "How do Jesse and Jen's pending tasks look?",
      ];
    }
    return [
      'Walk me through creating a quote step by step',
      'Check Marcus Vance’s gate code & price',
      'Best practices for Roundup weed spraying driveways & beds',
      'Hedge & minor tree trimming ladder safety limits',
      'St. Augustine Floratam yellow patches: chinch bugs vs fungus?',
      'Explain our 10% Military & Senior Citizen discount policy',
      'Schedule my route stops on Google Calendar',
    ];
  }, [isOfficeBilling, isITSupport]);

  // Build live spoken/text briefing for the active operator role
  const buildLiveRoleBriefing = (): string => {
    const setupPending = roleSetupChecks.filter((c) => !c.isConfigured);
    const setupLine =
      setupPending.length === 0
        ? `All ${roleSetupChecks.length} of your settings are configured (Auto-Sync is ${
            autoSyncEnabled ? 'ON' : 'OFF'
          }).`
        : `${configuredCount} of ${roleSetupChecks.length} settings configured. Still needed: ${setupPending
            .map((s) => s.title)
            .join(', ')}.`;

    if (isOfficeBilling) {
      const taskSummary =
        myPendingTasks.length > 0
          ? `You have ${myPendingTasks.length} pending office task${
              myPendingTasks.length > 1 ? 's' : ''
            }, starting with: "${myPendingTasks[0].title}".`
          : 'All of your office tasks are completed!';
      const billingSummary =
        clientsOwing.length > 0
          ? `${clientsOwing.length} customer${
              clientsOwing.length > 1 ? 's' : ''
            } (${clientsOwing.map((c) => c.name).join(', ')}) have unpaid balances totaling $${totalOwedAmount}.`
          : 'Zero unpaid customer balances right now.';
      const quotesSummary =
        pendingQuotes.length > 0
          ? `There are ${pendingQuotes.length} pending quote${
              pendingQuotes.length > 1 ? 's' : ''
            } ($${pendingPipelineMonthly}/mo) waiting for customer approval.`
          : 'No pending quotes waiting for follow-up.';

      return `📋 Live Office & Billing Briefing for ${operatorShortName}:\n• Tasks: ${taskSummary}\n• Billing: ${billingSummary}\n• Quotes: ${quotesSummary}\n• Setup: ${setupLine}`;
    }

    if (isITSupport) {
      const ticketSummary =
        myPendingTasks.length > 0
          ? `You have ${myPendingTasks.length} open IT ticket${
              myPendingTasks.length > 1 ? 's' : ''
            }, top item: "${myPendingTasks[0].title}".`
          : 'Zero open IT tickets!';
      return `💻 Live IT Support Briefing for ${operatorShortName}:\n• IT Tickets: ${ticketSummary}\n• Team Tasks: ${teammatePendingTasks.length} pending across Jesse & Jen (${unreadMessages.length} unread chat messages).\n• Sync & Queue: Auto-Sync is ${
        autoSyncEnabled ? 'ON' : 'OFF'
      }, ${offlinePendingCount} item(s) in offline outbox.\n• Setup: ${setupLine}`;
    }

    // Jesse (Field Crew)
    const fieldTaskSummary =
      myPendingTasks.length > 0
        ? `You have ${myPendingTasks.length} pending field task${
            myPendingTasks.length > 1 ? 's' : ''
          }, starting with: "${myPendingTasks[0].title}".`
        : 'All of your field tasks are checked off!';
    const routeSummary =
      scheduledQuotes.length > 0
        ? `${scheduledQuotes.length} scheduled route stop${
            scheduledQuotes.length > 1 ? 's' : ''
          } ready (Next: ${scheduledQuotes[0].customerName} at ${
            scheduledQuotes[0].address.split(',')[0]
          }, Gate ${scheduledQuotes[0].gateCode || 'None'}).`
        : 'No scheduled route stops remaining.';
    const pendingQuoteSummary =
      pendingQuotes.length > 0
        ? `${pendingQuotes.length} pending quote${
            pendingQuotes.length > 1 ? 's' : ''
          } waiting for review.`
        : 'All quotes are up to date.';

    return `🚜 Live Field Crew Briefing for ${operatorShortName}:\n• Field Tasks: ${fieldTaskSummary}\n• Route: ${routeSummary}\n• Quotes: ${pendingQuoteSummary}\n• Setup: ${setupLine}`;
  };

  // Chat & Duplex state managed via VoiceGuidanceContext's Conversation History Buffer
  const [inputText, setInputText] = useState<string>('');
  const [isProcessingQuery, setIsProcessingQuery] = useState<boolean>(false);
  const [dynamicFollowUps, setDynamicFollowUps] = useState<string[]>([]);
  const [isSingleTurnListening, setIsSingleTurnListening] = useState<boolean>(false);
  const singleTurnRecRef = useRef<any>(null);
  const hasSpokenInitialGreetingRef = useRef<boolean>(false);
  const inFlightAbortRef = useRef<AbortController | null>(null);

  // Strict Draft Verification & Approval Gate (Nothing saved or sent until operator approves!)
  const [pendingDraft, setPendingDraft] = useState<BudPendingDraft | null>(null);
  const [isDraftingAction, setIsDraftingAction] = useState<boolean>(false);
  const [lastGlassesContext, setLastGlassesContext] = useState<
    OpenBudDraftRequest['glassesContext'] | null
  >(null);

  // Interactive Step-by-Step Guided Walkthrough State
  const [activeWalkthroughFlow, setActiveWalkthroughFlow] = useState<{
    topicId: 'quote' | 'calendar' | 'docs' | 'gmail' | 'map' | 'offline' | 'auth';
    title: string;
    stepIndex: number;
    steps: Array<{
      spoken: string;
      detail: string;
      action?: () => void;
    }>;
  } | null>(null);

  const startInteractiveWalkthrough = (
    topicId: 'quote' | 'calendar' | 'docs' | 'gmail' | 'map' | 'offline' | 'auth'
  ) => {
    const flows: Record<
      'quote' | 'calendar' | 'docs' | 'gmail' | 'map' | 'offline' | 'auth',
      {
        title: string;
        steps: Array<{ spoken: string; detail: string; action?: () => void }>;
      }
    > = {
      quote: {
        title: 'Creating a Fast Customer Quote',
        steps: [
          {
            spoken: `Step 1 of 3, ${operatorShortName}: I've opened the Quote Builder for you. Enter the customer's name, Apopka address, and gate code at the top. Say "next step" or tap Next when you're ready.`,
            detail: 'Step 1/3: Enter Customer Name, Street Address, Gate Code & Preferred Route Day.',
            action: () => onNavigateTab?.('quote'),
          },
          {
            spoken: `Step 2 of 3: Now pick the grass type—like St. Augustine Floratam or Bahia—choose the lot size tier, and check off add-ons like 90-degree concrete edging or bush trimming.`,
            detail: 'Step 2/3: Select Turf Type, Lot Tier, and check off Edging, Trimming, or Weed Spray.',
          },
          {
            spoken: `Step 3 of 3: Check the 10% Military or Senior discount if they qualify, then tap Save Quote or Printable Door Hanger at the bottom!`,
            detail: 'Step 3/3: Apply 10% Military/Senior discount if eligible, then tap Save Quote or Print Door Hanger.',
          },
        ],
      },
      map: {
        title: 'Using the Dispatch Hub Google Route Map',
        steps: [
          {
            spoken: `Step 1 of 3, ${operatorShortName}: I've opened your Dispatch Hub! Right at the top is your live Google Map showing every scheduled property stop around Apopka.`,
            detail: 'Step 1/3: Open Dispatch Hub to view the live Google Route Map.',
            action: () => onNavigateTab?.('hub'),
          },
          {
            spoken: `Step 2 of 3: Use the Scheduled Date filter tabs to look at today's route or all scheduled stops. Notice how each numbered pin is color-coded: Blue for Scheduled, Green for Approved, Amber for Pending, and Emerald for Completed.`,
            detail: 'Step 2/3: Filter by Scheduled Date and check color-coded status pins (Blue, Green, Amber, Emerald).',
          },
          {
            spoken: `Step 3 of 3: Tap any numbered pin on the map or stop in the right sidebar to inspect the gate code, per-visit rate, and launch 1-tap turn-by-turn Google Maps directions!`,
            detail: 'Step 3/3: Click any pin to inspect gate codes, update status, or launch turn-by-turn GPS.',
          },
        ],
      },
      offline: {
        title: 'Offline Quote Builder & Automatic Cloud Sync',
        steps: [
          {
            spoken: `Step 1 of 3, ${operatorShortName}: I've opened Quote Builder. Notice the Offline Mode and Auto-Sync status bar right at the top—every keystroke you type is automatically saved on your phone.`,
            detail: 'Step 1/3: Check the Offline Mode & Auto-Sync status bar at the top of Quote Builder.',
            action: () => onNavigateTab?.('quote'),
          },
          {
            spoken: `Step 2 of 3: Even if you're in a cellular dead-zone or tap "Test Offline Quote Mode", you can fill out the entire quote and tap Save Quote. It goes straight into your encrypted local Outbox Queue.`,
            detail: 'Step 2/3: Save quotes while offline (or test with the "Test Offline Quote Mode" toggle).',
          },
          {
            spoken: `Step 3 of 3: As soon as a stable internet connection returns, RedBud automatically drains your Outbox Queue and syncs every offline quote to the Cloud Hub and Firebase Firestore!`,
            detail: 'Step 3/3: Reconnect to internet (or tap Sync Queued Now) to auto-sync to Cloud & Firestore.',
          },
        ],
      },
      auth: {
        title: 'Account Creation, Secure Login & Logout',
        steps: [
          {
            spoken: `Step 1 of 2, ${operatorShortName}: I've opened the RedBud Account and Security modal. You can create a new account with your email and password, or sign in with an existing account.`,
            detail: 'Step 1/2: Open the Account modal in the top header to Create Account or Log In with Email & Password.',
            action: () => onOpenAuthAccount?.(),
          },
          {
            spoken: `Step 2 of 2: Once logged in, your quotes sync securely to your authenticated profile, and you can switch operators or tap Log Out anytime from the top header bar!`,
            detail: 'Step 2/2: View your authenticated session status or tap Log Out anytime.',
          },
        ],
      },
      calendar: {
        title: 'Scheduling Stops on Google Calendar',
        steps: [
          {
            spoken: `Step 1 of 2, ${operatorShortName}: I'm opening the Google Calendar Scheduler. On the left, choose the customer stop and check the service date and start time.`,
            detail: 'Step 1/2: Pick the customer quote, service date, and start hour in the Google Calendar modal.',
            action: () => onOpenGoogleCalendar?.(),
          },
          {
            spoken: `Step 2 of 2: Tap "Add Stop to Google Calendar" (or "Sync All Active Route Stops") and click Confirm to push the event with gate codes right onto your Google Calendar!`,
            detail: 'Step 2/2: Tap Add Stop to Google Calendar and click Confirm.',
          },
        ],
      },
      docs: {
        title: 'Generating a Google Doc Service Agreement',
        steps: [
          {
            spoken: `Step 1 of 2, ${operatorShortName}: I'm opening the Google Docs Agreement Hub. Pick the customer quote from the dropdown on the left.`,
            detail: 'Step 1/2: Select the customer quote in the Google Docs tab.',
            action: () => onOpenGoogleDocs?.(),
          },
          {
            spoken: `Step 2 of 2: Tap "Generate Customer Agreement in Google Docs" and confirm. It creates a full written contract in your Google Drive that you can read or share!`,
            detail: 'Step 2/2: Tap Generate Customer Agreement in Google Docs and confirm.',
          },
        ],
      },
      gmail: {
        title: 'Sending a Gmail Invoice & Collecting Payment',
        steps: [
          {
            spoken: `Step 1 of 3, ${operatorShortName}: I've opened the Clients and Billing screen. Tap "Gmail and Payment Hub" at the top or on any customer who owes money.`,
            detail: 'Step 1/3: Open Clients & Billing and tap Gmail & Payment Hub on a customer.',
            action: () => onOpenClientsOwing?.(),
          },
          {
            spoken: `Step 2 of 3: Choose Customer Invoice, Friendly Reminder, or Official Paid Receipt. You'll see a live preview with Google Pay, Stripe, Square, and Zelle options included.`,
            detail: 'Step 2/3: Choose Invoice, Reminder, or Paid Receipt and review the live preview.',
          },
          {
            spoken: `Step 3 of 3: Tap Send via Gmail API and confirm, or switch to the Collect Payment tab to show the customer a scannable QR code on your phone!`,
            detail: 'Step 3/3: Confirm sending via Gmail API, or use the Collect Payment QR tab.',
          },
        ],
      },
    };

    const chosen = flows[topicId];
    const firstStep = chosen.steps[0];
    firstStep.action?.();
    setActiveWalkthroughFlow({
      topicId,
      title: chosen.title,
      stepIndex: 0,
      steps: chosen.steps,
    });
    setActiveWindowTab('chat');
    appendConversationTurn({
      sender: 'bud',
      text: `🧭 **${chosen.title}**\n${firstStep.detail}`,
      spokenText: firstStep.spoken,
      topicTag: `walkthrough_${topicId}`,
    });
    speak(firstStep.spoken, { rate: speechRate });
  };

  const stepWalkthrough = (delta: number) => {
    if (!activeWalkthroughFlow) return;
    const nextIdx = activeWalkthroughFlow.stepIndex + delta;
    if (nextIdx < 0) return;
    if (nextIdx >= activeWalkthroughFlow.steps.length) {
      const doneMsg = `You're all set with ${activeWalkthroughFlow.title}, ${operatorShortName}! What should we check or work on next?`;
      setActiveWalkthroughFlow(null);
      appendConversationTurn({
        sender: 'bud',
        text: `✅ ${doneMsg}`,
        spokenText: doneMsg,
        topicTag: 'walkthrough_complete',
      });
      speak(doneMsg, { rate: speechRate });
      return;
    }

    const stepObj = activeWalkthroughFlow.steps[nextIdx];
    stepObj.action?.();
    setActiveWalkthroughFlow({
      ...activeWalkthroughFlow,
      stepIndex: nextIdx,
    });
    appendConversationTurn({
      sender: 'bud',
      text: `🧭 **${activeWalkthroughFlow.title}**\n${stepObj.detail}`,
      spokenText: stepObj.spoken,
      topicTag: `walkthrough_${activeWalkthroughFlow.topicId}`,
    });
    speak(stepObj.spoken, { rate: speechRate });
  };

  // One-tap single-turn voice listener (so user can talk to Bud anytime even if continuous duplex is off)
  const toggleSingleTurnVoiceListen = () => {
    if (isSingleTurnListening && singleTurnRecRef.current) {
      try {
        singleTurnRecRef.current.stop();
      } catch {
        // ignore
      }
      setIsSingleTurnListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      speak('Voice recognition is not supported in this browser. You can type your question below.');
      return;
    }

    interrupt('Listening to user');
    try {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsSingleTurnListening(true);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        setIsSingleTurnListening(false);
        if (transcript) {
          handleUserSubmit(transcript);
        }
      };

      rec.onerror = () => {
        setIsSingleTurnListening(false);
      };

      rec.onend = () => {
        setIsSingleTurnListening(false);
      };

      singleTurnRecRef.current = rec;
      rec.start();
    } catch {
      setIsSingleTurnListening(false);
    }
  };

  // Whenever the logged-in operator switches, append a live role-switch briefing in Bud's conversation buffer
  const prevOperatorIdRef = useRef<string>(operatorId);
  useEffect(() => {
    if (prevOperatorIdRef.current !== operatorId) {
      prevOperatorIdRef.current = operatorId;
      const briefing = buildLiveRoleBriefing();
      appendConversationTurn({
        sender: 'bud',
        text: `Switched to ${operatorShortName}'s customized assistant view!\n\n${briefing}`,
        spokenText: `Switched to ${operatorShortName}'s workspace.`,
        topicTag: 'role_switch',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operatorId]);

  // Bud Avatar coordinates (the draggable little leaf)
  const [position, setPosition] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_BUD_POS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    const initX = typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 90) : 300;
    const initY = typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 200) : 480;
    return { x: initX, y: initY };
  });

  // Bud Window Dimensions (resizable, customizable)
  const [windowSize, setWindowSize] = useState<{ width: number; height: number }>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_WINDOW_SIZE);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.width === 'number' && typeof parsed.height === 'number') {
          const maxW = typeof window !== 'undefined' ? window.innerWidth - 20 : 600;
          const maxH = typeof window !== 'undefined' ? window.innerHeight - 80 : 700;
          return {
            width: Math.max(320, Math.min(maxW, parsed.width)),
            height: Math.max(360, Math.min(maxH, parsed.height)),
          };
        }
      }
    } catch {
      // ignore
    }
    const defW = typeof window !== 'undefined' ? Math.min(440, window.innerWidth - 24) : 440;
    const defH = typeof window !== 'undefined' ? Math.min(560, window.innerHeight - 90) : 560;
    return { width: defW, height: defH };
  });

  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  // Bud Window Coordinates (independent movable window)
  const [windowPosition, setWindowPosition] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_WINDOW_POS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    const defW = 440;
    const defH = 560;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const initX = Math.max(12, winW - defW - 90);
    const initY = Math.max(70, winH - defH - 40);
    return { x: initX, y: initY };
  });

  const isDraggingBudRef = useRef<boolean>(false);
  const startDragBudRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startPosBudRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasMovedBudRef = useRef<boolean>(false);

  const isDraggingWindowRef = useRef<boolean>(false);
  const startDragWinRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startPosWinRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const isResizingWindowRef = useRef<boolean>(false);
  const startResizePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startResizeSizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });

  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Natural eye blinking timer
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 220);
    }, 3800);
    return () => clearInterval(blinkInterval);
  }, []);

  // Animated mouth movement when speaking (standard TTS or Gemini 3.8 Live Voice)
  useEffect(() => {
    if ((!isSpeaking || isPaused) && !liveVoice.isModelSpeaking) {
      setMouthFrame(0);
      return;
    }
    const mouthInterval = setInterval(() => {
      setMouthFrame((prev) => (prev + 1) % 4);
    }, 140);
    return () => clearInterval(mouthInterval);
  }, [isSpeaking, isPaused, liveVoice.isModelSpeaking]);

  // Keep both Bud and Window on screen when viewport resizes
  useEffect(() => {
    const handleResize = () => {
      const curW = window.innerWidth;
      const curH = window.innerHeight;
      const mobileActive = curW < 768;
      setIsMobile(mobileActive);

      const bottomReserved = mobileActive ? 150 : 80;
      setPosition((prev) => ({
        x: Math.max(12, Math.min(curW - 80, prev.x)),
        y: Math.max(60, Math.min(curH - bottomReserved, prev.y)),
      }));

      setWindowSize((prev) => ({
        width: Math.min(prev.width, curW - 20),
        height: Math.min(prev.height, curH - 80),
      }));

      setWindowPosition((prev) => {
        const maxWinX = Math.max(10, curW - (windowSize.width || 380) - 10);
        const maxWinY = Math.max(60, curH - (windowSize.height || 480) - 10);
        return {
          x: Math.max(10, Math.min(maxWinX, prev.x)),
          y: Math.max(65, Math.min(maxWinY, prev.y)),
        };
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [windowSize.width, windowSize.height]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, isSpeaking, userSpeechTranscript]);

  // LOW-LATENCY DUPLEX TURN DISPATCH: Consume finalized utterances from VoiceGuidanceContext
  useEffect(() => {
    if (!finalizedUtterance || !duplexActive) return;

    const { seq, text } = finalizedUtterance;
    consumeFinalizedUtterance(seq);

    const cleaned = text.trim();
    if (cleaned.length > 2) {
      handleUserSubmit(cleaned);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalizedUtterance, duplexActive]);

  const saveBudPosition = (newPos: { x: number; y: number }) => {
    setPosition(newPos);
    try {
      localStorage.setItem(LOCAL_STORAGE_BUD_POS, JSON.stringify(newPos));
    } catch {
      // ignore
    }
  };

  const saveWindowPosition = (newPos: { x: number; y: number }) => {
    setWindowPosition(newPos);
    try {
      localStorage.setItem(LOCAL_STORAGE_WINDOW_POS, JSON.stringify(newPos));
    } catch {
      // ignore
    }
  };

  const saveWindowSize = (newSize: { width: number; height: number }) => {
    setWindowSize(newSize);
    try {
      localStorage.setItem(LOCAL_STORAGE_WINDOW_SIZE, JSON.stringify(newSize));
    } catch {
      // ignore
    }
  };

  const handleTabChange = (tab: BudWindowTab) => {
    setActiveWindowTab(tab);
    try {
      localStorage.setItem(LOCAL_STORAGE_ACTIVE_TAB, tab);
    } catch {
      // ignore
    }
  };

  // Drag Bud Avatar
  const handleBudPointerDown = (e: React.PointerEvent) => {
    isDraggingBudRef.current = true;
    hasMovedBudRef.current = false;
    startDragBudRef.current = { x: e.clientX, y: e.clientY };
    startPosBudRef.current = { ...position };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleBudPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingBudRef.current) return;
    const dx = e.clientX - startDragBudRef.current.x;
    const dy = e.clientY - startDragBudRef.current.y;

    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      hasMovedBudRef.current = true;
    }

    const maxX = Math.max(10, window.innerWidth - 80);
    const maxY = Math.max(60, window.innerHeight - 90);

    const nextX = Math.max(8, Math.min(maxX, startPosBudRef.current.x + dx));
    const nextY = Math.max(60, Math.min(maxY, startPosBudRef.current.y + dy));

    setPosition({ x: nextX, y: nextY });
  };

  const handleBudPointerUp = (e: React.PointerEvent) => {
    if (!isDraggingBudRef.current) return;
    isDraggingBudRef.current = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);

    if (hasMovedBudRef.current) {
      saveBudPosition(position);
    }
  };

  const toggleBudPanel = () => {
    if (!showBubble) {
      setShowBubble(true);
      const curW = window.innerWidth;
      const curH = window.innerHeight;
      const targetW = isMaximized ? curW - 24 : windowSize.width;
      const targetH = isMaximized ? curH - 80 : windowSize.height;

      let smartX =
        position.x > curW / 2
          ? Math.max(12, position.x - targetW - 16)
          : Math.min(curW - targetW - 12, position.x + 85);
      let smartY =
        position.y > curH / 2
          ? Math.max(65, position.y - targetH + 80)
          : Math.max(65, position.y - 40);

      smartX = Math.max(10, Math.min(curW - targetW - 10, smartX));
      smartY = Math.max(65, Math.min(curH - targetH - 10, smartY));

      setWindowPosition({ x: smartX, y: smartY });
    } else {
      setShowBubble(false);
    }
  };

  // Tapping directly on Bud's leaf avatar toggles Voice Mode ON and OFF (Stop Listening)
  const handleBudClick = (e: React.MouseEvent) => {
    if (hasMovedBudRef.current) {
      e.stopPropagation();
      return;
    }

    const isVoiceModeOn =
      duplexActive ||
      isListening ||
      isSpeaking ||
      isSingleTurnListening ||
      wakeWordEnabled ||
      liveVoice.isLive ||
      liveVoice.isConnecting;

    if (isVoiceModeOn) {
      if (liveVoice.isLive || liveVoice.isConnecting) {
        liveVoice.disconnect();
      }
      stopListening({
        silent: true,
        reason: 'Tapped Bud leaf — Voice Mode OFF',
      });
    } else {
      if (!voiceEnabled) {
        setVoiceEnabled(true);
      }
      setWakeWordEnabled(true);
      setDuplexActive(true);
    }
  };

  // Drag Bud Window by title bar
  const handleWindowPointerDown = (e: React.PointerEvent) => {
    if (isMaximized) return;
    isDraggingWindowRef.current = true;
    startDragWinRef.current = { x: e.clientX, y: e.clientY };
    startPosWinRef.current = { ...windowPosition };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleWindowPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingWindowRef.current || isMaximized) return;
    const dx = e.clientX - startDragWinRef.current.x;
    const dy = e.clientY - startDragWinRef.current.y;

    const maxWinX = Math.max(10, window.innerWidth - windowSize.width - 10);
    const maxWinY = Math.max(60, window.innerHeight - windowSize.height - 10);

    const nextX = Math.max(8, Math.min(maxWinX, startPosWinRef.current.x + dx));
    const nextY = Math.max(60, Math.min(maxWinY, startPosWinRef.current.y + dy));

    setWindowPosition({ x: nextX, y: nextY });
  };

  const handleWindowPointerUp = (e: React.PointerEvent) => {
    if (!isDraggingWindowRef.current) return;
    isDraggingWindowRef.current = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    saveWindowPosition(windowPosition);
  };

  // Resize Bud Window from corner
  const handleResizePointerDown = (e: React.PointerEvent) => {
    if (isMaximized) return;
    e.stopPropagation();
    isResizingWindowRef.current = true;
    startResizePosRef.current = { x: e.clientX, y: e.clientY };
    startResizeSizeRef.current = { ...windowSize };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleResizePointerMove = (e: React.PointerEvent) => {
    if (!isResizingWindowRef.current || isMaximized) return;
    const dx = e.clientX - startResizePosRef.current.x;
    const dy = e.clientY - startResizePosRef.current.y;

    const maxW = Math.max(300, window.innerWidth - windowPosition.x - 12);
    const maxH = Math.max(340, window.innerHeight - windowPosition.y - 12);

    const nextW = Math.max(290, Math.min(maxW, startResizeSizeRef.current.width + dx));
    const nextH = Math.max(320, Math.min(maxH, startResizeSizeRef.current.height + dy));

    setWindowSize({ width: nextW, height: nextH });
  };

  const handleResizePointerUp = (e: React.PointerEvent) => {
    if (!isResizingWindowRef.current) return;
    isResizingWindowRef.current = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    saveWindowSize(windowSize);
  };

  const applySizePreset = (preset: 'compact' | 'standard' | 'wide' | 'maximize') => {
    const curW = window.innerWidth;
    const curH = window.innerHeight;

    if (preset === 'maximize') {
      setIsMaximized(true);
      return;
    }

    setIsMaximized(false);
    let newW = 420;
    let newH = 540;

    if (preset === 'compact') {
      newW = Math.min(340, curW - 20);
      newH = Math.min(420, curH - 80);
    } else if (preset === 'standard') {
      newW = Math.min(440, curW - 20);
      newH = Math.min(560, curH - 80);
    } else if (preset === 'wide') {
      newW = Math.min(580, curW - 20);
      newH = Math.min(640, curH - 80);
    }

    setWindowSize({ width: newW, height: newH });
    saveWindowSize({ width: newW, height: newH });

    setWindowPosition((prev) => ({
      x: Math.max(10, Math.min(curW - newW - 10, prev.x)),
      y: Math.max(65, Math.min(curH - newH - 10, prev.y)),
    }));
  };

  // Execute live app actions returned by Bud during conversation
  const executeBudAppAction = (appAction?: string, actionTarget?: string) => {
    if (!appAction || appAction === 'none') return;
    if (appAction === 'navigate_tab' && actionTarget) {
      const validTabs: NavigationTab[] = [
        'glasses',
        'quote',
        'hub',
        'clients',
        'tasks',
        'sync',
        'marketing',
      ];
      if (validTabs.includes(actionTarget as NavigationTab)) {
        onNavigateTab?.(actionTarget as NavigationTab);
      }
    } else if (appAction === 'open_calendar') {
      onOpenGoogleCalendar?.();
    } else if (appAction === 'open_docs') {
      onOpenGoogleDocs?.();
    } else if (appAction === 'open_gmail_invoice') {
      onOpenClientsOwing?.();
    } else if (appAction === 'open_route_optimizer') {
      onOpenRouteOptimizer?.();
    } else if (appAction === 'open_settings') {
      onOpenSettings?.();
    } else if (appAction === 'mark_task_done' && actionTarget) {
      onToggleTaskComplete?.(actionTarget);
    }
  };

  // Multi-Turn Conversational Voice & Live Action Handler backed by Context Window Buffer
  const handleUserSubmit = async (queryText?: string) => {
    const text = (queryText || inputText).trim();
    if (!text) return;

    if (!queryText) setInputText('');

    // Cancel any in-flight request if the user barged in with a new utterance
    if (inFlightAbortRef.current) {
      inFlightAbortRef.current.abort();
      inFlightAbortRef.current = null;
    }

    interrupt(`${operatorShortName} asked: "${text}"`);
    clearUserSpeechTranscript();

    // Check if the operator typed or spoke "Stop listening", "Shut up", "Go away", or "Stop talking"
    if (isStopListeningPhrase(text)) {
      triggerVoiceCommand(text);
      return;
    }

    appendConversationTurn({
      sender: 'user',
      senderLabel: `${operatorShortName} (${activeOperatorProfile?.badgeText || 'Live'})`,
      text,
      spokenText: text,
    });

    // Check if the user is stepping through an active interactive walkthrough by voice ("next", "next step", "back")
    const lower = text.toLowerCase();
    if (
      activeWalkthroughFlow &&
      (lower === 'next' ||
        lower === 'next step' ||
        lower === 'okay next' ||
        lower === 'continue' ||
        lower === 'done' ||
        lower === 'got it')
    ) {
      stepWalkthrough(1);
      return;
    }
    if (
      activeWalkthroughFlow &&
      (lower === 'back' || lower === 'previous' || lower === 'previous step')
    ) {
      stepWalkthrough(-1);
      return;
    }

    // Check if user explicitly asked to start one of the interactive step-by-step walkthroughs
    if (lower.includes('walk me through') || lower.includes('step by step') || lower.includes('show me how')) {
      if (lower.includes('offline') || lower.includes('sync')) {
        startInteractiveWalkthrough('offline');
        return;
      }
      if (lower.includes('map') || lower.includes('route') || lower.includes('pin') || lower.includes('dispatch')) {
        startInteractiveWalkthrough('map');
        return;
      }
      if (lower.includes('login') || lower.includes('account') || lower.includes('password') || lower.includes('sign in')) {
        startInteractiveWalkthrough('auth');
        return;
      }
      if (lower.includes('quote') || lower.includes('estimate')) {
        startInteractiveWalkthrough('quote');
        return;
      }
      if (lower.includes('calendar') || lower.includes('schedule')) {
        startInteractiveWalkthrough('calendar');
        return;
      }
      if (lower.includes('doc') || lower.includes('agreement') || lower.includes('contract')) {
        startInteractiveWalkthrough('docs');
        return;
      }
      if (lower.includes('gmail') || lower.includes('invoice') || lower.includes('payment')) {
        startInteractiveWalkthrough('gmail');
        return;
      }
    }

    // Detect whether Jesse/Jen is requesting a new draft (quote, invoice, message, client note, task)
    // OR issuing a plain-English override to an active pendingDraft
    const isOverrideForActiveDraft =
      Boolean(pendingDraft) &&
      /\b(override|change|update|make\s+it|set\s+(?:it|price|rate|total|to)|add\s+|remove\s+|switch\s+to|discount|military|senior|roundup|hedge|palm|edging|bi-?weekly|weekly|acres?|sq\s*ft|\$\d+|\d+\s*dollars|due\s+|rename|instead)\b/i.test(
        text
      );

    const isExplicitDraftRequest =
      !lower.includes('walk me through') &&
      !lower.includes('step by step') &&
      !lower.includes('show me how') &&
      (/\b(draft|create|generate|make|build|prepare|write|send|text|email|bill|quote|invoice)\b.*\b(quote|estimate|invoice|bill|receipt|text|sms|email|message|note|task)\b/i.test(
        text
      ) ||
        /\b(quote\s+(?:for|\$|\d+)|invoice\s+(?:for|\$|\d+)|bill\s+[a-z]+\s+\$?\d+|add\s+(?:a\s+)?note\s+(?:to|for))\b/i.test(
          text
        ));

    if (isOverrideForActiveDraft || isExplicitDraftRequest) {
      await requestBudDraft(
        text,
        isOverrideForActiveDraft ? pendingDraft : null,
        isOverrideForActiveDraft ? lastGlassesContext : null,
        true
      );
      return;
    }

    const abortController = new AbortController();
    inFlightAbortRef.current = abortController;
    setIsProcessingQuery(true);

    try {
      const contextPayload = getContextWindowPayload(14);
      const fullConversationWindow = [
        ...contextPayload.recentTurns,
        { sender: 'user' as const, text, spokenText: text },
      ];

      const res = await fetch('/api/gemini/converse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortController.signal,
        body: JSON.stringify({
          message: text,
          conversationHistory: fullConversationWindow,
          recentBudSpokenTexts: contextPayload.recentBudSpokenTexts,
          conversationSummary: contextPayload.summary,
          operator: {
            id: operatorId,
            name: activeOperatorProfile?.name || operatorShortName,
            shortName: operatorShortName,
            role: operatorRole,
          },
          currentTab,
          walkthroughState: activeWalkthroughFlow
            ? {
                topicId: activeWalkthroughFlow.topicId,
                title: activeWalkthroughFlow.title,
                stepIndex: activeWalkthroughFlow.stepIndex,
                totalSteps: activeWalkthroughFlow.steps.length,
              }
            : null,
          liveState: {
            quotes,
            clients,
            tasks: myPendingTasks,
            autoSyncEnabled,
            settingsWizardCompleted,
          },
        }),
      });

      if (abortController.signal.aborted) return;

      const data = await res.json();
      const rawSpoken =
        data.spokenReply ||
        data.displayReply ||
        `I checked your ${operatorShortName} board—what would you like to look at next?`;

      // Enforce context-buffer deduplication so Bud never repeats a previous spoken turn
      const safeSpokenReply = ensureNonRepetitiveSpoken(rawSpoken);
      const displayReply = data.displayReply || safeSpokenReply;

      if (Array.isArray(data.suggestedFollowUps) && data.suggestedFollowUps.length > 0) {
        setDynamicFollowUps(data.suggestedFollowUps);
      }

      if (data.appAction && data.appAction !== 'none') {
        executeBudAppAction(data.appAction, data.actionTarget);
      }

      appendConversationTurn({
        sender: 'bud',
        text: displayReply,
        spokenText: safeSpokenReply,
        appAction: data.appAction,
        actionTarget: data.actionTarget,
      });

      speak(safeSpokenReply, { rate: speechRate });
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      const fallbackSpoken = ensureNonRepetitiveSpoken(
        `I'm right here with you, ${operatorShortName}. Tell me a customer's name to check their gate code or balance, or ask me to walk you through quotes, Google Calendar, or Gmail invoices.`
      );
      appendConversationTurn({
        sender: 'bud',
        text: fallbackSpoken,
        spokenText: fallbackSpoken,
      });
      speak(fallbackSpoken, { rate: speechRate });
    } finally {
      if (inFlightAbortRef.current === abortController) {
        inFlightAbortRef.current = null;
        setIsProcessingQuery(false);
      }
    }
  };

  // Strict Draft Generator & Plain-English Override Handler (NEVER saves or sends without explicit approval)
  const requestBudDraft = async (
    instruction: string,
    existingDraft: BudPendingDraft | null = null,
    glassesContext: OpenBudDraftRequest['glassesContext'] | null = null,
    skipUserTurnAppend = false
  ) => {
    const cleanInstruction = instruction.trim();
    if (!cleanInstruction) return;

    if (glassesContext) {
      setLastGlassesContext(glassesContext);
    }

    if (!skipUserTurnAppend) {
      appendConversationTurn({
        sender: 'user',
        senderLabel: `${operatorShortName} (${existingDraft ? 'Plain-English Override' : 'Draft Request'})`,
        text: cleanInstruction,
        spokenText: cleanInstruction,
      });
    }

    setIsDraftingAction(true);
    try {
      const res = await fetch('/api/bud/draft-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: cleanInstruction,
          existingDraft,
          operator: {
            id: operatorId,
            name: activeOperatorProfile?.name || operatorShortName,
            shortName: operatorShortName,
            role: operatorRole,
          },
          pricingConfig,
          clients,
          quotes,
          glassesContext: glassesContext || undefined,
        }),
      });

      if (!res.ok) throw new Error(`Draft API HTTP ${res.status}`);
      const data = await res.json();
      if (data.draft) {
        setPendingDraft(data.draft as BudPendingDraft);
      }

      const displayReply =
        data.displayReply ||
        `🛡️ **Draft Created (Pending Your Approval)** — Nothing has been saved or sent yet. Review the draft above, override anything in plain English, or approve when ready.`;
      const spokenReply =
        data.spokenReply ||
        `I drafted that for you, ${operatorShortName}. Nothing is saved or sent yet—please verify the draft card and approve or tell me any changes.`;

      appendConversationTurn({
        sender: 'bud',
        text: displayReply,
        spokenText: spokenReply,
        topicTag: 'draft_verification',
      });
      speak(spokenReply, { rate: speechRate, allowRepeat: true });
    } catch {
      // Offline resilient draft creation so field crews always get a verification card even with 0 signal
      const sqFt = glassesContext?.lotSqFt || existingDraft?.quoteDraft?.lotSqFt || 7800;
      const acres =
        glassesContext?.measuredAcres || Math.round((sqFt / 43560) * 1000) / 1000;
      const priceMatch = cleanInstruction.match(/\$(\d+)/);
      const recurringPerVisit = priceMatch
        ? Number(priceMatch[1])
        : existingDraft?.quoteDraft?.recurringPerVisit || 80;
      const offlineDraft: BudPendingDraft = {
        id: existingDraft?.id || `draft-offline-${Date.now()}`,
        kind: 'quote',
        status: 'needs_verification',
        title: `Offline Quote Draft (${acres} ac · $${recurringPerVisit}/visit)`,
        summary: `Measured ${acres} ac (${sqFt.toLocaleString()} sq ft) · $${recurringPerVisit}/visit. Pending your approval.`,
        requestedBy: operatorShortName,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        verificationQuestions: [
          `Confirm measured lot size: ${acres} acres (${sqFt.toLocaleString()} sq ft).`,
          `Confirm rate ($${recurringPerVisit}/visit) before saving to your device outbox.`,
        ],
        overrideApplied: existingDraft ? cleanInstruction : undefined,
        quoteDraft: {
          customerName: existingDraft?.quoteDraft?.customerName || 'Apopka Property Owner',
          phone: existingDraft?.quoteDraft?.phone || '(407) 555-0199',
          address:
            glassesContext?.ocrAddress ||
            existingDraft?.quoteDraft?.address ||
            'Apopka, FL 32712',
          neighborhood: 'Apopka',
          gateCode: glassesContext?.ocrGateCode || existingDraft?.quoteDraft?.gateCode || '',
          grassType: existingDraft?.quoteDraft?.grassType || 'St. Augustine (Floratam)',
          lotTier: sqFt < 5000 ? 'small' : sqFt < 10000 ? 'standard' : sqFt < 18000 ? 'large' : 'estate',
          lotSqFt: sqFt,
          measuredAcres: acres,
          perimeterFeet: glassesContext?.perimeterFeet,
          measurementSource: glassesContext?.measurementSource || 'offline_estimate',
          frequency: 'Weekly (Wet Season)',
          addOns: existingDraft?.quoteDraft?.addOns || {
            concreteEdging: true,
            palmBushTrimming: false,
            roundupWeedSpray: false,
            weedMulchDetail: false,
            overgrownSurge: false,
            greenWasteHaul: false,
          },
          appliedDiscountIds: existingDraft?.quoteDraft?.appliedDiscountIds || [],
          manualOverridePrice: priceMatch ? Number(priceMatch[1]) : undefined,
          recurringPerVisit,
          firstVisitTotal: recurringPerVisit,
          preferredDay: 'Thursday',
          fieldNotes: `${glassesContext?.dictatedNotes || ''} | ${cleanInstruction}`.trim(),
          customInstructionsApplied: cleanInstruction,
        },
      };
      setPendingDraft(offlineDraft);
      const offlineMsg = `I prepared your draft offline covering ${acres} acres at $${recurringPerVisit} per visit, ${operatorShortName}. Nothing is saved yet—verify and approve when ready.`;
      appendConversationTurn({
        sender: 'bud',
        text: `🛡️ **Offline Draft Ready for Approval (Not Saved Yet)**\nReview your ${acres} acre quote draft above and tap Approve when ready.`,
        spokenText: offlineMsg,
        topicTag: 'draft_verification',
      });
      speak(offlineMsg, { rate: speechRate, allowRepeat: true });
    } finally {
      setIsDraftingAction(false);
    }
  };

  // Keep latest handlers accessible for global 'redbud-open-bud' requests from anywhere in the app
  const handleUserSubmitRef = useRef(handleUserSubmit);
  handleUserSubmitRef.current = handleUserSubmit;
  const startWalkthroughRef = useRef(startInteractiveWalkthrough);
  startWalkthroughRef.current = startInteractiveWalkthrough;
  const requestBudDraftRef = useRef(requestBudDraft);
  requestBudDraftRef.current = requestBudDraft;
  const liveVoiceConnectRef = useRef(liveVoice.connect);
  liveVoiceConnectRef.current = liveVoice.connect;

  useEffect(() => {
    const onOpenBud = (evt: Event) => {
      const detail = ((evt as CustomEvent<OpenBudOptions>)?.detail || {}) as OpenBudOptions;
      setIsMinimized(false);
      setShowBubble(true);

      const nextTab: BudWindowTab = detail.tab || 'chat';
      setActiveWindowTab(nextTab);
      try {
        localStorage.setItem(LOCAL_STORAGE_ACTIVE_TAB, nextTab);
      } catch {
        // ignore
      }

      if (detail.startLiveVoice) {
        liveVoiceConnectRef.current();
      } else if (detail.startVoice) {
        setVoiceEnabled(true);
        setWakeWordEnabled(true);
        setDuplexActive(true);
      }

      if (detail.pendingDraft) {
        setPendingDraft(detail.pendingDraft);
      } else if (detail.draftRequest) {
        requestBudDraftRef.current(
          detail.draftRequest.instruction,
          null,
          detail.draftRequest.glassesContext || null,
          false
        );
      } else if (detail.walkthroughTopic) {
        startWalkthroughRef.current(detail.walkthroughTopic);
      } else if (detail.prompt) {
        handleUserSubmitRef.current(detail.prompt);
      }
    };

    window.addEventListener('redbud-open-bud', onOpenBud);
    return () => {
      window.removeEventListener('redbud-open-bud', onOpenBud);
    };
  }, [setVoiceEnabled, setWakeWordEnabled, setDuplexActive]);

  const totalLiveBadgeCount =
    myPendingTasks.length +
    unreadMessages.length +
    (isOfficeBilling ? clientsOwing.length : pendingQuotes.length);

  return (
    <>
      {/* 1. Bud's Floating Draggable Leaf Avatar Container (Toggleable ON/OFF independently of Bud's panel) */}
      {budVisible && (
      <div
        style={{
          left: `${position.x}px`,
          top: `${position.y}px`,
        }}
        className="fixed z-50 select-none touch-none"
      >
        {isMinimized ? (
          <div className="flex items-center gap-1 bg-[#1c4c2b] text-[#f8f8f3] rounded-full shadow-md border border-[#9e2220] p-1 pl-2">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="group flex items-center gap-1.5 pr-1 hover:scale-105 transition-all cursor-pointer"
              title={`Bud (${operatorShortName}'s Helper) — tap to restore leaf`}
            >
              <svg viewBox="0 0 40 44" className="w-5 h-5">
                <path
                  d="M20 3 C22 7, 29 12, 34 19 C37 24, 36 32, 30 35 C26 37, 22 35, 20 33 C18 35, 14 37, 10 35 C4 32, 3 24, 6 19 C11 12, 18 7, 20 3 Z"
                  fill="#9e2220"
                  stroke="#6b1614"
                  strokeWidth="1.4"
                />
                <path
                  d="M20 33 Q19 38 16 42"
                  stroke="#1c4c2b"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="15.5" cy="21" r="1.4" fill="#1c1917" />
                <circle cx="24.5" cy="21" r="1.4" fill="#1c1917" />
              </svg>
              <span className="text-[11px] font-brand-serif font-bold text-[#f8f8f3]">
                Bud ({myPendingTasks.length})
              </span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setBudVisible(false);
              }}
              className="p-1 rounded-full hover:bg-[#9e2220] text-white/75 hover:text-white transition-colors cursor-pointer"
              title="Hide Bud from screen (can be turned back on in top bar)"
              aria-label="Hide Bud"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <div className="relative flex flex-col items-center">
            {/* Quick Micro Controls above Bud (Shown when status indicator is enabled) */}
            {indicatorVisible && (
              <div className="flex items-center gap-1 bg-[#1c4c2b]/95 px-2 py-0.5 rounded-full border border-[#c5d3c0]/50 shadow-sm mb-1 text-white text-[10px]">
                <span
                  onPointerDown={handleBudPointerDown}
                  onPointerMove={handleBudPointerMove}
                  onPointerUp={handleBudPointerUp}
                  className="cursor-grab active:cursor-grabbing text-white/60 hover:text-white px-0.5"
                  title="Drag Bud anywhere"
                >
                  ⠿
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleBudPanel();
                  }}
                  className="p-1 rounded hover:bg-white/20 transition-colors cursor-pointer"
                  title={showBubble ? 'Close Bud Assistant Panel' : 'Open Bud Chat, Tasks & Walkthrough Panel'}
                >
                  <MessageSquare className="w-3 h-3 text-amber-200" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setVoiceEnabled(!voiceEnabled);
                  }}
                  className="p-1 rounded hover:bg-white/20 transition-colors cursor-pointer"
                  title={voiceEnabled ? 'Mute Bud Voice' : 'Unmute Bud Voice'}
                >
                  {voiceEnabled ? (
                    <Volume2 className="w-3 h-3 text-emerald-300" />
                  ) : (
                    <VolumeX className="w-3 h-3 text-rose-300" />
                  )}
                </button>

                {isSpeaking && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      interrupt('Tapped stop button');
                    }}
                    className="p-1 rounded hover:bg-rose-600/60 transition-colors cursor-pointer"
                    title="Stop speaking"
                  >
                    <Square className="w-3 h-3 text-rose-300" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMinimized(true);
                    setShowBubble(false);
                  }}
                  className="p-1 rounded hover:bg-white/20 transition-colors text-white/70 hover:text-white cursor-pointer"
                  title="Minimize Bud"
                >
                  <Minimize2 className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowBubble(false);
                    setBudVisible(false);
                  }}
                  className="p-1 rounded hover:bg-rose-600/70 transition-colors text-white/70 hover:text-white cursor-pointer"
                  title="Hide Bud from screen (re-enable anytime from top bar)"
                >
                  <EyeOff className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Bud Character — Matte Botanical RedBud Leaf (Tap toggles Voice Mode ON / OFF) */}
            {(() => {
              const isVoiceModeActive =
                duplexActive ||
                isListening ||
                isSpeaking ||
                isSingleTurnListening ||
                wakeWordEnabled ||
                liveVoice.isLive ||
                liveVoice.isConnecting;
              return (
                <>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={isVoiceModeActive}
                    aria-label={
                      isVoiceModeActive
                        ? 'Bud leaf avatar: Voice mode ON. Tap to stop listening.'
                        : 'Bud leaf avatar: Voice mode OFF. Tap to start listening.'
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleBudClick(e as unknown as React.MouseEvent);
                      }
                    }}
                    onPointerDown={handleBudPointerDown}
                    onPointerMove={handleBudPointerMove}
                    onPointerUp={handleBudPointerUp}
                    onClick={handleBudClick}
                    className={`relative w-16 h-18 cursor-pointer active:scale-95 transition-transform ${
                      isSpeaking ? 'animate-bounce' : 'hover:scale-105'
                    }`}
                    title={
                      isVoiceModeActive
                        ? 'Voice Mode ON — Tap Bud leaf to Stop Listening (or say "Stop listening", "Shut up", "Go away", "Stop talking")'
                        : 'Voice Mode OFF — Tap Bud leaf to turn Voice Mode ON'
                    }
                  >
                    <svg
                      viewBox="0 0 100 112"
                      className="w-full h-full"
                      style={{
                        filter: 'drop-shadow(0 2px 4px rgba(28, 76, 43, 0.28))',
                      }}
                    >
                      {/* Natural Matte Woody Forest-Green Petiole Stem */}
                      <path
                        d="M50 85 Q49 97 41 107"
                        stroke="#1c4c2b"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        fill="none"
                      />
                      {/* Small side sprout stipule on stem */}
                      <path
                        d="M48 94 Q55 92 58 95"
                        stroke="#1c4c2b"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        fill="none"
                      />

                      {/* Authentic Matte Eastern RedBud Heart-Leaf Silhouette (Pointed Apex, Cordate Base) */}
                      <path
                        d="M50 7
                           C55 17, 73 28, 84 46
                           C93 61, 90 80, 76 89
                           C66 95, 55 91, 50 84
                           C45 91, 34 95, 24 89
                           C10 80, 7 61, 16 46
                           C27 28, 45 17, 50 7 Z"
                        fill={isVoiceModeActive ? '#9e2220' : '#7b4f4e'}
                        stroke={isVoiceModeActive ? '#631412' : '#4a2e2d'}
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                      />

                      {/* Matte Central Midrib & Organic Lateral Leaf Veins (No glossy highlights) */}
                      <path
                        d="M50 13 L50 84"
                        stroke={isVoiceModeActive ? '#6f1715' : '#523231'}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        opacity="0.65"
                      />
                      <path
                        d="M50 32 Q38 35 28 42 M50 32 Q62 35 72 42"
                        stroke={isVoiceModeActive ? '#6f1715' : '#523231'}
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        fill="none"
                        opacity="0.5"
                      />
                      <path
                        d="M50 48 Q34 52 21 62 M50 48 Q66 52 79 62"
                        stroke={isVoiceModeActive ? '#6f1715' : '#523231'}
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        fill="none"
                        opacity="0.45"
                      />
                      <path
                        d="M50 66 Q37 72 25 80 M50 66 Q63 72 75 80"
                        stroke={isVoiceModeActive ? '#6f1715' : '#523231'}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        fill="none"
                        opacity="0.4"
                      />

                      {/* Subtle Matte Face (Closed Resting Eyes when Voice Mode OFF; Clean Ink Eyes when ON) */}
                      {!isVoiceModeActive || isBlinking ? (
                        <>
                          <path
                            d="M34 56 Q39 60 44 56"
                            stroke="#1c1917"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            fill="none"
                          />
                          <path
                            d="M56 56 Q61 60 66 56"
                            stroke="#1c1917"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            fill="none"
                          />
                        </>
                      ) : (
                        <>
                          <ellipse cx="39" cy="54" rx="3.4" ry="4.4" fill="#1c1917" />
                          <ellipse cx="61" cy="54" rx="3.4" ry="4.4" fill="#1c1917" />
                        </>
                      )}

                      {/* Simple Matte Mouth */}
                      {isSpeaking ? (
                        mouthFrame % 2 === 0 ? (
                          <path
                            d="M44 67 Q50 75 56 67 Q50 69 44 67 Z"
                            fill="#3b0908"
                            stroke="#3b0908"
                            strokeWidth="1"
                          />
                        ) : (
                          <ellipse cx="50" cy="69" rx="3.8" ry="3.2" fill="#3b0908" />
                        )
                      ) : !isVoiceModeActive ? (
                        <path
                          d="M46 68 L54 68"
                          stroke="#291716"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      ) : (
                        <path
                          d="M44 66 Q50 72 56 66"
                          stroke="#291716"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          fill="none"
                        />
                      )}
                    </svg>

                    {/* Live Pending Counter Badge on Bud */}
                    {indicatorVisible && totalLiveBadgeCount > 0 && !isSpeaking && (
                      <span
                        className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-amber-950 border border-[#1c4c2b] text-[9px] font-mono font-bold shadow-xs"
                        title={`${myPendingTasks.length} pending tasks for ${operatorShortName}`}
                      >
                        {totalLiveBadgeCount}
                      </span>
                    )}

                    {/* Speaking Badge */}
                    {indicatorVisible && isSpeaking && (
                      <span className="absolute -top-1 -right-1 flex h-4 w-4">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-[#1c4c2b] border border-white items-center justify-center text-[8px] text-white font-bold">
                          ♪
                        </span>
                      </span>
                    )}

                    {/* Voice Mode Active / Muted Status Dot */}
                    {indicatorVisible && !isSpeaking && (
                      <span
                        className={`absolute -top-1 -left-1 flex h-4 w-4 rounded-full border border-white items-center justify-center shadow-xs ${
                          isVoiceModeActive
                            ? 'bg-[#1c4c2b] text-emerald-200'
                            : 'bg-slate-600 text-slate-200'
                        }`}
                        title={
                          isVoiceModeActive
                            ? 'Voice Mode ON — Tap leaf to stop listening'
                            : 'Voice Mode OFF — Tap leaf to start listening'
                        }
                      >
                        {isVoiceModeActive ? (
                          <Mic className="w-2.5 h-2.5" />
                        ) : (
                          <MicOff className="w-2.5 h-2.5" />
                        )}
                      </span>
                    )}
                  </div>

                  {indicatorVisible && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBudPanel();
                      }}
                      className={`text-[10px] font-sans font-bold px-2 py-0.5 rounded-full mt-0.5 shadow-xs whitespace-nowrap cursor-pointer border transition-colors ${
                        isVoiceModeActive
                          ? 'bg-[#1c4c2b] hover:bg-[#14381f] text-[#f8f8f3] border-emerald-700/70'
                          : 'bg-slate-800/85 hover:bg-slate-900 text-slate-200 border-slate-600'
                      }`}
                      title="Tap leaf to toggle Voice Mode · Tap label to open Bud Panel"
                    >
                      Bud · {isVoiceModeActive ? 'Voice ON' : 'Voice OFF'}
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>
      )}

      {/* 2. Bud's Movable, Resizable Floating Window (Role-Customized & Live) */}
      {showBubble && !isMinimized && (
        <div
          role="region"
          aria-label="Bud the Assistant Floating Window"
          style={
            isMaximized
              ? {
                  left: '12px',
                  top: '60px',
                  width: 'calc(100vw - 24px)',
                  height: 'calc(100vh - 72px)',
                }
              : isMobile
              ? {
                  left: '10px',
                  right: '10px',
                  bottom: '76px',
                  width: 'auto',
                  maxHeight: 'calc(100vh - 140px)',
                  height: 'min(560px, calc(100vh - 140px))',
                }
              : {
                  left: `${windowPosition.x}px`,
                  top: `${windowPosition.y}px`,
                  width: `${windowSize.width}px`,
                  height: `${windowSize.height}px`,
                }
          }
          className="fixed z-50 rounded-2xl bg-[#f4f8f2] text-slate-900 border-2 border-[#1a472a] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100 select-text"
        >
          {/* Window Draggable Titlebar Header with Active Role Identity */}
          <div
            onPointerDown={handleWindowPointerDown}
            onPointerMove={handleWindowPointerMove}
            onPointerUp={handleWindowPointerUp}
            className={`px-3.5 py-2.5 bg-[#1a472a] text-white flex items-center justify-between gap-2 shrink-0 border-b border-emerald-900 ${
              isMaximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
            }`}
            title={isMaximized ? 'Bud Window Maximized' : 'Drag this header to move Bud window anywhere'}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-white/60 hover:text-white shrink-0">
                <GripHorizontal className="w-4 h-4" />
              </span>
              <div className="w-5 h-5 rounded-full bg-[#b91c1c] text-white flex items-center justify-center text-[10px] font-bold shrink-0 shadow-xs">
                {activeOperatorProfile?.avatarEmoji || '🌱'}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-brand-serif font-bold text-white text-xs truncate">
                    Bud · {operatorShortName}'s Live Assistant
                  </span>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-200 border border-emerald-700/60 font-semibold shrink-0">
                    {isOfficeBilling ? 'Office & Billing' : isITSupport ? 'IT & Systems' : 'Field Crew'}
                  </span>
                </div>
              </div>
            </div>

            {/* Window Size Preset & Window Action Buttons */}
            <div className="flex items-center gap-1 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
              <div className="hidden sm:flex items-center gap-0.5 bg-black/25 rounded-lg p-0.5 mr-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => applySizePreset('compact')}
                  className="px-1.5 py-0.5 rounded text-white/70 hover:text-white hover:bg-white/10"
                >
                  Compact
                </button>
                <button
                  type="button"
                  onClick={() => applySizePreset('standard')}
                  className="px-1.5 py-0.5 rounded text-white/70 hover:text-white hover:bg-white/10"
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => applySizePreset('wide')}
                  className="px-1.5 py-0.5 rounded text-white/70 hover:text-white hover:bg-white/10"
                >
                  Wide
                </button>
              </div>

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setShowBubble(false);
                    onOpenSettings();
                  }}
                  className="p-1 rounded text-white/80 hover:text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                  title="Open App Settings & Configuration"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsMaximized((prev) => !prev)}
                className="p-1 rounded text-white/70 hover:text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                title={isMaximized ? 'Restore size' : 'Maximize window'}
              >
                {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowBubble(false);
                  setBudVisible(false);
                }}
                className="p-1 rounded text-white/70 hover:text-white hover:bg-rose-800 transition-colors cursor-pointer"
                title="Hide Bud assistant from screen (re-enable in top bar)"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setShowBubble(false)}
                className="p-1 rounded text-white/70 hover:text-white hover:bg-rose-700 transition-colors cursor-pointer"
                title="Close Bud window"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Voice Speaking / Listening Banner */}
          {(isSpeaking || isListening) && (
            <div className="px-3 py-1.5 bg-[#e4ece0] border-b border-[#c4d4c0] flex items-center justify-between gap-2 text-[11px] shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                {isSpeaking ? (
                  <span className="flex items-center gap-1.5 text-amber-900 font-bold truncate">
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600" />
                    </span>
                    <span className="truncate">🗣️ Bud Speaking to {operatorShortName} · Tap Stop to pause</span>
                  </span>
                ) : isListening ? (
                  <span className="flex items-center gap-1.5 text-emerald-800 font-semibold truncate">
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
                    </span>
                    <span className="truncate">🎙️ Listening to {operatorShortName}...</span>
                  </span>
                ) : null}
              </div>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={() => interrupt('Tapped stop button')}
                  className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-800 text-white font-bold text-[10px] shrink-0 cursor-pointer shadow-2xs"
                >
                  Stop
                </button>
              )}
            </div>
          )}

          {/* Last Interruption Notice */}
          {lastInterruption && Date.now() - lastInterruption.timestamp < 3500 && (
            <div className="px-3 py-1 bg-amber-100 border-b border-amber-300 text-[10px] font-bold text-amber-950 flex items-center gap-1.5 shrink-0 animate-in fade-in">
              <span>✋ Paused for {operatorShortName}:</span>
              <span className="truncate">{lastInterruption.reason}</span>
            </div>
          )}

          {/* "Hey Bud" Foreground Wake Word & Command Mode Status Bar */}
          <div className="px-3 py-1.5 bg-[#f8f8f3] border-b border-[#c5d3c0] flex flex-wrap items-center justify-between gap-1.5 text-[10px] shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setWakeWordEnabled(!wakeWordEnabled)}
                className={`h-6 px-2 rounded-md font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                  wakeWordEnabled && isAppForegroundActive
                    ? 'bg-[#1c4c2b] text-[#f8f8f3] border-[#14381f]'
                    : 'bg-white text-slate-600 border-[#c5d3c0]'
                }`}
                title="Wake word is active ONLY while this app is open and visible on screen"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    wakeWordEnabled && isAppForegroundActive
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-slate-400'
                  }`}
                />
                <span>
                  "Hey Bud" Wake: {wakeWordEnabled ? (isAppForegroundActive ? 'ACTIVE' : 'PAUSED (BG)') : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCommandModeEnabled(!commandModeEnabled)}
                className={`h-6 px-2 rounded-md font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                  commandModeEnabled
                    ? 'bg-[#9e2220] text-white border-[#7f1d1d]'
                    : 'bg-white text-slate-600 border-[#c5d3c0]'
                }`}
                title="Command Mode lets you say 'Create new quote' or 'Add note to client' to trigger immediate navigation & state updates"
              >
                <Zap className="w-3 h-3" />
                <span>Command Mode: {commandModeEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {lastExecutedCommand ? (
              <span className="text-[10px] font-mono font-bold text-[#1c4c2b] truncate">
                ⚡ {lastExecutedCommand.summary} ({lastExecutedCommand.timestamp})
              </span>
            ) : lastWakeWordDetectedAt && Date.now() - lastWakeWordDetectedAt < 10000 ? (
              <span className="text-[10px] font-mono font-bold text-[#9e2220] truncate">
                🎙️ Heard "Hey Bud" — Duplex Active!
              </span>
            ) : (
              <span className="text-[10px] text-slate-600 truncate hidden sm:inline">
                Say <strong>"Hey Bud"</strong>, <strong>"Create new quote"</strong>, or <strong>"Add note to client"</strong>
              </span>
            )}
          </div>

          {/* 4-Tab Navigation Bar: 📋 Live Flow | 💬 Ask Bud | ⚡ Role Tools | ⚙️ Setup & Help */}
          <div className="grid grid-cols-4 bg-[#e8f0e5] border-b border-[#c4d4c0] text-[11px] font-bold shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange('live')}
              className={`py-2 px-1.5 text-center transition-colors cursor-pointer border-r border-[#c4d4c0] flex items-center justify-center gap-1 ${
                activeWindowTab === 'live'
                  ? 'bg-[#f4f8f2] text-[#1a472a] border-b-2 border-b-[#1a472a]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">Live Flow</span>
              {myPendingTasks.length > 0 && (
                <span className="text-[9px] px-1 rounded-full bg-[#b91c1c] text-white font-bold shrink-0">
                  {myPendingTasks.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('chat')}
              className={`py-2 px-1.5 text-center transition-colors cursor-pointer border-r border-[#c4d4c0] flex items-center justify-center gap-1 ${
                activeWindowTab === 'chat'
                  ? 'bg-[#f4f8f2] text-[#1a472a] border-b-2 border-b-[#1a472a]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Ask Bud</span>
              {liveVoice.isLive && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('tools')}
              className={`py-2 px-1.5 text-center transition-colors cursor-pointer border-r border-[#c4d4c0] flex items-center justify-center gap-1 ${
                activeWindowTab === 'tools'
                  ? 'bg-[#f4f8f2] text-[#1a472a] border-b-2 border-b-[#1a472a]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">Role Tools</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('help')}
              className={`py-2 px-1.5 text-center transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                activeWindowTab === 'help'
                  ? 'bg-[#f4f8f2] text-[#1a472a] border-b-2 border-b-[#1a472a]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">Setup</span>
              <span className="text-[9px] font-mono px-1 rounded bg-emerald-100 text-emerald-900 shrink-0">
                {configuredCount}/{roleSetupChecks.length}
              </span>
            </button>
          </div>

          {/* TAB 1: 📋 LIVE FLOW (Role-Customized Pending Tasks, Workflow Next-Steps & Setup Status) */}
          {activeWindowTab === 'live' && (
            <div className="flex-1 p-3.5 overflow-y-auto space-y-3.5 bg-[#f4f8f2] text-xs">
              {/* Top Role Identity & Spoken Live Briefing Card */}
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#1a472a] to-[#143921] text-white space-y-2.5 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <span>● Live Role Sync Active</span>
                      <span>·</span>
                      <span>{activeOperatorProfile?.device || 'Primary Device'}</span>
                    </div>
                    <h4 className="font-brand-serif font-bold text-sm text-white mt-0.5">
                      {operatorShortName}'s Live Pending & Workflow Queue
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => speak(buildLiveRoleBriefing(), { rate: speechRate })}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                      title="Have Bud read your live pending tasks, quotes, and setup status aloud"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Read Briefing</span>
                    </button>
                    {onOpenOperatorIdentity && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowBubble(false);
                          onOpenOperatorIdentity();
                        }}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 text-[10px] font-semibold cursor-pointer"
                        title="Switch logged-in user role"
                      >
                        Switch Role
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Role KPI Pills */}
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-lg bg-black/25 border border-white/10">
                    <div className="font-mono font-bold text-base text-amber-300">
                      {myPendingTasks.length}
                    </div>
                    <div className="text-[10px] text-emerald-100 truncate">
                      {operatorShortName}'s Tasks
                    </div>
                  </div>

                  {isOfficeBilling ? (
                    <div className="p-2 rounded-lg bg-black/25 border border-white/10">
                      <div className="font-mono font-bold text-base text-rose-300">
                        ${totalOwedAmount}
                      </div>
                      <div className="text-[10px] text-emerald-100 truncate">
                        {clientsOwing.length} Unpaid Inv.
                      </div>
                    </div>
                  ) : isITSupport ? (
                    <div className="p-2 rounded-lg bg-black/25 border border-white/10">
                      <div className="font-mono font-bold text-base text-emerald-300">
                        {offlinePendingCount}
                      </div>
                      <div className="text-[10px] text-emerald-100 truncate">
                        Outbox Queue
                      </div>
                    </div>
                  ) : (
                    <div className="p-2 rounded-lg bg-black/25 border border-white/10">
                      <div className="font-mono font-bold text-base text-emerald-300">
                        {scheduledQuotes.length}
                      </div>
                      <div className="text-[10px] text-emerald-100 truncate">
                        Route Stops
                      </div>
                    </div>
                  )}

                  <div className="p-2 rounded-lg bg-black/25 border border-white/10">
                    <div className="font-mono font-bold text-base text-white">
                      {pendingQuotes.length}
                    </div>
                    <div className="text-[10px] text-emerald-100 truncate">
                      Pending Quotes
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 1: Customized Recommended Workflow Suggestions (Live) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#1a472a]" />
                    <span>Recommended Next Steps for {operatorShortName}</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-800 font-semibold">
                    Updates Live
                  </span>
                </div>

                {roleWorkflowSuggestions.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.badgeTone === 'urgent'
                            ? 'bg-rose-100 text-rose-900 border border-rose-300'
                            : item.badgeTone === 'amber'
                            ? 'bg-amber-100 text-amber-950 border border-amber-300'
                            : item.badgeTone === 'indigo'
                            ? 'bg-indigo-100 text-indigo-950 border border-indigo-300'
                            : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        }`}
                      >
                        {item.badgeText}
                      </span>
                    </div>

                    <div>
                      <div className="font-bold text-slate-900 text-xs">{item.title}</div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{item.detail}</p>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={item.onPrimary}
                        className="px-3 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                      >
                        <span>{item.primaryLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      {item.secondaryLabel && item.onSecondary && (
                        <button
                          type="button"
                          onClick={item.onSecondary}
                          className="px-2.5 py-1.5 rounded-lg bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] font-semibold text-[11px] border border-[#c4d4c0] cursor-pointer"
                        >
                          {item.secondaryLabel}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Section 2: Interactive Live Pending Tasks Checklist for Active Role */}
              <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900 text-xs">
                      {operatorShortName}'s Pending Tasks ({myPendingTasks.length} open · {myCompletedTasksCount} done)
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Tap any task below to mark it complete right now
                    </div>
                  </div>
                  {onOpenTasks && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowBubble(false);
                        onOpenTasks();
                      }}
                      className="text-[11px] font-bold text-[#1a472a] hover:underline cursor-pointer"
                    >
                      Open Tasks &rarr;
                    </button>
                  )}
                </div>

                {myPendingTasks.length === 0 ? (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>All caught up! {operatorShortName} has zero pending tasks right now.</span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {myPendingTasks.slice(0, 4).map((task) => (
                      <div
                        key={task.id}
                        className="p-2.5 rounded-lg bg-[#f4f8f2] border border-[#c4d4c0] flex items-start justify-between gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleTaskComplete?.(task.id)}
                          className="mt-0.5 text-slate-400 hover:text-emerald-700 cursor-pointer shrink-0"
                          title="Tap to mark task complete"
                        >
                          <Circle className="w-4 h-4" />
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 text-xs">{task.title}</span>
                            {task.priority === 'high' && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-300">
                                High
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-600 truncate mt-0.5">
                            {task.description}
                          </div>
                          {(task.dueDate || task.reminderTime) && (
                            <div className="text-[10px] font-mono text-emerald-800 mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>
                                Due {task.dueDate}
                                {task.reminderTime ? ` at ${task.reminderTime}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {teammatePendingTasks.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                    <span>
                      Teammates' separated tasks: <strong>{teammatePendingTasks.length} pending</strong>
                    </span>
                    {onOpenTasks && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowBubble(false);
                          onOpenTasks();
                        }}
                        className="font-semibold text-[#1a472a] hover:underline cursor-pointer"
                      >
                        Peek Teammates
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Section 3: Live Configuration & Setup Summary */}
              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-300/90 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-950 text-xs">
                    Live Setup & Config ({configuredCount}/{roleSetupChecks.length} Configured)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTabChange('help')}
                    className="text-[11px] font-bold text-[#1a472a] hover:underline cursor-pointer"
                  >
                    Manage All &rarr;
                  </button>
                </div>

                <div className="space-y-1.5">
                  {roleSetupChecks.map((check) => (
                    <div
                      key={check.id}
                      className="flex items-center justify-between gap-2 bg-white/90 px-2.5 py-1.5 rounded-lg border border-amber-200/80"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 text-[11px] flex items-center gap-1">
                          {check.isConfigured ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          )}
                          <span className="truncate">{check.title}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 truncate pl-4.5">
                          {check.liveStatusText}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={check.onAction}
                        className="px-2 py-1 rounded bg-[#1a472a] hover:bg-[#143921] text-white text-[10px] font-bold shrink-0 cursor-pointer"
                      >
                        {check.actionLabel}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 💬 ASK BUD (Real-Time Gemini Live Voice, Multi-Turn Chat & Interactive Walkthroughs) */}
          {activeWindowTab === 'chat' && (
            <div className="flex-1 flex flex-col min-h-0 bg-[#f4f8f2]">
              {/* Real-Time Gemini 3.8 Live Voice Bar */}
              <BudLiveVoicePanel
                status={liveVoice.status}
                voiceName={liveVoice.voiceName}
                onChangeVoice={liveVoice.setVoiceName}
                isMicMuted={liveVoice.isMicMuted}
                onToggleMicMute={liveVoice.toggleMicMute}
                isModelSpeaking={liveVoice.isModelSpeaking}
                inputLevel={liveVoice.inputLevel}
                outputLevel={liveVoice.outputLevel}
                liveUserTranscript={liveVoice.liveUserTranscript}
                liveModelTranscript={liveVoice.liveModelTranscript}
                errorMessage={liveVoice.errorMessage}
                onClearError={liveVoice.clearError}
                onStartLive={liveVoice.connect}
                onStopLive={liveVoice.disconnect}
              />

              {/* Interactive Guided Walkthrough Bar */}
              <div className="px-3 py-2 bg-[#1a472a]/10 border-b border-[#c4d4c0] shrink-0 space-y-1.5">
                {activeWalkthroughFlow ? (
                  <div className="p-2 rounded-xl bg-[#1a472a] text-white space-y-1.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-amber-300 truncate">
                        🧭 Guided Walkthrough: {activeWalkthroughFlow.title} (Step {activeWalkthroughFlow.stepIndex + 1}/{activeWalkthroughFlow.steps.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveWalkthroughFlow(null)}
                        className="text-[10px] text-emerald-200 hover:text-white underline shrink-0 cursor-pointer"
                      >
                        Exit
                      </button>
                    </div>
                    <p className="text-[11px] text-emerald-50 leading-snug">
                      {activeWalkthroughFlow.steps[activeWalkthroughFlow.stepIndex].detail}
                    </p>
                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      <button
                        type="button"
                        disabled={activeWalkthroughFlow.stepIndex === 0}
                        onClick={() => stepWalkthrough(-1)}
                        className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer"
                      >
                        &larr; Back
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          speak(activeWalkthroughFlow.steps[activeWalkthroughFlow.stepIndex].spoken, {
                            rate: speechRate,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-200 text-[10px] font-bold cursor-pointer"
                      >
                        🔊 Repeat Step
                      </button>
                      <button
                        type="button"
                        onClick={() => stepWalkthrough(1)}
                        className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 text-[10px] font-bold cursor-pointer"
                      >
                        {activeWalkthroughFlow.stepIndex + 1 < activeWalkthroughFlow.steps.length
                          ? 'Next Step \u2192'
                          : 'Finish \u2713'}
                      </button>
                    </div>
                  </div>
                ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap text-[10px]">
                        <span className="font-bold text-[#1a472a]">🧭 Walk Me Through:</span>
                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                          <button
                            type="button"
                            onClick={() => startInteractiveWalkthrough('quote')}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-50 text-[#1a472a] border border-[#c4d4c0] font-bold whitespace-nowrap cursor-pointer"
                          >
                            1. Quote Builder
                          </button>
                          <button
                            type="button"
                            onClick={() => startInteractiveWalkthrough('map')}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-50 text-[#1a472a] border border-[#c4d4c0] font-bold whitespace-nowrap cursor-pointer"
                          >
                            2. Route Map
                          </button>
                          <button
                            type="button"
                            onClick={() => startInteractiveWalkthrough('offline')}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-50 text-[#1a472a] border border-[#c4d4c0] font-bold whitespace-nowrap cursor-pointer"
                          >
                            3. Offline Sync
                          </button>
                          <button
                            type="button"
                            onClick={() => startInteractiveWalkthrough('auth')}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-50 text-[#1a472a] border border-[#c4d4c0] font-bold whitespace-nowrap cursor-pointer"
                          >
                            4. Account Login
                          </button>
                          <button
                            type="button"
                            onClick={() => startInteractiveWalkthrough('calendar')}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-50 text-[#1a472a] border border-[#c4d4c0] font-bold whitespace-nowrap cursor-pointer"
                          >
                            5. Calendar
                          </button>
                          <button
                            type="button"
                            onClick={() => startInteractiveWalkthrough('docs')}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-50 text-[#1a472a] border border-[#c4d4c0] font-bold whitespace-nowrap cursor-pointer"
                          >
                            6. Docs
                          </button>
                          <button
                            type="button"
                            onClick={() => startInteractiveWalkthrough('gmail')}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-50 text-[#1a472a] border border-[#c4d4c0] font-bold whitespace-nowrap cursor-pointer"
                          >
                            7. Gmail Invoice
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#c4d4c0]/60 text-[10px] text-slate-600">
                        <span className="truncate">
                          🧠 Memory Window: <strong>{conversationSummary.contextWindowSize}</strong> turns
                          {conversationSummary.lastCheckedEntity
                            ? ` · Focused on: ${conversationSummary.lastCheckedEntity}`
                            : ' · Anti-Repetition Active'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            clearConversationHistory(
                              operatorShortName,
                              isOfficeBilling ? 'Office & Billing' : isITSupport ? 'IT Support' : 'Field Crew'
                            );
                            setDynamicFollowUps([]);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1c4c2b] hover:text-[#9e2220] shrink-0 cursor-pointer"
                          title="Reset Bud's conversation context buffer"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Reset Memory</span>
                        </button>
                      </div>

                      {/* Direct Voice Command Mode Quick Triggers */}
                      <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#c4d4c0]/60 text-[10px]">
                        <span className="font-bold text-[#9e2220] whitespace-nowrap shrink-0">
                          ⚡ Voice Commands:
                        </span>
                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                          <button
                            type="button"
                            onClick={() => triggerVoiceCommand('Create new quote')}
                            className="h-6 px-2 rounded-md bg-[#1c4c2b] hover:bg-[#14381f] text-[#f8f8f3] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            title="Run voice command: 'Create new quote'"
                          >
                            "Create new quote"
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              triggerVoiceCommand(
                                `Add note to client ${
                                  conversationSummary.lastCheckedEntity || clients[0]?.name || 'Marcus Vance'
                                }: Gate latch checked and lawn edged clean`
                              )
                            }
                            className="h-6 px-2 rounded-md bg-[#9e2220] hover:bg-[#841b19] text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            title="Run voice command: 'Add note to client'"
                          >
                            "Add note to client"
                          </button>
                          <button
                            type="button"
                            onClick={() => setDuplexActive(true)}
                            className="h-6 px-2 rounded-md bg-[#f8f8f3] hover:bg-[#eef2e8] text-[#1c4c2b] border border-[#c5d3c0] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            title="Simulate saying 'Hey Bud' to wake into Duplex Conversation Mode"
                          >
                            Wake: "Hey Bud"
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              stopListening({
                                silent: true,
                                reason: 'Stop Listening button (Bud Panel)',
                              })
                            }
                            className="h-6 px-2 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1"
                            title="Immediately stop all microphone listening (or say 'Stop listening')"
                          >
                            <MicOff className="w-2.5 h-2.5" />
                            <span>"Stop listening"</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

              {/* Strict Verification & Draft Approval Gate Card (Shown whenever Bud drafts a quote, invoice, message, note, or task) */}
              {pendingDraft && (
                <BudDraftApprovalCard
                  draft={pendingDraft}
                  isUpdating={isDraftingAction}
                  onApplyPlainEnglishOverride={(overrideInstruction) => {
                    requestBudDraft(overrideInstruction, pendingDraft, lastGlassesContext, false);
                  }}
                  onApproveQuote={(approvedDraft, mode) => {
                    onApproveQuoteDraft?.(approvedDraft, mode);
                    setPendingDraft(null);
                    const q = approvedDraft.quoteDraft;
                    const confirmText =
                      mode === 'save_now'
                        ? `Approved and saved ${q?.customerName || 'customer'}'s quote (${q?.measuredAcres || 0} ac · $${q?.recurringPerVisit || 0}/visit) to Dispatch Hub!`
                        : `Approved draft and loaded ${q?.customerName || 'customer'}'s ${q?.measuredAcres || 0} acre quote into Quote Builder for final review!`;
                    appendConversationTurn({
                      sender: 'bud',
                      text: `✅ **Quote Approved by ${operatorShortName}**: ${confirmText}`,
                      spokenText: confirmText,
                      topicTag: 'draft_approved',
                    });
                    speak(confirmText, { rate: speechRate, allowRepeat: true });
                    setShowBubble(false);
                  }}
                  onApproveInvoice={(approvedDraft, mode) => {
                    onApproveInvoiceDraft?.(approvedDraft, mode);
                    setPendingDraft(null);
                    const inv = approvedDraft.invoiceDraft;
                    const confirmText =
                      mode === 'record_and_open_email'
                        ? `Approved! Recorded $${inv?.amount || 0} invoice for ${inv?.clientName || 'client'} and opened your email draft.`
                        : `Approved! Recorded $${inv?.amount || 0} invoice on ${inv?.clientName || 'client'}'s billing ledger.`;
                    appendConversationTurn({
                      sender: 'bud',
                      text: `✅ **Invoice Approved by ${operatorShortName}**: ${confirmText}`,
                      spokenText: confirmText,
                      topicTag: 'draft_approved',
                    });
                    speak(confirmText, { rate: speechRate, allowRepeat: true });
                  }}
                  onApproveMessage={(approvedDraft) => {
                    const m = approvedDraft.messageDraft;
                    setPendingDraft(null);
                    if (m) {
                      if (m.channel === 'email') {
                        const mailto = `mailto:${encodeURIComponent(m.email || '')}?subject=${encodeURIComponent(
                          m.subject || 'RedBud Lawn Maintenance Update'
                        )}&body=${encodeURIComponent(m.body)}`;
                        window.location.href = mailto;
                      } else {
                        const cleanPhone = (m.phone || '').replace(/[^\d+]/g, '');
                        const sms = `sms:${cleanPhone}?body=${encodeURIComponent(m.body)}`;
                        window.location.href = sms;
                      }
                    }
                    const confirmText = `Approved! Opened your ${m?.channel === 'email' ? 'email' : 'text message'} draft for ${m?.recipientName || 'customer'}.`;
                    appendConversationTurn({
                      sender: 'bud',
                      text: `✅ **Message Approved by ${operatorShortName}**: ${confirmText}`,
                      spokenText: confirmText,
                      topicTag: 'draft_approved',
                    });
                    speak(confirmText, { rate: speechRate, allowRepeat: true });
                  }}
                  onApproveClientNote={(approvedDraft) => {
                    if (approvedDraft.clientNoteDraft) {
                      onApproveClientNoteDraft?.(
                        approvedDraft.clientNoteDraft.clientName,
                        approvedDraft.clientNoteDraft.noteText
                      );
                    }
                    setPendingDraft(null);
                    const confirmText = `Approved! Saved your note to ${approvedDraft.clientNoteDraft?.clientName || 'the client'}'s record.`;
                    appendConversationTurn({
                      sender: 'bud',
                      text: `✅ **Client Note Approved by ${operatorShortName}**: ${confirmText}`,
                      spokenText: confirmText,
                      topicTag: 'draft_approved',
                    });
                    speak(confirmText, { rate: speechRate, allowRepeat: true });
                  }}
                  onApproveTask={(approvedDraft) => {
                    onApproveTaskDraft?.(approvedDraft);
                    setPendingDraft(null);
                    const confirmText = `Approved! Added "${approvedDraft.taskDraft?.title || 'your task'}" to the Team Tasks board.`;
                    appendConversationTurn({
                      sender: 'bud',
                      text: `✅ **Task Approved by ${operatorShortName}**: ${confirmText}`,
                      spokenText: confirmText,
                      topicTag: 'draft_approved',
                    });
                    speak(confirmText, { rate: speechRate, allowRepeat: true });
                  }}
                  onDiscardDraft={() => {
                    setPendingDraft(null);
                    const msg = 'Draft canceled—nothing was saved or sent.';
                    appendConversationTurn({
                      sender: 'bud',
                      text: `🗑️ **Draft Discarded** — Nothing was saved or sent.`,
                      spokenText: msg,
                      topicTag: 'draft_discarded',
                    });
                    speak(msg, { rate: speechRate, allowRepeat: true });
                  }}
                />
              )}

              <div
                ref={chatScrollRef}
                className="flex-1 p-3 space-y-2.5 overflow-y-auto min-h-0 text-xs"
              >
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] p-2.5 rounded-2xl leading-relaxed shadow-2xs ${
                        msg.sender === 'user'
                          ? 'bg-[#1a472a] text-white rounded-br-none'
                          : 'bg-white text-slate-800 border border-[#c4d4c0] rounded-bl-none'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px] opacity-75">
                        <span className="font-bold">
                          {msg.sender === 'user'
                            ? msg.senderLabel || `${operatorShortName} (Voice/Chat)`
                            : `🌱 Bud (${operatorShortName}'s Co-Pilot)`}
                        </span>
                        <span>{msg.timestamp}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>
                  </div>
                ))}

                {/* Live Speech Preview from Active Operator */}
                {(userSpeechTranscript || isSingleTurnListening) && (
                  <div className="flex flex-col items-end animate-in fade-in">
                    <div className="max-w-[88%] p-2.5 rounded-2xl bg-cyan-900 text-cyan-100 rounded-br-none shadow-xs border border-cyan-500">
                      <div className="flex items-center gap-1 text-[10px] text-cyan-200 font-bold mb-0.5">
                        <span className="animate-pulse">●</span>
                        <span>{operatorShortName} Speaking...</span>
                      </div>
                      <p className="italic">
                        {userSpeechTranscript || 'Listening to your voice question...'}
                      </p>
                    </div>
                  </div>
                )}

                {isProcessingQuery && (
                  <div className="flex items-center gap-2 text-xs text-slate-600 bg-emerald-50 p-2 rounded-xl border border-emerald-200">
                    <span className="animate-spin text-sm">⏳</span>
                    <span>Bud is checking live {operatorShortName} records...</span>
                  </div>
                )}
              </div>

              {/* Dynamic Conversational Follow-Ups + Role-Customized Quick Prompts */}
              <div className="px-3 py-1.5 bg-[#eaf1e7] border-t border-[#c4d4c0] shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-[11px]">
                  {(dynamicFollowUps.length > 0 ? dynamicFollowUps : roleQuickPrompts).map(
                    (prompt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleUserSubmit(prompt)}
                        className="px-2.5 py-1 rounded-full bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 border border-[#c4d4c0] whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium"
                      >
                        {prompt}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Hands-Free Voice Activity Indicator + 1-Tap Stop Listening Button */}
              {(isListening || duplexActive || wakeWordEnabled || isSingleTurnListening) && (
                <div className="px-3 py-1.5 bg-emerald-100/90 border-t border-emerald-200 text-[11px] text-emerald-950 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 font-medium min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#9e2220] animate-pulse shrink-0" />
                    <span className="truncate">
                      {duplexActive
                        ? 'Duplex Listening ON — Say "Stop listening" anytime'
                        : isSingleTurnListening
                        ? 'Listening to your question...'
                        : '"Hey Bud" Wake Mic Active'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      stopListening({
                        silent: true,
                        reason: 'Stop Listening button clicked',
                      })
                    }
                    className="h-6 px-2.5 rounded-md bg-[#9e2220] hover:bg-[#841b19] text-white text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                    title="Immediately turn off microphone listening"
                  >
                    <MicOff className="w-3 h-3" />
                    <span>Stop Listening</span>
                  </button>
                </div>
              )}

              {/* Input & Voice Conversation Bar */}
              <div className="p-2.5 bg-[#f4f8f2] border-t border-[#c4d4c0] flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleSingleTurnVoiceListen}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                    isSingleTurnListening
                      ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                      : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border-emerald-300'
                  }`}
                  title="Tap once and speak a sentence to Bud"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>{isSingleTurnListening ? 'Listening...' : 'Speak'}</span>
                </button>

                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleUserSubmit();
                  }}
                  placeholder={`Talk to Bud or ask him to check a customer...`}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#c4d4c0] text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#1a472a]"
                />

                <button
                  type="button"
                  onClick={() => setDuplexActive(!duplexActive)}
                  className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                    duplexActive
                      ? 'bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-400/50'
                      : 'bg-white text-slate-500 border-[#c4d4c0] hover:bg-slate-100'
                  }`}
                  title={
                    duplexActive
                      ? 'Continuous Hands-Free Conversation ON (Tap to turn off around loud mowers)'
                      : 'Turn Continuous Hands-Free Conversation ON'
                  }
                >
                  {duplexActive ? <Mic className="w-4 h-4 text-emerald-100" /> : <MicOff className="w-4 h-4 text-slate-400" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleUserSubmit()}
                  disabled={!inputText.trim()}
                  className="px-3 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] disabled:opacity-40 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: ⚡ ROLE TOOLS (Prioritized & Customized per Logged-In Role with Live Counters) */}
          {activeWindowTab === 'tools' && (
            <div className="flex-1 p-3 overflow-y-auto space-y-2.5 bg-[#f4f8f2]">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] text-slate-700 font-bold">
                  Prioritized Tools for {operatorShortName} ({activeOperatorProfile?.roleTitle || 'Field Lead'}):
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {/* Role-Primary Tool #1: For Jen -> Paper Invoice Scanner & Who Owes; For Jesse -> Jesse's Easy Mode & Read Gate Code */}
                {isOfficeBilling && onOpenInvoiceScanner && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenInvoiceScanner();
                    }}
                    className="p-2.5 rounded-xl bg-emerald-100/90 hover:bg-emerald-200 text-emerald-950 border border-emerald-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs col-span-1 sm:col-span-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#1a472a] text-white flex items-center justify-center shrink-0">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-emerald-950 text-xs">📸 Scan Paper Invoice (Jen's Office Tool)</div>
                      <div className="text-[10px] text-emerald-800 truncate">
                        Auto-import customer profiles & unpaid balances ({clients.length} active clients)
                      </div>
                    </div>
                  </button>
                )}

                {isFieldLead && onOpenEasyMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenEasyMode();
                    }}
                    className="p-2.5 rounded-xl bg-amber-100/90 hover:bg-amber-200 text-amber-950 border border-amber-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs col-span-1 sm:col-span-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#b91c1c] text-white flex items-center justify-center shrink-0">
                      <Flame className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-amber-950 text-xs">🚜 Jesse's Easy Workday Mode</div>
                      <div className="text-[10px] text-amber-800 truncate">
                        Oversized gloved buttons · {scheduledQuotes.length} route stops & {pendingQuotes.length} pending quotes
                      </div>
                    </div>
                  </button>
                )}

                {isITSupport && onOpenOfflineQueue && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenOfflineQueue();
                    }}
                    className="p-2.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 border border-purple-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs col-span-1 sm:col-span-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-purple-900 text-white flex items-center justify-center shrink-0">
                      <WifiOff className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-purple-950 text-xs">💻 Inspect Offline Outbox Queue (Drew IT)</div>
                      <div className="text-[10px] text-purple-800 truncate">
                        {offlinePendingCount} unsynced field action(s) · Zero-data-loss storage
                      </div>
                    </div>
                  </button>
                )}

                {onOpenClientsOwing && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenClientsOwing();
                    }}
                    className="p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-amber-950 text-xs">Who Owes?</div>
                      <div className="text-[10px] text-amber-800 truncate">
                        {clientsOwing.length} unpaid (${totalOwedAmount})
                      </div>
                    </div>
                  </button>
                )}

                {onOpenOcr && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenOcr();
                    }}
                    className="p-2.5 rounded-xl bg-white hover:bg-[#ebf2e8] text-slate-900 border border-[#c4d4c0] transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-rose-100 text-[#b91c1c] flex items-center justify-center shrink-0">
                      <Key className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a472a] text-xs">Read Gate Code</div>
                      <div className="text-[10px] text-slate-500 truncate">Camera gate code & sign reader</div>
                    </div>
                  </button>
                )}

                {onOpenJobCosting && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenJobCosting();
                    }}
                    className="p-2.5 rounded-xl bg-white hover:bg-[#ebf2e8] text-slate-900 border border-[#c4d4c0] transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#1a472a] flex items-center justify-center shrink-0">
                      <DollarSign className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a472a] text-xs">Quote Builder</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {pendingQuotes.length} pending quote(s)
                      </div>
                    </div>
                  </button>
                )}

                {onOpenAgreement && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenAgreement();
                    }}
                    className="p-2.5 rounded-xl bg-white hover:bg-[#ebf2e8] text-slate-900 border border-[#c4d4c0] transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
                      <FileCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a472a] text-xs">Door Hanger Print</div>
                      <div className="text-[10px] text-slate-500 truncate">Customer sign-off & estimate</div>
                    </div>
                  </button>
                )}

                {onOpenGoogleCalendar && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenGoogleCalendar();
                    }}
                    className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#1a472a] text-amber-300 flex items-center justify-center shrink-0">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a472a] text-xs">📅 Google Calendar</div>
                      <div className="text-[10px] text-slate-600 truncate">Schedule route stops & gate codes</div>
                    </div>
                  </button>
                )}

                {onOpenGoogleDocs && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenGoogleDocs();
                    }}
                    className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#1a472a] text-amber-300 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a472a] text-xs">📄 Google Docs</div>
                      <div className="text-[10px] text-slate-600 truncate">Written customer agreements</div>
                    </div>
                  </button>
                )}

                {onOpenTasks && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenTasks();
                    }}
                    className="p-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-200 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs col-span-1 sm:col-span-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-indigo-900 text-white flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-indigo-950 text-xs">
                        👥 {operatorShortName}'s Tasks ({myPendingTasks.length} pending) & Quiet Team Chat
                      </div>
                      <div className="text-[10px] text-indigo-800 truncate">
                        {unreadMessages.length > 0
                          ? `${unreadMessages.length} unread chat message(s) waiting`
                          : `Separated tasks for Jesse, Jen & Drew (${teammatePendingTasks.length} teammate tasks)`}
                      </div>
                    </div>
                  </button>
                )}

                {onOpenSync && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenSync();
                    }}
                    className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs col-span-1 sm:col-span-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a472a] text-xs">
                        📊 Google Sheets Master Sync ({autoSyncEnabled ? 'Auto-Sync ON' : 'Manual'})
                      </div>
                      <div className="text-[10px] text-slate-600 truncate">
                        {clients.length} customers & {quotes.length} quotes{lastSyncedAt ? ` · Last synced ${lastSyncedAt}` : ''}
                      </div>
                    </div>
                  </button>
                )}

                {onOpenOperatorIdentity && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      onOpenOperatorIdentity();
                    }}
                    className="p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-2xs col-span-1 sm:col-span-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-amber-950 text-xs">
                        🪪 Switch Logged-In Role (Currently: {operatorShortName})
                      </div>
                      <div className="text-[10px] text-amber-800 truncate">
                        Switch between Jesse (S26 / Pixel), Jen (Billing), or Drew (IT)
                      </div>
                    </div>
                  </button>
                )}

                {onOpenInstallApp && !appInstallDismissed && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBubble(false);
                      setAppInstallDismissed(true);
                      onOpenInstallApp();
                    }}
                    className="p-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white border border-emerald-600 transition-colors cursor-pointer text-left flex items-start gap-2.5 shadow-xs col-span-1 sm:col-span-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-950 text-emerald-200 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-white text-xs">📲 Install on Phone Home Screen</div>
                      <div className="text-[10px] text-emerald-200 truncate">
                        One-time home screen install & QR code (auto-hides after use)
                      </div>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: ⚙️ SETUP & HELP (Live Configuration Checklist, Toggles & Role Troubleshooting) */}
          {activeWindowTab === 'help' && (
            <div className="flex-1 p-3.5 overflow-y-auto space-y-3.5 bg-[#f4f8f2] text-xs">
              {/* Live Interactive Setup & Configuration Checklist */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Settings className="w-3.5 h-3.5 text-[#1a472a]" />
                      <span>{operatorShortName}'s Live Configuration Checklist</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {configuredCount} of {roleSetupChecks.length} items configured · Matches live app settings
                    </div>
                  </div>

                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowBubble(false);
                        onOpenSettings();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-[11px] cursor-pointer"
                    >
                      Full Settings
                    </button>
                  )}
                </div>

                <div className="space-y-2 pt-1">
                  {roleSetupChecks.map((item) => (
                    <div
                      key={item.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                        item.isConfigured
                          ? 'bg-[#f4f8f2] border-[#c4d4c0]'
                          : 'bg-amber-50 border-amber-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                          {item.isConfigured ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          )}
                          <span className="truncate">{item.title}</span>
                        </div>
                        <div className="text-[10px] text-slate-600 mt-0.5 pl-5">
                          {item.liveStatusText}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={item.onAction}
                        className="px-2.5 py-1 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-[10px] shrink-0 cursor-pointer"
                      >
                        {item.actionLabel}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bud Voice Engine & System TTS Switcher */}
              <div className="p-3.5 rounded-2xl bg-white border-2 border-[#1a472a] shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div>
                    <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-[#1a472a]" />
                      <span>Bud Voice Engine &amp; System TTS</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Active: <strong className="text-emerald-800">{lastTtsActiveSource}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {isSpeaking && (
                      <button
                        type="button"
                        onClick={stop}
                        className="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-[10px] cursor-pointer"
                      >
                        Stop
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!voiceEnabled) setVoiceEnabled(true);
                        speak(
                          `Hey ${operatorShortName}! Voice engine test active on ${
                            ttsEngine === 'system-tts'
                              ? 'your device system text to speech engine'
                              : ttsEngine === 'gemini-neural-hd'
                              ? `Gemini Studio H D with ${neuralVoiceName}`
                              : `Gemini Neural voice ${neuralVoiceName}`
                          }.`,
                          { rate: speechRate, allowRepeat: true }
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-[10px] cursor-pointer"
                    >
                      Test Voice
                    </button>
                  </div>
                </div>

                {/* Engine Picker Pills */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTtsEngine('gemini-neural-lite')}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold text-center cursor-pointer transition-colors ${
                      ttsEngine === 'gemini-neural-lite'
                        ? 'bg-[#1a472a] text-white border-[#1a472a]'
                        : 'bg-[#f4f8f2] text-slate-800 border-[#c4d4c0] hover:bg-emerald-50'
                    }`}
                  >
                    Gemini Neural
                  </button>
                  <button
                    type="button"
                    onClick={() => setTtsEngine('gemini-neural-hd')}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold text-center cursor-pointer transition-colors ${
                      ttsEngine === 'gemini-neural-hd'
                        ? 'bg-[#1a472a] text-white border-[#1a472a]'
                        : 'bg-[#f4f8f2] text-slate-800 border-[#c4d4c0] hover:bg-emerald-50'
                    }`}
                  >
                    Studio HD
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTtsEngine('system-tts');
                      refreshSystemVoices();
                    }}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold text-center cursor-pointer transition-colors ${
                      ttsEngine === 'system-tts'
                        ? 'bg-[#1a472a] text-white border-[#1a472a]'
                        : 'bg-[#f4f8f2] text-slate-800 border-[#c4d4c0] hover:bg-emerald-50'
                    }`}
                  >
                    System TTS ({availableSystemVoices.length})
                  </button>
                </div>

                {ttsEngine !== 'system-tts' ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                        Neural Voice
                      </label>
                      <select
                        value={neuralVoiceName}
                        onChange={(e) => {
                          const v = e.target.value as any;
                          setNeuralVoiceName(v);
                          if (v !== 'Aoede') {
                            liveVoice.setVoiceName(v);
                          }
                        }}
                        className="w-full h-7 px-2 rounded-lg border border-[#c4d4c0] bg-white text-[11px] font-semibold text-slate-900"
                      >
                        <option value="Puck">Puck (Friendly Co-Pilot)</option>
                        <option value="Zephyr">Zephyr (Crisp Natural)</option>
                        <option value="Kore">Kore (Warm Dispatch)</option>
                        <option value="Charon">Charon (Deep Steady)</option>
                        <option value="Fenrir">Fenrir (Energetic Lead)</option>
                        <option value="Aoede">Aoede (Expressive Guide)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                        Speaking Style
                      </label>
                      <select
                        value={ttsStylePreset}
                        onChange={(e) => setTtsStylePreset(e.target.value as any)}
                        className="w-full h-7 px-2 rounded-lg border border-[#c4d4c0] bg-white text-[11px] font-semibold text-slate-900"
                      >
                        <option value="friendly_copilot">Friendly Co-Pilot</option>
                        <option value="crisp_dispatch">Crisp Dispatch</option>
                        <option value="calm_guide">Calm Step-by-Step</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold text-slate-700">
                        Device System / OS TTS Voice ({availableSystemVoices.length} installed)
                      </label>
                      <button
                        type="button"
                        onClick={refreshSystemVoices}
                        className="text-[10px] font-bold text-[#1a472a] underline cursor-pointer"
                      >
                        Refresh OS Voices
                      </button>
                    </div>
                    <select
                      value={systemVoiceURI}
                      onChange={(e) => setSystemVoiceURI(e.target.value)}
                      className="w-full h-7 px-2 rounded-lg border border-[#c4d4c0] bg-white text-[11px] font-semibold text-slate-900"
                    >
                      <option value="">Auto-Best Natural System Voice</option>
                      {availableSystemVoices.map((sv) => (
                        <option key={sv.voiceURI} value={sv.voiceURI}>
                          {sv.name} ({sv.lang}) {sv.localService ? '· On-Device' : '· Network'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                  <div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-slate-700">Speed</span>
                      <span className="font-mono font-bold text-emerald-800">{speechRate}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.75"
                      max="1.5"
                      step="0.05"
                      value={speechRate}
                      onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                      className="w-full accent-[#1a472a] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-slate-700">System Pitch</span>
                      <span className="font-mono font-bold text-emerald-800">{speechPitch.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.8"
                      max="1.25"
                      step="0.02"
                      value={speechPitch}
                      onChange={(e) => setSpeechPitch(parseFloat(e.target.value))}
                      className="w-full accent-[#1a472a] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Screen Clutter & Visibility Controls */}
              <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-2.5">
                <div className="font-bold text-slate-900 text-xs">Screen Clutter & Assistant Toggles</div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-800 text-xs">Floating "Bud" Leaf Avatar</div>
                    <div className="text-[10px] text-slate-500">
                      Turn Bud's floating leaf icon on or off (you can still open Bud anytime from "Ask Bud" in the top bar)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBudVisible(!budVisible)}
                    className={`px-3 py-1 rounded-full font-bold text-[11px] transition-colors cursor-pointer shrink-0 ${
                      budVisible
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    }`}
                  >
                    {budVisible ? 'AVATAR ON' : 'AVATAR OFF'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                  <div>
                    <div className="font-semibold text-slate-800 text-xs">Floating Status & Task Badge</div>
                    <div className="text-[10px] text-slate-500">Show or hide mini toolbar & live task badge</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIndicatorVisible(!indicatorVisible)}
                    className={`px-3 py-1 rounded-full font-bold text-[11px] transition-colors cursor-pointer ${
                      indicatorVisible ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {indicatorVisible ? 'SHOWN' : 'HIDDEN'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                  <div>
                    <div className="font-semibold text-slate-800 text-xs">One-Time Setup Buttons</div>
                    <div className="text-[10px] text-slate-500">
                      {Object.keys(completedWalkthroughs).length +
                        (appInstallDismissed ? 1 : 0) +
                        (invoiceOnboardingDismissed ? 1 : 0) +
                        (settingsWizardCompleted ? 1 : 0)}{' '}
                      completed/hidden after use
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => resetOneTimeActions()}
                    className="px-2.5 py-1 rounded-full font-bold text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </button>
                </div>
              </div>

              {/* Role-Specific Plain-English Troubleshooting */}
              <div className="space-y-2">
                <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-emerald-800" />
                  <span>Plain-English Help for {operatorShortName}:</span>
                </div>

                {isFieldLead && (
                  <>
                    <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-1">
                      <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Smart glasses or camera won't connect?</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Check that Bluetooth is ON in your phone settings, or simply tap <strong>"Start Live Camera"</strong> on the Yard Camera screen to snap yard photos and gate codes directly with your phone camera.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-1">
                      <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <Cloud className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Losing cell reception in rural pockets?</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Zero stress! Every photo, gate code, and quote saves directly on your phone and uploads to Jen's Google Sheet automatically once cell signal returns.
                      </p>
                    </div>
                  </>
                )}

                {isOfficeBilling && (
                  <>
                    <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-1">
                      <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                        <span>How do I sync customer balances with Google Sheets?</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        With <strong>Auto-Sync ON</strong>, every client edit or quote status change saves automatically. You can also open the <strong>Google Sheets</strong> tab and click <strong>"Sync to Google Sheet (1-Click)"</strong> anytime.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-1">
                      <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                        <span>How do I text a quote or invoice reminder?</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Tap <strong>"Text Quote"</strong> on any property in Schedule & Dispatch. It opens a ready-to-send message with their visit price, 10% Military/Senior discount if applied, and route day.
                      </p>
                    </div>
                  </>
                )}

                {isITSupport && (
                  <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-1">
                    <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-700" />
                      <span>Where are the Apps Script Webhook & APK Diagnostics?</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Because you are logged in as <strong>Drew (IT Support)</strong>, the full Apps Script code snippet, Webhook URL input, and hardware audit panels are unlocked at the bottom of the <strong>IT & Cloud Sync</strong> tab, and the <strong>Outbox Queue (IT)</strong> button is unlocked in the top bar.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Window Resize Drag Handle (Bottom Right Corner) */}
          {!isMaximized && (
            <div
              onPointerDown={handleResizePointerDown}
              onPointerMove={handleResizePointerMove}
              onPointerUp={handleResizePointerUp}
              className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-0.5 text-slate-400 hover:text-slate-700"
              title="Drag corner to resize Bud window"
            >
              <svg viewBox="0 0 10 10" className="w-3 h-3 stroke-current">
                <line x1="8" y1="2" x2="2" y2="8" strokeWidth="1.5" />
                <line x1="8" y1="5" x2="5" y2="8" strokeWidth="1.5" />
                <line x1="8" y1="8" x2="8" y2="8" strokeWidth="1.5" />
              </svg>
            </div>
          )}
        </div>
      )}
    </>
  );
};
