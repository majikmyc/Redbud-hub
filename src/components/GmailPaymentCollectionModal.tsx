import React, { useEffect, useState, useCallback } from 'react';
import {
  Mail,
  CreditCard,
  Send,
  CheckCircle2,
  X,
  QrCode,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Copy,
  Check,
  DollarSign,
  Receipt,
  Settings,
  Inbox,
  AlertCircle,
  Smartphone,
} from 'lucide-react';
import QRCode from 'qrcode';
import { User } from 'firebase/auth';
import { ClientInvoiceRecord, ClientProfile } from '../types';
import {
  googleSignIn,
  initAuth,
  getAccessToken,
} from '../services/googleDriveService';
import {
  PaymentGatewayConfig,
  GmailBillingMessageSummary,
  loadPaymentGatewayConfig,
  savePaymentGatewayConfig,
  buildInvoiceOrReceiptEmailContent,
  buildCustomerPaymentCheckoutUrl,
  sendGmailMessage,
  fetchRecentBillingEmails,
  triggerNativeGooglePaySheet,
} from '../services/gmailInvoicingService';

interface GmailPaymentCollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: ClientProfile | null;
  invoice?: ClientInvoiceRecord;
  initialMode?: 'invoice' | 'receipt' | 'reminder' | 'collect';
  onRecordPaymentAndUpdateClient: (
    updatedClient: ClientProfile,
    amountPaid: number,
    method: string,
    note: string
  ) => void;
}

export const GmailPaymentCollectionModal: React.FC<GmailPaymentCollectionModalProps> = ({
  isOpen,
  onClose,
  client,
  invoice,
  initialMode = 'invoice',
  onRecordPaymentAndUpdateClient,
}) => {
  const [activeTab, setActiveTab] = useState<'email' | 'collect' | 'inbox' | 'setup'>(
    initialMode === 'collect' ? 'collect' : 'email'
  );
  const [emailMode, setEmailMode] = useState<'invoice' | 'receipt' | 'reminder'>(
    initialMode === 'receipt' || initialMode === 'reminder' ? initialMode : 'invoice'
  );

  // Google OAuth state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Payment Gateway Configuration
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig>(() =>
    loadPaymentGatewayConfig()
  );

  // Email Composer State
  const [recipientEmail, setRecipientEmail] = useState<string>('');
  const [customSubject, setCustomSubject] = useState<string>('');
  const [amount, setAmount] = useState<number>(65);
  const [paymentMethod, setPaymentMethod] = useState<
    'google_pay' | 'stripe' | 'square' | 'zelle' | 'venmo' | 'cash' | 'check'
  >('google_pay');
  const [transactionNote, setTransactionNote] = useState<string>('');

  // Mandatory Explicit User Confirmation State before sending Gmail message
  const [showSendConfirmation, setShowSendConfirmation] = useState<boolean>(false);
  const [isSendingGmail, setIsSendingGmail] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Collect Payment & QR State
  const [selectedRail, setSelectedRail] = useState<'google_pay' | 'stripe' | 'square' | 'zelle' | 'venmo'>('google_pay');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [isProcessingGPay, setIsProcessingGPay] = useState<boolean>(false);
  const [autoEmailReceiptAfterPay, setAutoEmailReceiptAfterPay] = useState<boolean>(true);

  // Gmail Billing Inbox State
  const [inboxMessages, setInboxMessages] = useState<GmailBillingMessageSummary[]>([]);
  const [isLoadingInbox, setIsLoadingInbox] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
      },
      () => {
        setGoogleUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!client) return;
    setRecipientEmail(client.email || '');
    const defaultAmt = invoice
      ? Math.max(0, invoice.amount - (invoice.paidAmount || 0)) || invoice.amount
      : client.outstandingBalance && client.outstandingBalance > 0
      ? client.outstandingBalance
      : 65;
    setAmount(defaultAmt);
    setActiveTab(initialMode === 'collect' ? 'collect' : 'email');
    if (initialMode === 'receipt' || initialMode === 'reminder' || initialMode === 'invoice') {
      setEmailMode(initialMode);
    }
    setShowSendConfirmation(false);
    setStatusBanner(null);
  }, [client, invoice, initialMode, isOpen]);

  const generatedEmail = React.useMemo(() => {
    if (!client) return { subject: '', plainText: '', htmlBody: '' };
    return buildInvoiceOrReceiptEmailContent({
      mode: emailMode,
      client: { ...client, email: recipientEmail },
      invoice,
      amount,
      paymentMethod,
      transactionNote,
      config: gatewayConfig,
    });
  }, [client, recipientEmail, emailMode, invoice, amount, paymentMethod, transactionNote, gatewayConfig]);

  useEffect(() => {
    setCustomSubject(generatedEmail.subject);
  }, [generatedEmail.subject]);

  // Generate QR code for selected payment rail
  useEffect(() => {
    if (!client) return;
    const invId = invoice?.id || `INV-2026-${client.id.replace(/[^0-9]/g, '') || '101'}`;
    let targetQrUrl = buildCustomerPaymentCheckoutUrl(client, amount, invId, gatewayConfig);

    if (selectedRail === 'square' && gatewayConfig.squareCheckoutUrl.trim()) {
      targetQrUrl = gatewayConfig.squareCheckoutUrl.trim();
    } else if (selectedRail === 'venmo') {
      targetQrUrl = `https://venmo.com/${gatewayConfig.venmoHandle.replace(/^@/, '')}?txn=pay&amount=${amount}&note=${encodeURIComponent(
        `RedBud Lawn ${invId}`
      )}`;
    } else if (selectedRail === 'zelle') {
      targetQrUrl = `mailto:${gatewayConfig.zelleEmail}?subject=${encodeURIComponent(
        `Zelle Payment $${amount} - ${invId}`
      )}`;
    }

    QRCode.toDataURL(targetQrUrl, {
      width: 200,
      margin: 1,
      color: {
        dark: '#14532d',
        light: '#ffffff',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [client, invoice, amount, selectedRail, gatewayConfig]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setStatusBanner(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setNeedsAuth(false);
        setStatusBanner({
          tone: 'success',
          text: `Connected to Gmail (${res.user.email}). Ready to send invoices & receipts!`,
        });
      }
    } catch (err: any) {
      setStatusBanner({
        tone: 'error',
        text: `Google Sign-In notice: ${err?.message || 'Sign-in cancelled'}`,
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const loadGmailInbox = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setIsLoadingInbox(true);
    try {
      const msgs = await fetchRecentBillingEmails(token);
      setInboxMessages(msgs);
    } catch (err: any) {
      setStatusBanner({
        tone: 'error',
        text: `Could not load Gmail messages: ${err?.message || 'Check permissions'}`,
      });
    } finally {
      setIsLoadingInbox(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && activeTab === 'inbox' && !needsAuth) {
      loadGmailInbox();
    }
  }, [isOpen, activeTab, needsAuth, loadGmailInbox]);

  const handleConfirmAndSendGmail = async () => {
    if (!client) return;
    if (!recipientEmail.trim() || !recipientEmail.includes('@')) {
      setStatusBanner({
        tone: 'error',
        text: 'Please enter a valid customer email address before sending.',
      });
      return;
    }

    let token = await getAccessToken();
    if (!token) {
      try {
        const authRes = await googleSignIn();
        if (authRes) {
          setGoogleUser(authRes.user);
          setNeedsAuth(false);
          token = authRes.accessToken;
        }
      } catch {
        setNeedsAuth(true);
        return;
      }
    }

    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setIsSendingGmail(true);
    setStatusBanner(null);
    try {
      const result = await sendGmailMessage(token, {
        to: recipientEmail.trim(),
        subject: customSubject || generatedEmail.subject,
        plainText: generatedEmail.plainText,
        htmlBody: generatedEmail.htmlBody,
      });

      // If client didn't have this email saved yet, persist it on their profile
      if (recipientEmail.trim() !== client.email) {
        onRecordPaymentAndUpdateClient(
          { ...client, email: recipientEmail.trim() },
          0,
          paymentMethod,
          ''
        );
      }

      setShowSendConfirmation(false);
      setStatusBanner({
        tone: 'success',
        text: `✓ Sent ${
          emailMode === 'receipt' ? 'Official Paid Receipt' : emailMode === 'reminder' ? 'Payment Reminder' : 'Customer Invoice'
        } to ${recipientEmail.trim()} via Gmail (Message ID: ${result.id})!`,
      });
    } catch (err: any) {
      setStatusBanner({
        tone: 'error',
        text: `Gmail send error: ${err?.message || 'Failed to send email'}`,
      });
    } finally {
      setIsSendingGmail(false);
    }
  };

  const handleLaunchGooglePayCheckout = async () => {
    if (!client) return;
    setIsProcessingGPay(true);
    setStatusBanner(null);
    try {
      const invId = invoice?.id || `INV-2026-${client.id.replace(/[^0-9]/g, '') || '101'}`;
      const gpayRes = await triggerNativeGooglePaySheet({
        amount,
        customerName: client.name,
        invoiceId: invId,
        config: gatewayConfig,
      });

      setPaymentMethod('google_pay');
      setTransactionNote(`${gpayRes.methodLabel} · Ref #${gpayRes.referenceId}`);
      setStatusBanner({
        tone: 'info',
        text: gpayRes.completed
          ? `✓ Google Pay authorized $${amount.toFixed(2)} (${gpayRes.referenceId})! Tap "Complete & Record Payment" below to finalize and email receipt.`
          : `Google Pay / Stripe Checkout ready for $${amount.toFixed(2)} (Ref #${gpayRes.referenceId}). Tap "Complete & Record Payment" once customer confirms payment.`,
      });
    } finally {
      setIsProcessingGPay(false);
    }
  };

  const handleCompletePaymentCollection = async () => {
    if (!client) return;
    const currentBalance = client.outstandingBalance || 0;
    const newBalance = Math.max(0, currentBalance - amount);
    const newLtv = (client.lifetimeValue || 0) + amount;
    const invId = invoice?.id || `inv-${Date.now().toString().slice(-4)}`;

    let updatedInvoices = client.invoices ? [...client.invoices] : [];
    if (invoice) {
      updatedInvoices = updatedInvoices.map((inv) => {
        if (inv.id === invoice.id) {
          const newPaid = (inv.paidAmount || 0) + amount;
          return {
            ...inv,
            paidAmount: newPaid,
            status: (newPaid >= inv.amount ? 'paid' : inv.status) as 'paid' | 'pending' | 'overdue',
            paidAt: new Date().toISOString(),
            paymentMethod: selectedRail,
            notes: transactionNote ? `${inv.notes ? inv.notes + ' · ' : ''}${transactionNote}` : inv.notes,
          };
        }
        return inv;
      });
    } else {
      updatedInvoices.unshift({
        id: invId,
        serviceDate: new Date().toISOString().split('T')[0],
        dueDate: new Date().toISOString().split('T')[0],
        amount,
        paidAmount: amount,
        status: 'paid',
        paidAt: new Date().toISOString(),
        paymentMethod: selectedRail,
        notes: transactionNote || `Paid via ${selectedRail.toUpperCase()}`,
      });
    }

    const updatedClient: ClientProfile = {
      ...client,
      email: recipientEmail.trim() || client.email,
      outstandingBalance: newBalance,
      lifetimeValue: newLtv,
      invoices: updatedInvoices,
    };

    onRecordPaymentAndUpdateClient(
      updatedClient,
      amount,
      selectedRail,
      transactionNote || `Paid via ${selectedRail.toUpperCase()}`
    );

    if (autoEmailReceiptAfterPay && recipientEmail.trim().includes('@')) {
      setEmailMode('receipt');
      setPaymentMethod(selectedRail);
      setActiveTab('email');
      setShowSendConfirmation(true);
      setStatusBanner({
        tone: 'success',
        text: `✓ Recorded $${amount.toFixed(2)} payment (${selectedRail.toUpperCase()})! Confirm below to send ${client.name}'s official Paid Receipt via Gmail.`,
      });
    } else {
      setStatusBanner({
        tone: 'success',
        text: `✓ Recorded $${amount.toFixed(2)} payment (${selectedRail.toUpperCase()}) for ${client.name}! Remaining balance: $${newBalance.toFixed(2)}.`,
      });
    }
  };

  if (!isOpen || !client) return null;

  const invNumber = invoice?.id || `INV-2026-${client.id.replace(/[^0-9]/g, '') || '101'}`;
  const checkoutLink = buildCustomerPaymentCheckoutUrl(client, amount, invNumber, gatewayConfig);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl bg-[#f4f8f2] rounded-3xl border-2 border-[#1a472a] shadow-2xl p-5 sm:p-6 space-y-5 my-6 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#c9d7c6]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#1a472a] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Receipt className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono uppercase font-bold text-[#b91c1c] tracking-wider">
                  Gmail Invoicing & Payment Collection Hub
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold">
                  Google Pay · Stripe · Square · Zelle
                </span>
              </div>
              <h3 className="font-brand-serif text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                {client.name} — {invNumber}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            {needsAuth || !googleUser ? (
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={handleGoogleLogin}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-2 border border-slate-300 shadow-xs cursor-pointer transition-all"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{isLoggingIn ? 'Connecting...' : 'Sign in with Google'}</span>
              </button>
            ) : (
              <span className="px-2.5 py-1 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 text-[11px] font-mono font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>Gmail: {googleUser.email}</span>
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-[#ebf2e8] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status / Feedback Banner */}
        {statusBanner && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
              statusBanner.tone === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : statusBanner.tone === 'error'
                ? 'bg-rose-50 text-rose-900 border-rose-300'
                : 'bg-amber-50 text-amber-950 border-amber-300'
            }`}
          >
            <span>{statusBanner.text}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 4 Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#dce7da] rounded-xl border border-[#c4d4c0] text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'email'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-emerald-300" />
            <span>📧 Send Gmail Invoice / Receipt</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('collect')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'collect'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5 text-amber-300" />
            <span>💳 Collect Payment (Google Pay / QR)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inbox')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'inbox'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Inbox className="w-3.5 h-3.5 text-emerald-300" />
            <span>📬 Gmail Billing Activity</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'setup'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-emerald-300" />
            <span>⚙️ Payment Links (Stripe / Square / Zelle)</span>
          </button>
        </div>

        {/* TAB 1: SEND GMAIL INVOICE, REMINDER, OR PAID RECEIPT */}
        {activeTab === 'email' && (
          <div className="space-y-4 text-xs">
            {/* Template Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-[#c4d4c0]">
              <span className="font-bold text-slate-800">Select Gmail Document Type:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'invoice', label: '📄 Customer Invoice (+ Pay Links)' },
                    { id: 'reminder', label: '⏰ Friendly Balance Reminder' },
                    { id: 'receipt', label: '✅ Official Paid Receipt' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setEmailMode(t.id);
                      setShowSendConfirmation(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-colors ${
                      emailMode === t.id
                        ? 'bg-[#1a472a] text-white shadow-2xs'
                        : 'bg-[#ebf2e8] text-slate-700 hover:bg-[#dce7da]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Recipient, Amount & Subject Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-white border border-[#c4d4c0]">
              <div className="sm:col-span-2 space-y-1">
                <label className="font-bold text-slate-800 block">
                  Customer Email Address (To): *
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="homeowner@gmail.com"
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-slate-900 font-mono text-xs focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-800 block">
                  {emailMode === 'receipt' ? 'Amount Paid ($):' : 'Invoice Amount ($):'}
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-[#1a472a] font-mono text-sm font-bold focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label className="font-bold text-slate-800 block">Email Subject Line:</label>
                <input
                  type="text"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-slate-900 font-medium text-xs focus:ring-2 focus:ring-[#1a472a]"
                />
              </div>
            </div>

            {/* Live HTML Email Preview Box */}
            <div className="rounded-2xl border border-[#c4d4c0] bg-white overflow-hidden">
              <div className="px-4 py-2 bg-[#ebf2e8] border-b border-[#c4d4c0] flex items-center justify-between text-[11px] font-bold text-[#1a472a]">
                <span>Live Gmail HTML Preview (Includes 1-Tap Google Pay, Stripe, Square & Zelle)</span>
                <span className="font-mono text-slate-600">{invNumber}</span>
              </div>
              <div
                className="p-4 max-h-72 overflow-y-auto bg-slate-50"
                dangerouslySetInnerHTML={{ __html: generatedEmail.htmlBody }}
              />
            </div>

            {/* Mandatory Explicit User Confirmation Step before Gmail API Send */}
            {!showSendConfirmation ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-slate-600">
                  Sends directly from your connected Gmail account via the official Gmail API.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSendConfirmation(true)}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
                  >
                    <Send className="w-4 h-4 text-emerald-300" />
                    <span>
                      Review & Send {emailMode === 'receipt' ? 'Receipt' : 'Invoice'} via Gmail
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 space-y-3 animate-in fade-in duration-150">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold text-slate-900 text-sm">
                      Confirm Sending Gmail Message to {client.name}?
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      This will send an email from your connected Gmail account (<strong>{googleUser?.email || 'RedBud Gmail'}</strong>) to <strong>{recipientEmail || '(missing email)'}</strong> with subject <strong>“{customSubject}”</strong> for <strong>${amount.toFixed(2)}</strong>.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSendingGmail}
                    onClick={() => setShowSendConfirmation(false)}
                    className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSendingGmail}
                    onClick={handleConfirmAndSendGmail}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4 text-emerald-300" />
                    <span>{isSendingGmail ? 'Sending via Gmail...' : 'Confirm & Send Email Now'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: COLLECT PAYMENT (GOOGLE PAY, STRIPE, SQUARE, ZELLE & VENMO QR) */}
        {activeTab === 'collect' && (
          <div className="space-y-4 text-xs">
            {/* Payment Rail Selector */}
            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1a472a] block">
                    1. Choose Payment Method to Collect (${amount.toFixed(2)}):
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Homeowner can tap Google Pay, scan the QR code on Jesse’s phone, or pay via Zelle/Stripe/Square.
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-700">Amount ($):</span>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-[#c4d4c0] font-mono font-bold text-sm text-[#1a472a]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: 'google_pay', label: 'Google Pay', sub: 'G Pay / Tap Card', badge: 'Fastest' },
                    { id: 'stripe', label: 'Stripe Link', sub: 'Card + G Pay', badge: '2.9%' },
                    { id: 'square', label: 'Square POS', sub: 'Card + G Pay', badge: 'Tap/Link' },
                    { id: 'zelle', label: 'Zelle Bank', sub: 'redbud...@gmail', badge: '$0 Fee' },
                    { id: 'venmo', label: 'Venmo QR', sub: `@${gatewayConfig.venmoHandle}`, badge: 'Instant' },
                  ] as const
                ).map((rail) => {
                  const active = selectedRail === rail.id;
                  return (
                    <button
                      key={rail.id}
                      type="button"
                      onClick={() => setSelectedRail(rail.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                        active
                          ? 'bg-[#1a472a] text-white border-[#1a472a] shadow-xs'
                          : 'bg-[#f4f8f2] hover:bg-[#ebf2e8] text-slate-800 border-[#c4d4c0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-xs">{rail.label}</span>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold ${
                            active ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {rail.badge}
                        </span>
                      </div>
                      <div className={`text-[10px] truncate ${active ? 'text-emerald-200' : 'text-slate-500'}`}>
                        {rail.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Google Pay + QR Display Card */}
            <div className="p-5 rounded-2xl bg-white border border-[#c4d4c0] grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              {/* Left QR Code */}
              <div className="md:col-span-5 flex flex-col items-center p-4 rounded-2xl bg-[#f4f8f2] border-2 border-[#1a472a]">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Customer Payment QR Code"
                    className="w-40 h-40 object-contain bg-white p-2 rounded-xl border border-[#c4d4c0]"
                  />
                ) : (
                  <div className="w-40 h-40 flex items-center justify-center bg-white rounded-xl">
                    <QrCode className="w-12 h-12 text-[#1a472a]" />
                  </div>
                )}
                <span className="text-xs font-bold text-[#1a472a] mt-2 text-center">
                  Customer Scans to Pay ${amount.toFixed(2)}
                </span>
                <span className="text-[10px] font-mono text-slate-600 text-center">
                  {selectedRail === 'zelle'
                    ? `Zelle: ${gatewayConfig.zelleEmail}`
                    : selectedRail === 'square'
                    ? 'Square Online Checkout (G Pay / Card)'
                    : selectedRail === 'venmo'
                    ? `Venmo: @${gatewayConfig.venmoHandle}`
                    : 'Google Pay & Card Checkout'}
                </span>
              </div>

              {/* Right Direct Checkout Actions & Record Payment */}
              <div className="md:col-span-7 space-y-3.5">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase font-bold text-[#b91c1c]">
                    Instant Field & Office Checkout
                  </span>
                  <h4 className="font-brand-serif text-lg font-bold text-slate-900">
                    Collect ${amount.toFixed(2)} from {client.name}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Use <strong>Google Pay (G Pay)</strong> directly on Android Chrome, text the payment link to {client.phone}, or log a Zelle/Card payment and automatically email a Gmail receipt.
                  </p>
                </div>

                {/* Native Google Pay Button */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isProcessingGPay}
                    onClick={handleLaunchGooglePayCheckout}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
                  >
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>
                      {isProcessingGPay ? 'Opening G Pay...' : `Pay $${amount.toFixed(2)} with Google Pay`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(checkoutLink);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>✓ Copied Pay Link</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Payment Link</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Reference Note & Auto-Receipt Checkbox */}
                <div className="space-y-2 pt-2 border-t border-[#c4d4c0]">
                  <input
                    type="text"
                    value={transactionNote}
                    onChange={(e) => setTransactionNote(e.target.value)}
                    placeholder="Optional memo (e.g., Zelle conf #4819, Google Pay, or Check #104)"
                    className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-slate-900 text-xs"
                  />

                  <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoEmailReceiptAfterPay}
                      onChange={(e) => setAutoEmailReceiptAfterPay(e.target.checked)}
                      className="rounded border-slate-400 text-[#1a472a] focus:ring-[#1a472a]"
                    />
                    <span>
                      Prepare & send official <strong>Gmail Paid Receipt</strong> to {recipientEmail || client.name} after logging payment
                    </span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleCompletePaymentCollection}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>
                    ✓ Complete & Record ${amount.toFixed(2)} Payment ({selectedRail.toUpperCase()})
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: GMAIL BILLING ACTIVITY (SENT INVOICES, RECEIPTS & ZELLE/STRIPE ALERTS) */}
        {activeTab === 'inbox' && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-brand-serif text-base font-bold text-slate-900">
                    Recent Gmail Invoices, Receipts & Payment Notifications
                  </h4>
                  <p className="text-xs text-slate-600">
                    Live read-only view of billing emails, sent receipts, and Zelle / Stripe / Square alerts in your Gmail account.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isLoadingInbox || needsAuth}
                  onClick={loadGmailInbox}
                  className="px-3.5 py-2 rounded-xl bg-[#ebf2e8] hover:bg-[#dce7da] text-[#1a472a] font-bold inline-flex items-center gap-1.5 border border-[#c4d4c0] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingInbox ? 'animate-spin' : ''}`} />
                  <span>Refresh Gmail</span>
                </button>
              </div>

              {needsAuth ? (
                <div className="p-8 rounded-xl bg-[#f4f8f2] border border-dashed border-[#c4d4c0] text-center space-y-3">
                  <Mail className="w-8 h-8 text-[#1a472a] mx-auto" />
                  <div className="font-bold text-slate-900 text-sm">
                    Connect Your Google Account to View Gmail Billing Activity
                  </div>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Sign in with Google above to view sent customer invoices, payment receipts, and incoming Zelle/Stripe alerts.
                  </p>
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="px-4 py-2 rounded-xl bg-[#1a472a] text-white font-bold cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              ) : isLoadingInbox ? (
                <div className="p-8 text-center text-slate-600 font-medium">
                  Scanning Gmail for recent RedBud invoices, receipts & payment notifications...
                </div>
              ) : inboxMessages.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] text-center text-slate-600">
                  No matching invoice or receipt emails found yet. Send your first invoice or receipt in the first tab!
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {inboxMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                              msg.type === 'receipt'
                                ? 'bg-emerald-100 text-emerald-900'
                                : msg.type === 'payment_alert'
                                ? 'bg-blue-100 text-blue-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {msg.type.replace('_', ' ')}
                          </span>
                          <span className="font-bold text-slate-900 truncate">{msg.subject}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          From: {msg.from} · To: {msg.to}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{msg.snippet}</div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        {msg.date ? new Date(msg.date).toLocaleDateString() : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PAYMENT LINKS & GOOGLE PAY / STRIPE / SQUARE / ZELLE SETUP */}
        {activeTab === 'setup' && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#1a472a] to-[#143921] text-white space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-300 font-mono text-[10px] font-bold uppercase">
                <ShieldCheck className="w-4 h-4" />
                <span>How Google Business Payment Collection Works</span>
              </div>
              <h4 className="font-brand-serif text-base font-bold">
                Google Pay (G Pay) + Zelle ($0 Fee) + Stripe & Square Checkout
              </h4>
              <p className="text-xs text-emerald-100 leading-relaxed">
                For US businesses, <strong>Google Pay (G Pay)</strong> works natively inside <strong>Stripe Payment Links</strong>, <strong>Square Checkout Links</strong>, and Chrome’s built-in <strong>Google Pay Sheet</strong>—letting homeowners pay with 1 tap on their phone with zero monthly subscription fees. Pair that with <strong>Zelle ({gatewayConfig.zelleEmail})</strong> for 0%-fee bank transfers!
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Zelle Business Email (0% Fee Direct Deposit):
                </label>
                <input
                  type="email"
                  value={gatewayConfig.zelleEmail}
                  onChange={(e) => {
                    const next = { ...gatewayConfig, zelleEmail: e.target.value };
                    setGatewayConfig(next);
                    savePaymentGatewayConfig(next);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] font-mono text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Zelle Business Phone Number:
                </label>
                <input
                  type="text"
                  value={gatewayConfig.zellePhone}
                  onChange={(e) => {
                    const next = { ...gatewayConfig, zellePhone: e.target.value };
                    setGatewayConfig(next);
                    savePaymentGatewayConfig(next);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] font-mono text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Stripe Payment Link URL (Enables 1-Tap Google Pay & Cards):
                </label>
                <input
                  type="url"
                  value={gatewayConfig.stripePaymentLinkUrl}
                  onChange={(e) => {
                    const next = { ...gatewayConfig, stripePaymentLinkUrl: e.target.value };
                    setGatewayConfig(next);
                    savePaymentGatewayConfig(next);
                  }}
                  placeholder="https://buy.stripe.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] font-mono text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Square Checkout Link URL (Enables Google Pay, Apple Pay & Cash App):
                </label>
                <input
                  type="url"
                  value={gatewayConfig.squareCheckoutUrl}
                  onChange={(e) => {
                    const next = { ...gatewayConfig, squareCheckoutUrl: e.target.value };
                    setGatewayConfig(next);
                    savePaymentGatewayConfig(next);
                  }}
                  placeholder="https://square.link/u/..."
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] font-mono text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Venmo Business Handle:
                </label>
                <input
                  type="text"
                  value={gatewayConfig.venmoHandle}
                  onChange={(e) => {
                    const next = { ...gatewayConfig, venmoHandle: e.target.value };
                    setGatewayConfig(next);
                    savePaymentGatewayConfig(next);
                  }}
                  placeholder="RedBudLawnApopka"
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] font-mono text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Default Primary Checkout Button in Gmail Invoices:
                </label>
                <select
                  value={gatewayConfig.preferredGateway}
                  onChange={(e) => {
                    const next = {
                      ...gatewayConfig,
                      preferredGateway: e.target.value as PaymentGatewayConfig['preferredGateway'],
                    };
                    setGatewayConfig(next);
                    savePaymentGatewayConfig(next);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#c4d4c0] bg-white font-semibold text-xs"
                >
                  <option value="google_pay_stripe">Google Pay + Credit Card (Stripe Link)</option>
                  <option value="square">Square Checkout (Google Pay / Apple Pay / Card)</option>
                  <option value="zelle">Zelle Direct Bank Transfer ($0 Fee)</option>
                  <option value="venmo">Venmo Business Link</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
