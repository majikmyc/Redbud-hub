import React, { useEffect, useState, useCallback } from 'react';
import {
  Calendar,
  FileText,
  X,
  Plus,
  RefreshCw,
  CheckCircle2,
  Trash2,
  ExternalLink,
  Clock,
  MapPin,
  AlertCircle,
  Sparkles,
  Check,
  Eye,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { ClientProfile, OperatorTask, QuoteItem } from '../types';
import {
  googleSignIn,
  initAuth,
  getAccessToken,
  REDBUD_WORKSPACE_SUBFOLDERS,
} from '../services/googleDriveService';
import {
  CalendarEventItem,
  GoogleDocSummary,
  REDBUD_BUSINESS_CALENDAR_SUMMARY,
  getOrCreateRedBudBusinessCalendar,
  shareRedBudBusinessCalendarWithTeam,
  listUpcomingCalendarEvents,
  createQuoteCalendarEvent,
  createTaskCalendarEvent,
  deleteCalendarEvent,
  listRecentGoogleDocs,
  readGoogleDocText,
  createCustomerProposalGoogleDoc,
  getNextRouteDateIso,
} from '../services/googleWorkspaceCalendarDocsService';
import { AUTHORIZED_REDBUD_TEAM_EMAILS } from '../data/initialData';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';

interface GoogleWorkspaceCalendarDocsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'calendar' | 'docs';
  quotes: QuoteItem[];
  clients: ClientProfile[];
  tasks?: OperatorTask[];
  preselectedQuote?: QuoteItem | null;
}

export const GoogleWorkspaceCalendarDocsModal: React.FC<GoogleWorkspaceCalendarDocsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'calendar',
  quotes,
  clients,
  tasks = [],
  preselectedQuote = null,
}) => {
  const { speak } = useVoiceGuidance();

  const [activeTab, setActiveTab] = useState<'calendar' | 'docs'>(initialTab);
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  // Calendar state
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState<boolean>(false);
  const [selectedQuoteId, setSelectedQuoteId] = useState<string>(
    preselectedQuote?.id || quotes[0]?.id || ''
  );
  const [scheduleDate, setScheduleDate] = useState<string>(() =>
    getNextRouteDateIso(preselectedQuote?.preferredDay || quotes[0]?.preferredDay)
  );
  const [scheduleHour, setScheduleHour] = useState<number>(9);

  // Mandatory explicit confirmation state for Calendar mutations
  const [confirmingCalendarAction, setConfirmingCalendarAction] = useState<
    | { type: 'single_quote'; quote: QuoteItem }
    | { type: 'all_scheduled'; quotesToSync: QuoteItem[] }
    | { type: 'single_task'; task: OperatorTask }
    | { type: 'delete_event'; event: CalendarEventItem }
    | { type: 'share_calendar' }
    | null
  >(null);
  const [isMutatingCalendar, setIsMutatingCalendar] = useState<boolean>(false);
  const [hasLoadedOnDemand, setHasLoadedOnDemand] = useState<boolean>(false);

  // Google Docs state
  const [docsList, setDocsList] = useState<GoogleDocSummary[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(false);
  const [selectedDocQuoteId, setSelectedDocQuoteId] = useState<string>(
    preselectedQuote?.id || quotes[0]?.id || ''
  );
  const [confirmingCreateDocQuote, setConfirmingCreateDocQuote] = useState<QuoteItem | null>(null);
  const [isCreatingDoc, setIsCreatingDoc] = useState<boolean>(false);
  const [previewDocContent, setPreviewDocContent] = useState<{
    title: string;
    text: string;
    documentId: string;
  } | null>(null);
  const [isLoadingDocPreview, setIsLoadingDocPreview] = useState<boolean>(false);

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      if (preselectedQuote) {
        setSelectedQuoteId(preselectedQuote.id);
        setSelectedDocQuoteId(preselectedQuote.id);
        setScheduleDate(getNextRouteDateIso(preselectedQuote.preferredDay, preselectedQuote.scheduledDate));
      } else if (quotes.length > 0 && !selectedQuoteId) {
        setSelectedQuoteId(quotes[0].id);
        setSelectedDocQuoteId(quotes[0].id);
      }
    }
  }, [isOpen, initialTab, preselectedQuote, quotes, selectedQuoteId]);

  const refreshWorkspaceData = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setNeedsAuth(false);
    setIsLoadingEvents(true);
    setIsLoadingDocs(true);
    try {
      const [fetchedEvents, fetchedDocs] = await Promise.all([
        listUpcomingCalendarEvents(token, 15).catch(() => []),
        listRecentGoogleDocs(token, 12).catch(() => []),
      ]);
      setEvents(fetchedEvents);
      setDocsList(fetchedDocs);
      setHasLoadedOnDemand(true);
    } finally {
      setIsLoadingEvents(false);
      setIsLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    const unsub = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setNeedsAuth(false);
      },
      () => {
        setNeedsAuth(true);
        setEvents([]);
        setDocsList([]);
        setHasLoadedOnDemand(false);
      }
    );
    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setStatusBanner(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setNeedsAuth(false);
        setStatusBanner({
          type: 'success',
          message: `Connected Google Calendar & Google Docs as ${res.user.email}`,
        });
        await refreshWorkspaceData();
      }
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Google Sign-In was cancelled or failed.',
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const executeConfirmedCalendarAction = async () => {
    if (!confirmingCalendarAction) return;
    setIsMutatingCalendar(true);
    setStatusBanner(null);
    try {
      let token = await getAccessToken();
      if (!token) {
        const loginRes = await googleSignIn();
        token = loginRes?.accessToken || null;
      }
      if (!token) {
        setNeedsAuth(true);
        return;
      }

      if (confirmingCalendarAction.type === 'single_quote') {
        const created = await createQuoteCalendarEvent(token, confirmingCalendarAction.quote, {
          dateIso: scheduleDate,
          startHour: scheduleHour,
          durationMinutes: 60,
        });
        setStatusBanner({
          type: 'success',
          message: `Added "${created.summary}" to your Google Calendar for ${scheduleDate}!`,
        });
        speak(`Scheduled ${confirmingCalendarAction.quote.customerName} on your Google Calendar for ${scheduleDate}.`);
      } else if (confirmingCalendarAction.type === 'all_scheduled') {
        let count = 0;
        for (let i = 0; i < confirmingCalendarAction.quotesToSync.length; i++) {
          const q = confirmingCalendarAction.quotesToSync[i];
          await createQuoteCalendarEvent(token, q, {
            dateIso: getNextRouteDateIso(q.preferredDay, q.scheduledDate),
            startHour: 8 + (i % 7),
            durationMinutes: 60,
          });
          count++;
        }
        setStatusBanner({
          type: 'success',
          message: `Synced ${count} route stop(s) to ${REDBUD_BUSINESS_CALENDAR_SUMMARY}!`,
        });
        speak(`Synced ${count} lawn route stops to your RedBud Dispatch calendar.`);
      } else if (confirmingCalendarAction.type === 'single_task') {
        const created = await createTaskCalendarEvent(token, confirmingCalendarAction.task);
        setStatusBanner({
          type: 'success',
          message: `Added task "${created.summary}" to ${REDBUD_BUSINESS_CALENDAR_SUMMARY}!`,
        });
        speak(`Added task reminder to your RedBud Dispatch calendar.`);
      } else if (confirmingCalendarAction.type === 'delete_event') {
        await deleteCalendarEvent(token, confirmingCalendarAction.event.id);
        setStatusBanner({
          type: 'info',
          message: `Removed "${confirmingCalendarAction.event.summary}" from RedBud Dispatch Calendar.`,
        });
      } else if (confirmingCalendarAction.type === 'share_calendar') {
        const calendarId = await getOrCreateRedBudBusinessCalendar(token);
        const result = await shareRedBudBusinessCalendarWithTeam(
          token,
          calendarId,
          AUTHORIZED_REDBUD_TEAM_EMAILS
        );
        setStatusBanner({
          type: 'success',
          message: `Shared "${REDBUD_BUSINESS_CALENDAR_SUMMARY}" ONLY with authorized RedBud team (${
            result.sharedWith.length > 0 ? result.sharedWith.join(', ') : 'already shared'
          }). Your personal calendars remain private.`,
        });
      }

      setConfirmingCalendarAction(null);
      await refreshWorkspaceData();
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Google Calendar operation failed.',
      });
    } finally {
      setIsMutatingCalendar(false);
    }
  };

  const executeConfirmedCreateDoc = async () => {
    if (!confirmingCreateDocQuote) return;
    setIsCreatingDoc(true);
    setStatusBanner(null);
    try {
      let token = await getAccessToken();
      if (!token) {
        const loginRes = await googleSignIn();
        token = loginRes?.accessToken || null;
      }
      if (!token) {
        setNeedsAuth(true);
        return;
      }

      const matchedClient = clients.find(
        (c) =>
          c.name.toLowerCase() === confirmingCreateDocQuote.customerName.toLowerCase() ||
          c.address.toLowerCase() === confirmingCreateDocQuote.address.toLowerCase()
      );

      const created = await createCustomerProposalGoogleDoc(
        token,
        confirmingCreateDocQuote,
        matchedClient
      );

      setStatusBanner({
        type: 'success',
        message: `Created Google Doc "${created.title}" in your Google Drive!`,
      });
      speak(`Created official Google Doc proposal for ${confirmingCreateDocQuote.customerName}.`);
      setConfirmingCreateDocQuote(null);
      await refreshWorkspaceData();
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Failed to generate Google Doc.',
      });
    } finally {
      setIsCreatingDoc(false);
    }
  };

  const handlePreviewDoc = async (docId: string) => {
    setIsLoadingDocPreview(true);
    setStatusBanner(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      const content = await readGoogleDocText(token, docId);
      setPreviewDocContent(content);
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        message: err?.message || 'Failed to read Google Doc content.',
      });
    } finally {
      setIsLoadingDocPreview(false);
    }
  };

  if (!isOpen) return null;

  const selectedQuote = quotes.find((q) => q.id === selectedQuoteId) || quotes[0];
  const selectedDocQuote = quotes.find((q) => q.id === selectedDocQuoteId) || quotes[0];
  const scheduledOrApprovedQuotes = quotes.filter(
    (q) => q.status === 'Scheduled' || q.status === 'Approved'
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-in fade-in"
    >
      <div className="relative w-full max-w-4xl bg-[#f4f8f2] border-2 border-[#1a472a] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-slate-900 my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-[#1a472a] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-800 border border-emerald-600 flex items-center justify-center shadow-xs shrink-0">
              {activeTab === 'calendar' ? (
                <Calendar className="w-5 h-5 text-amber-300" />
              ) : (
                <FileText className="w-5 h-5 text-amber-300" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-brand-serif font-bold text-lg sm:text-xl text-white">
                  Google Calendar & Google Docs Hub
                </h2>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 font-bold">
                  1P Google Workspace Connected
                </span>
              </div>
              <p className="text-xs text-emerald-100 mt-0.5">
                Schedule lawn routes & reminders on Google Calendar and generate written customer agreements in Google Docs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Navigation Bar */}
        <div className="px-5 py-2.5 bg-[#e6efe2] border-b border-[#c4d4c0] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'calendar'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-emerald-50 border border-[#c4d4c0]'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>📅 Google Calendar Route Scheduler</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('docs')}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'docs'
                  ? 'bg-[#1a472a] text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-emerald-50 border border-[#c4d4c0]'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>📄 Google Docs Agreements & Proposals</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {needsAuth ? (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSigningIn}
                className="gsi-material-button px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-2xs text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-950 border border-emerald-300 font-bold">
                  ✓ {user?.email || 'Connected'}
                </span>
                <button
                  type="button"
                  onClick={refreshWorkspaceData}
                  className="px-3 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  title="Sync RedBud Business Calendar & Agreements Folder On Demand"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingEvents || isLoadingDocs ? 'animate-spin' : ''}`} />
                  <span>{hasLoadedOnDemand ? 'Refresh Sync' : 'Load Business Calendar & Docs'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingCalendarAction({ type: 'share_calendar' })}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-[11px] font-bold cursor-pointer"
                >
                  Share Calendar with Team
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Status Banner */}
        {statusBanner && (
          <div
            className={`mx-5 mt-4 p-3 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              statusBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : statusBanner.type === 'error'
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-slate-500 hover:text-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* Mandatory Confirmation Banner for Calendar Mutations */}
          {confirmingCalendarAction && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 shadow-sm space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-sm text-amber-950">
                    Confirm Google Calendar Action
                  </h4>
                  {confirmingCalendarAction.type === 'single_quote' && (
                    <p className="text-amber-900">
                      Add lawn service event for <strong>{confirmingCalendarAction.quote.customerName}</strong> ({confirmingCalendarAction.quote.address}) on <strong>{scheduleDate} at {scheduleHour}:00</strong> to <strong>{REDBUD_BUSINESS_CALENDAR_SUMMARY}</strong>?
                    </p>
                  )}
                  {confirmingCalendarAction.type === 'all_scheduled' && (
                    <p className="text-amber-900">
                      Add all <strong>{confirmingCalendarAction.quotesToSync.length} scheduled/approved route stops</strong> onto <strong>{REDBUD_BUSINESS_CALENDAR_SUMMARY}</strong>?
                    </p>
                  )}
                  {confirmingCalendarAction.type === 'single_task' && (
                    <p className="text-amber-900">
                      Add task reminder <strong>"{confirmingCalendarAction.task.title}"</strong> (Due {confirmingCalendarAction.task.dueDate}) to <strong>{REDBUD_BUSINESS_CALENDAR_SUMMARY}</strong>?
                    </p>
                  )}
                  {confirmingCalendarAction.type === 'delete_event' && (
                    <p className="text-amber-900">
                      Permanently delete event <strong>"{confirmingCalendarAction.event.summary}"</strong> from <strong>{REDBUD_BUSINESS_CALENDAR_SUMMARY}</strong>?
                    </p>
                  )}
                  {confirmingCalendarAction.type === 'share_calendar' && (
                    <p className="text-amber-900">
                      Share ONLY the dedicated business calendar <strong>"{REDBUD_BUSINESS_CALENDAR_SUMMARY}"</strong> with authorized RedBud team ({AUTHORIZED_REDBUD_TEAM_EMAILS.join(', ')})? Personal calendar events stay private.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingCalendarAction(null)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isMutatingCalendar}
                  onClick={executeConfirmedCalendarAction}
                  className="px-4 py-1.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isMutatingCalendar ? 'Updating Calendar...' : 'Confirm & Update Google Calendar'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Mandatory Confirmation Banner for Creating a Google Doc */}
          {confirmingCreateDocQuote && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 shadow-sm space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-sm text-amber-950">
                    Confirm Creating Google Doc Service Agreement
                  </h4>
                  <p className="text-amber-900">
                    Create a new Google Doc titled <strong>"RedBud Lawn Service Agreement & Estimate — {confirmingCreateDocQuote.customerName}"</strong> ($
                    {confirmingCreateDocQuote.recurringPerVisit}/visit at {confirmingCreateDocQuote.address}) inside <strong>{REDBUD_WORKSPACE_SUBFOLDERS.agreements}</strong>?
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingCreateDocQuote(null)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isCreatingDoc}
                  onClick={executeConfirmedCreateDoc}
                  className="px-4 py-1.5 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isCreatingDoc ? 'Creating Google Doc...' : 'Confirm & Create Google Doc'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: GOOGLE CALENDAR SCHEDULER */}
          {activeTab === 'calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Schedule Quote or Route Stops */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-brand-serif font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-emerald-700" />
                      <span>Schedule Yard Stop on Calendar</span>
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 font-bold">
                      Includes Gate Code
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Select Customer Quote / Property
                    </label>
                    <select
                      value={selectedQuoteId}
                      onChange={(e) => {
                        const qId = e.target.value;
                        setSelectedQuoteId(qId);
                        const found = quotes.find((q) => q.id === qId);
                        if (found) {
                          setScheduleDate(getNextRouteDateIso(found.preferredDay, found.scheduledDate));
                        }
                      }}
                      className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-xs font-semibold text-slate-900"
                    >
                      {quotes.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.customerName} — ${q.recurringPerVisit}/visit ({q.preferredDay})
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedQuote && (
                    <div className="p-3 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-1 text-[11px]">
                      <div className="font-bold text-slate-900">{selectedQuote.address}</div>
                      <div className="text-slate-600">
                        Gate Code: <strong className="font-mono text-emerald-900">{selectedQuote.gateCode || 'None'}</strong> · Turf: {selectedQuote.grassType}
                      </div>
                      <div className="text-slate-600">
                        Rate: <strong>${selectedQuote.recurringPerVisit}/visit</strong> · Status: {selectedQuote.status}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        Service Date
                      </label>
                      <input
                        type="date"
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                        className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        Start Time
                      </label>
                      <select
                        value={scheduleHour}
                        onChange={(e) => setScheduleHour(Number(e.target.value))}
                        className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-xs font-mono"
                      >
                        <option value={7}>07:00 AM</option>
                        <option value={8}>08:00 AM</option>
                        <option value={9}>09:00 AM</option>
                        <option value={10}>10:00 AM</option>
                        <option value={11}>11:00 AM</option>
                        <option value={12}>12:00 PM</option>
                        <option value={13}>01:00 PM</option>
                        <option value={14}>02:00 PM</option>
                        <option value={15}>03:00 PM</option>
                        <option value={16}>04:00 PM</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!selectedQuote}
                    onClick={() => {
                      if (selectedQuote) {
                        setConfirmingCalendarAction({ type: 'single_quote', quote: selectedQuote });
                      }
                    }}
                    className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-amber-300" />
                    <span>Add Stop to Google Calendar</span>
                  </button>
                </div>

                {/* Batch Sync All Scheduled Stops */}
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-2.5">
                  <h4 className="font-brand-serif font-bold text-xs text-slate-900">
                    Batch Sync Route Stops ({scheduledOrApprovedQuotes.length} Ready)
                  </h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Push all Approved & Scheduled mowing stops onto Jesse & Jen's Google Calendar with gate codes and addresses attached.
                  </p>
                  <button
                    type="button"
                    disabled={scheduledOrApprovedQuotes.length === 0}
                    onClick={() =>
                      setConfirmingCalendarAction({
                        type: 'all_scheduled',
                        quotesToSync: scheduledOrApprovedQuotes,
                      })
                    }
                    className="w-full py-2 px-3.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border border-emerald-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Sync All {scheduledOrApprovedQuotes.length} Active Route Stops</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Upcoming Google Calendar Events */}
              <div className="lg:col-span-7 p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-brand-serif font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-700" />
                    <span>Upcoming Google Calendar Events ({events.length})</span>
                  </h3>
                  <button
                    type="button"
                    onClick={refreshWorkspaceData}
                    className="text-[11px] font-bold text-emerald-800 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoadingEvents ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {needsAuth ? (
                  <div className="p-8 text-center rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-3">
                    <Calendar className="w-8 h-8 text-emerald-700 mx-auto" />
                    <div className="font-bold text-slate-900 text-sm">
                      Connect Google Calendar to View & Sync Your Schedule
                    </div>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      Sign in above with your Google account to see upcoming lawn stops, walkthrough appointments, and team reminders.
                    </p>
                  </div>
                ) : isLoadingEvents ? (
                  <div className="p-8 text-center text-slate-500">
                    Loading upcoming Google Calendar events...
                  </div>
                ) : events.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] text-slate-600">
                    No upcoming events found in the next 30 days. Use the scheduler on the left to add a yard stop!
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {events.map((ev) => {
                      const startRaw = ev.start?.dateTime || ev.start?.date || '';
                      const formattedStart = startRaw
                        ? new Date(startRaw).toLocaleString([], {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })
                        : 'Scheduled';

                      return (
                        <div
                          key={ev.id}
                          className="p-3.5 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="font-bold text-slate-900 text-xs truncate">
                              {ev.summary || '(Untitled Event)'}
                            </div>
                            <div className="text-[11px] font-mono text-emerald-900 font-semibold">
                              🗓️ {formattedStart}
                            </div>
                            {ev.location && (
                              <div className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate">{ev.location}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {ev.htmlLink && (
                              <a
                                href={ev.htmlLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-[#c4d4c0]"
                                title="Open in Google Calendar"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmingCalendarAction({ type: 'delete_event', event: ev })
                              }
                              className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-[#c4d4c0] cursor-pointer"
                              title="Delete event from Google Calendar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: GOOGLE DOCS CUSTOMER AGREEMENTS & PROPOSALS */}
          {activeTab === 'docs' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Generate Written Proposal in Google Docs */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-brand-serif font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-700" />
                      <span>Create Google Doc Service Agreement</span>
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 font-bold">
                      Docs v1 API
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Generates a complete, formatted <strong>RedBud Lawn Maintenance Service Agreement & Written Estimate</strong> in your Google Docs with customer details, gate code, itemized lawn checklist, and signature lines.
                  </p>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Select Customer Quote
                    </label>
                    <select
                      value={selectedDocQuoteId}
                      onChange={(e) => setSelectedDocQuoteId(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-xs font-semibold text-slate-900"
                    >
                      {quotes.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.customerName} — ${q.recurringPerVisit}/visit ({q.address.split(',')[0]})
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedDocQuote && (
                    <div className="p-3 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] space-y-1 text-[11px]">
                      <div className="font-bold text-slate-900">
                        {selectedDocQuote.customerName} · {selectedDocQuote.neighborhood}
                      </div>
                      <div className="text-slate-600">
                        {selectedDocQuote.grassType} · {selectedDocQuote.lotSqFt.toLocaleString()} sq ft
                      </div>
                      <div className="text-emerald-900 font-semibold">
                        ${selectedDocQuote.recurringPerVisit}/visit (${selectedDocQuote.estimatedMonthlyRevenue}/mo)
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!selectedDocQuote}
                    onClick={() => {
                      if (selectedDocQuote) {
                        setConfirmingCreateDocQuote(selectedDocQuote);
                      }
                    }}
                    className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-amber-300" />
                    <span>Generate Customer Agreement in Google Docs</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Recent Google Docs & Live Document Reader */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-brand-serif font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-700" />
                      <span>Recent Google Docs ({docsList.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={refreshWorkspaceData}
                      className="text-[11px] font-bold text-emerald-800 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoadingDocs ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {needsAuth ? (
                    <div className="p-6 text-center rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] text-slate-600">
                      Sign in with Google above to view and generate customer agreements in Google Docs.
                    </div>
                  ) : docsList.length === 0 ? (
                    <div className="p-6 text-center rounded-2xl bg-[#f4f8f2] border border-[#c4d4c0] text-slate-600">
                      No Google Docs found yet. Click "Generate Customer Agreement in Google Docs" on the left to create your first one!
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                      {docsList.map((doc) => (
                        <div
                          key={doc.id}
                          className="p-3 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 text-xs truncate">
                              📄 {doc.name}
                            </div>
                            {doc.modifiedTime && (
                              <div className="text-[10px] text-slate-500 font-mono">
                                Updated: {new Date(doc.modifiedTime).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePreviewDoc(doc.id)}
                              className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-slate-800 border border-[#c4d4c0] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3 text-emerald-700" />
                              <span>Read</span>
                            </button>
                            <a
                              href={doc.webViewLink || `https://docs.google.com/document/d/${doc.id}/edit`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-[11px] inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Open Doc</span>
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Document Content Reader */}
                {(isLoadingDocPreview || previewDocContent) && (
                  <div className="p-4 rounded-2xl bg-white border-2 border-[#1a472a] shadow-2xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-brand-serif font-bold text-xs text-[#1a472a]">
                        {isLoadingDocPreview ? 'Reading Google Doc...' : previewDocContent?.title}
                      </span>
                      {previewDocContent && (
                        <button
                          type="button"
                          onClick={() => setPreviewDocContent(null)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {previewDocContent && (
                      <pre className="p-3 rounded-xl bg-[#f4f8f2] border border-[#c4d4c0] text-[11px] font-mono text-slate-800 whitespace-pre-wrap max-h-[210px] overflow-y-auto leading-relaxed">
                        {previewDocContent.text}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
