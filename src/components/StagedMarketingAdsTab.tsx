import React, { useState } from 'react';
import {
  Share2,
  Megaphone,
  TrendingUp,
  DollarSign,
  Users,
  Target,
  Sparkles,
  CheckCircle2,
  Clock,
  Play,
  Pause,
  AlertCircle,
  ExternalLink,
  Sliders,
  Award,
  Layers,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import {
  StagedAdCampaign,
  AdSourceAttribution,
  SocialPlatform,
} from '../types';
import {
  INITIAL_STAGED_CAMPAIGNS,
  INITIAL_AD_ATTRIBUTIONS,
} from '../data/initialData';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';

export const StagedMarketingAdsTab: React.FC = () => {
  const { speak } = useVoiceGuidance();
  const [campaigns, setCampaigns] = useState<StagedAdCampaign[]>(INITIAL_STAGED_CAMPAIGNS);
  const [attributions, setAttributions] = useState<AdSourceAttribution[]>(INITIAL_AD_ATTRIBUTIONS);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(campaigns[0]?.id || '');
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  const selectedCampaign = campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0];

  const handleToggleCampaignStatus = (id: string) => {
    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const nextStatus = c.status === 'active' ? 'paused' : 'active';
          speak(
            `Campaign ${c.title} is now set to ${nextStatus}. Remember, budgets are staged and simulated until you connect your ad accounts.`
          );
          return { ...c, status: nextStatus };
        }
        return c;
      })
    );
  };

  const handleUpdateBudget = (id: string, newBudget: number) => {
    setCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, suggestedBudgetPerDay: newBudget } : c))
    );
  };

  // Metrics summary
  const totalLeadsAttributed = attributions.reduce((sum, a) => sum + a.totalLeads, 0);
  const totalRevenueAttributed = attributions.reduce((sum, a) => sum + a.totalRevenue, 0);
  const totalSpentAttributed = attributions.reduce((sum, a) => sum + a.totalCost, 0);
  const overallCac =
    totalLeadsAttributed > 0 ? (totalSpentAttributed / totalLeadsAttributed).toFixed(2) : '0.00';

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Top Banner: Staged Social Ads Launchpad */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-[#1a472a] via-[#143921] to-[#0f2a18] text-white shadow-md border border-emerald-700/50 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[10px] font-mono font-bold uppercase tracking-wider">
                Staged for Future Scaling · No Current Cost
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-mono font-bold">
                Apopka, FL Geo-Targeted
              </span>
            </div>
            <h2 className="font-brand-serif text-3xl font-bold tracking-tight">
              Social Media & Ads Launchpad
            </h2>
            <p className="text-xs text-emerald-100 max-w-2xl leading-relaxed">
              When Jesse and Jen are ready to scale beyond door hangers and word-of-mouth, connect these
              pre-written campaigns with 1 tap. Track where every customer came from and keep acquisition cost under $10 per client.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowGuideModal(true);
              speak(
                'Here is your simple plain-English guide to advertising in Apopka. Door hangers and Nextdoor are already generating leads with zero ad spend!'
              );
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-[#1a472a] text-xs font-bold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-[#1a472a]" />
            <span>How to Advertise (Plain English)</span>
          </button>
        </div>

        {/* Lead Source Performance Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-emerald-700/60">
          <div className="p-3 rounded-xl bg-emerald-900/40 border border-emerald-700/40">
            <span className="text-[10px] font-mono text-emerald-300 block uppercase">
              Total Clients Attributed
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="font-mono text-xl font-bold text-white">
                {attributions.reduce((s, a) => s + a.convertedClients, 0)}
              </span>
              <span className="text-[10px] text-emerald-300">from {totalLeadsAttributed} leads</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-900/40 border border-emerald-700/40">
            <span className="text-[10px] font-mono text-emerald-300 block uppercase">
              Current Lead Cost (CAC)
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="font-mono text-xl font-bold text-emerald-300">
                ${overallCac}
              </span>
              <span className="text-[10px] text-emerald-200">per acquired client</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-900/40 border border-emerald-700/40">
            <span className="text-[10px] font-mono text-emerald-300 block uppercase">
              Total Ad Spend to Date
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="font-mono text-xl font-bold text-white">
                ${totalSpentAttributed}
              </span>
              <span className="text-[10px] text-emerald-300">(Door hangers only)</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-900/40 border border-emerald-700/40">
            <span className="text-[10px] font-mono text-emerald-300 block uppercase">
              Revenue Generated
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="font-mono text-xl font-bold text-amber-300">
                ${totalRevenueAttributed.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-200">monthly recurring</span>
            </div>
          </div>
        </div>
      </div>

      {/* Channel Attribution & Status Table */}
      <div className="p-6 rounded-3xl bg-white border border-[#c4d4c0] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-brand-serif text-xl font-bold text-slate-900">
              Customer Lead Sources & ROI Attribution
            </h3>
            <p className="text-xs text-slate-500">
              Shows which channels are actually putting money in Jesse & Jen's pocket.
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full font-bold">
            Live Tracking Active
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#c4d4c0] text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                <th className="py-2.5 pr-4">Channel Name</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Leads</th>
                <th className="py-2.5 px-4 text-right">Converted</th>
                <th className="py-2.5 px-4 text-right">Ad Spend</th>
                <th className="py-2.5 px-4 text-right">Client CAC</th>
                <th className="py-2.5 pl-4 text-right">Monthly Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {attributions.map((attr) => (
                <tr key={attr.id} className="hover:bg-[#f8faf7] transition-colors">
                  <td className="py-3 pr-4">
                    <div className="font-bold text-slate-900">{attr.channelName}</div>
                    <div className="text-[10px] text-slate-500">{attr.badgeLabel}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        attr.status === 'active'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {attr.status === 'active' ? '● Active Channel' : '○ Staged / Ready'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {attr.totalLeads}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 font-bold">
                    {attr.convertedClients}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    ${attr.totalCost}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    <span
                      className={`font-bold ${
                        attr.cac === 0
                          ? 'text-emerald-700'
                          : attr.cac < 10
                          ? 'text-emerald-600'
                          : 'text-amber-700'
                      }`}
                    >
                      ${attr.cac.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 pl-4 text-right font-mono tabular-nums font-bold text-[#1a472a]">
                    ${attr.totalRevenue.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pre-Built Apopka Campaign Cards (Staged for Instant Launch) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-brand-serif text-2xl font-bold text-slate-900">
              Pre-Written Ad Campaigns (Ready When You Are)
            </h3>
            <p className="text-xs text-slate-600">
              Tailored specifically for Apopka neighborhoods (Rock Springs Ridge, Kelly Park, Wekiva Springs).
            </p>
          </div>
          <span className="text-xs text-slate-500">
            Suggested Budgets: $5.00 – $10.00 / day
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {campaigns.map((camp) => {
            const isActive = camp.status === 'active';
            const isSelected = camp.id === selectedCampaignId;

            return (
              <div
                key={camp.id}
                onClick={() => setSelectedCampaignId(camp.id)}
                className={`p-5 rounded-2xl bg-white border-2 transition-all cursor-pointer shadow-xs space-y-4 ${
                  isSelected ? 'border-[#1a472a] ring-2 ring-[#1a472a]/10' : 'border-[#c4d4c0] hover:border-slate-400'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold uppercase">
                        {camp.platform}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {isActive ? '● Active' : '○ Staged'}
                      </span>
                    </div>
                    <h4 className="font-brand-serif text-lg font-bold text-slate-900 mt-1">
                      {camp.title}
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleCampaignStatus(camp.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-amber-500 hover:bg-amber-600 text-white'
                        : 'bg-[#1a472a] hover:bg-[#143921] text-white'
                    }`}
                  >
                    {isActive ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Launch Stage</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Ad Preview Box */}
                <div className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-bold text-[#1a472a]">Ad Preview (Apopka Feeds)</span>
                    <span className="font-mono text-[10px] text-slate-400">{camp.targetArea}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900">{camp.headline}</div>
                  <p className="text-xs text-slate-600 italic leading-relaxed">
                    "{camp.adCopy}"
                  </p>
                  <div className="pt-1 flex items-center justify-between">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                      Call to Action: {camp.callToAction}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">689-245-4248</span>
                  </div>
                </div>

                {/* Budget Slider */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 text-[11px] block">Daily Budget Cap</span>
                    <span className="font-mono font-bold text-slate-900">
                      ${camp.suggestedBudgetPerDay}.00 / day
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={5}
                      max={25}
                      step={5}
                      value={camp.suggestedBudgetPerDay}
                      onChange={(e) => handleUpdateBudget(camp.id, Number(e.target.value))}
                      className="w-24 accent-[#1a472a] cursor-pointer"
                    />
                    <span className="text-[10px] font-mono text-slate-500">
                      (~${camp.suggestedBudgetPerDay * 30}/mo)
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Simplified Guide Modal for Jesse */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="relative w-full max-w-xl bg-white rounded-3xl border border-[#c4d4c0] shadow-2xl p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between pb-3 border-b border-[#c4d4c0]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#1a472a] flex items-center justify-center">
                  <Megaphone className="w-5 h-5 text-[#1a472a]" />
                </div>
                <div>
                  <h3 className="font-brand-serif text-xl font-bold text-slate-900">
                    Lawn Care Advertising Made Simple
                  </h3>
                  <p className="text-xs text-slate-500">No tech mumbo-jumbo for Jesse & Jen</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="font-bold text-[#1a472a] block text-sm">
                  1. Right Now: Keep Doing Door Hangers & Word-of-Mouth!
                </span>
                <p className="mt-1">
                  Your printed door hangers cost only $35 for 500 cards and brought in 4 regular clients.
                  That is just $5.91 per client. Don't spend extra money on Facebook until your schedule has empty slots.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900 block text-sm">
                  2. When You Have Free Days: Launch Nextdoor First
                </span>
                <p className="mt-1">
                  Nextdoor is the easiest place for Apopka neighbors to recommend you. Whenever you finish a nice yard in
                  Rock Springs, ask the homeowner: "Would you mind posting a quick recommendation on Nextdoor?" It costs $0!
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900 block text-sm">
                  3. Facebook & Google Ads: $5/day Maximum
                </span>
                <p className="mt-1">
                  When you're ready, turn on the Facebook campaign above with a small $5/day budget. The app targets only
                  homeowners within 5 miles of your Apopka shop so you never drive too far.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#c4d4c0] flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-5 py-2 rounded-xl bg-[#1a472a] text-white text-xs font-bold hover:bg-[#143921] transition-colors cursor-pointer"
              >
                Got It, Thanks!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
