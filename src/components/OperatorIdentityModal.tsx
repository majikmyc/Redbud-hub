import React from 'react';
import {
  X,
  Check,
  Smartphone,
  ShieldCheck,
  Mail,
  Users,
  Lock,
  UserCheck,
} from 'lucide-react';
import { OperatorId, OperatorTask } from '../types';
import { REGISTERED_OPERATORS } from '../data/initialData';
import {
  AuthenticatedRedbudUser,
  canSwitchOperatorWithoutCredentials,
  DREW_IT_ALERT_EMAIL,
  getCurrentDeviceBinding,
} from '../services/authService';

interface OperatorIdentityModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeOperatorId: OperatorId;
  onSelectOperator: (id: OperatorId) => void;
  currentAuthUser?: AuthenticatedRedbudUser | null;
  onRequireAuthForOperator?: (operatorId: OperatorId, emailHint: string) => void;
  tasks?: OperatorTask[];
}

export const OperatorIdentityModal: React.FC<OperatorIdentityModalProps> = ({
  isOpen,
  onClose,
  activeOperatorId,
  onSelectOperator,
  currentAuthUser = null,
  onRequireAuthForOperator,
  tasks = [],
}) => {
  if (!isOpen) return null;

  const canSwitchWithoutCreds = canSwitchOperatorWithoutCredentials(currentAuthUser);
  const signedInEmail = (currentAuthUser?.email || '').trim().toLowerCase();
  const deviceBinding = getCurrentDeviceBinding();

  const canAccessOperatorWithoutReauth = (opEmail: string, opId: OperatorId) => {
    if (canSwitchWithoutCreds) return true;
    if (!currentAuthUser) return false;
    if (opId === currentAuthUser.mappedOperatorId) return true;
    // Same Google user on primary vs backup phone (e.g., jesse.redbudlawn@gmail.com)
    if (signedInEmail && signedInEmail === opEmail.trim().toLowerCase()) return true;
    return false;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div className="relative w-full max-w-xl bg-[#f4f8f2] border-2 border-[#1a472a] rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-900 my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-[#1a472a] text-white flex items-center justify-between gap-3 border-b border-emerald-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#b91c1c] text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-brand-serif font-bold text-base sm:text-lg text-white">
                  Operator Identity &amp; Device Access
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-200 border border-emerald-700">
                  {canSwitchWithoutCreds ? 'Drew IT Unrestricted Mode' : 'Credential Protected'}
                </span>
              </div>
              <p className="text-xs text-emerald-200">
                Active session: {currentAuthUser?.email || 'Not signed in'} · Device:{' '}
                {deviceBinding?.deviceLabel || 'Current Terminal'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-emerald-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Operators List */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-3.5 max-h-[75vh]">
          {canSwitchWithoutCreds ? (
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 flex items-start gap-2">
              <UserCheck className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
              <div>
                <strong>Drew IT Admin Privilege Active ({DREW_IT_ALERT_EMAIL}):</strong> You can switch into Jesse’s or Jen’s operator view without re-entering credentials. Each user’s personal Google tokens remain isolated and are never shared across views.
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>Credential Lock Active:</strong> Switching to another team member’s account requires signing in with their Google Workspace or team credentials. Only Drew ({DREW_IT_ALERT_EMAIL}) can switch views without credentials.
              </div>
            </div>
          )}

          <div className="space-y-3">
            {REGISTERED_OPERATORS.map((op) => {
              const isActive = activeOperatorId === op.id;
              const unlocked = canAccessOperatorWithoutReauth(op.email, op.id);
              const pendingTaskCount = tasks.filter((t) => {
                if (t.isCompleted) return false;
                if (op.role === 'field_lead') return t.assignedTo === 'jesse' || t.assignedTo === 'both' || t.assignedTo === 'all';
                if (op.role === 'office_billing') return t.assignedTo === 'jen' || t.assignedTo === 'both' || t.assignedTo === 'all';
                if (op.role === 'it_support') return t.assignedTo === 'it' || t.assignedTo === 'all';
                return false;
              }).length;

              return (
                <div
                  key={op.id}
                  onClick={() => {
                    if (unlocked) {
                      onSelectOperator(op.id);
                      onClose();
                    } else if (onRequireAuthForOperator) {
                      onClose();
                      onRequireAuthForOperator(op.id, op.email);
                    }
                  }}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                    isActive
                      ? 'bg-white border-emerald-600 shadow-md ring-2 ring-emerald-600/30'
                      : 'bg-[#fafcf9] border-[#c4d4c0] hover:border-emerald-600/60 hover:bg-white shadow-2xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-2xl ${op.avatarColor} text-white flex items-center justify-center text-xl shadow-xs shrink-0 mt-0.5`}>
                        {op.avatarEmoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-brand-serif font-bold text-slate-900 text-sm sm:text-base">
                            {op.name}
                          </span>
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold ${
                            op.role === 'office_billing'
                              ? 'bg-rose-100 text-rose-950 border border-rose-300'
                              : op.role === 'it_support'
                              ? 'bg-indigo-100 text-indigo-950 border border-indigo-300'
                              : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                          }`}>
                            {op.badgeText}
                          </span>
                        </div>

                        <div className="text-xs font-semibold text-[#1a472a] mt-0.5">
                          {op.roleTitle}
                        </div>

                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-600 flex-wrap">
                          <span className="flex items-center gap-1 text-slate-700">
                            <Smartphone className="w-3.5 h-3.5 text-slate-500" />
                            <span className="truncate">{op.device}</span>
                          </span>
                          <span>·</span>
                          <span className="flex items-center gap-1 font-mono text-[10px] text-slate-600">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{op.email}</span>
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                          {op.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      {isActive ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs">
                          <Check className="w-3.5 h-3.5" />
                          <span>ACTIVE NOW</span>
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          className="px-3 py-1 rounded-full bg-indigo-50 hover:bg-[#1a472a] hover:text-white text-indigo-900 font-semibold text-[11px] transition-colors border border-indigo-200 cursor-pointer"
                        >
                          {canSwitchWithoutCreds ? 'Switch (Drew IT)' : 'Use This Device'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="px-3 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 font-semibold text-[11px] transition-colors border border-amber-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Sign In Required</span>
                        </button>
                      )}

                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                        {pendingTaskCount} {pendingTaskCount === 1 ? 'task' : 'tasks'} waiting
                      </span>
                    </div>
                  </div>

                  {/* Responsibilities Chips */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {op.primaryResponsibilities.map((resp, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                      >
                        ✓ {resp}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#edf3ea] border-t border-[#c4d4c0] flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>Per-User &amp; Per-Device Workspace Isolation Active</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#1a472a] hover:bg-[#143921] text-white font-bold text-xs shadow-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
