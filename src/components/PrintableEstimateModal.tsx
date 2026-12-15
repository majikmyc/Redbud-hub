import React, { useState } from 'react';
import {
  Printer,
  X,
  CheckCircle2,
  FileText,
  Tag,
  Eye,
  Copy,
  Check,
  PenTool,
} from 'lucide-react';
import { CustomerSignature, QuoteItem, YardCapture } from '../types';
import { DoorHangerEstimateCard } from './DoorHangerEstimateCard';
import { SignatureCaptureModal } from './SignatureCaptureModal';
import {
  RedbudBrandLogo,
  RedbudDoorHangerHeader,
  RedbudLeaf,
  RedbudLeafDivider,
  RedbudTreeVector,
} from './RedbudBrandLogo';

interface PrintableEstimateModalProps {
  quote: QuoteItem | null;
  captures: YardCapture[];
  onClose: () => void;
  onSaveSignature?: (quoteId: string, signature: CustomerSignature) => void;
}

export const PrintableEstimateModal: React.FC<PrintableEstimateModalProps> = ({
  quote,
  captures,
  onClose,
  onSaveSignature,
}) => {
  const [printFormat, setPrintFormat] = useState<'doorHanger' | 'formalLetter' | 'serviceAgreement' | 'brandAssetScan'>('doorHanger');
  const [copiedNotification, setCopiedNotification] = useState<boolean>(false);
  const [showSignatureModal, setShowSignatureModal] = useState<boolean>(false);

  // Scope of Work customizable clauses
  const [agreementClauses, setAgreementClauses] = useState([
    {
      id: 'mowing',
      label: 'Lawn Mowing & Hard-Surface Lanai Blowing',
      included: true,
      detail: `Precision cut at 3.5"-4.0" deck height for ${quote?.grassType || 'St. Augustine'}, trimming obstacles, and blowing driveways, walkways & screened lanais.`,
    },
    {
      id: 'edging',
      label: '90° Steel Blade Concrete Edging',
      included: quote?.addOns.concreteEdging ?? true,
      detail: 'Vertical mechanical edger pass along driveway, city curbs, and sidewalks for crisp architectural edges.',
    },
    {
      id: 'roundup',
      label: 'Roundup Weed Killer Spray Treatment',
      included: quote?.addOns.roundupWeedSpray ?? false,
      detail: 'Spot herbicide treatment of pavers, driveway crack weeds, and bed perimeters on dry, wind-calm days.',
    },
    {
      id: 'trimming',
      label: 'Hedge, Bush & Minor Tree Trimming (Extension Ladder Only)',
      included: quote?.addOns.palmBushTrimming ?? false,
      detail: 'Pruning hedges, viburnum, and minor palm fronds under 16 ft using extension ladders only (no high-altitude bucket truck climbing).',
    },
    {
      id: 'weather',
      label: 'Florida Rain Delay & Storm Rescheduling Policy',
      included: true,
      detail: 'Service deferred during heavy Central Florida thunderstorm downpours or lightning to prevent lawn rutting; rescheduled next dry morning.',
    },
    {
      id: 'gate',
      label: 'Gate Latching & Pet Safety Agreement',
      included: true,
      detail: 'Homeowner agrees to keep dogs indoors during visit. Crew will verify and re-latch all property gates before departure.',
    },
    {
      id: 'payment',
      label: 'Agreed Price & Payment Terms',
      included: true,
      detail: `Agreed rate of $${quote?.recurringPerVisit || 0}/visit (${quote?.frequency || 'Weekly'}). Payable upon completion or monthly invoice via Zelle (redbudmaintenancellc@gmail.com), check, or cash.`,
    },
  ]);

  if (!quote) return null;

  const linkedCaptures = captures.filter((c) => quote.captureIds.includes(c.id));

  const handleCopySMS = () => {
    const text = `Hi ${quote.customerName.split(' ')[0]}! Jesse here from RedBud Lawn Maintenance. I walked your lawn in ${quote.neighborhood} and your estimate is $${quote.recurringPerVisit}/visit for mowing, 90° concrete blade edging & lanai cleanup. First visit total is $${quote.firstVisitTotal}. You can reach us at 689-245-4248 or reply to book!`;
    navigator.clipboard.writeText(text);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2000);
  };

  const toggleClause = (id: string) => {
    setAgreementClauses((prev) =>
      prev.map((c) => (c.id === id ? { ...c, included: !c.included } : c))
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl bg-[#edf2ea] border border-[#c4d4c0] shadow-2xl overflow-hidden my-4 sm:my-8 flex flex-col max-h-[92vh]">
        {/* Top Control & Action Bar (Hidden during printing) */}
        <div className="no-print px-4 sm:px-6 py-3.5 bg-[#1a472a] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <RedbudTreeVector size={32} inverted={true} />
            <div>
              <div className="font-brand-serif font-bold text-base sm:text-lg leading-tight">
                RedBud Estimate Studio
              </div>
              <div className="text-[11px] text-emerald-200 font-mono">
                Quote #{quote.id} · {quote.customerName}
              </div>
            </div>
          </div>

          {/* Format Selector: Door Hanger vs Full Page Letter vs Scope Agreement vs Brand Scan */}
          <div className="flex items-center p-1 bg-black/25 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setPrintFormat('doorHanger')}
              className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                printFormat === 'doorHanger'
                  ? 'bg-[#edf2ea] text-[#1a472a] shadow-xs font-bold'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              Door Hanger
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat('formalLetter')}
              className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                printFormat === 'formalLetter'
                  ? 'bg-[#edf2ea] text-[#1a472a] shadow-xs font-bold'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              Formal Letter
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat('serviceAgreement')}
              className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                printFormat === 'serviceAgreement'
                  ? 'bg-[#edf2ea] text-[#1a472a] shadow-xs font-bold'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              Scope Agreement
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat('brandAssetScan')}
              className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                printFormat === 'brandAssetScan'
                  ? 'bg-[#edf2ea] text-[#1a472a] shadow-xs font-bold'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              Scan Asset
            </button>
          </div>

          <div className="flex items-center gap-2">
            {quote.customerSignature ? (
              <button
                type="button"
                onClick={() => setShowSignatureModal(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-700/90 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs border border-emerald-500/50"
                title="View or update customer signature"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                <span>Signed: {quote.customerSignature.signerName.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSignatureModal(true)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#a11818] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Sign on Screen</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopySMS}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedNotification ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedNotification ? 'Copied SMS!' : 'Copy SMS Text'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] border border-emerald-500/40 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] rounded-lg text-emerald-200 hover:bg-white/10 flex items-center justify-center cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {/* FORMAT 1: Authentic Door Hanger Template */}
          {printFormat === 'doorHanger' && (
            <div className="space-y-4">
              <div className="no-print p-3 bg-[#e4ede1] border border-[#c4d4c0] rounded-xl text-xs text-[#1a472a] flex items-center justify-between">
                <div>
                  <strong>Official RedBud Door Hanger Template</strong>: Matched to the Vistaprint 3.75" × 8.75" small door hanger cards with doorknob cutout hole and slit.
                </div>
                <span className="font-mono text-[11px] text-[#1a472a] font-bold shrink-0">
                  Phone: 689-245-4248
                </span>
              </div>

              <DoorHangerEstimateCard
                quote={quote}
                captures={linkedCaptures}
                defaultSide="both"
                allowToggleSide={true}
                onPrint={() => window.print()}
              />
            </div>
          )}

          {/* FORMAT 2: Full-Page Formal Letter Estimate (8.5" × 11") */}
          {printFormat === 'formalLetter' && (
            <div className="max-w-3xl mx-auto bg-[#f4f8f2] rounded-2xl border border-[#c4d4c0] shadow-md p-6 sm:p-8 space-y-6 text-slate-900">
              {/* Header Lockup */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#1a472a]/20 pb-6">
                <div className="flex items-start gap-4">
                  <RedbudTreeVector size={64} />
                  <div>
                    <h2 className="font-brand-serif font-bold text-2xl text-[#1a472a] leading-none">
                      Redbud Lawn Maintenance LLC
                    </h2>
                    <p className="font-brand-serif text-xs text-[#b91c1c] font-semibold tracking-wide mt-1">
                      NOTES FOR YOUR YARD · ESTIMATE OF SERVICES
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      Apopka, FL 32703 / 32712 · Residential & Commercial Turf Care
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-600">
                      Phone: <strong className="text-[#b91c1c]">689-245-4248</strong> · Email: Redbudmaintenancellc@gmail.com
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right font-mono tabular-nums">
                  <div className="text-xs font-bold text-[#1a472a]">ESTIMATE #{quote.id}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Route: {quote.preferredDay} ({quote.scheduledDate})
                  </div>
                  <div className="text-xs font-bold text-[#b91c1c] mt-1">
                    Status: {quote.status}
                  </div>
                </div>
              </div>

              {/* Customer & Property Profile Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#f4f7f2] p-4 rounded-xl border border-[#c9d7c6]">
                <div>
                  <div className="font-brand-serif font-bold text-sm text-[#1a472a]">Prepared For:</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {quote.customerName}
                  </div>
                  <div className="text-slate-700 mt-0.5">{quote.address}</div>
                  <div className="font-mono tabular-nums text-slate-600 mt-0.5">
                    {quote.phone} · Gate Code: <strong>{quote.gateCode}</strong>
                  </div>
                </div>

                <div>
                  <div className="font-brand-serif font-bold text-sm text-[#1a472a]">Property Turf Profile:</div>
                  <div className="text-slate-800 mt-0.5">
                    Turf Type: <strong>{quote.grassType}</strong>
                  </div>
                  <div className="font-mono tabular-nums text-slate-700 mt-0.5">
                    Est. Lawn Area: {quote.lotSqFt.toLocaleString()} sq ft ({quote.neighborhood})
                  </div>
                  <div className="text-slate-800 mt-0.5">
                    Schedule: <strong>{quote.frequency}</strong>
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border border-[#c9d7c6] rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#ebf0e6] border-b border-[#c9d7c6] text-[#1a472a] font-bold">
                      <th className="py-3 px-4">Service Description</th>
                      <th className="py-3 px-4 text-right font-mono">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          <RedbudLeaf size={12} color="#b91c1c" />
                          <span>Precision Lawn Mowing, String Trimming & Hard-Surface Blowing</span>
                        </div>
                        <div className="text-slate-500 pl-5">
                          {quote.grassType} · {quote.lotSqFt.toLocaleString()} sq ft ({quote.frequency})
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        ${quote.basePrice}
                      </td>
                    </tr>

                    {quote.addOns.concreteEdging && (
                      <tr>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <RedbudLeaf size={12} color="#b91c1c" />
                            <span>90° Steel-Blade Concrete Curb, Driveway & Sidewalk Edging</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          +$15
                        </td>
                      </tr>
                    )}

                    {quote.addOns.roundupWeedSpray && (
                      <tr>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <RedbudLeaf size={12} color="#b91c1c" />
                            <span>Roundup Weed Killer Spraying & Herbicide Treatment</span>
                          </div>
                          <div className="text-slate-500 pl-5 text-[11px]">
                            Spot spraying driveways, paver joints, fence lines & landscape bed perimeters
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          +$25
                        </td>
                      </tr>
                    )}

                    {quote.addOns.palmBushTrimming && (
                      <tr>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <RedbudLeaf size={12} color="#b91c1c" />
                            <span>Trimming Hedges, Bushes & Minor Trees (Extension Ladder Only)</span>
                          </div>
                          <div className="text-slate-500 pl-5 text-[11px]">
                            Podocarpus, viburnum, palms & low branches under 16 ft (no climbing/bucket truck)
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          +$45
                        </td>
                      </tr>
                    )}

                    {quote.addOns.weedMulchDetail && (
                      <tr>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <RedbudLeaf size={12} color="#b91c1c" />
                            <span>Landscape Bed Leaf & Weed Cleanup Detail</span>
                          </div>
                          <div className="text-slate-500 pl-5 text-[11px]">
                            Hand weeding, leaf raking & debris clearing from planting beds
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          +$30
                        </td>
                      </tr>
                    )}

                    {quote.manualBump !== 0 && (
                      <tr>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <RedbudLeaf size={12} color="#b91c1c" />
                            <span>On-Site Field Property Adjustment</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          {quote.manualBump > 0 ? `+$${quote.manualBump}` : `-$${Math.abs(quote.manualBump)}`}
                        </td>
                      </tr>
                    )}

                    {Boolean(quote.discountTotal && quote.discountTotal > 0) && (
                      <tr className="bg-emerald-50/80 text-emerald-950">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 font-bold text-emerald-800">
                            <Tag className="w-3.5 h-3.5 text-emerald-700" />
                            <span>
                              {(quote.appliedDiscounts || quote.appliedDiscountIds)?.includes('disc-mil') &&
                              (quote.appliedDiscounts || quote.appliedDiscountIds)?.includes('disc-senior')
                                ? '★ 10% Military / Veteran & 10% Senior Citizen Appreciation Discounts'
                                : (quote.appliedDiscounts || quote.appliedDiscountIds)?.includes('disc-mil')
                                ? '★ 10% Military & Veteran Appreciation Discount'
                                : (quote.appliedDiscounts || quote.appliedDiscountIds)?.includes('disc-senior')
                                ? '★ 10% Senior Citizen (65+) Appreciation Discount'
                                : '★ Customer Appreciation Honor Discount'}
                            </span>
                          </div>
                          <div className="text-emerald-700/90 pl-5 text-[11px]">
                            Deducted per recurring lawn maintenance visit
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-800">
                          -${(quote.discountTotal || 0).toFixed(2)}
                        </td>
                      </tr>
                    )}

                    <tr className="bg-[#ebf0e6]/70 font-bold text-slate-900">
                      <td className="py-3.5 px-4 font-brand-serif text-sm text-[#1a472a]">
                        Recurring Rate Per Visit
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-base text-[#1a472a]">
                        ${quote.recurringPerVisit} / visit
                      </td>
                    </tr>

                    {quote.addOns.overgrownSurge && (
                      <tr>
                        <td className="py-3 px-4 text-[#b91c1c]">
                          <div className="flex items-center gap-2">
                            <RedbudLeaf size={12} color="#b91c1c" />
                            <span>Yard & Property Cleanup / Overgrown Turf Surge</span>
                          </div>
                          <div className="text-slate-500 pl-5 text-[11px]">
                            First-visit heavy property cleanup & overgrown grass double-cut pass
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#b91c1c]">
                          +$65
                        </td>
                      </tr>
                    )}

                    {quote.addOns.greenWasteHaul && (
                      <tr>
                        <td className="py-3 px-4 text-[#b91c1c]">
                          <div className="flex items-center gap-2">
                            <RedbudLeaf size={12} color="#b91c1c" />
                            <span>First-Visit Green Waste, Palm Frond & Branch Haul-Away</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#b91c1c]">
                          +$40
                        </td>
                      </tr>
                    )}

                    <tr className="bg-[#1a472a] text-white font-bold">
                      <td className="py-3.5 px-4 font-brand-serif text-sm">
                        First Scheduled Visit Total
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-base">
                        ${quote.firstVisitTotal}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Field Notes */}
              <div className="p-4 rounded-xl bg-[#f4f7f2] border border-[#c9d7c6] text-xs space-y-1">
                <div className="font-brand-serif font-bold text-sm text-[#1a472a]">
                  Jesse’s Field Inspection Notes:
                </div>
                <p className="text-slate-800 leading-relaxed">{quote.fieldNotes}</p>
              </div>

              {/* Attached Inspection Photos */}
              {linkedCaptures.length > 0 && (
                <div className="space-y-2">
                  <div className="font-brand-serif font-bold text-xs text-[#1a472a]">
                    Attached Smart Glasses / Field Captures:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {linkedCaptures.map((cap) => (
                      <div key={cap.id} className="rounded-xl overflow-hidden border border-[#c9d7c6]">
                        <img
                          src={cap.url}
                          alt={cap.tag}
                          referrerPolicy="no-referrer"
                          className="w-full h-24 object-cover"
                        />
                        <div className="p-2 text-[11px] text-slate-700 font-medium bg-[#f8faf7]">
                          <strong>{cap.tag}</strong> · {cap.timestamp}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Customer Authorization & Digital Sign-Off Section */}
              <div className="p-4 rounded-xl bg-[#ebf2e8] border border-[#c9d7c6] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#c9d7c6]/70 pb-2">
                  <div>
                    <div className="font-brand-serif font-bold text-sm text-[#1a472a]">
                      Customer Service Authorization & Sign-Off
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Work authorization for recurring lawn maintenance at {quote.address}
                    </p>
                  </div>
                  {quote.customerSignature ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Verified Customer Field Sign-Off</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowSignatureModal(true)}
                      className="no-print min-h-[32px] px-3 py-1 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <PenTool className="w-3.5 h-3.5 text-[#f87171]" />
                      <span>Sign on Mobile Screen</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  {/* Left: Prepared By Provider */}
                  <div className="space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-700">Service Provider:</span>
                    <div className="p-2.5 rounded-lg bg-[#fafcf9] border border-[#c9d7c6] text-[11px] space-y-1">
                      <div className="font-bold text-[#1a472a]">RedBud Lawn Maintenance LLC</div>
                      <div className="text-slate-600">Operator: Jesse Randolph (Owner)</div>
                      <div className="font-mono text-slate-500">Phone: 689-245-4248 · Apopka, FL</div>
                    </div>
                  </div>

                  {/* Right: Customer Signature Display */}
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">Customer Authorization:</span>
                      {quote.customerSignature && (
                        <button
                          type="button"
                          onClick={() => setShowSignatureModal(true)}
                          className="no-print text-[11px] text-[#1a472a] hover:underline font-semibold cursor-pointer"
                        >
                          Re-sign
                        </button>
                      )}
                    </div>

                    {quote.customerSignature ? (
                      <div className="p-2.5 rounded-lg bg-[#fafcf9] border border-[#c9d7c6] space-y-1">
                        <div className="h-14 flex items-center justify-center bg-white/70 rounded border border-slate-200/60 p-1">
                          <img
                            src={quote.customerSignature.dataUrl}
                            alt="Customer Signature"
                            className="max-h-full object-contain"
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-700 pt-0.5">
                          <span>
                            Signed by: <strong>{quote.customerSignature.signerName}</strong>
                          </span>
                          <span className="font-mono text-slate-500">
                            {new Date(quote.customerSignature.signedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => setShowSignatureModal(true)}
                        className="h-22 rounded-lg border-2 border-dashed border-[#c4d4c0] bg-[#fafcf9] flex flex-col items-center justify-center text-slate-500 p-2 cursor-pointer hover:bg-[#ebf2e8] transition-colors"
                      >
                        <PenTool className="w-4 h-4 text-[#1a472a] mb-1" />
                        <span className="text-[11px] font-semibold text-slate-700">
                          Tap to Sign Estimate on Mobile Screen
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Homeowner or authorized representative signature
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Service Scope, Safety & Discount Policy Notes */}
              <div className="p-3.5 bg-[#e8efe5] border border-[#c9d7c6] rounded-xl text-xs text-slate-700 space-y-1.5">
                <div className="font-brand-serif font-bold text-xs text-[#1a472a] flex items-center gap-1.5">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span>RedBud Service Scope, Safety & Honor Policies</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-600 leading-relaxed pt-0.5">
                  <div>
                    <strong className="text-slate-800">Trimming Scope:</strong> Hedges, bushes & minor tree trimming are handled via extension ladders only (under 16 ft; no bucket trucks or rope climbing).
                  </div>
                  <div>
                    <strong className="text-slate-800">Roundup & Weed Spray:</strong> Targeted herbicide spot treatment for driveway cracks, pavers, fence lines & landscape beds on dry, calm days.
                  </div>
                  <div>
                    <strong className="text-slate-800">Honor Discounts:</strong> Proudly offering 10% Military / Veteran and 10% Senior Citizen (65+) discounts on recurring maintenance.
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-[#1a472a]/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                <div className="font-brand-serif italic font-semibold text-[#1a472a] text-sm">
                  “Show your lawn you care”
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-brand-serif font-bold text-[#b91c1c]">Reliable. Professional.</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-brand-serif text-[#1a472a]">Your lawn, our priority.</span>
                </div>
              </div>
            </div>
          )}

          {/* FORMAT 3: Formal Scope of Work & Agreed Price Agreement (Digital & Paper) */}
          {printFormat === 'serviceAgreement' && (
            <div className="max-w-3xl mx-auto bg-[#f4f8f2] rounded-2xl border border-[#c4d4c0] shadow-md p-6 sm:p-8 space-y-6 text-slate-900">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#1a472a] pb-5">
                <div className="flex items-start gap-3.5">
                  <RedbudTreeVector size={56} />
                  <div>
                    <h2 className="font-brand-serif font-bold text-2xl text-[#1a472a] leading-none">
                      Redbud Lawn Maintenance LLC
                    </h2>
                    <p className="font-brand-serif text-xs text-[#b91c1c] font-bold tracking-wider mt-1 uppercase">
                      Scope of Work & Agreed Price Agreement
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Service Agreement #{quote.id}-AGR · Apopka, FL 32703 / 32712
                    </p>
                    <p className="text-xs font-mono text-slate-600">
                      Phone: 689-245-4248 · Email: redbudmaintenancellc@gmail.com
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right font-mono tabular-nums text-xs">
                  <div className="font-bold text-[#1a472a]">CONTRACT DATE: {new Date().toLocaleDateString()}</div>
                  <div className="text-slate-600 mt-0.5">Scheduled Day: <strong>{quote.preferredDay}</strong></div>
                  <div className="font-bold text-[#b91c1c] mt-1">Status: {quote.status}</div>
                </div>
              </div>

              {/* Scope Customization Controls (No-Print Notice for Jesse & Jen) */}
              <div className="no-print p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0] text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1a472a]">Jesse & Jen Scope Customizer:</span>
                  <span className="text-[11px] text-slate-500">Toggle clauses to customize this agreement</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {agreementClauses.map((c) => (
                    <label key={c.id} className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={c.included}
                        onChange={() => toggleClause(c.id)}
                        className="rounded accent-[#1a472a]"
                      />
                      <span className="truncate">{c.label.split(' ')[0]} {c.label.split(' ')[1] || ''}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Property & Customer Particulars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-white p-4 rounded-xl border border-[#c4d4c0]">
                <div>
                  <span className="text-slate-500 font-semibold block text-[11px]">CLIENT / HOMEOWNER</span>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">{quote.customerName}</div>
                  <div className="text-slate-700 mt-0.5">{quote.address}</div>
                  <div className="font-mono text-slate-600 mt-0.5">
                    Phone: {quote.phone} · Gate Code: <strong>{quote.gateCode}</strong>
                  </div>
                </div>

                <div>
                  <span className="text-slate-500 font-semibold block text-[11px]">PROPERTY TURF SPECS</span>
                  <div className="text-slate-800 mt-0.5">
                    Turf Species: <strong>{quote.grassType}</strong>
                  </div>
                  <div className="font-mono text-slate-700 mt-0.5">
                    Lawn Area: {quote.lotSqFt.toLocaleString()} sq ft ({quote.neighborhood})
                  </div>
                  <div className="text-slate-800 mt-0.5">
                    Frequency: <strong>{quote.frequency}</strong>
                  </div>
                </div>
              </div>

              {/* Itemized Scope of Work Items */}
              <div className="space-y-3">
                <h4 className="font-brand-serif font-bold text-sm text-[#1a472a] uppercase tracking-wider">
                  Itemized Scope of Services & Safety Policies
                </h4>
                <div className="border border-[#c4d4c0] rounded-xl overflow-hidden bg-white text-xs divide-y divide-slate-100">
                  {agreementClauses
                    .filter((c) => c.included)
                    .map((clause, idx) => (
                      <div key={clause.id} className="p-3.5 flex items-start gap-3">
                        <span className="w-5 h-5 rounded-full bg-[#ebf2e8] text-[#1a472a] font-bold text-[11px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">{clause.label}</div>
                          <div className="text-slate-600 leading-relaxed">{clause.detail}</div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Agreed Price Schedule Box */}
              <div className="p-4 rounded-xl bg-[#ebf2e8] border-2 border-[#1a472a] space-y-2">
                <h4 className="font-brand-serif font-bold text-sm text-[#1a472a] uppercase tracking-wider">
                  Agreed Compensation & Rate Schedule
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1 font-mono">
                  <div className="p-3 bg-white rounded-lg border border-[#c4d4c0]">
                    <span className="text-slate-500 text-[11px] block font-sans">Recurring Per Visit Rate</span>
                    <span className="text-2xl font-bold text-[#1a472a]">${quote.recurringPerVisit}</span>
                    <span className="text-slate-500 text-[10px] block font-sans mt-0.5">{quote.frequency}</span>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-[#c4d4c0]">
                    <span className="text-slate-500 text-[11px] block font-sans">First Visit Total</span>
                    <span className="text-2xl font-bold text-[#b91c1c]">${quote.firstVisitTotal}</span>
                    <span className="text-slate-500 text-[10px] block font-sans mt-0.5">Includes setup / surge</span>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-[#c4d4c0]">
                    <span className="text-slate-500 text-[11px] block font-sans">Discounts Deducted</span>
                    <span className="text-2xl font-bold text-emerald-800">-${quote.discountTotal || 0}</span>
                    <span className="text-slate-500 text-[10px] block font-sans mt-0.5">Appreciation discount</span>
                  </div>
                </div>
              </div>

              {/* Dual Digital & Paper Signature Block */}
              <div className="pt-2 border-t border-[#c4d4c0] space-y-3">
                <div className="font-brand-serif font-bold text-xs text-[#1a472a] uppercase tracking-wider">
                  Dual Sign-Off & Execution (Paper or Digital)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {/* Left: Contractor Execution */}
                  <div className="p-3.5 rounded-xl bg-white border border-[#c4d4c0] space-y-2">
                    <span className="text-slate-500 text-[11px] font-semibold block">CONTRACTOR EXECUTION</span>
                    <div className="h-14 border-b border-slate-300 flex items-end pb-1 font-brand-serif italic text-base text-[#1a472a] font-bold">
                      Jesse Randolph
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>Jesse Randolph, Owner — RedBud LLC</span>
                      <span className="font-mono">{new Date().toLocaleDateString()}</span>
                    </div>
                  </div>

                  {/* Right: Client / Homeowner Signature */}
                  <div className="p-3.5 rounded-xl bg-white border border-[#c4d4c0] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 text-[11px] font-semibold block">CLIENT ACCEPTANCE</span>
                      {quote.customerSignature ? (
                        <button
                          type="button"
                          onClick={() => setShowSignatureModal(true)}
                          className="no-print text-[11px] text-[#1a472a] hover:underline font-semibold cursor-pointer"
                        >
                          Re-sign
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowSignatureModal(true)}
                          className="no-print text-[11px] font-bold text-[#b91c1c] hover:underline cursor-pointer"
                        >
                          Sign on Screen
                        </button>
                      )}
                    </div>

                    {quote.customerSignature ? (
                      <div className="h-14 border-b border-slate-300 flex items-center justify-center p-1">
                        <img
                          src={quote.customerSignature.dataUrl}
                          alt="Customer Signature"
                          className="max-h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div
                        onClick={() => setShowSignatureModal(true)}
                        className="h-14 border-b border-dashed border-slate-400 flex items-center justify-center text-slate-400 text-[11px] cursor-pointer hover:bg-slate-50"
                      >
                        [ Sign digitally or print on paper to sign ]
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>{quote.customerSignature ? `Signed by: ${quote.customerSignature.signerName}` : quote.customerName}</span>
                      <span className="font-mono">
                        {quote.customerSignature
                          ? new Date(quote.customerSignature.signedAt).toLocaleDateString()
                          : 'Date: _________________'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* FORMAT 4: Original Door Hanger Reference Assets */}
          {printFormat === 'brandAssetScan' && (
            <div className="space-y-6">
              <div className="no-print p-4 bg-[#f4f8f2] rounded-xl border border-[#c4d4c0] text-xs text-slate-700 shadow-2xs">
                <p className="font-semibold text-slate-900 font-brand-serif">
                  Original Vistaprint Small Door Hanger Reference Cards (Front & Back Scans):
                </p>
                <p className="mt-1 text-slate-600">
                  Used as the authentic visual design specification for logo geometry, ruby leaf accents, typography, and layout.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start justify-items-center">
                <div className="space-y-2 text-center">
                  <span className="text-xs font-bold text-[#1a472a]">
                    Back Side: Estimate of Services (with Cutout Hole & Slit)
                  </span>
                  <div className="rounded-2xl overflow-hidden border-2 border-[#1a472a] shadow-lg max-w-[340px] bg-[#eaf0e7]">
                    <img
                      src="/assets/aistudio/aa09f4564df72ff7b945e8269f32ad34a7f002a2311cc89f6f40a05d834a9897__1__40ed8a57.png"
                      alt="RedBud Small Door Hanger Back - Estimate of Services"
                      className="w-full h-auto object-contain"
                    />
                  </div>
                </div>

                <div className="space-y-2 text-center">
                  <span className="text-xs font-bold text-[#1a472a]">
                    Front Side: Tree Logo, 689-245-4248 & NextDoor QR Codes
                  </span>
                  <div className="rounded-2xl overflow-hidden border-2 border-[#1a472a] shadow-lg max-w-[340px] bg-[#eaf0e7]">
                    <img
                      src="/assets/aistudio/Redbud_Vistaprint_Small_Door_Hanger_FRONT_3.75x8.75_bleed_300dpi-1_ce345bf8.png"
                      alt="RedBud Small Door Hanger Front - Branding & QR"
                      className="w-full h-auto object-contain"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Signature Capture Modal */}
      {showSignatureModal && (
        <SignatureCaptureModal
          quote={quote}
          isOpen={showSignatureModal}
          onClose={() => setShowSignatureModal(false)}
          onSaveSignature={(signature) => {
            onSaveSignature?.(quote.id, signature);
          }}
        />
      )}
    </div>
  );
};
