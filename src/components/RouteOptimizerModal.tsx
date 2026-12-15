import React, { useMemo, useState } from 'react';
import {
  X,
  Navigation,
  MapPin,
  Clock,
  Car,
  Compass,
  ArrowUpDown,
  CheckCircle2,
  Copy,
  Check,
  Printer,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Sparkles,
  Calendar,
  Phone,
  ShieldAlert,
  Headphones,
} from 'lucide-react';
import { QuoteItem } from '../types';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';

interface RouteOptimizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  quotes: QuoteItem[];
  onApplyRouteOrder: (orderedQuotes: QuoteItem[]) => void;
  onOpenPrintEstimate?: (quote: QuoteItem) => void;
}

// RedBud Central Depot / Equipment Base
const REDBUD_HQ = {
  name: 'RedBud Central Equipment Depot',
  address: '512 S Park Ave, Apopka, FL 32703',
  lat: 28.6738,
  lng: -81.5115,
};

// Known Central Florida / Apopka property coordinate anchors
const APOPKA_COORDINATE_ANCHORS: Record<string, { lat: number; lng: number }> = {
  '1428 wekiva springs': { lat: 28.718, lng: -81.4985 },
  'rock springs ridge': { lat: 28.718, lng: -81.4985 },
  '619 sweetwater': { lat: 28.6945, lng: -81.442 },
  'sweetwater': { lat: 28.6945, lng: -81.442 },
  'wekiva run': { lat: 28.6945, lng: -81.442 },
  '2810 plymouth': { lat: 28.752, lng: -81.531 },
  'plymouth sorrento': { lat: 28.752, lng: -81.531 },
  'kelly park': { lat: 28.752, lng: -81.531 },
  '405 e main': { lat: 28.674, lng: -81.505 },
  'main st': { lat: 28.674, lng: -81.505 },
  'downtown apopka': { lat: 28.674, lng: -81.505 },
  '1845 wekiwa springs': { lat: 28.711, lng: -81.489 },
  '912 rock springs': { lat: 28.696, lng: -81.513 },
  'rock springs': { lat: 28.696, lng: -81.513 },
  '410 votaw': { lat: 28.688, lng: -81.492 },
  'votaw': { lat: 28.688, lng: -81.492 },
  'magnolia': { lat: 28.6755, lng: -81.514 },
  'piedmont': { lat: 28.662, lng: -81.478 },
  'errol': { lat: 28.701, lng: -81.528 },
};

// Resolve geographic coordinates for an address with deterministic fallback in Apopka bounds
function resolveCoordinates(address: string, neighborhood: string): { lat: number; lng: number } {
  const norm = `${address} ${neighborhood}`.toLowerCase();
  for (const [key, coords] of Object.entries(APOPKA_COORDINATE_ANCHORS)) {
    if (norm.includes(key)) {
      return coords;
    }
  }
  // Deterministic pseudo-geocoder within Apopka limits (Lat 28.67 to 28.74, Lng -81.53 to -81.45)
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash << 5) - hash + norm.charCodeAt(i);
    hash |= 0;
  }
  const latOffset = (Math.abs(hash) % 700) / 10000;
  const lngOffset = (Math.abs(hash >> 3) % 800) / 10000;
  return {
    lat: 28.675 + latOffset,
    lng: -81.525 + lngOffset,
  };
}

// Great circle distance in miles with 1.25x road tortuosity factor for Florida street grids
function calculateDistanceMiles(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 3958.8; // Earth radius in miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const crowFlies = R * c;
  // Apply Central Florida street network winding factor
  return Math.max(0.4, Number((crowFlies * 1.22).toFixed(1)));
}

// Estimate driving time in minutes assuming 25-30 mph average trailer speed in Apopka
function estimateDriveMinutes(distanceMiles: number): number {
  return Math.max(3, Math.round((distanceMiles / 26) * 60));
}

// Estimate lawn service duration based on lot size and add-ons
function estimateServiceDurationMinutes(quote: QuoteItem): number {
  let mins = 25;
  if (quote.lotSqFt > 10000) mins += 15;
  if (quote.lotSqFt > 18000) mins += 25;
  if (quote.addOns.palmBushTrimming) mins += 20;
  if (quote.addOns.roundupWeedSpray) mins += 10;
  if (quote.addOns.weedMulchDetail) mins += 15;
  if (quote.addOns.overgrownSurge) mins += 25;
  return mins;
}

// Format time given base minutes after midnight
function formatMinutesToTime(totalMins: number): string {
  const hrs = Math.floor(totalMins / 60) % 24;
  const mins = totalMins % 60;
  const period = hrs >= 12 ? 'PM' : 'AM';
  const displayHrs = hrs % 12 === 0 ? 12 : hrs % 12;
  const displayMins = mins < 10 ? `0${mins}` : mins;
  return `${displayHrs}:${displayMins} ${period}`;
}

export interface RouteStop {
  stopIndex: number;
  quote: QuoteItem;
  coords: { lat: number; lng: number };
  distanceFromPrev: number;
  driveTimeFromPrev: number;
  serviceDuration: number;
  estimatedArrivalMinutes: number;
  estimatedDepartureMinutes: number;
  isDepotReturn?: boolean;
}

export const RouteOptimizerModal: React.FC<RouteOptimizerModalProps> = ({
  isOpen,
  onClose,
  quotes,
  onApplyRouteOrder,
  onOpenPrintEstimate,
}) => {
  const { walkthroughScreen, isWalkthroughVisible } = useVoiceGuidance();
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('All');
  const [returnToDepot, setReturnToDepot] = useState<boolean>(true);
  const [departureTimeStr, setDepartureTimeStr] = useState<string>('07:30');
  const [selectedQuoteIds, setSelectedQuoteIds] = useState<string[]>([]);
  const [customOrderedQuotes, setCustomOrderedQuotes] = useState<QuoteItem[] | null>(null);
  const [copiedManifest, setCopiedManifest] = useState<boolean>(false);
  const [appliedNotification, setAppliedNotification] = useState<boolean>(false);
  const [hoveredStopId, setHoveredStopId] = useState<string | null>(null);

  // Available route days from quotes
  const routeDays = useMemo(() => {
    const days = new Set(quotes.map((q) => q.preferredDay).filter(Boolean));
    return ['All', ...Array.from(days)];
  }, [quotes]);

  // Filter candidate quotes
  const candidateQuotes = useMemo(() => {
    return quotes.filter((q) => {
      if (selectedDayFilter === 'All') return true;
      return q.preferredDay.toLowerCase() === selectedDayFilter.toLowerCase();
    });
  }, [quotes, selectedDayFilter]);

  // Synchronize selection when candidate list updates
  React.useEffect(() => {
    setSelectedQuoteIds(candidateQuotes.map((q) => q.id));
    setCustomOrderedQuotes(null);
  }, [candidateQuotes]);

  const activeSelectedQuotes = useMemo(() => {
    const baseList = customOrderedQuotes || candidateQuotes;
    return baseList.filter((q) => selectedQuoteIds.includes(q.id));
  }, [candidateQuotes, customOrderedQuotes, selectedQuoteIds]);

  // Calculate Nearest-Neighbor TSP with 2-Opt refinement
  const optimizedQuotes = useMemo(() => {
    if (activeSelectedQuotes.length <= 1) return activeSelectedQuotes;

    const unvisited = [...activeSelectedQuotes];
    const ordered: QuoteItem[] = [];
    let currentCoords = { lat: REDBUD_HQ.lat, lng: REDBUD_HQ.lng };

    // Nearest-Neighbor heuristic
    while (unvisited.length > 0) {
      let nearestIdx = 0;
      let minDistance = Infinity;

      for (let i = 0; i < unvisited.length; i++) {
        const itemCoords = resolveCoordinates(unvisited[i].address, unvisited[i].neighborhood);
        const dist = calculateDistanceMiles(
          currentCoords.lat,
          currentCoords.lng,
          itemCoords.lat,
          itemCoords.lng
        );
        if (dist < minDistance) {
          minDistance = dist;
          nearestIdx = i;
        }
      }

      const nextStop = unvisited.splice(nearestIdx, 1)[0];
      ordered.push(nextStop);
      currentCoords = resolveCoordinates(nextStop.address, nextStop.neighborhood);
    }

    // 2-Opt refinement pass to untangle any crossed edges
    let improved = true;
    let iteration = 0;
    while (improved && iteration < 10) {
      improved = false;
      iteration++;
      for (let i = 0; i < ordered.length - 1; i++) {
        for (let k = i + 1; k < ordered.length; k++) {
          const p1 =
            i === 0
              ? REDBUD_HQ
              : resolveCoordinates(ordered[i - 1].address, ordered[i - 1].neighborhood);
          const p2 = resolveCoordinates(ordered[i].address, ordered[i].neighborhood);
          const p3 = resolveCoordinates(ordered[k].address, ordered[k].neighborhood);
          const p4 =
            k === ordered.length - 1
              ? returnToDepot
                ? REDBUD_HQ
                : null
              : resolveCoordinates(ordered[k + 1].address, ordered[k + 1].neighborhood);

          const currentDist =
            calculateDistanceMiles(p1.lat, p1.lng, p2.lat, p2.lng) +
            (p4 ? calculateDistanceMiles(p3.lat, p3.lng, p4.lat, p4.lng) : 0);

          const newDist =
            calculateDistanceMiles(p1.lat, p1.lng, p3.lat, p3.lng) +
            (p4 ? calculateDistanceMiles(p2.lat, p2.lng, p4.lat, p4.lng) : 0);

          if (newDist < currentDist - 0.1) {
            // Reverse 2-opt subsegment
            const sub = ordered.slice(i, k + 1).reverse();
            ordered.splice(i, sub.length, ...sub);
            improved = true;
          }
        }
      }
    }

    return ordered;
  }, [activeSelectedQuotes, returnToDepot]);

  // Current display route (custom ordered if user manually shifted, else optimized)
  const currentRouteList = customOrderedQuotes || optimizedQuotes;

  // Compute full itinerary timeline & legs
  const itinerary = useMemo(() => {
    const [depHrs, depMins] = departureTimeStr.split(':').map(Number);
    const startOfDayMinutes = (depHrs || 7) * 60 + (depMins || 30);

    let runningMinutes = startOfDayMinutes;
    let prevCoords = { lat: REDBUD_HQ.lat, lng: REDBUD_HQ.lng };
    let totalMiles = 0;
    let totalDriveMinutes = 0;

    const stops: RouteStop[] = currentRouteList.map((quote, idx) => {
      const coords = resolveCoordinates(quote.address, quote.neighborhood);
      const legDist = calculateDistanceMiles(
        prevCoords.lat,
        prevCoords.lng,
        coords.lat,
        coords.lng
      );
      const legDriveTime = estimateDriveMinutes(legDist);
      const serviceDuration = estimateServiceDurationMinutes(quote);

      const arrival = runningMinutes + legDriveTime;
      const departure = arrival + serviceDuration;

      totalMiles += legDist;
      totalDriveMinutes += legDriveTime;
      runningMinutes = departure;
      prevCoords = coords;

      return {
        stopIndex: idx + 1,
        quote,
        coords,
        distanceFromPrev: legDist,
        driveTimeFromPrev: legDriveTime,
        serviceDuration,
        estimatedArrivalMinutes: arrival,
        estimatedDepartureMinutes: departure,
      };
    });

    let returnLegDist = 0;
    let returnLegDriveMins = 0;
    if (returnToDepot && currentRouteList.length > 0) {
      returnLegDist = calculateDistanceMiles(
        prevCoords.lat,
        prevCoords.lng,
        REDBUD_HQ.lat,
        REDBUD_HQ.lng
      );
      returnLegDriveMins = estimateDriveMinutes(returnLegDist);
      totalMiles += returnLegDist;
      totalDriveMinutes += returnLegDriveMins;
      runningMinutes += returnLegDriveMins;
    }

    return {
      stops,
      totalMiles: Number(totalMiles.toFixed(1)),
      totalDriveMinutes,
      totalServiceMinutes: stops.reduce((acc, s) => acc + s.serviceDuration, 0),
      finishTimeMinutes: runningMinutes,
      returnLegDist,
      returnLegDriveMins,
    };
  }, [currentRouteList, departureTimeStr, returnToDepot]);

  // Unoptimized benchmark calculation (original order as entered)
  const unoptimizedBenchmark = useMemo(() => {
    let prev = { lat: REDBUD_HQ.lat, lng: REDBUD_HQ.lng };
    let miles = 0;
    for (const q of activeSelectedQuotes) {
      const c = resolveCoordinates(q.address, q.neighborhood);
      miles += calculateDistanceMiles(prev.lat, prev.lng, c.lat, c.lng);
      prev = c;
    }
    if (returnToDepot && activeSelectedQuotes.length > 0) {
      miles += calculateDistanceMiles(prev.lat, prev.lng, REDBUD_HQ.lat, REDBUD_HQ.lng);
    }
    const driveMins = estimateDriveMinutes(miles);
    return {
      miles: Number(miles.toFixed(1)),
      driveMinutes: driveMins,
      fuelCost: Number(((miles / 11) * 3.65).toFixed(2)),
    };
  }, [activeSelectedQuotes, returnToDepot]);

  const optimizedFuelCost = Number(((itinerary.totalMiles / 11) * 3.65).toFixed(2));
  const mileageSaved = Math.max(0, Number((unoptimizedBenchmark.miles - itinerary.totalMiles).toFixed(1)));
  const minutesSaved = Math.max(0, unoptimizedBenchmark.driveMinutes - itinerary.totalDriveMinutes);
  const percentSaved =
    unoptimizedBenchmark.miles > 0
      ? Math.round((mileageSaved / unoptimizedBenchmark.miles) * 100)
      : 0;

  // Move stops up/down manually
  const handleMoveStop = (idx: number, direction: 'up' | 'down') => {
    const list = [...currentRouteList];
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;
    setCustomOrderedQuotes(list);
  };

  const handleResetToOptimal = () => {
    setCustomOrderedQuotes(null);
  };

  // Google Maps Universal Multi-Stop URL for Galaxy S26 Ultra
  const googleMapsDirectionsUrl = useMemo(() => {
    if (currentRouteList.length === 0) return '';
    const origin = encodeURIComponent(REDBUD_HQ.address);
    const destination = returnToDepot
      ? origin
      : encodeURIComponent(currentRouteList[currentRouteList.length - 1].address);

    const waypointQuotes = returnToDepot
      ? currentRouteList
      : currentRouteList.slice(0, currentRouteList.length - 1);

    const waypoints = waypointQuotes
      .map((q) => encodeURIComponent(q.address))
      .join('|');

    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&waypoints=${waypoints}&travelmode=driving`;
  }, [currentRouteList, returnToDepot]);

  // Copy Clean Dispatch SMS for Jesse & Crew A
  const handleCopyManifest = () => {
    const lines = [
      `🌱 REDBUD LAWN DISPATCH ROUTE — ${selectedDayFilter.toUpperCase()}`,
      `Depot: 512 S Park Ave, Apopka (Dep. ${departureTimeStr})`,
      `Est. Finish: ${formatMinutesToTime(itinerary.finishTimeMinutes)} · ${itinerary.totalMiles} mi total`,
      '----------------------------------------',
    ];

    itinerary.stops.forEach((s) => {
      lines.push(
        `STOP #${s.stopIndex}: ${s.quote.customerName}`,
        `📍 ${s.quote.address} (${s.quote.neighborhood})`,
        `⏰ ETA: ${formatMinutesToTime(s.estimatedArrivalMinutes)} · ${s.serviceDuration}m on site`,
        `🚪 Gate: ${s.quote.gateCode} · Turf: ${s.quote.grassType}`,
        `🌿 Tasks: Mow & Blow${s.quote.addOns.concreteEdging ? ' + 90° Edge' : ''}${s.quote.addOns.roundupWeedSpray ? ' + Roundup Spray' : ''}${s.quote.addOns.palmBushTrimming ? ' + Trim (Ladder)' : ''}${s.quote.addOns.weedMulchDetail ? ' + Bed Cleanup' : ''}`,
        `💰 Rate: $${s.quote.recurringPerVisit}/visit · Phone: ${s.quote.phone}`,
        ''
      );
    });

    if (returnToDepot) {
      lines.push(`🏁 RETURN TO REDBUD DEPOT: ${formatMinutesToTime(itinerary.finishTimeMinutes)}`);
    }

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedManifest(true);
    setTimeout(() => setCopiedManifest(false), 2200);
  };

  const handleApplyOrderToDispatch = () => {
    // Merge custom order with rest of quotes
    const orderedIds = currentRouteList.map((q) => q.id);
    const unselected = quotes.filter((q) => !orderedIds.includes(q.id));
    const merged = [...currentRouteList, ...unselected];
    onApplyRouteOrder(merged);
    setAppliedNotification(true);
    setTimeout(() => setAppliedNotification(false), 2200);
  };

  // SVG Map Coordinate Projection
  const mapBounds = useMemo(() => {
    const allCoords = [
      { lat: REDBUD_HQ.lat, lng: REDBUD_HQ.lng },
      ...currentRouteList.map((q) => resolveCoordinates(q.address, q.neighborhood)),
    ];
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    allCoords.forEach((c) => {
      if (c.lat < minLat) minLat = c.lat;
      if (c.lat > maxLat) maxLat = c.lat;
      if (c.lng < minLng) minLng = c.lng;
      if (c.lng > maxLng) maxLng = c.lng;
    });

    const latPadding = Math.max(0.015, (maxLat - minLat) * 0.2);
    const lngPadding = Math.max(0.015, (maxLng - minLng) * 0.2);

    return {
      minLat: minLat - latPadding,
      maxLat: maxLat + latPadding,
      minLng: minLng - lngPadding,
      maxLng: maxLng + lngPadding,
    };
  }, [currentRouteList]);

  const projectToSvg = (lat: number, lng: number) => {
    const width = 540;
    const height = 340;
    const x =
      ((lng - mapBounds.minLng) / (mapBounds.maxLng - mapBounds.minLng)) * (width - 60) + 30;
    // Invert latitude for screen y
    const y =
      ((mapBounds.maxLat - lat) / (mapBounds.maxLat - mapBounds.minLat)) * (height - 60) + 30;
    return { x: Math.max(25, Math.min(width - 25, x)), y: Math.max(25, Math.min(height - 25, y)) };
  };

  const hqSvg = projectToSvg(REDBUD_HQ.lat, REDBUD_HQ.lng);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-6xl rounded-2xl bg-[#edf2ea] border-2 border-[#1a472a] shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Top Header Bar */}
        <div className="no-print px-5 py-3.5 bg-[#1a472a] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-800/80 border border-emerald-600/50 flex items-center justify-center text-emerald-200">
              <Navigation className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <div className="font-brand-serif font-bold text-lg leading-tight flex items-center gap-2">
                <span>Daily Driving Route & Stop Order</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-200 border border-emerald-600/40">
                  Shortest Drive Loop
                </span>
              </div>
              <div className="text-xs text-emerald-200">
                Multi-stop driving schedule for Jesse's trailer crew
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isWalkthroughVisible('routeOptimizer') && (
              <button
                type="button"
                onClick={() => walkthroughScreen('routeOptimizer')}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs border border-emerald-500/40"
                title="One-time spoken voice guide for route optimization (auto-hides after use)"
              >
                <Headphones className="w-3.5 h-3.5 text-emerald-300" />
                <span>Spoken Guide</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyManifest}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Copy formatted route text for SMS to crew"
            >
              {copiedManifest ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedManifest ? 'Copied Manifest!' : 'Copy Driver SMS'}</span>
            </button>

            <a
              href={googleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#a11818] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in Google Maps</span>
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Route</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
              aria-label="Close route optimizer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter & Controls Ribbon */}
        <div className="no-print p-3 sm:px-6 bg-[#e1ece0] border-b border-[#c4d4c0] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            {/* Route Day Filter */}
            <div className="flex items-center gap-1 bg-[#f4f8f2] p-1 rounded-lg border border-[#c4d4c0]">
              <span className="text-[11px] font-bold text-[#1a472a] px-2 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#1a472a]" />
                <span>Day Route:</span>
              </span>
              {routeDays.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setSelectedDayFilter(d);
                    setCustomOrderedQuotes(null);
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                    selectedDayFilter === d
                      ? 'bg-[#1a472a] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            {/* Departure Time */}
            <div className="flex items-center gap-2 bg-[#f4f8f2] px-2.5 py-1 rounded-lg border border-[#c4d4c0]">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-slate-700 font-medium">Depot Departure:</span>
              <input
                type="time"
                value={departureTimeStr}
                onChange={(e) => setDepartureTimeStr(e.target.value)}
                className="bg-transparent font-mono font-bold text-[#1a472a] focus:outline-none"
              />
            </div>

            {/* Return to Depot Toggle */}
            <label className="flex items-center gap-1.5 cursor-pointer select-none bg-[#f4f8f2] px-2.5 py-1.5 rounded-lg border border-[#c4d4c0]">
              <input
                type="checkbox"
                checked={returnToDepot}
                onChange={(e) => setReturnToDepot(e.target.checked)}
                className="rounded accent-[#1a472a] cursor-pointer"
              />
              <span className="text-slate-700 font-medium">Loop Return to HQ</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {customOrderedQuotes && (
              <button
                type="button"
                onClick={handleResetToOptimal}
                className="px-2.5 py-1 rounded-lg bg-[#fafcf9] border border-[#c4d4c0] text-slate-700 hover:bg-[#dce7da] inline-flex items-center gap-1 cursor-pointer font-semibold"
                title="Reset to computer-calculated shortest driving path"
              >
                <RotateCcw className="w-3 h-3 text-[#1a472a]" />
                <span>Reset to Optimal</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleApplyOrderToDispatch}
              className="px-3 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              {appliedNotification ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{appliedNotification ? 'Order Applied to Hub!' : 'Lock In Order for Schedule'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content: Metrics Strip + Interactive SVG Map + Turn-by-Turn List */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {/* Efficiency Comparison Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                <span>Optimized Drive Mileage</span>
                <Car className="w-3.5 h-3.5 text-[#1a472a]" />
              </div>
              <div className="text-xl font-bold font-mono text-[#1a472a] mt-1">
                {itinerary.totalMiles} mi
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {itinerary.stops.length} properties scheduled
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                <span>Total Drive Time</span>
                <Clock className="w-3.5 h-3.5 text-[#1a472a]" />
              </div>
              <div className="text-xl font-bold font-mono text-[#1a472a] mt-1">
                {itinerary.totalDriveMinutes} mins
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Between properties & depot
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-emerald-300 shadow-2xs">
              <div className="text-[11px] font-bold text-emerald-900 flex items-center justify-between">
                <span>Trailer Fuel Savings</span>
                <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
              </div>
              <div className="text-xl font-bold font-mono text-emerald-800 mt-1">
                {percentSaved > 0 ? `${percentSaved}% Saved` : 'Optimized'}
              </div>
              <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                {mileageSaved > 0 ? `Saves ${mileageSaved} mi & ${minutesSaved} mins` : 'Optimal sequence'}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                <span>Est. Crew Route Finish</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#1a472a]" />
              </div>
              <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                {formatMinutesToTime(itinerary.finishTimeMinutes)}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {itinerary.totalServiceMinutes} mins on turf
              </div>
            </div>
          </div>

          {/* Interactive Map & Stop Overview Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 5 cols: Custom SVG Route Map of Apopka */}
            <div className="lg:col-span-5 space-y-3">
              <div className="p-4 rounded-2xl bg-[#fafcf9] border border-[#c4d4c0] space-y-3 shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#c4d4c0]/70 pb-2">
                  <div className="font-brand-serif font-bold text-sm text-[#1a472a] flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-[#1a472a]" />
                    <span>Apopka Route Visualizer</span>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-slate-500">
                    Depot: 512 S Park Ave
                  </span>
                </div>

                {/* SVG Canvas Map */}
                <div className="w-full h-72 sm:h-80 bg-[#eaf0e7] rounded-xl border border-[#c4d4c0] relative overflow-hidden flex items-center justify-center">
                  <svg
                    viewBox="0 0 540 340"
                    className="w-full h-full select-none"
                  >
                    {/* Background Road Corridor Grid */}
                    <path
                      d="M 60 280 L 480 60"
                      stroke="#c8d7c4"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 270 20 L 270 320"
                      stroke="#d0decb"
                      strokeWidth="4"
                      strokeDasharray="4 4"
                    />
                    <path
                      d="M 20 170 L 520 170"
                      stroke="#d0decb"
                      strokeWidth="4"
                      strokeDasharray="4 4"
                    />

                    {/* Road corridor labels */}
                    <text x="70" y="270" fill="#889d84" fontSize="10" fontFamily="sans-serif">
                      US-441 / Orange Blossom Trail
                    </text>
                    <text x="280" y="35" fill="#889d84" fontSize="10" fontFamily="sans-serif">
                      Rock Springs Rd (North)
                    </text>
                    <text x="360" y="140" fill="#889d84" fontSize="10" fontFamily="sans-serif">
                      Wekiva Springs Corridor
                    </text>

                    {/* Polyline Path Connecting Stops in Order */}
                    {(() => {
                      const points: { x: number; y: number }[] = [hqSvg];
                      itinerary.stops.forEach((s) => {
                        points.push(projectToSvg(s.coords.lat, s.coords.lng));
                      });
                      if (returnToDepot) points.push(hqSvg);

                      const pathData = points
                        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                        .join(' ');

                      return (
                        <>
                          {/* Glow shadow line */}
                          <path
                            d={pathData}
                            fill="none"
                            stroke="#1a472a"
                            strokeWidth="5"
                            strokeOpacity="0.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {/* Main driving path */}
                          <path
                            d={pathData}
                            fill="none"
                            stroke="#1a472a"
                            strokeWidth="2.5"
                            strokeDasharray="6 4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </>
                      );
                    })()}

                    {/* RedBud Central Depot Pin */}
                    <g transform={`translate(${hqSvg.x}, ${hqSvg.y})`} className="cursor-pointer">
                      <circle r="12" fill="#1a472a" />
                      <circle r="8" fill="#ffffff" />
                      <circle r="4" fill="#b91c1c" />
                      <text
                        x="16"
                        y="4"
                        fill="#1a472a"
                        fontSize="11"
                        fontWeight="bold"
                        fontFamily="sans-serif"
                      >
                        RedBud HQ
                      </text>
                    </g>

                    {/* Stop Destination Pins */}
                    {itinerary.stops.map((s) => {
                      const pt = projectToSvg(s.coords.lat, s.coords.lng);
                      const isHovered = hoveredStopId === s.quote.id;
                      return (
                        <g
                          key={s.quote.id}
                          transform={`translate(${pt.x}, ${pt.y})`}
                          onMouseEnter={() => setHoveredStopId(s.quote.id)}
                          onMouseLeave={() => setHoveredStopId(null)}
                          className="cursor-pointer transition-transform"
                        >
                          <circle
                            r={isHovered ? 16 : 13}
                            fill={isHovered ? '#b91c1c' : '#1a472a'}
                            stroke="#ffffff"
                            strokeWidth="2.5"
                            className="shadow-md"
                          />
                          <text
                            x="0"
                            y="4"
                            fill="#ffffff"
                            fontSize="10"
                            fontWeight="bold"
                            textAnchor="middle"
                            fontFamily="monospace"
                          >
                            {s.stopIndex}
                          </text>
                          <text
                            x="18"
                            y="4"
                            fill="#1e293b"
                            fontSize="10"
                            fontWeight={isHovered ? 'bold' : 'normal'}
                            fontFamily="sans-serif"
                          >
                            {s.quote.customerName.split(' ')[0]}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Bottom Map Legend */}
                  <div className="absolute bottom-2 left-2 right-2 bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-[#c4d4c0] flex items-center justify-between text-[10px] text-slate-700">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#1a472a] inline-block" />
                      <strong>Stops 1–{itinerary.stops.length}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#b91c1c] inline-block" />
                      <strong>RedBud Base</strong>
                    </span>
                    <span className="font-mono text-slate-500">Apopka Suburban Grid</span>
                  </div>
                </div>

                {/* Quick Depot Notice */}
                <div className="text-[11px] text-slate-600 bg-[#f4f7f2] p-2.5 rounded-xl border border-[#c9d7c6] flex items-start gap-2">
                  <RedbudTreeVector size={24} />
                  <div>
                    <span className="font-bold text-[#1a472a]">Departure Point:</span>{' '}
                    {REDBUD_HQ.address}
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Trailer loaded with commercial 52" & 36" mowers, edgers, spray tank & safety gear.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 7 cols: Step-by-Step Driving Order Itinerary */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-brand-serif font-bold text-sm text-[#1a472a]">
                  Suggested Driving Itinerary ({itinerary.stops.length} Properties)
                </span>
                <span className="text-xs text-slate-500">
                  Drag / reorder stops if morning shade or locked gates dictate adjustments
                </span>
              </div>

              {itinerary.stops.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] text-center space-y-2">
                  <p className="text-sm font-bold text-slate-800">No properties selected for this route.</p>
                  <p className="text-xs text-slate-500">
                    Try switching day filter to "All" or add new estimates from the Quote Builder.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {itinerary.stops.map((stop, idx) => {
                    const isHovered = hoveredStopId === stop.quote.id;
                    return (
                      <div
                        key={stop.quote.id}
                        onMouseEnter={() => setHoveredStopId(stop.quote.id)}
                        onMouseLeave={() => setHoveredStopId(null)}
                        className={`p-4 rounded-xl border transition-all ${
                          isHovered
                            ? 'bg-[#ebf2e8] border-[#1a472a] shadow-sm'
                            : 'bg-[#fafcf9] border-[#c4d4c0]'
                        }`}
                      >
                        {/* Leg Info Tag */}
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pb-2 mb-2 border-b border-[#c4d4c0]/60">
                          <span className="flex items-center gap-1 font-mono font-semibold text-[#1a472a]">
                            <Car className="w-3.5 h-3.5" />
                            <span>
                              {idx === 0
                                ? `From Depot: ${stop.distanceFromPrev} mi · ${stop.driveTimeFromPrev} mins drive`
                                : `From Stop #${idx}: ${stop.distanceFromPrev} mi · ${stop.driveTimeFromPrev} mins drive`}
                            </span>
                          </span>
                          <span className="font-mono text-emerald-800 font-bold bg-emerald-100/70 px-2 py-0.5 rounded">
                            ETA: {formatMinutesToTime(stop.estimatedArrivalMinutes)}
                          </span>
                        </div>

                        {/* Customer & Address Row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="w-7 h-7 rounded-lg bg-[#1a472a] text-white flex items-center justify-center font-mono font-bold text-xs shrink-0 mt-0.5 shadow-2xs">
                              #{stop.stopIndex}
                            </span>
                            <div>
                              <div className="font-brand-serif font-bold text-base text-slate-900 leading-tight">
                                {stop.quote.customerName}
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5">
                                {stop.quote.address} ·{' '}
                                <strong className="text-slate-700">{stop.quote.neighborhood}</strong>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-1">
                                <span>Turf: <strong>{stop.quote.grassType}</strong></span>
                                <span>·</span>
                                <span>Lot: {stop.quote.lotSqFt.toLocaleString()} sq ft</span>
                                <span>·</span>
                                <span className="font-mono font-bold text-[#b91c1c]">Gate: {stop.quote.gateCode}</span>
                              </div>
                            </div>
                          </div>

                          {/* Reorder Buttons */}
                          <div className="no-print flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveStop(idx, 'up')}
                              disabled={idx === 0}
                              className="p-1.5 rounded-lg border border-[#c4d4c0] bg-white hover:bg-[#dce7da] disabled:opacity-30 cursor-pointer"
                              title="Move stop earlier in route"
                            >
                              <ChevronUp className="w-3.5 h-3.5 text-slate-700" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveStop(idx, 'down')}
                              disabled={idx === itinerary.stops.length - 1}
                              className="p-1.5 rounded-lg border border-[#c4d4c0] bg-white hover:bg-[#dce7da] disabled:opacity-30 cursor-pointer"
                              title="Move stop later in route"
                            >
                              <ChevronDown className="w-3.5 h-3.5 text-slate-700" />
                            </button>
                          </div>
                        </div>

                        {/* Tasks at this stop */}
                        <div className="mt-2 pt-2 border-t border-[#c4d4c0]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700">
                            <span className="font-semibold text-[#1a472a]">Service Checklist:</span>
                            <span className="px-2 py-0.5 rounded bg-[#ebf0e6] border border-[#c4d4c0]">Mow & Blow</span>
                            {stop.quote.addOns.concreteEdging && (
                              <span className="px-2 py-0.5 rounded bg-[#ebf0e6] border border-[#c4d4c0]">90° Edge</span>
                            )}
                            {stop.quote.addOns.roundupWeedSpray && (
                              <span className="px-2 py-0.5 rounded bg-emerald-100/80 text-emerald-900 border border-emerald-300 font-semibold">
                                Roundup Weed Spray
                              </span>
                            )}
                            {stop.quote.addOns.palmBushTrimming && (
                              <span className="px-2 py-0.5 rounded bg-amber-100/80 text-amber-900 border border-amber-300 font-semibold">
                                Trim Hedges/Trees (Ladder Only)
                              </span>
                            )}
                            {stop.quote.addOns.weedMulchDetail && (
                              <span className="px-2 py-0.5 rounded bg-[#ebf0e6] border border-[#c4d4c0]">Bed Detail</span>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs font-bold text-[#1a472a]">
                              ${stop.quote.recurringPerVisit}/visit
                            </span>
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                                stop.quote.address
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-[#b91c1c] hover:underline font-bold inline-flex items-center gap-1"
                            >
                              <Navigation className="w-3 h-3" />
                              <span>Nav Here</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Return to Depot Card */}
                  {returnToDepot && (
                    <div className="p-3 rounded-xl bg-[#e1ece0] border border-[#c4d4c0] flex items-center justify-between text-xs text-slate-700 font-medium">
                      <div className="flex items-center gap-2">
                        <RedbudTreeVector size={20} />
                        <span>
                          <strong>Final Leg:</strong> Return to RedBud Central Depot ({itinerary.returnLegDist} mi · {itinerary.returnLegDriveMins} mins)
                        </span>
                      </div>
                      <span className="font-mono font-bold text-[#1a472a]">
                        Arrival: {formatMinutesToTime(itinerary.finishTimeMinutes)}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div className="no-print p-4 bg-[#e1ece0] border-t border-[#c4d4c0] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 text-slate-600">
            <span className="font-semibold text-slate-800">Dispatch Route Summary:</span>
            <span>{itinerary.stops.length} stops</span>
            <span>·</span>
            <span>{itinerary.totalMiles} total miles</span>
            <span>·</span>
            <span>Est. Fuel: ${optimizedFuelCost}</span>
            {mileageSaved > 0 && (
              <span className="text-emerald-800 font-bold">({percentSaved}% route efficiency gain)</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyOrderToDispatch}
              className="px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>Apply Order to Dispatch Hub</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#c4d4c0] bg-white hover:bg-[#dce7da] text-slate-800 font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
