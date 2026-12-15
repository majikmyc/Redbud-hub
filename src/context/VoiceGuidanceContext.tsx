import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AcreageMeasurementResult, BudPendingDraft, NavigationTab } from '../types';

export type ScreenGuideKey =
  | NavigationTab
  | 'routeOptimizer'
  | 'pricingManager'
  | 'doorHanger'
  | 'reports';

export interface InterruptionEvent {
  timestamp: number;
  reason: string;
}

export interface ConversationTurn {
  id: string;
  sender: 'user' | 'bud';
  senderLabel?: string;
  text: string;
  spokenText?: string;
  timestamp: string;
  createdAt: number;
  interrupted?: boolean;
  appAction?: string;
  actionTarget?: string;
  topicTag?: string;
}

export interface ConversationStateSummary {
  activeTopic: string | null;
  lastCheckedEntity: string | null;
  coveredIntents: string[];
  turnCount: number;
  contextWindowSize: number;
}

export interface FinalizedVoiceUtterance {
  seq: number;
  text: string;
  timestamp: number;
}

export type VoiceCommandType =
  | 'CREATE_NEW_QUOTE'
  | 'ADD_NOTE_TO_CLIENT'
  | 'NAVIGATE_TAB'
  | 'OPEN_CALENDAR'
  | 'OPEN_DOCS'
  | 'SLEEP_DUPLEX'
  | 'STOP_LISTENING';

export interface VoiceCommandPayload {
  id: string;
  type: VoiceCommandType;
  rawText: string;
  clientName?: string;
  noteText?: string;
  targetTab?: NavigationTab;
  timestamp: number;
}

export interface ExecutedVoiceCommand {
  id: string;
  type: VoiceCommandType;
  summary: string;
  rawText: string;
  timestamp: string;
}

export interface ContextWindowPayload {
  recentTurns: Array<{
    sender: 'user' | 'bud';
    text: string;
    spokenText?: string;
    topicTag?: string;
  }>;
  recentBudSpokenTexts: string[];
  summary: ConversationStateSummary;
}

export interface OpenBudDraftRequest {
  instruction: string;
  glassesContext?: {
    measuredAcres?: number;
    lotSqFt?: number;
    perimeterFeet?: number;
    measurementSource?: string;
    ocrGateCode?: string;
    ocrAddress?: string;
    dictatedNotes?: string;
    activeTag?: string;
    captureCount?: number;
    measurement?: AcreageMeasurementResult;
  };
}

export interface OpenBudOptions {
  tab?: 'live' | 'chat' | 'tools' | 'help';
  prompt?: string;
  walkthroughTopic?: 'quote' | 'calendar' | 'docs' | 'gmail' | 'map' | 'offline' | 'auth';
  startVoice?: boolean;
  startLiveVoice?: boolean;
  draftRequest?: OpenBudDraftRequest;
  pendingDraft?: BudPendingDraft;
}

export function dispatchOpenBud(options: OpenBudOptions = {}): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<OpenBudOptions>('redbud-open-bud', { detail: options }));
  }
}

export type BudTtsEngine = 'gemini-neural-lite' | 'gemini-neural-hd' | 'system-tts';
export type BudNeuralVoiceName = 'Puck' | 'Zephyr' | 'Kore' | 'Charon' | 'Fenrir' | 'Aoede';
export type BudTtsStylePreset = 'friendly_copilot' | 'crisp_dispatch' | 'calm_guide';

export interface SystemTtsVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  isDefault: boolean;
  qualityScore: number;
}

export interface VoiceGuidanceContextValue {
  isSpeaking: boolean;
  isPaused: boolean;
  voiceEnabled: boolean;
  speechRate: number;
  speechPitch: number;
  setSpeechPitch: (pitch: number) => void;
  // Configurable TTS Voice Engine & System TTS Availability
  ttsEngine: BudTtsEngine;
  setTtsEngine: (engine: BudTtsEngine) => void;
  neuralVoiceName: BudNeuralVoiceName;
  setNeuralVoiceName: (voice: BudNeuralVoiceName) => void;
  ttsStylePreset: BudTtsStylePreset;
  setTtsStylePreset: (preset: BudTtsStylePreset) => void;
  systemVoiceURI: string;
  setSystemVoiceURI: (uri: string) => void;
  availableSystemVoices: SystemTtsVoiceOption[];
  refreshSystemVoices: () => void;
  lastTtsActiveSource: string;
  currentTranscript: string;
  activeScreenGuide: ScreenGuideKey | null;
  duplexActive: boolean;
  isListening: boolean;
  userSpeechTranscript: string;
  finalizedUtterance: FinalizedVoiceUtterance | null;
  consumeFinalizedUtterance: (seq: number) => void;
  lastInterruption: InterruptionEvent | null;
  // Wake Word ("Hey Bud" when app is open & active only) & Command Mode
  wakeWordEnabled: boolean;
  setWakeWordEnabled: (enabled: boolean) => void;
  isAppForegroundActive: boolean;
  lastWakeWordDetectedAt: number | null;
  commandModeEnabled: boolean;
  setCommandModeEnabled: (enabled: boolean) => void;
  pendingVoiceCommand: VoiceCommandPayload | null;
  consumeVoiceCommand: (id: string) => void;
  recordExecutedCommand: (cmd: ExecutedVoiceCommand) => void;
  lastExecutedCommand: ExecutedVoiceCommand | null;
  triggerVoiceCommand: (rawText: string) => boolean;
  // Conversation History Buffer & Context Window Management
  conversationHistory: ConversationTurn[];
  conversationSummary: ConversationStateSummary;
  appendConversationTurn: (
    turn: Omit<ConversationTurn, 'id' | 'timestamp' | 'createdAt'>
  ) => ConversationTurn;
  clearConversationHistory: (operatorShortName?: string, roleLabel?: string) => void;
  getContextWindowPayload: (maxTurns?: number) => ContextWindowPayload;
  isDuplicateBudResponse: (candidateText: string) => boolean;
  ensureNonRepetitiveSpoken: (candidateSpoken: string, fallbackText?: string) => string;
  // Assistant & Indicator Visibility Toggles
  budVisible: boolean;
  setBudVisible: (visible: boolean) => void;
  indicatorVisible: boolean;
  setIndicatorVisible: (visible: boolean) => void;
  // One-Time Action Auto-Hide Tracking
  completedWalkthroughs: Record<string, boolean>;
  markWalkthroughCompleted: (key: string) => void;
  isWalkthroughVisible: (key: ScreenGuideKey | string) => boolean;
  appInstallDismissed: boolean;
  setAppInstallDismissed: (dismissed: boolean) => void;
  invoiceOnboardingDismissed: boolean;
  setInvoiceOnboardingDismissed: (dismissed: boolean) => void;
  settingsWizardCompleted: boolean;
  setSettingsWizardCompleted: (completed: boolean) => void;
  resetOneTimeActions: () => void;
  speak: (text: string, options?: { rate?: number; onEnd?: () => void; allowRepeat?: boolean }) => void;
  stop: () => void;
  stopListening: (options?: { silent?: boolean; reason?: string; dismissPanel?: boolean }) => void;
  interrupt: (reason?: string) => void;
  pause: () => void;
  resume: () => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setSpeechRate: (rate: number) => void;
  setDuplexActive: (active: boolean) => void;
  clearUserSpeechTranscript: () => void;
  walkthroughScreen: (screenKey: ScreenGuideKey) => void;
  explainButton: (buttonName: string, explanation: string) => void;
  requestOpenBud: (options?: OpenBudOptions) => void;
}

const SCREEN_WALKTHROUGH_SCRIPTS: Record<ScreenGuideKey, string> = {
  glasses:
    "You are in the Glossia V06 Smart Glasses Viewport. On the left is your live camera feed. Tap 'Snap Yard Photo' or press the right temple button to capture turf, shrubs, or tree conditions. Below that, select quick tags like 'Overgrown Bahia', '90 Degree Concrete Edging', or 'Palm Trimming'. When you're done inspecting the property, tap 'Send Tagged Captures to Quote Builder' to automatically load your photos and voice notes into a new customer estimate.",

  quote:
    "You are in the Quote Builder. Step 1 selects your customer and route day. Step 2 configures turf type—St. Augustine Floratam, Bahia, or Zoysia—and lot square footage. Step 3 includes your service checklist: toggle 90-degree steel blade edging, Roundup weed spraying for driveway cracks, hedge and minor tree trimming strictly with extension ladders, and bed cleanups. Step 4 applies your 10% Military or Senior Citizen discounts. You can tap 'Printable Estimate' to preview the official Vistaprint door hanger with cut-out hole and slit, or have the customer sign directly on your mobile screen.",

  hub:
    "You are in the RedBud Route and Dispatch Hub. At the top, view your confirmed monthly recurring revenue and route days. Use the green 'Route Optimizer' button to calculate the most efficient driving order starting from the RedBud Central Depot. You can click any quote's status button to advance it from Pending to Scheduled or Approved, or tap 'Send SMS' to follow up with the homeowner.",

  reports:
    "You are in the RedBud Business Reports and Analytics Studio. The Monthly Revenue area chart illustrates historical and projected recurring revenue, factoring in Central Florida wet and dry seasonal growth. The Service Demand breakdown highlights your highest margin add-ons, including Roundup weed spraying, hedge and minor tree trimming, and 90-degree concrete edging. The Customer Growth and Route Density trends show your client acquisition rate across Apopka neighborhoods like Rock Springs Ridge and Wekiva Run.",

  sync:
    "You are in Cloud Sync. It backs up all quotes, photos, pricing rules, and signatures to your built-in local database and optionally mirrors them into your Google Sheet via Google Apps Script.",

  routeOptimizer:
    "This is the RedBud Route Optimizer. Using the Traveling Salesperson algorithm with 2-Opt refinement, it calculates the shortest driving path between all scheduled addresses for the day, starting and finishing at the RedBud Central Depot on Park Avenue. It saves fuel and driving time. You can use the up and down arrows on any stop to manually adjust the order, tap 'Open in Google Maps' to load turn-by-turn navigation directly into your truck's Android Auto or phone, or tap 'Lock In Order' to update the Dispatch Hub schedule.",

  pricingManager:
    "You are in the Pricing and Discounts Manager. Here you can adjust base mowing prices for small, standard, large, and estate lots, customize add-on prices for Roundup weed spraying, hedge trimming, and cleanups, and manage your 10% Military, 10% Senior, and neighbor density discounts.",

  clients:
    "You are in the RedBud Clients Management Center. Here you can track customer lifetime value, inspect complete service and billing history, and view gate codes, turf types, and preferred route days. Tap 'Assign New Quote' on any customer card to immediately open the Quote Builder pre-populated with their property details, lot size, and applicable military or senior discounts.",

  marketing:
    "You are in the Social Ads and Growth Launchpad. Here you can view pre-written ad campaigns for Facebook, Nextdoor, Google Local Services, and TikTok, staged for when you are ready to scale without paying a dime upfront. Check your customer lead source attribution table to see how door hangers and Nextdoor recommendations are performing with lowest customer acquisition costs.",

  doorHanger:
    "You are in the Door Hanger Studio. This displays the authentic RedBud door hanger template with the doorknob cutout hole and slit, featuring your ruby redbud tree logo, contact details, and itemized service checklist.",

  tasks:
    "You are in the RedBud Team & Tasks Hub. Here you can see your prioritized tasks—such as Marcus Vance's quote follow-up for Jesse, Patricia Holbrook's invoice reconciliation for Jen, or IT system audits for Drew. Tap 'Partner Boards' to see what your teammate is working on without cluttering your screen, set due dates and reminders, or message each other in the quiet on-demand team chat.",
};

const VoiceGuidanceContext = createContext<VoiceGuidanceContextValue | undefined>(
  undefined
);

const LOCAL_STORAGE_VOICE_KEY = 'REDBUD_VOICE_GUIDANCE_ENABLED';
const LOCAL_STORAGE_DUPLEX_KEY = 'REDBUD_DUPLEX_VOICE_ENABLED';
const LOCAL_STORAGE_WAKE_WORD_KEY = 'REDBUD_WAKE_WORD_ENABLED_V1';
const LOCAL_STORAGE_COMMAND_MODE_KEY = 'REDBUD_COMMAND_MODE_ENABLED_V1';
const LOCAL_STORAGE_BUD_VISIBLE_KEY = 'REDBUD_BUD_VISIBLE_V1';
const LOCAL_STORAGE_INDICATOR_VISIBLE_KEY = 'REDBUD_INDICATOR_VISIBLE_V1';
const LOCAL_STORAGE_ONE_TIME_ACTIONS_KEY = 'REDBUD_ONE_TIME_ACTIONS_V1';
const LOCAL_STORAGE_TTS_ENGINE_KEY = 'REDBUD_TTS_ENGINE_V1';
const LOCAL_STORAGE_NEURAL_VOICE_KEY = 'REDBUD_NEURAL_VOICE_V1';
const LOCAL_STORAGE_TTS_STYLE_KEY = 'REDBUD_TTS_STYLE_PRESET_V1';
const LOCAL_STORAGE_SYSTEM_VOICE_URI_KEY = 'REDBUD_SYSTEM_VOICE_URI_V1';
const LOCAL_STORAGE_SPEECH_RATE_KEY = 'REDBUD_SPEECH_RATE_V1';
const LOCAL_STORAGE_SPEECH_PITCH_KEY = 'REDBUD_SPEECH_PITCH_V1';
const SESSION_STORAGE_CONV_BUFFER_KEY = 'REDBUD_CONVERSATION_BUFFER_V2';

// Maximum turns retained in the ring buffer & sliding context window sent to the model
const MAX_HISTORY_BUFFER_SIZE = 32;
const DEFAULT_CONTEXT_WINDOW_TURNS = 14;

interface OneTimeActionsState {
  completedWalkthroughs: Record<string, boolean>;
  appInstallDismissed: boolean;
  invoiceOnboardingDismissed: boolean;
  settingsWizardCompleted: boolean;
}

const DEFAULT_ONE_TIME_STATE: OneTimeActionsState = {
  completedWalkthroughs: {},
  appInstallDismissed: false,
  invoiceOnboardingDismissed: false,
  settingsWizardCompleted: false,
};

function normalizeForComparison(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[*#_`~[\]()]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractContentWords(text: string): string[] {
  const stopWords = new Set([
    'the', 'and', 'for', 'you', 'your', 'are', 'with', 'that', 'this', 'have',
    'from', 'right', 'now', 'hey', 'jesse', 'jen', 'drew', 'bud', 'can', 'want',
    'would', 'like', 'let', 'me', 'to', 'in', 'on', 'at', 'of', 'is', 'it',
  ]);
  return normalizeForComparison(text)
    .split(' ')
    .filter((w) => w.length > 2 && !stopWords.has(w));
}

function computeTokenSimilarity(a: string, b: string): number {
  const normA = normalizeForComparison(a);
  const normB = normalizeForComparison(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.length > 24 && normB.includes(normA)) return 0.92;
  if (normB.length > 24 && normA.includes(normB)) return 0.92;

  const wordsA = extractContentWords(a);
  const wordsB = extractContentWords(b);
  if (wordsA.length === 0 || wordsB.length === 0) return 0;

  const setB = new Set(wordsB);
  let matches = 0;
  for (const w of wordsA) {
    if (setB.has(w)) matches++;
  }
  return matches / Math.max(wordsA.length, wordsB.length);
}

const KNOWN_CLIENT_NAMES = [
  'Marcus Vance',
  'Patricia Holbrook',
  'Evelyn Mercer',
  'Carlos Mendoza',
  'Robert Chen',
  'Sarah Jenkins',
];

function inferTopicAndEntity(text: string): { topic: string | null; entity: string | null } {
  const lower = text.toLowerCase();
  let entity: string | null = null;
  for (const fullName of KNOWN_CLIENT_NAMES) {
    const parts = fullName.toLowerCase().split(' ');
    if (lower.includes(fullName.toLowerCase()) || parts.some((p) => p.length > 3 && lower.includes(p))) {
      entity = fullName;
      break;
    }
  }

  let topic: string | null = null;
  if (lower.includes('calendar') || lower.includes('schedule')) topic = 'google_calendar';
  else if (lower.includes('doc') || lower.includes('agreement') || lower.includes('contract')) topic = 'google_docs';
  else if (lower.includes('gmail') || lower.includes('invoice') || lower.includes('owe') || lower.includes('balance')) topic = 'billing_invoicing';
  else if (lower.includes('quote') || lower.includes('estimate') || lower.includes('price')) topic = 'quote_builder';
  else if (lower.includes('route') || lower.includes('stop') || lower.includes('gate')) topic = 'route_dispatch';
  else if (lower.includes('task') || lower.includes('todo') || lower.includes('pending')) topic = 'team_tasks';

  return { topic, entity };
}

/**
 * Detects "Hey Bud" wake word at the start or inside an utterance.
 * Returns { matched: boolean, trailingText: string }
 */
function parseWakeWord(rawText: string): { matched: boolean; trailingText: string } {
  const cleaned = rawText.trim();
  // Match "Hey Bud", "Hi Bud", "Okay Bud", "OK Bud", "Yo Bud" (including common speech-to-text homophones like "hey butt" / "hey buddy")
  const wakeRegex = /^(?:hey|hi|okay|ok|yo)\s+(?:bud|buddy)\b[,.:;!\s-]*(.*)$/i;
  const match = cleaned.match(wakeRegex);
  if (match) {
    return {
      matched: true,
      trailingText: (match[1] || '').trim(),
    };
  }
  // Also match if "hey bud" appears inside a short phrase
  const inlineRegex = /\b(?:hey|hi|okay|ok)\s+(?:bud|buddy)\b[,.:;!\s-]*(.*)$/i;
  const inlineMatch = cleaned.match(inlineRegex);
  if (inlineMatch) {
    return {
      matched: true,
      trailingText: (inlineMatch[1] || '').trim(),
    };
  }
  return { matched: false, trailingText: cleaned };
}

/**
 * Detects explicit "Stop listening", "Shut up", "Go away", "Stop talking", and mic-off voice commands.
 */
export function isStopListeningPhrase(rawText: string): boolean {
  const cleaned = rawText
    .trim()
    .toLowerCase()
    .replace(/^[,.!?-]+|[,.!?-]+$/g, '')
    .trim();
  if (!cleaned) return false;
  if (
    /\b(?:shut\s+up|go\s+away|stop\s+talking|stop\s+listening|quit\s+talking|quit\s+listening|stop\s+speaking|be\s+quiet|leave\s+me\s+alone)\b/i.test(
      cleaned
    )
  ) {
    return true;
  }
  return /^(?:(?:hey|ok|okay|please)\s+)?(?:bud\s+)?(?:pause\s+listening|hush(?:\s+up)?|quiet\s+down|shut\s+it|dismiss(?:\s+bud)?|hide\s+bud|voice\s+mode\s+off|turn\s+off\s+(?:the\s+)?(?:mic|microphone|listening|voice(?:\s+mode)?)|mute\s+(?:the\s+)?(?:mic|microphone|voice)|disable\s+(?:the\s+)?(?:mic|microphone|listening|voice)|stop\s+(?:the\s+)?(?:mic|microphone|voice))(?:\s+(?:bud|buddy|now|please))?$/i.test(
    cleaned
  );
}

/**
 * Parses direct field operator Voice Commands in Command Mode:
 * - "Create new quote" / "Create a new quote [for <client>]" / "Start new quote"
 * - "Add note to client [<client>]: <note>" / "Add note to <client> <note>" / "Add note to client"
 * - "Stop listening" / "Shut up" / "Go away" / "Stop talking" / "Mute mic"
 * - Direct navigation & modal commands
 */
function parseDirectVoiceCommand(
  rawText: string,
  fallbackEntity?: string | null
): VoiceCommandPayload | null {
  const cleaned = rawText.trim().replace(/^[,.!?-]+|[,.!?-]+$/g, '').trim();
  const lower = cleaned.toLowerCase();
  const now = Date.now();
  const makeId = (prefix: string) => `${prefix}-${now}-${Math.random().toString(36).slice(2, 6)}`;

  // 0. "Stop listening" / "Mute mic" / "Turn off mic"
  if (isStopListeningPhrase(cleaned)) {
    return {
      id: makeId('cmd-stop-listen'),
      type: 'STOP_LISTENING',
      rawText: cleaned,
      timestamp: now,
    };
  }

  // 1. "Create new quote" / "Start new quote" / "New yard quote" / "Create a new quote for [Client]"
  const createQuoteRegex =
    /^(?:please\s+)?(?:create|start|make|open|begin|build)\s+(?:a\s+)?(?:new\s+)?(?:yard\s+|lawn\s+|customer\s+)?(?:quote|estimate)(?:\s+(?:for|on|at)\s+(.+))?$/i;
  const shortNewQuoteRegex = /^(?:new\s+(?:yard\s+|lawn\s+)?(?:quote|estimate))(?:\s+(?:for|on)\s+(.+))?$/i;

  const quoteMatch = cleaned.match(createQuoteRegex) || cleaned.match(shortNewQuoteRegex);
  if (quoteMatch || lower.includes('create new quote') || lower.includes('create a new quote') || lower.includes('start new quote')) {
    let targetClient = (quoteMatch?.[1] || '').trim();
    if (!targetClient && lower.includes(' for ')) {
      targetClient = cleaned.split(/\s+for\s+/i)[1]?.trim() || '';
    }
    return {
      id: makeId('cmd-quote'),
      type: 'CREATE_NEW_QUOTE',
      rawText: cleaned,
      clientName: targetClient || undefined,
      targetTab: 'quote',
      timestamp: now,
    };
  }

  // 2. "Add note to client" / "Add a note to client [Name]: [Note]" / "Add note to [Client Name] [Note]"
  const addNoteExplicitClientRegex =
    /^(?:please\s+)?(?:add|log|save|write|append)\s+(?:a\s+)?(?:field\s+)?note\s+(?:to|for|on)\s+(?:client|customer)\s+(.+)$/i;
  const addNoteBareRegex =
    /^(?:please\s+)?(?:add|log|save|write|append)\s+(?:a\s+)?(?:field\s+)?note\s+(?:to|for|on)\s+(?:client|customer)$/i;
  const addNoteNamedRegex =
    /^(?:please\s+)?(?:add|log|save|write|append)\s+(?:a\s+)?(?:field\s+)?note\s+(?:to|for|on)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)(?:[:,-]|\s+that|\s+saying|\s+)(.+)$/i;

  if (addNoteBareRegex.test(cleaned)) {
    return {
      id: makeId('cmd-note'),
      type: 'ADD_NOTE_TO_CLIENT',
      rawText: cleaned,
      clientName: fallbackEntity || undefined,
      noteText: 'Field walkthrough completed — checked gate & turf conditions.',
      targetTab: 'clients',
      timestamp: now,
    };
  }

  const explicitClientMatch = cleaned.match(addNoteExplicitClientRegex);
  if (explicitClientMatch) {
    const remainder = explicitClientMatch[1].trim();
    // Check if remainder starts with a known client name
    let matchedClientName: string | undefined;
    let extractedNote = remainder;

    for (const known of KNOWN_CLIENT_NAMES) {
      const parts = known.toLowerCase().split(' ');
      const remLower = remainder.toLowerCase();
      if (remLower.startsWith(known.toLowerCase())) {
        matchedClientName = known;
        extractedNote = remainder.slice(known.length).replace(/^[:,-\s]+/, '').trim();
        break;
      } else if (remLower.startsWith(parts[0])) {
        matchedClientName = known;
        extractedNote = remainder.slice(parts[0].length).replace(/^[:,-\s]+/, '').trim();
        break;
      } else if (parts[1] && remLower.startsWith(parts[1])) {
        matchedClientName = known;
        extractedNote = remainder.slice(parts[1].length).replace(/^[:,-\s]+/, '').trim();
        break;
      }
    }

    // Also handle "colon" or "saying" or "that" split if a custom client name was used
    if (!matchedClientName) {
      const splitByKeyword = remainder.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*(?::|-|that|saying)\s*(.+)$/i);
      if (splitByKeyword) {
        matchedClientName = splitByKeyword[1].trim();
        extractedNote = splitByKeyword[2].trim();
      } else if (fallbackEntity) {
        matchedClientName = fallbackEntity;
        extractedNote = remainder.replace(/^[:,-\s]+/, '').trim();
      }
    }

    return {
      id: makeId('cmd-note'),
      type: 'ADD_NOTE_TO_CLIENT',
      rawText: cleaned,
      clientName: matchedClientName || fallbackEntity || undefined,
      noteText: extractedNote || 'Field operator voice note added.',
      targetTab: 'clients',
      timestamp: now,
    };
  }

  const namedMatch = cleaned.match(addNoteNamedRegex);
  if (namedMatch) {
    const candidateName = namedMatch[1].trim();
    const candidateNote = namedMatch[2].trim();
    return {
      id: makeId('cmd-note'),
      type: 'ADD_NOTE_TO_CLIENT',
      rawText: cleaned,
      clientName: candidateName,
      noteText: candidateNote || 'Field operator voice note added.',
      targetTab: 'clients',
      timestamp: now,
    };
  }

  if (lower.startsWith('add note to client') || lower.startsWith('add a note to client')) {
    const afterPrefix = cleaned
      .replace(/^(?:add|log)\s+(?:a\s+)?note\s+to\s+client[:\s-]*/i, '')
      .trim();
    return {
      id: makeId('cmd-note'),
      type: 'ADD_NOTE_TO_CLIENT',
      rawText: cleaned,
      clientName: fallbackEntity || undefined,
      noteText: afterPrefix || 'Field inspection note logged via Voice Command Mode.',
      targetTab: 'clients',
      timestamp: now,
    };
  }

  // 3. Direct Navigation & Modal Voice Commands
  if (/^(?:open|go to|show)\s+(?:google\s+)?calendar$/i.test(cleaned)) {
    return {
      id: makeId('cmd-cal'),
      type: 'OPEN_CALENDAR',
      rawText: cleaned,
      timestamp: now,
    };
  }

  if (/^(?:open|go to|show)\s+(?:google\s+)?docs(?:\s+agreements?)?$/i.test(cleaned)) {
    return {
      id: makeId('cmd-docs'),
      type: 'OPEN_DOCS',
      rawText: cleaned,
      timestamp: now,
    };
  }

  if (/^(?:open|go to|show)\s+(?:today'?s\s+)?(?:route|dispatch|schedule|dispatch hub)$/i.test(cleaned)) {
    return {
      id: makeId('cmd-nav'),
      type: 'NAVIGATE_TAB',
      rawText: cleaned,
      targetTab: 'hub',
      timestamp: now,
    };
  }

  if (/^(?:open|go to|show)\s+(?:clients|customer list|billing|balances)$/i.test(cleaned)) {
    return {
      id: makeId('cmd-nav'),
      type: 'NAVIGATE_TAB',
      rawText: cleaned,
      targetTab: 'clients',
      timestamp: now,
    };
  }

  if (/^(?:open|go to|show)\s+(?:smart\s+)?(?:glasses|yard camera|camera)$/i.test(cleaned)) {
    return {
      id: makeId('cmd-nav'),
      type: 'NAVIGATE_TAB',
      rawText: cleaned,
      targetTab: 'glasses',
      timestamp: now,
    };
  }

  if (/^(?:open|go to|show)\s+(?:team\s+)?(?:tasks|to do list)$/i.test(cleaned)) {
    return {
      id: makeId('cmd-nav'),
      type: 'NAVIGATE_TAB',
      rawText: cleaned,
      targetTab: 'tasks',
      timestamp: now,
    };
  }

  if (/^(?:go to sleep|sleep mode|exit duplex|standby mode|stop duplex)$/i.test(cleaned)) {
    return {
      id: makeId('cmd-sleep'),
      type: 'SLEEP_DUPLEX',
      rawText: cleaned,
      timestamp: now,
    };
  }

  return null;
}

function normalizeCleanFirstCallName(rawName = 'Jesse'): 'Jesse' | 'Jen' | 'Drew' {
  const lower = String(rawName || '').toLowerCase();
  if (lower.includes('drew') || lower.includes('andrew') || lower.includes('alexander') || lower.includes('it')) {
    return 'Drew';
  }
  if (lower.includes('jen') || lower.includes('jennifer') || lower.includes('office')) {
    return 'Jen';
  }
  return 'Jesse';
}

function createInitialGreetingTurn(operatorShortName = 'Jesse', roleLabel = 'Field Crew'): ConversationTurn {
  const callName = normalizeCleanFirstCallName(operatorShortName);
  const spoken = `Hey ${callName}! Voice mode starts off by default—tap my leaf avatar or click Live Voice whenever you're ready to talk.`;
  return {
    id: 'bud-init',
    sender: 'bud',
    text: `Hey ${callName}! I'm synced live with your ${roleLabel} workspace.\n• **Voice Mode Starts Off**: My microphone stays off at startup. Tap my leaf avatar, click **Live Voice**, or enable **"Hey Bud" Wake** whenever you want hands-free voice.\n• **Command Mode**: When listening is turned on, say **"Create new quote"** or **"Add note to client [Name] [Note]"** to trigger direct actions!`,
    spokenText: spoken,
    timestamp: 'Live',
    createdAt: Date.now(),
    topicTag: 'greeting',
  };
}

export const VoiceGuidanceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceEnabled, setVoiceEnabledState] = useState(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_VOICE_KEY);
      return stored !== null ? stored === 'true' : true;
    } catch {
      return true;
    }
  });

  // Always start with Duplex and Wake Word OFF on app startup so Bud never starts automatically listening
  const [duplexActive, setDuplexActiveState] = useState<boolean>(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_DUPLEX_KEY, 'false');
    } catch {
      // ignore
    }
    return false;
  });

  const [wakeWordEnabled, setWakeWordEnabledState] = useState<boolean>(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_WAKE_WORD_KEY, 'false');
    } catch {
      // ignore
    }
    return false;
  });

  // Command Mode enabled by default for field operators
  const [commandModeEnabled, setCommandModeEnabledState] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_COMMAND_MODE_KEY);
      return stored !== null ? stored === 'true' : true;
    } catch {
      return true;
    }
  });

  // Track whether the app is currently open and active in the foreground
  const [isAppForegroundActive, setIsAppForegroundActive] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
  );
  const isAppForegroundActiveRef = useRef<boolean>(isAppForegroundActive);
  isAppForegroundActiveRef.current = isAppForegroundActive;

  useEffect(() => {
    const updateVisibility = () => {
      const visible = document.visibilityState === 'visible';
      isAppForegroundActiveRef.current = visible;
      setIsAppForegroundActive(visible);
    };
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        isAppForegroundActiveRef.current = true;
        setIsAppForegroundActive(true);
      }
    };

    document.addEventListener('visibilitychange', updateVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pageshow', updateVisibility);
    window.addEventListener('pagehide', updateVisibility);

    return () => {
      document.removeEventListener('visibilitychange', updateVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pageshow', updateVisibility);
      window.removeEventListener('pagehide', updateVisibility);
    };
  }, []);

  const [lastWakeWordDetectedAt, setLastWakeWordDetectedAt] = useState<number | null>(null);
  const [pendingVoiceCommand, setPendingVoiceCommand] = useState<VoiceCommandPayload | null>(null);
  const [lastExecutedCommand, setLastExecutedCommand] = useState<ExecutedVoiceCommand | null>(null);

  // Conversation History Ring Buffer (persisted in sessionStorage to survive component remounts)
  const [conversationHistory, setConversationHistory] = useState<ConversationTurn[]>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_CONV_BUFFER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(-MAX_HISTORY_BUFFER_SIZE);
        }
      }
    } catch {
      // ignore
    }
    return [createInitialGreetingTurn()];
  });

  const conversationHistoryRef = useRef<ConversationTurn[]>(conversationHistory);
  conversationHistoryRef.current = conversationHistory;

  useEffect(() => {
    try {
      sessionStorage.setItem(
        SESSION_STORAGE_CONV_BUFFER_KEY,
        JSON.stringify(conversationHistory.slice(-MAX_HISTORY_BUFFER_SIZE))
      );
    } catch {
      // ignore
    }
  }, [conversationHistory]);

  // Compute live ConversationStateSummary from the history buffer
  const conversationSummary = useMemo<ConversationStateSummary>(() => {
    let activeTopic: string | null = null;
    let lastCheckedEntity: string | null = null;
    const intentsSet = new Set<string>();

    for (const turn of conversationHistory) {
      const { topic, entity } = inferTopicAndEntity(turn.text);
      if (topic) {
        activeTopic = topic;
        intentsSet.add(topic);
      }
      if (turn.topicTag && turn.topicTag !== 'greeting') {
        activeTopic = turn.topicTag;
        intentsSet.add(turn.topicTag);
      }
      if (entity) {
        lastCheckedEntity = entity;
      }
      if (turn.actionTarget) {
        lastCheckedEntity = turn.actionTarget;
      }
    }

    return {
      activeTopic,
      lastCheckedEntity,
      coveredIntents: Array.from(intentsSet).slice(-8),
      turnCount: conversationHistory.length,
      contextWindowSize: Math.min(conversationHistory.length, DEFAULT_CONTEXT_WINDOW_TURNS),
    };
  }, [conversationHistory]);

  const conversationSummaryRef = useRef<ConversationStateSummary>(conversationSummary);
  conversationSummaryRef.current = conversationSummary;

  const appendConversationTurn = useCallback(
    (turnInput: Omit<ConversationTurn, 'id' | 'timestamp' | 'createdAt'>): ConversationTurn => {
      const now = Date.now();
      const timeLabel = new Date(now).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const inferred = inferTopicAndEntity(turnInput.text);
      const newTurn: ConversationTurn = {
        ...turnInput,
        id: `${turnInput.sender}-${now}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: timeLabel,
        createdAt: now,
        topicTag: turnInput.topicTag || inferred.topic || undefined,
      };

      setConversationHistory((prev) => {
        const last = prev[prev.length - 1];
        if (
          last &&
          last.sender === newTurn.sender &&
          now - last.createdAt < 1500 &&
          normalizeForComparison(last.text) === normalizeForComparison(newTurn.text)
        ) {
          return prev;
        }
        const next = [...prev, newTurn];
        if (next.length > MAX_HISTORY_BUFFER_SIZE) {
          return next.slice(next.length - MAX_HISTORY_BUFFER_SIZE);
        }
        return next;
      });

      return newTurn;
    },
    []
  );

  const clearConversationHistory = useCallback(
    (operatorShortName = 'Jesse', roleLabel = 'Field Crew') => {
      const initial = [createInitialGreetingTurn(operatorShortName, roleLabel)];
      setConversationHistory(initial);
      recentSpokenRingRef.current = [];
      try {
        sessionStorage.setItem(SESSION_STORAGE_CONV_BUFFER_KEY, JSON.stringify(initial));
      } catch {
        // ignore
      }
    },
    []
  );

  const isDuplicateBudResponse = useCallback((candidateText: string): boolean => {
    if (!candidateText || candidateText.trim().length < 12) return false;
    const recentBudTurns = conversationHistoryRef.current
      .filter((t) => t.sender === 'bud')
      .slice(-6);

    for (const pastTurn of recentBudTurns) {
      const pastSpoken = pastTurn.spokenText || pastTurn.text;
      if (computeTokenSimilarity(candidateText, pastSpoken) >= 0.72) {
        return true;
      }
    }
    for (const recentSpoken of recentSpokenRingRef.current.slice(-5)) {
      if (computeTokenSimilarity(candidateText, recentSpoken) >= 0.72) {
        return true;
      }
    }
    return false;
  }, []);

  const ensureNonRepetitiveSpoken = useCallback(
    (candidateSpoken: string, fallbackText?: string): string => {
      const cleaned = (candidateSpoken || fallbackText || '').replace(/[*#_`]/g, '').trim();
      if (!cleaned) return "I'm listening—what should we check next?";

      if (!isDuplicateBudResponse(cleaned)) {
        return cleaned;
      }

      const summary = conversationSummary;
      const entityHint = summary.lastCheckedEntity
        ? `for ${summary.lastCheckedEntity}`
        : 'on your board';
      const progressionVariations = [
        `Got it. Since we just covered that ${entityHint}, would you like me to open the screen directly, check a different customer, or move to the next step?`,
        `Ready when you are! Tell me a specific customer name to pull up their gate code and balance, or say "Create new quote" or "Add note to client".`,
        `I'm with you. What's the next detail you want me to check ${entityHint}—pricing, Google Calendar scheduling, or sending a Gmail invoice?`,
        `Standing by! Give me a customer name, say "Create new quote", or ask for a step-by-step walkthrough.`,
      ];

      for (const variant of progressionVariations) {
        if (!isDuplicateBudResponse(variant)) {
          return variant;
        }
      }
      return progressionVariations[Date.now() % progressionVariations.length];
    },
    [conversationSummary, isDuplicateBudResponse]
  );

  const getContextWindowPayload = useCallback(
    (maxTurns = DEFAULT_CONTEXT_WINDOW_TURNS): ContextWindowPayload => {
      const history = conversationHistoryRef.current;
      const sliced = history.slice(-maxTurns);
      const recentBudSpokenTexts = history
        .filter((t) => t.sender === 'bud')
        .slice(-6)
        .map((t) => (t.spokenText || t.text).slice(0, 220));

      return {
        recentTurns: sliced.map((t) => ({
          sender: t.sender,
          text: t.text.slice(0, 380),
          spokenText: t.spokenText ? t.spokenText.slice(0, 220) : undefined,
          topicTag: t.topicTag,
        })),
        recentBudSpokenTexts,
        summary: conversationSummary,
      };
    },
    [conversationSummary]
  );

  // Assistant ("Bud") & Indicator Visibility Toggles
  const [budVisible, setBudVisibleState] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_BUD_VISIBLE_KEY);
      return stored !== null ? stored === 'true' : true;
    } catch {
      return true;
    }
  });

  const [indicatorVisible, setIndicatorVisibleState] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_INDICATOR_VISIBLE_KEY);
      return stored !== null ? stored === 'true' : true;
    } catch {
      return true;
    }
  });

  // One-Time Actions State (Walkthroughs, App Install, Onboarding)
  const [oneTimeState, setOneTimeState] = useState<OneTimeActionsState>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_ONE_TIME_ACTIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          completedWalkthroughs: parsed.completedWalkthroughs || {},
          appInstallDismissed: Boolean(parsed.appInstallDismissed),
          invoiceOnboardingDismissed: Boolean(parsed.invoiceOnboardingDismissed),
          settingsWizardCompleted: Boolean(parsed.settingsWizardCompleted),
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_ONE_TIME_STATE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_ONE_TIME_ACTIONS_KEY, JSON.stringify(oneTimeState));
    } catch {
      // ignore
    }
  }, [oneTimeState]);

  const setBudVisible = useCallback((visible: boolean) => {
    setBudVisibleState(visible);
    try {
      localStorage.setItem(LOCAL_STORAGE_BUD_VISIBLE_KEY, String(visible));
    } catch {
      // ignore
    }
  }, []);

  const setIndicatorVisible = useCallback((visible: boolean) => {
    setIndicatorVisibleState(visible);
    try {
      localStorage.setItem(LOCAL_STORAGE_INDICATOR_VISIBLE_KEY, String(visible));
    } catch {
      // ignore
    }
  }, []);

  const markWalkthroughCompleted = useCallback((key: string) => {
    setOneTimeState((prev) => ({
      ...prev,
      completedWalkthroughs: {
        ...prev.completedWalkthroughs,
        [key]: true,
      },
    }));
  }, []);

  const setAppInstallDismissed = useCallback((dismissed: boolean) => {
    setOneTimeState((prev) => ({
      ...prev,
      appInstallDismissed: dismissed,
    }));
  }, []);

  const setInvoiceOnboardingDismissed = useCallback((dismissed: boolean) => {
    setOneTimeState((prev) => ({
      ...prev,
      invoiceOnboardingDismissed: dismissed,
    }));
  }, []);

  const setSettingsWizardCompleted = useCallback((completed: boolean) => {
    setOneTimeState((prev) => ({
      ...prev,
      settingsWizardCompleted: completed,
    }));
  }, []);

  const resetOneTimeActions = useCallback(() => {
    setOneTimeState(DEFAULT_ONE_TIME_STATE);
  }, []);

  const [isListening, setIsListening] = useState(false);
  const [userSpeechTranscript, setUserSpeechTranscript] = useState<string>('');
  const [finalizedUtterance, setFinalizedUtterance] = useState<FinalizedVoiceUtterance | null>(
    null
  );
  const [lastInterruption, setLastInterruption] = useState<InterruptionEvent | null>(null);
  const [speechRate, setSpeechRateState] = useState<number>(() => {
    try {
      const saved = parseFloat(localStorage.getItem(LOCAL_STORAGE_SPEECH_RATE_KEY) || '');
      if (!Number.isNaN(saved) && saved >= 0.65 && saved <= 1.6) return saved;
    } catch {
      // ignore
    }
    return 1.0;
  });
  const [speechPitch, setSpeechPitchState] = useState<number>(() => {
    try {
      const saved = parseFloat(localStorage.getItem(LOCAL_STORAGE_SPEECH_PITCH_KEY) || '');
      if (!Number.isNaN(saved) && saved >= 0.7 && saved <= 1.35) return saved;
    } catch {
      // ignore
    }
    return 1.02;
  });
  const [ttsEngine, setTtsEngineState] = useState<BudTtsEngine>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_TTS_ENGINE_KEY);
      if (saved === 'gemini-neural-lite' || saved === 'gemini-neural-hd' || saved === 'system-tts') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'gemini-neural-lite';
  });
  const [neuralVoiceName, setNeuralVoiceNameState] = useState<BudNeuralVoiceName>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_NEURAL_VOICE_KEY);
      if (
        saved === 'Puck' ||
        saved === 'Zephyr' ||
        saved === 'Kore' ||
        saved === 'Charon' ||
        saved === 'Fenrir' ||
        saved === 'Aoede'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'Puck';
  });
  const [ttsStylePreset, setTtsStylePresetState] = useState<BudTtsStylePreset>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_TTS_STYLE_KEY);
      if (saved === 'friendly_copilot' || saved === 'crisp_dispatch' || saved === 'calm_guide') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'friendly_copilot';
  });
  const [systemVoiceURI, setSystemVoiceURIState] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_SYSTEM_VOICE_URI_KEY) || '';
    } catch {
      return '';
    }
  });
  const [availableSystemVoices, setAvailableSystemVoices] = useState<SystemTtsVoiceOption[]>([]);
  const [lastTtsActiveSource, setLastTtsActiveSource] = useState<string>('Gemini 3.8 Neural (Puck)');

  const setSpeechRate = useCallback((rate: number) => {
    const clamped = Math.max(0.65, Math.min(1.6, Math.round(rate * 100) / 100));
    setSpeechRateState(clamped);
    try {
      localStorage.setItem(LOCAL_STORAGE_SPEECH_RATE_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const setSpeechPitch = useCallback((pitch: number) => {
    const clamped = Math.max(0.75, Math.min(1.3, Math.round(pitch * 100) / 100));
    setSpeechPitchState(clamped);
    try {
      localStorage.setItem(LOCAL_STORAGE_SPEECH_PITCH_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const setTtsEngine = useCallback((engine: BudTtsEngine) => {
    setTtsEngineState(engine);
    try {
      localStorage.setItem(LOCAL_STORAGE_TTS_ENGINE_KEY, engine);
    } catch {
      // ignore
    }
  }, []);

  const setNeuralVoiceName = useCallback((voice: BudNeuralVoiceName) => {
    setNeuralVoiceNameState(voice);
    try {
      localStorage.setItem(LOCAL_STORAGE_NEURAL_VOICE_KEY, voice);
    } catch {
      // ignore
    }
  }, []);

  const setTtsStylePreset = useCallback((preset: BudTtsStylePreset) => {
    setTtsStylePresetState(preset);
    try {
      localStorage.setItem(LOCAL_STORAGE_TTS_STYLE_KEY, preset);
    } catch {
      // ignore
    }
  }, []);

  const setSystemVoiceURI = useCallback((uri: string) => {
    setSystemVoiceURIState(uri);
    try {
      localStorage.setItem(LOCAL_STORAGE_SYSTEM_VOICE_URI_KEY, uri);
    } catch {
      // ignore
    }
  }, []);

  const [currentTranscript, setCurrentTranscript] = useState<string>('');
  const [activeScreenGuide, setActiveScreenGuide] = useState<ScreenGuideKey | null>(null);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const preferredVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const rawVoicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const recognitionRef = useRef<any>(null);
  const duplexActiveRef = useRef<boolean>(duplexActive);
  duplexActiveRef.current = duplexActive;
  const wakeWordEnabledRef = useRef<boolean>(wakeWordEnabled);
  wakeWordEnabledRef.current = wakeWordEnabled;
  const commandModeEnabledRef = useRef<boolean>(commandModeEnabled);
  commandModeEnabledRef.current = commandModeEnabled;
  const isSpeakingRef = useRef<boolean>(isSpeaking);
  isSpeakingRef.current = isSpeaking;
  const currentTranscriptRef = useRef<string>(currentTranscript);
  currentTranscriptRef.current = currentTranscript;

  // Ring buffer of Bud's recent spoken outputs for acoustic echo cancellation & deduplication
  const recentSpokenRingRef = useRef<string[]>([]);
  const lastSpokenTextRef = useRef<string>('');
  const lastSpokeStartedAtRef = useRef<number>(0);
  const lastSpokeEndedAtRef = useRef<number>(0);
  const restartTimeoutRef = useRef<number | null>(null);
  const interimSilenceTimerRef = useRef<number | null>(null);
  const utteranceSeqRef = useRef<number>(0);
  const lastDispatchedNormalizedRef = useRef<{ text: string; timestamp: number }>({
    text: '',
    timestamp: 0,
  });

  // Score and rank installed System / OS TTS voices (Android Google TTS, Samsung TTS, iOS/macOS, Windows Natural)
  const scoreSystemVoice = useCallback((v: SpeechSynthesisVoice): number => {
    let score = 0;
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    if (lang.startsWith('en-us') || lang.startsWith('en_us')) score += 45;
    else if (lang.startsWith('en')) score += 25;
    if (name.includes('natural') || name.includes('neural') || name.includes('studio') || name.includes('wavenet')) score += 40;
    if (name.includes('online') || name.includes('enhanced') || name.includes('premium') || name.includes('high quality')) score += 25;
    if (name.includes('google') || name.includes('samantha') || name.includes('alex') || name.includes('aria') || name.includes('guy') || name.includes('andrew') || name.includes('ryan')) score += 20;
    if (v.default) score += 8;
    return score;
  }, []);

  const refreshSystemVoices = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) return;
    rawVoicesRef.current = voices;

    const mapped: SystemTtsVoiceOption[] = voices
      .map((v) => ({
        voiceURI: v.voiceURI,
        name: v.name,
        lang: v.lang,
        localService: Boolean(v.localService),
        isDefault: Boolean(v.default),
        qualityScore: scoreSystemVoice(v),
      }))
      .sort((a, b) => b.qualityScore - a.qualityScore || a.name.localeCompare(b.name));

    setAvailableSystemVoices(mapped);

    // Pick user's chosen systemVoiceURI or the highest-ranked natural English voice
    const exactChosen = systemVoiceURI
      ? voices.find((v) => v.voiceURI === systemVoiceURI || v.name === systemVoiceURI)
      : null;

    if (exactChosen) {
      preferredVoiceRef.current = exactChosen;
    } else if (mapped.length > 0) {
      const topUri = mapped[0].voiceURI;
      const topVoice = voices.find((v) => v.voiceURI === topUri) || voices[0];
      preferredVoiceRef.current = topVoice;
    }
  }, [scoreSystemVoice, systemVoiceURI]);

  // Pre-warm and cache installed system TTS voices (handles async Android WebView & Chrome voice loading)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    refreshSystemVoices();
    const timer1 = window.setTimeout(refreshSystemVoices, 250);
    const timer2 = window.setTimeout(refreshSystemVoices, 1000);
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshSystemVoices);
    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.speechSynthesis.removeEventListener?.('voiceschanged', refreshSystemVoices);
    };
  }, [refreshSystemVoices]);

  const consumeFinalizedUtterance = useCallback((seq: number) => {
    setFinalizedUtterance((prev) => (prev && prev.seq === seq ? null : prev));
  }, []);

  const consumeVoiceCommand = useCallback((id: string) => {
    setPendingVoiceCommand((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  const recordExecutedCommand = useCallback((cmd: ExecutedVoiceCommand) => {
    setLastExecutedCommand(cmd);
  }, []);

  const setWakeWordEnabled = useCallback((enabled: boolean) => {
    wakeWordEnabledRef.current = enabled;
    setWakeWordEnabledState(enabled);
    try {
      localStorage.setItem(LOCAL_STORAGE_WAKE_WORD_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const setCommandModeEnabled = useCallback((enabled: boolean) => {
    commandModeEnabledRef.current = enabled;
    setCommandModeEnabledState(enabled);
    try {
      localStorage.setItem(LOCAL_STORAGE_COMMAND_MODE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const setVoiceEnabled = (enabled: boolean) => {
    setVoiceEnabledState(enabled);
    try {
      localStorage.setItem(LOCAL_STORAGE_VOICE_KEY, String(enabled));
    } catch {
      // ignore
    }
    if (!enabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setIsPaused(false);
      setCurrentTranscript('');
    }
  };

  const setDuplexActive = useCallback((active: boolean) => {
    duplexActiveRef.current = active;
    setDuplexActiveState(active);
    try {
      localStorage.setItem(LOCAL_STORAGE_DUPLEX_KEY, String(active));
    } catch {
      // ignore
    }

    if (interimSilenceTimerRef.current) {
      window.clearTimeout(interimSilenceTimerRef.current);
      interimSilenceTimerRef.current = null;
    }

    if (!active) {
      setUserSpeechTranscript('');
      setFinalizedUtterance(null);
    }
  }, []);

  const clearUserSpeechTranscript = useCallback(() => {
    if (interimSilenceTimerRef.current) {
      window.clearTimeout(interimSilenceTimerRef.current);
      interimSilenceTimerRef.current = null;
    }
    setUserSpeechTranscript('');
  }, []);

  const neuralAudioElRef = useRef<HTMLAudioElement | null>(null);
  const neuralTtsAbortRef = useRef<AbortController | null>(null);
  const neuralAudioCacheRef = useRef<Record<string, string>>({});

  const stopNeuralAudio = useCallback(() => {
    if (neuralTtsAbortRef.current) {
      neuralTtsAbortRef.current.abort();
      neuralTtsAbortRef.current = null;
    }
    if (neuralAudioElRef.current) {
      try {
        neuralAudioElRef.current.pause();
        neuralAudioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      neuralAudioElRef.current = null;
    }
  }, []);

  const interrupt = useCallback(
    (reason = 'Speech interrupted by user') => {
      stopNeuralAudio();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      setIsPaused(false);
      lastSpokeEndedAtRef.current = Date.now();
      setLastInterruption({ timestamp: Date.now(), reason });
    },
    [stopNeuralAudio]
  );

  const stop = useCallback(() => {
    stopNeuralAudio();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    lastSpokeEndedAtRef.current = Date.now();
    setCurrentTranscript('');
    setActiveScreenGuide(null);
  }, [stopNeuralAudio]);

  const pause = useCallback(() => {
    if (neuralAudioElRef.current && !neuralAudioElRef.current.paused) {
      neuralAudioElRef.current.pause();
      setIsPaused(true);
      return;
    }
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, []);

  const resume = useCallback(() => {
    if (neuralAudioElRef.current && neuralAudioElRef.current.paused) {
      neuralAudioElRef.current.play().catch(() => {});
      setIsPaused(false);
      return;
    }
    if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, []);

  const speakWithBrowserFallback = useCallback(
    (
      cleanText: string,
      options?: { rate?: number; onEnd?: () => void }
    ) => {
      if (!('speechSynthesis' in window)) {
        setIsSpeaking(false);
        setCurrentTranscript('');
        options?.onEnd?.();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = options?.rate ?? speechRate;
      utterance.pitch = speechPitch;
      utterance.lang = 'en-US';

      const voices =
        rawVoicesRef.current.length > 0
          ? rawVoicesRef.current
          : window.speechSynthesis.getVoices() || [];

      let chosenVoice: SpeechSynthesisVoice | null = null;
      if (systemVoiceURI && voices.length > 0) {
        chosenVoice =
          voices.find((v) => v.voiceURI === systemVoiceURI || v.name === systemVoiceURI) || null;
      }
      if (!chosenVoice && preferredVoiceRef.current) {
        chosenVoice = preferredVoiceRef.current;
      }
      if (!chosenVoice && voices.length > 0) {
        const sorted = [...voices].sort((a, b) => scoreSystemVoice(b) - scoreSystemVoice(a));
        chosenVoice = sorted[0] || null;
      }

      if (chosenVoice) {
        preferredVoiceRef.current = chosenVoice;
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang || 'en-US';
        setLastTtsActiveSource(`System TTS (${chosenVoice.name})`);
      } else {
        setLastTtsActiveSource('System TTS (Device Default)');
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setIsPaused(false);
        lastSpokeStartedAtRef.current = Date.now();
      };

      utterance.onend = () => {
        setIsSpeaking(false);
        setIsPaused(false);
        lastSpokeEndedAtRef.current = Date.now();
        setCurrentTranscript('');
        setActiveScreenGuide(null);
        options?.onEnd?.();
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        setIsPaused(false);
        lastSpokeEndedAtRef.current = Date.now();
        setCurrentTranscript('');
        setActiveScreenGuide(null);
      };

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [speechRate, speechPitch, systemVoiceURI, scoreSystemVoice]
  );

  const speak = useCallback(
    (
      text: string,
      options?: { rate?: number; onEnd?: () => void; allowRepeat?: boolean }
    ) => {
      if (!voiceEnabled) return;

      const cleanText = text.replace(/[*#_`]/g, '').trim();
      if (!cleanText) return;

      const now = Date.now();
      if (
        !options?.allowRepeat &&
        normalizeForComparison(cleanText) === normalizeForComparison(lastSpokenTextRef.current) &&
        now - lastSpokeStartedAtRef.current < 2500
      ) {
        return;
      }

      stopNeuralAudio();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      lastSpokenTextRef.current = cleanText;
      lastSpokeStartedAtRef.current = now;
      recentSpokenRingRef.current = [...recentSpokenRingRef.current.slice(-7), cleanText];
      setCurrentTranscript(cleanText);

      // If System/OS TTS Engine is selected OR device is offline, synthesize directly with System TTS
      if (
        ttsEngine === 'system-tts' ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        speakWithBrowserFallback(cleanText, options);
        return;
      }

      const engineLabel =
        ttsEngine === 'gemini-neural-hd'
          ? `Gemini 3.8 Studio HD (${neuralVoiceName})`
          : `Gemini 3.8 Neural (${neuralVoiceName})`;

      const playDataUri = (dataUri: string) => {
        try {
          const audio = new Audio(dataUri);
          audio.playbackRate = Math.max(0.75, Math.min(1.5, options?.rate ?? speechRate));
          neuralAudioElRef.current = audio;

          audio.onplay = () => {
            setIsSpeaking(true);
            setIsPaused(false);
            setLastTtsActiveSource(engineLabel);
            lastSpokeStartedAtRef.current = Date.now();
          };

          audio.onended = () => {
            neuralAudioElRef.current = null;
            setIsSpeaking(false);
            setIsPaused(false);
            lastSpokeEndedAtRef.current = Date.now();
            setCurrentTranscript('');
            setActiveScreenGuide(null);
            options?.onEnd?.();
          };

          audio.onerror = () => {
            neuralAudioElRef.current = null;
            speakWithBrowserFallback(cleanText, options);
          };

          setIsSpeaking(true);
          audio.play().catch(() => {
            neuralAudioElRef.current = null;
            speakWithBrowserFallback(cleanText, options);
          });
        } catch {
          speakWithBrowserFallback(cleanText, options);
        }
      };

      const cacheKey = `${ttsEngine}::${neuralVoiceName}::${ttsStylePreset}::${cleanText}`;
      const cachedAudio = neuralAudioCacheRef.current[cacheKey];
      if (cachedAudio) {
        playDataUri(cachedAudio);
        return;
      }

      const controller = new AbortController();
      neuralTtsAbortRef.current = controller;

      fetch('/api/gemini/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voiceName: neuralVoiceName,
          engine: ttsEngine,
          stylePreset: ttsStylePreset,
        }),
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!res.ok) throw new Error('Neural TTS fallback');
          const data = await res.json();
          if (!data?.audioBase64) throw new Error('Empty audio payload');
          const dataUri = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
          neuralAudioCacheRef.current[cacheKey] = dataUri;
          if (!controller.signal.aborted) {
            playDataUri(dataUri);
          }
        })
        .catch((err) => {
          if (err?.name === 'AbortError' || controller.signal.aborted) return;
          speakWithBrowserFallback(cleanText, options);
        });
    },
    [
      speechRate,
      voiceEnabled,
      ttsEngine,
      neuralVoiceName,
      ttsStylePreset,
      stopNeuralAudio,
      speakWithBrowserFallback,
    ]
  );

  const stopListening = useCallback(
    (options?: { silent?: boolean; reason?: string; dismissPanel?: boolean }) => {
      if (restartTimeoutRef.current) {
        window.clearTimeout(restartTimeoutRef.current);
        restartTimeoutRef.current = null;
      }
      if (interimSilenceTimerRef.current) {
        window.clearTimeout(interimSilenceTimerRef.current);
        interimSilenceTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          const rec = recognitionRef.current;
          recognitionRef.current = null;
          rec.onstart = null;
          rec.onresult = null;
          rec.onerror = null;
          rec.onend = null;
          rec.abort();
        } catch {
          // ignore
        }
      }

      duplexActiveRef.current = false;
      setDuplexActiveState(false);
      wakeWordEnabledRef.current = false;
      setWakeWordEnabledState(false);
      setIsListening(false);
      setUserSpeechTranscript('');
      setFinalizedUtterance(null);

      try {
        localStorage.setItem(LOCAL_STORAGE_DUPLEX_KEY, 'false');
        localStorage.setItem(LOCAL_STORAGE_WAKE_WORD_KEY, 'false');
      } catch {
        // ignore
      }

      // Notify single-turn mic listeners & Bud panel to stop/dismiss immediately
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('redbud-stop-all-listening', {
            detail: { dismissPanel: Boolean(options?.dismissPanel) },
          })
        );
      }

      stop();

      const timeLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const reasonText = options?.reason || 'Stop listening';

      recordExecutedCommand({
        id: `cmd-stop-listen-${Date.now()}`,
        type: 'STOP_LISTENING',
        summary: 'Voice Mode Off (Mic Stopped)',
        rawText: reasonText,
        timestamp: timeLabel,
      });

      const confirmMsg =
        'Voice mode is off. Tap Bud’s leaf avatar anytime to turn voice listening back on.';

      appendConversationTurn({
        sender: 'bud',
        text: `🔇 **Voice Mode Off** — ${confirmMsg}`,
        spokenText: confirmMsg,
        topicTag: 'command_mode',
      });

      if (options?.silent === false) {
        speak('Got it, voice mode is off.', { allowRepeat: true });
      }
    },
    [appendConversationTurn, recordExecutedCommand, speak, stop]
  );

  // Trigger a voice command directly (from voice recognition or UI/chat input)
  const triggerVoiceCommand = useCallback(
    (rawText: string): boolean => {
      // Safety/privacy override: "Stop listening", "Shut up", "Go away", "Stop talking" always work immediately
      if (isStopListeningPhrase(rawText)) {
        const shouldDismiss = /\b(?:go\s+away|leave\s+me\s+alone|dismiss|hide\s+bud)\b/i.test(
          rawText
        );
        appendConversationTurn({
          sender: 'user',
          text: rawText,
          spokenText: rawText,
          topicTag: 'command_mode',
        });
        stopListening({ silent: true, reason: rawText, dismissPanel: shouldDismiss });
        return true;
      }

      if (!commandModeEnabledRef.current) return false;
      const parsedCmd = parseDirectVoiceCommand(
        rawText,
        conversationSummaryRef.current.lastCheckedEntity
      );
      if (!parsedCmd) return false;

      if (parsedCmd.type === 'STOP_LISTENING') {
        const shouldDismiss = /\b(?:go\s+away|leave\s+me\s+alone|dismiss|hide\s+bud)\b/i.test(
          rawText
        );
        appendConversationTurn({
          sender: 'user',
          text: rawText,
          spokenText: rawText,
          topicTag: 'command_mode',
        });
        stopListening({ silent: true, reason: rawText, dismissPanel: shouldDismiss });
        return true;
      }

      if (parsedCmd.type === 'SLEEP_DUPLEX') {
        setDuplexActive(false);
        const msg = 'Duplex conversation paused. Say "Hey Bud" anytime the app is open to wake me back up.';
        appendConversationTurn({
          sender: 'user',
          text: rawText,
          spokenText: rawText,
          topicTag: 'command_mode',
        });
        appendConversationTurn({
          sender: 'bud',
          text: `⚡ **Command Executed**: ${msg}`,
          spokenText: msg,
          topicTag: 'command_mode',
        });
        recordExecutedCommand({
          id: parsedCmd.id,
          type: parsedCmd.type,
          summary: 'Standby Mode Activated (Waiting for "Hey Bud")',
          rawText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
        speak(msg);
        return true;
      }

      setPendingVoiceCommand(parsedCmd);
      return true;
    },
    [appendConversationTurn, recordExecutedCommand, setDuplexActive, speak, stopListening]
  );

  // Unified Foreground-Only Speech Recognition Engine:
  // Runs ONLY when `isAppForegroundActive === true` AND (`duplexActive` OR `wakeWordEnabled`).
  // Automatically pauses & releases the mic whenever the app tab/window is backgrounded or hidden!
  useEffect(() => {
    const shouldRunRecognition =
      isAppForegroundActive && (duplexActive || wakeWordEnabled);

    if (!shouldRunRecognition) {
      if (restartTimeoutRef.current) {
        window.clearTimeout(restartTimeoutRef.current);
        restartTimeoutRef.current = null;
      }
      if (interimSilenceTimerRef.current) {
        window.clearTimeout(interimSilenceTimerRef.current);
        interimSilenceTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          const rec = recognitionRef.current;
          recognitionRef.current = null;
          rec.onstart = null;
          rec.onresult = null;
          rec.onerror = null;
          rec.onend = null;
          rec.abort();
        } catch {
          // ignore
        }
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    let active = true;

    const dispatchFinalizedUserSpeech = (rawText: string) => {
      const cleaned = rawText.trim();
      if (cleaned.length < 2) return;

      // Always verify app is still open & active in the foreground
      if (!isAppForegroundActiveRef.current) return;

      const norm = normalizeForComparison(cleaned);
      const now = Date.now();

      // Prevent duplicate isFinal bursts within 2.5s
      if (
        norm === lastDispatchedNormalizedRef.current.text &&
        now - lastDispatchedNormalizedRef.current.timestamp < 2500
      ) {
        return;
      }

      lastDispatchedNormalizedRef.current = { text: norm, timestamp: now };
      if (interimSilenceTimerRef.current) {
        window.clearTimeout(interimSilenceTimerRef.current);
        interimSilenceTimerRef.current = null;
      }
      setUserSpeechTranscript('');

      // 0. Always honor "Stop listening" / "Mute mic" immediately (even after "Hey Bud" or in standby)
      if (isStopListeningPhrase(cleaned)) {
        triggerVoiceCommand(cleaned);
        return;
      }

      // 1. Check for "Hey Bud" Wake Word
      const wakeCheck = parseWakeWord(cleaned);
      if (wakeCheck.matched) {
        if (wakeCheck.trailingText && isStopListeningPhrase(wakeCheck.trailingText)) {
          triggerVoiceCommand(cleaned);
          return;
        }
        setLastWakeWordDetectedAt(now);
        setBudVisible(true);
        if (!duplexActiveRef.current) {
          setDuplexActive(true);
        }

        // If the operator only said "Hey Bud" (no trailing command/question), wake into duplex mode and acknowledge!
        if (!wakeCheck.trailingText || wakeCheck.trailingText.length < 2) {
          const wakeReply =
            "I'm awake and listening in duplex mode! Say 'Create new quote', 'Add note to client', 'Stop listening', or ask me anything.";
          appendConversationTurn({
            sender: 'user',
            text: 'Hey Bud',
            spokenText: 'Hey Bud',
            topicTag: 'wake_word',
          });
          appendConversationTurn({
            sender: 'bud',
            text: `🎙️ **Wake Word Detected ("Hey Bud")** — Duplex Conversation Mode is now **ON**.\n${wakeReply}`,
            spokenText: wakeReply,
            topicTag: 'wake_word',
          });
          speak(wakeReply);
          return;
        }

        // If they said "Hey Bud, create new quote" or "Hey Bud, add note to client...", check Command Mode first!
        if (commandModeEnabledRef.current && triggerVoiceCommand(wakeCheck.trailingText)) {
          return;
        }

        // Otherwise dispatch the trailing question after "Hey Bud" into the duplex conversation flow
        utteranceSeqRef.current += 1;
        setFinalizedUtterance({
          seq: utteranceSeqRef.current,
          text: wakeCheck.trailingText,
          timestamp: now,
        });
        return;
      }

      // 2. If Duplex is currently OFF (Standby Mode), only respond to:
      //    a) "Hey Bud" wake word (handled above), OR
      //    b) Direct Command Mode commands ("Create new quote", "Add note to client ...", "Stop listening") when Command Mode is enabled
      if (!duplexActiveRef.current) {
        if (commandModeEnabledRef.current) {
          triggerVoiceCommand(cleaned);
        }
        return;
      }

      // 3. Duplex is ON: check if the utterance is a direct Command Mode command first
      if (commandModeEnabledRef.current && triggerVoiceCommand(cleaned)) {
        return;
      }

      // 4. Otherwise dispatch to Bud's multi-turn conversational engine
      utteranceSeqRef.current += 1;
      setFinalizedUtterance({
        seq: utteranceSeqRef.current,
        text: cleaned,
        timestamp: now,
      });
    };

    const isLikelyAcousticEcho = (heardText: string): boolean => {
      const normHeard = normalizeForComparison(heardText);
      if (!normHeard) return true;

      const candidates = [
        currentTranscriptRef.current,
        lastSpokenTextRef.current,
        ...recentSpokenRingRef.current.slice(-4),
      ].filter(Boolean);

      for (const spoken of candidates) {
        const normSpoken = normalizeForComparison(spoken);
        if (!normSpoken) continue;
        if (normSpoken.includes(normHeard)) return true;

        const heardWords = extractContentWords(heardText);
        if (heardWords.length > 0) {
          const matchedCount = heardWords.filter((w) => normSpoken.includes(w)).length;
          if (matchedCount / heardWords.length >= 0.55) {
            return true;
          }
        }
      }
      return false;
    };

    const startRecognition = () => {
      if (
        !active ||
        !isAppForegroundActiveRef.current ||
        (!duplexActiveRef.current && !wakeWordEnabledRef.current)
      ) {
        return;
      }
      try {
        if (recognitionRef.current) {
          try {
            const oldRec = recognitionRef.current;
            recognitionRef.current = null;
            oldRec.onstart = null;
            oldRec.onresult = null;
            oldRec.onerror = null;
            oldRec.onend = null;
            oldRec.abort();
          } catch {
            // ignore
          }
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          if (
            active &&
            isAppForegroundActiveRef.current &&
            (duplexActiveRef.current || wakeWordEnabledRef.current)
          ) {
            setIsListening(true);
          }
        };

        recognition.onresult = (event: any) => {
          if (!active || !isAppForegroundActiveRef.current) return;

          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const snippet = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += snippet;
            } else {
              interimTranscript += snippet;
            }
          }

          const currentWords = (finalTranscript || interimTranscript).trim();
          if (!currentWords || currentWords.length < 2) return;

          const now = Date.now();
          const isBudSpeaking =
            isSpeakingRef.current ||
            ('speechSynthesis' in window && window.speechSynthesis.speaking);

          const msSinceSpeechEnded = now - lastSpokeEndedAtRef.current;
          const inEchoCooldownWindow = isBudSpeaking || msSinceSpeechEnded < 1100;

          const isExplicitBargeInCmd =
            /^(bud|hey bud|hi bud|okay bud|shut up|go away|stop talking|stop listening|be quiet|leave me alone|mute mic|turn off mic|turn off voice|stop|hold on|wait|pause|quiet|listen|cancel|next|next step|back|skip|create new quote|add note to client)/i.test(
              currentWords
            );

          // Immediate zero-latency interception for "Shut up", "Go away", "Stop talking", "Stop listening", "Mute mic"
          if (isStopListeningPhrase(currentWords)) {
            active = false;
            triggerVoiceCommand(currentWords);
            return;
          }

          if (inEchoCooldownWindow) {
            if (isLikelyAcousticEcho(currentWords) && !isExplicitBargeInCmd) {
              return;
            }

            if (
              isBudSpeaking &&
              (isExplicitBargeInCmd ||
                (duplexActiveRef.current && currentWords.split(/\s+/).length >= 3))
            ) {
              interrupt(`User barge-in: "${currentWords}"`);
            }
          }

          if (/^(stop|pause|quiet|hush|cancel)$/i.test(currentWords.trim())) {
            setUserSpeechTranscript('');
            return;
          }

          // In standby mode (duplex OFF), only show transcript preview if it starts with "Hey Bud" or a direct Command Mode phrase
          const isWakeOrCmdPreview =
            duplexActiveRef.current ||
            parseWakeWord(currentWords).matched ||
            (commandModeEnabledRef.current &&
              parseDirectVoiceCommand(currentWords, conversationSummaryRef.current.lastCheckedEntity) !== null);

          if (isWakeOrCmdPreview) {
            setUserSpeechTranscript(currentWords);
          }

          if (interimSilenceTimerRef.current) {
            window.clearTimeout(interimSilenceTimerRef.current);
          }

          const settleDelayMs = finalTranscript.trim().length > 0 ? 250 : 850;
          interimSilenceTimerRef.current = window.setTimeout(() => {
            if (!active || !isAppForegroundActiveRef.current) return;
            if (isSpeakingRef.current) return;
            dispatchFinalizedUserSpeech(currentWords);
          }, settleDelayMs);
        };

        recognition.onerror = (e: any) => {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
            setIsListening(false);
            setDuplexActiveState(false);
            duplexActiveRef.current = false;
            setWakeWordEnabledState(false);
            wakeWordEnabledRef.current = false;
            active = false;
          }
        };

        recognition.onend = () => {
          setIsListening(false);
          if (
            active &&
            isAppForegroundActiveRef.current &&
            (duplexActiveRef.current || wakeWordEnabledRef.current) &&
            recognitionRef.current === recognition
          ) {
            restartTimeoutRef.current = window.setTimeout(() => {
              if (
                active &&
                isAppForegroundActiveRef.current &&
                (duplexActiveRef.current || wakeWordEnabledRef.current)
              ) {
                startRecognition();
              }
            }, 350);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
      }
    };

    startRecognition();

    return () => {
      active = false;
      if (restartTimeoutRef.current) {
        window.clearTimeout(restartTimeoutRef.current);
        restartTimeoutRef.current = null;
      }
      if (interimSilenceTimerRef.current) {
        window.clearTimeout(interimSilenceTimerRef.current);
        interimSilenceTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          const rec = recognitionRef.current;
          recognitionRef.current = null;
          rec.onstart = null;
          rec.onresult = null;
          rec.onerror = null;
          rec.onend = null;
          rec.abort();
        } catch {
          // ignore
        }
      }
      setIsListening(false);
    };
  }, [
    isAppForegroundActive,
    duplexActive,
    wakeWordEnabled,
    interrupt,
    appendConversationTurn,
    setBudVisible,
    setDuplexActive,
    speak,
    triggerVoiceCommand,
  ]);

  const requestOpenBud = useCallback((options: OpenBudOptions = {}) => {
    dispatchOpenBud(options);
  }, []);

  const walkthroughScreen = useCallback(
    (screenKey: ScreenGuideKey) => {
      const script = SCREEN_WALKTHROUGH_SCRIPTS[screenKey];
      markWalkthroughCompleted(screenKey);
      if (!script) return;
      setActiveScreenGuide(screenKey);
      // Route all spoken tours visually & audibly through Bud without forcing the floating avatar back on
      dispatchOpenBud({ tab: 'chat' });
      appendConversationTurn({
        sender: 'bud',
        text: `🎧 **Bud Spoken Tour (${screenKey})**:\n${script}`,
        spokenText: script,
        topicTag: 'screen_tour',
      });
      speak(script, { allowRepeat: true });
    },
    [speak, markWalkthroughCompleted, appendConversationTurn]
  );

  const isWalkthroughVisible = useCallback(
    (key: ScreenGuideKey | string) => {
      return !oneTimeState.completedWalkthroughs[key];
    },
    [oneTimeState.completedWalkthroughs]
  );

  const explainButton = useCallback(
    (buttonName: string, explanation: string) => {
      speak(`${buttonName}: ${explanation}`);
    },
    [speak]
  );

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return (
    <VoiceGuidanceContext.Provider
      value={{
        isSpeaking,
        isPaused,
        voiceEnabled,
        speechRate,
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
        currentTranscript,
        activeScreenGuide,
        duplexActive,
        isListening,
        userSpeechTranscript,
        finalizedUtterance,
        consumeFinalizedUtterance,
        lastInterruption,
        wakeWordEnabled,
        setWakeWordEnabled,
        isAppForegroundActive,
        lastWakeWordDetectedAt,
        commandModeEnabled,
        setCommandModeEnabled,
        pendingVoiceCommand,
        consumeVoiceCommand,
        recordExecutedCommand,
        lastExecutedCommand,
        triggerVoiceCommand,
        conversationHistory,
        conversationSummary,
        appendConversationTurn,
        clearConversationHistory,
        getContextWindowPayload,
        isDuplicateBudResponse,
        ensureNonRepetitiveSpoken,
        budVisible,
        setBudVisible,
        indicatorVisible,
        setIndicatorVisible,
        completedWalkthroughs: oneTimeState.completedWalkthroughs,
        markWalkthroughCompleted,
        isWalkthroughVisible,
        appInstallDismissed: oneTimeState.appInstallDismissed,
        setAppInstallDismissed,
        invoiceOnboardingDismissed: oneTimeState.invoiceOnboardingDismissed,
        setInvoiceOnboardingDismissed,
        settingsWizardCompleted: oneTimeState.settingsWizardCompleted,
        setSettingsWizardCompleted,
        resetOneTimeActions,
        speak,
        stop,
        stopListening,
        interrupt,
        pause,
        resume,
        setVoiceEnabled,
        setSpeechRate,
        setDuplexActive,
        clearUserSpeechTranscript,
        walkthroughScreen,
        explainButton,
        requestOpenBud,
      }}
    >
      {children}
    </VoiceGuidanceContext.Provider>
  );
};

export const useVoiceGuidance = (): VoiceGuidanceContextValue => {
  const context = useContext(VoiceGuidanceContext);
  if (!context) {
    throw new Error('useVoiceGuidance must be used within a VoiceGuidanceProvider');
  }
  return context;
};
