import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Edit3,
  Printer,
  Search,
  Trash2,
  MessageSquare,
  Plus,
  CheckCircle2,
  Clock,
  DollarSign,
  Navigation,
  Compass,
  Car,
  Sparkles,
  Headphones,
  ExternalLink,
  BarChart3,
  LayoutGrid,
  List,
  Phone,
  MapPin,
  KeyRound,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  RotateCcw,
  SlidersHorizontal,
  Filter,
  FileText,
} from 'lucide-react';
import { ClientProfile, QuoteItem, QuoteStatus, YardCapture } from '../types';
import {
  RedbudBrandLogo,
  RedbudLeaf,
  RedbudTreeVector,
} from './RedbudBrandLogo';
import { RouteOptimizerModal } from './RouteOptimizerModal';
import { DispatchReportsSection } from './DispatchReportsSection';
import { DispatchRouteMapCard } from './DispatchRouteMapCard';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';

export type HubSortField = 'default' | 'date' | 'status' | 'price';
export type HubSortOrder = 'asc' | 'desc';

interface DispatchHubTabProps {
  quotes: QuoteItem[];
  captures: YardCapture[];
  clients?: ClientProfile[];
  onUpdateQuoteStatus: (id: string, status: QuoteStatus) => void;
  onEditQuote: (quote: QuoteItem) => void;
  onDeleteQuote: (id: string) => void;
  onOpenPrintEstimate: (quote: QuoteItem) => void;
  onStartNewQuote: () => void;
  onReorderQuotes?: (orderedQuotes: QuoteItem[]) => void;
  onOpenGoogleCalendar?: (quote?: QuoteItem) => void;
  onOpenGoogleDocs?: (quote?: QuoteItem) => void;
  isITSupport?: boolean;
}

const STATUS_FILTERS: Array<'All' | QuoteStatus> = [
  'All',
  'Pending',
  'Approved',
  'Scheduled',
  'Completed',
];

const NEXT_STATUS_MAP: Record<QuoteStatus, QuoteStatus> = {
  Pending: 'Approved',
  Approved: 'Scheduled',
  Scheduled: 'Completed',
  Completed: 'Pending',
};

export const DispatchHubTab: React.FC<DispatchHubTabProps> = ({
  quotes,
  captures,
  clients = [],
  onUpdateQuoteStatus,
  onEditQuote,
  onDeleteQuote,
  onOpenPrintEstimate,
  onStartNewQuote,
  onReorderQuotes,
  onOpenGoogleCalendar,
  onOpenGoogleDocs,
  isITSupport = false,
}) => {
  const [activeHubView, setActiveHubView] = useState<'route' | 'reports'>('route');
  const [statusFilter, setStatusFilter] = useState<'All' | QuoteStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<HubSortField>('default');
  const [sortOrder, setSortOrder] = useState<HubSortOrder>('asc');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [showRouteOptimizer, setShowRouteOptimizer] = useState(false);
  const { walkthroughScreen, explainButton, isWalkthroughVisible } = useVoiceGuidance();

  const metrics = useMemo(() => {
    const totalMonthlyRecurring = quotes.reduce(
      (acc, q) => acc + (q.status !== 'Pending' ? q.estimatedMonthlyRevenue : 0),
      0
    );
    const pendingPipelineMonthly = quotes.reduce(
      (acc, q) => acc + (q.status === 'Pending' ? q.estimatedMonthlyRevenue : 0),
      0
    );
    const firstVisitTotalSum = quotes.reduce((acc, q) => acc + q.firstVisitTotal, 0);
    const activeCount = quotes.filter(
      (q) => q.status === 'Approved' || q.status === 'Scheduled' || q.status === 'Completed'
    ).length;
    const pendingCount = quotes.filter((q) => q.status === 'Pending').length;

    // Group revenue by route day for the chart (Monday through Sunday + Every Other Weekend)
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const byDay = days.map((day) => {
      const dayQuotes = quotes.filter((q) => {
        const pd = (q.preferredDay || '').toLowerCase();
        const dLower = day.toLowerCase();
        if (pd === dLower || pd.includes(dLower)) return true;
        if (dLower === 'saturday' && pd === 'every other weekend') return true;
        return false;
      });
      const rev = dayQuotes.reduce((s, q) => s + q.estimatedMonthlyRevenue, 0);
      return { day, count: dayQuotes.length, revenue: rev };
    });
    const maxDayRev = Math.max(500, ...byDay.map((d) => d.revenue));

    // Status counts
    const statusCounts: Record<'All' | QuoteStatus, number> = {
      All: quotes.length,
      Pending: quotes.filter((q) => q.status === 'Pending').length,
      Approved: quotes.filter((q) => q.status === 'Approved').length,
      Scheduled: quotes.filter((q) => q.status === 'Scheduled').length,
      Completed: quotes.filter((q) => q.status === 'Completed').length,
    };

    return {
      totalMonthlyRecurring,
      pendingPipelineMonthly,
      firstVisitTotalSum,
      activeCount,
      pendingCount,
      byDay,
      maxDayRev,
      statusCounts,
    };
  }, [quotes]);

  // Deep multi-field search matcher across Customer Name, Address, Scheduled Date, Status, and Price
  const matchesQuery = (q: QuoteItem, query: string): boolean => {
    if (!query) return true;
    const clean = query.toLowerCase().trim();
    const cleanNoDollar = clean.replace(/^\$/, '').trim();

    // 1. Customer Name & Contact
    if (q.customerName.toLowerCase().includes(clean)) return true;
    if (q.phone && q.phone.toLowerCase().includes(clean)) return true;

    // 2. Address, Neighborhood & Gate Code
    if (q.address.toLowerCase().includes(clean)) return true;
    if (q.neighborhood && q.neighborhood.toLowerCase().includes(clean)) return true;
    if (q.gateCode && q.gateCode.toLowerCase().includes(clean)) return true;

    // 3. Status (e.g. "Pending", "Scheduled", "Approved", "Completed")
    if (q.status.toLowerCase().includes(clean)) return true;

    // 4. Scheduled Date & Preferred Day
    if (q.scheduledDate && q.scheduledDate.toLowerCase().includes(clean)) return true;
    if (q.preferredDay && q.preferredDay.toLowerCase().includes(clean)) return true;
    if (q.scheduledDate) {
      try {
        const parts = q.scheduledDate.split('-');
        if (parts.length === 3) {
          const monthNum = parseInt(parts[1], 10);
          const dayNum = parseInt(parts[2], 10);
          const monthNames = [
            'january', 'february', 'march', 'april', 'may', 'june',
            'july', 'august', 'september', 'october', 'november', 'december',
          ];
          const shortMonths = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
          const fullMonth = monthNames[monthNum - 1] || '';
          const shortMonth = shortMonths[monthNum - 1] || '';

          if (fullMonth.includes(clean) || shortMonth.includes(clean)) return true;
          if (`${shortMonth} ${dayNum}`.includes(clean) || `${fullMonth} ${dayNum}`.includes(clean)) return true;
          if (`${monthNum}/${dayNum}`.includes(clean) || `${parts[1]}/${parts[2]}`.includes(clean)) return true;
        }
      } catch {
        // ignore date parse errors
      }
    }

    // 5. Price (Recurring visit rate, First visit total, Monthly revenue, Base price)
    const priceCandidates = [
      q.recurringPerVisit.toString(),
      `$${q.recurringPerVisit}`,
      q.firstVisitTotal.toString(),
      `$${q.firstVisitTotal}`,
      q.estimatedMonthlyRevenue.toString(),
      `$${q.estimatedMonthlyRevenue}`,
      q.basePrice.toString(),
      `$${q.basePrice}`,
    ];
    if (
      priceCandidates.some(
        (p) =>
          p.toLowerCase().includes(clean) ||
          (cleanNoDollar && p.toLowerCase().includes(cleanNoDollar))
      )
    ) {
      return true;
    }

    // 6. Grass Type, Lot Tier, and Quote ID
    if (q.grassType && q.grassType.toLowerCase().includes(clean)) return true;
    if (q.lotTier && q.lotTier.toLowerCase().includes(clean)) return true;
    if (q.id && q.id.toLowerCase().includes(clean)) return true;
    if (q.assignedCrew && q.assignedCrew.toLowerCase().includes(clean)) return true;

    // 7. Field Notes
    if (q.fieldNotes && q.fieldNotes.toLowerCase().includes(clean)) return true;

    return false;
  };

  const STATUS_SORT_PRIORITY: Record<QuoteStatus, number> = {
    Pending: 1,
    Approved: 2,
    Scheduled: 3,
    Completed: 4,
  };

  const filteredQuotes = useMemo(() => {
    // 1. Filter by status & multi-field query
    const filtered = quotes.filter((q) => {
      const matchesStatus = statusFilter === 'All' || q.status === statusFilter;
      return matchesStatus && matchesQuery(q, searchQuery);
    });

    // 2. Sort if not default
    if (sortBy === 'default') {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      let comparison = 0;

      if (sortBy === 'date') {
        const dateA = a.scheduledDate || a.createdAt || '';
        const dateB = b.scheduledDate || b.createdAt || '';
        comparison = dateA.localeCompare(dateB);
        if (comparison === 0) {
          comparison = a.customerName.localeCompare(b.customerName);
        }
      } else if (sortBy === 'status') {
        const rankA = STATUS_SORT_PRIORITY[a.status] || 99;
        const rankB = STATUS_SORT_PRIORITY[b.status] || 99;
        comparison = rankA - rankB;
        if (comparison === 0) {
          comparison = a.customerName.localeCompare(b.customerName);
        }
      } else if (sortBy === 'price') {
        comparison = a.recurringPerVisit - b.recurringPerVisit;
        if (comparison === 0) {
          comparison = a.firstVisitTotal - b.firstVisitTotal;
        }
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [quotes, statusFilter, searchQuery, sortBy, sortOrder]);

  const handleSortClick = (field: HubSortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      // Sensible default directions:
      // Price defaults to high -> low (desc)
      // Scheduled date defaults to earliest upcoming (asc)
      // Status defaults to Pending -> Completed workflow (asc)
      if (field === 'price') {
        setSortOrder('desc');
      } else {
        setSortOrder('asc');
      }
    }
  };

  const getSortDescription = (): string => {
    if (sortBy === 'date') {
      return `Scheduled Date (${sortOrder === 'asc' ? 'Earliest first' : 'Latest first'})`;
    }
    if (sortBy === 'status') {
      return `Status (${sortOrder === 'asc' ? 'Pending → Scheduled → Completed' : 'Completed first'})`;
    }
    if (sortBy === 'price') {
      return `Price (${sortOrder === 'desc' ? 'High → Low ($$$ → $)' : 'Low → High ($ → $$$)'})`;
    }
    return 'Default Route Order';
  };

  const buildGoogleCalendarUrl = (q: QuoteItem) => {
    const cleanDate = (q.scheduledDate || '2026-11-12').replace(/-/g, '');
    const title = encodeURIComponent(
      `RedBud Lawn: ${q.customerName} ($${q.recurringPerVisit}/visit)`
    );
    const details = encodeURIComponent(
      `Customer: ${q.customerName} (${q.phone})\n` +
        `Gate Code: ${q.gateCode}\n` +
        `Turf: ${q.grassType} (${q.lotSqFt.toLocaleString()} sq ft) · ${q.frequency}\n` +
        `First Visit Total: $${q.firstVisitTotal} | Recurring: $${q.recurringPerVisit}\n` +
        `Notes: ${q.fieldNotes}`
    );
    const location = encodeURIComponent(q.address);
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${cleanDate}T130000Z/${cleanDate}T143000Z&details=${details}&location=${location}`;
  };

  const buildSmsHref = (q: QuoteItem) => {
    const body = encodeURIComponent(
      `Hi ${q.customerName.split(' ')[0]}, this is Jesse & Jen with RedBud Lawn Maintenance LLC in Apopka. Your lawn estimate for ${q.address} is $${q.recurringPerVisit}/visit (${q.frequency})${
        q.firstVisitTotal > q.recurringPerVisit
          ? ` with a $${q.firstVisitTotal} first-cut total`
          : ''
      }. Reply YES to lock in your ${q.preferredDay} route!`
    );
    return `sms:${q.phone.replace(/[^0-9+]/g, '')}?body=${body}`;
  };

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#c9d7c6]">
        <div className="flex items-center gap-3">
          <RedbudTreeVector size={40} />
          <div>
            <p className="text-xs font-semibold text-[#b91c1c] uppercase tracking-wider">
              Route Scheduling, Customer Quotes & Revenue
            </p>
            <h2 className="font-brand-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1a472a] mt-0.5">
              Route & Dispatch Hub
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {isWalkthroughVisible('hub') && (
            <button
              type="button"
              onClick={() => walkthroughScreen('hub')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-[#c4d4c0]"
              title="One-time spoken walkthrough of Dispatch Hub (auto-hides after use)"
            >
              <Headphones className="w-4 h-4 text-[#1a472a]" />
              <span>Spoken Walkthrough</span>
            </button>
          )}

          {onOpenGoogleCalendar && (
            <button
              type="button"
              onClick={() => onOpenGoogleCalendar()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#ebf2e8] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-[#c4d4c0] shadow-2xs"
              title="Open live Google Calendar sync for route stops"
            >
              <Calendar className="w-4 h-4 text-[#1a472a]" />
              <span>Google Calendar</span>
            </button>
          )}

          {onOpenGoogleDocs && (
            <button
              type="button"
              onClick={() => onOpenGoogleDocs()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#ebf2e8] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-[#c4d4c0] shadow-2xs"
              title="Generate or read customer proposals in Google Docs"
            >
              <FileText className="w-4 h-4 text-blue-700" />
              <span>Google Docs</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowRouteOptimizer(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs border border-emerald-500/30"
            title="Open Route Optimization & Driving Order generator"
          >
            <Navigation className="w-4 h-4 text-emerald-300" />
            <span>Route Optimizer</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-800 text-emerald-200">
              {quotes.length} Stops
            </span>
          </button>

          <button
            type="button"
            onClick={onStartNewQuote}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#b91c1c] hover:bg-[#a11818] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Yard Estimate</span>
          </button>
        </div>
      </div>

      {/* Segmented View Switcher: Active Route & Properties vs Reports & Growth Analytics */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 bg-[#dce7da] rounded-2xl border border-[#c4d4c0]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveHubView('route');
              explainButton('Route & Properties View', 'Switching to live scheduled properties and route dispatch order');
            }}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeHubView === 'route'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900 hover:bg-[#ebf2e8]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Active Route & Properties</span>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
              activeHubView === 'route' ? 'bg-emerald-800 text-emerald-200' : 'bg-slate-200 text-slate-700'
            }`}>
              {quotes.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveHubView('reports');
              walkthroughScreen('reports');
            }}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeHubView === 'reports'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900 hover:bg-[#ebf2e8]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Reports & Revenue Charts</span>
            {isITSupport && (
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                Recharts
              </span>
            )}
          </button>
        </div>

        <div className="text-xs text-slate-600 px-3 hidden sm:flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#1a472a]" />
          <span>Monthly Revenue & Property Schedule</span>
        </div>
      </div>

      {activeHubView === 'reports' ? (
        <DispatchReportsSection quotes={quotes} clients={clients} />
      ) : (
        <>
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Confirmed Monthly Revenue</span>
            <DollarSign className="w-4 h-4 text-[#1a472a]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            ${metrics.totalMonthlyRecurring.toLocaleString()}/mo
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Across {metrics.activeCount} active properties
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending Quote Pipeline</span>
            <Clock className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            ${metrics.pendingPipelineMonthly.toLocaleString()}/mo
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {metrics.pendingCount} pending follow-up by Jen
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>1st-Cut & Cleanup Total</span>
            <CheckCircle2 className="w-4 h-4 text-[#1a472a]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            ${metrics.firstVisitTotalSum.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Includes overgrown Bahia surge & haul-away
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Saved Yard Photos</span>
            <Calendar className="w-4 h-4 text-slate-700" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {captures.length} Photos
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Synced from Jesse’s field walkthroughs
          </div>
        </div>
      </div>

      {/* Route Optimization Spotlight Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#edf4eb] border-2 border-[#1a472a] shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#1a472a] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Compass className="w-6 h-6 text-emerald-300" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-brand-serif font-bold text-lg text-[#1a472a] leading-tight">
                Daily Driving Route Planner
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-100">
                Shortest Loop Order
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
              {isITSupport
                ? 'Using the collected property addresses, our Traveling Salesperson (2-Opt) algorithm calculates the shortest driving path starting and finishing at the equipment depot. Saves trailer fuel and reduces crew driving time by up to 26%.'
                : 'Automatically arranges your scheduled stops in the shortest driving order starting and finishing at the shop—saving trailer fuel and cutting down drive time between yards.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-stretch sm:self-auto">
          <button
            type="button"
            onClick={() => walkthroughScreen('routeOptimizer')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#dce7da] text-[#1a472a] text-xs font-semibold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer"
            title="Listen to spoken voice guide for route optimization"
          >
            <Headphones className="w-4 h-4 text-[#1a472a]" />
            <span>Spoken Guide</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRouteOptimizer(true)}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Navigation className="w-4 h-4 text-emerald-300" />
            <span>Launch Route Optimizer</span>
          </button>
        </div>
      </div>

      {/* Live Scheduled Date Google Map & Status Pin Plotter */}
      <DispatchRouteMapCard
        quotes={quotes}
        statusFilter={statusFilter}
        onSelectStatusFilter={(st) => setStatusFilter(st)}
        onUpdateQuoteStatus={onUpdateQuoteStatus}
        onEditQuote={onEditQuote}
        onOpenPrintEstimate={onOpenPrintEstimate}
        onOpenRouteOptimizer={() => setShowRouteOptimizer(true)}
      />

      {/* Route Day Revenue Chart */}
      <div className="p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Weekly Route Revenue Distribution (Apopka Dispatch)
            </h3>
            <p className="text-xs text-slate-500">
              Monthly recurring value grouped by preferred mowing day for route density planning
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            Total Pipeline: ${(metrics.totalMonthlyRecurring + metrics.pendingPipelineMonthly).toLocaleString()}/mo
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 pt-2">
          {metrics.byDay.map((d) => {
            const pct = Math.min(100, Math.round((d.revenue / metrics.maxDayRev) * 100));
            return (
              <div key={d.day} className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{d.day}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {d.count} {d.count === 1 ? 'yard' : 'yards'}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#d4e2d1] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1a472a] rounded-full transition-all"
                    style={{ width: `${Math.max(8, pct)}%` }}
                  />
                </div>
                <div className="font-mono tabular-nums text-sm font-bold text-slate-900">
                  ${d.revenue.toLocaleString()}/mo
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter, Search & Sorting Control Center */}
      <div className="space-y-3">
        {/* Top Controls Row: Status Filters + Layout Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Interactive Segmented Filter Controls with Count Badges */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#dce7da] rounded-xl border border-[#c4d4c0]">
            {STATUS_FILTERS.map((st) => {
              const count = metrics.statusCounts[st] || 0;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                    statusFilter === st
                      ? 'bg-[#f4f8f2] text-[#1a472a] shadow-xs border border-[#c4d4c0] font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{st}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                      statusFilter === st
                        ? 'bg-emerald-100 text-[#1a472a] border border-emerald-300'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 3-Column Auto-Collapsing Grid vs Compact List View Toggle */}
          <div className="flex items-center gap-1 bg-[#dce7da] p-1 rounded-xl border border-[#c4d4c0] self-start lg:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                layoutMode === 'grid'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="3-Column Executive Grid (automatically collapses to 1-column on mobile)"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">3-Col Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('list')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                layoutMode === 'list'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Compact horizontal list view"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">List View</span>
            </button>
          </div>
        </div>

        {/* Second Row: Deep Search Bar + Dynamic Sorting Controls */}
        <div className="p-3 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input across Customer Name, Address, Scheduled Date, Status, or Price */}
            <div className="relative flex-1 min-w-[280px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by customer name, address, date (e.g. Nov 12), status, or price ($171)..."
                className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl border border-[#c4d4c0] bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1a472a] shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sorting Feature Bar: Scheduled Date, Status, Price, and Default Route Order */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1 mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#1a472a]" />
                <span className="hidden sm:inline">Sort:</span>
              </span>

              <div className="inline-flex flex-wrap items-center gap-1 bg-[#dce7da] p-1 rounded-xl border border-[#c4d4c0]">
                {/* 1. Sort by Scheduled Date */}
                <button
                  type="button"
                  onClick={() => handleSortClick('date')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    sortBy === 'date'
                      ? 'bg-[#1a472a] text-white shadow-xs font-bold'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-[#ebf2e8]'
                  }`}
                  title="Sort quotes by Scheduled Date (click to toggle earliest vs latest)"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Scheduled Date</span>
                  {sortBy === 'date' && (
                    <span className="inline-flex items-center text-[10px] font-mono px-1 py-0.2 rounded bg-emerald-800 text-emerald-200">
                      {sortOrder === 'asc' ? 'Earliest ↑' : 'Latest ↓'}
                    </span>
                  )}
                </button>

                {/* 2. Sort by Status */}
                <button
                  type="button"
                  onClick={() => handleSortClick('status')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    sortBy === 'status'
                      ? 'bg-[#1a472a] text-white shadow-xs font-bold'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-[#ebf2e8]'
                  }`}
                  title="Sort quotes by Status workflow order (click to toggle)"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Status</span>
                  {sortBy === 'status' && (
                    <span className="inline-flex items-center text-[10px] font-mono px-1 py-0.2 rounded bg-emerald-800 text-emerald-200">
                      {sortOrder === 'asc' ? 'Pending → Done' : 'Completed 1st'}
                    </span>
                  )}
                </button>

                {/* 3. Sort by Price */}
                <button
                  type="button"
                  onClick={() => handleSortClick('price')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    sortBy === 'price'
                      ? 'bg-[#1a472a] text-white shadow-xs font-bold'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-[#ebf2e8]'
                  }`}
                  title="Sort quotes by recurring visit price (click to toggle high vs low)"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Price</span>
                  {sortBy === 'price' && (
                    <span className="inline-flex items-center text-[10px] font-mono px-1 py-0.2 rounded bg-emerald-800 text-emerald-200">
                      {sortOrder === 'desc' ? 'High → Low' : 'Low → High'}
                    </span>
                  )}
                </button>

                {/* Reset to Default Route Order */}
                {sortBy !== 'default' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy('default');
                      setSortOrder('asc');
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-[#ebf2e8] transition-colors cursor-pointer inline-flex items-center gap-1 border border-transparent hover:border-[#c4d4c0]"
                    title="Reset to default route driving order"
                  >
                    <RotateCcw className="w-3 h-3 text-slate-500" />
                    <span className="text-[11px]">Route Order</span>
                  </button>
                )}
              </div>

              {/* Dedicated Direction Toggle Button when active sort */}
              {sortBy !== 'default' && (
                <button
                  type="button"
                  onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-emerald-600/40 bg-white hover:bg-emerald-50 text-xs font-bold text-[#1a472a] inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                  title="Flip sorting order"
                >
                  {sortOrder === 'asc' ? (
                    <ArrowUp className="w-3.5 h-3.5 text-[#1a472a]" />
                  ) : (
                    <ArrowDown className="w-3.5 h-3.5 text-[#1a472a]" />
                  )}
                  <span className="text-[11px] hidden sm:inline">Flip Direction</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Search & Sort Summary Pills Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#c4d4c0]/60 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">
                Showing {filteredQuotes.length} of {quotes.length} properties
              </span>

              {statusFilter !== 'All' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#1a472a] border border-emerald-300 font-medium text-[11px]">
                  <span>Status: <strong>{statusFilter}</strong></span>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('All')}
                    className="hover:text-rose-700 ml-0.5 cursor-pointer"
                    title="Remove status filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {searchQuery.trim() && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 font-medium text-[11px]">
                  <span>Search: <strong>"{searchQuery}"</strong></span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="hover:text-rose-700 ml-0.5 cursor-pointer"
                    title="Clear search query"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {sortBy !== 'default' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ebf2e8] text-[#1a472a] border border-[#c4d4c0] font-medium text-[11px]">
                  <span>Sorted by: <strong>{getSortDescription()}</strong></span>
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy('default');
                      setSortOrder('asc');
                    }}
                    className="hover:text-rose-700 ml-0.5 cursor-pointer"
                    title="Reset to default route order"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>

            {(statusFilter !== 'All' || searchQuery.trim() || sortBy !== 'default') && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('All');
                  setSearchQuery('');
                  setSortBy('default');
                  setSortOrder('asc');
                }}
                className="text-[11px] font-bold text-[#b91c1c] hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset All Filters & Sort</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quotes List in Auto-Collapsing 3-Column Grid or List View */}
      {filteredQuotes.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] text-center space-y-3 shadow-2xs">
          <p className="text-base font-bold text-slate-900 font-brand-serif">
            No matching lawn estimates found
          </p>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Try clearing your search filter or create a new Florida lawn quote from Jesse’s field calculator.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('All');
              setSearchQuery('');
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-semibold cursor-pointer shadow-xs"
          >
            Show All Quotes
          </button>
        </div>
      ) : (
        <div
          className={
            layoutMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch'
              : 'space-y-4'
          }
        >
          {filteredQuotes.map((quote) => {
            const linkedPhotos = captures.filter((c) => quote.captureIds.includes(c.id));

            if (layoutMode === 'grid') {
              return (
                <div
                  key={quote.id}
                  className="p-5 sm:p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] flex flex-col justify-between hover:border-[#1a472a]/70 transition-all shadow-2xs hover:shadow-sm gap-4"
                >
                  <div className="space-y-3">
                    {/* Card Top: Badges & Status Button */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#e4ede1] text-[#1a472a] border border-[#c4d4c0]">
                          {quote.id}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md border transition-all ${
                            sortBy === 'date'
                              ? 'bg-emerald-100 text-[#1a472a] border-emerald-400 font-bold ring-2 ring-emerald-500/50'
                              : 'bg-white text-slate-700 border-[#c4d4c0] font-medium'
                          }`}
                          title={`Scheduled Date: ${quote.scheduledDate || 'Unscheduled'} (${quote.preferredDay})`}
                        >
                          <Calendar className="w-3 h-3 text-[#1a472a]" />
                          <span>{quote.scheduledDate || 'Unscheduled'}</span>
                          <span className="text-slate-300">·</span>
                          <span>{quote.preferredDay}</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuoteStatus(quote.id, NEXT_STATUS_MAP[quote.status])
                        }
                        title="Click to advance status"
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                          sortBy === 'status' ? 'ring-2 ring-emerald-500/70 ' : ''
                        }${
                          quote.status === 'Pending'
                            ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                            : quote.status === 'Approved'
                            ? 'bg-[#ebf2e8] text-[#1a472a] border-[#c4d4c0] hover:bg-[#dce7da]'
                            : quote.status === 'Scheduled'
                            ? 'bg-[#1a472a] text-white border-[#1a472a] hover:bg-[#143921]'
                            : 'bg-[#ebf2e8] text-slate-700 border-[#c4d4c0] hover:bg-[#dce7da]'
                        }`}
                      >
                        {quote.status} →
                      </button>
                    </div>

                    {/* Customer Info */}
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 font-brand-serif tracking-tight leading-snug">
                        {quote.customerName}
                      </h3>
                      <div className="text-xs text-slate-600 space-y-1 mt-1.5">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">{quote.address}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={`tel:${quote.phone}`}
                            className="flex items-center gap-1.5 font-mono text-slate-700 hover:text-[#1a472a] hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span>{quote.phone}</span>
                          </a>
                          <span className="text-[11px] font-mono font-semibold text-[#b91c1c] flex items-center gap-1">
                            <KeyRound className="w-3 h-3 text-[#b91c1c]" />
                            <span>Gate: {quote.gateCode || 'None'}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Property Specs Pill Strip */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700">
                      <span className="px-2 py-0.5 rounded bg-white border border-[#c4d4c0] font-medium">
                        {quote.grassType}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#c4d4c0] font-mono">
                        {quote.lotSqFt.toLocaleString()} sq ft
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#ebf2e8] border border-[#c4d4c0] font-medium text-[#1a472a]">
                        {quote.frequency}
                      </span>
                    </div>

                    {/* Included Add-On Badges */}
                    <div className="flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded bg-[#e8efe6] text-slate-700 border border-[#c4d4c0]/70 font-semibold">
                        Mow & Blow
                      </span>
                      {quote.addOns.concreteEdging && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-[#1a472a] border border-emerald-300 font-bold">
                          90° Edge
                        </span>
                      )}
                      {quote.addOns.roundupWeedSpray && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold">
                          Weed Spray
                        </span>
                      )}
                      {quote.addOns.palmBushTrimming && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-[#1a472a] border border-emerald-300 font-bold">
                          Trimming
                        </span>
                      )}
                      {quote.addOns.overgrownSurge && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-300 font-bold">
                          Surge Fee
                        </span>
                      )}
                    </div>

                    {/* Field Notes Snippet */}
                    {quote.fieldNotes && (
                      <p className="text-[11px] text-slate-700 bg-white/80 p-2.5 rounded-xl border border-[#c4d4c0]/80 line-clamp-2 leading-relaxed">
                        <strong className="text-[#1a472a]">Notes:</strong> {quote.fieldNotes}
                      </p>
                    )}

                    {/* Linked Photos Thumbnails */}
                    {linkedPhotos.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto py-1">
                        {linkedPhotos.map((cap) => (
                          <img
                            key={cap.id}
                            src={cap.url}
                            alt={cap.tag}
                            className="w-12 h-9 rounded-lg object-cover border border-[#c4d4c0] shrink-0"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Card Bottom: Financials & Action Buttons */}
                  <div className="space-y-3 pt-3 border-t border-[#c4d4c0]/60">
                    <div className="flex items-baseline justify-between font-mono">
                      <div
                        className={`rounded-lg transition-all ${
                          sortBy === 'price'
                            ? 'px-2 py-0.5 -mx-2 bg-emerald-100/90 border border-emerald-400 ring-2 ring-emerald-500/50 shadow-2xs'
                            : ''
                        }`}
                        title="Recurring Per-Visit Rate"
                      >
                        <span className="text-2xl font-bold text-[#1a472a]">
                          ${quote.recurringPerVisit}
                        </span>
                        <span className="text-xs text-slate-600 font-normal"> /cut</span>
                      </div>
                      <div className="text-right text-[11px] text-slate-600">
                        <span>1st: ${quote.firstVisitTotal} · </span>
                        <span className="font-bold text-slate-900">
                          ${quote.estimatedMonthlyRevenue}/mo
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenPrintEstimate(quote)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-semibold inline-flex items-center justify-center gap-1 shadow-xs transition-colors cursor-pointer text-[11px]"
                      >
                        <RedbudLeaf size={12} color="#f87171" />
                        <span>Estimate</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditQuote(quote)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#c4d4c0] bg-white hover:bg-[#ebf2e8] text-slate-800 font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer text-[11px]"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#1a472a]" />
                        <span>Edit</span>
                      </button>

                      <a
                        href={buildSmsHref(quote)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#c4d4c0] bg-white hover:bg-[#ebf2e8] text-slate-800 font-semibold inline-flex items-center justify-center gap-1 transition-colors text-[11px]"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#1a472a]" />
                        <span>Text</span>
                      </a>

                      {onOpenGoogleCalendar ? (
                        <button
                          type="button"
                          onClick={() => onOpenGoogleCalendar(quote)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#c4d4c0] bg-white hover:bg-[#ebf2e8] text-slate-800 font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer text-[11px]"
                          title="Schedule this stop directly on Google Calendar"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#1a472a]" />
                          <span>Calendar</span>
                        </button>
                      ) : (
                        <a
                          href={buildGoogleCalendarUrl(quote)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#c4d4c0] bg-white hover:bg-[#ebf2e8] text-slate-800 font-semibold inline-flex items-center justify-center gap-1 transition-colors text-[11px]"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#1a472a]" />
                          <span>Calendar</span>
                        </a>
                      )}

                      {onOpenGoogleDocs && (
                        <button
                          type="button"
                          onClick={() => onOpenGoogleDocs(quote)}
                          className="col-span-2 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-900 font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-[11px]"
                          title="Generate a formatted Google Doc proposal & agreement for this customer"
                        >
                          <FileText className="w-3.5 h-3.5 text-blue-700" />
                          <span>Create Google Doc Agreement</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            // Compact horizontal list view
            return (
              <div
                key={quote.id}
                className="p-5 sm:p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 hover:border-[#1a472a]/50 transition-colors shadow-2xs"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-mono tabular-nums font-semibold text-[#1a472a]">
                        {quote.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition-all ${
                          sortBy === 'date'
                            ? 'bg-emerald-100 text-[#1a472a] border-emerald-400 font-bold ring-2 ring-emerald-500/50'
                            : 'bg-white text-slate-700 border-[#c4d4c0] font-medium'
                        }`}
                        title={`Scheduled Date: ${quote.scheduledDate || 'Unscheduled'}`}
                      >
                        <Calendar className="w-3 h-3 text-[#1a472a]" />
                        <span>Date: <strong>{quote.scheduledDate || 'Unscheduled'}</strong></span>
                        <span className="text-slate-300">·</span>
                        <span>{quote.preferredDay}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{quote.neighborhood}</span>
                      <span aria-hidden="true">·</span>
                      <span>{quote.grassType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {quote.lotSqFt.toLocaleString()} sq ft
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Gate: {quote.gateCode}</span>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 font-brand-serif tracking-tight">
                      {quote.customerName}
                    </h3>

                    <p className="text-xs text-slate-600">
                      {quote.address} · <span className="font-mono tabular-nums">{quote.phone}</span> ·{' '}
                      <strong className="text-[#1a472a]">{quote.preferredDay} Route</strong> ({quote.frequency})
                    </p>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-[#c4d4c0]/60">
                    <div
                      className={`text-left lg:text-right font-mono tabular-nums rounded-xl transition-all ${
                        sortBy === 'price'
                          ? 'p-2 bg-emerald-100/90 border border-emerald-400 ring-2 ring-emerald-500/50 shadow-2xs'
                          : ''
                      }`}
                    >
                      <div className="text-2xl font-bold text-[#1a472a]">
                        ${quote.recurringPerVisit}
                        <span className="text-xs font-normal text-slate-600">/visit</span>
                      </div>
                      <div className="text-xs text-slate-600">
                        1st Cut: ${quote.firstVisitTotal} · ${quote.estimatedMonthlyRevenue}/mo
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQuoteStatus(quote.id, NEXT_STATUS_MAP[quote.status])
                      }
                      title="Click to advance quote status"
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        sortBy === 'status' ? 'ring-2 ring-emerald-500/70 ' : ''
                      }${
                        quote.status === 'Pending'
                          ? 'bg-amber-100/80 text-amber-900 border-amber-300 hover:bg-amber-200/80'
                          : quote.status === 'Approved'
                          ? 'bg-[#ebf2e8] text-[#1a472a] border-[#c4d4c0] hover:bg-[#dce7da]'
                          : quote.status === 'Scheduled'
                          ? 'bg-[#1a472a] text-white border-[#1a472a] hover:bg-[#143921]'
                          : 'bg-[#ebf2e8] text-slate-700 border-[#c4d4c0] hover:bg-[#dce7da]'
                      }`}
                    >
                      Status: {quote.status} →
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-800 bg-[#ebf2e8] p-3.5 rounded-xl border border-[#c4d4c0]/80 space-y-1.5">
                  <p className="leading-relaxed">
                    <strong className="text-[#1a472a]">Field Notes:</strong> {quote.fieldNotes}
                  </p>
                  <p className="text-slate-600">
                    <strong className="text-slate-800">Included Services:</strong> Base Mow & Blow
                    {quote.addOns.concreteEdging ? ' · 90° Concrete Blade Edging' : ''}
                    {quote.addOns.roundupWeedSpray ? ' · Roundup Weed Spraying' : ''}
                    {quote.addOns.palmBushTrimming ? ' · Hedges, Bushes & Trees (Ladder Only)' : ''}
                    {quote.addOns.weedMulchDetail ? ' · Landscape Bed Cleanup Detail' : ''}
                    {quote.addOns.overgrownSurge ? ' · 1st-Cut Overgrown Surge (+$65)' : ''}
                    {quote.addOns.greenWasteHaul ? ' · Green Waste & Branch Haul-Away (+$40)' : ''}
                  </p>
                </div>

                <div className="pt-2 border-t border-[#c4d4c0]/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenPrintEstimate(quote)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    >
                      <RedbudLeaf size={12} color="#f87171" />
                      Door Hanger & Estimate
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditQuote(quote)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#1a472a]" />
                      Edit Quote
                    </button>

                    {onOpenGoogleCalendar ? (
                      <button
                        type="button"
                        onClick={() => onOpenGoogleCalendar(quote)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#1a472a]" />
                        Sync Google Calendar
                      </button>
                    ) : (
                      <a
                        href={buildGoogleCalendarUrl(quote)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#1a472a]" />
                        Add to Google Calendar
                      </a>
                    )}

                    {onOpenGoogleDocs && (
                      <button
                        type="button"
                        onClick={() => onOpenGoogleDocs(quote)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-xs font-semibold text-blue-900 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-blue-700" />
                        Google Doc Agreement
                      </button>
                    )}

                    <a
                      href={buildSmsHref(quote)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[#1a472a]" />
                      Text Customer
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteQuote(quote.id)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-rose-700 hover:bg-rose-100/50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </>
      )}

      {/* Route Optimizer Studio Modal */}
      {showRouteOptimizer && (
        <RouteOptimizerModal
          isOpen={showRouteOptimizer}
          onClose={() => setShowRouteOptimizer(false)}
          quotes={quotes}
          onApplyRouteOrder={(reordered) => {
            onReorderQuotes?.(reordered);
          }}
          onOpenPrintEstimate={onOpenPrintEstimate}
        />
      )}
    </div>
  );
};
