import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  MapPin,
  Navigation,
  KeyRound,
  Phone,
  CheckCircle2,
  Clock,
  Edit3,
  Printer,
  Compass,
  Car,
  Sparkles,
  Filter,
  WifiOff,
} from 'lucide-react';
import { QuoteItem, QuoteStatus } from '../types';
import { RedbudLeaf } from './RedbudBrandLogo';
import { offlineQueue } from '../services/offlineQueueService';

interface DispatchRouteMapCardProps {
  quotes: QuoteItem[];
  statusFilter: 'All' | QuoteStatus;
  onSelectStatusFilter?: (status: 'All' | QuoteStatus) => void;
  onUpdateQuoteStatus: (id: string, status: QuoteStatus) => void;
  onEditQuote: (quote: QuoteItem) => void;
  onOpenPrintEstimate: (quote: QuoteItem) => void;
  onOpenRouteOptimizer?: () => void;
}

// RedBud Central Equipment Depot (Start & Finish Anchor)
const REDBUD_DEPOT = {
  name: 'RedBud Central Equipment Depot',
  address: '512 S Park Ave, Apopka, FL 32703',
  lat: 28.6738,
  lng: -81.5115,
};

// Known Apopka / Central Florida neighborhood & street coordinate anchors
const APOPKA_COORDINATE_ANCHORS: Record<string, { lat: number; lng: number }> = {
  '1428 wekiva springs': { lat: 28.718, lng: -81.4985 },
  'rock springs ridge': { lat: 28.718, lng: -81.4985 },
  '619 sweetwater': { lat: 28.6945, lng: -81.448 },
  'sweetwater': { lat: 28.6945, lng: -81.448 },
  'wekiva run': { lat: 28.6945, lng: -81.448 },
  '2810 plymouth': { lat: 28.748, lng: -81.529 },
  'plymouth sorrento': { lat: 28.748, lng: -81.529 },
  'kelly park': { lat: 28.748, lng: -81.529 },
  '405 e main': { lat: 28.674, lng: -81.503 },
  'main st': { lat: 28.674, lng: -81.503 },
  'downtown apopka': { lat: 28.674, lng: -81.503 },
  '1845 wekiwa springs': { lat: 28.711, lng: -81.489 },
  '912 rock springs': { lat: 28.696, lng: -81.513 },
  'rock springs': { lat: 28.696, lng: -81.513 },
  '410 votaw': { lat: 28.688, lng: -81.492 },
  'votaw': { lat: 28.688, lng: -81.492 },
  'magnolia': { lat: 28.6755, lng: -81.514 },
  'piedmont': { lat: 28.665, lng: -81.478 },
  'errol': { lat: 28.701, lng: -81.528 },
};

function resolveQuoteCoordinates(
  address: string,
  neighborhood: string,
  indexFallback: number
): { lat: number; lng: number } {
  const norm = `${address} ${neighborhood}`.toLowerCase();
  for (const [key, coords] of Object.entries(APOPKA_COORDINATE_ANCHORS)) {
    if (norm.includes(key)) {
      return coords;
    }
  }
  let hash = indexFallback * 131;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash << 5) - hash + norm.charCodeAt(i);
    hash |= 0;
  }
  const latOffset = (Math.abs(hash) % 680) / 10000;
  const lngOffset = (Math.abs(hash >> 3) % 760) / 10000;
  return {
    lat: 28.674 + latOffset,
    lng: -81.528 + lngOffset,
  };
}

function calculateDistanceMiles(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.4, Number((R * c * 1.22).toFixed(1)));
}

// Color coding specification for QuoteStatus matching RedBud brand palette
export const STATUS_COLOR_THEME: Record<
  QuoteStatus,
  {
    label: string;
    pinFill: string;
    pinStroke: string;
    ringColor: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    dotClass: string;
  }
> = {
  Scheduled: {
    label: 'Scheduled',
    pinFill: '#1c4c2b', // Deep RedBud Forest Green
    pinStroke: '#ffffff',
    ringColor: 'rgba(28, 76, 43, 0.28)',
    badgeBg: 'bg-[#1c4c2b]',
    badgeText: 'text-[#f8f8f3]',
    badgeBorder: 'border-[#14381f]',
    dotClass: 'bg-[#1c4c2b]',
  },
  Approved: {
    label: 'Approved',
    pinFill: '#9e2220', // RedBud Ruby Crimson
    pinStroke: '#ffffff',
    ringColor: 'rgba(158, 34, 32, 0.28)',
    badgeBg: 'bg-[#9e2220]',
    badgeText: 'text-white',
    badgeBorder: 'border-[#7f1d1d]',
    dotClass: 'bg-[#9e2220]',
  },
  Pending: {
    label: 'Pending',
    pinFill: '#d97706', // Warm Amber
    pinStroke: '#ffffff',
    ringColor: 'rgba(217, 119, 6, 0.28)',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-950',
    badgeBorder: 'border-amber-400',
    dotClass: 'bg-amber-500',
  },
  Completed: {
    label: 'Completed',
    pinFill: '#0f766e', // Teal / Completed Slate-Green
    pinStroke: '#ffffff',
    ringColor: 'rgba(15, 118, 110, 0.25)',
    badgeBg: 'bg-teal-100',
    badgeText: 'text-teal-950',
    badgeBorder: 'border-teal-400',
    dotClass: 'bg-teal-700',
  },
};

const ALL_STATUSES: QuoteStatus[] = ['Pending', 'Approved', 'Scheduled', 'Completed'];

// Project lat/lng into SVG viewport (800 x 460) for offline field fallback
const MAP_BOUNDS = {
  minLat: 28.658,
  maxLat: 28.762,
  minLng: -81.545,
  maxLng: -81.435,
};

function projectToSvg(lat: number, lng: number): { x: number; y: number } {
  const padX = 56;
  const padY = 46;
  const usableW = 800 - padX * 2;
  const usableH = 460 - padY * 2;

  const normX =
    (lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
  const normY =
    1 - (lat - MAP_BOUNDS.minLat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);

  return {
    x: Math.max(36, Math.min(764, Math.round(padX + normX * usableW))),
    y: Math.max(36, Math.min(424, Math.round(padY + normY * usableH))),
  };
}

export const DispatchRouteMapCard: React.FC<DispatchRouteMapCardProps> = ({
  quotes,
  statusFilter,
  onSelectStatusFilter,
  onUpdateQuoteStatus,
  onEditQuote,
  onOpenPrintEstimate,
  onOpenRouteOptimizer,
}) => {
  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [isEffectivelyOnline, setIsEffectivelyOnline] = useState<boolean>(() =>
    offlineQueue.isEffectivelyOnline()
  );

  useEffect(() => {
    const updateOnline = () => {
      setIsEffectivelyOnline(offlineQueue.isEffectivelyOnline());
    };
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    window.addEventListener('redbud-connectivity-changed', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
      window.removeEventListener('redbud-connectivity-changed', updateOnline);
    };
  }, []);

  // Collect all distinct scheduledDates sorted chronologically
  const distinctScheduledDates = useMemo(() => {
    const set = new Set<string>();
    quotes.forEach((q) => {
      if (q.scheduledDate && q.scheduledDate.trim()) {
        set.add(q.scheduledDate.trim());
      }
    });
    return Array.from(set).sort();
  }, [quotes]);

  const [selectedDateScope, setSelectedDateScope] = useState<string>(() => {
    const hasToday = quotes.some((q) => q.scheduledDate === todayIso);
    return hasToday ? todayIso : 'ALL_DATES';
  });

  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(() => {
    return quotes[0]?.id || null;
  });

  // Filter quotes by selectedDateScope and statusFilter
  const plottedStops = useMemo(() => {
    const matching = quotes.filter((q) => {
      const statusOk = statusFilter === 'All' || q.status === statusFilter;
      const dateOk =
        selectedDateScope === 'ALL_DATES'
          ? true
          : selectedDateScope === 'TODAY_ONLY'
          ? q.scheduledDate === todayIso
          : q.scheduledDate === selectedDateScope;
      return statusOk && dateOk;
    });

    return matching.map((quote, idx) => {
      const coords = resolveQuoteCoordinates(
        quote.address,
        quote.neighborhood,
        idx
      );
      const pt = projectToSvg(coords.lat, coords.lng);
      return {
        stopNumber: idx + 1,
        quote,
        lat: coords.lat,
        lng: coords.lng,
        x: pt.x,
        y: pt.y,
        theme: STATUS_COLOR_THEME[quote.status],
      };
    });
  }, [quotes, statusFilter, selectedDateScope, todayIso]);

  const depotSvg = useMemo(
    () => projectToSvg(REDBUD_DEPOT.lat, REDBUD_DEPOT.lng),
    []
  );

  // Compute route loop statistics (Depot -> Stop 1 -> ... -> Stop N -> Depot)
  const routeStats = useMemo(() => {
    if (plottedStops.length === 0) {
      return { totalMiles: 0, totalDriveMins: 0, totalRecurringValue: 0 };
    }
    let miles = 0;
    let prevLat = REDBUD_DEPOT.lat;
    let prevLng = REDBUD_DEPOT.lng;

    for (const stop of plottedStops) {
      miles += calculateDistanceMiles(prevLat, prevLng, stop.lat, stop.lng);
      prevLat = stop.lat;
      prevLng = stop.lng;
    }
    miles += calculateDistanceMiles(
      prevLat,
      prevLng,
      REDBUD_DEPOT.lat,
      REDBUD_DEPOT.lng
    );

    const totalMiles = Number(miles.toFixed(1));
    const totalDriveMins = Math.max(5, Math.round((totalMiles / 26) * 60));
    const totalRecurringValue = plottedStops.reduce(
      (sum, s) => sum + s.quote.recurringPerVisit,
      0
    );

    return { totalMiles, totalDriveMins, totalRecurringValue };
  }, [plottedStops]);

  const activeStop = useMemo(() => {
    if (plottedStops.length === 0) return null;
    return (
      plottedStops.find((s) => s.quote.id === selectedQuoteId) ||
      plottedStops[0]
    );
  }, [plottedStops, selectedQuoteId]);

  const routePolylinePoints = useMemo(() => {
    if (plottedStops.length === 0) return '';
    const pts = [
      `${depotSvg.x},${depotSvg.y}`,
      ...plottedStops.map((s) => `${s.x},${s.y}`),
      `${depotSvg.x},${depotSvg.y}`,
    ];
    return pts.join(' ');
  }, [plottedStops, depotSvg]);

  const formatDateBadge = (isoDate: string) => {
    if (!isoDate) return 'Unscheduled';
    try {
      const [y, m, d] = isoDate.split('-').map(Number);
      if (!y || !m || !d) return isoDate;
      const dateObj = new Date(y, m - 1, d);
      return dateObj.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return isoDate;
    }
  };

  return (
    <section
      aria-label="Apopka Scheduled Route & Status Map"
      className="rounded-2xl bg-[#f8f8f3] border-2 border-[#1c4c2b] shadow-sm overflow-hidden"
    >
      {/* Top Map Header Bar */}
      <div className="bg-[#1c4c2b] text-[#f8f8f3] px-3.5 sm:px-5 py-3 border-b border-[#14381f] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#9e2220] text-white flex items-center justify-center shrink-0 shadow-xs border border-white/15">
            <Compass className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="font-brand-serif font-bold text-base sm:text-lg text-[#f8f8f3] leading-tight truncate">
                Apopka Daily Route &amp; Status Map
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#14381f] text-emerald-300 border border-emerald-700/70 whitespace-nowrap">
                {plottedStops.length} {plottedStops.length === 1 ? 'Stop' : 'Stops'} ·{' '}
                {routeStats.totalMiles} mi
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/90 mt-0.5 truncate">
              Plots <code className="font-mono text-amber-300">scheduledDate</code>{' '}
              locations across Apopka, color-coded by status
            </p>
          </div>
        </div>

        {/* Route Loop Summary Metrics */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="h-[32px] px-2.5 rounded-lg bg-[#14381f] border border-emerald-800/80 inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
            <Car className="w-3.5 h-3.5 text-emerald-300" />
            <span className="font-mono font-bold text-white">
              ~{routeStats.totalDriveMins}m
            </span>
            <span className="text-[#ef4444] font-bold">•</span>
            <span className="font-mono font-bold text-amber-300">
              ${routeStats.totalRecurringValue}/cut
            </span>
          </div>

          {onOpenRouteOptimizer && (
            <button
              type="button"
              onClick={onOpenRouteOptimizer}
              className="h-[32px] px-3 rounded-lg bg-[#9e2220] hover:bg-[#841b19] text-white text-xs font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-[#7f1d1d] shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Optimize Loop</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Bar: Scheduled Date Route Selector + Color-Coded Status Legend */}
      <div className="bg-[#eef2e8] border-b border-[#c5d3c0] px-3.5 sm:px-5 py-2 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
        {/* Scheduled Date Chip Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <span className="text-[11px] font-sans font-bold text-[#1c4c2b] inline-flex items-center gap-1 whitespace-nowrap shrink-0 mr-0.5">
            <Calendar className="w-3.5 h-3.5 text-[#9e2220]" />
            <span>Scheduled Date:</span>
          </span>

          <button
            type="button"
            onClick={() => setSelectedDateScope('ALL_DATES')}
            className={`h-[28px] px-2.5 rounded-lg text-[11px] font-sans font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border transition-all ${
              selectedDateScope === 'ALL_DATES'
                ? 'bg-[#1c4c2b] text-[#f8f8f3] border-[#14381f] shadow-2xs'
                : 'bg-[#f8f8f3] hover:bg-white text-[#1c4c2b] border-[#c5d3c0]'
            }`}
          >
            <span>All Dates</span>
            <span className="text-[10px] font-mono px-1.5 rounded-full bg-black/15 font-bold">
              {quotes.length}
            </span>
          </button>

          {distinctScheduledDates.map((dateStr) => {
            const countForDate = quotes.filter(
              (q) => q.scheduledDate === dateStr
            ).length;
            const isSelected = selectedDateScope === dateStr;
            const isToday = dateStr === todayIso;
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDateScope(dateStr)}
                className={`h-[28px] px-2.5 rounded-lg text-[11px] font-sans font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border transition-all ${
                  isSelected
                    ? 'bg-[#9e2220] text-white border-[#7f1d1d] shadow-2xs'
                    : 'bg-[#f8f8f3] hover:bg-white text-[#1c4c2b] border-[#c5d3c0]'
                }`}
              >
                <span>
                  {isToday ? `Today (${formatDateBadge(dateStr)})` : formatDateBadge(dateStr)}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 rounded-full font-bold ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-[#eef2e8] text-[#1c4c2b]'
                  }`}
                >
                  {countForDate}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status Color-Coding Interactive Legend Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <span className="text-[11px] font-sans font-bold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0 mr-0.5">
            <Filter className="w-3 h-3 text-[#1c4c2b]" />
            <span>Status:</span>
          </span>

          <button
            type="button"
            onClick={() => onSelectStatusFilter?.('All')}
            className={`h-[26px] px-2 rounded-md text-[11px] font-sans font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
              statusFilter === 'All'
                ? 'bg-[#1c4c2b] text-[#f8f8f3] border-[#14381f]'
                : 'bg-[#f8f8f3] text-slate-700 border-[#c5d3c0] hover:bg-white'
            }`}
          >
            <span>All</span>
          </button>

          {ALL_STATUSES.map((st) => {
            const theme = STATUS_COLOR_THEME[st];
            const isSelected = statusFilter === st;
            const count = quotes.filter((q) => q.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() =>
                  onSelectStatusFilter?.(isSelected ? 'All' : st)
                }
                className={`h-[26px] px-2 rounded-md text-[11px] font-sans font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border transition-all ${
                  isSelected
                    ? 'bg-white text-slate-950 border-[#1c4c2b] ring-2 ring-[#1c4c2b]/40 font-bold'
                    : 'bg-[#f8f8f3] text-slate-800 border-[#c5d3c0] hover:bg-white'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white shadow-2xs"
                  style={{ backgroundColor: theme.pinFill }}
                />
                <span>{st}</span>
                <span className="font-mono text-[10px] text-slate-500">
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Body: Left Interactive Vector Map + Right Selected Stop Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left 8 Columns: Interactive Vector Map Container */}
        <div className="lg:col-span-8 relative bg-[#e6efe2] border-b lg:border-b-0 lg:border-r border-[#c5d3c0] flex flex-col justify-between overflow-hidden">
          <div className="w-full h-[340px] sm:h-[420px] flex items-center justify-center overflow-hidden relative">
            {!isEffectivelyOnline && (
              <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-xs">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline Apopka Vector Map Active</span>
              </div>
            )}
              <svg
                viewBox="0 0 800 460"
                className="w-full h-full select-none"
                role="img"
                aria-label="Apopka Offline Route Map with Status-Color-Coded Property Pins"
              >
                <defs>
                  <pattern
                    id="apopka-grid"
                    width="40"
                    height="40"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 40 0 L 0 0 0 40"
                      fill="none"
                      stroke="#cfe0c9"
                      strokeWidth="0.9"
                    />
                  </pattern>
                </defs>

                <rect width="800" height="460" fill="#e5efe0" />
                <rect width="800" height="460" fill="url(#apopka-grid)" />

                <path
                  d="M 440 20 Q 560 15 650 55 Q 680 120 590 165 Q 480 155 430 105 Z"
                  fill="#cde2c5"
                  stroke="#b5d1ab"
                  strokeWidth="1.5"
                />
                <text
                  x="535"
                  y="88"
                  textAnchor="middle"
                  fill="#2d5a3c"
                  fontSize="11"
                  fontWeight="700"
                  opacity="0.75"
                >
                  WEKIWA SPRINGS RESERVE
                </text>

                <path
                  d="M 0 355 Q 140 340 230 395 Q 270 430 285 460 L 0 460 Z"
                  fill="#c5dfea"
                  stroke="#9bc5d8"
                  strokeWidth="1.5"
                />
                <text
                  x="110"
                  y="422"
                  textAnchor="middle"
                  fill="#1e5b7a"
                  fontSize="11"
                  fontWeight="700"
                  opacity="0.8"
                >
                  LAKE APOPKA SHORE
                </text>

                <g stroke="#ffffff" strokeLinecap="round" fill="none" opacity="0.9">
                  <path d="M 0 315 Q 260 335 450 365 T 800 395" strokeWidth="8" />
                  <path d="M 190 0 Q 210 190 245 460" strokeWidth="6" />
                  <path d="M 335 352 Q 410 240 485 110 T 590 0" strokeWidth="5.5" />
                  <path d="M 310 460 L 315 180 L 295 0" strokeWidth="5.5" />
                </g>

                {plottedStops.length > 0 && (
                  <g>
                    <polyline
                      points={routePolylinePoints}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.85"
                    />
                    <polyline
                      points={routePolylinePoints}
                      fill="none"
                      stroke="#1c4c2b"
                      strokeWidth="3"
                      strokeDasharray="7 5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                )}

                <g transform={`translate(${depotSvg.x}, ${depotSvg.y})`}>
                  <rect
                    x="-13"
                    y="-13"
                    width="26"
                    height="26"
                    rx="7"
                    fill="#1c4c2b"
                    stroke="#f8f8f3"
                    strokeWidth="2.5"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#f8f8f3"
                    fontSize="10"
                    fontWeight="800"
                  >
                    HQ
                  </text>
                </g>

                {plottedStops.map((stop) => {
                  const isSelected = activeStop?.quote.id === stop.quote.id;
                  const firstName = stop.quote.customerName.split(' ')[0];
                  return (
                    <g
                      key={stop.quote.id}
                      transform={`translate(${stop.x}, ${stop.y})`}
                      onClick={() => setSelectedQuoteId(stop.quote.id)}
                      className="cursor-pointer"
                    >
                      <path
                        d="M 0 -22 C -12 -22 -18 -13 -18 -4 C -18 6 0 16 0 16 C 0 16 18 6 18 -4 C 18 -13 12 -22 0 -22 Z"
                        fill={stop.theme.pinFill}
                        stroke={isSelected ? '#111827' : '#ffffff'}
                        strokeWidth={isSelected ? '3' : '2.2'}
                      />
                      <text
                        x="0"
                        y="-2"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11.5"
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        #{stop.stopNumber}
                      </text>
                      <g transform="translate(0, -37)">
                        <rect
                          x="-60"
                          y="-12"
                          width="120"
                          height="20"
                          rx="5"
                          fill={isSelected ? '#111827' : '#f8f8f3'}
                          stroke={stop.theme.pinFill}
                          strokeWidth="1.8"
                        />
                        <text
                          x="0"
                          y="1.5"
                          textAnchor="middle"
                          fill={isSelected ? '#ffffff' : '#0f172a'}
                          fontSize="10"
                          fontWeight="700"
                        >
                          {firstName} · ${stop.quote.recurringPerVisit}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </svg>
            </div>

          {/* Bottom Map Footer Bar */}
          <div className="px-3.5 py-2 bg-[#f8f8f3] border-t border-[#c5d3c0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1c4c2b]">
                <RedbudLeaf size={11} color="#9e2220" />
                <span>Depot: {REDBUD_DEPOT.address}</span>
              </span>
              <span className="text-[#9e2220] font-bold hidden sm:inline">•</span>
              <span className="hidden sm:inline">
                Tap any status-colored pin to inspect gate code &amp; update status
              </span>
            </div>

            <span className="font-mono text-[10px] text-slate-500">
              {selectedDateScope === 'ALL_DATES'
                ? 'All scheduled route dates'
                : `Route: ${formatDateBadge(selectedDateScope)}`}
            </span>
          </div>
        </div>

        {/* Right 4 Columns: Selected Stop Inspector & Quick Status Controller */}
        <div className="lg:col-span-4 bg-[#f8f8f3] p-3.5 sm:p-4 flex flex-col justify-between gap-3">
          {activeStop ? (
            <>
              <div className="space-y-3">
                {/* Stop Badge + Status Pill */}
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <span
                      className="h-6 px-2.5 rounded-md text-xs font-mono font-bold text-white inline-flex items-center"
                      style={{ backgroundColor: activeStop.theme.pinFill }}
                    >
                      Stop #{activeStop.stopNumber}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#1c4c2b] bg-[#eef2e8] px-2 py-0.5 rounded border border-[#c5d3c0]">
                      {activeStop.quote.id}
                    </span>
                  </div>

                  <span
                    className={`h-6 px-2.5 rounded-full text-[11px] font-sans font-bold inline-flex items-center gap-1 border ${activeStop.theme.badgeBg} ${activeStop.theme.badgeText} ${activeStop.theme.badgeBorder}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>{activeStop.quote.status}</span>
                  </span>
                </div>

                {/* Customer Name & Address */}
                <div>
                  <h4 className="font-brand-serif text-lg sm:text-xl font-bold text-[#1c4c2b] leading-snug">
                    {activeStop.quote.customerName}
                  </h4>
                  <p className="text-xs text-slate-700 mt-0.5 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#9e2220] shrink-0 mt-0.5" />
                    <span className="line-clamp-2">
                      {activeStop.quote.address} ({activeStop.quote.neighborhood})
                    </span>
                  </p>
                </div>

                {/* Key Stop Details Grid: Scheduled Date, Gate Code, Visit Rate, Turf */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-xl bg-white border border-[#c5d3c0]">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      Scheduled Date
                    </div>
                    <div className="font-mono font-bold text-[#1c4c2b] mt-0.5 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#9e2220] shrink-0" />
                      <span className="truncate">
                        {activeStop.quote.scheduledDate || 'Unscheduled'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {activeStop.quote.preferredDay} Route
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-white border border-[#c5d3c0]">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      Gate Access
                    </div>
                    <div className="font-mono font-bold text-[#9e2220] mt-0.5 flex items-center gap-1">
                      <KeyRound className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {activeStop.quote.gateCode || 'None'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {activeStop.quote.assignedCrew.split('—')[0]}
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-white border border-[#c5d3c0]">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      Visit Rate
                    </div>
                    <div className="font-mono font-bold text-sm text-[#1c4c2b] mt-0.5">
                      ${activeStop.quote.recurringPerVisit}
                      <span className="text-[10px] font-normal text-slate-500">
                        /visit
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      ${activeStop.quote.estimatedMonthlyRevenue}/mo
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-white border border-[#c5d3c0]">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">
                      Turf &amp; Lot
                    </div>
                    <div className="font-semibold text-slate-900 mt-0.5 truncate">
                      {activeStop.quote.grassType.split(' ')[0]}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                      {activeStop.quote.lotSqFt.toLocaleString()} sq ft
                    </div>
                  </div>
                </div>

                {/* Live Color-Coded Status Switcher for Selected Pin */}
                <div className="p-2.5 rounded-xl bg-[#eef2e8] border border-[#c5d3c0] space-y-1.5">
                  <div className="text-[11px] font-bold text-[#1c4c2b]">
                    Update Stop Status (Recolors Pin Live):
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ALL_STATUSES.map((st) => {
                      const theme = STATUS_COLOR_THEME[st];
                      const isCurrent = activeStop.quote.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            onUpdateQuoteStatus(activeStop.quote.id, st)
                          }
                          className={`h-[30px] px-2 rounded-lg text-xs font-sans font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-all ${
                            isCurrent
                              ? 'bg-[#1c4c2b] text-[#f8f8f3] border-[#14381f] shadow-2xs font-bold'
                              : 'bg-white hover:bg-[#f8f8f3] text-slate-800 border-[#c5d3c0]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white"
                            style={{ backgroundColor: theme.pinFill }}
                          />
                          <span>{st}</span>
                          {isCurrent && (
                            <CheckCircle2 className="w-3 h-3 ml-auto text-emerald-300" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Stop Selector Strip */}
                {plottedStops.length > 1 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-600 uppercase">
                      Jump to Route Stop:
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {plottedStops.map((s) => {
                        const selected = s.quote.id === activeStop.quote.id;
                        return (
                          <button
                            key={s.quote.id}
                            type="button"
                            onClick={() => {
                              setSelectedQuoteId(s.quote.id);
                            }}
                            className={`h-[26px] px-2 rounded-md text-[11px] font-sans font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                              selected
                                ? 'bg-[#1c4c2b] text-white border-[#14381f]'
                                : 'bg-white text-slate-700 border-[#c5d3c0] hover:bg-[#eef2e8]'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: s.theme.pinFill }}
                            />
                            <span>
                              #{s.stopNumber} {s.quote.customerName.split(' ')[0]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Action Buttons for Selected Stop */}
              <div className="pt-2.5 border-t border-[#c5d3c0] flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onEditQuote(activeStop.quote)}
                  className="h-[34px] px-2.5 rounded-lg bg-[#1c4c2b] hover:bg-[#14381f] text-[#f8f8f3] text-xs font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer flex-1 justify-center shadow-2xs"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPrintEstimate(activeStop.quote)}
                  className="h-[34px] px-2.5 rounded-lg bg-[#9e2220] hover:bg-[#841b19] text-white text-xs font-sans font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer flex-1 justify-center shadow-2xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Door Hanger</span>
                </button>

                <a
                  href={`tel:${activeStop.quote.phone}`}
                  className="h-[34px] px-2.5 rounded-lg bg-white hover:bg-[#eef2e8] text-[#1c4c2b] border border-[#c5d3c0] text-xs font-sans font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer justify-center"
                  title={`Call ${activeStop.quote.customerName}`}
                >
                  <Phone className="w-3.5 h-3.5 text-[#1c4c2b]" />
                  <span>Call</span>
                </a>
              </div>
            </>
          ) : (
            <div className="my-auto text-center py-6 space-y-2">
              <Clock className="w-7 h-7 text-[#9e2220] mx-auto" />
              <div className="font-brand-serif font-bold text-base text-[#1c4c2b]">
                No Stops Match Filter
              </div>
              <p className="text-xs text-slate-600">
                Try switching the Scheduled Date chip to <strong>All Dates</strong> or
                clearing the status filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateScope('ALL_DATES');
                  onSelectStatusFilter?.('All');
                }}
                className="h-[32px] px-3 rounded-lg bg-[#1c4c2b] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Show All Scheduled Stops</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
