import { DREW_IT_ALERT_EMAIL, getFirebaseIdToken } from './authService';

export interface ITSecurityCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface ITServerEvent {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'security';
  source: string;
  message: string;
}

export interface ITChangeProposal {
  id: string;
  title: string;
  category:
    | 'security'
    | 'data_repair'
    | 'config_change'
    | 'system_maintenance'
    | 'gmail_alert'
    | 'dev_patch';
  severity: 'low' | 'medium' | 'high' | 'critical';
  summary: string;
  impactAnalysis: string;
  rollbackPlan: string;
  actionType: string;
  payload?: Record<string, unknown>;
  requiresDoubleConfirm: boolean;
  status: 'pending_approval' | 'approved_executed' | 'rejected';
  createdAt: string;
  createdBy: string;
  decidedAt?: string;
  decidedBy?: string;
  executionResult?: string;
  backupFile?: string;
}

export interface ITAuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  severity: 'info' | 'warn' | 'critical';
  details: string;
}

export interface ITAlertPreferences {
  recipientEmail: string;
  alertOnCriticalErrors: boolean;
  alertOnSyncDrift: boolean;
  alertOnUnauthorizedAccess: boolean;
  alertOnChangeApprovals: boolean;
  digestFrequency: 'immediate' | 'daily' | 'weekly';
}

export interface ITAlertEmailDraft {
  id: string;
  to: string;
  subject: string;
  severity: 'info' | 'warning' | 'critical';
  body: string;
  createdAt?: string;
}

export interface ITSystemHealthSnapshot {
  status: 'healthy' | 'warning' | 'critical';
  checkedAt: string;
  recipientEmail: string;
  server: {
    uptimeSec: number;
    nodeVersion: string;
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    activeLiveVoiceSockets: number;
    appVersion: string;
    buildCode: number;
    releaseId: string;
    hasCompiledApk: boolean;
  };
  services: {
    geminiApiConfigured: boolean;
    geminiChatModel: string;
    geminiLiveModel: string;
    liveVoiceBridgeReady: boolean;
    firebaseProjectId: string | null;
    firestoreRulesPresent: boolean;
    gmailWorkspaceScopeConfigured: boolean;
  };
  syncStorage: {
    exists: boolean;
    sizeKb: number;
    lastModifiedAt: string | null;
    quoteCount: number;
    clientCount: number;
    captureCount: number;
    taskCount: number;
    deviceCount: number;
    integrityIssues: string[];
  };
  securityChecks: ITSecurityCheck[];
  recentEvents: ITServerEvent[];
  proposals: ITChangeProposal[];
  auditLog: ITAuditLogEntry[];
  alertPreferences: ITAlertPreferences;
}

export interface ITGmailAlertMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
}

async function buildITHeaders(operatorEmail: string): Promise<Record<string, string>> {
  const idToken = await getFirebaseIdToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-it-operator-email': operatorEmail.trim().toLowerCase(),
    'x-it-operator-role': 'it_support',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export async function fetchITSystemHealth(
  operatorEmail: string
): Promise<ITSystemHealthSnapshot> {
  const res = await fetch('/api/it-ops/health', {
    headers: await buildITHeaders(operatorEmail),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Failed to load IT system health (${res.status})`);
  }
  return data as ITSystemHealthSnapshot;
}

export async function askDrewITAgent(params: {
  operatorEmail: string;
  prompt: string;
  clientTelemetry: Record<string, unknown>;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{
  reply: string;
  proposedAction: ITChangeProposal | null;
  suggestedAlertEmail: ITAlertEmailDraft | null;
  source: string;
  proposals: ITChangeProposal[];
  auditLog: ITAuditLogEntry[];
}> {
  const res = await fetch('/api/it-ops/agent', {
    method: 'POST',
    headers: await buildITHeaders(params.operatorEmail),
    body: JSON.stringify({
      prompt: params.prompt,
      clientTelemetry: params.clientTelemetry,
      history: params.history,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `IT Ops agent request failed (${res.status})`);
  }
  return data;
}

export async function executeApprovedITProposal(params: {
  operatorEmail: string;
  proposalId: string;
  confirmationPhrase?: string;
}): Promise<{
  status: string;
  proposal: ITChangeProposal;
  executionResult: string;
  backupFile?: string;
  clientEffect: { type: string; payload?: Record<string, unknown> } | null;
  health: ITSystemHealthSnapshot;
}> {
  const res = await fetch('/api/it-ops/execute', {
    method: 'POST',
    headers: await buildITHeaders(params.operatorEmail),
    body: JSON.stringify({
      proposalId: params.proposalId,
      explicitApproval: true,
      confirmationPhrase: params.confirmationPhrase || '',
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Failed to execute approved change (${res.status})`);
  }
  return data;
}

export async function rejectITProposal(params: {
  operatorEmail: string;
  proposalId: string;
}): Promise<{ proposals: ITChangeProposal[]; auditLog: ITAuditLogEntry[] }> {
  const res = await fetch('/api/it-ops/proposals', {
    method: 'POST',
    headers: await buildITHeaders(params.operatorEmail),
    body: JSON.stringify({
      action: 'reject',
      proposalId: params.proposalId,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to reject proposal');
  }
  return data;
}

export async function saveITAlertPreferences(params: {
  operatorEmail: string;
  alertPreferences: ITAlertPreferences;
}): Promise<{ alertPreferences: ITAlertPreferences; auditLog: ITAuditLogEntry[] }> {
  const res = await fetch('/api/it-ops/proposals', {
    method: 'POST',
    headers: await buildITHeaders(params.operatorEmail),
    body: JSON.stringify({
      action: 'update_alert_preferences',
      alertPreferences: {
        ...params.alertPreferences,
        recipientEmail: DREW_IT_ALERT_EMAIL,
      },
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to save alert preferences');
  }
  return data;
}

export async function recordITGmailAlertAudit(params: {
  operatorEmail: string;
  subject: string;
  messageId: string;
}): Promise<{ auditLog: ITAuditLogEntry[] }> {
  const res = await fetch('/api/it-ops/proposals', {
    method: 'POST',
    headers: await buildITHeaders(params.operatorEmail),
    body: JSON.stringify({
      action: 'record_gmail_alert_sent',
      auditEntry: {
        details: `Approved & sent Gmail IT alert "${params.subject}" to ${DREW_IT_ALERT_EMAIL} (Gmail ID: ${params.messageId}).`,
      },
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to record Gmail alert audit');
  }
  return data;
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Sends a real Gmail API alert email strictly to Drew's IT address (majikmyc@gmail.com).
 * MUST ONLY be called after Drew explicitly confirms the Alert Approval Card.
 */
export async function sendITAlertEmailViaGmail(
  accessToken: string,
  draft: ITAlertEmailDraft
): Promise<{ id: string; threadId: string }> {
  const boundary = `redbud_it_ops_${Date.now()}`;
  const severityColor =
    draft.severity === 'critical'
      ? '#b91c1c'
      : draft.severity === 'warning'
      ? '#b45309'
      : '#1a472a';
  const escapedBodyHtml = draft.body
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');

  const htmlBody = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; background: #ffffff; color: #0f172a;">
  <div style="background: ${severityColor}; color: #ffffff; padding: 18px 22px;">
    <div style="font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.9; font-weight: 700;">RedBud IT Operations &amp; Security Alert · ${draft.severity.toUpperCase()}</div>
    <h2 style="margin: 6px 0 0; font-size: 18px; font-weight: 700;">${draft.subject.replace(/</g, '&lt;')}</h2>
  </div>
  <div style="padding: 20px 22px; font-size: 13px; line-height: 1.6; color: #1e293b;">
    ${escapedBodyHtml}
  </div>
  <div style="padding: 12px 22px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b;">
    Sent via RedBud IT Operations Agent (Verified IT Approval by ${DREW_IT_ALERT_EMAIL})
  </div>
</div>`;

  const rawMime = [
    `To: ${DREW_IT_ALERT_EMAIL}`,
    `Subject: ${draft.subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    draft.body,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    htmlBody,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodeBase64Url(rawMime) }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gmail API send failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as { id: string; threadId: string };
}

/**
 * Fetches recent RedBud IT Ops alerts from Drew's connected Gmail account.
 */
export async function fetchRecentITAlertEmails(
  accessToken: string
): Promise<ITGmailAlertMessage[]> {
  const query = encodeURIComponent('"RedBud IT Ops" OR "RedBud Lawn"');
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=8`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!listRes.ok) {
    throw new Error(`Failed to fetch Gmail IT alerts (${listRes.status})`);
  }
  const listData = await listRes.json();
  const messages: Array<{ id: string; threadId: string }> = listData.messages || [];
  if (messages.length === 0) return [];

  const details = await Promise.all(
    messages.slice(0, 6).map(async (m) => {
      try {
        const dRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!dRes.ok) return null;
        const d = await dRes.json();
        const headers: Array<{ name: string; value: string }> = d.payload?.headers || [];
        const getH = (n: string) =>
          headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || '';
        return {
          id: m.id,
          threadId: m.threadId,
          subject: getH('Subject') || '(No Subject)',
          from: getH('From'),
          to: getH('To'),
          date: getH('Date'),
          snippet: d.snippet || '',
        };
      } catch {
        return null;
      }
    })
  );

  return details.filter((item): item is ITGmailAlertMessage => item !== null);
}
