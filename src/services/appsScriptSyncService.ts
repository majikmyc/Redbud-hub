import { AppCloudState } from '../types';

export interface AppsScriptPushResult {
  status: 'ok' | 'error';
  syncedAt: string;
  chunks?: number;
  bytes?: number;
  transport: 'direct' | 'proxy';
  error?: string;
}

export interface AppsScriptPullResult {
  status: 'ok' | 'error';
  syncedAt: string | null;
  data: Partial<AppCloudState> | null;
  transport: 'direct' | 'proxy';
  error?: string;
}

export interface AppsScriptSyncOptions {
  /** Prefer RedBud's Express proxy (/api/sync/apps-script) first, falling back to direct browser CORS-safe fetch */
  preferProxy?: boolean;
  /** Request timeout in milliseconds (default: 12000ms) */
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 12000;

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/s/') &&
    (trimmed.endsWith('/exec') || trimmed.includes('/exec?'))
  );
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Unwraps either the new `{ status: 'ok', data: { ... } }` Apps Script envelope
 * or legacy raw state JSON returned directly from `doGet`.
 */
function unwrapAppsScriptState(parsed: unknown): {
  data: Partial<AppCloudState> | null;
  syncedAt: string | null;
} {
  if (!parsed || typeof parsed !== 'object') {
    return { data: null, syncedAt: null };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.status === 'error') {
    throw new Error(String(obj.error || 'Apps Script returned an error.'));
  }
  if (obj.data && typeof obj.data === 'object') {
    return {
      data: obj.data as Partial<AppCloudState>,
      syncedAt: typeof obj.syncedAt === 'string' ? obj.syncedAt : null,
    };
  }
  return {
    data: obj as Partial<AppCloudState>,
    syncedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : null,
  };
}

/**
 * Direct browser-to-Apps-Script POST using `Content-Type: text/plain;charset=utf-8`.
 * Using `text/plain` keeps the request a CORS "simple request" so the browser skips
 * the OPTIONS preflight (which Google Apps Script does not support) and follows the
 * 302 redirect to script.googleusercontent.com cleanly.
 */
async function pushDirectToAppsScript(
  webhookUrl: string,
  payload: Partial<AppCloudState>,
  timeoutMs: number
): Promise<AppsScriptPushResult> {
  const response = await fetchWithTimeout(
    webhookUrl,
    {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      credentials: 'omit',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );

  const rawText = await response.text();
  if (!response.ok) {
    throw new Error(`Apps Script push failed (HTTP ${response.status}).`);
  }

  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (parsed.status === 'error') {
      throw new Error(String(parsed.error || 'Apps Script rejected push payload.'));
    }
    return {
      status: 'ok',
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : new Date().toISOString(),
      chunks: typeof parsed.chunks === 'number' ? parsed.chunks : undefined,
      bytes: typeof parsed.bytes === 'number' ? parsed.bytes : undefined,
      transport: 'direct',
    };
  } catch (err) {
    if (rawText.trim().startsWith('<')) {
      throw new Error(
        'Apps Script returned HTML instead of JSON. Ensure deployment access is set to "Anyone".'
      );
    }
    throw err;
  }
}

/**
 * Direct browser-to-Apps-Script GET with cache-busting query string and redirect following.
 */
async function pullDirectFromAppsScript(
  webhookUrl: string,
  timeoutMs: number
): Promise<AppsScriptPullResult> {
  const separator = webhookUrl.includes('?') ? '&' : '?';
  const cacheBustedUrl = `${webhookUrl}${separator}t=${Date.now()}`;

  const response = await fetchWithTimeout(
    cacheBustedUrl,
    {
      method: 'GET',
      mode: 'cors',
      redirect: 'follow',
      credentials: 'omit',
    },
    timeoutMs
  );

  const rawText = await response.text();
  if (!response.ok) {
    throw new Error(`Apps Script pull failed (HTTP ${response.status}).`);
  }

  if (rawText.trim().startsWith('<')) {
    throw new Error(
      'Apps Script returned HTML instead of JSON. Ensure deployment access is set to "Anyone".'
    );
  }

  const parsed = JSON.parse(rawText) as unknown;
  const { data, syncedAt } = unwrapAppsScriptState(parsed);
  return {
    status: 'ok',
    syncedAt,
    data,
    transport: 'direct',
  };
}

/**
 * Pushes RedBud Hub state to a Google Apps Script Web App URL.
 * Supports both direct CORS-safe browser fetch and RedBud's server-side proxy fallback.
 */
export async function pushToAppsScript(
  webhookUrl: string,
  payload: Partial<AppCloudState>,
  options: AppsScriptSyncOptions = {}
): Promise<AppsScriptPushResult> {
  const trimmedUrl = webhookUrl.trim();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const preferProxy = options.preferProxy ?? true;

  const tryProxy = async (): Promise<AppsScriptPushResult> => {
    const res = await fetchWithTimeout(
      '/api/sync/apps-script',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: trimmedUrl,
          action: 'push',
          payload,
        }),
      },
      timeoutMs
    );
    const json = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(json.error || `Proxy push failed (HTTP ${res.status}).`));
    }
    return {
      status: 'ok',
      syncedAt: typeof json.syncedAt === 'string' ? json.syncedAt : new Date().toISOString(),
      transport: 'proxy',
    };
  };

  if (preferProxy) {
    try {
      return await tryProxy();
    } catch {
      return await pushDirectToAppsScript(trimmedUrl, payload, timeoutMs);
    }
  }

  try {
    return await pushDirectToAppsScript(trimmedUrl, payload, timeoutMs);
  } catch {
    return await tryProxy();
  }
}

/**
 * Pulls RedBud Hub state from a Google Apps Script Web App URL.
 * Supports both direct CORS-safe browser fetch and RedBud's server-side proxy fallback.
 */
export async function pullFromAppsScript(
  webhookUrl: string,
  options: AppsScriptSyncOptions = {}
): Promise<AppsScriptPullResult> {
  const trimmedUrl = webhookUrl.trim();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const preferProxy = options.preferProxy ?? true;

  const tryProxy = async (): Promise<AppsScriptPullResult> => {
    const res = await fetchWithTimeout(
      '/api/sync/apps-script',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: trimmedUrl,
          action: 'pull',
        }),
      },
      timeoutMs
    );
    const json = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(json.error || `Proxy pull failed (HTTP ${res.status}).`));
    }
    const unwrapped = unwrapAppsScriptState(json.data);
    return {
      status: 'ok',
      syncedAt: unwrapped.syncedAt || (typeof json.syncedAt === 'string' ? json.syncedAt : null),
      data: unwrapped.data,
      transport: 'proxy',
    };
  };

  if (preferProxy) {
    try {
      return await tryProxy();
    } catch {
      return await pullDirectFromAppsScript(trimmedUrl, timeoutMs);
    }
  }

  try {
    return await pullDirectFromAppsScript(trimmedUrl, timeoutMs);
  } catch {
    return await tryProxy();
  }
}
