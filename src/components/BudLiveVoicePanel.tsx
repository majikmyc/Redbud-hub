import React from 'react';
import {
  AudioLines,
  Mic,
  MicOff,
  PhoneOff,
  AlertCircle,
  Loader2,
  Volume2,
} from 'lucide-react';
import {
  GeminiLiveStatus,
  GeminiLiveVoiceName,
} from '../hooks/useGeminiLiveVoice';

const VOICE_OPTIONS: Array<{ id: GeminiLiveVoiceName; label: string }> = [
  { id: 'Zephyr', label: 'Zephyr' },
  { id: 'Puck', label: 'Puck' },
  { id: 'Charon', label: 'Charon' },
  { id: 'Kore', label: 'Kore' },
  { id: 'Fenrir', label: 'Fenrir' },
];

interface BudLiveVoicePanelProps {
  status: GeminiLiveStatus;
  voiceName: GeminiLiveVoiceName;
  onChangeVoice: (voice: GeminiLiveVoiceName) => void;
  isMicMuted: boolean;
  onToggleMicMute: () => void;
  isModelSpeaking: boolean;
  inputLevel: number;
  outputLevel: number;
  liveUserTranscript: string;
  liveModelTranscript: string;
  errorMessage: string | null;
  onClearError: () => void;
  onStartLive: () => void;
  onStopLive: () => void;
}

export const BudLiveVoicePanel: React.FC<BudLiveVoicePanelProps> = ({
  status,
  voiceName,
  onChangeVoice,
  isMicMuted,
  onToggleMicMute,
  isModelSpeaking,
  inputLevel,
  outputLevel,
  liveUserTranscript,
  liveModelTranscript,
  errorMessage,
  onClearError,
  onStartLive,
  onStopLive,
}) => {
  const isLive = status === 'live';
  const isConnecting = status === 'connecting';
  const activeLevel = isModelSpeaking ? outputLevel : inputLevel;

  const barMultipliers = [0.45, 0.85, 1.0, 0.72, 0.92, 0.55];

  return (
    <div
      className={`px-3 py-2.5 border-b transition-colors shrink-0 ${
        isLive
          ? 'bg-[#1a472a] text-white border-[#13361f]'
          : 'bg-[#ebf2e8] text-slate-900 border-[#c4d4c0]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              isLive
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-[#1a472a] text-emerald-200'
            }`}
          >
            {isConnecting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isModelSpeaking ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <AudioLines className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div
              className={`text-xs font-bold leading-tight truncate ${
                isLive ? 'text-white' : 'text-[#1a472a]'
              }`}
            >
              {isConnecting
                ? 'Connecting Live Voice...'
                : isLive
                ? isModelSpeaking
                  ? 'Bud Speaking Live'
                  : isMicMuted
                  ? 'Live Voice · Mic Muted'
                  : 'Bud Listening Live'
                : 'Real-Time Live Voice with Bud'}
            </div>
            <div
              className={`text-[10px] leading-tight truncate ${
                isLive ? 'text-emerald-200' : 'text-slate-600'
              }`}
            >
              {isLive
                ? `Speak naturally · Interrupt anytime · Voice: ${voiceName}`
                : 'Two-way hands-free voice conversation (Gemini 3.8 Live)'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isLive && !isConnecting && (
            <select
              aria-label="Bud Live Voice Persona"
              value={voiceName}
              onChange={(e) => onChangeVoice(e.target.value as GeminiLiveVoiceName)}
              className="h-[32px] px-2 rounded-lg border border-[#c4d4c0] bg-white text-[11px] font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  Voice: {v.label}
                </option>
              ))}
            </select>
          )}

          {isLive && (
            <button
              type="button"
              onClick={onToggleMicMute}
              className={`h-[32px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                isMicMuted
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
              title={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {isMicMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isMicMuted ? 'Muted' : 'Mute'}</span>
            </button>
          )}

          {isLive || isConnecting ? (
            <button
              type="button"
              onClick={onStopLive}
              className="h-[32px] px-3 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>End Voice</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartLive}
              className="h-[32px] px-3 rounded-lg bg-[#1a472a] hover:bg-[#13361f] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
            >
              <AudioLines className="w-3.5 h-3.5 text-emerald-300" />
              <span>Start Live Voice</span>
            </button>
          )}
        </div>
      </div>

      {/* Real-time Audio Meter & Streaming Transcripts while Live */}
      {isLive && (
        <div className="mt-2 pt-2 border-t border-white/15 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-end gap-1 h-4" aria-hidden="true">
              {barMultipliers.map((mult, idx) => {
                const heightPct = Math.max(
                  18,
                  Math.min(100, Math.round(activeLevel * mult * 100))
                );
                return (
                  <span
                    key={idx}
                    style={{ height: `${heightPct}%` }}
                    className={`w-1 rounded-full transition-all duration-75 ${
                      isModelSpeaking ? 'bg-amber-300' : 'bg-emerald-300'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-mono text-[10px] text-emerald-200">
              {isModelSpeaking
                ? 'Audio Out · 24 kHz'
                : isMicMuted
                ? 'Mic Muted'
                : 'Mic Active · 16 kHz'}
            </span>
          </div>

          {(liveUserTranscript || liveModelTranscript) && (
            <div className="space-y-1 text-[11px] leading-snug">
              {liveUserTranscript && (
                <p className="text-emerald-100">
                  <span className="font-bold text-white">You:</span> {liveUserTranscript}
                </p>
              )}
              {liveModelTranscript && (
                <p className="text-amber-100">
                  <span className="font-bold text-amber-300">Bud:</span> {liveModelTranscript}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Real Error Display */}
      {errorMessage && (
        <div className="mt-2 p-2 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px] flex items-start justify-between gap-2">
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-[#b91c1c] shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            className="text-[10px] font-bold underline text-[#b91c1c] shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};
