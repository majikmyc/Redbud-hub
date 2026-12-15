import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Calendar,
  AlertCircle,
  Plus,
  Send,
  Mail,
  MessageSquare,
  Users,
  Smartphone,
  ShieldCheck,
  DollarSign,
  FileText,
  KeyRound,
  Filter,
  Check,
  ChevronRight,
  ExternalLink,
  Bell,
  Sparkles,
  Wrench,
  UserCheck,
  Trash2,
  X,
  CreditCard,
} from 'lucide-react';
import {
  CustomerInvoicingPreference,
  OperatorId,
  OperatorProfile,
  OperatorTask,
  TaskCategory,
  TaskPriority,
  TeamChatMessage,
  ClientProfile,
  QuoteItem,
} from '../types';
import { REGISTERED_OPERATORS } from '../data/initialData';
import { useVoiceGuidance } from '../context/VoiceGuidanceContext';
import { GmailPaymentCollectionModal } from './GmailPaymentCollectionModal';
import { getAccessToken, googleSignIn } from '../services/googleDriveService';
import { sendGmailMessage } from '../services/gmailInvoicingService';

interface TeamTasksTabProps {
  activeOperatorId: OperatorId;
  onOpenOperatorModal: () => void;
  tasks: OperatorTask[];
  onAddTask: (task: Omit<OperatorTask, 'id' | 'createdAt'>) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  teamMessages: TeamChatMessage[];
  onSendMessage: (text: string, categoryTag?: 'general' | 'field' | 'billing' | 'it_alert' | 'gate_code') => void;
  onMarkMessagesRead: () => void;
  invoicingPreferences: CustomerInvoicingPreference[];
  onUpdateInvoicingPreference: (pref: CustomerInvoicingPreference) => void;
  clients: ClientProfile[];
  quotes: QuoteItem[];
  onUpdateClient?: (client: ClientProfile) => void;
}

export const TeamTasksTab: React.FC<TeamTasksTabProps> = ({
  activeOperatorId,
  onOpenOperatorModal,
  tasks,
  onAddTask,
  onToggleTaskComplete,
  onDeleteTask,
  teamMessages,
  onSendMessage,
  onMarkMessagesRead,
  invoicingPreferences,
  onUpdateInvoicingPreference,
  clients,
  quotes,
  onUpdateClient,
}) => {
  const { speak } = useVoiceGuidance();

  const [activeSubTab, setActiveSubTab] = useState<'my_tasks' | 'partner_board' | 'team_chat' | 'invoicing_flow'>('my_tasks');
  const [partnerViewOperator, setPartnerViewOperator] = useState<OperatorId>(() => {
    if (activeOperatorId === 'jesse-s26' || activeOperatorId === 'jesse-pixel') return 'jen-office';
    if (activeOperatorId === 'jen-office') return 'jesse-s26';
    return 'jesse-s26';
  });

  const [showAddTaskModal, setShowAddTaskModal] = useState<boolean>(false);
  const [emailModalTask, setEmailModalTask] = useState<OperatorTask | null>(null);
  const [taskEmailConfirming, setTaskEmailConfirming] = useState<boolean>(false);
  const [isSendingTaskEmail, setIsSendingTaskEmail] = useState<boolean>(false);
  const [taskEmailStatus, setTaskEmailStatus] = useState<string | null>(null);

  const [gmailModalClient, setGmailModalClient] = useState<ClientProfile | null>(null);
  const [gmailModalMode, setGmailModalMode] = useState<'invoice' | 'receipt' | 'reminder' | 'collect'>('invoice');

  const [chatCategoryFilter, setChatCategoryFilter] = useState<string>('all');
  const [chatInputText, setChatInputText] = useState<string>('');
  const [chatSelectedTag, setChatSelectedTag] = useState<'general' | 'field' | 'billing' | 'it_alert' | 'gate_code'>('general');

  // New task form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskAssigned, setNewTaskAssigned] = useState<'jesse' | 'jen' | 'it' | 'both'>('jesse');
  const [newTaskCat, setNewTaskCat] = useState<TaskCategory>('quotes');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('medium');
  const [newTaskDate, setNewTaskDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newTaskReminderTime, setNewTaskReminderTime] = useState('09:00 AM');
  const [newTaskCustomerId, setNewTaskCustomerId] = useState('');
  const [newTaskAmount, setNewTaskAmount] = useState<number | undefined>(undefined);

  const currentOperator = useMemo(
    () => REGISTERED_OPERATORS.find((op) => op.id === activeOperatorId) || REGISTERED_OPERATORS[0],
    [activeOperatorId]
  );

  // Unread messages indicator for active user (quiet, on-demand dot)
  const unreadMessageCount = useMemo(() => {
    return teamMessages.filter((m) => !m.readBy.includes(activeOperatorId)).length;
  }, [teamMessages, activeOperatorId]);

  // Priority tasks for logged-in operator
  const myTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (currentOperator.role === 'field_lead') {
        return t.assignedTo === 'jesse' || t.assignedTo === 'both' || t.assignedTo === 'all';
      }
      if (currentOperator.role === 'office_billing') {
        return t.assignedTo === 'jen' || t.assignedTo === 'both' || t.assignedTo === 'all';
      }
      if (currentOperator.role === 'it_support') {
        return t.assignedTo === 'it' || t.assignedTo === 'all';
      }
      return true;
    });
  }, [tasks, currentOperator]);

  // Tasks for partner board
  const partnerTasks = useMemo(() => {
    const target = REGISTERED_OPERATORS.find((op) => op.id === partnerViewOperator);
    if (!target) return [];
    return tasks.filter((t) => {
      if (target.role === 'field_lead') {
        return t.assignedTo === 'jesse' || t.assignedTo === 'both' || t.assignedTo === 'all';
      }
      if (target.role === 'office_billing') {
        return t.assignedTo === 'jen' || t.assignedTo === 'both' || t.assignedTo === 'all';
      }
      if (target.role === 'it_support') {
        return t.assignedTo === 'it' || t.assignedTo === 'all';
      }
      return false;
    });
  }, [tasks, partnerViewOperator]);

  // Filtered team chat messages
  const filteredMessages = useMemo(() => {
    if (chatCategoryFilter === 'all') return teamMessages;
    return teamMessages.filter((m) => m.categoryTag === chatCategoryFilter);
  }, [teamMessages, chatCategoryFilter]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const matchedClient = clients.find((c) => c.id === newTaskCustomerId);

    onAddTask({
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim(),
      assignedTo: newTaskAssigned,
      category: newTaskCat,
      priority: newTaskPriority,
      dueDate: newTaskDate,
      reminderTime: newTaskReminderTime,
      isCompleted: false,
      linkedCustomerId: matchedClient?.id,
      linkedCustomerName: matchedClient?.name,
      linkedAmount: newTaskAmount,
      createdByName: currentOperator.name,
    });

    setNewTaskTitle('');
    setNewTaskDesc('');
    setShowAddTaskModal(false);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInputText.trim()) return;
    onSendMessage(chatInputText.trim(), chatSelectedTag);
    setChatInputText('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Logged-in Operator Identity Header & Role Prioritization Banner */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border-2 border-[#1a472a] shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className={`w-14 h-14 rounded-2xl ${currentOperator.avatarColor} text-white flex items-center justify-center text-2xl shadow-sm shrink-0`}>
            {currentOperator.avatarEmoji}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 font-bold border border-emerald-300">
                Logged In
              </span>
              <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-bold ${
                currentOperator.role === 'office_billing'
                  ? 'bg-rose-100 text-rose-950 border border-rose-300'
                  : currentOperator.role === 'it_support'
                  ? 'bg-indigo-100 text-indigo-950 border border-indigo-300'
                  : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
              }`}>
                {currentOperator.badgeText}
              </span>
              <span className="text-xs text-slate-500 font-mono">
                {currentOperator.email}
              </span>
            </div>

            <h2 className="font-brand-serif font-bold text-xl sm:text-2xl text-slate-900 mt-0.5">
              {currentOperator.name}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {currentOperator.device} · Prioritizing {currentOperator.role === 'field_lead' ? 'Field Quotes & Yard Stops' : currentOperator.role === 'office_billing' ? 'Customer Invoices & Google Sheets' : 'Free-Lane & System Health'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
          <button
            type="button"
            onClick={onOpenOperatorModal}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-300 shadow-2xs"
            title="Switch logged-in profile between Jesse, Jen, and Drew"
          >
            <UserCheck className="w-4 h-4 text-emerald-700" />
            <span>Switch Active Role</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddTaskModal(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Set New Task & Reminder</span>
          </button>
        </div>
      </div>

      {/* 2. Top Navigation Tabs for Task & Communication Hub */}
      <div className="flex items-center justify-between border-b border-[#c4d4c0] gap-2 overflow-x-auto no-scrollbar pb-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('my_tasks')}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeSubTab === 'my_tasks'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'bg-white hover:bg-emerald-50 text-slate-700 border border-[#c4d4c0]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>My Prioritized Tasks ({myTasks.filter((t) => !t.isCompleted).length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('partner_board')}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeSubTab === 'partner_board'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'bg-white hover:bg-emerald-50 text-slate-700 border border-[#c4d4c0]'
            }`}
            title="View partner's separated tasks without crowding your own view"
          >
            <Users className="w-4 h-4" />
            <span>Partner Boards (Separated)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSubTab('team_chat');
              onMarkMessagesRead();
            }}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer relative ${
              activeSubTab === 'team_chat'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'bg-white hover:bg-emerald-50 text-slate-700 border border-[#c4d4c0]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>On-Demand Team Chat</span>
            {unreadMessageCount > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shadow-xs" title={`${unreadMessageCount} new quiet message(s)`} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('invoicing_flow')}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              activeSubTab === 'invoicing_flow'
                ? 'bg-[#1a472a] text-white shadow-xs'
                : 'bg-white hover:bg-emerald-50 text-slate-700 border border-[#c4d4c0]'
            }`}
          >
            <Mail className="w-4 h-4" />
            <span>Invoicing Flow & Preferences</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: MY PRIORITIZED TASKS (Front & Center for Current Role) */}
      {activeSubTab === 'my_tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing {myTasks.length} task(s) assigned to <strong>{currentOperator.name}</strong>
            </span>
            <span className="font-semibold text-emerald-800">
              {myTasks.filter((t) => t.isCompleted).length} completed · {myTasks.filter((t) => !t.isCompleted).length} pending
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {myTasks.map((task) => (
              <div
                key={task.id}
                className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-3 shadow-2xs ${
                  task.isCompleted
                    ? 'bg-slate-50 border-slate-200 opacity-65'
                    : task.priority === 'high'
                    ? 'bg-white border-amber-300 ring-1 ring-amber-300/40'
                    : 'bg-white border-[#c4d4c0]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold uppercase ${
                        task.category === 'billing'
                          ? 'bg-rose-100 text-rose-950 border border-rose-300'
                          : task.category === 'quotes'
                          ? 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                          : task.category === 'it_systems'
                          ? 'bg-indigo-100 text-indigo-950 border border-indigo-300'
                          : 'bg-blue-100 text-blue-950 border border-blue-300'
                      }`}
                    >
                      {task.category.replace('_', ' ')}
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        task.priority === 'high'
                          ? 'bg-amber-100 text-amber-950 border border-amber-300'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {task.priority.toUpperCase()} PRIORITY
                    </span>
                  </div>

                  <h3 className={`font-brand-serif font-bold text-sm text-slate-900 leading-snug ${task.isCompleted ? 'line-through text-slate-500' : ''}`}>
                    {task.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {task.description}
                  </p>

                  {task.linkedCustomerName && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 truncate">
                        👤 {task.linkedCustomerName}
                      </span>
                      {task.linkedAmount && (
                        <span className="font-mono font-bold text-rose-700 shrink-0">
                          ${task.linkedAmount}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1">
                    <span className="flex items-center gap-1 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Due: {task.dueDate}</span>
                    </span>
                    {task.reminderTime && (
                      <span className="flex items-center gap-1 text-emerald-800 font-bold font-mono">
                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                        <span>⏰ {task.reminderTime}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleTaskComplete(task.id)}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      task.isCompleted
                        ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        : 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-2xs'
                    }`}
                  >
                    {task.isCompleted ? <Circle className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                    <span>{task.isCompleted ? 'Mark Pending' : 'Mark Done'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {task.emailAction && (
                      <button
                        type="button"
                        onClick={() => setEmailModalTask(task)}
                        className="p-2 rounded-xl bg-cyan-100 hover:bg-cyan-200 text-cyan-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        title="Send pre-written customer email via Gmail"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 2: PARTNER BOARDS (Separated Cleanly so they can peek without clutter) */}
      {activeSubTab === 'partner_board' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#edf3ea] border border-[#c4d4c0] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-slate-900 block">Separated Partner Boards</span>
              <span className="text-slate-600">Peek at each other's to-do's anytime without cluttering your own main screen.</span>
            </div>

            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#c4d4c0]">
              {REGISTERED_OPERATORS.map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setPartnerViewOperator(op.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    partnerViewOperator === op.id
                      ? 'bg-[#1a472a] text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{op.avatarEmoji}</span>
                  <span>{op.shortName}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {partnerTasks.length === 0 ? (
              <div className="col-span-full p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border border-[#c4d4c0]">
                No pending tasks on this partner's board.
              </div>
            ) : (
              partnerTasks.map((task) => (
                <div
                  key={task.id}
                  className={`p-5 rounded-2xl border bg-white flex flex-col justify-between gap-3 shadow-2xs ${
                    task.isCompleted ? 'border-slate-200 opacity-60' : 'border-[#c4d4c0]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-mono px-2 py-0.5 rounded bg-slate-100 font-bold uppercase">
                        {task.category}
                      </span>
                      <span className="font-mono text-slate-500">Due: {task.dueDate}</span>
                    </div>

                    <h4 className="font-brand-serif font-bold text-sm text-slate-900">
                      {task.title}
                    </h4>

                    <p className="text-xs text-slate-600">
                      {task.description}
                    </p>

                    {task.linkedCustomerName && (
                      <div className="p-2 rounded-lg bg-slate-50 text-xs text-slate-700 font-semibold">
                        👤 Customer: {task.linkedCustomerName}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-500">
                      Created by {task.createdByName}
                    </span>
                    <span className={`font-bold text-[11px] ${task.isCompleted ? 'text-emerald-700' : 'text-amber-800'}`}>
                      {task.isCompleted ? '✓ Done' : '● In Progress'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: QUIET ON-DEMAND TEAM CHAT (No incessant dings!) */}
      {activeSubTab === 'team_chat' && (
        <div className="rounded-3xl bg-white border-2 border-[#1a472a] shadow-sm flex flex-col overflow-hidden h-[620px]">
          {/* Chat Header */}
          <div className="p-4 bg-[#1a472a] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#b91c1c] text-white flex items-center justify-center font-bold text-lg">
                💬
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-brand-serif font-bold text-sm sm:text-base text-white">
                    RedBud Team Group Chat
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-200 border border-emerald-700">
                    Quiet On-Demand
                  </span>
                </div>
                <p className="text-[11px] text-emerald-200">
                  Shared channel between Jesse, Jen, Drew (IT Support), and Bud · No annoying audio alarms
                </p>
              </div>
            </div>

            {/* Filter Tags */}
            <div className="hidden sm:flex items-center gap-1 text-[11px]">
              {['all', 'field', 'billing', 'it_alert'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setChatCategoryFilter(tag)}
                  className={`px-2.5 py-1 rounded-lg font-bold capitalize transition-colors cursor-pointer ${
                    chatCategoryFilter === tag
                      ? 'bg-white text-[#1a472a]'
                      : 'text-white/75 hover:bg-emerald-800'
                  }`}
                >
                  {tag.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3.5 bg-[#f4f8f2]">
            {filteredMessages.map((msg) => (
              <div key={msg.id} className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-xl ${msg.senderColor} text-white flex items-center justify-center text-lg shadow-2xs shrink-0 mt-0.5`}>
                  {msg.senderAvatar}
                </div>

                <div className="flex-1 bg-white p-3.5 rounded-2xl border border-[#c4d4c0] shadow-2xs space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-brand-serif font-bold text-slate-900 text-xs sm:text-sm">
                        {msg.senderName}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        ({msg.senderRole})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {msg.categoryTag && (
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                          {msg.categoryTag.replace('_', ' ')}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {msg.text}
                  </p>

                  {(msg.linkedCustomerName || msg.linkedQuoteId) && (
                    <div className="pt-1.5 flex items-center gap-2 text-[11px] text-emerald-900 font-semibold">
                      {msg.linkedCustomerName && <span>👤 Customer: {msg.linkedCustomerName}</span>}
                      {msg.linkedQuoteId && <span>· Quote: {msg.linkedQuoteId}</span>}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Message Composer */}
          <form onSubmit={handleSendChat} className="p-3 sm:p-4 bg-white border-t border-[#c4d4c0] space-y-2 shrink-0">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold">Tag message as:</span>
              {(['general', 'field', 'billing', 'it_alert'] as const).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setChatSelectedTag(tag)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold capitalize cursor-pointer transition-colors ${
                    chatSelectedTag === tag
                      ? 'bg-[#1a472a] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tag.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={chatInputText}
                onChange={(e) => setChatInputText(e.target.value)}
                placeholder={`Message team as ${currentOperator.name}...`}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-[#c4d4c0] bg-[#fafcf9] text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1a472a]"
              />

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post Message</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VIEW 4: INVOICING PREFERENCES & EMAIL FLOW */}
      {activeSubTab === 'invoicing_flow' && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-emerald-700" />
                <h3 className="font-brand-serif font-bold text-base text-slate-900">
                  Customer Invoicing Preferences, Gmail Receipts & Payment Collection
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Configure how each Apopka customer receives bills (Gmail Invoice, Text SMS, or Door Hanger) and launch 1-click Gmail Invoices, Official Paid Receipts, or Google Pay / Stripe / Square / Zelle collection.
              </p>
            </div>
            {clients.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const target = clients.find((c) => (c.outstandingBalance || 0) > 0) || clients[0];
                  setGmailModalClient(target);
                  setGmailModalMode('invoice');
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
              >
                <CreditCard className="w-4 h-4 text-amber-300" />
                <span>Open Gmail & Payment Hub</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {clients.map((client) => {
              const pref = invoicingPreferences.find((p) => p.customerId === client.id) || {
                customerId: client.id,
                preferredDelivery: 'email',
                paymentTerms: 'due_on_receipt',
                billingEmail: client.email || 'customer@gmail.com',
              };

              return (
                <div key={client.id} className="p-5 rounded-2xl bg-white border border-[#c4d4c0] shadow-2xs space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-brand-serif font-bold text-sm text-slate-900">
                        {client.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 truncate">{client.address}</p>
                    </div>

                    <span className="font-mono text-xs font-bold text-slate-900 px-2 py-0.5 rounded bg-slate-100">
                      Bal: ${(client.outstandingBalance || 0)}
                    </span>
                  </div>

                  <div className="space-y-2 pt-1 text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        Invoice Delivery Method
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'email' as const, label: 'Gmail PDF' },
                          { id: 'sms' as const, label: 'Text SMS' },
                          { id: 'door_hanger' as const, label: 'Door Card' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              onUpdateInvoicingPreference({
                                ...pref,
                                preferredDelivery: m.id,
                              })
                            }
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold text-center cursor-pointer transition-colors ${
                              pref.preferredDelivery === m.id
                                ? 'bg-[#1a472a] text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        Payment Terms
                      </label>
                      <select
                        value={pref.paymentTerms}
                        onChange={(e) =>
                          onUpdateInvoicingPreference({
                            ...pref,
                            paymentTerms: e.target.value as any,
                          })
                        }
                        className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-slate-50 text-xs text-slate-800"
                      >
                        <option value="due_on_receipt">Due Upon Receipt (Standard)</option>
                        <option value="net_15">Net 15 Days</option>
                        <option value="monthly_auto">Monthly Zelle / Card Autopay</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] text-slate-500">
                      {client.phone}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setGmailModalClient(client);
                          setGmailModalMode('collect');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer border border-amber-300"
                        title="Collect payment via Google Pay, Stripe, Square, Zelle, or Venmo QR"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Collect</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGmailModalClient(client);
                          setGmailModalMode('invoice');
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer border border-emerald-300"
                        title="Send rich HTML Gmail invoice or receipt with payment buttons"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Gmail Invoice</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL: ADD NEW TASK & SET REMINDER */}
      {showAddTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-lg bg-[#f4f8f2] border-2 border-[#1a472a] rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-900 my-auto">
            <div className="px-5 py-4 bg-[#1a472a] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-amber-300" />
                <h3 className="font-brand-serif font-bold text-base text-white">
                  Add New Task & Reminder
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddTaskModal(false)}
                className="p-1 rounded text-white/70 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="p-5 overflow-y-auto space-y-4 max-h-[75vh] text-xs">
              <div>
                <label className="font-bold text-slate-800 block mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="e.g. Follow up on gate code for Sweetwater Club"
                  className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-800 block mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  placeholder="Details for the team..."
                  className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Assign To *</label>
                  <select
                    value={newTaskAssigned}
                    onChange={(e) => setNewTaskAssigned(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-xs"
                  >
                    <option value="jesse">🚜 Jesse (Field & Quotes)</option>
                    <option value="jen">📋 Jen (Office & Billing)</option>
                    <option value="it">💻 Drew (IT Support)</option>
                    <option value="both">👥 Both / Shared</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-800 block mb-1">Category</label>
                  <select
                    value={newTaskCat}
                    onChange={(e) => setNewTaskCat(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-[#c4d4c0] bg-white text-xs"
                  >
                    <option value="quotes">Quotes & Walkthroughs</option>
                    <option value="billing">Billing & Invoices</option>
                    <option value="field_service">Field Mowing & Gate Codes</option>
                    <option value="supplies">Equipment & Supplies</option>
                    <option value="it_systems">IT Systems & Tech</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Due Date</label>
                  <input
                    type="date"
                    value={newTaskDate}
                    onChange={(e) => setNewTaskDate(e.target.value)}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-xs"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-800 block mb-1">Reminder Alert Time</label>
                  <input
                    type="text"
                    value={newTaskReminderTime}
                    onChange={(e) => setNewTaskReminderTime(e.target.value)}
                    placeholder="e.g. 09:00 AM"
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Priority</label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as any)}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-xs"
                  >
                    <option value="high">High Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="low">Low Priority</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-800 block mb-1">Link to Customer (Optional)</label>
                  <select
                    value={newTaskCustomerId}
                    onChange={(e) => setNewTaskCustomerId(e.target.value)}
                    className="w-full p-2 rounded-xl border border-[#c4d4c0] bg-white text-xs"
                  >
                    <option value="">None / General</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.neighborhood})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#c4d4c0] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold shadow-xs cursor-pointer"
                >
                  Save Task & Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PREVIEW & SEND CUSTOMER EMAIL VIA GMAIL API */}
      {emailModalTask && emailModalTask.emailAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-lg bg-[#f4f8f2] border-2 border-[#1a472a] rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-900 my-auto">
            <div className="px-5 py-4 bg-[#1a472a] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-amber-300" />
                <h3 className="font-brand-serif font-bold text-base text-white">
                  Send Customer Email via Gmail API
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmailModalTask(null);
                  setTaskEmailConfirming(false);
                  setTaskEmailStatus(null);
                }}
                className="p-1 rounded text-white/70 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="p-2.5 rounded-xl bg-white border border-[#c4d4c0] space-y-1">
                <div className="text-slate-500 text-[10px]">Recipient:</div>
                <div className="font-bold text-slate-900">{emailModalTask.emailAction.recipientName} ({emailModalTask.emailAction.recipientEmail})</div>
                <div className="text-slate-500 text-[10px] pt-1">Subject:</div>
                <div className="font-semibold text-[#1a472a]">{emailModalTask.emailAction.subject}</div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                  Pre-Written Email Body
                </label>
                <textarea
                  readOnly
                  rows={8}
                  value={emailModalTask.emailAction.body}
                  className="w-full p-3 rounded-xl border border-[#c4d4c0] bg-white text-xs font-mono text-slate-800 leading-relaxed"
                />
              </div>

              {taskEmailStatus && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 font-semibold">
                  {taskEmailStatus}
                </div>
              )}

              {taskEmailConfirming ? (
                <div className="p-3 rounded-xl bg-amber-50 border-2 border-amber-400 space-y-2.5">
                  <p className="font-bold text-amber-950">
                    Confirm sending this email via your connected Gmail account to {emailModalTask.emailAction.recipientEmail}?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setTaskEmailConfirming(false)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSendingTaskEmail}
                      onClick={async () => {
                        if (!emailModalTask.emailAction) return;
                        setIsSendingTaskEmail(true);
                        setTaskEmailStatus(null);
                        try {
                          let token = await getAccessToken();
                          if (!token) {
                            await googleSignIn();
                            token = await getAccessToken();
                          }
                          if (!token) {
                            setTaskEmailStatus('Please connect your Google account to send via Gmail API.');
                            setIsSendingTaskEmail(false);
                            return;
                          }
                          await sendGmailMessage(token, {
                            to: emailModalTask.emailAction.recipientEmail,
                            subject: emailModalTask.emailAction.subject,
                            plainText: emailModalTask.emailAction.body,
                            htmlBody: `<div style="font-family:sans-serif;line-height:1.6;color:#1e293b;white-space:pre-wrap;">${emailModalTask.emailAction.body}</div>`,
                          });
                          setTaskEmailStatus('✅ Sent via Gmail API!');
                          speak(`Email sent to ${emailModalTask.emailAction.recipientName}.`);
                          setTimeout(() => {
                            setEmailModalTask(null);
                            setTaskEmailConfirming(false);
                            setTaskEmailStatus(null);
                          }, 1200);
                        } catch (err: any) {
                          setTaskEmailStatus(`Error sending email: ${err?.message || 'Unknown error'}`);
                        } finally {
                          setIsSendingTaskEmail(false);
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSendingTaskEmail ? 'Sending...' : 'Yes, Send via Gmail Now'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setEmailModalTask(null)}
                    className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold cursor-pointer"
                  >
                    Close
                  </button>

                  <div className="flex items-center gap-2">
                    <a
                      href={`mailto:${emailModalTask.emailAction.recipientEmail}?subject=${encodeURIComponent(emailModalTask.emailAction.subject)}&body=${encodeURIComponent(emailModalTask.emailAction.body)}`}
                      className="px-3.5 py-2 rounded-xl bg-white border border-[#c4d4c0] text-slate-700 hover:bg-slate-100 font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Mail App</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setTaskEmailConfirming(true)}
                      className="px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>Send via Gmail API</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: GMAIL INVOICING, RECEIPTS & MULTI-RAIL PAYMENT COLLECTION */}
      <GmailPaymentCollectionModal
        isOpen={Boolean(gmailModalClient)}
        onClose={() => setGmailModalClient(null)}
        client={gmailModalClient}
        initialMode={gmailModalMode}
        onRecordPaymentAndUpdateClient={(updatedClient) => {
          if (onUpdateClient) {
            onUpdateClient(updatedClient);
          }
          setGmailModalClient(updatedClient);
        }}
      />
    </div>
  );
};
