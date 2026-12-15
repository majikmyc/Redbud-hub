import React, { useState, useMemo } from 'react';
import {
  DollarSign,
  Clock,
  Fuel,
  Users,
  Percent,
  Check,
  X,
  Sliders,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Scissors,
  SprayCan,
  HelpCircle,
} from 'lucide-react';
import { CrewPayConfig, JobCostBreakdown, QuoteAddOns } from '../types';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';

interface JobCostingModalProps {
  isOpen: boolean;
  onClose: () => void;
  lotSqFt: number;
  grassType: string;
  addOns: QuoteAddOns;
  currentRecurringPrice: number;
  onApplyCalculatedPrice: (price: number, breakdown: JobCostBreakdown) => void;
}

const DEFAULT_CREW_PAY_CONFIG: CrewPayConfig = {
  structure: 'jointSplit',
  jesseHourlyRate: 35.0,
  jenHourlyRate: 25.0,
  jointSplitRatio: 50,
  mowerFuelPricePerGal: 3.5,
  twoCycleOilMixPerVisit: 1.8,
  roundupChemicalPerVisit: 2.25,
  equipmentWearBuffer: 3.5,
  targetProfitMarginPct: 55,
};

export const JobCostingModal: React.FC<JobCostingModalProps> = ({
  isOpen,
  onClose,
  lotSqFt,
  grassType,
  addOns,
  currentRecurringPrice,
  onApplyCalculatedPrice,
}) => {
  const [config, setConfig] = useState<CrewPayConfig>(DEFAULT_CREW_PAY_CONFIG);
  const [customLotSqFt, setCustomLotSqFt] = useState<number>(lotSqFt || 8000);
  const [customMargin, setCustomMargin] = useState<number>(55);
  const [activeTab, setActiveTab] = useState<'calculator' | 'inquireSetup'>('calculator');

  // Calculate detailed workload time and material breakdown
  const calculation = useMemo<JobCostBreakdown>(() => {
    // 1. Workload Minutes
    // Commercial 52" zero-turn mower cuts ~240 sq ft/min in Florida Floratam/Bahia
    const turfMultiplier = grassType.includes('Bahia') ? 1.15 : grassType.includes('Zoysia') ? 1.25 : 1.0;
    const mowingMinutes = Math.max(15, Math.round(((customLotSqFt / 240) * turfMultiplier)));
    
    // Concrete blade edging (driveway, sidewalk, curb perimeter)
    const edgingMinutes = addOns.concreteEdging ? 12 : 0;

    // Roundup weed killer spraying (driveway cracks, paver joints, bed perimeters)
    const roundupMinutes = addOns.roundupWeedSpray ? 8 : 0;

    // Bush & minor tree trimming strictly with extension ladder
    const trimmingMinutes = addOns.palmBushTrimming ? 25 : 0;

    // High velocity blower cleanup of hard surfaces & lanai
    const blowerCleanupMinutes = 8;

    const totalJobMinutes = mowingMinutes + edgingMinutes + roundupMinutes + trimmingMinutes + blowerCleanupMinutes;
    const totalLaborHours = Number((totalJobMinutes / 60).toFixed(2));

    // 2. Direct Materials & Fuel Expenses
    // Commercial zero-turn consumes ~0.65 gal/hr of gas
    const fuelGallonsUsed = Number((totalLaborHours * 0.65).toFixed(2));
    const mowerFuelCost = Number((fuelGallonsUsed * config.mowerFuelPricePerGal).toFixed(2));
    const twoCycleCost = addOns.concreteEdging || addOns.palmBushTrimming ? config.twoCycleOilMixPerVisit : 1.0;
    const roundupCost = addOns.roundupWeedSpray ? config.roundupChemicalPerVisit : 0;
    const haulAwayCost = addOns.greenWasteHaul ? 15.0 : 0;
    const materialsCost = Number((twoCycleCost + roundupCost + haulAwayCost).toFixed(2));
    const equipmentWearCost = config.equipmentWearBuffer;

    // 3. Labor & Crew Pay
    let laborCost = 0;
    let jesseShare = 0;
    let jenShare = 0;

    if (config.structure === 'hourlyWages') {
      // Jesse in the field + Jen in office dispatch
      const jesseLabor = totalLaborHours * config.jesseHourlyRate;
      const jenLabor = 0.35 * config.jenHourlyRate; // ~20 mins office dispatch/invoice per visit
      laborCost = Number((jesseLabor + jenLabor).toFixed(2));
      jesseShare = Number(jesseLabor.toFixed(2));
      jenShare = Number(jenLabor.toFixed(2));
    } else {
      // Joint split or task rate: base direct labor target
      laborCost = Number((totalLaborHours * 32.0).toFixed(2));
      jesseShare = Number((laborCost * (config.jointSplitRatio / 100)).toFixed(2));
      jenShare = Number((laborCost * ((100 - config.jointSplitRatio) / 100)).toFixed(2));
    }

    const totalDirectCost = Number((laborCost + mowerFuelCost + materialsCost + equipmentWearCost).toFixed(2));

    // 4. Target Margin Pricing
    const targetMarginDecimal = customMargin / 100;
    const rawSuggestedPrice = totalDirectCost / (1 - targetMarginDecimal);
    const suggestedRecurringPrice = Math.max(45, Math.round(rawSuggestedPrice / 5) * 5); // Round to nearest $5
    const netProfitDollar = Number((suggestedRecurringPrice - totalDirectCost).toFixed(2));
    const suggestedFirstCutPrice = addOns.overgrownSurge
      ? suggestedRecurringPrice + 65
      : suggestedRecurringPrice;

    return {
      mowingMinutes,
      edgingMinutes,
      roundupMinutes,
      trimmingMinutes,
      blowerCleanupMinutes,
      totalJobMinutes,
      totalLaborHours,
      laborCost,
      jesseShare,
      jenShare,
      fuelCost: mowerFuelCost,
      materialsCost,
      equipmentWearCost,
      totalDirectCost,
      targetMarginPct: customMargin,
      suggestedRecurringPrice,
      suggestedFirstCutPrice,
      netProfitDollar,
    };
  }, [config, customLotSqFt, customMargin, grassType, addOns]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl bg-[#f4f8f2] rounded-3xl border border-[#c4d4c0] shadow-2xl p-6 sm:p-7 space-y-6 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#c9d7c6]">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#1a472a] text-white flex items-center justify-center shadow-xs">
              <DollarSign className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase font-bold text-[#b91c1c] tracking-wider">
                  Field Job Costing & Labor Engine
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                  Jesse & Jen Setup
                </span>
              </div>
              <h3 className="font-brand-serif text-2xl font-bold text-slate-900 mt-0.5">
                Yard Size & Crew Pay Cost Estimator
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-[#ebf2e8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View Switcher: Calculator vs Jesse & Jen Setup */}
        <div className="flex items-center gap-1.5 p-1 bg-[#dce7da] rounded-xl border border-[#c4d4c0] text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className={`flex-1 py-1.5 px-3 rounded-lg transition-colors cursor-pointer text-center ${
              activeTab === 'calculator' ? 'bg-[#1a472a] text-white shadow-xs' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Job Costing & Quote Pricing
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inquireSetup')}
            className={`flex-1 py-1.5 px-3 rounded-lg transition-colors cursor-pointer text-center ${
              activeTab === 'inquireSetup' ? 'bg-[#1a472a] text-white shadow-xs' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Inquire / Crew Pay Setup
          </button>
        </div>

        {activeTab === 'calculator' ? (
          <div className="space-y-5">
            {/* Workload Inputs: Lot Sq Ft & Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-white border border-[#c4d4c0]">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>Measured Yard Turf Size:</span>
                  <span className="font-mono text-emerald-800 font-bold">{customLotSqFt.toLocaleString()} sq ft</span>
                </label>
                <input
                  type="range"
                  min="3000"
                  max="35000"
                  step="500"
                  value={customLotSqFt}
                  onChange={(e) => setCustomLotSqFt(Number(e.target.value))}
                  className="w-full accent-[#1a472a] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>3,000 sq ft</span>
                  <span>10,000 (Standard)</span>
                  <span>35,000 (Acreage)</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>Target Profit Margin:</span>
                  <span className="font-mono text-emerald-800 font-bold">{customMargin}%</span>
                </label>
                <input
                  type="range"
                  min="35"
                  max="75"
                  step="5"
                  value={customMargin}
                  onChange={(e) => setCustomMargin(Number(e.target.value))}
                  className="w-full accent-[#1a472a] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>35% (Volume)</span>
                  <span>55% (Recommended)</span>
                  <span>75% (Premium)</span>
                </div>
              </div>
            </div>

            {/* Time Breakdown Cards */}
            <div className="p-4 rounded-2xl bg-[#ebf2e8] border border-[#c4d4c0]/80 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-700">
                <span className="font-bold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#1a472a]" />
                  <span>Workload Time Breakdown ({calculation.totalJobMinutes} mins · {calculation.totalLaborHours} hrs)</span>
                </span>
                <span className="font-mono text-slate-600 font-bold">{grassType}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-white border border-[#c4d4c0]">
                  <span className="text-[10px] text-slate-500 block">52" Mower Cut</span>
                  <span className="font-mono font-bold text-slate-900">{calculation.mowingMinutes}m</span>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#c4d4c0]">
                  <span className="text-[10px] text-slate-500 block">90° Edging</span>
                  <span className="font-mono font-bold text-slate-900">{calculation.edgingMinutes}m</span>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#c4d4c0]">
                  <span className="text-[10px] text-slate-500 block">Roundup Spray</span>
                  <span className="font-mono font-bold text-slate-900">{calculation.roundupMinutes}m</span>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#c4d4c0]">
                  <span className="text-[10px] text-slate-500 block">Ladder Trimming</span>
                  <span className="font-mono font-bold text-slate-900">{calculation.trimmingMinutes}m</span>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#c4d4c0]">
                  <span className="text-[10px] text-slate-500 block">Blower Finish</span>
                  <span className="font-mono font-bold text-slate-900">{calculation.blowerCleanupMinutes}m</span>
                </div>
              </div>
            </div>

            {/* Financial Direct Cost Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white border border-[#c4d4c0]">
                <span className="text-[10px] text-slate-500 block">Labor & Crew Pay</span>
                <span className="text-base font-bold font-mono text-slate-900">${calculation.laborCost}</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">Jesse: ${calculation.jesseShare} · Jen: ${calculation.jenShare}</span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#c4d4c0]">
                <span className="text-[10px] text-slate-500 block">Mower Gas</span>
                <span className="text-base font-bold font-mono text-slate-900">${calculation.fuelCost}</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">Commercial zero-turn</span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#c4d4c0]">
                <span className="text-[10px] text-slate-500 block">Roundup & Line</span>
                <span className="text-base font-bold font-mono text-slate-900">${calculation.materialsCost}</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">Weed killer + 2-cycle</span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#c4d4c0]">
                <span className="text-[10px] text-slate-500 block">Equip & Overhead</span>
                <span className="text-base font-bold font-mono text-slate-900">${calculation.equipmentWearCost}</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">Blade sharpen & trailer</span>
              </div>
            </div>

            {/* Final Suggested Rate Banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-[#1a472a] to-[#143921] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm border border-emerald-600/40">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-bold">
                    Direct Costs: ${calculation.totalDirectCost} · Margin: ${calculation.netProfitDollar}
                  </span>
                </div>
                <div className="text-3xl font-brand-serif font-bold text-white font-mono tabular-nums">
                  ${calculation.suggestedRecurringPrice} <span className="text-sm font-sans font-normal text-emerald-200">/ visit</span>
                </div>
                <p className="text-xs text-emerald-100 max-w-sm leading-relaxed">
                  Provides a healthy {calculation.targetMarginPct}% profit margin while paying fair crew wages and covering gas, Roundup, and equipment wear.
                </p>
              </div>

              <div className="flex flex-col gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    onApplyCalculatedPrice(calculation.suggestedRecurringPrice, calculation);
                    onClose();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-[#1a472a] text-xs font-bold inline-flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4 text-[#1a472a]" />
                  <span>Apply ${calculation.suggestedRecurringPrice}/visit to Quote</span>
                </button>
                <div className="text-[11px] text-emerald-300/80 text-center sm:text-right font-mono">
                  First-Cut Surcharge: ${calculation.suggestedFirstCutPrice}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Inquire / Crew Pay Setup Tab */
          <div className="space-y-4 p-4 rounded-2xl bg-white border border-[#c4d4c0] text-xs">
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-slate-900">
                Jesse & Jen Business Pay Model
              </h4>
              <p className="text-slate-600 leading-relaxed">
                Choose how Jesse (field operator) and Jen (office dispatch and quote follow-ups) split or record labor costs for RedBud Lawn Maintenance LLC:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <label
                className={`p-3.5 rounded-xl border-2 flex items-start gap-2.5 cursor-pointer transition-colors ${
                  config.structure === 'jointSplit' ? 'border-[#1a472a] bg-[#f4f8f2]' : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="payStructure"
                  checked={config.structure === 'jointSplit'}
                  onChange={() => setConfig({ ...config, structure: 'jointSplit' })}
                  className="mt-0.5 accent-[#1a472a]"
                />
                <div className="space-y-1">
                  <span className="font-bold text-slate-900 block">50/50 Joint Business Split</span>
                  <span className="text-slate-500 leading-snug block">
                    All net profit after fuel, materials, and equipment buffer is split evenly between Jesse and Jen.
                  </span>
                </div>
              </label>

              <label
                className={`p-3.5 rounded-xl border-2 flex items-start gap-2.5 cursor-pointer transition-colors ${
                  config.structure === 'hourlyWages' ? 'border-[#1a472a] bg-[#f4f8f2]' : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="payStructure"
                  checked={config.structure === 'hourlyWages'}
                  onChange={() => setConfig({ ...config, structure: 'hourlyWages' })}
                  className="mt-0.5 accent-[#1a472a]"
                />
                <div className="space-y-1">
                  <span className="font-bold text-slate-900 block">Separate Hourly Wages</span>
                  <span className="text-slate-500 leading-snug block">
                    Jesse receives field rate (${config.jesseHourlyRate}/hr) and Jen receives office rate (${config.jenHourlyRate}/hr).
                  </span>
                </div>
              </label>
            </div>

            {/* Custom Hourly Wage Inputs */}
            {config.structure === 'hourlyWages' && (
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]">
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block">Jesse Field Hourly Rate</label>
                  <div className="relative mt-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono">$</span>
                    <input
                      type="number"
                      value={config.jesseHourlyRate}
                      onChange={(e) => setConfig({ ...config, jesseHourlyRate: Number(e.target.value) })}
                      className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block">Jen Office Hourly Rate</label>
                  <div className="relative mt-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono">$</span>
                    <input
                      type="number"
                      value={config.jenHourlyRate}
                      onChange={(e) => setConfig({ ...config, jenHourlyRate: Number(e.target.value) })}
                      className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Gas & Materials Cost Inputs */}
            <div className="space-y-2 pt-2 border-t border-[#c9d7c6]">
              <span className="font-bold text-slate-800 block">Operating Expense Baseline (Apopka Local Costs)</span>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">Gasoline ($/gal)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={config.mowerFuelPricePerGal}
                    onChange={(e) => setConfig({ ...config, mowerFuelPricePerGal: Number(e.target.value) })}
                    className="w-full px-2 py-1 rounded border border-[#c4d4c0] bg-white font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Roundup / Visit ($)</span>
                  <input
                    type="number"
                    step="0.25"
                    value={config.roundupChemicalPerVisit}
                    onChange={(e) => setConfig({ ...config, roundupChemicalPerVisit: Number(e.target.value) })}
                    className="w-full px-2 py-1 rounded border border-[#c4d4c0] bg-white font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Equip Wear ($)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={config.equipmentWearBuffer}
                    onChange={(e) => setConfig({ ...config, equipmentWearBuffer: Number(e.target.value) })}
                    className="w-full px-2 py-1 rounded border border-[#c4d4c0] bg-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveTab('calculator')}
                className="px-4 py-2 rounded-xl bg-[#1a472a] text-white font-bold hover:bg-[#143921] transition-colors cursor-pointer"
              >
                Save Setup & Return to Calculator
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
