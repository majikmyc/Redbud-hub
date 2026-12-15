import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  CloudRain,
  Sun,
  Cloud,
  CloudSun,
  CloudLightning,
  Droplets,
  Wind,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Volume2,
  X,
  Clock,
  MessageSquare,
  Thermometer,
  ShieldAlert,
} from 'lucide-react';
import { WeatherCondition, RainDelayLevel } from '../types';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';

interface ApopkaWeatherContextValue {
  weather: WeatherCondition;
  isLoading: boolean;
  showDetailModal: boolean;
  setShowDetailModal: (open: boolean) => void;
  simulationMode: 'live' | 'delay' | 'advisory';
  setSimulationMode: (mode: 'live' | 'delay' | 'advisory') => void;
  bannerDismissed: boolean;
  setBannerDismissed: (dismissed: boolean) => void;
  fetchWeather: (sim?: 'live' | 'delay' | 'advisory') => Promise<void>;
  handleSpokenWeatherReport: () => void;
}

const FALLBACK_WEATHER: WeatherCondition = {
  location: 'Apopka, FL',
  temperature: 75,
  apparentTemperature: 77,
  humidity: 68,
  precipitationChance: 15,
  precipitationAmount: 0,
  windSpeed: 8,
  windGusts: 13,
  weatherCode: 2,
  conditionText: 'Partly Cloudy',
  rainDelayStatus: 'clear',
  rainDelayHeadline: 'Clear Turf Cutting Conditions',
  turfAdvice:
    'Optimal Central Florida turf conditions. Floratam and Bahia surfaces are dry and ready for commercial zero-turn blades and 90° concrete edging.',
  hourlyForecast: [
    { time: '12:00 PM', temp: 74, rainProbability: 10, precipitationInches: 0, isRainy: false },
    { time: '1:00 PM', temp: 76, rainProbability: 15, precipitationInches: 0, isRainy: false },
    { time: '2:00 PM', temp: 77, rainProbability: 20, precipitationInches: 0, isRainy: false },
    { time: '3:00 PM', temp: 76, rainProbability: 15, precipitationInches: 0, isRainy: false },
    { time: '4:00 PM', temp: 74, rainProbability: 15, precipitationInches: 0, isRainy: false },
    { time: '5:00 PM', temp: 72, rainProbability: 10, precipitationInches: 0, isRainy: false },
  ],
  updatedAt: 'Just now',
  isLive: false,
};

const ApopkaWeatherContext = createContext<ApopkaWeatherContextValue | null>(null);

export const ApopkaWeatherProvider: React.FC<{
  children: React.ReactNode;
  onWeatherChange?: (weather: WeatherCondition) => void;
}> = ({ children, onWeatherChange }) => {
  const [weather, setWeather] = useState<WeatherCondition>(FALLBACK_WEATHER);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showDetailModal, setShowDetailModal] = useState<boolean>(false);
  const [simulationMode, setSimulationMode] = useState<'live' | 'delay' | 'advisory'>('live');
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(false);
  const { speak } = useVoiceGuidance();

  const fetchWeather = useCallback(
    async (sim: 'live' | 'delay' | 'advisory' = 'live') => {
      setIsLoading(true);
      try {
        const url = sim === 'live' ? '/api/weather' : `/api/weather?simulate=${sim}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Weather check failed: ${res.status}`);
        const data: WeatherCondition = await res.json();
        setWeather(data);
        onWeatherChange?.(data);
        if (data.rainDelayStatus !== 'clear') {
          setBannerDismissed(false);
        }
      } catch {
        setWeather((prev) => ({
          ...prev,
          updatedAt: 'Offline Fallback (Apopka 32703)',
        }));
      } finally {
        setIsLoading(false);
      }
    },
    [onWeatherChange]
  );

  useEffect(() => {
    fetchWeather(simulationMode);
    const interval = setInterval(() => {
      fetchWeather(simulationMode);
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchWeather, simulationMode]);

  const handleSpokenWeatherReport = useCallback(() => {
    const statusNote =
      weather.rainDelayStatus === 'delay'
        ? 'Warning: Active rain delay is in effect. Commercial mowers should hold due to wet Floratam turf and deck clumping hazards.'
        : weather.rainDelayStatus === 'advisory'
        ? `Rain advisory in effect with a ${weather.precipitationChance} percent chance of showers. Monitor radar and complete front lawn edging first.`
        : 'Turf cutting conditions are clear across Apopka.';

    const speechText = `Apopka Field Weather Report for RedBud Lawn Maintenance. Current temperature is ${weather.temperature} degrees, feels like ${weather.apparentTemperature}, with ${weather.conditionText}. Rain probability is ${weather.precipitationChance} percent with winds at ${weather.windSpeed} miles per hour. ${statusNote} ${weather.turfAdvice}`;

    speak(speechText, { rate: 1.0 });
  }, [weather, speak]);

  return (
    <ApopkaWeatherContext.Provider
      value={{
        weather,
        isLoading,
        showDetailModal,
        setShowDetailModal,
        simulationMode,
        setSimulationMode,
        bannerDismissed,
        setBannerDismissed,
        fetchWeather,
        handleSpokenWeatherReport,
      }}
    >
      {children}
      <ApopkaWeatherDetailModal />
    </ApopkaWeatherContext.Provider>
  );
};

function useApopkaWeather(): ApopkaWeatherContextValue {
  const ctx = useContext(ApopkaWeatherContext);
  if (!ctx) {
    throw new Error('useApopkaWeather must be used within ApopkaWeatherProvider');
  }
  return ctx;
}

const renderWeatherIcon = (code: number, sizeClass: string, colorClass?: string) => {
  if (code >= 95) {
    return <CloudLightning className={`${sizeClass} shrink-0 ${colorClass || 'text-amber-400'}`} />;
  }
  if (code >= 61 || code >= 80) {
    return <CloudRain className={`${sizeClass} shrink-0 ${colorClass || 'text-cyan-400'}`} />;
  }
  if (code >= 51) {
    return <Droplets className={`${sizeClass} shrink-0 ${colorClass || 'text-sky-400'}`} />;
  }
  if (code === 3) {
    return <Cloud className={`${sizeClass} shrink-0 ${colorClass || 'text-slate-400'}`} />;
  }
  if (code === 1 || code === 2) {
    return <CloudSun className={`${sizeClass} shrink-0 ${colorClass || 'text-amber-400'}`} />;
  }
  return <Sun className={`${sizeClass} shrink-0 ${colorClass || 'text-amber-400'}`} />;
};

const generateRainDelaySmsHref = () => {
  const text = encodeURIComponent(
    `Hello from Jesse & Jen at RedBud Lawn Maintenance LLC. Due to active rain showers in Apopka, we have temporarily paused mowing to protect your turf from mower deck clogs and tire rutting. Your service is scheduled to resume as soon as the grass blades dry. Thank you!`
  );
  return `sms:?&body=${text}`;
};

/**
 * Compact 34px Weather Button Chip for the Top Header Bar
 * (Never injects a full-width alert banner inside the header flex row)
 */
export const ApopkaWeatherTopBar: React.FC = () => {
  const { weather, setShowDetailModal } = useApopkaWeather();

  const renderStatusPill = (status: RainDelayLevel) => {
    switch (status) {
      case 'delay':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold bg-[#9e2220] text-white whitespace-nowrap leading-none">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>Rain Delay</span>
          </span>
        );
      case 'advisory':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-500 text-slate-950 whitespace-nowrap leading-none">
            <Droplets className="w-3 h-3 shrink-0" />
            <span>Advisory</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[#1c4c2b] text-[#f8f8f3] whitespace-nowrap leading-none">
            <CheckCircle2 className="w-3 h-3 text-emerald-300 shrink-0" />
            <span>Turf Clear</span>
          </span>
        );
    }
  };

  return (
    <button
      type="button"
      onClick={() => setShowDetailModal(true)}
      className="h-[34px] px-2.5 rounded-lg bg-[#f8f8f3] hover:bg-[#eef2e8] text-[#1c4c2b] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-[#c5d3c0] shadow-2xs shrink-0 whitespace-nowrap"
      title="Inspect Apopka weather, radar forecast, and rain delay status"
    >
      <span className="inline-flex items-center gap-1">
        {renderWeatherIcon(weather.weatherCode, 'w-4 h-4', 'text-[#9e2220]')}
        <span className="font-mono font-bold text-[#1c4c2b] tabular-nums">
          {weather.temperature}°F
        </span>
      </span>

      <span className="text-[#9e2220] font-bold hidden sm:inline" aria-hidden="true">
        ·
      </span>

      <span className="hidden sm:inline-flex items-center gap-0.5 text-slate-700 text-[11px] font-mono tabular-nums font-semibold">
        <Droplets className="w-3 h-3 text-[#1c4c2b] shrink-0" />
        <span>{weather.precipitationChance}%</span>
      </span>

      <span className="shrink-0">{renderStatusPill(weather.rainDelayStatus)}</span>
    </button>
  );
};

/**
 * Dedicated Full-Width Red/Amber Rain Delay Alert Banner
 * Rendered cleanly outside <header> so it fits neatly across Desktop & Android screens
 */
export const ApopkaWeatherAlertBanner: React.FC = () => {
  const {
    weather,
    bannerDismissed,
    setBannerDismissed,
    setShowDetailModal,
    handleSpokenWeatherReport,
  } = useApopkaWeather();

  if (weather.rainDelayStatus === 'clear' || bannerDismissed) {
    return null;
  }

  const isDelay = weather.rainDelayStatus === 'delay';

  return (
    <aside
      role="alert"
      aria-label="Apopka Field Rain Delay Notification"
      className={`no-print w-full px-3 sm:px-5 lg:px-8 py-2.5 border-b transition-colors ${
        isDelay
          ? 'bg-[#8b1a18] text-[#fdf2f2] border-[#661210]'
          : 'bg-amber-800 text-amber-50 border-amber-950'
      }`}
    >
      <div className="w-full max-w-[1720px] 2xl:max-w-[1920px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        {/* Left: Status Icon + Headline + Readable Advice */}
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              isDelay ? 'bg-[#6b1210] text-rose-100' : 'bg-amber-900 text-amber-100'
            }`}
          >
            {isDelay ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <Droplets className="w-4 h-4 shrink-0" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p className="font-brand-serif font-bold text-sm sm:text-[15px] leading-snug text-white">
                {weather.rainDelayHeadline}
              </p>
              <span className="text-[11px] font-mono tabular-nums text-white/80 whitespace-nowrap">
                · Apopka Radar ({weather.temperature}°F · {weather.precipitationChance}% rain)
              </span>
            </div>
            <p className="text-xs text-white/90 mt-0.5 leading-snug max-w-4xl">
              {weather.turfAdvice}
            </p>
          </div>
        </div>

        {/* Right: Uniform Height Single-Line Action Controls */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap justify-end">
          <button
            type="button"
            onClick={handleSpokenWeatherReport}
            className="h-8 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white font-sans font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border border-white/20"
            title="Listen to spoken weather briefing"
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>Hear Alert</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDetailModal(true)}
            className="h-8 px-3 rounded-lg bg-[#f8f8f3] hover:bg-white text-[#1c4c2b] font-sans font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer shadow-2xs"
          >
            <span>Radar &amp; Hourly Plan</span>
          </button>

          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            title="Dismiss weather banner"
            aria-label="Dismiss weather banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

/**
 * Portaled Detailed Apopka Weather & Turf Safety Modal
 * Mounted on document.body so header backdrop-blur never traps or clips it
 */
const ApopkaWeatherDetailModal: React.FC = () => {
  const {
    weather,
    isLoading,
    showDetailModal,
    setShowDetailModal,
    simulationMode,
    setSimulationMode,
    fetchWeather,
    handleSpokenWeatherReport,
  } = useApopkaWeather();

  if (!showDetailModal || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Apopka Field Weather & Rain Delay Radar"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) setShowDetailModal(false);
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-[#f8f8f3] rounded-2xl sm:rounded-3xl border-2 border-[#1c4c2b] shadow-2xl p-4 sm:p-6 space-y-5 my-auto">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#c5d3c0]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                weather.rainDelayStatus === 'delay'
                  ? 'bg-[#9e2220] text-white'
                  : weather.rainDelayStatus === 'advisory'
                  ? 'bg-amber-600 text-white'
                  : 'bg-[#1c4c2b] text-emerald-200'
              }`}
            >
              {renderWeatherIcon(weather.weatherCode, 'w-6 h-6', 'text-white')}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#9e2220] font-semibold">
                <span>Apopka, FL Station (32703 / 32712)</span>
                {weather.isLive && (
                  <span className="text-emerald-800">· Live Radar</span>
                )}
              </div>
              <h3 className="font-brand-serif text-xl sm:text-2xl font-bold text-[#1c4c2b] leading-tight mt-0.5">
                Field Conditions &amp; Rain Delay Radar
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDetailModal(false)}
            className="h-9 w-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-[#eef2e8] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label="Close weather modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Column Metric Grid (2x2 on Android, 4x1 on Desktop) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="p-3 rounded-xl bg-white border border-[#c5d3c0]">
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Thermometer className="w-3.5 h-3.5 text-[#9e2220] shrink-0" />
              <span className="truncate">Temperature</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {weather.temperature}°F
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              Feels like {weather.apparentTemperature}°F
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#c5d3c0]">
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
              <span className="truncate">Rain Chance</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {weather.precipitationChance}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              {weather.precipitationAmount > 0
                ? `${weather.precipitationAmount}" recorded`
                : 'No active rain'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#c5d3c0]">
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Wind className="w-3.5 h-3.5 text-[#1c4c2b] shrink-0" />
              <span className="truncate">Wind &amp; Gusts</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {weather.windSpeed} mph
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              Gusts to {weather.windGusts} mph
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#c5d3c0]">
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Cloud className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span className="truncate">Conditions</span>
            </div>
            <div className="text-sm font-bold text-slate-900 mt-1.5 leading-snug line-clamp-1">
              {weather.conditionText}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
              Humidity: {weather.humidity}%
            </div>
          </div>
        </div>

        {/* Turf Safety Advisory Callout */}
        <div
          className={`p-3.5 sm:p-4 rounded-2xl border space-y-1.5 ${
            weather.rainDelayStatus === 'delay'
              ? 'bg-rose-50 border-[#9e2220]/50 text-rose-950'
              : weather.rainDelayStatus === 'advisory'
              ? 'bg-amber-50 border-amber-500/60 text-amber-950'
              : 'bg-[#eef2e8] border-[#1c4c2b]/40 text-[#1c4c2b]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert
                className={`w-4 h-4 shrink-0 ${
                  weather.rainDelayStatus === 'delay'
                    ? 'text-[#9e2220]'
                    : weather.rainDelayStatus === 'advisory'
                    ? 'text-amber-700'
                    : 'text-[#1c4c2b]'
                }`}
              />
              <h4 className="font-bold text-sm sm:text-base leading-snug">
                {weather.rainDelayHeadline}
              </h4>
            </div>
            <span className="text-[11px] font-mono font-bold uppercase tracking-wide opacity-80">
              {weather.rainDelayStatus}
            </span>
          </div>
          <p className="text-xs leading-relaxed opacity-90">{weather.turfAdvice}</p>
        </div>

        {/* 6-Hour Precipitation Timeline */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-600">
            <span className="font-semibold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Next 6 Hours (Apopka Dispatch)</span>
            </span>
            <span className="font-mono text-[11px] tabular-nums">Updated {weather.updatedAt}</span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {weather.hourlyForecast.map((slot, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl text-center space-y-1 border ${
                  slot.isRainy
                    ? 'bg-rose-100/75 border-rose-300 text-rose-950'
                    : slot.rainProbability >= 25
                    ? 'bg-amber-100/60 border-amber-300 text-amber-950'
                    : 'bg-white border-[#c5d3c0] text-slate-800'
                }`}
              >
                <div className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
                  {slot.time}
                </div>
                <div className="text-sm font-bold font-mono tabular-nums">{slot.temp}°</div>
                <div className="flex items-center justify-center gap-0.5 text-[11px] font-mono tabular-nums font-bold">
                  <Droplets className="w-3 h-3 text-cyan-700 shrink-0" />
                  <span>{slot.rainProbability}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Controls: Test Modes + Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#c5d3c0]">
          {/* Simulation Mode Segmented Control */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#e3ebe0] rounded-xl border border-[#c5d3c0] text-xs overflow-x-auto no-scrollbar max-w-full">
            <span className="text-[10px] font-bold text-slate-600 px-1.5 whitespace-nowrap">
              Mode:
            </span>
            <button
              type="button"
              onClick={() => {
                setSimulationMode('live');
                fetchWeather('live');
              }}
              className={`h-7 px-2.5 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                simulationMode === 'live'
                  ? 'bg-[#1c4c2b] text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Live
            </button>
            <button
              type="button"
              onClick={() => {
                setSimulationMode('delay');
                fetchWeather('delay');
              }}
              className={`h-7 px-2.5 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                simulationMode === 'delay'
                  ? 'bg-[#9e2220] text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Rain Delay
            </button>
            <button
              type="button"
              onClick={() => {
                setSimulationMode('advisory');
                fetchWeather('advisory');
              }}
              className={`h-7 px-2.5 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                simulationMode === 'advisory'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Advisory
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 justify-end">
            <button
              type="button"
              onClick={handleSpokenWeatherReport}
              className="h-9 px-3 rounded-xl bg-white hover:bg-[#eef2e8] text-[#1c4c2b] text-xs font-bold inline-flex items-center gap-1.5 border border-[#c5d3c0] whitespace-nowrap cursor-pointer transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>Spoken Briefing</span>
            </button>

            {weather.rainDelayStatus !== 'clear' && (
              <a
                href={generateRainDelaySmsHref()}
                className="h-9 px-3 rounded-xl bg-[#9e2220] hover:bg-[#821a18] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Rain Delay SMS</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => fetchWeather(simulationMode)}
              disabled={isLoading}
              className="h-9 px-3 rounded-xl bg-[#1c4c2b] hover:bg-[#14381f] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
