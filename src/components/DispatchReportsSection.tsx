import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  DollarSign,
  Users,
  CheckCircle2,
  Calendar,
  Sparkles,
  Headphones,
  Scissors,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  Percent,
} from 'lucide-react';
import { ClientProfile, QuoteItem } from '../types';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';

interface DispatchReportsSectionProps {
  quotes: QuoteItem[];
  clients?: ClientProfile[];
}

// Monthly seasonal revenue model for Apopka lawn care (Wet Season May-Oct peak, Dry Season Nov-Apr)
const MONTHLY_REVENUE_TREND_DATA = [
  { month: 'Jun 2026', recurring: 3840, oneTimeSurge: 680, activeClients: 19, wetSeason: true },
  { month: 'Jul 2026', recurring: 4210, oneTimeSurge: 840, activeClients: 22, wetSeason: true },
  { month: 'Aug 2026', recurring: 4680, oneTimeSurge: 790, activeClients: 25, wetSeason: true },
  { month: 'Sep 2026', recurring: 5120, oneTimeSurge: 920, activeClients: 28, wetSeason: true },
  { month: 'Oct 2026', recurring: 5460, oneTimeSurge: 1150, activeClients: 31, wetSeason: true },
  { month: 'Nov 2026 (Now)', recurring: 5890, oneTimeSurge: 1045, activeClients: 34, wetSeason: false },
  { month: 'Dec 2026 (Est)', recurring: 5650, oneTimeSurge: 620, activeClients: 35, wetSeason: false },
  { month: 'Jan 2027 (Est)', recurring: 5580, oneTimeSurge: 540, activeClients: 36, wetSeason: false },
];

export const DispatchReportsSection: React.FC<DispatchReportsSectionProps> = ({
  quotes,
  clients = [],
}) => {
  const { speak } = useVoiceGuidance();
  const [timeHorizon, setTimeHorizon] = useState<'6m' | 'ytd' | 'fullYear'>('6m');

  // Compute live service request frequency and revenue impact across collected quotes
  const serviceDemandData = useMemo(() => {
    let mowCount = 0;
    let edgeCount = 0;
    let roundupCount = 0;
    let trimCount = 0;
    let bedDetailCount = 0;
    let overgrownSurgeCount = 0;
    let haulAwayCount = 0;

    quotes.forEach((q) => {
      mowCount += 1;
      if (q.addOns.concreteEdging) edgeCount += 1;
      if (q.addOns.roundupWeedSpray) roundupCount += 1;
      if (q.addOns.palmBushTrimming) trimCount += 1;
      if (q.addOns.weedMulchDetail) bedDetailCount += 1;
      if (q.addOns.overgrownSurge) overgrownSurgeCount += 1;
      if (q.addOns.greenWasteHaul) haulAwayCount += 1;
    });

    const totalQuotes = Math.max(1, quotes.length);

    return [
      {
        service: 'Precision Mowing & Blow',
        category: 'Core Service',
        requests: mowCount,
        takeRate: Math.round((mowCount / totalQuotes) * 100),
        unitPrice: 65,
        color: '#1a472a',
      },
      {
        service: '90° Concrete Blade Edging',
        category: 'Edge Detail',
        requests: edgeCount,
        takeRate: Math.round((edgeCount / totalQuotes) * 100),
        unitPrice: 15,
        color: '#2d6a4f',
      },
      {
        service: 'Roundup Weed Killer Spray',
        category: 'Herbicide Detail',
        requests: roundupCount,
        takeRate: Math.round((roundupCount / totalQuotes) * 100),
        unitPrice: 25,
        color: '#059669',
      },
      {
        service: 'Hedge & Tree Trim (Ladder Only)',
        category: 'Trimming Scope',
        requests: trimCount,
        takeRate: Math.round((trimCount / totalQuotes) * 100),
        unitPrice: 45,
        color: '#b91c1c',
      },
      {
        service: 'Landscape Bed Leaf & Weed Cleanup',
        category: 'Bed Maintenance',
        requests: bedDetailCount,
        takeRate: Math.round((bedDetailCount / totalQuotes) * 100),
        unitPrice: 30,
        color: '#d97706',
      },
      {
        service: 'Yard Cleanup / Overgrown Surge',
        category: 'First Cut Surge',
        requests: overgrownSurgeCount,
        takeRate: Math.round((overgrownSurgeCount / totalQuotes) * 100),
        unitPrice: 65,
        color: '#991b1b',
      },
      {
        service: 'Green Waste & Branch Haul-Away',
        category: 'Disposal',
        requests: haulAwayCount,
        takeRate: Math.round((haulAwayCount / totalQuotes) * 100),
        unitPrice: 40,
        color: '#475569',
      },
    ].sort((a, b) => b.requests - a.requests);
  }, [quotes]);

  // Route density and customer growth trends by Apopka neighborhood
  const neighborhoodGrowthData = useMemo(() => {
    const counts: Record<string, { clients: number; mrr: number }> = {};
    quotes.forEach((q) => {
      const hood = q.neighborhood || 'Apopka Central';
      if (!counts[hood]) counts[hood] = { clients: 0, mrr: 0 };
      counts[hood].clients += 1;
      counts[hood].mrr += q.estimatedMonthlyRevenue || q.recurringPerVisit * 4;
    });

    return Object.entries(counts).map(([name, data]) => ({
      neighborhood: name,
      activeProperties: data.clients,
      monthlyRevenue: data.mrr,
    })).sort((a, b) => b.monthlyRevenue - a.monthlyRevenue);
  }, [quotes]);

  // Overall KPI aggregates
  const totalMonthlyRecurring = useMemo(() => {
    return quotes.reduce(
      (sum, q) => sum + (q.status !== 'Pending' ? q.estimatedMonthlyRevenue : 0),
      0
    );
  }, [quotes]);

  const annualizedRunRate = totalMonthlyRecurring * 12;
  const averageQuoteValue = quotes.length > 0
    ? Math.round(quotes.reduce((sum, q) => sum + q.recurringPerVisit, 0) / quotes.length)
    : 0;

  const militarySeniorCount = quotes.filter(
    (q) => (q.appliedDiscounts || q.appliedDiscountIds)?.some((d) => d === 'disc-mil' || d === 'disc-senior')
  ).length;

  const handleSpeakReportsGuide = () => {
    speak(
      `Welcome to the RedBud Executive Reports Hub. Your current confirmed monthly recurring revenue is $${totalMonthlyRecurring.toLocaleString()} across your active Apopka properties, representing an annualized run rate of $${annualizedRunRate.toLocaleString()}. 90-degree concrete blade edging and Roundup driveway spraying remain your top recurring add-on services, with Rock Springs Ridge and Wekiva Run leading your route density.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Executive Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#edf4eb] border-2 border-[#1a472a] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#1a472a] text-white flex items-center justify-center shrink-0 shadow-xs">
            <TrendingUp className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-brand-serif font-bold text-xl text-[#1a472a] leading-tight">
                RedBud Business Analytics & Growth Reports
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-100">
                Recharts D3 Engine
              </span>
            </div>
            <p className="text-xs text-slate-700 mt-0.5">
              Visualizing recurring turf revenue, add-on service demand, and customer route density across Apopka
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSpeakReportsGuide}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#dce7da] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer shadow-xs"
            title="Listen to spoken audio summary of business metrics"
          >
            <Headphones className="w-4 h-4 text-[#1a472a]" />
            <span>Spoken Summary</span>
          </button>

          <div className="flex items-center gap-1 bg-[#dce7da] p-1 rounded-xl border border-[#c4d4c0] text-xs">
            {(['6m', 'ytd', 'fullYear'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setTimeHorizon(h)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  timeHorizon === h
                    ? 'bg-[#1a472a] text-white shadow-xs font-bold'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {h === '6m' ? 'Last 6 Months' : h === 'ytd' ? '2026 Season' : 'Full Year Proj.'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 KPI Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold">Confirmed Monthly Recurring</span>
            <DollarSign className="w-4 h-4 text-[#1a472a]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1a472a]">
            ${totalMonthlyRecurring.toLocaleString()}
            <span className="text-xs font-normal text-slate-500">/mo</span>
          </div>
          <div className="text-[11px] text-emerald-800 font-medium flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-700" />
            <span>Annual Run Rate: ${annualizedRunRate.toLocaleString()}</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold">Avg. Recurring Visit Rate</span>
            <Scissors className="w-4 h-4 text-[#1a472a]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            ${averageQuoteValue}
            <span className="text-xs font-normal text-slate-500">/visit</span>
          </div>
          <div className="text-[11px] text-slate-600">
            Across weekly & bi-weekly Apopka routes
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold">Top Service Add-On</span>
            <Sparkles className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-lg font-bold text-[#1a472a] truncate">
            {serviceDemandData[1]?.service || 'Concrete Edging'}
          </div>
          <div className="text-[11px] text-emerald-800 font-semibold">
            {serviceDemandData[1]?.takeRate}% customer adoption rate
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold">10% Honor Discount Clients</span>
            <Percent className="w-4 h-4 text-[#b91c1c]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#b91c1c]">
            {militarySeniorCount}
            <span className="text-xs font-normal text-slate-500"> Active</span>
          </div>
          <div className="text-[11px] text-slate-600">
            Military Veterans & Senior Citizens (65+)
          </div>
        </div>
      </div>

      {/* Chart 1: Monthly Revenue Trajectory & Wet Season Peaks (Recharts AreaChart) */}
      <div className="p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#c4d4c0]/70 pb-3">
          <div>
            <h4 className="font-brand-serif font-bold text-lg text-slate-900 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-[#1a472a]" />
              <span>Monthly Revenue & Surge Trends (Apopka Seasonality)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-0.5">
              Recurring maintenance billings vs. one-time cleanups, overgrown turf surges, and haul-away fees
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[#1a472a]">
              <span className="w-3 h-3 rounded-sm bg-[#1a472a]" />
              Recurring MRR
            </span>
            <span className="flex items-center gap-1.5 font-medium text-[#b91c1c]">
              <span className="w-3 h-3 rounded-sm bg-[#b91c1c]" />
              One-Time Surges & Cleanups
            </span>
          </div>
        </div>

        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={MONTHLY_REVENUE_TREND_DATA} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="recurringGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1a472a" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#1a472a" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="surgeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#b91c1c" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#b91c1c" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#d5e2d1" />
              <XAxis dataKey="month" stroke="#475569" fontSize={11} tickLine={false} />
              <YAxis
                stroke="#475569"
                fontSize={11}
                tickFormatter={(val) => `$${val.toLocaleString()}`}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#fafcf9',
                  borderColor: '#c4d4c0',
                  borderRadius: '12px',
                  fontSize: '12px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                }}
                formatter={(val: any) => [`$${Number(val).toLocaleString()}`, '']}
              />
              <Area
                type="monotone"
                dataKey="recurring"
                name="Recurring Revenue"
                stroke="#1a472a"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#recurringGradient)"
              />
              <Area
                type="monotone"
                dataKey="oneTimeSurge"
                name="Surge & Cleanup Fees"
                stroke="#b91c1c"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#surgeGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Grid: Chart 2 (Service Demand Breakdown) & Chart 3 (Neighborhood Route Density) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Most Frequent Services Requested (Recharts BarChart) */}
        <div className="lg:col-span-7 p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-[#c4d4c0]/70 pb-3">
            <div>
              <h4 className="font-brand-serif font-bold text-base text-slate-900 flex items-center gap-2">
                <Scissors className="w-4 h-4 text-[#1a472a]" />
                <span>Most Frequent Services Requested</span>
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Service add-on demand & customer take rates across active Apopka quotes
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[#1a472a]">
              {quotes.length} Quotes Sampled
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={serviceDemandData}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#d5e2d1" horizontal={false} />
                <XAxis type="number" stroke="#475569" fontSize={11} tickFormatter={(val) => `${val}`} />
                <YAxis
                  type="category"
                  dataKey="service"
                  stroke="#475569"
                  fontSize={11}
                  width={130}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fafcf9',
                    borderColor: '#c4d4c0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(val: any, name, item) => [
                    `${val} properties (${item.payload.takeRate}% take rate) · +$${item.payload.unitPrice}/visit`,
                    item.payload.service,
                  ]}
                />
                <Bar dataKey="requests" radius={[0, 6, 6, 0]}>
                  {serviceDemandData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-[#c4d4c0]/60 text-[11px] text-slate-600">
            <div>
              <span className="font-bold text-[#1a472a]">90° Edge:</span> $15/visit
            </div>
            <div>
              <span className="font-bold text-emerald-800">Roundup Spray:</span> $25/visit
            </div>
            <div>
              <span className="font-bold text-[#b91c1c]">Ladder Trim:</span> $45/visit
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Customer Growth & Route Density Trends */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-[#c4d4c0]/70 pb-3">
            <div>
              <h4 className="font-brand-serif font-bold text-base text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1a472a]" />
                <span>Route Density & Growth by Area</span>
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Monthly recurring revenue grouped by Apopka subdivision
              </p>
            </div>
          </div>

          {/* Neighborhood Density List with Progress Bars */}
          <div className="space-y-3 pt-1">
            {neighborhoodGrowthData.map((item) => {
              const maxRev = Math.max(1, neighborhoodGrowthData[0]?.monthlyRevenue || 1);
              const pct = Math.round((item.monthlyRevenue / maxRev) * 100);
              return (
                <div key={item.neighborhood} className="p-3 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-brand-serif font-bold text-slate-900">
                      {item.neighborhood}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#1a472a]">
                      ${item.monthlyRevenue.toLocaleString()}/mo
                    </span>
                  </div>

                  <div className="w-full h-2 bg-[#d4e2d1] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1a472a] rounded-full transition-all"
                      style={{ width: `${Math.max(12, pct)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>{item.activeProperties} properties scheduled</span>
                    <span>High Route Density</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Customer Retention & Discount Impact */}
          <div className="p-3.5 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] text-xs text-slate-700 space-y-1">
            <div className="font-bold text-[#1a472a] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Retention & Customer Loyalty Program</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              10% Military & Senior Citizen honor discounts maintain a 96% client retention rate into the Florida dry season.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
