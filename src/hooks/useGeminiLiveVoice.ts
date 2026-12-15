import { useCallback, useEffect, useRef, useState } from 'react';
import { isStopListeningPhrase } from '../context/VoiceGuidanceContext';

export type GeminiLiveVoiceName = 'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir';

export type GeminiLiveStatus = 'idle' | 'connecting' | 'live' | 'error';

export interface UseGeminiLiveVoiceOptions {
  mode?: 'bud' | 'drew_it_ops';
  operatorName: string;
  operatorRole: string;
  workspaceContext: string;
  onTurnCommitted?: (turn: { userText: string; modelText: string }) => void;
  onStopCommandDetected?: (transcript: string) => void;
  onSessionStarted?: () => void;
}

const TARGET_INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

function downsampleFloat32(
  input: Float32Array,
  inputRate: number,
  targetRate: number
): Float32Array {
  if (inputRate === targetRate || inputRate <= 0) {
    return input;
  }
  const ratio = inputRate / targetRate;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += input[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function pcm16Base64ToAudioBuffer(
  audioCtx: AudioContext,
  base64: string
): { buffer: AudioBuffer; rms: number } {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const audioBuffer = audioCtx.createBuffer(1, Math.max(1, sampleCount), OUTPUT_SAMPLE_RATE);
  const channel = audioBuffer.getChannelData(0);

  let sumSq = 0;
  for (let i = 0; i < sampleCount; i++) {
    const int16 = view.getInt16(i * 2, true);
    const val = int16 / 32768;
    channel[i] = val;
    sumSq += val * val;
  }
  const rms = sampleCount > 0 ? Math.sqrt(sumSq / sampleCount) : 0;
  return { buffer: audioBuffer, rms };
}

export function useGeminiLiveVoice(options: UseGeminiLiveVoiceOptions) {
  const [status, setStatus] = useState<GeminiLiveStatus>('idle');
  const [voiceName, setVoiceName] = useState<GeminiLiveVoiceName>('Zephyr');
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState<boolean>(false);
  const [inputLevel, setInputLevel] = useState<number>(0);
  const [outputLevel, setOutputLevel] = useState<number>(0);
  const [liveUserTranscript, setLiveUserTranscript] = useState<string>('');
  const [liveModelTranscript, setLiveModelTranscript] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Use refs for every value read inside WebSocket or onaudioprocess callbacks
  const mode = options.mode || 'bud';
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const isMicMutedRef = useRef(isMicMuted);
  isMicMutedRef.current = isMicMuted;

  const voiceNameRef = useRef(voiceName);
  voiceNameRef.current = voiceName;

  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const userTranscriptAccRef = useRef<string>('');
  const modelTranscriptAccRef = useRef<string>('');
  const outputDecayTimerRef = useRef<number | null>(null);

  const stopScheduledPlayback = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore already-stopped sources
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsModelSpeaking(false);
    setOutputLevel(0);
  }, []);

  const disconnect = useCallback(() => {
    stopScheduledPlayback();

    if (outputDecayTimerRef.current) {
      window.clearTimeout(outputDecayTimerRef.current);
      outputDecayTimerRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // ignore
      }
    }

    userTranscriptAccRef.current = '';
    modelTranscriptAccRef.current = '';
    setInputLevel(0);
    setOutputLevel(0);
    setIsModelSpeaking(false);
    setIsMicMuted(false);
    setLiveUserTranscript('');
    setLiveModelTranscript('');
    setStatus('idle');
  }, [stopScheduledPlayback]);

  // Automatically disconnect when user invokes Stop Listening anywhere in the app
  useEffect(() => {
    const handleGlobalStop = () => {
      if (wsRef.current) {
        disconnect();
      }
    };
    window.addEventListener('redbud-stop-all-listening', handleGlobalStop);
    return () => {
      window.removeEventListener('redbud-stop-all-listening', handleGlobalStop);
      disconnect();
    };
  }, [disconnect]);

  const scheduleAudioChunk = useCallback((base64Pcm: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const { buffer, rms } = pcm16Base64ToAudioBuffer(ctx, base64Pcm);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    if (nextStartTimeRef.current < now) {
      nextStartTimeRef.current = now + 0.02;
    }
    const startAt = nextStartTimeRef.current;
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    setIsModelSpeaking(true);
    setOutputLevel(Math.min(1, rms * 3.8));

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsModelSpeaking(false);
        setOutputLevel(0);
      }
    };

    try {
      source.start(startAt);
    } catch {
      activeSourcesRef.current.delete(source);
    }
  }, []);

  const connect = useCallback(
    async (overrideVoice?: GeminiLiveVoiceName) => {
      if (wsRef.current) {
        disconnect();
      }

      setErrorMessage(null);
      setStatus('connecting');
      setLiveUserTranscript('');
      setLiveModelTranscript('');
      userTranscriptAccRef.current = '';
      modelTranscriptAccRef.current = '';

      if (overrideVoice) {
        setVoiceName(overrideVoice);
        voiceNameRef.current = overrideVoice;
      }

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setErrorMessage('Microphone access is not supported in this browser.');
        setStatus('error');
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: TARGET_INPUT_SAMPLE_RATE,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? `Microphone permission denied or unavailable: ${err.message}`
            : 'Unable to access microphone for Live Voice.';
        setErrorMessage(msg);
        setStatus('error');
        return;
      }

      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      const inputCtx = new AudioCtx({ sampleRate: TARGET_INPUT_SAMPLE_RATE });
      const outputCtx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;

      if (inputCtx.state === 'suspended') {
        await inputCtx.resume().catch(() => {});
      }
      if (outputCtx.state === 'suspended') {
        await outputCtx.resume().catch(() => {});
      }

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${window.location.host}/api/live`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'setup',
            mode: optionsRef.current.mode || 'bud',
            voiceName: overrideVoice || voiceNameRef.current,
            operatorName: optionsRef.current.operatorName,
            operatorRole: optionsRef.current.operatorRole,
            workspaceContext: optionsRef.current.workspaceContext,
          })
        );

        // Start 16kHz PCM microphone streaming once socket is open
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        sourceNodeRef.current = source;
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          const currentWs = wsRef.current;
          if (!currentWs || currentWs.readyState !== WebSocket.OPEN) return;

          const rawInput = e.inputBuffer.getChannelData(0);
          if (isMicMutedRef.current) {
            setInputLevel(0);
            return;
          }

          let sumSq = 0;
          for (let i = 0; i < rawInput.length; i++) {
            sumSq += rawInput[i] * rawInput[i];
          }
          const rms = Math.sqrt(sumSq / rawInput.length);
          setInputLevel(Math.min(1, rms * 5.2));

          const pcm16k = downsampleFloat32(
            rawInput,
            inputCtx.sampleRate,
            TARGET_INPUT_SAMPLE_RATE
          );
          const base64Audio = float32ToPcm16Base64(pcm16k);
          try {
            currentWs.send(JSON.stringify({ type: 'audio', audio: base64Audio }));
          } catch {
            // ignore transient send failure during close
          }
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          setStatus('live');
          setErrorMessage(null);
          optionsRef.current.onSessionStarted?.();
          return;
        }

        if (msg.type === 'audio' && typeof msg.audio === 'string') {
          scheduleAudioChunk(msg.audio);
          return;
        }

        if (msg.type === 'interrupted') {
          stopScheduledPlayback();
          return;
        }

        if (msg.type === 'inputTranscript' && typeof msg.text === 'string') {
          const nextUser = `${userTranscriptAccRef.current}${msg.text}`;
          userTranscriptAccRef.current = nextUser;
          setLiveUserTranscript(nextUser.trim());

          if (isStopListeningPhrase(nextUser)) {
            const detected = nextUser.trim();
            disconnect();
            optionsRef.current.onStopCommandDetected?.(detected);
          }
          return;
        }

        if (msg.type === 'outputTranscript' && typeof msg.text === 'string') {
          const nextModel = `${modelTranscriptAccRef.current}${msg.text}`;
          modelTranscriptAccRef.current = nextModel;
          setLiveModelTranscript(nextModel.trim());
          return;
        }

        if (msg.type === 'turnComplete') {
          const finalUser = userTranscriptAccRef.current.trim();
          const finalModel = modelTranscriptAccRef.current.trim();
          if (finalUser || finalModel) {
            optionsRef.current.onTurnCommitted?.({
              userText: finalUser,
              modelText: finalModel,
            });
          }
          userTranscriptAccRef.current = '';
          modelTranscriptAccRef.current = '';
          setLiveUserTranscript('');
          setLiveModelTranscript('');
          return;
        }

        if (msg.type === 'error') {
          const errText =
            typeof msg.error === 'string'
              ? msg.error
              : 'Live voice connection encountered an error.';
          disconnect();
          setErrorMessage(errText);
          setStatus('error');
          return;
        }

        if (msg.type === 'closed') {
          disconnect();
        }
      };

      ws.onerror = () => {
        disconnect();
        setErrorMessage('Could not connect to the Gemini Live voice server.');
        setStatus('error');
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          disconnect();
        }
      };
    },
    [disconnect, scheduleAudioChunk, stopScheduledPlayback]
  );

  const sendLiveText = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ type: 'text', text: trimmed }));
    return true;
  }, []);

  const toggleMicMute = useCallback(() => {
    setIsMicMuted((prev) => !prev);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || mode !== 'bud') return;
    window.dispatchEvent(
      new CustomEvent('redbud-live-voice-status', {
        detail: {
          status,
          isActive: status === 'live' || status === 'connecting',
        },
      })
    );
  }, [status, mode]);

  return {
    status,
    isLive: status === 'live',
    isConnecting: status === 'connecting',
    voiceName,
    setVoiceName,
    isMicMuted,
    toggleMicMute,
    isModelSpeaking,
    inputLevel,
    outputLevel,
    liveUserTranscript,
    liveModelTranscript,
    errorMessage,
    clearError: () => setErrorMessage(null),
    connect,
    disconnect,
    sendLiveText,
  };
}
