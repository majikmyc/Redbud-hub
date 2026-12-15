import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  X,
  Send,
  FileCheck,
  Sparkles,
  Ruler,
  DollarSign,
  Mail,
  MessageSquare,
  FileText,
  CheckSquare,
} from 'lucide-react';
import { BudPendingDraft } from '../types';

interface BudDraftApprovalCardProps {
  draft: BudPendingDraft;
  isUpdating: boolean;
  onApplyPlainEnglishOverride: (overrideInstruction: string) => void;
  onApproveQuote: (draft: BudPendingDraft, mode: 'open_builder' | 'save_now') => void;
  onApproveInvoice: (draft: BudPendingDraft, mode: 'record_only' | 'record_and_open_email') => void;
  onApproveMessage: (draft: BudPendingDraft) => void;
  onApproveClientNote: (draft: BudPendingDraft) => void;
  onApproveTask: (draft: BudPendingDraft) => void;
  onDiscardDraft: () => void;
}

export const BudDraftApprovalCard: React.FC<BudDraftApprovalCardProps> = ({
  draft,
  isUpdating,
  onApplyPlainEnglishOverride,
  onApproveQuote,
  onApproveInvoice,
  onApproveMessage,
  onApproveClientNote,
  onApproveTask,
  onDiscardDraft,
}) => {
  const [overrideText, setOverrideText] = useState('');
  const [verifiedChecked, setVerifiedChecked] = useState(false);

  const handleOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = overrideText.trim();
    if (!cleaned || isUpdating) return;
    setOverrideText('');
    setVerifiedChecked(false);
    onApplyPlainEnglishOverride(cleaned);
  };

  const q = draft.quoteDraft;
  const inv = draft.invoiceDraft;
  const msg = draft.messageDraft;
  const note = draft.clientNoteDraft;
  const task = draft.taskDraft;

  const activeAddOnLabels: string[] = [];
  if (q) {
    if (q.addOns.concreteEdging) activeAddOnLabels.push('90° Edging');
    if (q.addOns.roundupWeedSpray) activeAddOnLabels.push('Roundup Spray');
    if (q.addOns.palmBushTrimming) activeAddOnLabels.push('Hedge/Minor Tree Trim');
    if (q.addOns.weedMulchDetail) activeAddOnLabels.push('Bed Cleanup');
    if (q.addOns.overgrownSurge) activeAddOnLabels.push('Overgrown Surge');
    if (q.addOns.greenWasteHaul) activeAddOnLabels.push('Green Waste Haul');
  }

  return (
    <div className="mx-2.5 my-2 rounded-xl border-2 border-[#9e2220] bg-white shadow-md overflow-hidden shrink-0">
      {/* Status Banner: Draft Only */}
      <div className="px-3 py-2 bg-[#9e2220] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-200 font-bold leading-none">
              DRAFT PENDING APPROVAL · NOT SAVED OR SENT YET
            </div>
            <div className="text-xs font-bold truncate mt-0.5">{draft.title}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDiscardDraft}
          className="p-1 rounded hover:bg-white/20 text-white/80 hover:text-white cursor-pointer shrink-0"
          title="Discard draft without saving or sending"
          aria-label="Discard draft"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Draft Body Preview */}
      <div className="p-3 space-y-2.5 max-h-[260px] overflow-y-auto text-[11px] bg-[#fafcf9]">
        {draft.overrideApplied && (
          <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="truncate">
              <strong>Override applied:</strong> "{draft.overrideApplied}"
            </span>
          </div>
        )}

        {/* QUOTE DRAFT PREVIEW */}
        {draft.kind === 'quote' && q && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-white border border-[#c4d4c0]">
              <div>
                <span className="text-[10px] text-slate-500 block">Customer</span>
                <span className="font-bold text-slate-900">{q.customerName}</span>
                <span className="text-[10px] text-slate-500 block">{q.phone}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Address &amp; Gate</span>
                <span className="font-semibold text-slate-900 block truncate">{q.address}</span>
                <span className="text-[10px] font-mono text-[#9e2220] font-bold">
                  Gate: {q.gateCode || 'None'} · {q.preferredDay}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-2 rounded-lg bg-[#1a472a] text-white font-mono text-center">
              <div>
                <div className="text-[9px] text-emerald-200 flex items-center justify-center gap-0.5">
                  <Ruler className="w-2.5 h-2.5" /> ACREAGE
                </div>
                <div className="font-bold text-xs">{q.measuredAcres} ac</div>
                <div className="text-[9px] text-emerald-200">{q.lotSqFt.toLocaleString()} sf</div>
              </div>
              <div className="border-x border-emerald-700/70">
                <div className="text-[9px] text-emerald-200 flex items-center justify-center gap-0.5">
                  <DollarSign className="w-2.5 h-2.5" /> RECURRING
                </div>
                <div className="font-bold text-xs">${q.recurringPerVisit}/visit</div>
                <div className="text-[9px] text-amber-300">
                  {q.manualOverridePrice ? 'Custom Override' : q.lotTier.toUpperCase()}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-emerald-200">1ST CUT TOTAL</div>
                <div className="font-bold text-xs">${q.firstVisitTotal}</div>
                <div className="text-[9px] text-emerald-200 truncate px-1">
                  {q.frequency.split(' ')[0]}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-700 space-y-1">
              <div>
                <strong>Turf:</strong> {q.grassType}
                {q.perimeterFeet ? ` · ~${q.perimeterFeet} ft perimeter` : ''}
              </div>
              {activeAddOnLabels.length > 0 && (
                <div>
                  <strong>Services:</strong> {activeAddOnLabels.join(', ')}
                </div>
              )}
              {q.appliedDiscountIds.length > 0 && (
                <div className="text-emerald-800 font-semibold">
                  Discounts applied: {q.appliedDiscountIds.join(', ').replace(/disc-/g, '').toUpperCase()} (10%)
                </div>
              )}
              {q.fieldNotes && (
                <div className="p-2 rounded bg-white border border-slate-200 text-[10px] text-slate-600">
                  <strong>Notes:</strong> {q.fieldNotes}
                </div>
              )}
            </div>
          </div>
        )}

        {/* INVOICE DRAFT PREVIEW */}
        {draft.kind === 'invoice' && inv && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-white border border-[#c4d4c0]">
              <div>
                <span className="text-[10px] text-slate-500 block">Client</span>
                <span className="font-bold text-slate-900">{inv.clientName}</span>
                <span className="text-[10px] text-slate-500 block truncate">
                  {inv.recipientEmail || inv.phone || 'Contact needed'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 block">Invoice Amount</span>
                <span className="font-mono font-bold text-base text-[#1a472a]">${inv.amount}</span>
                <span className="text-[10px] text-slate-600 block">Due {inv.dueDate}</span>
              </div>
            </div>
            <div className="p-2 rounded-lg bg-white border border-slate-200 space-y-1">
              <div className="font-bold text-slate-800 flex items-center gap-1">
                <Mail className="w-3 h-3 text-[#1a472a]" />
                <span>Subject: {inv.emailSubject}</span>
              </div>
              <div className="text-[10px] text-slate-600 whitespace-pre-line leading-relaxed">
                {inv.emailBody}
              </div>
            </div>
          </div>
        )}

        {/* MESSAGE DRAFT PREVIEW */}
        {draft.kind === 'message' && msg && (
          <div className="p-2.5 rounded-lg bg-white border border-[#c4d4c0] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5 text-[#1a472a]" />
                <span>
                  To: {msg.recipientName} ({msg.channel.toUpperCase()})
                </span>
              </span>
              <span className="text-[10px] font-mono text-slate-500">
                {msg.channel === 'email' ? msg.email || 'Verify email' : msg.phone || 'Verify phone'}
              </span>
            </div>
            {msg.subject && (
              <div className="text-[10px] font-semibold text-slate-700">Subject: {msg.subject}</div>
            )}
            <p className="text-[11px] text-slate-800 bg-[#f4f8f2] p-2 rounded border border-[#c4d4c0] whitespace-pre-line">
              {msg.body}
            </p>
          </div>
        )}

        {/* CLIENT NOTE DRAFT PREVIEW */}
        {draft.kind === 'client_note' && note && (
          <div className="p-2.5 rounded-lg bg-white border border-[#c4d4c0] space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-[#1a472a]" />
              <span>Attach Note to Client: {note.clientName}</span>
            </div>
            <p className="text-[11px] text-slate-800 bg-[#f4f8f2] p-2 rounded border border-[#c4d4c0]">
              "{note.noteText}"
            </p>
          </div>
        )}

        {/* TASK DRAFT PREVIEW */}
        {draft.kind === 'task' && task && (
          <div className="p-2.5 rounded-lg bg-white border border-[#c4d4c0] space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1">
              <CheckSquare className="w-3.5 h-3.5 text-[#1a472a]" />
              <span>{task.title}</span>
            </div>
            <div className="text-[10px] text-slate-600">
              Assigned to: <strong>{task.assignedTo.toUpperCase()}</strong> · Priority:{' '}
              <strong>{task.priority.toUpperCase()}</strong> · Due: {task.dueDate}
            </div>
            <p className="text-[11px] text-slate-700">{task.description}</p>
          </div>
        )}

        {/* Bud Verification Checklist */}
        {draft.verificationQuestions.length > 0 && (
          <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 space-y-1">
            <div className="font-bold text-amber-950 text-[10px] flex items-center gap-1 uppercase tracking-wide">
              <AlertTriangle className="w-3 h-3 text-amber-700" />
              <span>Bud Verification Required Before Approving:</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-[10px] text-amber-900">
              {draft.verificationQuestions.map((vq, idx) => (
                <li key={idx}>{vq}</li>
              ))}
            </ul>
            <label className="flex items-center gap-1.5 pt-1 text-[11px] font-bold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedChecked}
                onChange={(e) => setVerifiedChecked(e.target.checked)}
                className="accent-[#1a472a] w-3.5 h-3.5 cursor-pointer"
              />
              <span>I verified this draft is accurate and ready to approve</span>
            </label>
          </div>
        )}
      </div>

      {/* Take Command: Plain-English Override Input */}
      <form
        onSubmit={handleOverrideSubmit}
        className="px-3 py-2 bg-[#edf3ea] border-t border-[#c4d4c0] flex items-center gap-1.5"
      >
        <input
          type="text"
          value={overrideText}
          onChange={(e) => setOverrideText(e.target.value)}
          disabled={isUpdating}
          placeholder='Override in plain English (e.g. "Change price to $90, add Roundup, 10% senior discount")'
          className="flex-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#c4d4c0] bg-white text-[11px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#1a472a]"
        />
        <button
          type="submit"
          disabled={!overrideText.trim() || isUpdating}
          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1a472a] hover:bg-[#143921] disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Send className="w-3 h-3" />
          <span>{isUpdating ? 'Updating...' : 'Override'}</span>
        </button>
      </form>

      {/* Explicit Approval Action Bar */}
      <div className="px-3 py-2 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {draft.kind === 'quote' && (
            <>
              <button
                type="button"
                disabled={draft.verificationQuestions.length > 0 && !verifiedChecked}
                onClick={() => onApproveQuote(draft, 'open_builder')}
                className="px-2.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                title={
                  draft.verificationQuestions.length > 0 && !verifiedChecked
                    ? 'Check the verification box above first'
                    : 'Load this approved draft into Quote Builder'
                }
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>Approve &amp; Edit in Builder</span>
              </button>
              <button
                type="button"
                disabled={draft.verificationQuestions.length > 0 && !verifiedChecked}
                onClick={() => onApproveQuote(draft, 'save_now')}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                title={
                  draft.verificationQuestions.length > 0 && !verifiedChecked
                    ? 'Check the verification box above first'
                    : 'Save this approved quote immediately'
                }
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve &amp; Save Quote</span>
              </button>
            </>
          )}

          {draft.kind === 'invoice' && (
            <>
              <button
                type="button"
                disabled={draft.verificationQuestions.length > 0 && !verifiedChecked}
                onClick={() => onApproveInvoice(draft, 'record_only')}
                className="px-2.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve &amp; Record Invoice</span>
              </button>
              <button
                type="button"
                disabled={draft.verificationQuestions.length > 0 && !verifiedChecked}
                onClick={() => onApproveInvoice(draft, 'record_and_open_email')}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Approve &amp; Open Email</span>
              </button>
            </>
          )}

          {draft.kind === 'message' && (
            <button
              type="button"
              disabled={draft.verificationQuestions.length > 0 && !verifiedChecked}
              onClick={() => onApproveMessage(draft)}
              className="px-2.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve &amp; Open {msg?.channel === 'email' ? 'Email' : 'Text'}</span>
            </button>
          )}

          {draft.kind === 'client_note' && (
            <button
              type="button"
              disabled={draft.verificationQuestions.length > 0 && !verifiedChecked}
              onClick={() => onApproveClientNote(draft)}
              className="px-2.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve &amp; Save Note</span>
            </button>
          )}

          {draft.kind === 'task' && (
            <button
              type="button"
              disabled={draft.verificationQuestions.length > 0 && !verifiedChecked}
              onClick={() => onApproveTask(draft)}
              className="px-2.5 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve &amp; Add Task</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onDiscardDraft}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-900 text-[11px] font-semibold cursor-pointer"
        >
          Cancel Draft
        </button>
      </div>
    </div>
  );
};
