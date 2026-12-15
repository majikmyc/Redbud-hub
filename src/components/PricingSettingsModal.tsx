import React, { useState } from 'react';
import {
  X,
  DollarSign,
  Tag,
  Volume2,
  Check,
  RotateCcw,
  Plus,
  Trash2,
  Percent,
  Sliders,
  ShieldCheck,
} from 'lucide-react';
import { DiscountRule, PricingConfig } from '../types';
import { DEFAULT_PRICING_CONFIG } from '../data/initialData';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';

interface PricingSettingsModalProps {
  isOpen: boolean;
  pricingConfig: PricingConfig;
  onClose: () => void;
  onSavePricingConfig: (config: PricingConfig) => void;
  onSpeakText?: (text: string) => void;
}

export const PricingSettingsModal: React.FC<PricingSettingsModalProps> = ({
  isOpen,
  pricingConfig,
  onClose,
  onSavePricingConfig,
  onSpeakText,
}) => {
  const [draftConfig, setDraftConfig] = useState<PricingConfig>(pricingConfig);
  const [activeTab, setActiveTab] = useState<'tiers' | 'addons' | 'discounts'>('tiers');
  const [newDiscountName, setNewDiscountName] = useState('');
  const [newDiscountType, setNewDiscountType] = useState<'percent' | 'flat'>('percent');
  const [newDiscountVal, setNewDiscountVal] = useState<number>(10);
  const [newDiscountDesc, setNewDiscountDesc] = useState('');
  const [showAddDiscount, setShowAddDiscount] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  if (!isOpen) return null;

  const handleSpeakGuide = (section: string) => {
    if (!onSpeakText) return;
    if (section === 'tiers') {
      onSpeakText(
        'Lot Tier Base Rates: Set your baseline visit prices based on turf acreage in Apopka. Small lots under 5,000 square feet default to $45. Standard residential lots up to 10,000 square feet default to $65. Large corner lots default to $95, and estate properties over half an acre default to $155.'
      );
    } else if (section === 'addons') {
      onSpeakText(
        'Add-On Service Surcharges: Concrete blade edging defaults to $15 per visit. Palm frond and shrub trimming under 12 feet defaults to $45. Landscape bed weed detailing defaults to $30. First-cut overgrown surge charges default to $65, and green waste haul-away defaults to $40.'
      );
    } else {
      onSpeakText(
        'Customer Discounts: You can offer Military and First Responder discounts, Senior discounts, or Neighbor Cluster density discounts. You can set them as a percentage off or a flat dollar discount per visit.'
      );
    }
  };

  const handleSave = () => {
    onSavePricingConfig(draftConfig);
    setSavedBanner(true);
    setTimeout(() => {
      setSavedBanner(false);
      onClose();
    }, 900);
  };

  const handleResetDefaults = () => {
    setDraftConfig(DEFAULT_PRICING_CONFIG);
  };

  const handleAddDiscount = () => {
    if (!newDiscountName.trim()) return;
    const newRule: DiscountRule = {
      id: `disc-${Date.now()}`,
      name: newDiscountName.trim(),
      type: newDiscountType,
      value: Number(newDiscountVal) || 5,
      description: newDiscountDesc.trim() || 'Custom promotional discount for Apopka customers',
      active: true,
    };
    setDraftConfig((prev) => ({
      ...prev,
      discounts: [...prev.discounts, newRule],
    }));
    setNewDiscountName('');
    setNewDiscountDesc('');
    setShowAddDiscount(false);
  };

  const handleDeleteDiscount = (id: string) => {
    setDraftConfig((prev) => ({
      ...prev,
      discounts: prev.discounts.filter((d) => d.id !== id),
    }));
  };

  const handleToggleDiscount = (id: string) => {
    setDraftConfig((prev) => ({
      ...prev,
      discounts: prev.discounts.map((d) => (d.id === id ? { ...d, active: !d.active } : d)),
    }));
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-[#f4f8f2] border-2 border-[#1a472a] shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        {/* Header Bar */}
        <div className="px-5 py-4 bg-[#1a472a] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <RedbudTreeVector size={28} inverted={true} />
            <div>
              <h3 className="font-brand-serif font-bold text-lg leading-tight text-white flex items-center gap-2">
                <span>RedBud Pricing & Discounts Configuration</span>
              </h3>
              <p className="text-xs text-emerald-200 mt-0.5">
                Central Florida standard rates, add-on surcharges & promotional discounts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSpeakGuide(activeTab)}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-[#27673c] hover:bg-[#327e4a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
              title="Listen to spoken pricing walkthrough"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Voice Guide</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Close pricing settings"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="px-5 pt-3 border-b border-[#c4d4c0] bg-[#ebf2e8] flex items-center justify-between gap-2 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('tiers')}
              className={`px-3.5 py-2 font-semibold text-xs rounded-t-lg transition-colors cursor-pointer border-t border-x ${
                activeTab === 'tiers'
                  ? 'bg-[#f4f8f2] text-[#1a472a] border-[#c4d4c0] font-bold'
                  : 'text-slate-600 hover:text-slate-900 border-transparent'
              }`}
            >
              1. Lot Tier Base Rates
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('addons')}
              className={`px-3.5 py-2 font-semibold text-xs rounded-t-lg transition-colors cursor-pointer border-t border-x ${
                activeTab === 'addons'
                  ? 'bg-[#f4f8f2] text-[#1a472a] border-[#c4d4c0] font-bold'
                  : 'text-slate-600 hover:text-slate-900 border-transparent'
              }`}
            >
              2. Add-On Surcharges
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('discounts')}
              className={`px-3.5 py-2 font-semibold text-xs rounded-t-lg transition-colors cursor-pointer border-t border-x ${
                activeTab === 'discounts'
                  ? 'bg-[#f4f8f2] text-[#1a472a] border-[#c4d4c0] font-bold'
                  : 'text-slate-600 hover:text-slate-900 border-transparent'
              }`}
            >
              3. Customer Discounts ({draftConfig.discounts.filter((d) => d.active).length} Active)
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="text-[11px] text-slate-500 hover:text-slate-800 underline pb-1 cursor-pointer shrink-0"
          >
            Reset Factory Defaults
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {savedBanner && (
            <div className="p-3.5 rounded-xl bg-emerald-900 text-white text-xs font-semibold flex items-center justify-between">
              <span>✓ Pricing & Discount changes saved and synced across field & office devices!</span>
            </div>
          )}

          {/* TAB 1: LOT TIER BASE RATES */}
          {activeTab === 'tiers' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] text-xs text-slate-700 space-y-1">
                <p className="font-bold text-[#1a472a]">
                  Central Florida Lot Size Tiers (Weekly Base Mowing Rate)
                </p>
                <p className="text-slate-600">
                  Base rate covers standard mow, string trimming around obstacles, and blowing off paved surfaces. Adjust dollar rates to match your current route costs.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>Small Lot (&lt; 5,000 sq ft)</span>
                    <span className="text-slate-500 font-mono text-[11px]">Townhome / Zero-Lot</span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-500">$</span>
                    <input
                      type="number"
                      value={draftConfig.lotTiers.small}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          lotTiers: { ...prev.lotTiers, small: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-full pl-8 pr-4 py-2 rounded-lg border border-[#c4d4c0] bg-white font-mono text-base font-bold text-[#1a472a] focus:ring-2 focus:ring-[#1a472a] outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">Typical Apopka patio homes & subdivisions.</p>
                </div>

                <div className="p-4 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>Standard Lot (5,000 – 10,000 sq ft)</span>
                    <span className="text-slate-500 font-mono text-[11px]">Standard Single Family</span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-500">$</span>
                    <input
                      type="number"
                      value={draftConfig.lotTiers.standard}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          lotTiers: { ...prev.lotTiers, standard: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-full pl-8 pr-4 py-2 rounded-lg border border-[#c4d4c0] bg-white font-mono text-base font-bold text-[#1a472a] focus:ring-2 focus:ring-[#1a472a] outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">Most common Rock Springs & Wekiva single-family yards.</p>
                </div>

                <div className="p-4 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>Large Lot (10,000 – 18,000 sq ft)</span>
                    <span className="text-slate-500 font-mono text-[11px]">Corner / Quarter-Acre</span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-500">$</span>
                    <input
                      type="number"
                      value={draftConfig.lotTiers.large}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          lotTiers: { ...prev.lotTiers, large: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-full pl-8 pr-4 py-2 rounded-lg border border-[#c4d4c0] bg-white font-mono text-base font-bold text-[#1a472a] focus:ring-2 focus:ring-[#1a472a] outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">Corner lots with extra sidewalk linear footage & fence lines.</p>
                </div>

                <div className="p-4 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>Estate Lot (18,000+ sq ft)</span>
                    <span className="text-slate-500 font-mono text-[11px]">Half-Acre to Multi-Acre</span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-500">$</span>
                    <input
                      type="number"
                      value={draftConfig.lotTiers.estate}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          lotTiers: { ...prev.lotTiers, estate: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-full pl-8 pr-4 py-2 rounded-lg border border-[#c4d4c0] bg-white font-mono text-base font-bold text-[#1a472a] focus:ring-2 focus:ring-[#1a472a] outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">Kelly Park & Sweetwater large acreage parcels.</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ADD-ON SERVICE SURCHARGES */}
          {activeTab === 'addons' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] text-xs text-slate-700 space-y-1">
                <p className="font-bold text-[#1a472a]">
                  Service Add-Ons & Seasonal Surcharge Rates
                </p>
                <p className="text-slate-600">
                  These rates are added when toggling specific Florida property services in the Quote Builder.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900">
                      90° Steel-Blade Concrete Edging
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Curbs, driveways, sidewalks & lanai pavers
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-500">+$</span>
                    <input
                      type="number"
                      value={draftConfig.addOns.concreteEdging}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          addOns: { ...prev.addOns, concreteEdging: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-20 px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono text-sm font-bold text-[#1a472a] outline-none"
                    />
                    <span className="text-[11px] text-slate-500">/visit</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <span>Roundup Weed Killer Spraying & Herbicide Spot Treatment</span>
                      <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-[#1a472a] text-[10px] font-bold">Popular</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Spot spraying paver driveways, walkway cracks, fence lines & flower bed perimeters
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-500">+$</span>
                    <input
                      type="number"
                      value={draftConfig.addOns.roundupWeedSpray ?? 25}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          addOns: { ...prev.addOns, roundupWeedSpray: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-20 px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono text-sm font-bold text-[#1a472a] outline-none"
                    />
                    <span className="text-[11px] text-slate-500">/visit</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900">
                      Trimming Hedges, Bushes & Minor Trees (Extension Ladder Only)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Sub-tropical hedges (podocarpus, viburnum), bushes, queen/sabal palms & low tree branches under 16 ft
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-500">+$</span>
                    <input
                      type="number"
                      value={draftConfig.addOns.palmBushTrimming}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          addOns: { ...prev.addOns, palmBushTrimming: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-20 px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono text-sm font-bold text-[#1a472a] outline-none"
                    />
                    <span className="text-[11px] text-slate-500">/visit</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900">
                      Landscape Bed Leaf & Weed Cleanup Detail
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Mulch/pine straw beds hand-weeding, debris cleanup & lanai blowing
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-500">+$</span>
                    <input
                      type="number"
                      value={draftConfig.addOns.weedMulchDetail}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          addOns: { ...prev.addOns, weedMulchDetail: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-20 px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono text-sm font-bold text-[#1a472a] outline-none"
                    />
                    <span className="text-[11px] text-slate-500">/visit</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#b91c1c]">
                      Yard Cleanups & Overgrown Turf Surge (1st-Cut Double Pass)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      High-lift deck double mow, thick wet-season Bahia surge or neglected lawn cleanup
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-500">+$</span>
                    <input
                      type="number"
                      value={draftConfig.addOns.overgrownSurge}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          addOns: { ...prev.addOns, overgrownSurge: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-20 px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono text-sm font-bold text-[#b91c1c] outline-none"
                    />
                    <span className="text-[11px] text-slate-500">1st visit</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#fafcf9] border border-[#c4d4c0] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#b91c1c]">
                      Green Waste & Heavy Frond Haul-Away
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Trailer load disposal at Orange County landfill facility
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-500">+$</span>
                    <input
                      type="number"
                      value={draftConfig.addOns.greenWasteHaul}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          addOns: { ...prev.addOns, greenWasteHaul: Number(e.target.value) || 0 },
                        }))
                      }
                      className="w-20 px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white font-mono text-sm font-bold text-[#b91c1c] outline-none"
                    />
                    <span className="text-[11px] text-slate-500">1st visit</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CUSTOMER DISCOUNTS */}
          {activeTab === 'discounts' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] flex items-center justify-between gap-3 text-xs text-slate-700">
                <div>
                  <p className="font-bold text-[#1a472a]">
                    Recurring & Route Promotional Discounts
                  </p>
                  <p className="text-slate-600">
                    Discounts can be toggled per quote or auto-suggested during voice onboarding.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddDiscount((v) => !v)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Discount</span>
                </button>
              </div>

              {showAddDiscount && (
                <div className="p-4 rounded-xl bg-[#ebf2e8] border-2 border-[#1a472a] space-y-3">
                  <div className="font-bold text-xs text-slate-900 font-brand-serif">
                    Create New Discount Rule
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-slate-700 font-semibold">Discount Name:</label>
                      <input
                        type="text"
                        value={newDiscountName}
                        onChange={(e) => setNewDiscountName(e.target.value)}
                        placeholder="e.g. HOA Group / Autumn Special"
                        className="w-full px-3 py-1.5 rounded-lg border border-[#c4d4c0] bg-white text-xs outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-700 font-semibold">Type & Value:</label>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={newDiscountType}
                          onChange={(e) => setNewDiscountType(e.target.value as 'percent' | 'flat')}
                          className="px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white text-xs outline-none"
                        >
                          <option value="percent">% Off</option>
                          <option value="flat">$ Flat</option>
                        </select>
                        <input
                          type="number"
                          value={newDiscountVal}
                          onChange={(e) => setNewDiscountVal(Number(e.target.value) || 0)}
                          className="w-16 px-2 py-1.5 rounded-lg border border-[#c4d4c0] bg-white text-xs font-bold font-mono outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1 text-xs">
                    <label className="text-slate-700 font-semibold">Description:</label>
                    <input
                      type="text"
                      value={newDiscountDesc}
                      onChange={(e) => setNewDiscountDesc(e.target.value)}
                      placeholder="Brief note shown on estimate door hanger..."
                      className="w-full px-3 py-1.5 rounded-lg border border-[#c4d4c0] bg-white text-xs outline-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddDiscount(false)}
                      className="px-3 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleAddDiscount}
                      className="px-4 py-1.5 rounded-lg bg-[#1a472a] text-white text-xs font-bold hover:bg-[#143921] cursor-pointer"
                    >
                      Save New Rule
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {draftConfig.discounts.map((disc) => (
                  <div
                    key={disc.id}
                    className={`p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      disc.active ? 'bg-[#fafcf9] border-[#c4d4c0]' : 'bg-[#e2ebe0]/50 border-dashed border-slate-300 opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleDiscount(disc.id)}
                        className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center border cursor-pointer ${
                          disc.active
                            ? 'bg-[#1a472a] border-[#1a472a] text-white'
                            : 'border-slate-400 bg-white'
                        }`}
                      >
                        {disc.active && <Check className="w-3.5 h-3.5 text-[#f87171]" />}
                      </button>
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                          <span>{disc.name}</span>
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#ebf2e8] text-[#1a472a] border border-[#c4d4c0]">
                            {disc.type === 'percent' ? `${disc.value}% OFF` : `-$${disc.value}/visit`}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">{disc.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDeleteDiscount(disc.id)}
                        className="min-h-[32px] min-w-[32px] rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-100/50 flex items-center justify-center cursor-pointer transition-colors"
                        title="Delete discount"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-[#ebf0e6] border-t border-[#c4d4c0] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#dce7da] text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
          >
            <Check className="w-4 h-4 text-[#f87171]" />
            <span>Save & Apply Pricing Config</span>
          </button>
        </div>
      </div>
    </div>
  );
};
