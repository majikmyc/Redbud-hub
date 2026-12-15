import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  MapPin,
  Clock,
  DollarSign,
  FileText,
  Calendar,
  CheckCircle2,
  Tag,
  Sparkles,
  Headphones,
  Edit,
  ExternalLink,
  MessageSquare,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  X,
  Percent,
  AlertTriangle,
  CreditCard,
  Receipt,
  Clock4,
  CheckSquare,
  Send,
  CalendarCheck,
  Camera,
  Trash2,
  RotateCcw,
  Archive,
  FolderOpen,
  Compass,
  RefreshCw,
} from 'lucide-react';
import {
  ALL_FREQUENCIES,
  ALL_ROUTE_DAYS,
  ClientProfile,
  ClientServiceRecord,
  ClientInvoiceRecord,
  ClientStandingDocument,
  GrassType,
  LotTier,
  FrequencyType,
  PricingConfig,
  PropertyParcelLookupResult,
} from '../types';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { GmailPaymentCollectionModal } from './GmailPaymentCollectionModal';

interface ClientsManagementTabProps {
  clients: ClientProfile[];
  pricingConfig?: PricingConfig;
  onAddClient: (client: ClientProfile) => void;
  onUpdateClient: (client: ClientProfile) => void;
  onDeleteClient: (id: string) => void;
  onAssignNewQuoteToClient: (client: ClientProfile) => void;
  onOpenInvoiceScanner?: () => void;
  onClearSampleData?: () => void;
}

export const ClientsManagementTab: React.FC<ClientsManagementTabProps> = ({
  clients,
  pricingConfig,
  onAddClient,
  onUpdateClient,
  onDeleteClient,
  onAssignNewQuoteToClient,
  onOpenInvoiceScanner,
  onClearSampleData,
}) => {
  const {
    speak,
    isWalkthroughVisible,
    markWalkthroughCompleted,
  } = useVoiceGuidance();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'Active Recurring' | 'Pending Lead' | 'Honor Discounts' | 'Placeholders' | 'Archived'
  >('All');
  const [expandedClientId, setExpandedClientId] = useState<string | null>(clients[0]?.id || null);
  const [editingClient, setEditingClient] = useState<ClientProfile | null>(null);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  // Record Check & Safe Removal / Undo state
  const [recordCheckClient, setRecordCheckClient] = useState<ClientProfile | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    clients: ClientProfile[];
    mode: 'archived' | 'deleted';
    label: string;
  } | null>(null);

  // Address-to-Lot-Size Automatic Lookup State
  const [isLookingUpAddress, setIsLookingUpAddress] = useState<boolean>(false);
  const [addressLookupBanner, setAddressLookupBanner] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<PropertyParcelLookupResult | null>(null);

  // Standing Document Reader Modal State
  const [viewingStandingDoc, setViewingStandingDoc] = useState<{
    client: ClientProfile;
    doc: ClientStandingDocument;
  } | null>(null);

  // Accounts Receivable & Invoice tracking state
  const [mainView, setMainView] = useState<'profiles' | 'owing'>('profiles');
  const [loggingPaymentFor, setLoggingPaymentFor] = useState<{ client: ClientProfile; invoice?: ClientInvoiceRecord } | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'google_pay' | 'stripe' | 'square' | 'zelle' | 'cash' | 'check' | 'venmo' | 'card'>('google_pay');
  const [payNote, setPayNote] = useState<string>('');
  const [gmailPaymentModalState, setGmailPaymentModalState] = useState<{
    client: ClientProfile;
    invoice?: ClientInvoiceRecord;
    mode: 'invoice' | 'receipt' | 'reminder' | 'collect';
  } | null>(null);

  // Form state for creating / editing client
  const [formData, setFormData] = useState<Partial<ClientProfile>>({
    name: '',
    phone: '',
    email: '',
    address: '',
    neighborhood: 'Rock Springs Ridge',
    gateCode: 'None',
    grassType: 'St. Augustine (Floratam)',
    lotSqFt: 8500,
    totalLotAcres: 0.25,
    totalLotSqFt: 10890,
    lotTier: 'standard',
    preferredDay: 'Thursday',
    frequency: 'Weekly (Wet Season)',
    status: 'Active Recurring',
    lifetimeValue: 0,
    outstandingBalance: 0,
    memberSince: 'Today',
    notes: '',
    appliedDiscountIds: [],
    serviceHistory: [],
    invoices: [],
    standingDocuments: [],
  });

  const activeDirectoryClients = useMemo(
    () => clients.filter((c) => c.status !== 'Archived'),
    [clients]
  );
  const archivedClients = useMemo(
    () => clients.filter((c) => c.status === 'Archived'),
    [clients]
  );
  const samplePlaceholderClients = useMemo(
    () =>
      activeDirectoryClients.filter(
        (c) =>
          c.isSamplePlaceholder ||
          ['cli-001', 'cli-002', 'cli-003', 'cli-004', 'cli-005'].includes(c.id)
      ),
    [activeDirectoryClients]
  );

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      if (statusFilter === 'Archived') {
        if (c.status !== 'Archived') return false;
      } else {
        if (c.status === 'Archived') return false;
      }

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        c.name.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.neighborhood.toLowerCase().includes(q) ||
        c.grassType.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (statusFilter === 'Active Recurring') return c.status === 'Active Recurring';
      if (statusFilter === 'Pending Lead') return c.status === 'Pending Lead';
      if (statusFilter === 'Placeholders') {
        return (
          c.isSamplePlaceholder ||
          ['cli-001', 'cli-002', 'cli-003', 'cli-004', 'cli-005'].includes(c.id)
        );
      }
      if (statusFilter === 'Honor Discounts') {
        return (
          c.appliedDiscountIds?.includes('disc-mil') ||
          c.appliedDiscountIds?.includes('disc-senior')
        );
      }
      return true;
    });
  }, [clients, searchQuery, statusFilter]);

  // Accounts Receivable metrics (exclude Archived accounts)
  const clientsWithBalance = useMemo(() => {
    return activeDirectoryClients.filter(
      (c) =>
        (c.outstandingBalance && c.outstandingBalance > 0) ||
        (c.invoices && c.invoices.some((inv) => inv.status === 'pending' || inv.status === 'overdue'))
    );
  }, [activeDirectoryClients]);

  const totalOutstanding = useMemo(() => {
    return activeDirectoryClients.reduce((sum, c) => sum + (c.outstandingBalance || 0), 0);
  }, [activeDirectoryClients]);

  const overdueAccounts = useMemo(() => {
    return activeDirectoryClients.filter((c) =>
      c.invoices?.some((inv) => inv.status === 'overdue')
    );
  }, [activeDirectoryClients]);

  // Aggregate metrics
  const totalLtv = useMemo(() => {
    return activeDirectoryClients.reduce((sum, c) => sum + (c.lifetimeValue || 0), 0);
  }, [activeDirectoryClients]);

  const avgLtv =
    activeDirectoryClients.length > 0 ? Math.round(totalLtv / activeDirectoryClients.length) : 0;
  const activeCount = activeDirectoryClients.filter((c) => c.status === 'Active Recurring').length;
  const honorDiscountCount = activeDirectoryClients.filter(
    (c) => c.appliedDiscountIds?.includes('disc-mil') || c.appliedDiscountIds?.includes('disc-senior')
  ).length;

  // Safe Archive / Remove with Record Check & Undo
  const handleArchiveClientSafely = (client: ClientProfile, reason = 'Removed from active list') => {
    const previousCopy = { ...client };
    const archived: ClientProfile = {
      ...client,
      previousStatus:
        client.status !== 'Archived'
          ? (client.status as 'Active Recurring' | 'Pending Lead' | 'Seasonal' | 'Past')
          : 'Active Recurring',
      status: 'Archived',
      archivedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      archivedReason: reason,
    };
    onUpdateClient(archived);
    setUndoSnapshot({
      clients: [previousCopy],
      mode: 'archived',
      label: `${client.name} (${client.serviceHistory?.length || 0} visits, $${client.lifetimeValue} history preserved)`,
    });
    setRecordCheckClient(null);
    speak(
      `Moved ${client.name} to the Archived bin. All service history and documents are safe, and you can tap Undo anytime.`
    );
  };

  const handlePermanentDeleteWithUndo = (client: ClientProfile) => {
    const backupCopy = { ...client };
    onDeleteClient(client.id);
    setUndoSnapshot({
      clients: [backupCopy],
      mode: 'deleted',
      label: `${client.name} (permanently removed — tap Undo to restore full record)`,
    });
    setRecordCheckClient(null);
    speak(`Removed ${client.name}. Tap Undo at the top of the screen if that was an accident.`);
  };

  const handleArchiveAllPlaceholders = () => {
    if (samplePlaceholderClients.length === 0) return;
    const backups = samplePlaceholderClients.map((c) => ({ ...c }));
    samplePlaceholderClients.forEach((c) => {
      onUpdateClient({
        ...c,
        previousStatus:
          c.status !== 'Archived'
            ? (c.status as 'Active Recurring' | 'Pending Lead' | 'Seasonal' | 'Past')
            : 'Active Recurring',
        status: 'Archived',
        archivedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        archivedReason: 'Sample placeholder cleanup',
      });
    });
    setUndoSnapshot({
      clients: backups,
      mode: 'archived',
      label: `${backups.length} Sample Placeholder Accounts moved to Archived Bin`,
    });
    speak(
      `Moved ${backups.length} sample placeholder accounts to the Archived bin. You can restore any of them with one tap.`
    );
  };

  const handleUndoRemoval = () => {
    if (!undoSnapshot) return;
    undoSnapshot.clients.forEach((restored) => {
      const targetStatus =
        restored.status === 'Archived'
          ? restored.previousStatus || 'Active Recurring'
          : restored.status;
      const cleanRestored: ClientProfile = {
        ...restored,
        status: targetStatus,
        archivedAt: undefined,
        archivedReason: undefined,
      };
      if (undoSnapshot.mode === 'deleted') {
        onAddClient(cleanRestored);
      } else {
        onUpdateClient(cleanRestored);
      }
    });
    speak(`Restored ${undoSnapshot.label} back to your active customer directory.`);
    setUndoSnapshot(null);
  };

  const handleRestoreArchivedClient = (client: ClientProfile) => {
    const restored: ClientProfile = {
      ...client,
      status: client.previousStatus || 'Active Recurring',
      archivedAt: undefined,
      archivedReason: undefined,
    };
    onUpdateClient(restored);
    speak(`Restored ${client.name} with all ${client.serviceHistory?.length || 0} service records intact.`);
  };

  // Automatic Address-to-Lot-Size, Aerial Satellite & Zillow/County GIS Lookup
  const handleLookupAddressSpecs = async (addressToCheck?: string) => {
    const targetAddr = (addressToCheck ?? formData.address ?? '').trim();
    if (!targetAddr) {
      setAddressLookupBanner('Please type a street address first so we can look up its parcel lot size and satellite report.');
      return;
    }
    setIsLookingUpAddress(true);
    setAddressLookupBanner(null);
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
        setLookupResult(p);
        setFormData((prev) => {
          const cleanPrevNotes = (prev.notes || '')
            .replace(/\n?\[Parcel Auto-Lookup\]:[^\n]*/g, '')
            .trim();
          const newLookupLine = `[Parcel Auto-Lookup]: ${p.lotTierExplanation}. ${p.propertyNotes}`;
          return {
            ...prev,
            name: prev.name?.trim() ? prev.name : p.recordedOwnerName || prev.name,
            address: p.formattedAddress || prev.address,
            neighborhood: p.neighborhood || prev.neighborhood,
            totalLotAcres: p.totalLotAcres,
            totalLotSqFt: p.totalLotSqFt,
            buildingFootprintSqFt: p.buildingFootprintSqFt,
            hardscapeAndCanopySqFt: p.hardscapeAndCanopySqFt,
            parcelId: p.parcelId,
            satelliteImageUrl: p.satelliteImageUrl,
            lotSqFt: p.mowableTurfSqFt,
            lotTier: p.lotTier as LotTier,
            grassType: (p.grassType as GrassType) || prev.grassType,
            preferredDay:
              prev.preferredDay && prev.preferredDay.toLowerCase().includes('weekend')
                ? prev.preferredDay
                : p.recommendedDay || prev.preferredDay,
            notes: cleanPrevNotes ? `${cleanPrevNotes}\n${newLookupLine}` : newLookupLine,
          };
        });
        setAddressLookupBanner(
          `✓ Found Parcel${p.parcelId ? ` #${p.parcelId}` : ''}: ${p.totalLotAcres} Acres (${p.totalLotSqFt.toLocaleString()} total sq ft) → ~${p.mowableTurfSqFt.toLocaleString()} sq ft mowable ${p.grassType} (${p.lotTier.toUpperCase()} Tier · Recommended $${p.suggestedPerCutPrice}/cut on ${p.recommendedDay} route)`
        );
        speak(
          `Found property specs for ${p.formattedAddress.split(',')[0]}. Total parcel is ${p.totalLotAcres} acres with about ${p.mowableTurfSqFt.toLocaleString()} square feet of mowable turf in the ${p.lotTier} tier. Suggested rate is $${p.suggestedPerCutPrice} per cut.`
        );
      } else {
        setAddressLookupBanner(data.error || 'Could not resolve property specs for that address. Please check the street name.');
      }
    } catch {
      setAddressLookupBanner('Could not reach property lookup service. Please try again.');
    } finally {
      setIsLookingUpAddress(false);
    }
  };

  const handleOpenPaymentLogger = (client: ClientProfile, invoice?: ClientInvoiceRecord) => {
    setLoggingPaymentFor({ client, invoice });
    const balanceToPay = invoice ? Math.max(0, invoice.amount - (invoice.paidAmount || 0)) : client.outstandingBalance || 0;
    setPayAmount(balanceToPay);
    setPayMethod('zelle');
    setPayNote(invoice ? `Payment for invoice ${invoice.id}` : 'Payment on account balance');
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggingPaymentFor) return;
    const { client, invoice } = loggingPaymentFor;

    const currentBalance = client.outstandingBalance || 0;
    const newBalance = Math.max(0, currentBalance - payAmount);
    const newLtv = (client.lifetimeValue || 0) + payAmount;

    let updatedInvoices = client.invoices ? [...client.invoices] : [];
    if (invoice) {
      updatedInvoices = updatedInvoices.map((inv) => {
        if (inv.id === invoice.id) {
          const newPaid = (inv.paidAmount || 0) + payAmount;
          return {
            ...inv,
            paidAmount: newPaid,
            status: (newPaid >= inv.amount ? 'paid' : inv.status) as 'paid' | 'pending' | 'overdue',
            paidAt: new Date().toISOString(),
            paymentMethod: payMethod,
            notes: payNote ? `${inv.notes ? inv.notes + ' · ' : ''}${payNote}` : inv.notes,
          };
        }
        return inv;
      });
    } else {
      updatedInvoices.unshift({
        id: `inv-${Date.now().toString().slice(-4)}`,
        serviceDate: new Date().toISOString().split('T')[0],
        dueDate: new Date().toISOString().split('T')[0],
        amount: payAmount,
        paidAmount: payAmount,
        status: 'paid',
        paidAt: new Date().toISOString(),
        paymentMethod: payMethod,
        notes: payNote || 'Payment on account balance',
      });
    }

    const updatedClient: ClientProfile = {
      ...client,
      outstandingBalance: newBalance,
      lifetimeValue: newLtv,
      invoices: updatedInvoices,
    };

    onUpdateClient(updatedClient);
    setLoggingPaymentFor(null);
  };

  const handleOpenEdit = (client: ClientProfile) => {
    setEditingClient(client);
    setAddressLookupBanner(null);
    setLookupResult(null);
    setFormData({ ...client });
    setShowAddModal(true);
  };

  const handleOpenAdd = () => {
    setEditingClient(null);
    setAddressLookupBanner(null);
    setLookupResult(null);
    setFormData({
      id: `cli-${Date.now().toString().slice(-4)}`,
      name: '',
      phone: '(407) ',
      email: '',
      address: '',
      neighborhood: 'Apopka Central',
      gateCode: 'None',
      grassType: 'St. Augustine (Floratam)',
      lotSqFt: 8500,
      totalLotAcres: 0.25,
      totalLotSqFt: 10890,
      lotTier: 'standard',
      preferredDay: 'Thursday',
      frequency: 'Weekly (Wet Season)',
      status: 'Active Recurring',
      lifetimeValue: 0,
      memberSince: 'November 2026',
      notes: '',
      appliedDiscountIds: [],
      serviceHistory: [],
    });
    setShowAddModal(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim() || !formData.address?.trim()) return;

    if (editingClient) {
      onUpdateClient(formData as ClientProfile);
    } else {
      const newClient: ClientProfile = {
        ...(formData as ClientProfile),
        id: formData.id || `cli-${Date.now().toString().slice(-4)}`,
        serviceHistory: formData.serviceHistory || [],
      };
      onAddClient(newClient);
    }
    setShowAddModal(false);
  };

  const handleSpeakWalkthrough = () => {
    markWalkthroughCompleted('clients');
    speak(
      `You are in the RedBud Clients Management Hub. Here you can track customer lifetime values, service histories, gate codes, and contact details across ${clients.length} Apopka property profiles. You can click 'Assign New Quote' on any profile to instantly pre-fill your Quote Builder with their turf size, address, and honor discounts.`
    );
  };

  const toggleDiscountSelection = (id: string) => {
    setFormData((prev) => {
      const existing = prev.appliedDiscountIds || [];
      const updated = existing.includes(id)
        ? existing.filter((item) => item !== id)
        : [...existing, id];
      return { ...prev, appliedDiscountIds: updated };
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-[#edf4eb] border-2 border-[#1a472a] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#1a472a] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Users className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-brand-serif font-bold text-xl sm:text-2xl text-[#1a472a] leading-tight">
                RedBud Client Relationship Hub
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-100">
                LTV & Service History
              </span>
            </div>
            <p className="text-xs text-slate-700 mt-0.5">
              Client accounts, lifetime value tracking, digital sign-off records & 1-tap quote assignment
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isWalkthroughVisible('clients') && (
            <button
              type="button"
              onClick={handleSpeakWalkthrough}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#dce7da] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer shadow-xs"
              title="One-time spoken audio guide of Clients Hub (auto-hides after use)"
            >
              <Headphones className="w-4 h-4 text-[#1a472a]" />
              <span>Spoken Tour</span>
            </button>
          )}

          {onOpenInvoiceScanner && (
            <button
              type="button"
              onClick={onOpenInvoiceScanner}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
              title="Guided Onboarding: Set up pricing, scan paper documents into digital files, or auto-lookup lot sizes by address"
            >
              <Camera className="w-4 h-4 text-slate-950" />
              <span>📸 Onboarding & Paperwork Digitizer</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setAddressLookupBanner(null);
              handleOpenAdd();
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-emerald-300" />
            <span>Add Client (Auto Lot Lookup)</span>
          </button>

          {samplePlaceholderClients.length > 0 && (
            <button
              type="button"
              onClick={handleArchiveAllPlaceholders}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#b91c1c] text-xs font-bold inline-flex items-center gap-1.5 border border-rose-200 cursor-pointer shadow-xs transition-colors"
              title="Safely move the sample demo placeholder clients to the Archived bin (can be undone in 1 click)"
            >
              <Archive className="w-4 h-4" />
              <span>Archive {samplePlaceholderClients.length} Sample Placeholders</span>
            </button>
          )}
        </div>
      </div>

      {/* 1-Click Undo / Restore Safety Banner whenever a customer is archived or deleted */}
      {undoSnapshot && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-start sm:items-center gap-3 text-xs text-amber-950">
            <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-950 flex items-center justify-center shrink-0 font-bold">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900">
                Record Safety Protection Active — {undoSnapshot.mode === 'archived' ? 'Moved to Archive' : 'Removed'}
              </div>
              <p className="text-slate-700 mt-0.5">
                <strong>{undoSnapshot.label}</strong>. Was this an accident? Tap <strong>Undo & Restore Now</strong> to put everything right back.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleUndoRemoval}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <RotateCcw className="w-4 h-4 text-emerald-300" />
              <span>Undo & Restore Now</span>
            </button>
            <button
              type="button"
              onClick={() => setUndoSnapshot(null)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-amber-200/50 cursor-pointer"
              title="Dismiss banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Sub-Tab Navigation: Client Profiles Directory vs Who Owes & Unpaid Invoices */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 bg-[#dce7da] rounded-2xl border border-[#c4d4c0]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMainView('profiles')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              mainView === 'profiles'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>All Client Accounts ({clients.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setMainView('owing')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              mainView === 'owing'
                ? 'bg-[#b91c1c] text-white shadow-xs'
                : 'text-[#b91c1c] hover:bg-rose-100/50'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Who Owes & Unpaid Invoices</span>
            {clientsWithBalance.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white text-[#b91c1c] shadow-2xs">
                ${totalOutstanding} Due
              </span>
            )}
          </button>
        </div>

        <div className="text-xs text-slate-700 font-mono pr-2 hidden sm:flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            <span>Gmail + Google Pay · Stripe · Square · Zelle</span>
          </span>
          {clients.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setGmailPaymentModalState({
                  client: clientsWithBalance[0] || clients[0],
                  invoice: (clientsWithBalance[0] || clients[0])?.invoices?.[0],
                  mode: 'invoice',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-sans font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Mail className="w-3.5 h-3.5 text-emerald-300" />
              <span>Gmail Invoicing & Pay Setup</span>
            </button>
          )}
        </div>
      </div>

      {mainView === 'owing' ? (
        /* ACCOUNTS RECEIVABLE / WHO OWES LEDGER VIEW */
        <div className="space-y-6">
          {/* AR KPI Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-rose-50 border-2 border-rose-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-xs text-rose-800">
                <span className="font-bold uppercase tracking-wider">Total Unpaid Balance</span>
                <AlertTriangle className="w-4 h-4 text-[#b91c1c]" />
              </div>
              <div className="text-3xl font-bold font-mono tabular-nums text-[#b91c1c]">
                ${totalOutstanding.toLocaleString()}
              </div>
              <div className="text-[11px] text-rose-700 font-medium">
                Across {clientsWithBalance.length} customer accounts
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold">Overdue Invoices</span>
                <Clock4 className="w-4 h-4 text-[#b91c1c]" />
              </div>
              <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                {overdueAccounts.length}
                <span className="text-xs font-normal text-slate-500"> Accounts</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Past agreed payment due dates
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold">Gmail & Payment Collection</span>
                <CreditCard className="w-4 h-4 text-[#1a472a]" />
              </div>
              <div className="text-sm font-bold text-[#1a472a] pt-1">
                Google Pay, Stripe, Square, Zelle & Venmo
              </div>
              <div className="text-[11px] text-slate-600">
                1-tap Gmail invoices, QR checkout & automatic paid receipts
              </div>
            </div>
          </div>

          {/* List of Clients Who Owe */}
          {clientsWithBalance.length === 0 ? (
            <div className="p-12 rounded-2xl bg-[#edf4eb] border border-emerald-300 text-center space-y-2">
              <CheckSquare className="w-8 h-8 text-emerald-700 mx-auto" />
              <p className="text-lg font-bold text-[#1a472a] font-brand-serif">
                All Customer Accounts Are Current!
              </p>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                No outstanding balances or overdue invoices. Great job staying on top of Apopka collections!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="font-brand-serif font-bold text-sm text-[#1a472a] flex items-center justify-between">
                <span>Accounts With Outstanding Balances ({clientsWithBalance.length})</span>
                <span className="text-xs text-slate-500 font-sans font-normal">
                  Sorted by urgency / overdue aging
                </span>
              </div>

              {clientsWithBalance.map((client) => {
                const invoices = client.invoices || [];
                const hasOverdue = invoices.some((inv) => inv.status === 'overdue');
                const primaryInvoice = invoices.find((inv) => inv.status === 'overdue' || inv.status === 'pending');

                return (
                  <div
                    key={client.id}
                    className="p-5 sm:p-6 rounded-2xl bg-[#f4f8f2] border-2 border-rose-200/80 shadow-xs space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      {/* Left: Client Name, Address, Contact & Balance */}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#1a472a]">{client.id}</span>
                          <span>·</span>
                          <span className="font-medium text-slate-800">{client.neighborhood}</span>
                          <span>·</span>
                          <span className="font-mono text-[#b91c1c] font-bold">Gate: {client.gateCode}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <h4 className="font-brand-serif font-bold text-xl sm:text-2xl text-slate-900 leading-tight">
                            {client.name}
                          </h4>
                          {hasOverdue ? (
                            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-[#b91c1c]" />
                              <span>OVERDUE AGING</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                              PAYMENT PENDING
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-0.5">
                          <span className="flex items-center gap-1 text-slate-800 font-medium">
                            <MapPin className="w-3.5 h-3.5 text-[#1a472a]" />
                            <span>{client.address}</span>
                          </span>
                          <span>·</span>
                          <a
                            href={`tel:${client.phone.replace(/[^0-9]/g, '')}`}
                            className="flex items-center gap-1 font-mono text-[#1a472a] hover:underline font-semibold"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{client.phone}</span>
                          </a>
                        </div>
                      </div>

                      {/* Right: Balance Display & Quick Collection Buttons */}
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-[#c4d4c0]/60">
                        <div className="text-left lg:text-right font-mono tabular-nums">
                          <div className="text-xs text-slate-500 font-sans font-medium">
                            Total Amount Owed:
                          </div>
                          <div className="text-3xl font-bold text-[#b91c1c]">
                            ${client.outstandingBalance}
                          </div>
                          <div className="text-xs text-slate-500 font-sans">
                            {invoices.length} total invoice record(s)
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* 1-Tap Send Gmail Invoice / Payment Link */}
                          <button
                            type="button"
                            onClick={() =>
                              setGmailPaymentModalState({
                                client,
                                invoice: primaryInvoice,
                                mode: hasOverdue ? 'reminder' : 'invoice',
                              })
                            }
                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#ebf2e8] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 border border-[#1a472a] cursor-pointer shadow-xs transition-colors shrink-0"
                            title="Send HTML Invoice or Payment Reminder via Gmail with Google Pay, Stripe, Square & Zelle links"
                          >
                            <Mail className="w-3.5 h-3.5 text-[#b91c1c]" />
                            <span>Gmail Invoice</span>
                          </button>

                          {/* 1-Tap Collect Payment (Google Pay / Stripe / Square / Zelle QR) */}
                          <button
                            type="button"
                            onClick={() =>
                              setGmailPaymentModalState({
                                client,
                                invoice: primaryInvoice,
                                mode: 'collect',
                              })
                            }
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0"
                            title="Collect payment via Google Pay, Stripe, Square, Zelle, or Venmo QR & email receipt"
                          >
                            <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
                            <span>Collect Pay (G Pay / QR)</span>
                          </button>

                          {/* 1-Tap SMS Payment Reminder */}
                          <a
                            href={`sms:${client.phone.replace(/[^0-9+]/g, '')}?body=Hi%20${encodeURIComponent(
                              client.name.split(' ')[0]
                            )}!%20This%20is%20Jen%20from%20RedBud%20Lawn%20Maintenance.%20Friendly%20reminder%20that%20invoice%20${
                              primaryInvoice ? primaryInvoice.id : ''
                            }%20for%20$${client.outstandingBalance}%20is%20pending%20for%20service%20at%20${encodeURIComponent(
                              client.address
                            )}.%20You%20can%20pay%20with%20Google%20Pay%2C%20Card%2C%20or%20Zelle%20(redbudmaintenancellc@gmail.com).%20Thank%20you!`}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] text-xs font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer shadow-xs transition-colors shrink-0"
                            title="Send pre-filled polite payment reminder SMS"
                          >
                            <Send className="w-3.5 h-3.5 text-[#1a472a]" />
                            <span>SMS</span>
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Invoice Line Breakdown */}
                    {invoices.length > 0 && (
                      <div className="border border-[#c4d4c0] rounded-xl overflow-hidden bg-white text-xs">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#ebf0e6] border-b border-[#c4d4c0] text-[#1a472a] font-bold">
                              <th className="py-2.5 px-3">Invoice #</th>
                              <th className="py-2.5 px-3">Service Date</th>
                              <th className="py-2.5 px-3">Due Date</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3">Notes / Scope</th>
                              <th className="py-2.5 px-3 text-right">Amount</th>
                              <th className="py-2.5 px-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-sans">
                            {invoices.map((inv) => (
                              <tr key={inv.id} className="hover:bg-slate-50">
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                                  {inv.id}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                                  {inv.serviceDate}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                                  {inv.dueDate}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      inv.status === 'paid'
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : inv.status === 'overdue'
                                        ? 'bg-rose-100 text-rose-900 font-bold'
                                        : 'bg-amber-100 text-amber-900'
                                    }`}
                                  >
                                    {inv.status.toUpperCase()}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-700">
                                  {inv.notes || 'Lawn Maintenance Service'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                                  ${inv.amount}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setGmailPaymentModalState({
                                          client,
                                          invoice: inv,
                                          mode: inv.status === 'paid' ? 'receipt' : 'invoice',
                                        })
                                      }
                                      className="text-xs font-bold text-[#b91c1c] hover:underline cursor-pointer"
                                    >
                                      {inv.status === 'paid' ? '📧 Email Receipt' : '📧 Gmail Invoice'}
                                    </button>
                                    {inv.status !== 'paid' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setGmailPaymentModalState({
                                            client,
                                            invoice: inv,
                                            mode: 'collect',
                                          })
                                        }
                                        className="text-xs font-bold text-[#1a472a] hover:underline cursor-pointer"
                                      >
                                        💳 Collect Pay
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* STANDARD CLIENT PROFILES DIRECTORY VIEW */
        <>
          {/* 4 KPI Metrics Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold">Active Client Accounts</span>
                <Users className="w-4 h-4 text-[#1a472a]" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1a472a]">
                {activeCount}
                <span className="text-xs font-normal text-slate-500"> / {clients.length} Total</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Apopka residential & commercial contracts
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold">Cumulative Lifetime Value</span>
                <DollarSign className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                ${totalLtv.toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-800 font-semibold">
                Combined billing history across portfolio
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold">Average Client LTV</span>
                <Sparkles className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                ${avgLtv.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">
                Per customer account tenure
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold">10% Honor Discounts</span>
                <Percent className="w-4 h-4 text-[#b91c1c]" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#b91c1c]">
                {honorDiscountCount}
                <span className="text-xs font-normal text-slate-500"> Clients</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Veterans & Senior Citizens (65+)
              </div>
            </div>
          </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#dce7da] rounded-xl border border-[#c4d4c0] text-xs">
          {(
            [
              { id: 'All', label: `Active Directory (${activeDirectoryClients.length})` },
              { id: 'Active Recurring', label: `Recurring (${activeCount})` },
              { id: 'Pending Lead', label: 'Pending Leads' },
              { id: 'Honor Discounts', label: `10% Honor (${honorDiscountCount})` },
              { id: 'Placeholders', label: `Sample Placeholders (${samplePlaceholderClients.length})` },
              { id: 'Archived', label: `Archived / Removed (${archivedClients.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? tab.id === 'Archived'
                    ? 'bg-rose-800 text-white shadow-xs font-bold'
                    : 'bg-[#1a472a] text-white shadow-xs font-bold'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search client by name, address, phone..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
          />
        </div>
      </div>

      {/* Client Profiles List */}
      {filteredClients.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#f4f8f2] border-2 border-dashed border-[#c4d4c0] text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#1a472a]/10 text-[#1a472a] flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900 font-brand-serif">
              {clients.length === 0 ? 'No Clients in System Yet (Clean Slate)' : 'No matching client profiles found'}
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto mt-1">
              {clients.length === 0
                ? "Jen can snap photos of your physical paper invoices to automatically import all customer details, addresses, and agreed rates into the system!"
                : 'Try adjusting your search query or create a new client profile for your Apopka route.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {onOpenInvoiceScanner && (
              <button
                type="button"
                onClick={onOpenInvoiceScanner}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer shadow-xs inline-flex items-center gap-2"
              >
                <Camera className="w-4 h-4 text-slate-950" />
                <span>📸 Scan Paper Invoice (AI Auto-Import)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenAdd}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-semibold cursor-pointer shadow-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Client Manually</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredClients.map((client) => {
            const isExpanded = expandedClientId === client.id;
            const hasMilitary = client.appliedDiscountIds?.includes('disc-mil');
            const hasSenior = client.appliedDiscountIds?.includes('disc-senior');

            return (
              <div
                key={client.id}
                className="rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] overflow-hidden shadow-2xs hover:border-[#1a472a]/60 transition-all"
              >
                {/* Main Client Summary Header Row */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Left: Client Name, Address, Contact & Tags */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="font-mono font-semibold text-[#1a472a]">
                          {client.id}
                        </span>
                        <span>·</span>
                        <span className="font-medium text-slate-800">{client.neighborhood}</span>
                        <span>·</span>
                        <span>Turf: <strong>{client.grassType}</strong></span>
                        <span>·</span>
                        <span className="font-mono">
                          {client.totalLotAcres
                            ? `${client.totalLotAcres} Acres (~${client.lotSqFt.toLocaleString()} mowable sq ft)`
                            : `${client.lotSqFt.toLocaleString()} sq ft`}
                        </span>
                        <span>·</span>
                        <span className="font-mono text-[#b91c1c] font-bold">Gate: {client.gateCode}</span>
                        {(client.isSamplePlaceholder ||
                          ['cli-001', 'cli-002', 'cli-003', 'cli-004', 'cli-005'].includes(client.id)) && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono font-bold text-[10px]">
                            SAMPLE PLACEHOLDER
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="font-brand-serif font-bold text-xl sm:text-2xl text-slate-900 leading-tight">
                          {client.name}
                        </h4>
                        <span
                          className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                            client.status === 'Active Recurring'
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              : client.status === 'Pending Lead'
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : client.status === 'Archived'
                              ? 'bg-rose-100 text-rose-900 border border-rose-300'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {client.status === 'Archived'
                            ? `Archived (${client.archivedAt || 'Saved'})`
                            : client.status}
                        </span>
                        {Boolean(client.standingDocuments && client.standingDocuments.length > 0) && (
                          <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300 inline-flex items-center gap-1">
                            <FileText className="w-3 h-3 text-blue-700" />
                            <span>{client.standingDocuments?.length} Standing Doc(s)</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-0.5">
                        <span className="flex items-center gap-1 text-slate-800 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-[#1a472a]" />
                          <span>{client.address}</span>
                        </span>
                        <span>·</span>
                        <a
                          href={`tel:${client.phone.replace(/[^0-9]/g, '')}`}
                          className="flex items-center gap-1 font-mono text-[#1a472a] hover:underline font-semibold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{client.phone}</span>
                        </a>
                        {client.email && (
                          <>
                            <span>·</span>
                            <a
                              href={`mailto:${client.email}`}
                              className="flex items-center gap-1 text-slate-600 hover:text-[#1a472a] hover:underline"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>{client.email}</span>
                            </a>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right: Outstanding Balance, Lifetime Value & High-Priority Actions */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-[#c4d4c0]/60">
                      {Boolean((client.outstandingBalance || 0) > 0) && (
                        <div className="text-left lg:text-right font-mono tabular-nums p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                          <div className="text-[10px] text-rose-700 font-sans font-bold flex items-center gap-1 justify-end">
                            <AlertTriangle className="w-3 h-3 text-[#b91c1c]" />
                            <span>Unpaid Balance</span>
                          </div>
                          <div className="text-xl font-bold text-[#b91c1c]">
                            ${client.outstandingBalance}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenPaymentLogger(client)}
                            className="mt-1 text-[11px] font-bold text-[#1a472a] hover:underline flex items-center gap-1 ml-auto cursor-pointer"
                          >
                            <CreditCard className="w-3 h-3" />
                            <span>Record Pay</span>
                          </button>
                        </div>
                      )}

                      <div className="text-left lg:text-right font-mono tabular-nums">
                        <div className="text-xs text-slate-500 font-sans font-medium">
                          Customer Lifetime Value (LTV)
                        </div>
                        <div className="text-2xl font-bold text-[#1a472a]">
                          ${client.lifetimeValue.toLocaleString()}
                        </div>
                        <div className="text-xs text-slate-600 font-sans">
                          Member Since {client.memberSince} · {client.preferredDay} Route
                        </div>
                      </div>

                      {client.status === 'Archived' ? (
                        <button
                          type="button"
                          onClick={() => handleRestoreArchivedClient(client)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors shrink-0"
                        >
                          <RotateCcw className="w-4 h-4 text-emerald-200" />
                          <span>Restore Client & History</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAssignNewQuoteToClient(client)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors shrink-0"
                          title="Pre-populate Quote Builder with this client's profile & turf specs"
                        >
                          <FileText className="w-4 h-4 text-emerald-300" />
                          <span>Assign New Quote</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Honor Discount Badges & Operator Notes */}
                  <div className="p-3.5 rounded-xl bg-[#ebf2e8] border border-[#c4d4c0]/80 space-y-2 text-xs">
                    {(hasMilitary || hasSenior) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {hasMilitary && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#b91c1c] text-white font-bold text-[11px] shadow-2xs">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>★ 10% Military / Veteran Honor Discount</span>
                          </span>
                        )}
                        {hasSenior && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-800 text-white font-bold text-[11px] shadow-2xs">
                            <Tag className="w-3.5 h-3.5" />
                            <span>★ 10% Senior Citizen (65+) Honor Discount</span>
                          </span>
                        )}
                      </div>
                    )}

                    {client.notes && (
                      <p className="text-slate-800 leading-relaxed">
                        <strong className="text-[#1a472a]">Field & Property Notes:</strong> {client.notes}
                      </p>
                    )}

                    {/* Digitized Standing Documents Strip */}
                    {client.standingDocuments && client.standingDocuments.length > 0 && (
                      <div className="pt-2 border-t border-[#c4d4c0]/60 space-y-1.5">
                        <div className="font-bold text-[#1a472a] flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                          <FolderOpen className="w-3.5 h-3.5 text-blue-700" />
                          <span>Standing Digital Documents on File ({client.standingDocuments.length})</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {client.standingDocuments.map((doc) => (
                            <div
                              key={doc.id}
                              className="p-2.5 rounded-xl bg-white border border-blue-200 flex items-center justify-between gap-2 shadow-2xs"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate text-xs">
                                  {doc.title}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {doc.docType} · {doc.createdAt}
                                  {doc.agreedRecurringPrice ? ` · $${doc.agreedRecurringPrice}/cut` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setViewingStandingDoc({ client, doc })}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold text-[11px] border border-blue-200 shrink-0 cursor-pointer"
                              >
                                View Doc
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Strip: Service History Toggle + Edit / Remove / SMS Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#c4d4c0]/50 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedClientId(isExpanded ? null : client.id)
                      }
                      className="font-semibold text-[#1a472a] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="w-4 h-4" />
                          <span>Hide Service & Visit History ({client.serviceHistory?.length || 0})</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" />
                          <span>View Past Visits & Standing Docs ({client.serviceHistory?.length || 0})</span>
                        </>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {onOpenInvoiceScanner && (
                        <button
                          type="button"
                          onClick={onOpenInvoiceScanner}
                          className="px-3 py-1.5 rounded-lg border border-blue-300 bg-blue-50/70 hover:bg-blue-100 text-xs font-bold text-blue-950 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          title="Scan a paper agreement, invoice, or gate sheet into this customer's digital file"
                        >
                          <Camera className="w-3.5 h-3.5 text-blue-700" />
                          <span>Scan Paper Doc</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setGmailPaymentModalState({
                            client,
                            invoice: client.invoices?.[0],
                            mode: (client.outstandingBalance || 0) > 0 ? 'invoice' : 'receipt',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-[#1a472a] bg-white hover:bg-[#ebf2e8] text-xs font-bold text-[#1a472a] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5 text-[#b91c1c]" />
                        <span>
                          {(client.outstandingBalance || 0) > 0 ? 'Gmail Invoice' : 'Send Gmail Receipt'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setGmailPaymentModalState({
                            client,
                            invoice: client.invoices?.[0],
                            mode: 'collect',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Collect Pay (G Pay / QR)</span>
                      </button>

                      <a
                        href={`sms:${client.phone.replace(/[^0-9+]/g, '')}?body=Hi%20${encodeURIComponent(
                          client.name.split(' ')[0]
                        )}!%20Jesse%20here%20from%20RedBud%20Lawn%20Maintenance.`}
                        className="px-3 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#1a472a]" />
                        <span>SMS Client</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setAddressLookupBanner(null);
                          handleOpenEdit(client);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#c4d4c0] bg-[#fafcf9] hover:bg-[#ebf2e8] text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5 text-slate-600" />
                        <span>Edit</span>
                      </button>

                      {/* Safe Remove / Archive Button with Record Check */}
                      <button
                        type="button"
                        onClick={() => setRecordCheckClient(client)}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-[#b91c1c] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Remove or archive this client with full Record Check & Undo protection"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#b91c1c]" />
                        <span>{client.status === 'Archived' ? 'Delete' : 'Remove / Archive'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Service History Timeline */}
                {isExpanded && (
                  <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-2 bg-[#eef4ec] border-t border-[#c4d4c0]/80 space-y-3">
                    <div className="font-brand-serif font-bold text-xs text-[#1a472a] uppercase tracking-wider">
                      Service & Estimate History Timeline
                    </div>

                    {!client.serviceHistory || client.serviceHistory.length === 0 ? (
                      <p className="text-xs text-slate-500 italic">
                        No previous completed visits recorded yet. Tap "Assign New Quote" above to generate their first estimate.
                      </p>
                    ) : (
                      <div className="border border-[#c4d4c0] rounded-xl overflow-hidden bg-white">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#ebf0e6] border-b border-[#c4d4c0] text-[#1a472a] font-bold">
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Service Description</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-sans">
                            {client.serviceHistory.map((rec) => (
                              <tr key={rec.id} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                                  {rec.date}
                                </td>
                                <td className="py-2.5 px-3 font-medium text-slate-800">
                                  {rec.serviceSummary}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      rec.status === 'Completed'
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : rec.status === 'Scheduled'
                                        ? 'bg-blue-100 text-blue-900'
                                        : 'bg-amber-100 text-amber-900'
                                    }`}
                                  >
                                    {rec.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-[#1a472a]">
                                  ${rec.amount}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  )}

  {/* Record Payment / Invoice Logger Modal */}
  {loggingPaymentFor && (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-[#edf2ea] border-2 border-[#1a472a] shadow-2xl overflow-hidden my-auto flex flex-col">
        <div className="px-5 py-3.5 bg-[#1a472a] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-emerald-300" />
            <h3 className="font-brand-serif font-bold text-base text-white">
              Log Customer Payment
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setLoggingPaymentFor(null)}
            className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSavePayment} className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-white border border-[#c4d4c0] space-y-1">
            <span className="text-[11px] text-slate-500 font-semibold uppercase">Account</span>
            <div className="font-bold text-slate-900 text-sm">
              {loggingPaymentFor.client.name}
            </div>
            <div className="text-slate-600">
              {loggingPaymentFor.client.address}
            </div>
            <div className="font-mono text-[#b91c1c] font-bold">
              Current Outstanding: ${loggingPaymentFor.client.outstandingBalance || 0}
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Payment Amount Received ($) *</label>
            <input
              type="number"
              required
              min={1}
              value={payAmount}
              onChange={(e) => setPayAmount(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-slate-900 font-mono text-base font-bold focus:ring-2 focus:ring-[#1a472a]"
            />
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Payment Method</label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as any)}
              className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-slate-900 font-medium"
            >
              <option value="zelle">Zelle (redbudmaintenancellc@gmail.com)</option>
              <option value="cash">Cash (Direct to Jesse in field)</option>
              <option value="check">Paper Check</option>
              <option value="venmo">Venmo</option>
              <option value="card">Credit / Debit Card</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Transaction Reference / Memo</label>
            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="e.g. Zelle conf #88219 or Handed cash at truck"
              className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#c4d4c0]">
            <button
              type="button"
              onClick={() => setLoggingPaymentFor(null)}
              className="px-4 py-2 rounded-xl border border-[#c4d4c0] bg-white hover:bg-[#dce7da] text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold cursor-pointer shadow-xs inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>Record & Update Balance</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )}

  {/* Add / Edit Client Profile Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-[#edf2ea] border-2 border-[#1a472a] shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
            <div className="px-5 py-3.5 bg-[#1a472a] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <RedbudTreeVector size={28} inverted={true} />
                <h3 className="font-brand-serif font-bold text-lg text-white">
                  {editingClient ? `Edit Profile: ${editingClient.name}` : 'Create New Client Profile'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Customer Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Marcus Vance"
                    className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-slate-900 font-medium focus:ring-2 focus:ring-[#1a472a]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Contact Phone Number *</label>
                  <input
                    type="text"
                    required
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="e.g. (407) 555-0194"
                    className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-slate-900 font-mono focus:ring-2 focus:ring-[#1a472a]"
                  />
                </div>
              </div>

              <div className="space-y-2.5 p-3.5 rounded-2xl bg-white border-2 border-[#1a472a]/30 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-[#1a472a]" />
                    <span>Property Street Address (Auto-Fills Lot Acreage, Satellite & Zillow Mowable Sq Ft) *</span>
                  </label>
                  <button
                    type="button"
                    disabled={isLookingUpAddress}
                    onClick={() => handleLookupAddressSpecs()}
                    className="px-3.5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60 shrink-0"
                    title="Automatically look up total parcel acreage, satellite mowable turf sq ft, Zillow/County GIS report, and landscaping tier from the address"
                  >
                    {isLookingUpAddress ? (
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={formData.address || ''}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleLookupAddressSpecs();
                      }
                    }}
                    placeholder="e.g. 1414 Majestic Oak Dr, Apopka, FL 32712"
                    className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-slate-900 font-medium focus:ring-2 focus:ring-[#1a472a]"
                  />

                  <input
                    type="text"
                    value={formData.neighborhood || ''}
                    onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                    placeholder="Neighborhood (auto-filled, e.g. Rock Springs Ridge)"
                    className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-slate-900 focus:ring-2 focus:ring-[#1a472a]"
                  />
                </div>

                {addressLookupBanner && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-[11px] font-medium">
                    {addressLookupBanner}
                  </div>
                )}

                {lookupResult && (
                  <div className="p-3 rounded-xl bg-[#f4f8f2] border border-[#1a472a]/25 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-5 relative rounded-xl overflow-hidden border border-[#c4d4c0] bg-slate-900 aspect-16/10">
                        <img
                          src={lookupResult.satelliteImageUrl}
                          alt={`Aerial satellite view of ${lookupResult.formattedAddress}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-mono font-bold">
                          Satellite · {lookupResult.totalLotAcres} Acres
                        </div>
                        {lookupResult.parcelId && (
                          <div className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-emerald-950/85 text-emerald-200 text-[10px] font-mono">
                            Parcel #{lookupResult.parcelId}
                          </div>
                        )}
                      </div>

                      <div className="sm:col-span-7 space-y-1.5 text-[11px]">
                        <div className="font-bold text-[#1a472a] flex items-center justify-between">
                          <span>Aerial & Parcel Mowable Turf Breakdown</span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-900 text-white font-mono text-[10px] uppercase">
                            {lookupResult.lotTier} Tier · ~${lookupResult.suggestedPerCutPrice}/cut
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 p-2 rounded-lg bg-white border border-[#c4d4c0]">
                          <div>
                            <span className="text-slate-500 block text-[10px]">Total Deeded Parcel</span>
                            <span className="font-mono font-bold text-slate-900">
                              {lookupResult.totalLotAcres} ac ({lookupResult.totalLotSqFt.toLocaleString()} ft²)
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">Home & Garage Footprint</span>
                            <span className="font-mono font-semibold text-rose-800">
                              -{lookupResult.buildingFootprintSqFt.toLocaleString()} ft²
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">
                              Driveway / {lookupResult.hasPool ? 'Pool / ' : ''}Beds
                            </span>
                            <span className="font-mono font-semibold text-amber-800">
                              -{lookupResult.hardscapeAndCanopySqFt.toLocaleString()} ft²
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">Net Mowable Turf</span>
                            <span className="font-mono font-bold text-emerald-900">
                              ~{lookupResult.mowableTurfSqFt.toLocaleString()} ft²
                            </span>
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-600 leading-snug">
                          <strong>Sources:</strong> {lookupResult.dataSourceSummary}
                        </p>
                      </div>
                    </div>

                    {lookupResult.groundingLinks && lookupResult.groundingLinks.length > 0 && (
                      <div className="pt-1.5 border-t border-[#c4d4c0] flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold text-slate-700">Verify Property Reports:</span>
                        {lookupResult.groundingLinks.slice(0, 5).map((link, idx) => (
                          <a
                            key={`${link.uri}-${idx}`}
                            href={link.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-[#c4d4c0] text-[10px] font-semibold text-[#1a472a] inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate max-w-[180px]">{link.title}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Gate Code</label>
                  <input
                    type="text"
                    value={formData.gateCode || ''}
                    onChange={(e) => setFormData({ ...formData, gateCode: e.target.value })}
                    placeholder="e.g. #4821 or None"
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-slate-900 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Turf Type</label>
                  <select
                    value={formData.grassType || 'St. Augustine (Floratam)'}
                    onChange={(e) => setFormData({ ...formData, grassType: e.target.value as GrassType })}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-slate-900"
                  >
                    <option value="St. Augustine (Floratam)">St. Augustine (Floratam)</option>
                    <option value="Bahia Turf">Bahia Turf</option>
                    <option value="Zoysia">Zoysia</option>
                    <option value="Bermuda">Bermuda</option>
                    <option value="Mixed Florida Turf">Mixed Florida Turf</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Total Parcel (Acres)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.totalLotAcres || 0.25}
                    onChange={(e) => {
                      const acres = Number(e.target.value);
                      const totalSq = Math.round(acres * 43560);
                      const mowable = Math.round((totalSq * 0.65) / 50) * 50;
                      const tier: LotTier =
                        mowable < 5000
                          ? 'small'
                          : mowable <= 10000
                          ? 'standard'
                          : mowable <= 18000
                          ? 'large'
                          : 'estate';
                      setFormData({
                        ...formData,
                        totalLotAcres: acres,
                        totalLotSqFt: totalSq,
                        lotSqFt: mowable,
                        lotTier: tier,
                      });
                    }}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-slate-900 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Mowable Turf (Sq Ft)</label>
                  <input
                    type="number"
                    value={formData.lotSqFt || 8500}
                    onChange={(e) => {
                      const sq = Number(e.target.value);
                      const tier: LotTier =
                        sq < 5000 ? 'small' : sq <= 10000 ? 'standard' : sq <= 18000 ? 'large' : 'estate';
                      setFormData({ ...formData, lotSqFt: sq, lotTier: tier });
                    }}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Preferred Route Day (All 7 Days & Weekends)</label>
                  <select
                    value={formData.preferredDay || 'Thursday'}
                    onChange={(e) => {
                      const selectedDay = e.target.value;
                      const isEveryOtherWeekend = selectedDay.toLowerCase().includes('every other');
                      setFormData({
                        ...formData,
                        preferredDay: selectedDay,
                        frequency:
                          isEveryOtherWeekend && formData.frequency === 'Weekly (Wet Season)'
                            ? 'Every Other Weekend'
                            : formData.frequency,
                      });
                    }}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-slate-900"
                  >
                    {ALL_ROUTE_DAYS.map((dayOpt) => (
                      <option key={dayOpt.value} value={dayOpt.value}>
                        {dayOpt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Service Frequency</label>
                  <select
                    value={formData.frequency || 'Weekly (Wet Season)'}
                    onChange={(e) => setFormData({ ...formData, frequency: e.target.value as FrequencyType })}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-slate-900"
                  >
                    {ALL_FREQUENCIES.map((freqOpt) => (
                      <option key={freqOpt} value={freqOpt}>
                        {freqOpt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Account Status</label>
                  <select
                    value={formData.status || 'Active Recurring'}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-slate-900"
                  >
                    <option value="Active Recurring">Active Recurring</option>
                    <option value="Pending Lead">Pending Lead</option>
                    <option value="Seasonal">Seasonal</option>
                    <option value="Past">Past</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>
              </div>

              {/* 10% Honor Discounts */}
              <div className="space-y-1.5 p-3 rounded-xl bg-[#ebf0e6] border border-[#c4d4c0]">
                <label className="font-bold text-[#1a472a]">Honor Discounts Eligibility</label>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={formData.appliedDiscountIds?.includes('disc-mil')}
                      onChange={() => toggleDiscountSelection('disc-mil')}
                      className="rounded accent-[#1a472a]"
                    />
                    <span>★ 10% Military / Veteran Honor Discount</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={formData.appliedDiscountIds?.includes('disc-senior')}
                      onChange={() => toggleDiscountSelection('disc-senior')}
                      className="rounded accent-[#1a472a]"
                    />
                    <span>★ 10% Senior Citizen (65+) Honor Discount</span>
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-800">Client Preferences & Field Inspection Notes</label>
                <textarea
                  rows={3}
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Notes on dogs, sprinkler heads, gate latches, or hedge heights..."
                  className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-slate-900"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#c4d4c0]">
                <div>
                  {editingClient && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddModal(false);
                        setRecordCheckClient(editingClient);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#b91c1c] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove / Archive Client...</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 rounded-xl border border-[#c4d4c0] bg-white hover:bg-[#dce7da] text-slate-700 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold cursor-pointer shadow-xs"
                  >
                    {editingClient ? 'Save Changes' : 'Create Profile'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Record Check & Safe Removal / Archive Modal */}
      {recordCheckClient && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#f4f8f2] border-2 border-[#1a472a] shadow-2xl overflow-hidden my-auto p-5 sm:p-6 space-y-4 text-xs animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#c4d4c0]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-900 border border-amber-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6 text-[#1a472a]" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-[#1a472a]">
                    Record Safety Check Before Removal
                  </span>
                  <h3 className="font-brand-serif text-xl font-bold text-slate-900 mt-0.5">
                    {recordCheckClient.name}
                  </h3>
                  <p className="text-slate-600">{recordCheckClient.address}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRecordCheckClient(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Record Check Audit Table */}
            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Account Record Check Summary</span>
                {recordCheckClient.isSamplePlaceholder ||
                ['cli-001', 'cli-002', 'cli-003', 'cli-004', 'cli-005'].includes(recordCheckClient.id) ? (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300 font-mono font-bold text-[10px]">
                    Pre-Loaded Sample Placeholder
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 border border-emerald-300 font-mono font-bold text-[10px]">
                    Real Customer Record
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                  <span className="text-[10px] text-slate-500 block">Past Visits</span>
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {recordCheckClient.serviceHistory?.length || 0}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                  <span className="text-[10px] text-slate-500 block">Invoices</span>
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {recordCheckClient.invoices?.length || 0}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                  <span className="text-[10px] text-slate-500 block">Standing Docs</span>
                  <span className="font-mono font-bold text-sm text-blue-900">
                    {recordCheckClient.standingDocuments?.length || 0}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                  <span className="text-[10px] text-slate-500 block">Unpaid Balance</span>
                  <span
                    className={`font-mono font-bold text-sm ${
                      (recordCheckClient.outstandingBalance || 0) > 0
                        ? 'text-[#b91c1c]'
                        : 'text-emerald-800'
                    }`}
                  >
                    ${recordCheckClient.outstandingBalance || 0}
                  </span>
                </div>
              </div>

              <p className="text-slate-600 leading-relaxed">
                <strong>Why we check first:</strong> Moving a customer to the{' '}
                <strong>Archived / Removed Bin</strong> hides them from your active directory and routes while keeping 100% of their service history, invoices, and standing documents safe so you can undo it anytime.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              {recordCheckClient.status !== 'Archived' && (
                <button
                  type="button"
                  onClick={() => handleArchiveClientSafely(recordCheckClient)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Archive className="w-4 h-4 text-emerald-300" />
                  <span>Move to Archived / Removed Bin (Recommended — Keeps History & Undo)</span>
                </button>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#c4d4c0]">
                <button
                  type="button"
                  onClick={() => handlePermanentDeleteWithUndo(recordCheckClient)}
                  className="px-3.5 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-[#b91c1c] font-bold inline-flex items-center gap-1.5 cursor-pointer border border-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Record (Still Undoable This Session)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRecordCheckClient(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-[#c4d4c0] text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Standing Digital Document Viewer Modal */}
      {viewingStandingDoc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
        >
          <div className="w-full max-w-xl rounded-3xl bg-[#f4f8f2] border-2 border-[#1a472a] shadow-2xl overflow-hidden my-auto p-5 sm:p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#c4d4c0]">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-900">
                  {viewingStandingDoc.doc.docType}
                </span>
                <h3 className="font-brand-serif text-xl font-bold text-slate-900 mt-1">
                  {viewingStandingDoc.doc.title}
                </h3>
                <p className="text-slate-600">
                  Customer: <strong>{viewingStandingDoc.client.name}</strong> · Digitized on {viewingStandingDoc.doc.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingStandingDoc(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-[#c4d4c0] space-y-2">
              <div className="font-bold text-[#1a472a]">Summary & Standing Instructions:</div>
              <p className="text-slate-800 leading-relaxed">{viewingStandingDoc.doc.summary}</p>
              {viewingStandingDoc.doc.specialInstructions && (
                <p className="text-amber-950 bg-amber-50 p-2 rounded-lg border border-amber-200">
                  <strong>Standing Field Note:</strong> {viewingStandingDoc.doc.specialInstructions}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <div className="font-bold text-slate-800">Full Digitized Document Text:</div>
              <pre className="p-3.5 rounded-2xl bg-slate-900 text-emerald-100 font-mono text-[11px] whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                {viewingStandingDoc.doc.extractedText}
              </pre>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#c4d4c0]">
              <button
                type="button"
                onClick={() =>
                  speak(
                    `${viewingStandingDoc.doc.title}. ${viewingStandingDoc.doc.summary}`
                  )
                }
                className="px-3.5 py-2 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] font-bold cursor-pointer"
              >
                🔊 Read Aloud
              </button>
              <button
                type="button"
                onClick={() => setViewingStandingDoc(null)}
                className="px-5 py-2 rounded-xl bg-[#1a472a] text-white font-bold hover:bg-[#143921] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gmail Invoicing, Receipts & Google Pay / Stripe / Square / Zelle Collection Modal */}
      <GmailPaymentCollectionModal
        isOpen={Boolean(gmailPaymentModalState)}
        onClose={() => setGmailPaymentModalState(null)}
        client={gmailPaymentModalState?.client || null}
        invoice={gmailPaymentModalState?.invoice}
        initialMode={gmailPaymentModalState?.mode || 'invoice'}
        onRecordPaymentAndUpdateClient={(updatedClient) => {
          onUpdateClient(updatedClient);
        }}
      />
    </div>
  );
};
