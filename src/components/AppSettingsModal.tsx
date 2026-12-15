import React, { useEffect, useState } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Radio,
  Sliders,
  Sparkles,
  CheckCircle2,
  Smartphone,
  Users,
  DollarSign,
  Cloud,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  Zap,
  Phone,
  ShieldCheck,
  Check,
  Play,
  ArrowRight,
  ArrowLeft,
  Camera,
  MessageSquare,
  Wrench,
  Download,
  RefreshCw,
  PackageCheck,
  QrCode,
} from 'lucide-react';
import { OperatorId, PricingConfig } from '../types';
import { RedbudBrandLogo, RedbudLeaf, RedbudTreeVector } from './RedbudBrandLogo';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  APP_BUILD_CODE,
  APP_PACKAGE_ID,
  APP_VERSION,
  AppUpdateState,
  appUpdateService,
} from '../services/appUpdateService';
import {
  canSwitchOperatorWithoutCredentials,
  DREW_IT_ALERT_EMAIL,
  redbudAuth,
} from '../services/authService';

interface AppSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeOperator: string;
  activeOperatorId?: OperatorId;
  onChangeOperator: (operator: any) => void;
  pricingConfig: PricingConfig;
  onSavePricingConfig: (config: PricingConfig) => void;
  cloudWebhookUrl: string;
  onUpdateWebhookUrl: (url: string) => void;
  autoSyncEnabled: boolean;
  onToggleAutoSync: (enabled: boolean) => void;
  onOpenPricingModal?: () => void;
  onOpenAndroidHub?: () => void;
  startInWizardMode?: boolean;
}

export const AppSettingsModal: React.FC<AppSettingsModalProps> = ({
  isOpen,
  onClose,
  activeOperator,
  activeOperatorId = 'jesse-s26',
  onChangeOperator,
  pricingConfig,
  onSavePricingConfig,
  cloudWebhookUrl,
  onUpdateWebhookUrl,
  autoSyncEnabled,
  onToggleAutoSync,
  onOpenPricingModal,
  onOpenAndroidHub,
  startInWizardMode = false,
}) => {
  const {
    voiceEnabled,
    setVoiceEnabled,
    duplexActive,
    setDuplexActive,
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
    speak,
    stop,
    isSpeaking,
    budVisible,
    setBudVisible,
    indicatorVisible,
    setIndicatorVisible,
    settingsWizardCompleted,
    setSettingsWizardCompleted,
    resetOneTimeActions,
    completedWalkthroughs,
    appInstallDismissed,
    invoiceOnboardingDismissed,
  } = useVoiceGuidance();

  const { isInstallable, isInstalled, isIOS, isAndroid, isNativeCapacitor, install } = usePWAInstall();
  const [updateState, setUpdateState] = useState<AppUpdateState>(() => appUpdateService.getState());
  const [showIosGuide, setShowIosGuide] = useState<boolean>(false);
  const [installGuidanceText, setInstallGuidanceText] = useState<string | null>(null);

  useEffect(() => {
    return appUpdateService.subscribe(setUpdateState);
  }, []);

  // Mode: standard menu vs interactive walkthrough wizard
  const [isWizardMode, setIsWizardMode] = useState<boolean>(startInWizardMode);
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'install' | 'voice' | 'operator' | 'pricing' | 'sync' | 'troubleshoot'>('install');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);
  const [savedSuccessMessage, setSavedSuccessMessage] = useState<string | null>(null);

  // Temporary wizard state to confirm choices
  const [wizardVoiceOn, setWizardVoiceOn] = useState<boolean>(voiceEnabled);
  const [wizardHandsFree, setWizardHandsFree] = useState<boolean>(duplexActive);
  const [wizardSpeed, setWizardSpeed] = useState<number>(speechRate);
  const [wizardOperator, setWizardOperator] = useState<string>(activeOperator);
  const [wizardAutoSync, setWizardAutoSync] = useState<boolean>(autoSyncEnabled);

  if (!isOpen) return null;

  const handleInstallToDevice = async () => {
    setInstallGuidanceText(null);
    if (isIOS) {
      setShowIosGuide(true);
      return;
    }

    // If browser supports 1-tap WebAPK install prompt and isn't installed yet, trigger it AND offer direct APK binary
    if (isInstallable && !isInstalled && !isNativeCapacitor) {
      const accepted = await install();
      if (accepted) {
        showSaveNotice(`Installing RedBud Lawn Hub v${APP_VERSION} to your device home screen...`);
        speak(`RedBud Lawn Hub version ${APP_VERSION} is installing to your device now.`);
        return;
      }
    }

    // Single-click direct download of the signed Android .apk package
    const apkFile = appUpdateService.triggerSingleClickApkDownload(activeOperatorId);
    showSaveNotice(`Downloading ${apkFile} directly to your Android device...`);
    setInstallGuidanceText(
      `✓ Downloading ${apkFile} (signed binary Android package). When the download finishes on your phone, tap "Open" → "Install" (or "Update") in your Android notification bar.`
    );
  };

  const showSaveNotice = (msg: string) => {
    setSavedSuccessMessage(msg);
    setTimeout(() => setSavedSuccessMessage(null), 3000);
  };

  const handleStartWizard = () => {
    setWizardStep(1);
    setIsWizardMode(true);
    setWizardVoiceOn(voiceEnabled);
    setWizardHandsFree(duplexActive);
    setWizardSpeed(speechRate);
    setWizardOperator(activeOperator);
    setWizardAutoSync(autoSyncEnabled);

    speak(
      "Welcome to the RedBud setup walkthrough! I'll ask you five easy questions to configure your phone exactly how you want it, so you never have to worry about settings again. Question one: would you like me to speak out loud when you tap on screens?"
    );
  };

  const handleWizardNext = (nextStep: number) => {
    setWizardStep(nextStep);
    if (nextStep === 2) {
      speak(
        "Question two: While I'm speaking, do you want to talk over me to stop me hands-free? Most folks like to keep this off so mower noise doesn't interrupt, but it's great if your hands are full."
      );
    } else if (nextStep === 3) {
      speak("Question three: How fast would you like me to talk? You can pick relaxed, normal, or fast.");
    } else if (nextStep === 4) {
      speak("Question four: Who is using this phone today? Jesse in the truck, or Jen at the dispatch desk?");
    } else if (nextStep === 5) {
      speak("Question five: Should quotes and gate codes automatically sync to Google Sheets?");
    }
  };

  const handleSaveWizard = () => {
    setVoiceEnabled(wizardVoiceOn);
    setDuplexActive(wizardHandsFree);
    setSpeechRate(wizardSpeed);
    onChangeOperator(wizardOperator);
    onToggleAutoSync(wizardAutoSync);
    setSettingsWizardCompleted(true);

    setIsWizardMode(false);
    showSaveNotice('All set! Your preferences are saved and walkthrough is complete.');

    speak("You're all set! I've saved all your choices into the configuration menu. You're ready to roll!");
  };

  const toggleFaq = (id: string) => {
    setExpandedFaqId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-[#f4f8f2] border-2 border-[#1a472a] rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[92vh] text-slate-900 my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-[#1a472a] text-white flex items-center justify-between gap-3 shrink-0 border-b border-emerald-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#b91c1c] text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
              🌱
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-brand-serif font-bold text-base sm:text-lg text-white">
                  {isWizardMode ? 'Settings Walkthrough with Bud' : 'RedBud Settings & Configuration'}
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-200 border border-emerald-700">
                  Layman's Guide
                </span>
              </div>
              <p className="text-xs text-emerald-200 truncate">
                {isWizardMode
                  ? 'Step-by-step plain English setup · Never worry about settings again'
                  : 'Customize your voice, phones, pricing & backup in plain English'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isWizardMode && !settingsWizardCompleted && (
              <button
                type="button"
                onClick={handleStartWizard}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                title="One-time setup: Bud asks questions and configures everything for you (hides after completion)"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Walk Me Through Settings</span>
                <span className="sm:hidden">Walkthrough</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              title="Close Settings"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Success Banner */}
        {savedSuccessMessage && (
          <div className="px-4 py-2.5 bg-emerald-600 text-white text-xs font-bold flex items-center gap-2 shrink-0 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedSuccessMessage}</span>
          </div>
        )}

        {/* INTERACTIVE WALKTHROUGH WIZARD MODE */}
        {isWizardMode ? (
          <div className="flex-1 p-5 sm:p-7 overflow-y-auto space-y-6 bg-[#f4f8f2]">
            {/* Step Progress Indicator */}
            <div className="flex items-center justify-between text-xs font-bold text-slate-600 border-b border-[#c4d4c0] pb-3">
              <span>Step {wizardStep} of 5</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <div
                    key={s}
                    className={`h-2 rounded-full transition-all ${
                      s === wizardStep
                        ? 'w-6 bg-[#1a472a]'
                        : s < wizardStep
                        ? 'w-2 bg-emerald-600'
                        : 'w-2 bg-[#c4d4c0]'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setIsWizardMode(false)}
                className="text-slate-500 hover:text-slate-800 underline cursor-pointer text-xs"
              >
                Exit to standard menu
              </button>
            </div>

            {/* STEP 1: Spoken Audio */}
            {wizardStep === 1 && (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-xs space-y-3">
                  <div className="flex items-center gap-2.5 text-[#1a472a]">
                    <Volume2 className="w-5 h-5 text-emerald-700" />
                    <h3 className="font-brand-serif font-bold text-base">
                      Question 1: Would you like Bud to talk out loud?
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Bud can read aloud new quotes, explain how buttons work, and give you turf tips when you tap on screens. Or you can keep him quiet if you prefer reading text.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWizardVoiceOn(true);
                        speak("Audio guidance enabled! I'll speak helpful tips whenever you ask.");
                      }}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        wizardVoiceOn
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold'
                          : 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>🔊 Yes, Speak Out Loud</span>
                        {wizardVoiceOn && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Recommended for truck driving & field use
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setWizardVoiceOn(false);
                        stop();
                      }}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        !wizardVoiceOn
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold'
                          : 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>🔇 Keep Quiet (Text Only)</span>
                        {!wizardVoiceOn && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Best if you prefer reading on screen
                      </p>
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => handleWizardNext(2)}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-xs inline-flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <span>Next: Hands-Free Talk-Over</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Hands-Free Talk-Over (Plain English for Duplex) */}
            {wizardStep === 2 && (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-xs space-y-3">
                  <div className="flex items-center gap-2.5 text-[#1a472a]">
                    <Radio className="w-5 h-5 text-cyan-700" />
                    <h3 className="font-brand-serif font-bold text-base">
                      Question 2: Hands-Free Talk-Over (Talk over Bud to stop him)
                    </h3>
                  </div>
                  <div className="p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-950 leading-relaxed">
                    <p className="font-bold mb-1">What is this in plain English?</p>
                    <p>
                      Some apps call this "Duplex Voice". In simple terms: when Bud is reading a quote or tip aloud, you can simply say anything out loud to make him stop and listen to you immediately—without touching the screen!
                    </p>
                  </div>

                  <p className="text-xs text-slate-600">
                    If you often work around loud mowers, we recommend keeping this <strong>OFF</strong> so engine noise doesn't accidentally interrupt Bud. If you want true hands-free talk-back while holding trimmers, turn it <strong>ON</strong>.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setWizardHandsFree(false)}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        !wizardHandsFree
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold'
                          : 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>🛡️ Keep Off (Peace of Mind)</span>
                        {!wizardHandsFree && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Recommended: Mower noise won't interrupt
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWizardHandsFree(true)}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        wizardHandsFree
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold'
                          : 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>🎙️ Turn On Hands-Free</span>
                        {wizardHandsFree && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Talk over Bud anytime without tapping
                      </p>
                    </button>
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(1)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#c4d4c0] text-slate-700 hover:bg-slate-50 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleWizardNext(3)}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-xs inline-flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <span>Next: Talking Speed</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Voice Speed */}
            {wizardStep === 3 && (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-xs space-y-3">
                  <div className="flex items-center gap-2.5 text-[#1a472a]">
                    <Sliders className="w-5 h-5 text-emerald-700" />
                    <h3 className="font-brand-serif font-bold text-base">
                      Question 3: How fast should Bud speak?
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    Pick your preferred listening pace. Tap 'Test Speed' to hear how it sounds right now.
                  </p>

                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {[
                      { label: 'Relaxed', rate: 0.85, desc: 'Easy to hear' },
                      { label: 'Normal', rate: 1.0, desc: 'Everyday speed' },
                      { label: 'Fast', rate: 1.25, desc: 'Quick field summary' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          setWizardSpeed(opt.rate);
                          speak(`This is my ${opt.label.toLowerCase()} speed for RedBud lawn updates.`, {
                            rate: opt.rate,
                          });
                        }}
                        className={`p-3 rounded-xl border text-center cursor-pointer transition-all ${
                          wizardSpeed === opt.rate
                            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold'
                            : 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs">{opt.label}</div>
                        <div className="text-[10px] text-slate-500 font-normal mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        speak("Testing audio. This is Bud speaking at your selected pace.", { rate: wizardSpeed })
                      }
                      className="px-4 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Test Bud Voice Now</span>
                    </button>
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(2)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#c4d4c0] text-slate-700 hover:bg-slate-50 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleWizardNext(4)}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-xs inline-flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <span>Next: Active User</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Primary Operator */}
            {wizardStep === 4 && (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-xs space-y-3">
                  <div className="flex items-center gap-2.5 text-[#1a472a]">
                    <Users className="w-5 h-5 text-emerald-700" />
                    <h3 className="font-brand-serif font-bold text-base">
                      Question 4: Who is using this phone today?
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    {canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                      ? 'Drew IT Admin Mode active: you can assign or switch any phone slot freely.'
                      : `Signed in as ${redbudAuth.getCurrentUser()?.email || 'current user'}. Switching to another person’s profile requires signing in with their Google Workspace account (only Drew at ${DREW_IT_ALERT_EMAIL} can switch without credentials).`}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) && !wizardOperator.includes('Jesse')}
                      onClick={() => setWizardOperator('Jesse Randolph (Field S26 Ultra)')}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        wizardOperator === 'Jesse Randolph (Field S26 Ultra)'
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                          : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                          ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                          : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>🚜 Jesse (Field Truck)</span>
                        {wizardOperator === 'Jesse Randolph (Field S26 Ultra)' && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Samsung Galaxy S26 Ultra · Primary
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) && !wizardOperator.includes('Jennifer')}
                      onClick={() => setWizardOperator('Jennifer Rowley (Office Dispatch)')}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        wizardOperator === 'Jennifer Rowley (Office Dispatch)'
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                          : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                          ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                          : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>📋 Jen (Office Dispatch)</span>
                        {wizardOperator === 'Jennifer Rowley (Office Dispatch)' && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Dispatch Desk, Invoicing &amp; Sheets
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) && !wizardOperator.includes('Jesse')}
                      onClick={() => setWizardOperator('Jesse Randolph (Pixel Backup)')}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        wizardOperator === 'Jesse Randolph (Pixel Backup)'
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                          : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                          ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                          : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>📱 Jesse (Backup Phone)</span>
                        {wizardOperator === 'Jesse Randolph (Pixel Backup)' && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Secondary Phone Account Access
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())}
                      onClick={() => setWizardOperator('Drew (IT Support & Systems Engineer)')}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        wizardOperator.includes('Drew') || wizardOperator.includes('Lane')
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                          : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                          ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                          : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>💻 Drew (IT Support)</span>
                        {(wizardOperator.includes('Drew') || wizardOperator.includes('Lane')) && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        IT Systems Architect (Requires Drew Login)
                      </p>
                    </button>
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#c4d4c0] text-slate-700 hover:bg-slate-50 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleWizardNext(5)}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-xs inline-flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <span>Next: Google Sheets Sync</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: Google Sheets & Backup */}
            {wizardStep === 5 && (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-xs space-y-3">
                  <div className="flex items-center gap-2.5 text-[#1a472a]">
                    <Cloud className="w-5 h-5 text-emerald-700" />
                    <h3 className="font-brand-serif font-bold text-base">
                      Question 5: Should your phone automatically sync with Google Sheets?
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    When automatic sync is enabled, any quote Jesse creates in the truck automatically appears in Jen's Google Sheet and office computer within seconds.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setWizardAutoSync(true)}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        wizardAutoSync
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold'
                          : 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>🔄 Yes, Automatic Sync</span>
                        {wizardAutoSync && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Recommended: Keep Jesse and Jen's phones in sync 24/7
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWizardAutoSync(false)}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        !wizardAutoSync
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold'
                          : 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>Manual Sync Only</span>
                        {!wizardAutoSync && <Check className="w-4 h-4 text-emerald-700" />}
                      </div>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        Only sync when you manually tap the Sync button
                      </p>
                    </button>
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(4)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#c4d4c0] text-slate-700 hover:bg-slate-50 font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveWizard}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs inline-flex items-center gap-2 shadow-sm cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save My Choices & Finish Setup</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* STANDARD SETTINGS CONFIGURATION TABS */
          <div className="flex-1 flex flex-col min-h-0 bg-[#f4f8f2]">
            {/* Horizontal Tabs */}
            <div className="flex items-center overflow-x-auto no-scrollbar bg-[#e4ede1] border-b border-[#c4d4c0] px-4 pt-2 shrink-0 text-xs font-bold gap-1">
              {[
                { id: 'install' as const, label: 'Install to Device', icon: Download },
                { id: 'voice' as const, label: 'Voice & Talk-Back', icon: Volume2 },
                { id: 'operator' as const, label: 'Company & Phones', icon: Smartphone },
                { id: 'pricing' as const, label: 'Lawn Pricing Rules', icon: DollarSign },
                { id: 'sync' as const, label: 'Google Sheets & Offline', icon: Cloud },
                { id: 'troubleshoot' as const, label: 'Plain-English Help', icon: HelpCircle },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-t-xl transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#f4f8f2] text-[#1a472a] border-t-2 border-t-[#1a472a] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Contents Scroll Area */}
            <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-5">
              {/* TAB 0: Install to Device & Automatic Startup Updates */}
              {activeTab === 'install' && (
                <div className="space-y-4">
                  {/* Active APK & Device Install Card */}
                  <div className="p-5 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#e2ece0]">
                      <div>
                        <h3 className="font-brand-serif text-lg font-bold text-[#1a472a]">
                          Install Active App &amp; APK to Device
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          Install the active RedBud Lawn Hub build onto your Android phone or desktop so it launches full-screen, works offline, and automatically pulls new updates every time you open it.
                        </p>
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-600 shrink-0 sm:text-right">
                        <div className="font-bold text-[#1a472a]">
                          v{updateState.latestVersion} · Build {updateState.latestBuildCode}
                        </div>
                        <div className="text-[11px] text-slate-500">{APP_PACKAGE_ID}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        Device Status: {isInstalled || isNativeCapacitor ? 'Installed on This Device' : 'Ready for 1-Click APK Install'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>
                        Active Binary APK:{' '}
                        <strong className="font-mono text-slate-800">
                          RedBud-Lawn-Hub-v{updateState.latestVersion}-{activeOperatorId}.apk
                        </strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-emerald-800 font-semibold">
                        ✓ Signed Android Package (.apk) Ready
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const apkFile = appUpdateService.triggerSingleClickApkDownload(activeOperatorId);
                          showSaveNotice(`Downloading ${apkFile} to your device...`);
                          setInstallGuidanceText(
                            `✓ Downloading ${apkFile}. Tap "Open" → "Install" (or "Update") on your Android notification bar when complete.`
                          );
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#13361f] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow-xs"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          1-Click Install / Update APK (v{updateState.latestVersion})
                        </span>
                      </button>

                      {isInstallable && !isInstalled && (
                        <button
                          type="button"
                          onClick={handleInstallToDevice}
                          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow-xs"
                        >
                          <PackageCheck className="w-4 h-4" />
                          <span>Add App Icon to Home Screen</span>
                        </button>
                      )}

                      {onOpenAndroidHub && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenAndroidHub();
                          }}
                          className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c4d4c0] bg-[#f4f8f2] hover:bg-[#e5efe1] text-[#1a472a] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          <QrCode className="w-4 h-4" />
                          <span>4-Phone APK &amp; QR Sync Hub</span>
                        </button>
                      )}
                    </div>

                    {installGuidanceText && (
                      <div className="p-3 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] text-xs text-slate-700 leading-relaxed">
                        {installGuidanceText}
                      </div>
                    )}

                    {showIosGuide && (
                      <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] text-xs text-slate-700 space-y-1.5">
                        <div className="font-bold text-slate-900">Install on iPhone / iPad (Safari)</div>
                        <p>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
                        <p>2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</p>
                      </div>
                    )}
                  </div>

                  {/* Automatic App Updates at Startup */}
                  <div className="p-5 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">
                          Get New App Updates at Startup
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          Automatically checks for newer RedBud Lawn Hub builds and Service Worker updates every time the app starts (and when returning online), then applies them so your device stays current.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !updateState.autoUpdateAtStartup;
                          appUpdateService.setAutoUpdateAtStartup(next);
                          showSaveNotice(
                            next
                              ? 'Automatic updates at startup enabled'
                              : 'Automatic startup updates paused'
                          );
                        }}
                        className={`min-h-[40px] px-4 py-2 rounded-xl font-bold text-xs cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                          updateState.autoUpdateAtStartup
                            ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                            : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                        }`}
                      >
                        {updateState.autoUpdateAtStartup ? 'AUTO-UPDATE ON' : 'MANUAL ONLY'}
                      </button>
                    </div>

                    <div className="pt-3 border-t border-[#e2ece0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums text-slate-700">
                          <span>
                            Installed: <strong>v{APP_VERSION} (Build {APP_BUILD_CODE})</strong>
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span>
                            Server: <strong>v{updateState.latestVersion} (Build {updateState.latestBuildCode})</strong>
                          </span>
                          {updateState.lastCheckedAt && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="text-slate-500">Checked {updateState.lastCheckedAt}</span>
                            </>
                          )}
                        </div>
                        {updateState.message && (
                          <div className="text-xs font-medium text-[#1a472a]">
                            {updateState.message}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {updateState.status === 'update_available' && (
                          isNativeCapacitor && updateState.latestBuildCode > APP_BUILD_CODE ? (
                            <a
                              href={`${updateState.apkDownloadUrl}?operator=${encodeURIComponent(activeOperatorId)}`}
                              download
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Install New APK v{updateState.latestVersion}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => appUpdateService.applyPendingUpdate()}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Apply Update &amp; Restart</span>
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          disabled={updateState.status === 'checking' || updateState.status === 'updating'}
                          onClick={() => {
                            appUpdateService.checkForUpdates({ isStartup: false });
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#f4f8f2] hover:bg-[#e5efe1] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              updateState.status === 'checking' || updateState.status === 'updating'
                                ? 'animate-spin'
                                : ''
                            }`}
                          />
                          <span>
                            {updateState.status === 'checking'
                              ? 'Checking...'
                              : 'Check for Updates Now'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {updateState.releaseNotes.length > 0 && (
                      <div className="pt-3 border-t border-[#e2ece0] space-y-1.5">
                        <div className="text-xs font-bold text-slate-800">
                          Included in Active Build (v{updateState.latestVersion})
                        </div>
                        <ul className="space-y-1 text-xs text-slate-600 list-disc list-inside">
                          {updateState.releaseNotes.map((note, idx) => (
                            <li key={idx}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 1: Voice & Assistant Controls */}
              {activeTab === 'voice' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs flex items-center justify-between gap-4">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">Spoken Screen Walkthroughs</div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        Bud reads instructions, gate codes, and quotes aloud when you tap on screens
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const newVal = !voiceEnabled;
                        setVoiceEnabled(newVal);
                        showSaveNotice(newVal ? 'Spoken voice turned on' : 'Spoken voice muted');
                      }}
                      className={`min-h-[36px] px-4 py-1.5 rounded-full font-bold text-xs cursor-pointer transition-colors ${
                        voiceEnabled ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {voiceEnabled ? 'SPEAKING ON' : 'MUTED'}
                    </button>
                  </div>

                  {/* Hands-Free Talk-Over (Duplex Voice clearly explained) */}
                  <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">Hands-Free Talk-Over</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-900 border border-cyan-300 font-bold">
                            Formerly "Duplex Voice"
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          Talk over Bud while he is speaking to immediately pause him without tapping your screen.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newVal = !duplexActive;
                          setDuplexActive(newVal);
                          showSaveNotice(
                            newVal
                              ? 'Hands-free talk-over enabled'
                              : 'Hands-free talk-over turned off (microphone peaceful)'
                          );
                        }}
                        className={`min-h-[36px] px-4 py-1.5 rounded-full font-bold text-xs cursor-pointer transition-colors ${
                          duplexActive ? 'bg-cyan-700 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {duplexActive ? 'ENABLED' : 'DISABLED'}
                      </button>
                    </div>

                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                      <strong>💡 Jesse & Jen Advice:</strong> Keep this <strong>DISABLED</strong> if you're working around loud lawnmowers or weed eaters. Keep it <strong>ENABLED</strong> when you're driving in the truck and want hands-free voice control.
                    </div>
                  </div>

                  {/* Bud Voice Engine & System TTS Availability Card */}
                  <div className="p-4 rounded-xl bg-white border-2 border-[#1a472a] shadow-2xs space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">
                            Bud’s Voice Engine & System TTS Availability
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300 font-bold">
                            Active: {lastTtsActiveSource}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Choose between Gemini 3.8 Neural TTS, Studio HD Voice, or your device’s built-in System TTS engine (Google / Samsung / Apple / Windows).
                        </p>
                      </div>
                    </div>

                    {/* 3 Engine Mode Buttons */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTtsEngine('gemini-neural-lite');
                          showSaveNotice('Voice engine switched to Gemini 3.8 Neural TTS (Fast)');
                        }}
                        className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          ttsEngine === 'gemini-neural-lite'
                            ? 'bg-emerald-50 border-[#1a472a] shadow-xs'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900">Gemini 3.8 Neural</span>
                          {ttsEngine === 'gemini-neural-lite' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1">
                          Low-latency neural voice (`gemini-3.8-flash-lite-tts`) with automatic System TTS offline fallback.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTtsEngine('gemini-neural-hd');
                          showSaveNotice('Voice engine switched to Gemini 3.8 Studio HD Voice');
                        }}
                        className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          ttsEngine === 'gemini-neural-hd'
                            ? 'bg-emerald-50 border-[#1a472a] shadow-xs'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900">Gemini Studio HD</span>
                          {ttsEngine === 'gemini-neural-hd' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1">
                          Richest expressive studio inflection (`gemini-3.8-flash-tts`) with natural cadence.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTtsEngine('system-tts');
                          refreshSystemVoices();
                          showSaveNotice('Voice engine locked to Device System / OS TTS Engine');
                        }}
                        className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          ttsEngine === 'system-tts'
                            ? 'bg-emerald-50 border-[#1a472a] shadow-xs'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900">System / Device TTS</span>
                          {ttsEngine === 'system-tts' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1">
                          Uses your phone or computer’s OS Text-to-Speech engine ({availableSystemVoices.length} system voices available · 100% offline).
                        </div>
                      </button>
                    </div>

                    {/* Neural Voice Persona & Speaking Style (shown when using Gemini Neural or Studio HD) */}
                    {ttsEngine !== 'system-tts' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                        <div>
                          <label className="block font-bold text-slate-800 text-xs mb-1">
                            Gemini Neural Voice Persona
                          </label>
                          <select
                            value={neuralVoiceName}
                            onChange={(e) => {
                              const next = e.target.value as any;
                              setNeuralVoiceName(next);
                              showSaveNotice(`Bud neural voice set to ${next}`);
                            }}
                            className="w-full h-9 px-3 rounded-lg border border-[#c4d4c0] bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                          >
                            <option value="Puck">Puck (Upbeat & Friendly Field Co-Pilot)</option>
                            <option value="Zephyr">Zephyr (Crisp & Natural Balanced Voice)</option>
                            <option value="Kore">Kore (Warm & Clear Office Dispatch)</option>
                            <option value="Charon">Charon (Deep & Steady Authority)</option>
                            <option value="Fenrir">Fenrir (Strong & Energetic Crew Lead)</option>
                            <option value="Aoede">Aoede (Smooth & Expressive Guide)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-800 text-xs mb-1">
                            Bud’s Speaking Style & Delivery
                          </label>
                          <select
                            value={ttsStylePreset}
                            onChange={(e) => {
                              const next = e.target.value as any;
                              setTtsStylePreset(next);
                              showSaveNotice('Bud speaking style updated');
                            }}
                            className="w-full h-9 px-3 rounded-lg border border-[#c4d4c0] bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                          >
                            <option value="friendly_copilot">Friendly Field Co-Pilot (Warm & Upbeat)</option>
                            <option value="crisp_dispatch">Crisp Route Dispatcher (Fast & Clear Numbers)</option>
                            <option value="calm_guide">Calm Step-by-Step Instructor (Steady & Reassuring)</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Installed System / OS TTS Voice Selector (always available so user can configure both primary System TTS and offline fallback) */}
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <label className="block font-bold text-slate-800 text-xs">
                            System / Device OS Text-to-Speech Voice ({availableSystemVoices.length} detected)
                          </label>
                          <p className="text-[11px] text-slate-500">
                            {ttsEngine === 'system-tts'
                              ? 'Currently active primary voice engine. Uses your Android / iOS / desktop system TTS settings.'
                              : 'Used automatically whenever you switch to System TTS or work in a no-signal yard.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            refreshSystemVoices();
                            showSaveNotice(`Refreshed system TTS voices (${availableSystemVoices.length} detected)`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Refresh System Voices</span>
                        </button>
                      </div>

                      <select
                        value={systemVoiceURI}
                        onChange={(e) => {
                          setSystemVoiceURI(e.target.value);
                          showSaveNotice(
                            e.target.value
                              ? 'System TTS voice updated'
                              : 'System TTS set to Auto-Best Natural OS Voice'
                          );
                        }}
                        className="w-full h-9 px-3 rounded-lg border border-[#c4d4c0] bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                      >
                        <option value="">
                          Auto-Select Best Natural System Voice (Recommended)
                        </option>
                        {availableSystemVoices.map((sv) => (
                          <option key={sv.voiceURI} value={sv.voiceURI}>
                            {sv.name} ({sv.lang}) {sv.localService ? '· On-Device' : '· Network HD'}
                            {sv.isDefault ? ' · System Default' : ''}
                          </option>
                        ))}
                      </select>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                        <strong>📱 How to change your phone’s System TTS Engine on Android:</strong> Open Android{' '}
                        <strong>Settings &rarr; Accessibility &rarr; Text-to-speech output</strong> (or{' '}
                        <strong>General Management &rarr; Text-to-speech</strong> on Samsung S26 Ultra) to pick{' '}
                        <strong>Speech Recognition &amp; Synthesis from Google</strong> or download high-quality offline voice packs, then tap{' '}
                        <strong>Refresh System Voices</strong> above.
                      </div>
                    </div>

                    {/* Speech Speed & Pitch Sliders + Live Voice Engine Test */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 text-xs">Bud’s Talking Speed</span>
                          <span className="font-mono font-bold text-emerald-800 text-xs">{speechRate}x</span>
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
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>Relaxed (0.75x)</span>
                          <span>Normal (1.0x)</span>
                          <span>Fast Field (1.5x)</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 text-xs">System TTS Voice Pitch</span>
                          <span className="font-mono font-bold text-emerald-800 text-xs">{speechPitch.toFixed(2)}</span>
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
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>Deeper (0.80)</span>
                          <span>Natural (1.00)</span>
                          <span>Bright (1.25)</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-600">
                        Engine Ready: <strong className="text-slate-900">{lastTtsActiveSource}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        {isSpeaking && (
                          <button
                            type="button"
                            onClick={stop}
                            className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 text-xs font-bold cursor-pointer"
                          >
                            Stop Audio
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (!voiceEnabled) setVoiceEnabled(true);
                            const opFirst =
                              activeOperatorId === 'jen-office'
                                ? 'Jen'
                                : activeOperatorId === 'it-support'
                                ? 'Drew'
                                : 'Jesse';
                            speak(
                              `Hey ${opFirst}! Bud voice check complete using ${
                                ttsEngine === 'system-tts'
                                  ? 'your device system text to speech engine'
                                  : ttsEngine === 'gemini-neural-hd'
                                  ? `Gemini Studio H D with ${neuralVoiceName}`
                                  : `Gemini Neural voice ${neuralVoiceName}`
                              }. Ready for your next yard stop!`,
                              { rate: speechRate, allowRepeat: true }
                            );
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Test Active Voice Engine</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Screen Clutter: Assistant ("Bud") & Indicator Toggles */}
                  <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3">
                    <div className="font-bold text-slate-900 text-sm">
                      Screen Clutter & Floating Assistant Controls
                    </div>
                    <p className="text-xs text-slate-600">
                      Hide or show floating assistant elements and one-time setup buttons to keep your screen clean while working in the field.
                    </p>

                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
                      <div>
                        <div className="font-bold text-slate-900 text-xs">Floating "Bud" Leaf Avatar</div>
                        <div className="text-[11px] text-slate-500">
                          Turn the draggable Bud leaf avatar on or off (Bud remains your single assistant via "Ask Bud" in the top bar)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !budVisible;
                          setBudVisible(next);
                          showSaveNotice(next ? 'Bud leaf avatar turned ON' : 'Bud leaf avatar turned OFF (Ask Bud still ready in top bar)');
                        }}
                        className={`min-h-[34px] px-4 py-1.5 rounded-full font-bold text-xs cursor-pointer transition-colors ${
                          budVisible ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {budVisible ? 'AVATAR ON' : 'AVATAR OFF'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
                      <div>
                        <div className="font-bold text-slate-900 text-xs">Floating Status & Mic Indicator</div>
                        <div className="text-[11px] text-slate-500">
                          Show or hide floating voice, mic listening, and offline status badges
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !indicatorVisible;
                          setIndicatorVisible(next);
                          showSaveNotice(next ? 'Status indicators shown' : 'Status indicators hidden');
                        }}
                        className={`min-h-[34px] px-4 py-1.5 rounded-full font-bold text-xs cursor-pointer transition-colors ${
                          indicatorVisible ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {indicatorVisible ? 'INDICATORS ON' : 'INDICATORS OFF'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <div>
                        <div className="font-bold text-slate-900 text-xs">One-Time Setup & Walkthrough Buttons</div>
                        <div className="text-[11px] text-slate-500">
                          App install and screen walkthrough buttons automatically hide after use ({Object.keys(completedWalkthroughs).length + (appInstallDismissed ? 1 : 0) + (invoiceOnboardingDismissed ? 1 : 0) + (settingsWizardCompleted ? 1 : 0)} completed/hidden)
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {settingsWizardCompleted && (
                          <button
                            type="button"
                            onClick={handleStartWizard}
                            className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Re-run Wizard</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            resetOneTimeActions();
                            showSaveNotice('Restored all one-time install & walkthrough buttons');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer border border-slate-300"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore Hidden Buttons</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Company & Phones */}
              {activeTab === 'operator' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3">
                    <div className="font-bold text-slate-900 text-sm">Active User on this Device</div>
                    <p className="text-xs text-slate-600">
                      {canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                        ? 'Drew IT Admin Mode active: switch between Jesse, Jen, or Drew views without re-entering credentials.'
                        : `Locked to signed-in account (${redbudAuth.getCurrentUser()?.email || 'not signed in'}). To switch to another operator, sign out and sign in with that user’s Google Workspace credentials.`}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) && activeOperatorId !== 'jesse-s26' && activeOperatorId !== 'jesse-pixel'}
                        onClick={() => {
                          onChangeOperator('Jesse Randolph (Field S26 Ultra)');
                          showSaveNotice('Active user switched to Jesse');
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          activeOperator === 'Jesse Randolph (Field S26 Ultra)'
                            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                            : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) || activeOperatorId === 'jesse-pixel'
                            ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                            : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>🚜 Jesse (Field Truck)</span>
                          {activeOperator === 'Jesse Randolph (Field S26 Ultra)' && <Check className="w-4 h-4 text-emerald-700" />}
                        </div>
                        <div className="text-[11px] font-normal text-slate-500 mt-1">
                          Samsung Galaxy S26 Ultra · Primary
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) && activeOperatorId !== 'jen-office'}
                        onClick={() => {
                          onChangeOperator('Jennifer Rowley (Office Dispatch)');
                          showSaveNotice('Active user switched to Jen');
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          activeOperator === 'Jennifer Rowley (Office Dispatch)'
                            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                            : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                            ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                            : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>📋 Jen (Office Dispatch)</span>
                          {activeOperator === 'Jennifer Rowley (Office Dispatch)' && <Check className="w-4 h-4 text-emerald-700" />}
                        </div>
                        <div className="text-[11px] font-normal text-slate-500 mt-1">
                          Office Dispatch · Billing &amp; Google Sheets
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) && activeOperatorId !== 'jesse-s26' && activeOperatorId !== 'jesse-pixel'}
                        onClick={() => {
                          onChangeOperator('Jesse Randolph (Pixel Backup)');
                          showSaveNotice('Active user switched to Jesse (Backup Phone)');
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          activeOperator === 'Jesse Randolph (Pixel Backup)'
                            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                            : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser()) || activeOperatorId === 'jesse-s26'
                            ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                            : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>📱 Jesse (Backup Phone)</span>
                          {activeOperator === 'Jesse Randolph (Pixel Backup)' && <Check className="w-4 h-4 text-emerald-700" />}
                        </div>
                        <div className="text-[11px] font-normal text-slate-500 mt-1">
                          Secondary Device Access
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={!canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())}
                        onClick={() => {
                          onChangeOperator('Drew (IT Support & Systems Engineer)');
                          showSaveNotice('Active user switched to Drew (IT Support)');
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          activeOperator.includes('Drew') || activeOperator.includes('Lane')
                            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 text-emerald-950 font-bold cursor-pointer'
                            : canSwitchOperatorWithoutCredentials(redbudAuth.getCurrentUser())
                            ? 'bg-white border-[#c4d4c0] text-slate-700 hover:bg-slate-50 cursor-pointer'
                            : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>💻 Drew (IT Support)</span>
                          {(activeOperator.includes('Drew') || activeOperator.includes('Lane')) && <Check className="w-4 h-4 text-emerald-700" />}
                        </div>
                        <div className="text-[11px] font-normal text-slate-500 mt-1">
                          Requires Drew Login ({DREW_IT_ALERT_EMAIL})
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Pricing Rules */}
              {activeTab === 'pricing' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">Standard Florida Yard Pricing</div>
                        <div className="text-xs text-slate-600">
                          Automated rates based on Central Florida lot square footage
                        </div>
                      </div>
                      {onOpenPricingModal && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenPricingModal();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#1a472a] text-white text-xs font-bold cursor-pointer hover:bg-[#143921]"
                        >
                          Advanced Tier Editor
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 text-xs">
                      <div className="p-3 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] text-center">
                        <div className="text-[10px] text-slate-500">Townhome (&lt;5k sq ft)</div>
                        <div className="text-base font-bold text-slate-900 mt-0.5">$45</div>
                        <div className="text-[10px] text-slate-600">per visit</div>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-400 text-center font-bold">
                        <div className="text-[10px] text-emerald-800">Standard Apopka Lot</div>
                        <div className="text-base font-bold text-emerald-950 mt-0.5">$65–$80</div>
                        <div className="text-[10px] text-emerald-700">up to 10k sq ft</div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] text-center">
                        <div className="text-[10px] text-slate-500">Large Corner Lot</div>
                        <div className="text-base font-bold text-slate-900 mt-0.5">$95</div>
                        <div className="text-[10px] text-slate-600">up to 20k sq ft</div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] text-center">
                        <div className="text-[10px] text-slate-500">Acreage Estate</div>
                        <div className="text-base font-bold text-slate-900 mt-0.5">$155+</div>
                        <div className="text-[10px] text-slate-600">over 0.5 acre</div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="font-bold text-slate-900">Standard Discounts Built-in:</div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span className="px-2 py-1 rounded-md bg-white border border-slate-300 font-semibold text-slate-700">
                          🎖️ 10% Military & First Responders
                        </span>
                        <span className="px-2 py-1 rounded-md bg-white border border-slate-300 font-semibold text-slate-700">
                          👴 10% Senior Citizens
                        </span>
                        <span className="px-2 py-1 rounded-md bg-white border border-slate-300 font-semibold text-slate-700">
                          🏘️ Neighbor Cluster Discount
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Google Sheets & Offline */}
              {activeTab === 'sync' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">Automatic Google Sheets Sync</div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Automatically synchronizes customers, quotes, and addresses to your master spreadsheet
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newVal = !autoSyncEnabled;
                          onToggleAutoSync(newVal);
                          showSaveNotice(newVal ? 'Auto-sync turned on' : 'Auto-sync turned off');
                        }}
                        className={`min-h-[36px] px-4 py-1.5 rounded-full font-bold text-xs cursor-pointer transition-colors ${
                          autoSyncEnabled ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {autoSyncEnabled ? 'AUTO-SYNC ON' : 'MANUAL'}
                      </button>
                    </div>

                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>Google Sheets OAuth & Drive Integration Active</span>
                      </div>
                      <p className="text-slate-600">
                        Jen can view and edit records directly in Google Sheets on her computer, and Jesse can pull updates in the truck with 1 tap.
                      </p>
                    </div>
                  </div>

                  {/* Offline Truck Mode */}
                  <div className="p-4 rounded-xl bg-white border border-[#c4d4c0] shadow-2xs space-y-2">
                    <div className="font-bold text-slate-900 text-sm">No-Signal Truck Safe Mode</div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      If you're in a rural pocket of Apopka, Plymouth, or Zellwood with zero cell reception, the app stores everything in your phone's memory. As soon as you get back on Highway 441, all new quotes and gate codes upload automatically.
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 5: Troubleshoot & Plain-English Help */}
              {activeTab === 'troubleshoot' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold block">Need help right now?</span>
                      <span>Tap any question below for Bud's plain English explanation.</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleStartWizard}
                      className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 font-bold text-amber-950 text-xs cursor-pointer shrink-0"
                    >
                      Walk Me Through Settings
                    </button>
                  </div>

                  {[
                    {
                      id: 'camera',
                      q: 'Camera or smart glasses not connecting',
                      a: "First, verify Bluetooth is turned on in your phone's settings. If you're wearing smart glasses, ensure the glasses battery is charged. If the glasses feed won't load, tap 'Use Phone Camera' on the Glasses screen to snap pictures directly with your Samsung Galaxy S26 Ultra camera!",
                    },
                    {
                      id: 'voice',
                      q: 'Bud keeps talking or interrupts too easily',
                      a: "Go to the 'Voice & Talk-Back' tab right here in Settings. Turn OFF 'Hands-Free Talk-Over'. That way, mower engine noise or wind won't accidentally cause Bud to pause. You can also lower Bud's talking speed or tap Mute anytime.",
                    },
                    {
                      id: 'sms',
                      q: 'How do I text an estimate to a customer?',
                      a: "On any quote card in the Dispatch Hub or Quote Builder, tap the green 'Text Quote' or 'Send SMS' button. Your phone will immediately open your regular text messaging app with a friendly, pre-written message containing the visit price, gate code, and route day ready to send!",
                    },
                    {
                      id: 'offline',
                      q: 'What happens if I lose cell service in the field?',
                      a: "You will never lose your work! The app has a zero-data-loss outbox that saves every photo, quote, and customer address directly on your phone's internal storage. Once you drive back into cell coverage, everything syncs automatically.",
                    },
                    {
                      id: 'sheets',
                      q: 'How does Google Sheets work with this app?',
                      a: "Google Sheets acts as your master customer workbook. When Jen or Jesse saves a quote or client, it creates a new row in your Google Sheet spreadsheet. You can open that sheet from any phone, laptop, or tablet.",
                    },
                  ].map((item) => {
                    const isOpen = expandedFaqId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-white border border-[#c4d4c0] overflow-hidden shadow-2xs"
                      >
                        <button
                          type="button"
                          onClick={() => toggleFaq(item.id)}
                          className="w-full p-3.5 text-left flex items-center justify-between gap-3 text-xs font-bold text-slate-900 hover:bg-slate-50 cursor-pointer"
                        >
                          <span>{item.q}</span>
                          {isOpen ? <ChevronDown className="w-4 h-4 text-emerald-700" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                        </button>
                        {isOpen && (
                          <div className="p-3.5 pt-0 text-xs text-slate-600 bg-emerald-50/40 border-t border-[#c4d4c0]/50 leading-relaxed">
                            {item.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Footer Action */}
            <div className="p-4 bg-[#e4ede1] border-t border-[#c4d4c0] flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
