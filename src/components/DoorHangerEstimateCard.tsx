import React, { useState } from 'react';
import {
  Printer,
  Copy,
  Check,
  QrCode,
  FileText,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { QuoteItem, YardCapture } from '../types';
import {
  RedbudDoorHangerHeader,
  RedbudLeaf,
  RedbudLeafDivider,
  RedbudTreeVector,
} from './RedbudBrandLogo';

interface DoorHangerEstimateCardProps {
  quote?: QuoteItem | null;
  captures?: YardCapture[];
  defaultSide?: 'back' | 'front' | 'both';
  allowToggleSide?: boolean;
  onPrint?: () => void;
  className?: string;
}

export const DoorHangerEstimateCard: React.FC<DoorHangerEstimateCardProps> = ({
  quote,
  captures = [],
  defaultSide = 'back',
  allowToggleSide = true,
  onPrint,
  className = '',
}) => {
  const [activeSide, setActiveSide] = useState<'back' | 'front' | 'both'>(defaultSide);
  const [isBlankTemplate, setIsBlankTemplate] = useState<boolean>(!quote);
  const [customBackGate, setCustomBackGate] = useState<string>(
    quote ? `Gate: ${quote.gateCode} · ${quote.neighborhood}` : ''
  );
  const [customNotes, setCustomNotes] = useState<string>(
    quote ? quote.fieldNotes : ''
  );
  const [preparedBy, setPreparedBy] = useState<string>('Jesse Randolph (Owner/Operator)');
  const [copiedNotification, setCopiedNotification] = useState<boolean>(false);

  // Sync when quote prop changes
  React.useEffect(() => {
    if (quote) {
      setCustomBackGate(`Gate: ${quote.gateCode} · ${quote.neighborhood}`);
      setCustomNotes(quote.fieldNotes);
      setIsBlankTemplate(false);
    }
  }, [quote]);

  const handleCopyQuoteSummary = () => {
    if (!quote) return;
    const text = `RedBud Lawn Maintenance LLC — Estimate #${quote.id}
Customer: ${quote.customerName} (${quote.address})
Phone: 689-245-4248 | Redbudmaintenancellc@gmail.com
Recurring Rate: $${quote.recurringPerVisit} / visit (${quote.frequency})
First Visit Total: $${quote.firstVisitTotal}
Services: Mowing, Edging, Weedeating${quote.addOns.palmBushTrimming ? ', Palm Trimming' : ''}${quote.addOns.weedMulchDetail ? ', Bed Detailing' : ''}
"Show your lawn you care"`;
    navigator.clipboard.writeText(text);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2000);
  };

  // Reusable door hanger top cutout notch
  const DoorHangerCutout = () => (
    <div className="relative w-full flex items-center justify-center pt-2 pb-1 no-print">
      {/* Circle doorknob cutout */}
      <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-dashed border-[#1a472a]/30 bg-[#eaf0e7] flex items-center justify-center shadow-inner">
        <span className="text-[10px] font-mono text-[#1a472a]/60 uppercase tracking-wider">
          Door Knob
        </span>
      </div>
      {/* Cut Slit from right edge to center hole */}
      <div className="absolute right-3 top-10 sm:top-12 w-[calc(50%-2rem)] h-[2px] border-t-2 border-dashed border-[#1a472a]/30" />
    </div>
  );

  // Print-specific die-cut outline (pure black dashed lines when printing)
  const PrintDieCutGuideline = () => (
    <div className="hidden print:block relative w-full flex items-center justify-center pt-2 pb-2">
      <div className="w-20 h-20 rounded-full border-2 border-dashed border-slate-600 bg-[#eaf0e7]" />
      <div className="absolute right-0 top-12 w-[calc(50%-2.5rem)] h-[1px] border-t-2 border-dashed border-slate-600" />
    </div>
  );

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Interactive Controls Bar (Hidden during actual print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 p-3 bg-[#f4f8f2] rounded-xl border border-[#c4d4c0] text-xs shadow-2xs">
        <div className="flex items-center gap-2">
          {allowToggleSide && (
            <div className="flex items-center p-1 bg-[#ebf0e6] rounded-lg">
              <button
                type="button"
                onClick={() => setActiveSide('back')}
                className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                  activeSide === 'back'
                    ? 'bg-[#1a472a] text-white shadow-xs'
                    : 'text-[#1a472a] hover:bg-[#dce7da]'
                }`}
              >
                Estimate Side (Back)
              </button>
              <button
                type="button"
                onClick={() => setActiveSide('front')}
                className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                  activeSide === 'front'
                    ? 'bg-[#1a472a] text-white shadow-xs'
                    : 'text-[#1a472a] hover:bg-[#dce7da]'
                }`}
              >
                Branding Side (Front)
              </button>
              <button
                type="button"
                onClick={() => setActiveSide('both')}
                className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                  activeSide === 'both'
                    ? 'bg-[#1a472a] text-white shadow-xs'
                    : 'text-[#1a472a] hover:bg-[#dce7da]'
                }`}
              >
                2-Up Print Pair
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsBlankTemplate(!isBlankTemplate)}
            className={`min-h-[34px] px-3 py-1 rounded-lg border font-medium transition-colors cursor-pointer ${
              isBlankTemplate
                ? 'bg-amber-100 border-amber-300 text-amber-900 font-bold'
                : 'bg-[#fafcf9] border-[#c4d4c0] text-slate-700 hover:bg-[#ebf2e8]'
            }`}
          >
            {isBlankTemplate ? 'Blank Walk-Up Mode: ON' : 'Blank Walk-Up Mode'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {quote && (
            <button
              type="button"
              onClick={handleCopyQuoteSummary}
              className="min-h-[34px] px-3 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] text-slate-700 hover:bg-[#ebf2e8] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedNotification ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedNotification ? 'Copied!' : 'Copy Summary'}
            </button>
          )}

          <button
            type="button"
            onClick={onPrint ? onPrint : () => window.print()}
            className="min-h-[34px] px-4 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Door Hangers
          </button>
        </div>
      </div>

      {/* Main Container rendering single side or 2-Up side-by-side */}
      <div
        className={`door-hanger-print-container flex flex-wrap justify-center items-start gap-8 ${
          activeSide === 'both' ? 'flex-row' : 'flex-col sm:flex-row'
        }`}
      >
        {/* ========================================================
            SIDE 1: BACK (ESTIMATE OF SERVICES TEMPLATE)
            ======================================================== */}
        {(activeSide === 'back' || activeSide === 'both') && (
          <div
            className="w-full max-w-[340px] sm:max-w-[360px] bg-[#edf2ea] text-slate-900 border-2 border-[#1a472a] shadow-xl rounded-2xl p-4 sm:p-5 relative transition-all"
            style={{
              minHeight: '740px',
              backgroundColor: '#eef2ea',
            }}
          >
            {/* Double-Line Inset Border Motif (just like the door hanger) */}
            <div className="absolute inset-1.5 border border-[#1a472a]/40 rounded-xl pointer-events-none" />

            {/* Top Door Knob Cutout Hole & Slit */}
            <DoorHangerCutout />
            <PrintDieCutGuideline />

            {/* Tree Logo & Redbud Lawn Maintenance Header */}
            <div className="relative pt-1 pb-3 text-center">
              <RedbudDoorHangerHeader compact={true} />
            </div>

            {/* ESTIMATE OF SERVICES banner flanked by leaves */}
            <div className="mt-1 text-center border-t border-[#1a472a]/20 pt-2">
              <div className="flex items-center justify-center gap-2">
                <RedbudLeaf size={14} color="#b91c1c" />
                <h2 className="font-brand-serif font-bold text-base sm:text-lg tracking-wider text-[#1a472a] uppercase">
                  Estimate of Services
                </h2>
                <RedbudLeaf size={14} color="#b91c1c" />
              </div>

              <div className="font-brand-serif font-semibold text-xs sm:text-sm text-[#b91c1c] tracking-wide mt-0.5">
                NOTES FOR YOUR YARD
              </div>
              <div className="font-brand-serif text-[11px] text-[#1a472a]/90">
                Redbudmaintenancellc@gmail.com
              </div>
            </div>

            {/* BACK: Gate / Property Notes line */}
            <div className="mt-3 flex items-baseline gap-2 text-xs">
              <span className="font-brand-serif font-bold text-[#1a472a] text-sm tracking-wide">
                BACK:
              </span>
              <div className="flex-1 border-b border-[#b91c1c]/60 pb-0.5 font-medium text-slate-800 text-[11px] sm:text-xs min-h-[20px]">
                {isBlankTemplate ? '' : customBackGate || quote?.gateCode || 'Standard access'}
              </div>
            </div>

            {/* Itemized Service Checklist with Red Leaf Bullets */}
            <div className="mt-3 space-y-2 text-xs">
              {/* Item 1: Mowing, Edging, and Weedeating */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="font-medium text-slate-900">
                    Mowing, Edging, and Weedeating
                  </span>
                </div>
                <div className="font-mono tabular-nums font-bold text-xs text-[#1a472a]">
                  {isBlankTemplate
                    ? '____________'
                    : quote
                    ? `$${quote.basePrice + (quote.addOns.concreteEdging ? 15 : 0)} / visit`
                    : '$65 / visit'}
                </div>
              </div>

              {/* Item 2: Trimming */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="font-medium text-slate-900">Trimming</span>
                </div>
                <div className="font-mono tabular-nums font-semibold text-xs text-[#1a472a]">
                  {isBlankTemplate
                    ? '____________'
                    : quote?.addOns.palmBushTrimming
                    ? '+$45 (Palms/Shrubs)'
                    : 'Included / As Needed'}
                </div>
              </div>

              {/* Item 3: Maintenance Cleanup */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="font-medium text-slate-900">Maintenance Cleanup</span>
                </div>
                <div className="font-mono tabular-nums font-semibold text-xs text-[#1a472a]">
                  {isBlankTemplate
                    ? '____________'
                    : quote?.addOns.weedMulchDetail
                    ? '+$30 (Bed Weeds)'
                    : 'Blow Lanai & Walks'}
                </div>
              </div>

              {/* Item 4: Seasonal Cleanup */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="font-medium text-slate-900">Seasonal Cleanup</span>
                </div>
                <div className="font-mono tabular-nums font-semibold text-xs text-[#1a472a]">
                  {isBlankTemplate
                    ? '____________'
                    : quote?.addOns.overgrownSurge
                    ? '+$65 (1st-Cut Surge)'
                    : 'Available on Request'}
                </div>
              </div>

              {/* Item 5: Other Services */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="font-medium text-slate-900">Other Services</span>
                </div>
                <div className="font-mono tabular-nums font-semibold text-xs text-[#1a472a]">
                  {isBlankTemplate
                    ? '____________'
                    : quote?.addOns.greenWasteHaul
                    ? '+$40 (Haul-Away)'
                    : quote?.manualBump !== 0 && quote
                    ? `${quote.manualBump > 0 ? `+$${quote.manualBump}` : `-$${Math.abs(quote.manualBump)}`} Adjust`
                    : 'Custom Care'}
                </div>
              </div>

              {/* Blank lines matching the physical door hanger */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="text-[11px] text-slate-700 italic">
                    {isBlankTemplate
                      ? '________________________________________'
                      : quote
                      ? `Turf Type: ${quote.grassType} · ${quote.frequency}`
                      : 'Scheduled Care'}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-600">
                  {isBlankTemplate ? '' : quote ? `$${quote.recurringPerVisit}/ea` : ''}
                </span>
              </div>

              {/* Line 5: Turf Type & Frequency */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="text-[11px] text-slate-700 italic">
                    {isBlankTemplate
                      ? '________________________________________'
                      : quote
                      ? `Turf: ${quote.grassType} · ${quote.frequency}`
                      : 'Scheduled Turf Care'}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-600">
                  {isBlankTemplate ? '' : quote ? `$${quote.recurringPerVisit}/ea` : ''}
                </span>
              </div>

              {/* Line 6: 10% Military & Senior Discounts Callout */}
              <div className="flex items-baseline justify-between gap-1 border-b border-[#b91c1c]/50 pb-1">
                <div className="flex items-center gap-2">
                  <RedbudLeaf size={12} color="#b91c1c" />
                  <span className="text-[11px] font-semibold text-[#1a472a]">
                    {isBlankTemplate
                      ? '10% Military & Senior Discounts Available'
                      : quote?.discountTotal && quote.discountTotal > 0
                      ? quote.appliedDiscounts?.includes('disc-mil') && quote.appliedDiscounts?.includes('disc-senior')
                        ? '10% Military & 10% Senior Discounts'
                        : quote.appliedDiscounts?.includes('disc-mil')
                        ? '10% Military / Veteran Discount'
                        : quote.appliedDiscounts?.includes('disc-senior')
                        ? '10% Senior Citizen Discount'
                        : 'Community Discount'
                      : '10% Military & Senior Discounts Available'}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-xs font-bold text-[#b91c1c]">
                  {isBlankTemplate
                    ? '[  ] 10% Off'
                    : quote?.discountTotal && quote.discountTotal > 0
                    ? `-$${quote.discountTotal}/visit`
                    : '10% Off'}
                </span>
              </div>
            </div>

            {/* NOTES: Section */}
            <div className="mt-3 text-xs">
              <span className="font-brand-serif font-bold text-[#1a472a] tracking-wide">
                NOTES:
              </span>
              <div className="border-b border-[#b91c1c]/60 min-h-[36px] py-1 text-[11px] text-slate-800 leading-snug">
                {isBlankTemplate
                  ? '_____________________________________________________________________'
                  : customNotes ||
                    'Keep mower blades sharp; 90-degree steel curb edging along sidewalk & driveway. Lanai blown clean.'}
              </div>
            </div>

            {/* Prepared by & Direct phone line */}
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] sm:text-xs">
              <div className="flex items-baseline gap-1">
                <span className="font-brand-serif font-semibold text-[#1a472a]">
                  Prepared by:
                </span>
                <span className="border-b border-[#b91c1c]/50 flex-1 truncate font-medium text-slate-800">
                  {preparedBy}
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-brand-serif font-semibold text-[#1a472a]">
                  Direct phone:
                </span>
                <span className="border-b border-[#b91c1c]/50 flex-1 font-mono font-bold text-[#b91c1c] text-xs">
                  689-245-4248
                </span>
              </div>
            </div>

            {/* Customer Signature Sign-Off Display on Door Hanger */}
            {quote?.customerSignature ? (
              <div className="mt-2 p-1.5 rounded-lg bg-[#fafcf9] border border-[#c4d4c0] flex items-center justify-between gap-2 text-[10px]">
                <div className="flex items-center gap-1 text-[#1a472a] font-semibold">
                  <span className="text-[#f87171]">✓</span>
                  <span>Approved by: {quote.customerSignature.signerName}</span>
                </div>
                <img
                  src={quote.customerSignature.dataUrl}
                  alt="Customer Signature"
                  className="h-6 max-w-[100px] object-contain"
                />
              </div>
            ) : (
              <div className="mt-1 flex items-baseline gap-1 text-[10px] text-slate-500">
                <span className="font-brand-serif text-slate-600">Customer Sign-Off:</span>
                <span className="border-b border-[#b91c1c]/40 flex-1"></span>
              </div>
            )}

            {/* Tagline: "Show your lawn you care" */}
            <div className="mt-3 text-center">
              <p className="font-brand-serif italic font-semibold text-[#1a472a] text-sm sm:text-base">
                Show your lawn you care
              </p>
              <RedbudLeafDivider />
            </div>

            {/* Bottom Contact Bar */}
            <div className="mt-2 pt-2 border-t border-[#1a472a]/20 grid grid-cols-12 gap-2 text-left">
              <div className="col-span-7 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <div className="w-5 h-5 rounded-full bg-[#b91c1c] text-white flex items-center justify-center text-[10px] shrink-0">
                    📞
                  </div>
                  <span className="font-mono tabular-nums text-xs text-[#b91c1c] font-bold">
                    689-245-4248
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-700">
                  <div className="w-5 h-5 rounded-full bg-[#b91c1c] text-white flex items-center justify-center text-[10px] shrink-0">
                    ✉️
                  </div>
                  <span className="truncate">Redbudmaintenancellc@gmail.com</span>
                </div>
              </div>

              <div className="col-span-5 text-right border-l border-[#1a472a]/20 pl-2">
                <div className="font-brand-serif font-bold text-[#b91c1c] text-[11px] leading-tight">
                  Reliable. Professional.
                </div>
                <div className="font-brand-serif text-[#1a472a] text-[10px] leading-tight mt-0.5">
                  Your lawn, our priority.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            SIDE 2: FRONT (BRANDING & NEXTDOOR QR SHOWCASE)
            ======================================================== */}
        {(activeSide === 'front' || activeSide === 'both') && (
          <div
            className="w-full max-w-[340px] sm:max-w-[360px] bg-[#edf2ea] text-slate-900 border-2 border-[#1a472a] shadow-xl rounded-2xl p-4 sm:p-5 relative flex flex-col justify-between"
            style={{
              minHeight: '740px',
              backgroundColor: '#eef2ea',
            }}
          >
            {/* Double-Line Inset Border */}
            <div className="absolute inset-1.5 border border-[#1a472a]/40 rounded-xl pointer-events-none" />

            <div>
              {/* Door Knob Hole Cutout */}
              <DoorHangerCutout />
              <PrintDieCutGuideline />

              {/* Large Centered Tree Logo */}
              <div className="pt-2 pb-1 text-center flex flex-col items-center">
                <RedbudTreeVector size={92} />
                <h1 className="font-brand-serif font-bold text-3xl sm:text-4xl text-[#1a472a] mt-2 leading-none">
                  Redbud
                </h1>
                <p className="font-brand-serif font-semibold tracking-wider uppercase mt-1 text-xs sm:text-sm text-[#1a472a]">
                  Lawn Maintenance
                </p>
                <div className="flex items-center justify-center gap-2.5 mt-0.5">
                  <span className="h-[1px] w-8 bg-[#1a472a]/50" />
                  <span className="font-brand-serif text-xs font-semibold tracking-widest text-[#1a472a]">
                    LLC
                  </span>
                  <span className="h-[1px] w-8 bg-[#1a472a]/50" />
                </div>
              </div>

              {/* Contact Information & Big Crimson Phone */}
              <div className="mt-4 text-center space-y-1.5">
                <p className="font-brand-serif text-xs text-[#b91c1c] font-medium">
                  Redbudmaintenancellc@gmail.com
                </p>
                <a
                  href="tel:6892454248"
                  className="block font-brand-serif font-bold text-2xl sm:text-3xl text-[#b91c1c] tracking-wide hover:underline"
                >
                  689-245-4248
                </a>
              </div>

              {/* Tagline */}
              <div className="mt-3 text-center">
                <p className="font-brand-serif italic font-semibold text-[#1a472a] text-base sm:text-lg">
                  “Show your lawn you care”
                </p>
                <RedbudLeafDivider />
              </div>

              {/* RedBud Community Honors Banner */}
              <div className="mt-2.5 mx-auto max-w-[270px] py-1 px-3 rounded-full bg-[#1a472a]/10 border border-[#1a472a]/30 text-center shadow-2xs">
                <p className="font-brand-serif font-bold text-[11px] sm:text-xs text-[#1a472a] tracking-wider uppercase flex items-center justify-center gap-1.5">
                  <span className="text-[#b91c1c]">★</span>
                  <span>10% Military & Senior Discounts</span>
                  <span className="text-[#b91c1c]">★</span>
                </p>
              </div>
            </div>

            {/* NextDoor Community Callout & QR Codes */}
            <div className="mt-3 pb-2 text-center space-y-3">
              <div className="font-brand-serif font-semibold text-[#b91c1c] text-xs sm:text-sm">
                Check us out on NextDoor!
              </div>

              <div className="flex items-center justify-center gap-4">
                {/* QR Code 1: NextDoor Community Verification */}
                <div className="p-2 bg-white rounded-lg border border-[#1a472a]/60 shadow-xs flex flex-col items-center">
                  {/* Clean SVG QR Representation */}
                  <svg
                    width="78"
                    height="78"
                    viewBox="0 0 100 100"
                    fill="none"
                    className="text-[#1a472a]"
                  >
                    <rect width="100" height="100" fill="white" />
                    {/* Corners Position Detectors */}
                    <rect x="10" y="10" width="28" height="28" stroke="#1a472a" strokeWidth="6" fill="white" />
                    <rect x="18" y="18" width="12" height="12" fill="#1a472a" />

                    <rect x="62" y="10" width="28" height="28" stroke="#1a472a" strokeWidth="6" fill="white" />
                    <rect x="70" y="18" width="12" height="12" fill="#1a472a" />

                    <rect x="10" y="62" width="28" height="28" stroke="#1a472a" strokeWidth="6" fill="white" />
                    <rect x="18" y="70" width="12" height="12" fill="#1a472a" />

                    {/* QR Data Pattern */}
                    <rect x="44" y="12" width="10" height="6" fill="#1a472a" />
                    <rect x="46" y="24" width="8" height="8" fill="#1a472a" />
                    <rect x="42" y="40" width="16" height="16" fill="#1a472a" />
                    <rect x="14" y="44" width="8" height="8" fill="#1a472a" />
                    <rect x="28" y="44" width="6" height="12" fill="#1a472a" />
                    <rect x="64" y="44" width="12" height="8" fill="#1a472a" />
                    <rect x="80" y="44" width="8" height="16" fill="#1a472a" />
                    <rect x="46" y="64" width="12" height="8" fill="#1a472a" />
                    <rect x="64" y="64" width="8" height="8" fill="#1a472a" />
                    <rect x="78" y="72" width="12" height="16" fill="#1a472a" />
                    <rect x="64" y="80" width="8" height="8" fill="#1a472a" />
                  </svg>
                  <span className="text-[9px] font-mono font-semibold text-[#1a472a] mt-1">
                    NextDoor
                  </span>
                </div>

                {/* QR Code 2: Instant Quote / S26 Hub Link */}
                <div className="p-2 bg-white rounded-lg border border-[#1a472a]/60 shadow-xs flex flex-col items-center">
                  <svg
                    width="78"
                    height="78"
                    viewBox="0 0 100 100"
                    fill="none"
                    className="text-[#1a472a]"
                  >
                    <rect width="100" height="100" fill="white" />
                    {/* Corners Position Detectors */}
                    <rect x="10" y="10" width="28" height="28" stroke="#1a472a" strokeWidth="6" fill="white" />
                    <rect x="18" y="18" width="12" height="12" fill="#1a472a" />

                    <rect x="62" y="10" width="28" height="28" stroke="#1a472a" strokeWidth="6" fill="white" />
                    <rect x="70" y="18" width="12" height="12" fill="#1a472a" />

                    <rect x="10" y="62" width="28" height="28" stroke="#1a472a" strokeWidth="6" fill="white" />
                    <rect x="18" y="70" width="12" height="12" fill="#1a472a" />

                    {/* QR Data Pattern Variation */}
                    <rect x="44" y="16" width="12" height="8" fill="#1a472a" />
                    <rect x="42" y="32" width="8" height="8" fill="#1a472a" />
                    <rect x="56" y="32" width="8" height="8" fill="#1a472a" />
                    <rect x="42" y="46" width="18" height="8" fill="#1a472a" />
                    <rect x="14" y="46" width="12" height="8" fill="#1a472a" />
                    <rect x="70" y="46" width="8" height="14" fill="#1a472a" />
                    <rect x="84" y="46" width="6" height="8" fill="#1a472a" />
                    <rect x="44" y="66" width="10" height="10" fill="#1a472a" />
                    <rect x="60" y="66" width="14" height="6" fill="#1a472a" />
                    <rect x="60" y="78" width="14" height="10" fill="#1a472a" />
                    <rect x="80" y="78" width="10" height="10" fill="#1a472a" />
                  </svg>
                  <span className="text-[9px] font-mono font-semibold text-[#1a472a] mt-1">
                    RedBud Hub
                  </span>
                </div>
              </div>

              <div className="pt-2 text-[10px] text-slate-600 font-brand-serif">
                Apopka, Florida · Licensed & Insured
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
