import React, { useState } from 'react';
import {
  X,
  Sparkles,
  CloudSun,
  Glasses,
  Calculator,
  Users,
  MessageSquareText,
  Volume2,
  CheckCircle2,
  Circle,
  ArrowRight,
  ShieldAlert,
  ThumbsUp,
  Smartphone,
  ChevronRight,
  PhoneCall,
  Flame,
} from 'lucide-react';
import { NavigationTab, QuoteItem, ClientProfile, JesseEasyGuideStep } from '../types';
import { JESSE_EASY_STEPS } from '../data/initialData';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';

interface JesseEasyModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: NavigationTab) => void;
  quotes: QuoteItem[];
  clients: ClientProfile[];
  onOpenVoiceAssistant: () => void;
  onOpenInstallApp?: () => void;
}

export const JesseEasyModeModal: React.FC<JesseEasyModeModalProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
  quotes,
  clients,
  onOpenVoiceAssistant,
  onOpenInstallApp,
}) => {
  const { speak, appInstallDismissed, setAppInstallDismissed } = useVoiceGuidance();
  const [completedStepIds, setCompletedStepIds] = useState<string[]>(['step-weather-route']);
  const [activeTabPreview, setActiveTabPreview] = useState<string>('workday');

  if (!isOpen) return null;

  const toggleStepCompleted = (stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  };

  const owingClients = clients.filter((c) => (c.outstandingBalance || 0) > 0);
  const totalOwing = owingClients.reduce((sum, c) => sum + (c.outstandingBalance || 0), 0);

  const handleAction = (tab: NavigationTab, stepTitle: string) => {
    speak(`Opening ${stepTitle}. You're doing great, Jesse.`);
    onNavigateTab(tab);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl bg-[#f4f8f2] rounded-3xl border-2 border-[#1a472a] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Big High-Contrast Header for Jesse */}
        <div className="bg-[#1a472a] text-white p-5 sm:p-6 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-[#b91c1c] text-white flex items-center justify-center shadow-md shrink-0">
              <RedbudLeaf size={28} color="#ffffff" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-800 text-emerald-200">
                  Jesse's Easy View
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-400 text-amber-950 font-bold">
                  Big Buttons · No Tech Jargon
                </span>
              </div>
              <h2 className="font-brand-serif text-2xl sm:text-3xl font-bold mt-1 text-white">
                Simple Field Workday
              </h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                Everything you need in 5 simple taps. Big buttons you can tap with work gloves on.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-emerald-900/60 hover:bg-emerald-800 text-white transition-colors cursor-pointer shrink-0"
            aria-label="Close Easy Mode"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Quick Voice Bar */}
        <div className="bg-[#e4ece0] border-b border-[#c4d4c0] px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1a472a]">
            <Sparkles className="w-4 h-4 text-[#b91c1c]" />
            <span>Bud the Leaf is ready to help guide you:</span>
          </div>
          <button
            type="button"
            onClick={() => {
              speak(
                'Hey Jesse! You have five simple tasks today. Check your rain delay, scan gates with your glasses, tap out a quote, check who owes money, or ask me anything!'
              );
            }}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] shadow-xs cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#b91c1c]" />
            <span>Read Steps Aloud</span>
          </button>
        </div>

        {/* Big Button Grid: Jesse's 4 Primary Actions */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#b91c1c]" />
              <span>Tap What You Want to Do Right Now:</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Button 1: Smart Glasses & Gate Code Scanner */}
              <button
                type="button"
                onClick={() => handleAction('glasses', 'Smart Glasses Camera & Gate Code Scanner')}
                className="p-4 rounded-2xl bg-white hover:bg-emerald-50/80 border-2 border-[#1a472a]/30 hover:border-[#1a472a] text-left transition-all shadow-xs group cursor-pointer flex items-start gap-3.5"
              >
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-[#1a472a] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Glasses className="w-6 h-6 text-[#1a472a]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 group-hover:text-[#1a472a] flex items-center justify-between">
                    <span>1. Scan Gate & House</span>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1a472a]" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    Point your glasses or phone camera at gate keypad. Reads code out loud!
                  </p>
                  <span className="inline-block mt-2 text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold">
                    Hands-Free OCR
                  </span>
                </div>
              </button>

              {/* Button 2: 3-Tap Price Quote & Door Hanger */}
              <button
                type="button"
                onClick={() => handleAction('quote', 'Price Quoter & Door Hanger')}
                className="p-4 rounded-2xl bg-white hover:bg-emerald-50/80 border-2 border-[#1a472a]/30 hover:border-[#1a472a] text-left transition-all shadow-xs group cursor-pointer flex items-start gap-3.5"
              >
                <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Calculator className="w-6 h-6 text-amber-800" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 group-hover:text-[#1a472a] flex items-center justify-between">
                    <span>2. Make a Fast Quote</span>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1a472a]" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    Pick lot size, pick grass type, tap save. Prints door hanger ready for front door.
                  </p>
                  <span className="inline-block mt-2 text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-900 font-bold">
                    3 Easy Taps
                  </span>
                </div>
              </button>

              {/* Button 3: Check Who Owes Money */}
              <button
                type="button"
                onClick={() => handleAction('clients', 'Who Owes Money')}
                className="p-4 rounded-2xl bg-white hover:bg-rose-50/80 border-2 border-[#b91c1c]/40 hover:border-[#b91c1c] text-left transition-all shadow-xs group cursor-pointer flex items-start gap-3.5"
              >
                <div className="w-12 h-12 rounded-xl bg-rose-100 text-[#b91c1c] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Users className="w-6 h-6 text-[#b91c1c]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 group-hover:text-[#b91c1c] flex items-center justify-between">
                    <span>3. Who Owes Money</span>
                    <span className="text-[11px] font-bold text-[#b91c1c]">${totalOwing}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    {owingClients.length} customer{owingClients.length !== 1 ? 's' : ''} have unpaid balances. Tap to text them your Zelle info.
                  </p>
                  <span className="inline-block mt-2 text-[10px] font-mono px-2 py-0.5 rounded bg-rose-50 text-rose-800 font-bold">
                    1-Tap SMS Reminder
                  </span>
                </div>
              </button>

              {/* Button 4: Talk to Bud & Voice Assistant */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVoiceAssistant();
                }}
                className="p-4 rounded-2xl bg-white hover:bg-emerald-50/80 border-2 border-[#1a472a]/30 hover:border-[#1a472a] text-left transition-all shadow-xs group cursor-pointer flex items-start gap-3.5"
              >
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-[#1a472a] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <MessageSquareText className="w-6 h-6 text-[#1a472a]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 group-hover:text-[#1a472a] flex items-center justify-between">
                    <span>4. Speak Aloud to Bud</span>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1a472a]" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    Just talk normally! "Bud, quote 75 dollars on Wekiva Springs Rd for weekly mow."
                  </p>
                  <span className="inline-block mt-2 text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold">
                    Hands-Free Voice
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* 5-Step Daily Checklist for Jesse */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Daily Routine Checklist ({completedStepIds.length}/5 Done)</span>
              </h3>
              <span className="text-[11px] text-slate-500 font-medium">
                Tap circle to mark complete
              </span>
            </div>

            <div className="space-y-2">
              {JESSE_EASY_STEPS.map((step: JesseEasyGuideStep) => {
                const isDone = completedStepIds.includes(step.id);
                return (
                  <div
                    key={step.id}
                    className={`p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                      isDone
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-white border-[#c4d4c0]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleStepCompleted(step.id)}
                      className="mt-0.5 text-emerald-700 hover:scale-110 transition-transform cursor-pointer"
                      title={isDone ? 'Mark as incomplete' : 'Mark as complete'}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${
                            isDone ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {step.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (step.id === 'step-bud-leaf') {
                              onClose();
                              onOpenVoiceAssistant();
                            } else {
                              handleAction(step.targetTab, step.title);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#ebf2e8] hover:bg-[#1a472a] text-[#1a472a] hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                        >
                          <span>{step.actionButtonLabel}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                        {step.explanation}
                      </p>

                      {step.tips && step.tips.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {step.tips.map((tip: string, idx: number) => (
                            <span
                              key={idx}
                              className="text-[10px] font-medium text-emerald-900 bg-emerald-100/60 px-2 py-0.5 rounded"
                            >
                              💡 {tip}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="p-4 bg-[#edf3ea] border-t border-[#c4d4c0] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <Smartphone className="w-4 h-4 text-emerald-700" />
            <span>Google Pixel & Galaxy S26 Ultra Ready</span>
          </div>

          <div className="flex items-center gap-2">
            {onOpenInstallApp && !appInstallDismissed && (
              <button
                type="button"
                onClick={() => {
                  setAppInstallDismissed(true);
                  onClose();
                  onOpenInstallApp();
                }}
                className="px-3 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs border border-emerald-600/50"
              >
                <Smartphone className="w-3.5 h-3.5 text-emerald-200" />
                <span>📲 Install on Pixel / Phone</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-[#1a472a] text-white font-bold hover:bg-[#143921] transition-colors cursor-pointer shadow-xs"
            >
              Back to App
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
