import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  Printer,
  Save,
  RotateCcw,
  Plus,
  Minus,
  Sliders,
  Mic,
  Tag,
  Sparkles,
  Headphones,
  DollarSign,
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Ruler,
  Trash2,
  Compass,
  ExternalLink,
} from 'lucide-react';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { offlineQueue } from '../services/offlineQueueService';
import { mapSqFtToLotTier, sqFtToAcres } from '../utils/acreageMath';
import {
  ALL_FREQUENCIES,
  ALL_ROUTE_DAYS,
  FrequencyType,
  GrassType,
  LotTier,
  PricingConfig,
  PropertyParcelLookupResult,
  QuoteAddOns,
  QuoteItem,
  YardCapture,
} from '../types';
import {
  RedbudBrandLogo,
  RedbudDoorHangerHeader,
  RedbudLeaf,
  RedbudLeafDivider,
  RedbudTreeVector,
} from './RedbudBrandLogo';
import { DoorHangerEstimateCard } from './DoorHangerEstimateCard';
import { JobCostingModal } from './JobCostingModal';

interface QuoteBuilderTabProps {
  captures: YardCapture[];
  selectedCaptureIds: string[];
  draftNotes: string;
  editingQuote: QuoteItem | null;
  pricingConfig: PricingConfig;
  onOpenPricingModal: () => void;
  onOpenVoiceAssistant: () => void;
  onToggleCaptureSelection: (id: string) => void;
  onSaveQuote: (quote: QuoteItem) => void;
  onOpenPrintEstimate: (quote: QuoteItem) => void;
  onClearEditingQuote: () => void;
}

const GRASS_TYPES: Array<{
  type: GrassType;
  deckHeight: string;
  multiplier: number;
  note: string;
}> = [
  {
    type: 'St. Augustine (Floratam)',
    deckHeight: '3.5" – 4.0" Deck',
    multiplier: 1.0,
    note: 'Standard Central FL residential turf; requires sharp blades & 90° curb edging.',
  },
  {
    type: 'Bahia Turf',
    deckHeight: '3.0" – 3.5" Deck',
    multiplier: 1.05,
    note: 'Fast-growing tough seed stalks in summer rain; higher blade wear.',
  },
  {
    type: 'Zoysia',
    deckHeight: '2.0" – 2.5" Deck',
    multiplier: 1.15,
    note: 'Dense carpet turf; requires slow pass speed & fine mulching deck.',
  },
  {
    type: 'Bermuda',
    deckHeight: '1.5" – 2.5" Deck',
    multiplier: 1.1,
    note: 'High sun turf; frequent edging along flowerbeds and pavers.',
  },
  {
    type: 'Mixed Florida Turf',
    deckHeight: '3.5" Standard Deck',
    multiplier: 1.0,
    note: 'Blended residential lawn; watch sandy spots in dry season.',
  },
];

const FREQUENCIES: FrequencyType[] = ALL_FREQUENCIES;

interface YardDimensionSection {
  id: string;
  label: string;
  lengthFt: string;
  widthFt: string;
}

const DEFAULT_YARD_SECTIONS: YardDimensionSection[] = [
  { id: 'yard-main', label: 'Main Yard', lengthFt: '', widthFt: '' },
];

export const QuoteBuilderTab: React.FC<QuoteBuilderTabProps> = ({
  captures,
  selectedCaptureIds,
  draftNotes,
  editingQuote,
  pricingConfig,
  onOpenPricingModal,
  onOpenVoiceAssistant,
  onToggleCaptureSelection,
  onSaveQuote,
  onOpenPrintEstimate,
  onClearEditingQuote,
}) => {
  const { walkthroughScreen, isWalkthroughVisible } = useVoiceGuidance();
  const [customerName, setCustomerName] = useState(editingQuote?.customerName || '');
  const [phone, setPhone] = useState(editingQuote?.phone || '');
  const [address, setAddress] = useState(editingQuote?.address || '');
  const [neighborhood, setNeighborhood] = useState(editingQuote?.neighborhood || 'Rock Springs Ridge');
  const [gateCode, setGateCode] = useState(editingQuote?.gateCode || '');
  const [grassType, setGrassType] = useState<GrassType>(
    editingQuote?.grassType || 'St. Augustine (Floratam)'
  );
  const [lotTier, setLotTier] = useState<LotTier>(editingQuote?.lotTier || 'standard');
  const [lotSqFt, setLotSqFt] = useState<number>(editingQuote?.lotSqFt || 7800);
  const [frequency, setFrequency] = useState<FrequencyType>(
    editingQuote?.frequency || 'Weekly (Wet Season)'
  );
  const [addOns, setAddOns] = useState<QuoteAddOns>(
    editingQuote?.addOns || {
      concreteEdging: true,
      roundupWeedSpray: false,
      palmBushTrimming: false,
      overgrownSurge: false,
      weedMulchDetail: false,
      greenWasteHaul: false,
    }
  );
  const [selectedDiscountIds, setSelectedDiscountIds] = useState<string[]>(
    editingQuote?.appliedDiscounts || []
  );
  const [manualBump, setManualBump] = useState<number>(editingQuote?.manualBump || 0);
  const [assignedCrew, setAssignedCrew] = useState(
    editingQuote?.assignedCrew || 'Crew A — Jesse (Owner)'
  );
  const [preferredDay, setPreferredDay] = useState(editingQuote?.preferredDay || 'Thursday');
  const [scheduledDate, setScheduledDate] = useState(
    editingQuote?.scheduledDate || '2026-11-12'
  );
  const [fieldNotes, setFieldNotes] = useState(
    editingQuote?.fieldNotes || draftNotes || ''
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [savedBannerMode, setSavedBannerMode] = useState<'online' | 'offline'>('online');
  const [rightPanelView, setRightPanelView] = useState<'doorHanger' | 'calculator'>('doorHanger');
  const [showJobCostingModal, setShowJobCostingModal] = useState<boolean>(false);
  const [yardSections, setYardSections] = useState<YardDimensionSection[]>(DEFAULT_YARD_SECTIONS);
  const [dimensionsAppliedNote, setDimensionsAppliedNote] = useState<boolean>(false);
  const [isEffectivelyOnline, setIsEffectivelyOnline] = useState<boolean>(() =>
    offlineQueue.isEffectivelyOnline()
  );
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(() =>
    offlineQueue.isSimulatedOffline()
  );
  const [pendingOfflineCount, setPendingOfflineCount] = useState<number>(() =>
    offlineQueue.getPendingCount()
  );
  const [isSyncingQueue, setIsSyncingQueue] = useState<boolean>(false);

  // Subscribe to offline queue and connectivity changes + auto-sync completion event
  React.useEffect(() => {
    const unsub = offlineQueue.subscribe(() => {
      setPendingOfflineCount(offlineQueue.getPendingCount());
      setIsEffectivelyOnline(offlineQueue.isEffectivelyOnline());
      setIsSimulatedOffline(offlineQueue.isSimulatedOffline());
    });

    const handleConnectivity = () => {
      setIsEffectivelyOnline(offlineQueue.isEffectivelyOnline());
      setIsSimulatedOffline(offlineQueue.isSimulatedOffline());
    };

    const handleAutoSyncCompleted = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      const count = detail?.succeeded || 1;
      setSavedBannerMode('online');
      setSavedBanner(
        `Stable Internet Connection Available — Automatically synced ${count} offline ${
          count === 1 ? 'quote' : 'quotes'
        } to RedBud Cloud Hub & Firestore!`
      );
      window.setTimeout(() => setSavedBanner(null), 5500);
    };

    window.addEventListener('online', handleConnectivity);
    window.addEventListener('offline', handleConnectivity);
    window.addEventListener('redbud-connectivity-changed', handleConnectivity);
    window.addEventListener('redbud-offline-sync-completed', handleAutoSyncCompleted);

    return () => {
      unsub();
      window.removeEventListener('online', handleConnectivity);
      window.removeEventListener('offline', handleConnectivity);
      window.removeEventListener('redbud-connectivity-changed', handleConnectivity);
      window.removeEventListener('redbud-offline-sync-completed', handleAutoSyncCompleted);
    };
  }, []);

  // Hydrate unsaved offline quote draft on initial mount if not editing an existing quote
  React.useEffect(() => {
    if (editingQuote) return;
    const savedDraft = offlineQueue.getOfflineQuoteDraft();
    if (savedDraft) {
      if (savedDraft.customerName) setCustomerName(savedDraft.customerName);
      if (savedDraft.phone) setPhone(savedDraft.phone);
      if (savedDraft.address) setAddress(savedDraft.address);
      if (savedDraft.neighborhood) setNeighborhood(savedDraft.neighborhood);
      if (savedDraft.gateCode) setGateCode(savedDraft.gateCode);
      if (savedDraft.grassType) setGrassType(savedDraft.grassType);
      if (savedDraft.lotTier) setLotTier(savedDraft.lotTier);
      if (typeof savedDraft.lotSqFt === 'number') setLotSqFt(savedDraft.lotSqFt);
      if (savedDraft.frequency) setFrequency(savedDraft.frequency);
      if (savedDraft.addOns) setAddOns(savedDraft.addOns);
      if (Array.isArray(savedDraft.selectedDiscountIds)) {
        setSelectedDiscountIds(savedDraft.selectedDiscountIds);
      }
      if (typeof savedDraft.manualBump === 'number') setManualBump(savedDraft.manualBump);
      if (savedDraft.preferredDay) setPreferredDay(savedDraft.preferredDay);
      if (savedDraft.scheduledDate) setScheduledDate(savedDraft.scheduledDate);
      if (savedDraft.fieldNotes) setFieldNotes(savedDraft.fieldNotes);
      if (Array.isArray(savedDraft.yardSections) && savedDraft.yardSections.length > 0) {
        setYardSections(savedDraft.yardSections);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save form draft to local device storage so offline field work is never lost
  React.useEffect(() => {
    if (editingQuote) return;
    offlineQueue.saveOfflineQuoteDraft({
      customerName,
      phone,
      address,
      neighborhood,
      gateCode,
      grassType,
      lotTier,
      lotSqFt,
      frequency,
      addOns,
      selectedDiscountIds,
      manualBump,
      preferredDay,
      scheduledDate,
      fieldNotes,
      yardSections,
    });
  }, [
    editingQuote,
    customerName,
    phone,
    address,
    neighborhood,
    gateCode,
    grassType,
    lotTier,
    lotSqFt,
    frequency,
    addOns,
    selectedDiscountIds,
    manualBump,
    preferredDay,
    scheduledDate,
    fieldNotes,
    yardSections,
  ]);

  const lotTiersList = useMemo(() => [
    {
      id: 'small' as LotTier,
      label: 'Small Patio / Townhome',
      sqFtRange: 'Under 5,000 sq ft',
      defaultSqFt: 4200,
      baseRate: pricingConfig.lotTiers.small,
    },
    {
      id: 'standard' as LotTier,
      label: 'Standard Apopka Lot',
      sqFtRange: '5,000 – 10,000 sq ft',
      defaultSqFt: 7800,
      baseRate: pricingConfig.lotTiers.standard,
    },
    {
      id: 'large' as LotTier,
      label: 'Large / Corner Lot',
      sqFtRange: '10,000 – 18,000 sq ft',
      defaultSqFt: 13500,
      baseRate: pricingConfig.lotTiers.large,
    },
    {
      id: 'estate' as LotTier,
      label: 'Estate / Half-Acre+',
      sqFtRange: '18,000+ sq ft',
      defaultSqFt: 22000,
      baseRate: pricingConfig.lotTiers.estate,
    },
  ], [pricingConfig.lotTiers]);

  React.useEffect(() => {
    if (draftNotes && !fieldNotes.includes(draftNotes)) {
      setFieldNotes((prev) => (prev ? `${prev}\n${draftNotes}` : draftNotes));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftNotes]);

  React.useEffect(() => {
    if (editingQuote) {
      setCustomerName(editingQuote.customerName);
      setPhone(editingQuote.phone);
      setAddress(editingQuote.address);
      setNeighborhood(editingQuote.neighborhood);
      setGateCode(editingQuote.gateCode);
      setGrassType(editingQuote.grassType);
      setLotTier(editingQuote.lotTier);
      setLotSqFt(editingQuote.lotSqFt);
      setFrequency(editingQuote.frequency);
      setAddOns(editingQuote.addOns);
      setSelectedDiscountIds(editingQuote.appliedDiscounts || []);
      setManualBump(editingQuote.manualBump);
      setAssignedCrew(editingQuote.assignedCrew);
      setPreferredDay(editingQuote.preferredDay);
      setScheduledDate(editingQuote.scheduledDate);
      setFieldNotes(editingQuote.fieldNotes);
    }
  }, [editingQuote]);

  const pricing = useMemo(() => {
    const tierObj = lotTiersList.find((t) => t.id === lotTier) || lotTiersList[1];
    const grassObj = GRASS_TYPES.find((g) => g.type === grassType) || GRASS_TYPES[0];

    const extraSqFtAdjustment = Math.max(0, Math.round((lotSqFt - tierObj.defaultSqFt) / 1500) * 5);
    const basePrice = Math.round((tierObj.baseRate + extraSqFtAdjustment) * grassObj.multiplier);

    const isBiWeeklySchedule =
      frequency === 'Bi-Weekly (Dry Season)' ||
      frequency === 'Every Other Weekend' ||
      frequency === 'Every Other Week (Bi-Weekly)';
    const biWeeklySurcharge = isBiWeeklySchedule ? 15 : 0;
    const oneTimeBaseSurcharge =
      frequency === 'One-Time Cleanup' ? 35 : frequency === 'Monthly Maintenance' ? 25 : 0;

    const edgingCost = addOns.concreteEdging ? pricingConfig.addOns.concreteEdging : 0;
    const roundupCost = addOns.roundupWeedSpray ? (pricingConfig.addOns.roundupWeedSpray || 25) : 0;
    const palmBushCost = addOns.palmBushTrimming ? pricingConfig.addOns.palmBushTrimming : 0;
    const weedMulchCost = addOns.weedMulchDetail ? pricingConfig.addOns.weedMulchDetail : 0;

    // One-time / First-cut surge charges
    const overgrownCost = addOns.overgrownSurge ? pricingConfig.addOns.overgrownSurge : 0;
    const haulAwayCost = addOns.greenWasteHaul ? pricingConfig.addOns.greenWasteHaul : 0;

    const subtotalBeforeDiscounts =
      basePrice +
      biWeeklySurcharge +
      oneTimeBaseSurcharge +
      edgingCost +
      roundupCost +
      palmBushCost +
      weedMulchCost +
      manualBump;

    // Calculate applied discounts
    let discountTotal = 0;
    const appliedDiscountsList = pricingConfig.discounts.filter(
      (d) => d.active && selectedDiscountIds.includes(d.id)
    );
    for (const d of appliedDiscountsList) {
      if (d.type === 'percent') {
        discountTotal += Math.round((subtotalBeforeDiscounts * d.value) / 100);
      } else {
        discountTotal += d.value;
      }
    }

    const recurringPerVisit = Math.max(
      25,
      subtotalBeforeDiscounts - discountTotal
    );

    const firstVisitTotal = recurringPerVisit + overgrownCost + haulAwayCost;

    const visitsPerMonth =
      frequency === 'Weekly (Wet Season)'
        ? 4
        : isBiWeeklySchedule
        ? 2
        : 1;

    const estimatedMonthlyRevenue =
      frequency === 'One-Time Cleanup' ? firstVisitTotal : recurringPerVisit * visitsPerMonth;

    return {
      basePrice,
      biWeeklySurcharge,
      edgingCost,
      roundupCost,
      palmBushCost,
      weedMulchCost,
      overgrownCost,
      haulAwayCost,
      subtotalBeforeDiscounts,
      discountTotal,
      appliedDiscountsList,
      recurringPerVisit,
      firstVisitTotal,
      estimatedMonthlyRevenue,
      deckHeight: grassObj.deckHeight,
      grassNote: grassObj.note,
    };
  }, [lotTiersList, lotTier, lotSqFt, grassType, frequency, addOns, manualBump, pricingConfig.addOns, pricingConfig.discounts, selectedDiscountIds]);

  const dimensionCalc = useMemo(() => {
    const parsedSections = yardSections.map((sec) => {
      const length = Math.max(0, Number.parseFloat(sec.lengthFt) || 0);
      const width = Math.max(0, Number.parseFloat(sec.widthFt) || 0);
      const sqFt = Math.round(length * width);
      const perimeterFt = length > 0 && width > 0 ? Math.round(2 * (length + width)) : 0;
      return {
        ...sec,
        length,
        width,
        sqFt,
        acres: sqFtToAcres(sqFt),
        perimeterFt,
      };
    });

    const totalSqFt = parsedSections.reduce((sum, s) => sum + s.sqFt, 0);
    const totalPerimeterFt = parsedSections.reduce((sum, s) => sum + s.perimeterFt, 0);
    const totalAcres = sqFtToAcres(totalSqFt);
    const hasValidMeasurement = totalSqFt > 0;

    const matchedTierId = mapSqFtToLotTier(totalSqFt);
    const matchedTier =
      lotTiersList.find((t) => t.id === matchedTierId) || lotTiersList[0];
    const grassObj = GRASS_TYPES.find((g) => g.type === grassType) || GRASS_TYPES[0];

    const extraSqFtAdjustment = hasValidMeasurement
      ? Math.max(0, Math.round((totalSqFt - matchedTier.defaultSqFt) / 1500) * 5)
      : 0;
    const suggestedTierBasePrice = hasValidMeasurement
      ? matchedTier.baseRate + extraSqFtAdjustment
      : 0;
    const suggestedGrassAdjustedBase = hasValidMeasurement
      ? Math.round(suggestedTierBasePrice * grassObj.multiplier)
      : 0;

    const isBiWeeklySchedule =
      frequency === 'Bi-Weekly (Dry Season)' ||
      frequency === 'Every Other Weekend' ||
      frequency === 'Every Other Week (Bi-Weekly)';
    const biWeeklySurcharge = isBiWeeklySchedule ? 15 : 0;
    const oneTimeBaseSurcharge =
      frequency === 'One-Time Cleanup' ? 35 : frequency === 'Monthly Maintenance' ? 25 : 0;
    const edgingCost = addOns.concreteEdging ? pricingConfig.addOns.concreteEdging : 0;
    const roundupCost = addOns.roundupWeedSpray ? (pricingConfig.addOns.roundupWeedSpray || 25) : 0;
    const palmBushCost = addOns.palmBushTrimming ? pricingConfig.addOns.palmBushTrimming : 0;
    const weedMulchCost = addOns.weedMulchDetail ? pricingConfig.addOns.weedMulchDetail : 0;

    const subtotalWithOptions =
      suggestedGrassAdjustedBase +
      biWeeklySurcharge +
      oneTimeBaseSurcharge +
      edgingCost +
      roundupCost +
      palmBushCost +
      weedMulchCost;

    let discountTotal = 0;
    const appliedDiscountsList = pricingConfig.discounts.filter(
      (d) => d.active && selectedDiscountIds.includes(d.id)
    );
    for (const d of appliedDiscountsList) {
      if (d.type === 'percent') {
        discountTotal += Math.round((subtotalWithOptions * d.value) / 100);
      } else {
        discountTotal += d.value;
      }
    }

    const suggestedRecurringPrice = hasValidMeasurement
      ? Math.max(25, subtotalWithOptions - discountTotal)
      : 0;

    return {
      parsedSections,
      totalSqFt,
      totalPerimeterFt,
      totalAcres,
      hasValidMeasurement,
      matchedTier,
      extraSqFtAdjustment,
      suggestedTierBasePrice,
      suggestedGrassAdjustedBase,
      suggestedRecurringPrice,
    };
  }, [
    yardSections,
    lotTiersList,
    grassType,
    frequency,
    addOns,
    pricingConfig.addOns,
    pricingConfig.discounts,
    selectedDiscountIds,
  ]);

  const handleUpdateYardSection = (
    id: string,
    field: 'label' | 'lengthFt' | 'widthFt',
    value: string
  ) => {
    setDimensionsAppliedNote(false);
    setYardSections((prev) =>
      prev.map((sec) => (sec.id === id ? { ...sec, [field]: value } : sec))
    );
  };

  const handleAddYardSection = () => {
    const defaultLabels = ['Front Yard', 'Back Yard', 'Side Yard', 'Extra Zone'];
    const nextLabel =
      defaultLabels[yardSections.length] || `Zone ${yardSections.length + 1}`;
    setDimensionsAppliedNote(false);
    setYardSections((prev) => [
      ...prev,
      { id: `yard-${Date.now()}`, label: nextLabel, lengthFt: '', widthFt: '' },
    ]);
  };

  const handleRemoveYardSection = (id: string) => {
    setDimensionsAppliedNote(false);
    setYardSections((prev) =>
      prev.length > 1 ? prev.filter((sec) => sec.id !== id) : DEFAULT_YARD_SECTIONS
    );
  };

  const [isLookingUpQuoteAddress, setIsLookingUpQuoteAddress] = useState<boolean>(false);
  const [quoteAddressBanner, setQuoteAddressBanner] = useState<string | null>(null);
  const [quoteLookupResult, setQuoteLookupResult] = useState<PropertyParcelLookupResult | null>(null);

  const handleLookupQuoteAddressSpecs = async () => {
    const targetAddr = address.trim();
    if (!targetAddr) {
      setQuoteAddressBanner('Please enter a street address first to auto-lookup parcel acreage and satellite mowable sq ft.');
      return;
    }
    setIsLookingUpQuoteAddress(true);
    setQuoteAddressBanner(null);
    try {
      const res = await fetch('/api/property/lookup-address', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: targetAddr,
          currentPricing: pricingConfig,
        }),
      });
      const data = await res.json();
      if (res.ok && data.property) {
        const p: PropertyParcelLookupResult = data.property;
        setQuoteLookupResult(p);
        if (p.formattedAddress) setAddress(p.formattedAddress);
        if (p.neighborhood) setNeighborhood(p.neighborhood);
        if (!customerName.trim() && p.recordedOwnerName) {
          setCustomerName(p.recordedOwnerName);
        }
        setLotSqFt(p.mowableTurfSqFt);
        setLotTier(p.lotTier as LotTier);
        if (p.grassType) setGrassType(p.grassType as GrassType);
        if (p.recommendedDay && !preferredDay.toLowerCase().includes('weekend')) {
          setPreferredDay(p.recommendedDay);
        }
        const lookupSummary = `[Parcel Auto-Lookup]: ${p.lotTierExplanation}. ${p.propertyNotes}`;
        setFieldNotes((prev) => {
          const cleaned = prev.replace(/\n?\[Parcel Auto-Lookup\]:[^\n]*/g, '').trim();
          return cleaned ? `${cleaned}\n${lookupSummary}` : lookupSummary;
        });
        setQuoteAddressBanner(
          `✓ Found Parcel${p.parcelId ? ` #${p.parcelId}` : ''}: ${p.totalLotAcres} Acres (${p.totalLotSqFt.toLocaleString()} total sq ft) → ~${p.mowableTurfSqFt.toLocaleString()} sq ft mowable ${p.grassType} (${p.lotTier.toUpperCase()} Tier)`
        );
      } else {
        setQuoteAddressBanner(data.error || 'Could not resolve parcel specs for that address.');
      }
    } catch {
      setQuoteAddressBanner('Could not reach property lookup service. Please try again.');
    } finally {
      setIsLookingUpQuoteAddress(false);
    }
  };

  const handleApplyDimensionsToQuote = () => {
    if (!dimensionCalc.hasValidMeasurement) return;
    setLotTier(dimensionCalc.matchedTier.id);
    setLotSqFt(dimensionCalc.totalSqFt);
    setDimensionsAppliedNote(true);
  };

  const toggleDiscount = (id: string) => {
    setSelectedDiscountIds((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]
    );
  };

  const buildQuoteObject = (): QuoteItem => {
    return {
      id: editingQuote?.id || `RB-${Math.floor(2042 + Math.random() * 800)}`,
      customerName: customerName.trim() || 'Apopka Walk-Up Homeowner',
      phone: phone.trim() || '(407) 555-0199',
      address: address.trim() || '1204 Park Ave, Apopka, FL 32712',
      neighborhood: neighborhood.trim() || 'Apopka Central',
      gateCode: gateCode.trim() || 'None',
      grassType,
      lotTier,
      lotSqFt,
      frequency,
      addOns,
      appliedDiscounts: selectedDiscountIds,
      discountTotal: pricing.discountTotal,
      manualBump,
      basePrice: pricing.basePrice,
      recurringPerVisit: pricing.recurringPerVisit,
      firstVisitTotal: pricing.firstVisitTotal,
      estimatedMonthlyRevenue: pricing.estimatedMonthlyRevenue,
      assignedCrew,
      preferredDay,
      scheduledDate,
      status: editingQuote?.status || 'Pending',
      customerSignature: editingQuote?.customerSignature,
      fieldNotes:
        fieldNotes.trim() ||
        `${grassType} (${pricing.deckHeight}). Lot approx ${lotSqFt.toLocaleString()} sq ft (${sqFtToAcres(lotSqFt).toFixed(3)} ac).`,
      captureIds: selectedCaptureIds,
      createdAt: editingQuote?.createdAt || new Date().toISOString(),
    };
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const quoteObj = buildQuoteObject();
    const currentlyOffline = offlineQueue.isEffectivelyOffline();
    onSaveQuote(quoteObj);
    offlineQueue.clearOfflineQuoteDraft();

    if (currentlyOffline) {
      setSavedBannerMode('offline');
      setSavedBanner(
        `Saved Quote ${quoteObj.id} for ${quoteObj.customerName} ($${quoteObj.recurringPerVisit}/visit) Offline to Device Storage — Will automatically sync to Cloud & Firestore once a stable connection is available.`
      );
    } else {
      setSavedBannerMode('online');
      setSavedBanner(
        `Saved & Synced Quote ${quoteObj.id} for ${quoteObj.customerName} ($${quoteObj.recurringPerVisit}/visit) to RedBud Cloud Hub`
      );
    }
    window.setTimeout(() => setSavedBanner(null), 5500);
  };

  const handleResetForm = () => {
    onClearEditingQuote();
    offlineQueue.clearOfflineQuoteDraft();
    setCustomerName('');
    setPhone('');
    setAddress('');
    setGateCode('');
    setLotTier('standard');
    setLotSqFt(7800);
    setGrassType('St. Augustine (Floratam)');
    setFrequency('Weekly (Wet Season)');
    setAddOns({
      concreteEdging: true,
      roundupWeedSpray: false,
      palmBushTrimming: false,
      overgrownSurge: false,
      weedMulchDetail: false,
      greenWasteHaul: false,
    });
    setManualBump(0);
    setFieldNotes('');
    setYardSections(DEFAULT_YARD_SECTIONS);
    setDimensionsAppliedNote(false);
  };

  const handleToggleSimulatedOffline = () => {
    const nextState = !isSimulatedOffline;
    offlineQueue.setSimulatedOffline(nextState);
    setIsSimulatedOffline(nextState);
    setIsEffectivelyOnline(offlineQueue.isEffectivelyOnline());
  };

  const handleManualFlush = async () => {
    if (isSimulatedOffline) {
      offlineQueue.setSimulatedOffline(false);
    }
    setIsSyncingQueue(true);
    try {
      await offlineQueue.flush();
    } finally {
      setIsSyncingQueue(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#c9d7c6]">
        <div className="flex items-center gap-3">
          <RedbudTreeVector size={42} />
          <div>
            <p className="text-xs font-semibold text-[#b91c1c] uppercase tracking-wider">
              Field Quoting & Door Hanger Studio
            </p>
            <h2 className="font-brand-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#1a472a] mt-0.5">
              {editingQuote ? `Editing Quote ${editingQuote.id}` : 'Lawn Quote & Door Hanger Builder'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Switcher for Right Panel */}
          <div className="flex items-center p-1 bg-[#ebf0e6] rounded-xl border border-[#c9d7c6] text-xs">
            <button
              type="button"
              onClick={() => setRightPanelView('doorHanger')}
              className={`px-3 py-1.5 font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                rightPanelView === 'doorHanger'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'text-[#1a472a] hover:bg-[#dce7da]'
              }`}
            >
              <RedbudLeaf size={12} color={rightPanelView === 'doorHanger' ? '#ffffff' : '#b91c1c'} />
              <span>Door Hanger Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setRightPanelView('calculator')}
              className={`px-3 py-1.5 font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                rightPanelView === 'calculator'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'text-[#1a472a] hover:bg-[#dce7da]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Pricer Breakdown</span>
            </button>
          </div>

          {isWalkthroughVisible('quote') && (
            <button
              type="button"
              onClick={() => walkthroughScreen('quote')}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer"
              title="One-time spoken audio guide walking you through this quote builder (auto-hides after use)"
            >
              <Headphones className="w-3.5 h-3.5 text-[#1a472a]" />
              <span className="hidden sm:inline">Spoken Walkthrough</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPricingModal}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-slate-800 hover:bg-[#ebf2e8] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Configure base rates per lot size and add-on surcharges"
          >
            <Sliders className="w-3.5 h-3.5 text-[#1a472a]" />
            <span className="hidden sm:inline">Pricing & Rates</span>
          </button>

          <button
            type="button"
            onClick={() => setShowJobCostingModal(true)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-emerald-700/60 bg-emerald-800 text-white hover:bg-emerald-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            title="Calculate exact labor minutes, materials, crew split and target profit margin"
          >
            <DollarSign className="w-3.5 h-3.5 text-amber-300" />
            <span>Job Costing & Crew Pay</span>
          </button>

          <button
            type="button"
            onClick={handleResetForm}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-slate-700 hover:bg-[#ebf2e8] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => onOpenPrintEstimate(buildQuoteObject())}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#b91c1c] hover:bg-[#a11818] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Door Hanger
          </button>
        </div>
      </div>

      {/* Offline Capabilities & Auto-Sync Control Bar for Quote Builder */}
      <div
        className={`p-3.5 sm:px-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors ${
          isEffectivelyOnline
            ? 'bg-[#eef2e8] border-[#c5d3c0] text-[#1c4c2b]'
            : 'bg-amber-50 border-amber-400 text-amber-950'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white ${
              isEffectivelyOnline ? 'bg-[#1c4c2b]' : 'bg-amber-600'
            }`}
          >
            {isEffectivelyOnline ? (
              <Wifi className="w-4 h-4" />
            ) : (
              <WifiOff className="w-4 h-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 font-bold">
              <span>
                {isEffectivelyOnline
                  ? 'Online Mode — Service Worker & Cloud Auto-Sync Active'
                  : 'Offline Field Mode — Quotes Save to IndexedDB & Sync Automatically on Reconnect'}
              </span>
              {pendingOfflineCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white font-mono text-[10px]">
                  {pendingOfflineCount} Queued for Cloud Sync
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Form inputs auto-save locally as you type. Create and save quotes even with zero cellular signal; they sync automatically once a stable connection returns.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {pendingOfflineCount > 0 && (
            <button
              type="button"
              onClick={handleManualFlush}
              disabled={isSyncingQueue}
              className="h-[34px] px-3 rounded-lg bg-[#1c4c2b] hover:bg-[#14381f] text-white font-sans font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingQueue ? 'animate-spin' : ''}`} />
              <span>{isSyncingQueue ? 'Syncing...' : `Sync Now (${pendingOfflineCount})`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSimulatedOffline}
            className={`h-[34px] px-3 rounded-lg font-sans font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-colors ${
              isSimulatedOffline
                ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700'
                : 'bg-white hover:bg-[#f8f8f3] text-[#1c4c2b] border-[#c5d3c0]'
            }`}
            title="Toggle simulated offline field mode to test creating quotes offline and automatic cloud sync on reconnect"
          >
            {isSimulatedOffline ? (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span>Reconnect &amp; Auto-Sync</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                <span>Test Offline Quote Mode</span>
              </>
            )}
          </button>
        </div>
      </div>

      {savedBanner && (
        <div
          className={`p-4 rounded-xl text-white text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shadow-xs ${
            savedBannerMode === 'offline' ? 'bg-amber-700' : 'bg-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {savedBannerMode === 'offline' ? (
              <WifiOff className="w-4 h-4 text-amber-200 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            )}
            <span>{savedBanner}</span>
          </div>
          <span className="font-mono tabular-nums px-2 py-0.5 rounded bg-black/20">
            {savedBannerMode === 'offline' ? 'Queued in Device Outbox' : 'Cloud & Firestore Synced'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: Turf, Lot, Add-ons, Customer Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Lot Size Tier & Turf Area */}
          <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-5 shadow-2xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                01. Lot Size Tier & Turf Area
              </h3>
              <div className="flex items-center gap-2 font-mono tabular-nums text-xs font-semibold text-emerald-900">
                <span>{lotSqFt.toLocaleString()} sq ft</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span>{sqFtToAcres(lotSqFt).toFixed(3)} ac</span>
              </div>
            </div>

            {/* Yard Dimensions & Acreage Calculator */}
            <div className="pt-3 border-t border-[#d6e2d2] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#1a472a] shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Yard Dimensions & Acreage Price Suggester
                    </h4>
                    <p className="text-xs text-slate-500">
                      Enter length and width in feet to compute total acreage and match your configured lot tiers.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddYardSection}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-[#1a472a] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Section</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {yardSections.map((sec, idx) => {
                  const parsed = dimensionCalc.parsedSections[idx];
                  return (
                    <div
                      key={sec.id}
                      className="grid grid-cols-12 gap-2 items-end"
                    >
                      <div className="col-span-12 sm:col-span-4">
                        <label
                          htmlFor={`yard-label-${sec.id}`}
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Yard Section
                        </label>
                        <input
                          id={`yard-label-${sec.id}`}
                          type="text"
                          value={sec.label}
                          onChange={(e) =>
                            handleUpdateYardSection(sec.id, 'label', e.target.value)
                          }
                          placeholder="e.g. Front Yard"
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                        />
                      </div>

                      <div
                        className={
                          yardSections.length > 1
                            ? 'col-span-5 sm:col-span-3'
                            : 'col-span-6 sm:col-span-3'
                        }
                      >
                        <label
                          htmlFor={`yard-length-${sec.id}`}
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Length (ft)
                        </label>
                        <input
                          id={`yard-length-${sec.id}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          value={sec.lengthFt}
                          onChange={(e) =>
                            handleUpdateYardSection(sec.id, 'lengthFt', e.target.value)
                          }
                          placeholder="100"
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                        />
                      </div>

                      <div
                        className={
                          yardSections.length > 1
                            ? 'col-span-5 sm:col-span-3'
                            : 'col-span-6 sm:col-span-3'
                        }
                      >
                        <label
                          htmlFor={`yard-width-${sec.id}`}
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Width (ft)
                        </label>
                        <input
                          id={`yard-width-${sec.id}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          value={sec.widthFt}
                          onChange={(e) =>
                            handleUpdateYardSection(sec.id, 'widthFt', e.target.value)
                          }
                          placeholder="78"
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                        />
                      </div>

                      <div
                        className={
                          yardSections.length > 1
                            ? 'col-span-2 sm:col-span-2 flex items-center justify-end gap-1.5 min-h-[44px]'
                            : 'hidden sm:flex sm:col-span-2 items-center justify-end gap-1.5 min-h-[44px]'
                        }
                      >
                        <div className="text-right font-mono tabular-nums leading-tight hidden sm:block">
                          <div className="text-xs font-bold text-slate-900">
                            {parsed && parsed.sqFt > 0
                              ? `${parsed.acres.toFixed(3)} ac`
                              : '—'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {parsed && parsed.sqFt > 0
                              ? `${parsed.sqFt.toLocaleString()} ft²`
                              : '0 ft²'}
                          </div>
                        </div>
                        {yardSections.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveYardSection(sec.id)}
                            aria-label={`Remove ${sec.label || 'yard section'}`}
                            className="min-w-[36px] min-h-[36px] rounded-lg border border-transparent hover:border-red-200 hover:bg-red-50 text-slate-400 hover:text-[#b91c1c] inline-flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {dimensionCalc.hasValidMeasurement ? (
                <div className="pt-3 border-t border-[#d6e2d2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="font-mono tabular-nums text-base font-bold text-[#1a472a]">
                        {dimensionCalc.totalAcres.toFixed(3)} acres
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-600">
                        {dimensionCalc.totalSqFt.toLocaleString()} sq ft
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums text-xs text-slate-500">
                        ~{dimensionCalc.totalPerimeterFt.toLocaleString()} ft perimeter
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">
                        Suggested Tier: {dimensionCalc.matchedTier.label}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-mono tabular-nums font-bold text-[#1a472a]">
                        ${dimensionCalc.suggestedTierBasePrice} base
                      </span>
                      {dimensionCalc.extraSqFtAdjustment > 0 && (
                        <span className="font-mono tabular-nums text-[11px] text-slate-500">
                          (${dimensionCalc.matchedTier.baseRate} tier + ${dimensionCalc.extraSqFtAdjustment} size adj.)
                        </span>
                      )}
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-800">
                        Est. ${dimensionCalc.suggestedRecurringPrice}/visit w/ options
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={onOpenPricingModal}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Edit Tiers
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyDimensionsToQuote}
                      className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        dimensionsAppliedNote &&
                        lotSqFt === dimensionCalc.totalSqFt &&
                        lotTier === dimensionCalc.matchedTier.id
                          ? 'bg-emerald-800 text-white'
                          : 'bg-[#1a472a] hover:bg-[#13361f] text-white'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {dimensionsAppliedNote &&
                        lotSqFt === dimensionCalc.totalSqFt &&
                        lotTier === dimensionCalc.matchedTier.id
                          ? 'Applied to Quote'
                          : 'Apply to Quote'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Enter length and width above to calculate total acreage (43,560 sq ft = 1 acre) and preview the matched tier price.
                  </span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#d6e2d2] space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Configured Lot Tiers</span>
                <span>Tap a tier to select manually</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {lotTiersList.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setLotTier(tier.id);
                      setLotSqFt(tier.defaultSqFt);
                      setDimensionsAppliedNote(false);
                    }}
                    className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between cursor-pointer ${
                      lotTier === tier.id
                        ? 'bg-emerald-900 text-white border-emerald-900'
                        : 'bg-[#fafcf9] text-slate-900 border-[#c4d4c0] hover:bg-[#ebf2e8]'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">{tier.label}</div>
                      <div
                        className={`text-xs mt-0.5 ${
                          lotTier === tier.id ? 'text-emerald-200' : 'text-slate-500'
                        }`}
                      >
                        {tier.sqFtRange}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-bold">
                      ${tier.baseRate}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Gloved SqFt Fine-Tune Stepper */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/60">
              <span className="text-xs font-medium text-slate-600">
                Fine-Tune Turf Sq. Ft. (Gloved Stepper):
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLotSqFt((s) => Math.max(1500, s - 1000));
                    setDimensionsAppliedNote(false);
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] font-mono text-xs font-bold text-slate-800 cursor-pointer"
                >
                  -1,000
                </button>
                <span className="min-w-[96px] text-center font-mono tabular-nums text-sm font-bold text-slate-900">
                  {lotSqFt.toLocaleString()} ft²
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLotSqFt((s) => s + 1000);
                    setDimensionsAppliedNote(false);
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] font-mono text-xs font-bold text-slate-800 cursor-pointer"
                >
                  +1,000
                </button>
              </div>
            </div>
          </div>

          {/* Step 2: Florida Grass Type & Service Frequency */}
          <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
            <h3 className="text-base font-bold text-slate-900">
              02. Central Florida Turf Type & Schedule
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {GRASS_TYPES.map((g) => (
                <button
                  key={g.type}
                  type="button"
                  onClick={() => setGrassType(g.type)}
                  className={`min-h-[52px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    grassType === g.type
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-[#fafcf9] text-slate-800 border-[#c4d4c0] hover:bg-[#ebf2e8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{g.type}</span>
                    <span className="font-mono tabular-nums text-[11px] opacity-80">
                      {g.deckHeight}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <p className="text-xs text-slate-500">
              Agronomy Note: {pricing.grassNote}
            </p>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Mowing Frequency (Florida Wet vs. Dry Season):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {FREQUENCIES.map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setFrequency(freq)}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      frequency === freq
                        ? 'bg-emerald-900 text-white border-emerald-900'
                        : 'bg-[#fafcf9] text-slate-700 border-[#c4d4c0] hover:bg-[#ebf2e8]'
                    }`}
                  >
                    {freq}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 3: Florida-Specific Add-Ons & Surge Charges */}
          <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-3 shadow-2xs">
            <h3 className="text-base font-bold text-slate-900">
              03. Florida Add-Ons & Overgrown Surge Toggles
            </h3>

            {[
              {
                key: 'concreteEdging' as keyof QuoteAddOns,
                title: '90° Steel-Blade Concrete Curb, Driveway & Sidewalk Edging',
                subtitle: 'Crisp 90° vertical edge along St. Augustine / Bahia borders & pavers',
                priceLabel: `+$${pricingConfig.addOns.concreteEdging} / visit`,
              },
              {
                key: 'roundupWeedSpray' as keyof QuoteAddOns,
                title: 'Roundup Weed Killer Spraying & Herbicide Treatment',
                subtitle: 'Spot spraying paver driveways, walkway cracks, fence lines & flower bed borders',
                priceLabel: `+$${pricingConfig.addOns.roundupWeedSpray ?? 25} / visit`,
              },
              {
                key: 'palmBushTrimming' as keyof QuoteAddOns,
                title: 'Trimming Hedges, Bushes & Minor Trees (Extension Ladder Only)',
                subtitle: 'Sub-tropical hedges (podocarpus, viburnum), bushes, queen/sabal palms & low branches under 16 ft',
                priceLabel: `+$${pricingConfig.addOns.palmBushTrimming} / visit`,
              },
              {
                key: 'weedMulchDetail' as keyof QuoteAddOns,
                title: 'Landscape Bed Leaf & Weed Cleanup Detail',
                subtitle: 'Hand-pulling dollarweed/sedge in mulch beds, leaf debris clearing & lanai patio blow',
                priceLabel: `+$${pricingConfig.addOns.weedMulchDetail} / visit`,
              },
              {
                key: 'overgrownSurge' as keyof QuoteAddOns,
                title: 'Yard & Property Cleanup / Overgrown Turf Surge',
                subtitle: 'High-lift double-pass mowing for grass > 9 inches tall or neglected yard cleanup',
                priceLabel: `+$${pricingConfig.addOns.overgrownSurge} first cut`,
              },
              {
                key: 'greenWasteHaul' as keyof QuoteAddOns,
                title: 'Green Waste, Palm Frond & Heavy Branch Haul-Away',
                subtitle: 'Trailer load transport & disposal at Orange County landfill recycling facility',
                priceLabel: `+$${pricingConfig.addOns.greenWasteHaul} first cut`,
              },
            ].map((item) => {
              const active = Boolean(addOns[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    setAddOns((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                  }
                  className={`w-full min-h-[56px] p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                    active
                      ? 'border-emerald-800 bg-emerald-50/50'
                      : 'border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-5 h-5 mt-0.5 rounded-md flex items-center justify-center shrink-0 border ${
                        active
                          ? 'bg-emerald-900 border-emerald-900 text-white'
                          : 'border-[#c4d4c0] bg-[#fafcf9]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.subtitle}</div>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-emerald-900 shrink-0">
                    {item.priceLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Step 04: Customer Discounts & Neighborhood Specials */}
          <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#b91c1c]" />
                  <span>04. Customer Discounts & Community Specials</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  10% Military and Senior discounts apply automatically to all recurring lawn service.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPricingModal}
                className="text-xs font-semibold text-[#1a472a] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Sliders className="w-3 h-3" />
                <span>Manage</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {pricingConfig.discounts.map((discount) => {
                const isSelected = selectedDiscountIds.includes(discount.id);
                const isHonored = discount.id === 'disc-mil' || discount.id === 'disc-senior';
                return (
                  <button
                    key={discount.id}
                    type="button"
                    onClick={() => toggleDiscount(discount.id)}
                    className={`min-h-[52px] p-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-[#b91c1c] bg-red-50/60 ring-1 ring-[#b91c1c]/20'
                        : isHonored
                        ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50'
                        : 'border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-4 h-4 mt-0.5 rounded-sm flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? 'bg-[#b91c1c] border-[#b91c1c] text-white'
                            : 'border-[#c4d4c0] bg-[#fafcf9]'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{discount.name}</span>
                          {isHonored && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 font-bold">
                              10% Honor
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                          {discount.description}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-bold text-[#b91c1c] shrink-0">
                      -{discount.type === 'percent' ? `${discount.value}%` : `$${discount.value}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {pricing.discountTotal > 0 && (
              <div className="p-2.5 rounded-xl bg-red-50/80 border border-red-200 text-xs flex items-center justify-between text-[#b91c1c] font-semibold">
                <span>Applied Total Savings:</span>
                <span className="font-mono text-sm font-bold">-${pricing.discountTotal} / visit</span>
              </div>
            )}
          </div>

          {/* Step 5: Customer & Apopka Dispatch Details */}
          <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
            <h3 className="text-base font-bold text-slate-900">
              05. Customer & Apopka Dispatch Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Customer Full Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Robert & Linda Mercer"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Phone (SMS Estimate)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(407) 555-0142"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[#1a472a]" />
                    <span>Street Address (Apopka / Central FL — Auto-Fills Acreage & Mowable Sq Ft)</span>
                  </label>
                  <button
                    type="button"
                    disabled={isLookingUpQuoteAddress}
                    onClick={handleLookupQuoteAddressSpecs}
                    className="px-3 py-1.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60 shrink-0"
                  >
                    {isLookingUpQuoteAddress ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-300" />
                        <span>Scanning Satellite & Parcel GIS...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                        <span>🔍 Auto-Lookup Acreage, Satellite & Zillow</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLookupQuoteAddressSpecs();
                    }
                  }}
                  placeholder="e.g., 1414 Majestic Oak Dr, Apopka, FL 32712"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
                {quoteAddressBanner && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-medium">
                    {quoteAddressBanner}
                  </div>
                )}
                {quoteLookupResult && (
                  <div className="p-3 rounded-xl bg-white border border-[#1a472a]/25 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-5 relative rounded-xl overflow-hidden border border-[#c4d4c0] bg-slate-900 aspect-16/10">
                        <img
                          src={quoteLookupResult.satelliteImageUrl}
                          alt={`Aerial satellite view of ${quoteLookupResult.formattedAddress}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-mono font-bold">
                          Satellite · {quoteLookupResult.totalLotAcres} Acres
                        </div>
                      </div>
                      <div className="sm:col-span-7 space-y-1.5 text-xs">
                        <div className="font-bold text-[#1a472a]">
                          Parcel & Satellite Mowable Breakdown ({quoteLookupResult.lotTier.toUpperCase()} Tier)
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 p-2 rounded-lg bg-[#f4f8f2] border border-[#c4d4c0] text-[11px]">
                          <div>
                            <span className="text-slate-500 block text-[10px]">Total Parcel</span>
                            <span className="font-mono font-bold text-slate-900">
                              {quoteLookupResult.totalLotAcres} ac ({quoteLookupResult.totalLotSqFt.toLocaleString()} ft²)
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">Roof & Hardscape</span>
                            <span className="font-mono font-semibold text-rose-800">
                              -{(quoteLookupResult.buildingFootprintSqFt + quoteLookupResult.hardscapeAndCanopySqFt).toLocaleString()} ft²
                            </span>
                          </div>
                          <div className="col-span-2 pt-1 border-t border-[#c4d4c0] flex items-center justify-between">
                            <span className="font-semibold text-slate-700">Estimated Mowable Turf:</span>
                            <span className="font-mono font-bold text-emerald-900">
                              ~{quoteLookupResult.mowableTurfSqFt.toLocaleString()} ft²
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {quoteLookupResult.groundingLinks?.slice(0, 4).map((lnk, idx) => (
                            <a
                              key={`${lnk.uri}-${idx}`}
                              href={lnk.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 rounded-md bg-[#fafcf9] hover:bg-emerald-50 border border-[#c4d4c0] text-[10px] font-semibold text-[#1a472a] inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-2.5 h-2.5" />
                              <span className="truncate max-w-[160px]">{lnk.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subdivision / Area
                </label>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Rock Springs Ridge / Wekiva"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gate Code / Pet Alert
                </label>
                <input
                  type="text"
                  value={gateCode}
                  onChange={(e) => setGateCode(e.target.value)}
                  placeholder="e.g., #4210 · Golden Retriever"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Mowing Day (All 7 Days & Weekends)
                </label>
                <select
                  value={preferredDay}
                  onChange={(e) => {
                    const selectedDay = e.target.value;
                    setPreferredDay(selectedDay);
                    if (
                      selectedDay.toLowerCase().includes('every other') &&
                      frequency === 'Weekly (Wet Season)'
                    ) {
                      setFrequency('Every Other Weekend');
                    }
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                >
                  {ALL_ROUTE_DAYS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Start Date
                </label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Field Notes & Glasses Dictation
                </label>
                <textarea
                  rows={3}
                  value={fieldNotes}
                  onChange={(e) => setFieldNotes(e.target.value)}
                  placeholder="Gate width, irrigation heads, palm count, special instructions for Jesse or Jen..."
                  className="w-full p-3 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Gloved +/- Bump Controls + Live Quote Summary + Linked Photos */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
          {/* Gloved Field +/- Bump Control Pad */}
          <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Gloved Field +/- Price Bump
                </h3>
                <p className="text-xs text-slate-500">
                  Oversized 48px buttons for instant on-site adjustment
                </p>
              </div>
              <span className="font-mono tabular-nums text-sm font-bold text-emerald-900">
                {manualBump >= 0 ? `+$${manualBump}` : `-$${Math.abs(manualBump)}`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setManualBump((b) => b - 10)}
                className="min-h-[48px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-mono tabular-nums text-sm font-bold text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                $10
              </button>
              <button
                type="button"
                onClick={() => setManualBump((b) => b - 5)}
                className="min-h-[48px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-mono tabular-nums text-sm font-bold text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                $5
              </button>
              <button
                type="button"
                onClick={() => setManualBump(0)}
                className="min-h-[48px] rounded-xl border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Reset $0
              </button>
              <button
                type="button"
                onClick={() => setManualBump((b) => b + 5)}
                className="min-h-[48px] rounded-xl bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 font-mono tabular-nums text-sm font-bold text-emerald-950 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                $5
              </button>
              <button
                type="button"
                onClick={() => setManualBump((b) => b + 10)}
                className="min-h-[48px] rounded-xl bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 font-mono tabular-nums text-sm font-bold text-emerald-950 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                $10
              </button>
              <button
                type="button"
                onClick={() => setManualBump((b) => b + 25)}
                className="min-h-[48px] rounded-xl bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 font-mono tabular-nums text-sm font-bold text-emerald-950 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                $25
              </button>
            </div>
          </div>

          {/* Live Door Hanger Preview OR Instant Calculation Breakdown */}
          {rightPanelView === 'doorHanger' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <RedbudLeaf size={14} color="#b91c1c" />
                    <h3 className="font-brand-serif font-bold text-base text-[#1a472a]">
                      Live Door Hanger Preview
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    Auto-Updates from Pricer
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Exact die-cut layout Jesse and Jen leave on Apopka doors. Flip between Estimate (Back) and Branding (Front) or print a 2-Up pair.
                </p>

                <DoorHangerEstimateCard
                  quote={buildQuoteObject()}
                  captures={captures.filter((c) => selectedCaptureIds.includes(c.id))}
                  defaultSide="back"
                  allowToggleSide={true}
                  onPrint={() => onOpenPrintEstimate(buildQuoteObject())}
                />
              </div>

              {/* Quick Save Action Bar */}
              <div className="p-4 rounded-2xl bg-[#1a472a] text-white space-y-3">
                <div className="flex items-baseline justify-between font-brand-serif">
                  <span className="text-sm text-emerald-200">Recurring Price Per Visit:</span>
                  <span className="text-2xl font-bold font-mono text-emerald-300">
                    ${pricing.recurringPerVisit}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-xs text-slate-300 font-mono">
                  <span>First Visit Total (with surge/haul):</span>
                  <span className="text-white font-bold">${pricing.firstVisitTotal}</span>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#b91c1c] hover:bg-[#a11818] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
                >
                  <Save className="w-4 h-4" />
                  Save & Sync Quote to Hub
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-slate-900 text-white space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs text-emerald-400 font-semibold font-brand-serif">
                    Live Rate & Add-On Calculation
                  </p>
                  <h3 className="text-lg font-bold mt-0.5">
                    Instant Estimate Breakdown
                  </h3>
                </div>
                <Calculator className="w-5 h-5 text-emerald-400 shrink-0" />
              </div>

              <div className="space-y-2.5 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-slate-300">
                  <span>
                    Base Turf Cut ({lotSqFt.toLocaleString()} sq ft · {sqFtToAcres(lotSqFt).toFixed(3)} ac):
                  </span>
                  <span>${pricing.basePrice}</span>
                </div>
                {pricing.biWeeklySurcharge > 0 && (
                  <div className="flex justify-between text-slate-300">
                    <span>Bi-Weekly Growth Surcharge:</span>
                    <span>+${pricing.biWeeklySurcharge}</span>
                  </div>
                )}
                {pricing.edgingCost > 0 && (
                  <div className="flex justify-between text-slate-300">
                    <span>90° Concrete Curb & Walk Edging:</span>
                    <span>+${pricing.edgingCost}</span>
                  </div>
                )}
                {pricing.roundupCost > 0 && (
                  <div className="flex justify-between text-emerald-300">
                    <span>Roundup Weed Killer Spraying:</span>
                    <span>+${pricing.roundupCost}</span>
                  </div>
                )}
                {pricing.palmBushCost > 0 && (
                  <div className="flex justify-between text-slate-300">
                    <span>Hedges, Bushes & Tree Trimming (Ext. Ladder):</span>
                    <span>+${pricing.palmBushCost}</span>
                  </div>
                )}
                {pricing.weedMulchCost > 0 && (
                  <div className="flex justify-between text-slate-300">
                    <span>Bed Leaf & Weed Cleanup Detail:</span>
                    <span>+${pricing.weedMulchCost}</span>
                  </div>
                )}
                {manualBump !== 0 && (
                  <div className="flex justify-between text-emerald-300">
                    <span>Field Bump Adjustment:</span>
                    <span>{manualBump > 0 ? `+$${manualBump}` : `-$${Math.abs(manualBump)}`}</span>
                  </div>
                )}

                {pricing.discountTotal > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1">
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Subtotal before discounts:</span>
                      <span className="font-mono">${pricing.subtotalBeforeDiscounts}</span>
                    </div>
                    {pricing.appliedDiscountsList.map((d) => (
                      <div key={d.id} className="flex justify-between text-xs text-red-300">
                        <span className="truncate max-w-[190px]">Discount: {d.name}</span>
                        <span className="font-mono">-{d.type === 'percent' ? `${d.value}%` : `$${d.value}`}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-slate-800 pt-3 flex items-baseline justify-between text-base font-bold text-white">
                  <span>Recurring Per Visit:</span>
                  <span className="text-2xl text-emerald-400">${pricing.recurringPerVisit}</span>
                </div>

                {(pricing.overgrownCost > 0 || pricing.haulAwayCost > 0) && (
                  <div className="pt-2 space-y-1.5 border-t border-slate-800 text-amber-300">
                    {pricing.overgrownCost > 0 && (
                      <div className="flex justify-between">
                        <span>1st-Cut Overgrown Surge Fee:</span>
                        <span>+${pricing.overgrownCost}</span>
                      </div>
                    )}
                    {pricing.haulAwayCost > 0 && (
                      <div className="flex justify-between">
                        <span>1st-Cut Green Waste Haul-Away:</span>
                        <span>+${pricing.haulAwayCost}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t border-slate-800 pt-3 flex items-baseline justify-between text-sm font-semibold text-slate-200">
                  <span>First Visit Total:</span>
                  <span className="text-lg font-bold text-white">${pricing.firstVisitTotal}</span>
                </div>

                <div className="flex items-baseline justify-between text-xs text-slate-400">
                  <span>Est. Monthly Value ({frequency.split(' ')[0]}):</span>
                  <span>${pricing.estimatedMonthlyRevenue}/mo</span>
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  type="submit"
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Save & Sync Quote to Hub
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPrintEstimate(buildQuoteObject())}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Generate Printable Customer Estimate
                </button>
              </div>
            </div>
          )}

          {/* Attached Glasses Photos Picker */}
          <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900">
                Attached Glasses / S26 Captures ({selectedCaptureIds.length})
              </h4>
              <span className="text-xs text-slate-500">Tap to toggle</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {captures.slice(0, 6).map((cap) => {
                const selected = selectedCaptureIds.includes(cap.id);
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => onToggleCaptureSelection(cap.id)}
                    className={`relative aspect-4/3 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                      selected ? 'border-emerald-800 ring-2 ring-emerald-800/20' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={cap.url}
                      alt={cap.tag}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-black/65 px-1.5 py-0.5 text-[10px] text-white truncate">
                      {cap.tag}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Job Costing, Labor Minutes & Crew Pay Modal */}
      {showJobCostingModal && (
        <JobCostingModal
          isOpen={showJobCostingModal}
          onClose={() => setShowJobCostingModal(false)}
          lotSqFt={lotSqFt}
          grassType={grassType}
          addOns={addOns}
          currentRecurringPrice={pricing.recurringPerVisit}
          onApplyCalculatedPrice={(suggestedPrice, breakdown) => {
            const priceDiff = suggestedPrice - pricing.subtotalBeforeDiscounts;
            setManualBump((prev) => prev + priceDiff);
            const costNote = `[Job Costing & Crew Pay Analysis: ${breakdown.totalJobMinutes} mins total labor (${breakdown.mowingMinutes}m mow, ${breakdown.edgingMinutes}m edge, ${breakdown.trimmingMinutes}m ladder trim, ${breakdown.roundupMinutes}m spray). Labor: $${breakdown.laborCost.toFixed(2)}, Materials: $${breakdown.materialsCost.toFixed(2)}, Jesse Pay: $${breakdown.jesseShare.toFixed(2)}, Jen Pay: $${breakdown.jenShare.toFixed(2)}, Target Margin: ${breakdown.targetMarginPct}%].`;
            setFieldNotes((prev) => (prev ? `${prev}\n\n${costNote}` : costNote));
            setShowJobCostingModal(false);
          }}
        />
      )}
    </form>
  );
};
