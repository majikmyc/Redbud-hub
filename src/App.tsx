import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Glasses,
  Calculator,
  LayoutDashboard,
  MessageSquareText,
  Cloud,
  Sliders,
  Mic,
  MicOff,
  PenTool,
  Bot,
  Headphones,
  Users,
  Smartphone,
  Megaphone,
  Sparkles,
  WifiOff,
  Camera,
  Download,
  CheckSquare,
  UserCheck,
  ShieldCheck,
  Bell,
  Eye,
  EyeOff,
  Radio,
  X,
  Lock,
  LogOut,
  LogIn,
  AudioLines,
} from 'lucide-react';
import {
  AppCloudState,
  BudPendingDraft,
  ClientProfile,
  CustomerInvoicingPreference,
  CustomerSignature,
  NavigationTab,
  OperatorId,
  OperatorTask,
  PricingConfig,
  QuoteItem,
  QuoteStatus,
  TeamChatMessage,
  YardCapture,
} from './types';
import {
  INITIAL_CAPTURES,
  INITIAL_QUOTES,
  INITIAL_CLIENTS,
  DEFAULT_PRICING_CONFIG,
  REGISTERED_OPERATORS,
  INITIAL_TASKS,
  INITIAL_TEAM_MESSAGES,
  INITIAL_INVOICING_PREFERENCES,
} from './data/initialData';
import { GlassesViewportTab } from './components/GlassesViewportTab';
import { QuoteBuilderTab } from './components/QuoteBuilderTab';
import { DispatchHubTab } from './components/DispatchHubTab';
import { ClientsManagementTab } from './components/ClientsManagementTab';
import { TeamTasksTab } from './components/TeamTasksTab';
import { OperatorIdentityModal } from './components/OperatorIdentityModal';
import { StagedMarketingAdsTab } from './components/StagedMarketingAdsTab';
import { JesseEasyModeModal } from './components/JesseEasyModeModal';
import { FieldOfflineQueueModal } from './components/FieldOfflineQueueModal';
import { offlineQueue } from './services/offlineQueueService';
import { CloudSyncTab } from './components/CloudSyncTab';
import { PrintableEstimateModal } from './components/PrintableEstimateModal';
import { PricingSettingsModal } from './components/PricingSettingsModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  RedbudBrandLogo,
  RedbudLeaf,
  RedbudServicesBulletStrip,
} from './components/RedbudBrandLogo';
import { VoiceGuidanceProvider, useVoiceGuidance } from './context/VoiceGuidanceContext';
import {
  ApopkaWeatherProvider,
  ApopkaWeatherTopBar,
  ApopkaWeatherAlertBanner,
} from './components/ApopkaWeatherTopBar';
import { AndroidAppHubModal } from './components/AndroidAppHubModal';
import { BudAvatar } from './components/BudAvatar';
import { JenInvoiceScannerModal } from './components/JenInvoiceScannerModal';
import { AppSettingsModal } from './components/AppSettingsModal';
import { GoogleWorkspaceCalendarDocsModal } from './components/GoogleWorkspaceCalendarDocsModal';
import { AuthAccountModal } from './components/AuthAccountModal';
import { DrewITOpsAgentModal } from './components/DrewITOpsAgentModal';
import {
  redbudAuth,
  AuthenticatedRedbudUser,
  canSwitchOperatorWithoutCredentials,
  getCurrentDeviceBinding,
  isAuthorizedDrewITSession,
} from './services/authService';
import { syncQuoteToFirestore } from './firebase';
import { AppUpdateState, appUpdateService } from './services/appUpdateService';
import {
  pullFromAppsScript,
  pushToAppsScript,
} from './services/appsScriptSyncService';

const LOCAL_STORAGE_KEY = 'REDBUD_LAWN_HUB_STATE_V1';

function AppContent() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('glasses');
  const {
    walkthroughScreen,
    requestOpenBud,
    isWalkthroughVisible,
    markWalkthroughCompleted,
    budVisible,
    setBudVisible,
    indicatorVisible,
    setIndicatorVisible,
    appInstallDismissed,
    setAppInstallDismissed,
    invoiceOnboardingDismissed,
    setInvoiceOnboardingDismissed,
    speak,
    stopListening,
    speechRate,
    duplexActive,
    setDuplexActive,
    isListening,
    wakeWordEnabled,
    setWakeWordEnabled,
    isAppForegroundActive,
    commandModeEnabled,
    setCommandModeEnabled,
    pendingVoiceCommand,
    consumeVoiceCommand,
    recordExecutedCommand,
    lastExecutedCommand,
    triggerVoiceCommand,
    appendConversationTurn,
  } = useVoiceGuidance();

  const [quotes, setQuotes] = useState<QuoteItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (Array.isArray(parsed.quotes) && parsed.quotes.length > 0) {
          return parsed.quotes;
        }
      }
    } catch {
      // Fallback to initial quotes
    }
    return INITIAL_QUOTES;
  });

  const [captures, setCaptures] = useState<YardCapture[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (Array.isArray(parsed.captures) && parsed.captures.length > 0) {
          return parsed.captures;
        }
      }
    } catch {
      // Fallback to initial captures
    }
    return INITIAL_CAPTURES;
  });

  const [clients, setClients] = useState<ClientProfile[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (Array.isArray(parsed.clients) && parsed.clients.length > 0) {
          return parsed.clients;
        }
      }
    } catch {
      // Fallback to initial clients
    }
    return INITIAL_CLIENTS;
  });

  const [selectedCaptureIds, setSelectedCaptureIds] = useState<string[]>([
    'cap-101',
    'cap-102',
  ]);
  const [draftNotes, setDraftNotes] = useState<string>('');
  const [editingQuote, setEditingQuote] = useState<QuoteItem | null>(null);
  const [printPreviewQuote, setPrintPreviewQuote] = useState<QuoteItem | null>(null);

  const [cloudWebhookUrl, setCloudWebhookUrl] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        return parsed.cloudWebhookUrl || '';
      }
    } catch {
      // ignore
    }
    return '';
  });

  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (parsed.pricingConfig && parsed.pricingConfig.lotTiers) {
          return parsed.pricingConfig;
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_PRICING_CONFIG;
  });

  const [showPricingModal, setShowPricingModal] = useState<boolean>(false);
  const [showAndroidModal, setShowAndroidModal] = useState<boolean>(false);
  const [showJesseEasyModal, setShowJesseEasyModal] = useState<boolean>(false);
  const [showOfflineQueueModal, setShowOfflineQueueModal] = useState<boolean>(false);
  const [showJenInvoiceModal, setShowJenInvoiceModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [appUpdateState, setAppUpdateState] = useState<AppUpdateState>(() =>
    appUpdateService.getState()
  );

  const [liveVoiceActive, setLiveVoiceActive] = useState<boolean>(false);

  useEffect(() => {
    const unsubUpdate = appUpdateService.subscribe(setAppUpdateState);
    const onLiveVoiceStatus = (evt: Event) => {
      const detail = (evt as CustomEvent<{ isActive?: boolean }>)?.detail;
      setLiveVoiceActive(Boolean(detail?.isActive));
    };
    window.addEventListener('redbud-live-voice-status', onLiveVoiceStatus);
    return () => {
      unsubUpdate();
      window.removeEventListener('redbud-live-voice-status', onLiveVoiceStatus);
    };
  }, []);
  const [showOperatorModal, setShowOperatorModal] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authModalHintEmail, setAuthModalHintEmail] = useState<string | null>(null);
  const [authModalPreferredOpId, setAuthModalPreferredOpId] = useState<OperatorId | null>(null);
  const [showDrewITOpsModal, setShowDrewITOpsModal] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<AuthenticatedRedbudUser | null>(() => redbudAuth.getCurrentUser());
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState<boolean>(false);
  const [workspaceModalTab, setWorkspaceModalTab] = useState<'calendar' | 'docs'>('calendar');
  const [workspaceModalQuote, setWorkspaceModalQuote] = useState<QuoteItem | null>(null);

  const [activeOperatorId, setActiveOperatorId] = useState<OperatorId>(() => {
    const initialUser = redbudAuth.getCurrentUser();
    const binding = getCurrentDeviceBinding();
    if (initialUser) {
      if (canSwitchOperatorWithoutCredentials(initialUser)) {
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<AppCloudState>;
            if (parsed.activeOperatorId) return parsed.activeOperatorId;
          }
        } catch {
          // ignore
        }
        return 'it-support';
      }
      if (
        binding &&
        binding.boundEmail.toLowerCase() === initialUser.email.toLowerCase()
      ) {
        return binding.boundOperatorId;
      }
      return initialUser.mappedOperatorId;
    }
    if (binding?.boundOperatorId) {
      return binding.boundOperatorId;
    }
    return 'jesse-s26';
  });

  const [tasks, setTasks] = useState<OperatorTask[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (Array.isArray(parsed.tasks) && parsed.tasks.length > 0) {
          return parsed.tasks;
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_TASKS;
  });

  const [teamMessages, setTeamMessages] = useState<TeamChatMessage[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (Array.isArray(parsed.teamMessages) && parsed.teamMessages.length > 0) {
          return parsed.teamMessages;
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_TEAM_MESSAGES;
  });

  const [invoicingPreferences, setInvoicingPreferences] = useState<CustomerInvoicingPreference[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (Array.isArray(parsed.invoicingPreferences) && parsed.invoicingPreferences.length > 0) {
          return parsed.invoicingPreferences;
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_INVOICING_PREFERENCES;
  });

  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [activeOperator, setActiveOperator] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppCloudState>;
        if (parsed.activeOperator) return parsed.activeOperator;
      }
    } catch {
      // ignore
    }
    return 'Jesse Randolph (Field S26 Ultra)';
  });
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Subscribe to Auth state and offline queue auto-sync completion
  useEffect(() => {
    let previousEmail = (redbudAuth.getCurrentUser()?.email || '').trim().toLowerCase();
    const unsubAuth = redbudAuth.subscribe((user) => {
      setAuthUser(user);
      const nextEmail = (user?.email || '').trim().toLowerCase();

      if (user && nextEmail !== previousEmail) {
        const binding = getCurrentDeviceBinding();
        const targetOpId: OperatorId =
          canSwitchOperatorWithoutCredentials(user)
            ? 'it-support'
            : binding && binding.boundEmail.toLowerCase() === nextEmail
            ? binding.boundOperatorId
            : user.mappedOperatorId;
        setActiveOperatorId(targetOpId);
        const found = REGISTERED_OPERATORS.find((o) => o.id === targetOpId);
        if (found) {
          if (found.role === 'office_billing') {
            setActiveOperator('Jennifer Rowley (Office Dispatch)');
            setActiveTab('clients');
          } else if (found.id === 'it-support') {
            setActiveOperator('Drew (IT Support)');
            setActiveTab('sync');
          } else if (found.id === 'jesse-pixel') {
            setActiveOperator('Jesse Randolph (Pixel Backup)');
            setActiveTab('glasses');
          } else {
            setActiveOperator('Jesse Randolph (Field S26 Ultra)');
            setActiveTab('glasses');
          }
        }
        setAuthModalHintEmail(null);
        setAuthModalPreferredOpId(null);
        setShowAuthModal(false);
      } else if (!user && previousEmail) {
        const binding = getCurrentDeviceBinding();
        setActiveOperatorId(binding?.boundOperatorId || 'jesse-s26');
      }
      previousEmail = nextEmail;
    });
    const onOfflineSyncCompleted = (evt: Event) => {
      const detail = (evt as CustomEvent)?.detail;
      const syncedTime = detail?.syncedAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSyncedAt(syncedTime);
      setSyncStatusMessage(
        `Auto-synced ${detail?.syncedCount || 1} queued offline item(s) to RedBud Cloud Hub & Firestore (${syncedTime})`
      );
    };
    window.addEventListener('redbud-offline-sync-completed', onOfflineSyncCompleted);
    return () => {
      unsubAuth();
      window.removeEventListener('redbud-offline-sync-completed', onOfflineSyncCompleted);
    };
  }, []);

  // Persist to localStorage whenever state updates
  useEffect(() => {
    try {
      const payload: AppCloudState = {
        quotes,
        captures,
        clients,
        pricingConfig,
        cloudWebhookUrl,
        autoSyncEnabled,
        lastSyncedAt,
        activeOperator,
        activeOperatorId,
        tasks,
        teamMessages,
        invoicingPreferences,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    quotes,
    captures,
    clients,
    pricingConfig,
    cloudWebhookUrl,
    autoSyncEnabled,
    lastSyncedAt,
    activeOperator,
    activeOperatorId,
    tasks,
    teamMessages,
    invoicingPreferences,
  ]);

  // Push state to Built-in Server + Optional Google Apps Script Bridge
  const pushStateToCloud = useCallback(
    async (
      customQuotes?: QuoteItem[],
      customCaptures?: YardCapture[],
      customPricingOrSilent?: PricingConfig | boolean,
      maybeSilent = false,
      overrides?: {
        clients?: ClientProfile[];
        tasks?: OperatorTask[];
        teamMessages?: TeamChatMessage[];
        invoicingPreferences?: CustomerInvoicingPreference[];
        activeOperatorId?: OperatorId;
      }
    ) => {
      let customPricing: PricingConfig | undefined;
      let silent = false;
      if (typeof customPricingOrSilent === 'boolean') {
        silent = customPricingOrSilent;
      } else {
        customPricing = customPricingOrSilent;
        silent = maybeSilent;
      }

      if (!silent) setIsSyncing(true);
      const payload = {
        quotes: customQuotes ?? quotes,
        captures: customCaptures ?? captures,
        clients: overrides?.clients ?? clients,
        tasks: overrides?.tasks ?? tasks,
        teamMessages: overrides?.teamMessages ?? teamMessages,
        invoicingPreferences: overrides?.invoicingPreferences ?? invoicingPreferences,
        pricingConfig: customPricing ?? pricingConfig,
        cloudWebhookUrl,
        autoSyncEnabled,
        activeOperator,
        activeOperatorId: overrides?.activeOperatorId ?? activeOperatorId,
        appVersion: '2.4.0',
        buildCode: 24,
        updatedAt: new Date().toISOString(),
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          offlineQueue.enqueue(
            'PUSH_CLOUD_STATE',
            `Offline Snapshot: ${payload.quotes.length} quotes, ${payload.tasks.length} tasks & ${payload.captures.length} captures`,
            payload
          );
          if (!silent) {
            setSyncStatusMessage('Apopka Field Offline — Queued snapshot to Outbox');
          }
          return;
        }

        // 1. Sync with built-in server endpoint
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        const timeStr = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastSyncedAt(timeStr);

        // 2. If user also configured a Google Apps Script /exec URL, mirror via CORS-safe bridge (proxy + direct text/plain fallback)
        if (cloudWebhookUrl.trim().startsWith('https://script.google.com/')) {
          await pushToAppsScript(cloudWebhookUrl.trim(), payload, {
            preferProxy: true,
          });
        }

        if (!silent) {
          setSyncStatusMessage(
            cloudWebhookUrl.trim()
              ? 'Synced v2.4.0 state to RedBud Cloud Hub + Google Sheets Apps Script'
              : `Synced v2.4.0 (${payload.quotes.length} quotes, ${payload.tasks.length} tasks & ${payload.clients.length} clients) across all phones`
          );
        }
        return data;
      } catch {
        offlineQueue.enqueue(
          'PUSH_CLOUD_STATE',
          `Queued Snapshot: ${payload.quotes.length} quotes & ${payload.captures.length} captures`,
          payload
        );
        if (!silent) {
          setSyncStatusMessage('Saved locally to Outbox — Will auto-sync when cellular signal returns.');
        }
      } finally {
        if (!silent) setIsSyncing(false);
      }
    },
    [
      quotes,
      captures,
      clients,
      tasks,
      teamMessages,
      invoicingPreferences,
      pricingConfig,
      cloudWebhookUrl,
      autoSyncEnabled,
      activeOperator,
      activeOperatorId,
    ]
  );

  // Pull state from Built-in Server or Google Apps Script Bridge
  const pullStateFromCloud = useCallback(
    async (silent = false) => {
      if (!silent) setIsSyncing(true);
      try {
        if (cloudWebhookUrl.trim().startsWith('https://script.google.com/')) {
          const appsScriptResult = await pullFromAppsScript(cloudWebhookUrl.trim(), {
            preferProxy: true,
          });
          if (appsScriptResult.status === 'ok' && appsScriptResult.data) {
            const remote = appsScriptResult.data;
            if (Array.isArray(remote.quotes) && remote.quotes.length > 0) {
              setQuotes(remote.quotes);
            }
            if (Array.isArray(remote.captures) && remote.captures.length > 0) {
              setCaptures(remote.captures);
            }
            if (Array.isArray(remote.clients) && remote.clients.length > 0) {
              setClients(remote.clients);
            }
            if (Array.isArray(remote.tasks) && remote.tasks.length > 0) {
              setTasks(remote.tasks);
            }
            if (Array.isArray(remote.teamMessages) && remote.teamMessages.length > 0) {
              setTeamMessages(remote.teamMessages);
            }
            if (Array.isArray(remote.invoicingPreferences) && remote.invoicingPreferences.length > 0) {
              setInvoicingPreferences(remote.invoicingPreferences);
            }
            if (remote.pricingConfig && remote.pricingConfig.lotTiers) {
              setPricingConfig(remote.pricingConfig);
            }
            const timeStr = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            setLastSyncedAt(timeStr);
            if (!silent) {
              setSyncStatusMessage(
                `Pulled latest state from Google Sheets Apps Script (${appsScriptResult.transport})`
              );
            }
            return;
          }
        }

        const res = await fetch('/api/sync');
        const data = await res.json();
        if (res.ok && data?.state) {
          const remote = data.state as Partial<AppCloudState>;
          if (Array.isArray(remote.quotes) && remote.quotes.length > 0) {
            setQuotes(remote.quotes);
          }
          if (Array.isArray(remote.captures) && remote.captures.length > 0) {
            setCaptures(remote.captures);
          }
          if (Array.isArray(remote.clients) && remote.clients.length > 0) {
            setClients(remote.clients);
          }
          if (Array.isArray(remote.tasks) && remote.tasks.length > 0) {
            setTasks(remote.tasks);
          }
          if (Array.isArray(remote.teamMessages) && remote.teamMessages.length > 0) {
            setTeamMessages(remote.teamMessages);
          }
          if (Array.isArray(remote.invoicingPreferences) && remote.invoicingPreferences.length > 0) {
            setInvoicingPreferences(remote.invoicingPreferences);
          }
          if (remote.pricingConfig && remote.pricingConfig.lotTiers) {
            setPricingConfig(remote.pricingConfig);
          }
          const timeStr = new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          setLastSyncedAt(timeStr);
          if (!silent) {
            setSyncStatusMessage('Pulled latest shared v2.4.0 state from RedBud Cloud Hub');
          }
        } else {
          // Seed cloud with current local state if cloud was empty
          await pushStateToCloud(quotes, captures, pricingConfig, true);
          if (!silent) {
            setSyncStatusMessage('Initialized RedBud Cloud Hub (v2.4.0) with current device state');
          }
        }
      } catch {
        if (!silent) {
          setSyncStatusMessage('Using cached device state (offline mode)');
        }
      } finally {
        if (!silent) setIsSyncing(false);
      }
    },
    [cloudWebhookUrl, pushStateToCloud, quotes, captures, pricingConfig]
  );

  // Sync on initial startup + handle phone QR / deep-link parameters (?operator=..., ?tab=..., ?install=1)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const opParam = params.get('operator') as OperatorId | null;
      const tabParam = params.get('tab') as NavigationTab | null;
      const installParam = params.get('install');

      if (opParam && REGISTERED_OPERATORS.some((o) => o.id === opParam)) {
        const currentUser = redbudAuth.getCurrentUser();
        const found = REGISTERED_OPERATORS.find((o) => o.id === opParam);
        const canApplyQueryOperator =
          canSwitchOperatorWithoutCredentials(currentUser) ||
          Boolean(
            currentUser &&
              found &&
              (found.id === currentUser.mappedOperatorId ||
                found.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase())
          );

        if (canApplyQueryOperator && found) {
          setActiveOperatorId(opParam);
          if (found.role === 'office_billing') {
            setActiveOperator('Jennifer Rowley (Office Dispatch)');
            if (!tabParam) setActiveTab('clients');
          } else if (found.id === 'it-support') {
            setActiveOperator('Drew (IT Support)');
            if (!tabParam) setActiveTab('sync');
          } else if (found.id === 'jesse-pixel') {
            setActiveOperator('Jesse Randolph (Pixel Backup)');
            if (!tabParam) setActiveTab('glasses');
          } else {
            setActiveOperator('Jesse Randolph (Field S26 Ultra)');
            if (!tabParam) setActiveTab('glasses');
          }
        } else if (found) {
          // Pre-select the requested device slot in the Workspace Sign-In Gate rather than bypassing auth
          setAuthModalPreferredOpId(found.id);
          setAuthModalHintEmail(found.email);
        }
      }
      if (tabParam) {
        setActiveTab(tabParam);
      }
      if (installParam === '1' && (!redbudAuth.isAuthGateRequired() || redbudAuth.getCurrentUser())) {
        const targetOp =
          opParam && REGISTERED_OPERATORS.some((o) => o.id === opParam)
            ? opParam
            : activeOperatorId;
        setShowAndroidModal(true);
        window.setTimeout(() => {
          appUpdateService.triggerSingleClickApkDownload(targetOp);
        }, 400);
      }
    } catch {
      // ignore URL parse errors
    }

    if (!redbudAuth.isAuthGateRequired() || redbudAuth.getCurrentUser()) {
      pullStateFromCloud(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pull shared business sync immediately upon sign-in and keep 4 phones synced every 20 seconds while online
  const pulledForSessionRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (redbudAuth.isAuthGateRequired() && !authUser) {
      pulledForSessionRef.current = null;
      return;
    }
    const sessionKey = authUser?.uid || 'gate-open';
    if (pulledForSessionRef.current !== sessionKey && (typeof navigator === 'undefined' || navigator.onLine)) {
      pulledForSessionRef.current = sessionKey;
      void pullStateFromCloud(true);
    }
    if (!autoSyncEnabled) return;
    const interval = window.setInterval(() => {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        pullStateFromCloud(true);
      }
    }, 20000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSyncEnabled, authUser?.uid]);

  const handleAddCapture = (newCapture: YardCapture) => {
    const nextCaptures = [newCapture, ...captures];
    setCaptures(nextCaptures);
    setSelectedCaptureIds((prev) =>
      prev.includes(newCapture.id) ? prev : [...prev, newCapture.id]
    );

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      offlineQueue.enqueue(
        'ADD_CAPTURE',
        `Field Capture: ${newCapture.tag} (${newCapture.gpsLabel})`,
        newCapture
      );
    }

    if (autoSyncEnabled) {
      pushStateToCloud(quotes, nextCaptures, pricingConfig, true);
    }
  };

  const handleDeleteCapture = (id: string) => {
    const nextCaptures = captures.filter((c) => c.id !== id);
    setCaptures(nextCaptures);
    setSelectedCaptureIds((prev) => prev.filter((item) => item !== id));
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, nextCaptures, pricingConfig, true);
    }
  };

  const handleToggleSelectCapture = (id: string) => {
    setSelectedCaptureIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSendNotesToQuote = (notes: string, goToQuoteTab: boolean) => {
    setDraftNotes(notes);
    if (goToQuoteTab) {
      setActiveTab('quote');
    }
  };

  const handleSaveQuote = (savedQuote: QuoteItem) => {
    const exists = quotes.some((q) => q.id === savedQuote.id);
    const nextQuotes = exists
      ? quotes.map((q) => (q.id === savedQuote.id ? savedQuote : q))
      : [savedQuote, ...quotes];
    setQuotes(nextQuotes);
    setEditingQuote(null);

    if (offlineQueue.isEffectivelyOffline()) {
      offlineQueue.enqueue(
        'SAVE_QUOTE',
        `Field Quote: ${savedQuote.customerName || savedQuote.address || savedQuote.id} ($${savedQuote.recurringPerVisit}/visit)`,
        savedQuote
      );
      setSyncStatusMessage(
        `Saved quote for ${savedQuote.customerName || savedQuote.id} offline — queued for auto-sync when connection returns.`
      );
      return;
    }

    syncQuoteToFirestore(savedQuote).catch(() => {
      // Handled gracefully if unauthenticated
    });

    if (autoSyncEnabled) {
      pushStateToCloud(nextQuotes, captures, pricingConfig, true);
    }
  };

  const handleSaveSignature = (quoteId: string, signature: CustomerSignature) => {
    const nextQuotes = quotes.map((q) =>
      q.id === quoteId
        ? { ...q, customerSignature: signature, status: 'Approved' as QuoteStatus }
        : q
    );
    setQuotes(nextQuotes);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      offlineQueue.enqueue(
        'SAVE_SIGNATURE',
        `Signed Service Agreement (${signature.signerName || 'Homeowner'})`,
        { quoteId, signature }
      );
    }

    if (printPreviewQuote && printPreviewQuote.id === quoteId) {
      setPrintPreviewQuote({
        ...printPreviewQuote,
        customerSignature: signature,
        status: 'Approved',
      });
    }
    if (autoSyncEnabled) {
      pushStateToCloud(nextQuotes, captures, pricingConfig, true);
    }
  };

  const handleReorderQuotes = (reorderedQuotes: QuoteItem[]) => {
    setQuotes(reorderedQuotes);
    if (autoSyncEnabled) {
      pushStateToCloud(reorderedQuotes, captures, pricingConfig, true);
    }
  };

  const handleAutofillQuoteDraft = (quoteDraft: Partial<QuoteItem>) => {
    const base = quotes.find((q) => q.id === quoteDraft.id) || null;
    const merged: QuoteItem = {
      id: quoteDraft.id || `RB-${Math.floor(2042 + Math.random() * 800)}`,
      customerName: quoteDraft.customerName || base?.customerName || '',
      phone: quoteDraft.phone || base?.phone || '',
      address: quoteDraft.address || base?.address || '',
      neighborhood: quoteDraft.neighborhood || base?.neighborhood || 'Rock Springs Ridge',
      gateCode: quoteDraft.gateCode || base?.gateCode || '',
      grassType: quoteDraft.grassType || base?.grassType || 'St. Augustine (Floratam)',
      lotTier: quoteDraft.lotTier || base?.lotTier || 'standard',
      lotSqFt: quoteDraft.lotSqFt || base?.lotSqFt || 7800,
      frequency: quoteDraft.frequency || base?.frequency || 'Weekly (Wet Season)',
      addOns: quoteDraft.addOns || base?.addOns || {
        concreteEdging: true,
        palmBushTrimming: false,
        overgrownSurge: false,
        weedMulchDetail: false,
        greenWasteHaul: false,
      },
      appliedDiscounts: quoteDraft.appliedDiscounts || base?.appliedDiscounts || [],
      discountTotal: quoteDraft.discountTotal || 0,
      manualBump: quoteDraft.manualBump || 0,
      basePrice: quoteDraft.basePrice || 65,
      recurringPerVisit: quoteDraft.recurringPerVisit || 65,
      firstVisitTotal: quoteDraft.firstVisitTotal || 65,
      estimatedMonthlyRevenue: quoteDraft.estimatedMonthlyRevenue || 260,
      assignedCrew: quoteDraft.assignedCrew || 'Crew A — Jesse (Owner)',
      preferredDay: quoteDraft.preferredDay || 'Thursday',
      scheduledDate: quoteDraft.scheduledDate || '2026-11-12',
      status: quoteDraft.status || 'Pending',
      fieldNotes: quoteDraft.fieldNotes || '',
      captureIds: quoteDraft.captureIds || selectedCaptureIds,
      createdAt: quoteDraft.createdAt || new Date().toISOString(),
    };
    setEditingQuote(merged);
    setActiveTab('quote');
  };

  const handleSaveQuoteDirectly = (newQuote: QuoteItem) => {
    const exists = quotes.some((q) => q.id === newQuote.id);
    const nextQuotes = exists
      ? quotes.map((q) => (q.id === newQuote.id ? newQuote : q))
      : [newQuote, ...quotes];
    setQuotes(nextQuotes);
    if (offlineQueue.isEffectivelyOffline()) {
      offlineQueue.enqueue(
        'SAVE_QUOTE',
        `Field Quote: ${newQuote.customerName || newQuote.address || newQuote.id} ($${newQuote.recurringPerVisit}/visit)`,
        newQuote
      );
    } else {
      syncQuoteToFirestore(newQuote).catch(() => {});
      if (autoSyncEnabled) {
        pushStateToCloud(nextQuotes, captures, pricingConfig, true);
      }
    }
    setActiveTab('hub');
  };

  const handleUpdateQuoteStatus = (id: string, status: QuoteStatus) => {
    const nextQuotes = quotes.map((q) => (q.id === id ? { ...q, status } : q));
    setQuotes(nextQuotes);
    const targetQuote = nextQuotes.find((q) => q.id === id);
    if (offlineQueue.isEffectivelyOffline()) {
      offlineQueue.enqueue(
        'UPDATE_QUOTE_STATUS',
        `Status Update: ${targetQuote?.customerName || id} → ${status}`,
        { quoteId: id, status }
      );
    } else {
      if (targetQuote) {
        syncQuoteToFirestore(targetQuote).catch(() => {});
      }
      if (autoSyncEnabled) {
        pushStateToCloud(nextQuotes, captures, pricingConfig, true);
      }
    }
  };

  const handleDeleteQuote = (id: string) => {
    const nextQuotes = quotes.filter((q) => q.id !== id);
    setQuotes(nextQuotes);
    if (autoSyncEnabled) {
      pushStateToCloud(nextQuotes, captures, pricingConfig, true);
    }
  };

  const handleEditQuote = (quote: QuoteItem) => {
    setEditingQuote(quote);
    setSelectedCaptureIds(quote.captureIds);
    setActiveTab('quote');
  };

  const handleSaveClient = (client: ClientProfile) => {
    const exists = clients.some((c) => c.id === client.id);
    const nextClients = exists
      ? clients.map((c) => (c.id === client.id ? client : c))
      : [client, ...clients];
    setClients(nextClients);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { clients: nextClients });
    }
  };

  const handleDeleteClient = (id: string) => {
    const nextClients = clients.filter((c) => c.id !== id);
    setClients(nextClients);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { clients: nextClients });
    }
  };

  const handleClearSampleData = () => {
    setQuotes([]);
    setCaptures([]);
    setClients([]);
    try {
      const emptyState: AppCloudState = {
        quotes: [],
        captures: [],
        clients: [],
        pricingConfig,
        cloudWebhookUrl,
        autoSyncEnabled,
        lastSyncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        activeOperator,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(emptyState));
    } catch {
      // ignore
    }
    pushStateToCloud([], [], pricingConfig, false);
    setSyncStatusMessage('Cleared all sample records. Fresh slate ready for your real customers.');
  };

  const handleImportCustomerFromInvoice = (newClient: ClientProfile, newQuote: QuoteItem) => {
    const updatedClients = [newClient, ...clients.filter((c) => c.id !== newClient.id)];
    const updatedQuotes = [newQuote, ...quotes.filter((q) => q.id !== newQuote.id)];
    setClients(updatedClients);
    setQuotes(updatedQuotes);
    if (autoSyncEnabled) {
      pushStateToCloud(updatedQuotes, captures, pricingConfig, true);
    }
    setSyncStatusMessage(`Successfully imported ${newClient.name} from paper invoice.`);
  };

  const handleAssignNewQuoteToClient = (client: ClientProfile) => {
    const newQuoteDraft: QuoteItem = {
      id: `RB-${Math.floor(2050 + Math.random() * 800)}`,
      customerName: client.name,
      phone: client.phone,
      address: client.address,
      neighborhood: client.neighborhood,
      gateCode: client.gateCode,
      grassType: client.grassType,
      lotTier: client.lotTier,
      lotSqFt: client.lotSqFt,
      frequency: client.frequency,
      addOns: {
        concreteEdging: true,
        palmBushTrimming: false,
        overgrownSurge: false,
        weedMulchDetail: false,
        greenWasteHaul: false,
      },
      appliedDiscounts: client.appliedDiscountIds || [],
      appliedDiscountIds: client.appliedDiscountIds || [],
      discountTotal: 0,
      manualBump: 0,
      basePrice: 65,
      recurringPerVisit: 65,
      firstVisitTotal: 65,
      estimatedMonthlyRevenue: 260,
      assignedCrew: 'Crew A — Jesse (Owner)',
      preferredDay: client.preferredDay,
      scheduledDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
      status: 'Pending',
      fieldNotes: client.notes ? `Profile notes: ${client.notes}` : `Client: ${client.name}`,
      captureIds: selectedCaptureIds,
      createdAt: new Date().toISOString(),
    };
    setEditingQuote(newQuoteDraft);
    setDraftNotes(client.notes || '');
    setActiveTab('quote');
    walkthroughScreen('quote');
  };

  const currentOperatorProfile = useMemo(() => {
    return REGISTERED_OPERATORS.find((o) => o.id === activeOperatorId) || REGISTERED_OPERATORS[0];
  }, [activeOperatorId]);

  const isITSupport = currentOperatorProfile.role === 'it_support';
  const isOfficeBilling = currentOperatorProfile.role === 'office_billing';
  const isFieldLead = currentOperatorProfile.role === 'field_lead';

  const roleNavItems = useMemo(() => {
    if (isOfficeBilling) {
      return [
        { id: 'clients' as NavigationTab, label: 'Clients & Billing', mobileLabel: 'Billing', icon: Users },
        { id: 'hub' as NavigationTab, label: 'Schedule & Dispatch', mobileLabel: 'Schedule', icon: LayoutDashboard },
        { id: 'tasks' as NavigationTab, label: 'My Tasks & Chat', mobileLabel: 'Tasks', icon: CheckSquare, badge: teamMessages.filter((msg) => !msg.readBy.includes(activeOperatorId)).length },
        { id: 'quote' as NavigationTab, label: 'Quote Builder', mobileLabel: 'Quote', icon: Calculator },
        { id: 'sync' as NavigationTab, label: 'Google Sheets', mobileLabel: 'Sheets', icon: Cloud },
        { id: 'marketing' as NavigationTab, label: 'Ads & Growth', mobileLabel: 'Ads', icon: Sparkles },
        { id: 'glasses' as NavigationTab, label: 'Yard Photos', mobileLabel: 'Photos', icon: Glasses },
      ];
    }
    if (isITSupport) {
      return [
        { id: 'sync' as NavigationTab, label: 'IT & Cloud Sync', mobileLabel: 'IT Sync', icon: Cloud },
        { id: 'tasks' as NavigationTab, label: 'IT Tickets & Chat', mobileLabel: 'Tickets', icon: CheckSquare, badge: teamMessages.filter((msg) => !msg.readBy.includes(activeOperatorId)).length },
        { id: 'glasses' as NavigationTab, label: 'Glasses HUD', mobileLabel: 'HUD', icon: Glasses },
        { id: 'hub' as NavigationTab, label: 'Dispatch Hub', mobileLabel: 'Dispatch', icon: LayoutDashboard },
        { id: 'quote' as NavigationTab, label: 'Quote Builder', mobileLabel: 'Quote', icon: Calculator },
        { id: 'clients' as NavigationTab, label: 'Clients & DB', mobileLabel: 'Clients', icon: Users },
        { id: 'marketing' as NavigationTab, label: 'Ads & Marketing', mobileLabel: 'Ads', icon: Sparkles },
      ];
    }
    // Default: Jesse's Field Crew View (Plain English, Field-First Order)
    return [
      { id: 'glasses' as NavigationTab, label: 'Yard Camera', mobileLabel: 'Camera', icon: Glasses },
      { id: 'quote' as NavigationTab, label: 'Quote Builder', mobileLabel: 'Quote', icon: Calculator },
      { id: 'hub' as NavigationTab, label: "Today's Route", mobileLabel: 'Route', icon: LayoutDashboard },
      { id: 'tasks' as NavigationTab, label: 'My Tasks & Chat', mobileLabel: 'Tasks', icon: CheckSquare, badge: teamMessages.filter((msg) => !msg.readBy.includes(activeOperatorId)).length },
      { id: 'clients' as NavigationTab, label: 'Customers', mobileLabel: 'Clients', icon: Users },
      { id: 'sync' as NavigationTab, label: 'Google Sheets', mobileLabel: 'Sheets', icon: Cloud },
    ];
  }, [isOfficeBilling, isITSupport, teamMessages, activeOperatorId]);

  const unreadTeamMessageCount = useMemo(() => {
    return teamMessages.filter((msg) => !msg.readBy.includes(activeOperatorId)).length;
  }, [teamMessages, activeOperatorId]);

  const handleSelectOperator = (id: OperatorId) => {
    const currentUser = authUser ?? redbudAuth.getCurrentUser();
    const found = REGISTERED_OPERATORS.find((o) => o.id === id);

    // Only Drew (majikmyc@gmail.com) can switch to other users without re-entering credentials.
    // Same-user device switching (e.g., Jesse S26 Ultra <-> Jesse Pixel Backup) is allowed when email matches.
    if (!canSwitchOperatorWithoutCredentials(currentUser)) {
      const ownsTarget = Boolean(
        currentUser &&
          found &&
          (id === currentUser.mappedOperatorId ||
            found.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase())
      );
      if (!ownsTarget) {
        setAuthModalPreferredOpId(id);
        setAuthModalHintEmail(found?.email || null);
        setShowAuthModal(true);
        return;
      }
    }

    setActiveOperatorId(id);
    if (found) {
      if (found.role === 'office_billing') {
        setActiveOperator('Jennifer Rowley (Office Dispatch)');
        setActiveTab('clients');
      } else if (found.id === 'it-support') {
        setActiveOperator('Drew (IT Support)');
        setActiveTab('sync');
      } else if (found.id === 'jesse-pixel') {
        setActiveOperator('Jesse Randolph (Pixel Backup)');
        setActiveTab('glasses');
      } else {
        setActiveOperator('Jesse Randolph (Field S26 Ultra)');
        setActiveTab('glasses');
      }
    }
  };

  const handleChangeOperatorLabel = (nextLabel: string) => {
    const currentUser = authUser ?? redbudAuth.getCurrentUser();
    if (canSwitchOperatorWithoutCredentials(currentUser)) {
      setActiveOperator(nextLabel);
      return;
    }
    const lower = nextLabel.toLowerCase();
    const matchedOp = REGISTERED_OPERATORS.find(
      (o) =>
        lower.includes(o.shortName.toLowerCase()) ||
        lower.includes(o.name.toLowerCase())
    );
    if (matchedOp) {
      handleSelectOperator(matchedOp.id);
    }
  };

  const handleAddTask = (newTask: Omit<OperatorTask, 'id' | 'createdAt'>) => {
    const item: OperatorTask = {
      ...newTask,
      id: `task-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const nextTasks = [item, ...tasks];
    setTasks(nextTasks);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { tasks: nextTasks });
    }
  };

  const handleToggleTaskComplete = (taskId: string) => {
    const nextTasks = tasks.map((t) => {
      if (t.id === taskId) {
        const nextCompleted = !t.isCompleted;
        return {
          ...t,
          isCompleted: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
          completedBy: nextCompleted ? currentOperatorProfile.shortName : undefined,
        };
      }
      return t;
    });
    setTasks(nextTasks);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { tasks: nextTasks });
    }
  };

  const handleDeleteTask = (taskId: string) => {
    const nextTasks = tasks.filter((t) => t.id !== taskId);
    setTasks(nextTasks);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { tasks: nextTasks });
    }
  };

  const handleSendMessage = (
    text: string,
    categoryTag?: 'general' | 'field' | 'billing' | 'it_alert' | 'gate_code'
  ) => {
    const newMsg: TeamChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: activeOperatorId,
      senderName: currentOperatorProfile.shortName,
      senderRole: currentOperatorProfile.roleTitle,
      senderAvatar: currentOperatorProfile.avatarEmoji,
      senderColor: currentOperatorProfile.avatarColor,
      text,
      timestamp: 'Just now',
      categoryTag: categoryTag || 'general',
      readBy: [activeOperatorId],
    };
    const nextMessages = [...teamMessages, newMsg];
    setTeamMessages(nextMessages);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { teamMessages: nextMessages });
    }
  };

  const handleMarkMessagesRead = () => {
    const nextMessages = teamMessages.map((msg) =>
      msg.readBy.includes(activeOperatorId)
        ? msg
        : { ...msg, readBy: [...msg.readBy, activeOperatorId] }
    );
    setTeamMessages(nextMessages);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { teamMessages: nextMessages });
    }
  };

  const handleUpdateInvoicingPreference = (pref: CustomerInvoicingPreference) => {
    const exists = invoicingPreferences.some((p) => p.customerId === pref.customerId);
    const nextPrefs = exists
      ? invoicingPreferences.map((p) => (p.customerId === pref.customerId ? pref : p))
      : [...invoicingPreferences, pref];
    setInvoicingPreferences(nextPrefs);
    if (autoSyncEnabled) {
      pushStateToCloud(quotes, captures, pricingConfig, true, { invoicingPreferences: nextPrefs });
    }
  };

  // Direct Voice Command Mode Execution ("Create new quote", "Add note to client", navigation)
  useEffect(() => {
    if (!pendingVoiceCommand) return;

    const cmd = pendingVoiceCommand;
    consumeVoiceCommand(cmd.id);
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (cmd.type === 'CREATE_NEW_QUOTE') {
      const summary = `Drafting quote for verification ("${cmd.rawText}")`;
      recordExecutedCommand({
        id: cmd.id,
        type: 'CREATE_NEW_QUOTE',
        summary,
        rawText: cmd.rawText,
        timestamp: timeLabel,
      });
      requestOpenBud({
        tab: 'chat',
        draftRequest: {
          instruction: cmd.rawText || 'Create a new customer quote',
        },
      });
      return;
    }

    if (cmd.type === 'ADD_NOTE_TO_CLIENT') {
      const summary = `Drafting client note for verification ("${cmd.rawText}")`;
      recordExecutedCommand({
        id: cmd.id,
        type: 'ADD_NOTE_TO_CLIENT',
        summary,
        rawText: cmd.rawText,
        timestamp: timeLabel,
      });
      requestOpenBud({
        tab: 'chat',
        draftRequest: {
          instruction: cmd.rawText,
        },
      });
      return;
    }

    if (cmd.type === 'NAVIGATE_TAB' && cmd.targetTab) {
      setActiveTab(cmd.targetTab);
      const summary = `Navigated to ${cmd.targetTab}`;
      recordExecutedCommand({
        id: cmd.id,
        type: 'NAVIGATE_TAB',
        summary,
        rawText: cmd.rawText,
        timestamp: timeLabel,
      });
      speak(`Opened ${cmd.targetTab}.`, { rate: speechRate });
      return;
    }

    if (cmd.type === 'OPEN_CALENDAR') {
      setWorkspaceModalQuote(null);
      setWorkspaceModalTab('calendar');
      setWorkspaceModalOpen(true);
      recordExecutedCommand({
        id: cmd.id,
        type: 'OPEN_CALENDAR',
        summary: 'Opened Google Calendar Scheduler',
        rawText: cmd.rawText,
        timestamp: timeLabel,
      });
      speak('Opened Google Calendar scheduler.', { rate: speechRate });
      return;
    }

    if (cmd.type === 'OPEN_DOCS') {
      setWorkspaceModalQuote(null);
      setWorkspaceModalTab('docs');
      setWorkspaceModalOpen(true);
      recordExecutedCommand({
        id: cmd.id,
        type: 'OPEN_DOCS',
        summary: 'Opened Google Docs Agreement Hub',
        rawText: cmd.rawText,
        timestamp: timeLabel,
      });
      speak('Opened Google Docs agreement generator.', { rate: speechRate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingVoiceCommand]);

  // Mandatory Google Workspace & Device Sign-In Gate when auth lock is enabled and user is not signed in
  if (redbudAuth.isAuthGateRequired() && !authUser) {
    return (
      <div className="min-h-screen w-full bg-[#eef2e8] text-slate-900">
        <AuthAccountModal
          isOpen={true}
          isFullScreenGate={true}
          onClose={() => setShowAuthModal(false)}
          currentUser={authUser}
          onSelectOperator={(opId) => handleSelectOperator(opId)}
          initialLoginHintEmail={authModalHintEmail}
          initialPreferredOperatorId={authModalPreferredOpId}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full flex flex-col bg-[#eef2e8] text-slate-900 pb-20 md:pb-10 overflow-x-hidden">
      <OfflineIndicator onOpenQueue={() => setShowOfflineQueueModal(true)} />

      {/* Top Brand Header: Authentic RedBud Lawn Maintenance LLC Lockup, Navigation Chips & Operator Controls */}
      <header className="no-print sticky top-0 z-30 bg-[#f8f8f3]/98 backdrop-blur-md border-b-2 border-[#9e2220]/80 shadow-xs px-3 sm:px-5 lg:px-8 py-2">
        <div className="w-full max-w-[1720px] 2xl:max-w-[1920px] mx-auto flex items-center justify-between gap-2 sm:gap-3">
          {/* Zone 1: Authentic RedBud Lawn Maintenance LLC Business Card Logo Lockup */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab(roleNavItems[0].id);
            }}
            className="shrink-0 group focus:outline-none"
            title="RedBud Lawn Maintenance LLC — Jesse Randolph, Owner & Operator (689-245-4248)"
          >
            <RedbudBrandLogo
              size="sm"
              showTagline={true}
              hideTaglineOnMobile={true}
              showDivider={false}
              variant="dark"
            />
          </a>

          {/* Zone 2: Uniform Brand Navigation Chips (Wide Desktop 2xl+) */}
          <nav
            aria-label="Primary Workspace Navigation"
            className="hidden 2xl:flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0"
          >
            {roleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`h-[34px] px-2.5 rounded-lg text-xs font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-[#1c4c2b] text-[#f8f8f3] border-[#14381f] shadow-2xs'
                      : 'bg-[#f8f8f3] hover:bg-[#eef2e8] text-[#1c4c2b] border-[#c5d3c0]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-emerald-300' : 'text-[#9e2220]'
                    }`}
                  />
                  <span>{item.label}</span>
                  {Boolean(item.badge && item.badge > 0) && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#9e2220] text-white leading-tight">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Weather Chip, Operator Switcher, Account Auth & Primary Action Chips */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar min-w-0 py-0.5">
            <ApopkaWeatherTopBar />

            {/* Active Operator Switcher Chip */}
            <button
              type="button"
              onClick={() => setShowOperatorModal(true)}
              className="h-[34px] px-2.5 text-xs font-sans font-semibold text-[#1c4c2b] bg-[#f8f8f3] hover:bg-[#eef2e8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs inline-flex items-center gap-1.5 border border-[#c5d3c0]"
              title="Identify logged-in team member (Jesse, Jen, or Drew) & switch customized role view"
            >
              <span className="text-sm leading-none">{currentOperatorProfile.avatarEmoji}</span>
              <span className="font-bold text-[#1c4c2b] hidden sm:inline">
                {currentOperatorProfile.shortName}
              </span>
              {unreadTeamMessageCount > 0 && (
                <span
                  className="w-2 h-2 rounded-full bg-[#9e2220] animate-pulse inline-block"
                  title="Unread quiet team message"
                />
              )}
            </button>

            {/* User Authentication System Chip (Log In / Create Account / Signed In + Quick Log Out) */}
            {authUser ? (
              <div className="inline-flex items-center h-[34px] rounded-lg bg-[#eef2e8] border border-[#1c4c2b]/40 overflow-hidden shrink-0 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="h-full px-2 sm:px-2.5 hover:bg-[#dfe8d9] text-[#1c4c2b] text-xs font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  title={`Logged in as ${authUser.email} (${authUser.provider !== 'encrypted-local-vault' ? 'Firebase Cloud Auth' : 'Encrypted Vault'})`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="max-w-[75px] sm:max-w-[120px] truncate">{authUser.displayName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => redbudAuth.logout()}
                  className="h-full px-2 bg-[#f8f8f3] hover:bg-rose-50 text-[#9e2220] text-[11px] font-sans font-bold inline-flex items-center gap-1 border-l border-[#c5d3c0] cursor-pointer transition-colors"
                  title="Log Out of your RedBud account"
                >
                  <LogOut className="w-3 h-3 shrink-0" />
                  <span className="hidden md:inline">Log Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="h-[34px] px-2 sm:px-2.5 text-xs font-sans font-bold text-[#1c4c2b] bg-[#f8f8f3] hover:bg-[#eef2e8] border border-[#1c4c2b]/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
                title="Log in or create a RedBud account with email & password"
              >
                <LogIn className="w-3.5 h-3.5 text-[#9e2220] shrink-0" />
                <span className="hidden sm:inline">Log In</span>
              </button>
            )}

            {isFieldLead && (
              <button
                type="button"
                onClick={() => setShowJesseEasyModal(true)}
                className="h-[34px] px-2.5 text-xs font-sans font-bold text-[#1c4c2b] bg-[#eef2e8] hover:bg-[#dfe8d9] border border-[#1c4c2b]/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs hidden lg:inline-flex items-center gap-1.5"
                title="Open Jesse's Easy View with oversized buttons and step-by-step guidance"
              >
                <RedbudLeaf size={13} color="#9e2220" />
                <span>Easy View</span>
              </button>
            )}

            {isOfficeBilling && (
              <button
                type="button"
                onClick={() => setShowJenInvoiceModal(true)}
                className="h-[34px] px-2.5 text-xs font-sans font-bold text-[#1c4c2b] bg-[#eef2e8] hover:bg-[#dfe8d9] border border-[#1c4c2b]/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs hidden lg:inline-flex items-center gap-1.5"
                title="Scan paper invoices to import customer records and balances"
              >
                <Camera className="w-3.5 h-3.5 text-[#9e2220]" />
                <span>Scan Invoice</span>
              </button>
            )}

            {isITSupport && (
              <button
                type="button"
                onClick={() => setShowAndroidModal(true)}
                className="h-[34px] px-2.5 text-xs font-sans font-bold text-[#f8f8f3] bg-[#1c4c2b] hover:bg-[#14381f] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs hidden lg:inline-flex items-center gap-1.5 border border-[#14381f]"
                title="Open IT Android APK Build & Hardware Diagnostics Console"
              >
                <span>💻 IT Console</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingQuote(null);
                setActiveTab('quote');
              }}
              className="h-[34px] px-2.5 sm:px-3 text-xs font-sans font-bold text-white bg-[#9e2220] hover:bg-[#841b19] border border-[#7f1d1d] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
            >
              <RedbudLeaf size={13} color="#ffffff" />
              <span>New Quote</span>
            </button>
          </div>
        </div>

        {/* Tablet & Standard Desktop Single-Row Navigation Strip (Visible when screen < 2xl and >= md) */}
        <div className="hidden md:flex 2xl:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 mt-2 border-t border-[#c5d3c0]/70">
          {roleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-[32px] px-2.5 rounded-lg text-xs font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#1c4c2b] text-[#f8f8f3] border-[#14381f]'
                    : 'bg-[#f8f8f3] hover:bg-[#eef2e8] text-[#1c4c2b] border-[#c5d3c0]'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-emerald-300' : 'text-[#9e2220]'
                  }`}
                />
                <span>{item.label}</span>
                {Boolean(item.badge && item.badge > 0) && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#9e2220] text-white leading-tight">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Dedicated Full-Width Red/Amber Rain Delay Alert Banner (Cleanly Positioned Outside Header) */}
      <ApopkaWeatherAlertBanner />

      {/* Drew IT Admin Credential-Free Preview Banner (visible ONLY when Drew is signed in & viewing Jesse/Jen's screen) */}
      {canSwitchOperatorWithoutCredentials(authUser) && activeOperatorId !== 'it-support' && (
        <div className="no-print bg-indigo-950 text-indigo-50 border-b border-indigo-700 px-3 sm:px-5 lg:px-8 py-2 text-xs">
          <div className="w-full max-w-[1720px] 2xl:max-w-[1920px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                IT Admin Mode (Drew): Previewing <strong>{currentOperatorProfile.shortName}</strong>&apos;s view without credentials. Personal Google Drive, Photos &amp; Maps remain isolated.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectOperator('it-support')}
                className="h-[28px] px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer whitespace-nowrap"
              >
                Switch Back to Drew (IT)
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSelectOperator('it-support');
                  setShowDrewITOpsModal(true);
                }}
                className="h-[28px] px-2.5 rounded-md bg-indigo-700 hover:bg-indigo-600 text-white font-bold text-[11px] border border-indigo-400/50 cursor-pointer whitespace-nowrap"
              >
                Open IT Ops Agent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Startup App Update Banner (Only visible when a new update is ready or just applied at startup) */}
      {(appUpdateState.status === 'update_available' || appUpdateState.status === 'updated') && (
        <div
          className={`no-print px-3 sm:px-5 lg:px-8 py-2 border-b text-xs ${
            appUpdateState.status === 'update_available'
              ? 'bg-amber-100 border-amber-300 text-amber-950'
              : 'bg-emerald-900 border-emerald-950 text-white'
          }`}
        >
          <div className="w-full max-w-[1720px] 2xl:max-w-[1920px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold">
              <span className="font-mono tabular-nums font-bold">
                v{appUpdateState.latestVersion} (Build {appUpdateState.latestBuildCode})
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {appUpdateState.message ||
                  (appUpdateState.status === 'update_available'
                    ? 'A new RedBud Lawn Hub update is ready.'
                    : 'App updated at startup.')}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {appUpdateState.status === 'update_available' && (
                <>
                  <button
                    type="button"
                    onClick={() => appUpdateService.triggerSingleClickApkDownload(activeOperatorId)}
                    className="h-[30px] px-3 rounded-lg bg-[#1c4c2b] hover:bg-[#14381f] text-white font-bold text-xs inline-flex items-center whitespace-nowrap cursor-pointer"
                  >
                    1-Click Update APK
                  </button>
                  <button
                    type="button"
                    onClick={() => appUpdateService.applyPendingUpdate()}
                    className="h-[30px] px-3 rounded-lg bg-white/80 hover:bg-white text-[#14381f] border border-[#1c4c2b]/30 font-bold text-xs inline-flex items-center whitespace-nowrap cursor-pointer"
                  >
                    Apply &amp; Restart
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => appUpdateService.dismissBanner()}
                className={`h-[30px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  appUpdateState.status === 'update_available'
                    ? 'hover:bg-amber-200 text-amber-950'
                    : 'hover:bg-emerald-800 text-emerald-100'
                }`}
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Authentic Brand Identity, Voice Command Mode & Utility Chip Bar */}
      <div className="no-print bg-[#1c4c2b] text-[#f8f8f3] border-b border-[#14381f] px-3 sm:px-5 lg:px-8 py-2">
        <div className="w-full max-w-[1720px] 2xl:max-w-[1920px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs">
          {/* Left: Official Business Card Details & Services Bullet Strip */}
          <div className="flex items-center gap-x-2 gap-y-1 min-w-0 overflow-x-auto no-scrollbar">
            <span className="font-brand-serif font-bold text-sm text-[#f8f8f3] whitespace-nowrap shrink-0">
              Jesse Randolph
            </span>
            <span className="text-[11px] italic text-emerald-200 whitespace-nowrap shrink-0">
              Owner &amp; Operator
            </span>
            <span className="text-[#ef4444] font-bold shrink-0" aria-hidden="true">
              •
            </span>
            <a
              href="tel:6892454248"
              className="font-brand-serif font-bold text-sm text-amber-300 hover:underline whitespace-nowrap shrink-0"
              title="Call or text RedBud Lawn Maintenance LLC for a free estimate"
            >
              689-245-4248
            </a>
            <span className="text-[#ef4444] font-bold hidden 2xl:inline shrink-0" aria-hidden="true">
              •
            </span>
            <div className="hidden 2xl:block shrink-0">
              <RedbudServicesBulletStrip variant="light" />
            </div>
            {lastSyncedAt && (
              <>
                <span className="text-[#ef4444] font-bold shrink-0" aria-hidden="true">
                  •
                </span>
                <span className="font-mono text-[11px] tabular-nums text-emerald-300 whitespace-nowrap shrink-0">
                  Synced {lastSyncedAt}
                </span>
              </>
            )}
          </div>

          {/* Right: Neatly Sized Single-Line Horizontal Strip for Wake Word, Command Mode & Utility Actions */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full py-0.5">
            {/* Chip 1: "Hey Bud" Foreground Wake Word Toggle */}
            <button
              type="button"
              onClick={() => setWakeWordEnabled(!wakeWordEnabled)}
              className={`h-[30px] px-2.5 rounded-md text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                wakeWordEnabled && isAppForegroundActive
                  ? 'bg-[#f8f8f3] text-[#1c4c2b] border-[#c5d3c0] shadow-2xs'
                  : 'bg-[#14381f] text-emerald-200/80 border-emerald-800'
              }`}
              title="Wake Word 'Hey Bud' listens ONLY when the app is open and active in the foreground to wake Bud into Duplex Conversation Mode"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  wakeWordEnabled && isAppForegroundActive
                    ? 'bg-[#9e2220] animate-pulse'
                    : 'bg-slate-400'
                }`}
              />
              <span>
                "Hey Bud" Wake:{' '}
                <strong>
                  {wakeWordEnabled ? (isAppForegroundActive ? 'Active' : 'Paused') : 'Off'}
                </strong>
              </span>
            </button>

            {/* Chip 2: Command Mode Toggle & Status */}
            <button
              type="button"
              onClick={() => setCommandModeEnabled(!commandModeEnabled)}
              className={`h-[30px] px-2.5 rounded-md text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                commandModeEnabled
                  ? 'bg-[#9e2220] hover:bg-[#841b19] text-white border-[#7f1d1d] shadow-2xs'
                  : 'bg-[#14381f] text-emerald-200/80 border-emerald-800'
              }`}
              title="Command Mode: Say 'Create new quote' or 'Add note to client' to trigger direct navigation and state updates"
            >
              <Mic className="w-3 h-3 shrink-0" />
              <span>Command Mode: {commandModeEnabled ? 'ON' : 'OFF'}</span>
            </button>

            {/* Chip 3: Duplex Conversation Toggle */}
            <button
              type="button"
              onClick={() => setDuplexActive(!duplexActive)}
              className={`h-[30px] px-2.5 rounded-md text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                duplexActive
                  ? 'bg-amber-400 text-amber-950 border-amber-500 font-bold shadow-2xs'
                  : 'bg-[#14381f] hover:bg-[#0f2b17] text-emerald-100 border-emerald-800'
              }`}
              title="Toggle live two-way Duplex Conversation Mode (or say 'Hey Bud' while the app is open)"
            >
              <Radio className={`w-3 h-3 shrink-0 ${duplexActive ? 'text-[#9e2220]' : 'text-emerald-300'}`} />
              <span>Duplex: {duplexActive ? 'Live' : 'Standby'}</span>
            </button>

            {/* Chip 3b: Dedicated 1-Tap Stop Listening Button (Kills Wake Word, Duplex & Active Mic) */}
            <button
              type="button"
              onClick={() =>
                stopListening({
                  silent: true,
                  reason: 'Stop Listening button clicked in top bar',
                })
              }
              disabled={!isListening && !duplexActive && !wakeWordEnabled && !liveVoiceActive}
              className={`h-[30px] px-2.5 rounded-md text-[11px] font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                isListening || duplexActive || wakeWordEnabled || liveVoiceActive
                  ? 'bg-[#9e2220] hover:bg-[#7f1d1d] text-white border-rose-400/60 shadow-2xs cursor-pointer'
                  : 'bg-[#14381f]/60 text-emerald-200/50 border-emerald-800/60 cursor-default'
              }`}
              title='Immediately stop listening and turn off microphone (or say "Stop listening")'
            >
              <MicOff className="w-3 h-3 shrink-0" />
              <span>
                {isListening || duplexActive || wakeWordEnabled || liveVoiceActive
                  ? 'Stop Listening'
                  : 'Mic Stopped'}
              </span>
            </button>

            {/* Chip 4a: Open Single App Assistant (Bud) — works even when floating leaf avatar is OFF */}
            <button
              type="button"
              onClick={() => requestOpenBud({ tab: 'chat' })}
              className="h-[30px] px-2.5 rounded-md bg-[#9e2220] hover:bg-[#7f1d1d] text-white text-[11px] font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-rose-400/50 shadow-2xs transition-colors"
              title="Open Bud — your single RedBud assistant for voice, turf help, quotes & guidance"
            >
              <MessageSquareText className="w-3 h-3 shrink-0" />
              <span>Ask Bud</span>
            </button>

            {/* Chip 4a-live: 1-Tap Real-Time Gemini Live Voice inside Bud */}
            <button
              type="button"
              onClick={() => requestOpenBud({ tab: 'chat', startLiveVoice: true })}
              className={`h-[30px] px-2.5 rounded-md text-[11px] font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border shadow-2xs transition-colors ${
                liveVoiceActive
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-300/70'
                  : 'bg-[#14381f] hover:bg-[#0f2b17] text-emerald-100 border-emerald-600/70'
              }`}
              title="Talk live with Bud in real-time voice conversation"
            >
              <AudioLines className="w-3 h-3 shrink-0" />
              <span>{liveVoiceActive ? 'Live Voice On' : 'Live Voice'}</span>
            </button>

            {/* IT-Only Trigger: Drew's System Operations, Security & Dev Agent (hidden from Jesse & Jen) */}
            {(activeOperatorId === 'it-support' || isAuthorizedDrewITSession(authUser) || canSwitchOperatorWithoutCredentials(authUser)) && (
              <button
                type="button"
                onClick={() => {
                  if (canSwitchOperatorWithoutCredentials(authUser) && activeOperatorId !== 'it-support') {
                    handleSelectOperator('it-support');
                  }
                  setShowDrewITOpsModal(true);
                }}
                className={`h-[30px] px-2.5 rounded-md text-[11px] font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border shadow-2xs transition-colors ${
                  isAuthorizedDrewITSession(authUser, 'it-support')
                    ? 'bg-indigo-700 hover:bg-indigo-600 text-white border-indigo-400/70'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border-amber-500/60'
                }`}
                title="Drew IT-Only Operations, Security, Live Voice & Gmail Alert Console (majikmyc@gmail.com)"
              >
                {isAuthorizedDrewITSession(authUser, 'it-support') ? (
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                ) : (
                  <Lock className="w-3 h-3 shrink-0" />
                )}
                <span>IT Ops Agent</span>
              </button>
            )}

            {/* Chip 4b: Floating Bud Leaf Avatar Visibility Toggle (ON / OFF) */}
            <button
              type="button"
              onClick={() => setBudVisible(!budVisible)}
              className={`h-[30px] px-2.5 rounded-md text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                budVisible
                  ? 'bg-[#14381f] hover:bg-[#0f2b17] text-[#f8f8f3] border-emerald-700/70'
                  : 'bg-[#14381f]/60 text-emerald-200/70 border-emerald-800'
              }`}
              title="Turn Bud's floating leaf avatar on or off (Ask Bud stays available anytime)"
            >
              <RedbudLeaf size={11} color="#ef4444" />
              <span>Avatar: {budVisible ? 'On' : 'Off'}</span>
              {budVisible ? (
                <Eye className="w-3 h-3 text-emerald-300" />
              ) : (
                <EyeOff className="w-3 h-3 text-slate-400" />
              )}
            </button>

            {/* One-Time Action: Spoken Tour for Active Screen */}
            {isWalkthroughVisible(activeTab) && (
              <div className="inline-flex items-center h-[30px] rounded-md bg-[#14381f] border border-emerald-700/70 overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => walkthroughScreen(activeTab)}
                  className="h-full pl-2.5 pr-2 hover:bg-[#0f2b17] text-[#f8f8f3] text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  title="Hear a 20-second spoken walkthrough for this screen"
                >
                  <Headphones className="w-3 h-3 text-emerald-300" />
                  <span>Spoken Tour</span>
                </button>
                <button
                  type="button"
                  onClick={() => markWalkthroughCompleted(activeTab)}
                  className="h-full px-1.5 hover:bg-emerald-900 text-emerald-300/70 hover:text-white border-l border-emerald-700/50 transition-colors cursor-pointer"
                  title="Dismiss Spoken Tour button for this screen"
                  aria-label="Dismiss Spoken Tour"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* One-Time Action: App Installation */}
            <PWAInstallButton
              onOpenHub={() => {
                setAppInstallDismissed(true);
                setShowAndroidModal(true);
              }}
            />

            <button
              type="button"
              onClick={() => setShowPricingModal(true)}
              className="h-[30px] px-2.5 rounded-md bg-[#14381f] hover:bg-[#0f2b17] text-[#f8f8f3] text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-emerald-700/70"
            >
              <Sliders className="w-3 h-3 text-emerald-300" />
              <span>Rates &amp; Discounts</span>
            </button>

            <button
              type="button"
              onClick={() => setPrintPreviewQuote(quotes[0] || null)}
              className="h-[30px] px-2.5 rounded-md bg-[#f8f8f3] hover:bg-[#eef2e8] text-[#1c4c2b] text-[11px] font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-[#c5d3c0] shadow-2xs"
            >
              <RedbudLeaf size={11} color="#9e2220" />
              <span>Door Hanger Print</span>
            </button>

            {isITSupport && (
              <button
                type="button"
                onClick={() => setShowOfflineQueueModal(true)}
                className="h-[30px] px-2.5 rounded-md bg-purple-950 hover:bg-purple-900 text-purple-100 text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-purple-500/60"
                title="IT Support: Inspect Offline Queue & LocalStorage Outbox"
              >
                <WifiOff className="w-3 h-3 text-amber-400" />
                <span>Outbox Queue (IT)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="h-[30px] px-2.5 rounded-md bg-[#14381f] hover:bg-[#0f2b17] text-[#f8f8f3] text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-emerald-700/70"
              title="Open Settings Configuration Menu"
            >
              <Sliders className="w-3 h-3 text-amber-300" />
              <span>Settings</span>
            </button>
          </div>
        </div>

        {/* Live Voice Command Execution Feedback Strip (Appears when a voice command is triggered or in Command Mode) */}
        {lastExecutedCommand && (
          <div className="w-full max-w-[1720px] 2xl:max-w-[1920px] mx-auto mt-1.5 pt-1.5 border-t border-emerald-800/80 flex items-center justify-between gap-2 text-[11px] text-amber-200 animate-in fade-in">
            <span className="font-mono font-semibold truncate">
              ⚡ Voice Command Executed ({lastExecutedCommand.timestamp}): {lastExecutedCommand.summary}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => triggerVoiceCommand('Create new quote')}
                className="px-2 py-0.5 rounded bg-[#f8f8f3]/15 hover:bg-[#f8f8f3]/25 text-white text-[10px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Test: "Create new quote"
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerVoiceCommand(
                    `Add note to client ${clients[0]?.name || 'Marcus Vance'}: Checked gate latch and edged driveway`
                  )
                }
                className="px-2 py-0.5 rounded bg-[#f8f8f3]/15 hover:bg-[#f8f8f3]/25 text-white text-[10px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Test: "Add note to client"
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Container (Fluid desktop presence up to 1920px with anti-overlap safe zones) */}
      <main className="flex-1 w-full max-w-[1720px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-36 sm:pb-36 md:pb-32 lg:pb-28">
        {activeTab === 'glasses' && (
          <GlassesViewportTab
            captures={captures}
            selectedCaptureIds={selectedCaptureIds}
            onAddCapture={handleAddCapture}
            onDeleteCapture={handleDeleteCapture}
            onToggleSelectForQuote={handleToggleSelectCapture}
            onSendNotesToQuote={handleSendNotesToQuote}
            isITSupport={isITSupport}
            onApplyExtractedDetails={(details) => {
              setEditingQuote((prev) => {
                const base = prev || {
                  id: `RB-${Math.floor(2042 + Math.random() * 800)}`,
                  customerName: 'Apopka Property Owner',
                  phone: '(407) 555-0199',
                  address: details.streetAddress || '1428 Wekiva Springs Rd, Apopka, FL 32712',
                  neighborhood: 'Rock Springs Ridge',
                  gateCode: details.gateCode || '#4821',
                  grassType: 'St. Augustine (Floratam)',
                  lotTier: 'standard',
                  lotSqFt: 7800,
                  frequency: 'Weekly (Wet Season)',
                  addOns: {
                    concreteEdging: true,
                    roundupWeedSpray: false,
                    palmBushTrimming: false,
                    overgrownSurge: false,
                    weedMulchDetail: false,
                    greenWasteHaul: false,
                  },
                  manualBump: 0,
                  basePrice: 65,
                  recurringPerVisit: 80,
                  firstVisitTotal: 80,
                  estimatedMonthlyRevenue: 320,
                  assignedCrew: 'Crew A — Jesse (Owner)',
                  preferredDay: 'Thursday',
                  scheduledDate: '2026-11-12',
                  status: 'Pending',
                  fieldNotes: `Gate Code ${details.gateCode || 'None'}.`,
                  captureIds: selectedCaptureIds,
                  createdAt: new Date().toISOString(),
                };
                return {
                  ...base,
                  gateCode: details.gateCode || base.gateCode,
                  address: details.streetAddress || base.address,
                };
              });
              setActiveTab('quote');
            }}
          />
        )}

        {activeTab === 'quote' && (
          <QuoteBuilderTab
            captures={captures}
            selectedCaptureIds={selectedCaptureIds}
            draftNotes={draftNotes}
            editingQuote={editingQuote}
            pricingConfig={pricingConfig}
            onOpenPricingModal={() => setShowPricingModal(true)}
            onOpenVoiceAssistant={() => requestOpenBud({ tab: 'chat', walkthroughTopic: 'quote' })}
            onToggleCaptureSelection={handleToggleSelectCapture}
            onSaveQuote={(q) => {
              handleSaveQuote(q);
              setActiveTab('hub');
            }}
            onOpenPrintEstimate={(q) => setPrintPreviewQuote(q)}
            onClearEditingQuote={() => setEditingQuote(null)}
          />
        )}

        {activeTab === 'hub' && (
          <DispatchHubTab
            quotes={quotes}
            captures={captures}
            clients={clients}
            onUpdateQuoteStatus={handleUpdateQuoteStatus}
            onEditQuote={handleEditQuote}
            onDeleteQuote={handleDeleteQuote}
            onOpenPrintEstimate={(q) => setPrintPreviewQuote(q)}
            onStartNewQuote={() => {
              setEditingQuote(null);
              setActiveTab('quote');
            }}
            onReorderQuotes={handleReorderQuotes}
            onOpenGoogleCalendar={(q) => {
              setWorkspaceModalQuote(q || null);
              setWorkspaceModalTab('calendar');
              setWorkspaceModalOpen(true);
            }}
            onOpenGoogleDocs={(q) => {
              setWorkspaceModalQuote(q || null);
              setWorkspaceModalTab('docs');
              setWorkspaceModalOpen(true);
            }}
            isITSupport={isITSupport}
          />
        )}

        {activeTab === 'tasks' && (
          <TeamTasksTab
            activeOperatorId={activeOperatorId}
            onOpenOperatorModal={() => setShowOperatorModal(true)}
            tasks={tasks}
            onAddTask={handleAddTask}
            onToggleTaskComplete={handleToggleTaskComplete}
            onDeleteTask={handleDeleteTask}
            teamMessages={teamMessages}
            onSendMessage={handleSendMessage}
            onMarkMessagesRead={handleMarkMessagesRead}
            invoicingPreferences={invoicingPreferences}
            onUpdateInvoicingPreference={handleUpdateInvoicingPreference}
            clients={clients}
            quotes={quotes}
            onUpdateClient={handleSaveClient}
          />
        )}

        {activeTab === 'clients' && (
          <ClientsManagementTab
            clients={clients}
            onAddClient={handleSaveClient}
            onUpdateClient={handleSaveClient}
            onDeleteClient={handleDeleteClient}
            onAssignNewQuoteToClient={handleAssignNewQuoteToClient}
            onOpenInvoiceScanner={() => setShowJenInvoiceModal(true)}
            onClearSampleData={() => setShowJenInvoiceModal(true)}
          />
        )}

        {activeTab === 'marketing' && (
          <StagedMarketingAdsTab />
        )}

        {activeTab === 'sync' && (
          <CloudSyncTab
            cloudWebhookUrl={cloudWebhookUrl}
            autoSyncEnabled={autoSyncEnabled}
            lastSyncedAt={lastSyncedAt}
            activeOperator={activeOperator}
            quotesCount={quotes.length}
            capturesCount={captures.length}
            quotes={quotes}
            captures={captures}
            clients={clients}
            onUpdateWebhookUrl={setCloudWebhookUrl}
            onToggleAutoSync={setAutoSyncEnabled}
            onChangeOperator={handleChangeOperatorLabel}
            onPushToCloud={async () => {
              await pushStateToCloud(quotes, captures, false);
            }}
            onPullFromCloud={async () => {
              await pullStateFromCloud(false);
            }}
            onImportClients={(newClients) => {
              setClients(newClients);
              if (autoSyncEnabled) {
                pushStateToCloud(quotes, captures, pricingConfig, true);
              }
            }}
            syncStatusMessage={syncStatusMessage}
            isSyncing={isSyncing}
            isITSupport={isITSupport}
            onOpenAndroidHub={() => setShowAndroidModal(true)}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Role-Customized Thumb-Zone Navigation) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#edf3ea]/95 backdrop-blur-md border-t border-[#c4d4c0] flex items-center justify-around h-16 px-1"
      >
        {roleNavItems.slice(0, 7).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] min-w-[44px] flex-1 flex flex-col items-center justify-center transition-colors cursor-pointer relative ${
                active ? 'text-emerald-900 font-bold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <div className="relative">
                <Icon className="w-4.5 h-4.5" />
                {Boolean(tab.badge && tab.badge > 0) && (
                  <span className="absolute -top-1 -right-2 px-1 py-0.2 rounded-full text-[8px] bg-rose-600 text-white font-bold leading-none">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
                {tab.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Printable Customer Estimate Modal */}
      <PrintableEstimateModal
        quote={printPreviewQuote}
        captures={captures}
        onClose={() => setPrintPreviewQuote(null)}
        onSaveSignature={handleSaveSignature}
      />

      {/* Pricing & Discounts Walkthrough & Management Modal */}
      <PricingSettingsModal
        isOpen={showPricingModal}
        pricingConfig={pricingConfig}
        onClose={() => setShowPricingModal(false)}
        onSavePricingConfig={(newConfig) => {
          setPricingConfig(newConfig);
          if (autoSyncEnabled) {
            pushStateToCloud(quotes, captures, newConfig, true);
          }
        }}
      />

      {/* Complete RedBud Settings Configuration Menu & Plain-English Walkthrough Modal */}
      <AppSettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        activeOperator={activeOperator}
        activeOperatorId={activeOperatorId}
        onChangeOperator={handleChangeOperatorLabel}
        pricingConfig={pricingConfig}
        onSavePricingConfig={(newConfig) => {
          setPricingConfig(newConfig);
          if (autoSyncEnabled) {
            pushStateToCloud(quotes, captures, newConfig, true);
          }
        }}
        cloudWebhookUrl={cloudWebhookUrl}
        onUpdateWebhookUrl={setCloudWebhookUrl}
        autoSyncEnabled={autoSyncEnabled}
        onToggleAutoSync={setAutoSyncEnabled}
        onOpenPricingModal={() => setShowPricingModal(true)}
        onOpenAndroidHub={() => setShowAndroidModal(true)}
      />

      {/* Single Unified Assistant: Bud (Draggable Leaf, Animated Face, Role-Customized Live Flow, Setup & Quick Tools) */}
      <BudAvatar
        currentTab={activeTab}
        clientsOwingCount={clients.filter((c) => (c.outstandingBalance || 0) > 0).length}
        activeOperatorProfile={currentOperatorProfile}
        quotes={quotes}
        clients={clients}
        tasks={tasks}
        teamMessages={teamMessages}
        autoSyncEnabled={autoSyncEnabled}
        cloudWebhookUrl={cloudWebhookUrl}
        lastSyncedAt={lastSyncedAt}
        onToggleTaskComplete={handleToggleTaskComplete}
        onToggleAutoSync={setAutoSyncEnabled}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenOfflineQueue={() => setShowOfflineQueueModal(true)}
        onOpenOcr={() => setActiveTab('glasses')}
        onOpenJobCosting={() => setActiveTab('quote')}
        onOpenClientsOwing={() => setActiveTab('clients')}
        onOpenAgreement={() => {
          const sample = quotes[0] || null;
          if (sample) setPrintPreviewQuote(sample);
        }}
        onOpenEasyMode={() => setShowJesseEasyModal(true)}
        onOpenInvoiceScanner={() => setShowJenInvoiceModal(true)}
        onOpenInstallApp={() => setShowAndroidModal(true)}
        onOpenSync={() => setActiveTab('sync')}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenTasks={() => setActiveTab('tasks')}
        onOpenOperatorIdentity={() => setShowOperatorModal(true)}
        onOpenGoogleCalendar={() => {
          setWorkspaceModalQuote(null);
          setWorkspaceModalTab('calendar');
          setWorkspaceModalOpen(true);
        }}
        onOpenGoogleDocs={() => {
          setWorkspaceModalQuote(null);
          setWorkspaceModalTab('docs');
          setWorkspaceModalOpen(true);
        }}
        onOpenAuthAccount={() => setShowAuthModal(true)}
        pricingConfig={pricingConfig}
        onApproveQuoteDraft={(approvedDraft: BudPendingDraft, mode) => {
          const q = approvedDraft.quoteDraft;
          if (!q) return;
          const monthlyMultiplier =
            q.frequency === 'Weekly (Wet Season)'
              ? 4
              : q.frequency === 'Bi-Weekly (Dry Season)'
              ? 2
              : 1;
          const builtQuote: QuoteItem = {
            id: `RB-${Math.floor(2100 + Math.random() * 899)}`,
            customerName: q.customerName,
            phone: q.phone,
            address: q.address,
            neighborhood: q.neighborhood || 'Apopka',
            gateCode: q.gateCode,
            grassType: q.grassType,
            lotTier: q.lotTier,
            lotSqFt: q.lotSqFt,
            frequency: q.frequency,
            addOns: q.addOns,
            manualBump: q.manualOverridePrice
              ? q.manualOverridePrice - (pricingConfig.lotTiers[q.lotTier] || 65)
              : 0,
            basePrice: pricingConfig.lotTiers[q.lotTier] || 65,
            recurringPerVisit: q.recurringPerVisit,
            firstVisitTotal: q.firstVisitTotal,
            estimatedMonthlyRevenue: q.recurringPerVisit * monthlyMultiplier,
            assignedCrew: 'Crew A — Jesse (Owner)',
            preferredDay: q.preferredDay || 'Thursday',
            scheduledDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
            status: 'Pending',
            fieldNotes: q.fieldNotes,
            captureIds: selectedCaptureIds,
            createdAt: new Date().toISOString(),
            appliedDiscountIds: q.appliedDiscountIds,
          };

          if (mode === 'save_now') {
            handleSaveQuote(builtQuote);
            setActiveTab('hub');
          } else {
            setEditingQuote(builtQuote);
            setActiveTab('quote');
          }
        }}
        onApproveInvoiceDraft={(approvedDraft: BudPendingDraft, mode) => {
          const inv = approvedDraft.invoiceDraft;
          if (!inv) return;
          const matchedClient =
            clients.find((c) => c.id === inv.clientId) ||
            clients.find((c) => c.name.toLowerCase() === inv.clientName.toLowerCase()) ||
            clients.find((c) =>
              c.name.toLowerCase().includes(inv.clientName.split(' ')[0].toLowerCase())
            );

          if (matchedClient) {
            const newInvRecord = {
              id: `inv-${Date.now()}`,
              invoiceNumber: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
              serviceDate: new Date().toISOString().split('T')[0],
              dueDate: inv.dueDate,
              amount: inv.amount,
              paidAmount: 0,
              status: 'pending' as const,
              serviceSummary: inv.serviceSummary,
              isPaid: false,
              notes: inv.customInstructionsApplied || 'Approved via Bud Draft Verification',
            };
            const updatedClient: ClientProfile = {
              ...matchedClient,
              outstandingBalance: (matchedClient.outstandingBalance || 0) + inv.amount,
              invoices: [newInvRecord, ...(matchedClient.invoices || [])],
            };
            handleSaveClient(updatedClient);
          }

          if (mode === 'record_and_open_email') {
            const mailto = `mailto:${encodeURIComponent(
              inv.recipientEmail || matchedClient?.email || ''
            )}?subject=${encodeURIComponent(inv.emailSubject)}&body=${encodeURIComponent(
              inv.emailBody
            )}`;
            window.location.href = mailto;
          }
          setActiveTab('clients');
        }}
        onApproveClientNoteDraft={(clientName, noteText) => {
          const timeStamp = new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          const targetClient =
            clients.find(
              (c) =>
                c.name.toLowerCase().includes(clientName.toLowerCase()) ||
                clientName.toLowerCase().includes(c.name.split(' ')[0].toLowerCase())
            ) || clients[0];

          if (targetClient) {
            const updatedNotes = targetClient.notes
              ? `${targetClient.notes}\n• [${timeStamp} Approved Note]: ${noteText}`
              : `• [${timeStamp} Approved Note]: ${noteText}`;
            handleSaveClient({ ...targetClient, notes: updatedNotes });
            setActiveTab('clients');
          }
        }}
        onApproveTaskDraft={(approvedDraft: BudPendingDraft) => {
          const td = approvedDraft.taskDraft;
          if (!td) return;
          handleAddTask({
            title: td.title,
            description: td.description,
            assignedTo: td.assignedTo,
            category: 'field_service',
            priority: td.priority,
            dueDate: td.dueDate,
            isCompleted: false,
            createdByName: currentOperatorProfile.name,
          });
          setActiveTab('tasks');
        }}
      />

      {/* Android Native App Center, 4-Phone Version Sync & APK Installer Modal */}
      <AndroidAppHubModal
        isOpen={showAndroidModal}
        onClose={() => {
          setShowAndroidModal(false);
          setAppInstallDismissed(true);
        }}
        activeOperatorId={activeOperatorId}
        onSelectOperator={handleSelectOperator}
        onTriggerFullSync={async () => {
          await pushStateToCloud(quotes, captures, pricingConfig, false);
        }}
        lastSyncedAt={lastSyncedAt}
      />

      {/* Jesse's Easy View Guided Workday Modal */}
      <JesseEasyModeModal
        isOpen={showJesseEasyModal}
        onClose={() => setShowJesseEasyModal(false)}
        onNavigateTab={(tab) => setActiveTab(tab)}
        quotes={quotes}
        clients={clients}
        onOpenVoiceAssistant={() => requestOpenBud({ tab: 'chat', startVoice: true })}
        onOpenInstallApp={() => {
          setAppInstallDismissed(true);
          setShowAndroidModal(true);
        }}
      />

      {/* Field Offline Data Queue & Zero-Data-Loss Outbox Modal */}
      <FieldOfflineQueueModal
        isOpen={showOfflineQueueModal}
        onClose={() => setShowOfflineQueueModal(false)}
        onTriggerFullSync={async () => {
          await pushStateToCloud(quotes, captures, pricingConfig, false);
        }}
      />

      {/* Jen's Paper Invoice Scanner & Office Setup Walkthrough Modal */}
      <JenInvoiceScannerModal
        isOpen={showJenInvoiceModal}
        onClose={() => {
          setShowJenInvoiceModal(false);
          setInvoiceOnboardingDismissed(true);
        }}
        onImportCustomer={handleImportCustomerFromInvoice}
        onClearSampleData={handleClearSampleData}
        existingClientsCount={clients.length}
      />

      {/* 4-Operator Registered Identity & Device Switcher Modal */}
      <OperatorIdentityModal
        isOpen={showOperatorModal}
        onClose={() => setShowOperatorModal(false)}
        activeOperatorId={activeOperatorId}
        onSelectOperator={handleSelectOperator}
        currentAuthUser={authUser}
        onRequireAuthForOperator={(opId, emailHint) => {
          setShowOperatorModal(false);
          setAuthModalPreferredOpId(opId);
          setAuthModalHintEmail(emailHint);
          setShowAuthModal(true);
        }}
        tasks={tasks}
      />

      {/* Google Calendar & Google Docs Workspace Integration Modal */}
      <GoogleWorkspaceCalendarDocsModal
        isOpen={workspaceModalOpen}
        onClose={() => setWorkspaceModalOpen(false)}
        initialTab={workspaceModalTab}
        quotes={quotes}
        clients={clients}
        tasks={tasks}
        preselectedQuote={workspaceModalQuote}
      />

      {/* User Authentication System Modal (Google Workspace & Device Sign-In, Logout & Privacy Guard) */}
      <AuthAccountModal
        isOpen={showAuthModal}
        onClose={() => {
          setShowAuthModal(false);
          setAuthModalHintEmail(null);
          setAuthModalPreferredOpId(null);
        }}
        currentUser={authUser}
        onSelectOperator={(opId) => handleSelectOperator(opId)}
        initialLoginHintEmail={authModalHintEmail}
        initialPreferredOperatorId={authModalPreferredOpId}
      />

      {/* Drew's IT-Only Live Voice, Chat, Security Monitoring, Approval Queue & Gmail Alert Console */}
      <DrewITOpsAgentModal
        isOpen={showDrewITOpsModal}
        onClose={() => setShowDrewITOpsModal(false)}
        authUser={authUser}
        activeOperatorId={activeOperatorId}
        currentTab={activeTab}
        clientCount={clients.length}
        quoteCount={quotes.length}
        taskCount={tasks.length}
        captureCount={captures.length}
        onSelectOperator={(opId) => handleSelectOperator(opId)}
        onExecuteClientEffect={(effect) => {
          if (effect.type === 'refresh_cloud_sync') {
            pullStateFromCloud(false);
          } else if (effect.type === 'clear_stale_offline_queue') {
            offlineQueue.clearAll();
          } else if (effect.type === 'toggle_auth_gate') {
            const enable = Boolean(effect.payload?.requireAuthGate ?? true);
            redbudAuth.setAuthGateRequired(enable);
          }
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <VoiceGuidanceProvider>
      <ApopkaWeatherProvider>
        <AppContent />
      </ApopkaWeatherProvider>
    </VoiceGuidanceProvider>
  );
}
