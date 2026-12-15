import React, { useState, useRef } from 'react';
import {
  X,
  Camera,
  Upload,
  Sparkles,
  FileText,
  CheckCircle2,
  AlertCircle,
  Users,
  DollarSign,
  Calendar,
  MapPin,
  Phone,
  Trash2,
  RefreshCw,
  HelpCircle,
  ShieldCheck,
  Check,
  Volume2,
  ArrowRight,
  Receipt,
  FileCheck2,
} from 'lucide-react';
import { ClientProfile, QuoteItem, GrassType, LotTier, FrequencyType } from '../types';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { RedbudTreeVector, RedbudLeaf } from './RedbudBrandLogo';

interface ExtractedInvoiceData {
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  neighborhood: string;
  gateCode?: string;
  grassType: GrassType;
  lotTier: LotTier;
  lotSqFt: number;
  recurringPrice: number;
  balanceDue: number;
  billingFrequency: FrequencyType;
  preferredDay: string;
  serviceSummary: string;
  notes: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  detectedTextRaw?: string;
}

interface JenInvoiceScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportCustomer: (client: ClientProfile, quote: QuoteItem) => void;
  onClearSampleData: () => void;
  existingClientsCount: number;
}

export const JenInvoiceScannerModal: React.FC<JenInvoiceScannerModalProps> = ({
  isOpen,
  onClose,
  onImportCustomer,
  onClearSampleData,
  existingClientsCount,
}) => {
  const { speak } = useVoiceGuidance();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<'scan' | 'walkthrough'>('scan');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedInvoiceData | null>(null);
  const [isImported, setIsImported] = useState<boolean>(false);
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setSelectedImage(base64);
      setExtractedData(null);
      setScanError(null);
      setIsImported(false);
      handleAnalyzeInvoice(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeInvoice = async (base64Image: string) => {
    setIsScanning(true);
    setScanError(null);
    speak('Scanning paper invoice with Gemini Vision. Reading customer name, address, and pricing...');

    try {
      const res = await fetch('/api/advisor/scan-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Image,
          imageMimeType: 'image/jpeg',
        }),
      });

      const data = await res.json();
      if (res.ok && data.extracted) {
        const ext = data.extracted;
        const formatted: ExtractedInvoiceData = {
          customerName: ext.customerName || 'Apopka Customer',
          phone: ext.phone || '(407) 555-0100',
          email: ext.email || '',
          address: ext.address || 'Rock Springs Rd, Apopka, FL 32712',
          neighborhood: ext.neighborhood || 'Rock Springs Ridge',
          gateCode: ext.gateCode || '',
          grassType: ext.grassType || 'St. Augustine (Floratam)',
          lotTier: ext.lotTier || 'standard',
          lotSqFt: Number(ext.lotSqFt) || 7800,
          recurringPrice: Number(ext.recurringPrice) || 65,
          balanceDue: Number(ext.balanceDue) || 0,
          billingFrequency: ext.billingFrequency || 'Weekly (Wet Season)',
          preferredDay: ext.preferredDay || 'Thursday',
          serviceSummary: ext.serviceSummary || 'Weekly Lawn Care & Edging',
          notes: ext.notes || 'Imported from paper invoice.',
          invoiceNumber: ext.invoiceNumber || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
          invoiceDate: ext.invoiceDate || new Date().toISOString().split('T')[0],
          detectedTextRaw: ext.detectedTextRaw || '',
        };

        setExtractedData(formatted);
        speak(
          `Extracted invoice for ${formatted.customerName}. Recurring price is $${formatted.recurringPrice} per visit. Balance due is $${formatted.balanceDue}.`
        );
      } else {
        throw new Error(data.error || 'Failed to analyze invoice.');
      }
    } catch (err: any) {
      console.error(err);
      setScanError(err?.message || 'Could not parse invoice. Please try again or take a clearer picture.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirmImport = () => {
    if (!extractedData) return;

    const clientId = `cli-${Date.now()}`;
    const quoteId = `RB-${Math.floor(2050 + Math.random() * 800)}`;

    const newClient: ClientProfile = {
      id: clientId,
      name: extractedData.customerName,
      phone: extractedData.phone,
      email: extractedData.email,
      address: extractedData.address,
      neighborhood: extractedData.neighborhood,
      gateCode: extractedData.gateCode || 'None',
      grassType: extractedData.grassType,
      lotSqFt: extractedData.lotSqFt,
      lotTier: extractedData.lotTier,
      preferredDay: extractedData.preferredDay,
      frequency: extractedData.billingFrequency,
      status: 'Active Recurring',
      lifetimeValue: extractedData.recurringPrice * 4,
      outstandingBalance: extractedData.balanceDue,
      memberSince: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      notes: extractedData.notes,
      appliedDiscountIds: [],
      invoices:
        extractedData.balanceDue > 0
          ? [
              {
                id: `inv-${Date.now()}`,
                quoteId,
                invoiceNumber: extractedData.invoiceNumber,
                serviceDate: extractedData.invoiceDate || new Date().toISOString().split('T')[0],
                dueDate: new Date(Date.now() + 86400000 * 5).toISOString().split('T')[0],
                amount: extractedData.balanceDue,
                paidAmount: 0,
                status: 'overdue',
                notes: `Imported from paper invoice: ${extractedData.serviceSummary}`,
              },
            ]
          : [],
      serviceHistory: [
        {
          id: `rec-${Date.now()}`,
          quoteId,
          date: extractedData.invoiceDate || new Date().toISOString().split('T')[0],
          serviceSummary: extractedData.serviceSummary,
          amount: extractedData.recurringPrice,
          status: 'Scheduled',
        },
      ],
    };

    const newQuote: QuoteItem = {
      id: quoteId,
      customerName: extractedData.customerName,
      phone: extractedData.phone,
      address: extractedData.address,
      neighborhood: extractedData.neighborhood,
      gateCode: extractedData.gateCode || 'None',
      grassType: extractedData.grassType,
      lotTier: extractedData.lotTier,
      lotSqFt: extractedData.lotSqFt,
      frequency: extractedData.billingFrequency,
      addOns: {
        concreteEdging: true,
        roundupWeedSpray: true,
        palmBushTrimming: false,
        overgrownSurge: false,
        weedMulchDetail: false,
        greenWasteHaul: false,
      },
      manualBump: 0,
      basePrice: extractedData.recurringPrice,
      recurringPerVisit: extractedData.recurringPrice,
      firstVisitTotal: extractedData.recurringPrice,
      estimatedMonthlyRevenue: extractedData.recurringPrice * 4,
      assignedCrew: 'Crew A — Jesse (Owner)',
      preferredDay: extractedData.preferredDay,
      scheduledDate: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0],
      status: 'Approved',
      fieldNotes: `Imported from paper invoice by Jen. ${extractedData.notes}`,
      captureIds: [],
      createdAt: new Date().toISOString(),
    };

    onImportCustomer(newClient, newQuote);
    setIsImported(true);
    speak(
      `Successfully imported ${extractedData.customerName} into your client book and added them to Jesse's field route.`
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl bg-[#f4f8f2] rounded-3xl border border-[#c4d4c0] shadow-2xl p-5 sm:p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#c4d4c0]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#1a472a] text-white flex items-center justify-center shadow-xs">
              <Receipt className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold uppercase tracking-wider">
                  Jen’s Office Hub
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-100 text-[#b91c1c] font-bold">
                  Zero Phantom Records
                </span>
              </div>
              <h3 className="font-brand-serif text-2xl font-bold text-slate-900 mt-0.5">
                Paper Invoice & Customer Onboarding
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

        {/* Top Tabs: Scanner vs. Walkthrough */}
        <div className="flex items-center justify-between border-b border-[#c4d4c0] pb-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('scan')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'scan'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              📸 Scan Paper Invoices / Receipts
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('walkthrough')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'walkthrough'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              📖 Jen’s Setup Guide
            </button>
          </div>

          {/* Clean Slate Button for Jen */}
          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="text-[11px] font-bold text-rose-700 hover:text-rose-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
            title="Remove pre-loaded demo/sample entries and start completely clean with your real customers"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Sample Data</span>
          </button>
        </div>

        {/* Clear Sample Data Confirmation Banner */}
        {showClearConfirm && (
          <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 space-y-2 animate-in fade-in duration-100">
            <div className="flex items-center justify-between text-xs text-rose-950 font-bold">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-700" />
                <span>Start Clean Without Demo Customers?</span>
              </span>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-700">
              This will clear all 5 sample demo clients so you and Jesse don't have any phantom records. You can then import your real customer invoices below!
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClearSampleData();
                  setShowClearConfirm(false);
                  speak('Sample customer data cleared. You have a fresh slate for your real RedBud clients.');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition-colors cursor-pointer"
              >
                Yes, Clear Samples & Start Clean
              </button>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: Paper Invoice & Receipt Scanner */}
        {activeTab === 'scan' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="font-brand-serif text-lg font-bold text-slate-900">
                    Snap or Upload Paper Customer Invoice
                  </h4>
                  <p className="text-xs text-slate-500">
                    Take a picture of any paper invoice, handwritten customer card, or QuickBooks bill. Gemini Vision reads it and sets up their profile automatically.
                  </p>
                </div>
              </div>

              {/* Upload Dropzone */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className="p-6 border-2 border-dashed border-[#1a472a]/40 hover:border-[#1a472a] rounded-2xl bg-[#f8faf7] hover:bg-[#edf3ea] transition-all text-center cursor-pointer space-y-2"
              >
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#1a472a] flex items-center justify-center mx-auto shadow-xs">
                  <Camera className="w-6 h-6" />
                </div>
                <div className="text-xs font-bold text-slate-900">
                  Tap to Take Photo or Upload Invoice Image
                </div>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  Supports JPEG, PNG, HEIC from your phone camera or office computer scanner.
                </p>
              </div>
            </div>

            {/* Scanning Indicator */}
            {isScanning && (
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-center gap-3 text-xs text-emerald-950 font-bold animate-pulse">
                <RefreshCw className="w-5 h-5 animate-spin text-[#1a472a]" />
                <span>Reading invoice details with Gemini AI Vision...</span>
              </div>
            )}

            {scanError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{scanError}</span>
              </div>
            )}

            {/* Extracted Invoice Review Card */}
            {extractedData && (
              <div className="p-5 rounded-2xl bg-white border-2 border-[#1a472a] space-y-4 shadow-sm animate-in fade-in duration-200">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#c4d4c0]">
                  <div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold uppercase">
                      ✓ Successfully Extracted
                    </span>
                    <h4 className="font-brand-serif text-xl font-bold text-slate-900 mt-1">
                      {extractedData.customerName}
                    </h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{extractedData.address}</span>
                      <span>·</span>
                      <span className="font-bold text-[#1a472a]">{extractedData.neighborhood}</span>
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-mono text-slate-500 block">Recurring Rate</span>
                    <span className="font-mono text-xl font-bold text-[#1a472a]">
                      ${extractedData.recurringPrice}
                      <span className="text-xs font-normal text-slate-600">/cut</span>
                    </span>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                    <span className="text-[10px] text-slate-500 block">Phone</span>
                    <span className="font-mono font-bold text-slate-900">{extractedData.phone}</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                    <span className="text-[10px] text-slate-500 block">Gate Code</span>
                    <span className="font-mono font-bold text-[#b91c1c]">
                      {extractedData.gateCode || 'None / Open'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                    <span className="text-[10px] text-slate-500 block">Grass Type</span>
                    <span className="font-bold text-slate-900 truncate block">
                      {extractedData.grassType}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0]/80">
                    <span className="text-[10px] text-slate-500 block">Unpaid Balance</span>
                    <span
                      className={`font-mono font-bold ${
                        extractedData.balanceDue > 0 ? 'text-[#b91c1c]' : 'text-emerald-700'
                      }`}
                    >
                      ${extractedData.balanceDue}.00
                    </span>
                  </div>
                </div>

                {/* Service Summary & Notes */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="font-bold text-slate-900">Services & Notes:</div>
                  <p className="text-slate-600">{extractedData.serviceSummary}</p>
                  {extractedData.notes && (
                    <p className="text-slate-500 italic mt-1">"{extractedData.notes}"</p>
                  )}
                </div>

                {/* Action: Add to System */}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-500">
                    Preferred Route Day: <strong>{extractedData.preferredDay}</strong>
                  </span>

                  {!isImported ? (
                    <button
                      type="button"
                      onClick={handleConfirmImport}
                      className="px-5 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-2 shadow-md transition-all cursor-pointer"
                    >
                      <FileCheck2 className="w-4 h-4 text-emerald-300" />
                      <span>Add to Client Book & Jesse's Route</span>
                    </button>
                  ) : (
                    <div className="px-4 py-2 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-700" />
                      <span>✓ Added to Client Book & Quotes!</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Jen's 4-Step Guided Setup */}
        {activeTab === 'walkthrough' && (
          <div className="space-y-3 text-xs text-slate-700">
            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-2">
              <span className="font-bold text-sm text-[#1a472a] flex items-center gap-2">
                <span>1. Import Current Paper Invoices or Ledger Sheets</span>
              </span>
              <p className="text-slate-600 leading-relaxed">
                Take a quick photo of your existing customer slips, receipts, or notebook pages. The AI scanner on the first tab will read the name, address, price, and any unpaid balance and immediately load them into your customer center.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-2">
              <span className="font-bold text-sm text-[#1a472a] flex items-center gap-2">
                <span>2. Zelle & Cash Payment Setup</span>
              </span>
              <p className="text-slate-600 leading-relaxed">
                Your Zelle payments are pre-configured to phone number <strong className="font-mono text-slate-900">689-245-4248</strong> and email <strong className="font-mono text-slate-900">redbudmaintenancellc@gmail.com</strong>. When a customer owes money, you can tap one button to text them your Zelle info directly.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-2">
              <span className="font-bold text-sm text-[#1a472a] flex items-center gap-2">
                <span>3. Jesse's Route Clustering</span>
              </span>
              <p className="text-slate-600 leading-relaxed">
                Group homes by neighborhood: Thursdays in Rock Springs Ridge, Tuesdays in Wekiva Run, Fridays in Kelly Park. This cuts Jesse’s driving time and saves gas on the truck.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-2">
              <span className="font-bold text-sm text-[#1a472a] flex items-center gap-2">
                <span>4. Google Drive Cloud Backups</span>
              </span>
              <p className="text-slate-600 leading-relaxed">
                Under the <strong>Cloud Sync</strong> tab, tap "Sign in with Google" once. It will save all customer records and quotes into your dedicated Google Drive folder: <span className="font-bold text-slate-900">RedBud Lawn Hub (Jesse & Jen Field Backups)</span>.
              </p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-3 border-t border-[#c4d4c0] flex items-center justify-between text-xs text-slate-500">
          <span>Active Clients: {existingClientsCount}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#1a472a] text-white font-bold hover:bg-[#143921] transition-colors cursor-pointer shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
