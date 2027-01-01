import {
  type AdminDashboardSnapshot,
  type AdminStatusResponse,
  type AuthMeResponse,
  type AuthSessionResponse,
  type AuthUser,
  type CashTopUpRequest,
  type CashWsEvent,
  type PlayerMeResponse,
  type PlayerWalletSnapshot,
  type SkinPurchaseRecord,
} from './cashCatalog';
import type { HeroId } from './types';
import type { HudLayoutState } from './hudLayout';

export const DEFAULT_CASH_API_URL = 'http://localhost:8787';
export const DEFAULT_CASH_WS_URL = 'ws://localhost:8787';

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function unwrapUrlCandidate(rawUrl: string): string {
  let s = rawUrl.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  const mdMatch = /^\[[^\]]*\]\(([^)\s]+)\)$/.exec(s);
  if (mdMatch?.[1]) {
    s = mdMatch[1].trim();
  }
  return s;
}

function readViteEnv(key: 'VITE_CASH_API_URL' | 'VITE_CASH_WS_URL'): string {
  try {
    const env = import.meta.env as Record<string, string | undefined> | undefined;
    return (env?.[key] ?? '').trim();
  } catch {
    return '';
  }
}

export function normalizeCashApiUrl(rawUrl: string): string {
  const candidate = unwrapUrlCandidate(rawUrl);
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    const pathname = parsed.pathname === '/' ? '' : parsed.pathname;
    return stripTrailingSlash(`${parsed.origin}${pathname}`);
  } catch {
    return '';
  }
}

export function normalizeCashWsUrl(rawUrl: string, playerId?: string): string {
  const trimmed = unwrapUrlCandidate(rawUrl);
  if (!trimmed) {
    return playerId
      ? `${DEFAULT_CASH_WS_URL}/ws/cash?playerId=${encodeURIComponent(playerId)}`
      : `${DEFAULT_CASH_WS_URL}/ws/cash`;
  }
  const hasQuery = trimmed.includes('?');
  const [basePart, queryPart] = hasQuery ? trimmed.split('?', 2) : [trimmed, ''];
  let cleanBase = stripTrailingSlash(basePart);
  let needsPath = false;
  try {
    const parsed = new URL(cleanBase);
    if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
    else if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
    else if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
      return playerId
        ? `${DEFAULT_CASH_WS_URL}/ws/cash?playerId=${encodeURIComponent(playerId)}`
        : `${DEFAULT_CASH_WS_URL}/ws/cash`;
    }
    needsPath = parsed.pathname === '/' || parsed.pathname === '';
    cleanBase = stripTrailingSlash(parsed.toString());
  } catch {
    return playerId
      ? `${DEFAULT_CASH_WS_URL}/ws/cash?playerId=${encodeURIComponent(playerId)}`
      : `${DEFAULT_CASH_WS_URL}/ws/cash`;
  }
  const withPath = needsPath ? `${cleanBase}/ws/cash` : cleanBase;
  const params = new URLSearchParams(queryPart);
  if (playerId) params.set('playerId', playerId);
  const qs = params.toString();
  return qs ? `${withPath}?${qs}` : withPath;
}

function isAiStudioRunAppHost(hostname: string): boolean {
  return /^(?:ais-dev|ais-pre)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i.test(hostname);
}

export function shouldUseSameOriginOnCurrentHost(
  normalizedUrl: string,
  currentLocation?: { origin: string; host: string; hostname: string }
): boolean {
  const loc =
    currentLocation ??
    (typeof window !== 'undefined' ? window.location : undefined);
  if (!normalizedUrl || !loc || !loc.origin.startsWith('http')) {
    return false;
  }
  try {
    const parsed = new URL(normalizedUrl);
    if (parsed.host === loc.host) return true;
    const currentHost = loc.hostname;
    const isLocalWindow = currentHost === 'localhost' || currentHost === '127.0.0.1';
    const isTargetAiStudio = isAiStudioRunAppHost(parsed.hostname);
    // Never let a stale AI Studio preview/shared URL (e.g. from a remixed env var) hijack same-origin /api or /ws/cash.
    return isTargetAiStudio && (isLocalWindow || isAiStudioRunAppHost(currentHost));
  } catch {
    return false;
  }
}

export function getCashApiBaseUrl(): string {
  const configured = normalizeCashApiUrl(readViteEnv('VITE_CASH_API_URL'));
  if (configured && !shouldUseSameOriginOnCurrentHost(configured)) {
    return configured;
  }
  // In full-stack preview/hosted builds served by server.ts, prefer same-origin /api so live preview works immediately.
  if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
    return '';
  }
  return DEFAULT_CASH_API_URL;
}

export function getCashWsUrl(): string {
  const rawWs = readViteEnv('VITE_CASH_WS_URL');
  const configured = rawWs ? normalizeCashWsUrl(rawWs) : '';
  if (configured && !shouldUseSameOriginOnCurrentHost(configured)) {
    return configured;
  }
  if (typeof window !== 'undefined' && window.location.host) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws/cash`;
  }
  return normalizeCashWsUrl(DEFAULT_CASH_WS_URL);
}

export function getCashEndpointInfo(): {
  apiLabel: string;
  wsLabel: string;
  usingEnvOverride: boolean;
  defaultApiUrl: string;
  defaultWsUrl: string;
} {
  const envApi = normalizeCashApiUrl(readViteEnv('VITE_CASH_API_URL'));
  const rawWs = readViteEnv('VITE_CASH_WS_URL');
  const envWs = rawWs ? normalizeCashWsUrl(rawWs) : '';
  const sameOrigin = typeof window !== 'undefined' && window.location.host;
  const effectiveApiOverride = envApi && !shouldUseSameOriginOnCurrentHost(envApi) ? envApi : '';
  const effectiveWsOverride = envWs && !shouldUseSameOriginOnCurrentHost(envWs) ? envWs : '';
  const apiLabel = effectiveApiOverride
    ? effectiveApiOverride
    : sameOrigin
    ? `${window.location.origin} (same-origin /api)`
    : DEFAULT_CASH_API_URL;
  const wsLabel = effectiveWsOverride
    ? effectiveWsOverride
    : sameOrigin
    ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/cash`
    : `${DEFAULT_CASH_WS_URL}/ws/cash`;
  return {
    apiLabel,
    wsLabel,
    usingEnvOverride: Boolean(effectiveApiOverride || effectiveWsOverride),
    defaultApiUrl: DEFAULT_CASH_API_URL,
    defaultWsUrl: DEFAULT_CASH_WS_URL,
  };
}

export type CashApiErrorKind = 'http' | 'network' | 'cors' | 'timeout' | 'parse';

export class CashApiError extends Error {
  public readonly status: number;
  public readonly kind: CashApiErrorKind;
  public readonly url: string;
  constructor(message: string, status: number, kind: CashApiErrorKind = 'http', url = '') {
    super(message);
    this.name = 'CashApiError';
    this.status = status;
    this.kind = kind;
    this.url = url;
  }
}

export function formatFetchFailureMessage(
  err: unknown,
  targetUrl: string,
  isCrossOrigin: boolean
): { kind: CashApiErrorKind; message: string } {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return {
      kind: 'timeout',
      message: `หมดเวลาเชื่อมต่อเซิร์ฟเวอร์ (Timeout) · ปลายทาง: ${targetUrl} กรุณาลองใหม่อีกครั้ง`,
    };
  }
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (isCrossOrigin) {
    return {
      kind: 'cors',
      message: `เชื่อมต่อ API ข้ามโดเมนไม่สำเร็จ (Network/CORS) · ปลายทาง: ${targetUrl} (${rawMsg}) — ตรวจสอบ URL และ CORS (CASH_ALLOWED_ORIGIN) บนเซิร์ฟเวอร์`,
    };
  }
  return {
    kind: 'network',
    message: `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ API ได้ (Network Error) · ปลายทาง: ${targetUrl} (${rawMsg}) — กรุณาตรวจสอบว่าเซิร์ฟเวอร์ทำงานอยู่แล้วลองใหม่อีกครั้ง`,
  };
}

const API_REQUEST_TIMEOUT_MS = 15000;

async function apiFetch<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST';
    body?: unknown;
    token?: string | null;
  }
): Promise<T> {
  const baseUrl = getCashApiBaseUrl();
  const targetUrl = `${baseUrl}${path}`;
  let isCrossOrigin = false;
  if (baseUrl.length > 0 && typeof window !== 'undefined') {
    try {
      isCrossOrigin = new URL(baseUrl).origin !== window.location.origin;
    } catch {
      isCrossOrigin = true;
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'CashShopClient',
  };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  // Bearer token auth held strictly in JS/React memory (never localStorage/sessionStorage)
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller !== null
      ? globalThis.setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS)
      : null;

  let res: Response;
  try {
    res = await fetch(targetUrl, {
      method: options?.method ?? 'GET',
      headers,
      // Cross-origin standalone servers (e.g. http://localhost:8787) authenticate purely via Bearer header;
      // same-origin preview also restores HttpOnly session cookies across refreshes.
      credentials: isCrossOrigin ? 'omit' : 'include',
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller?.signal,
    });
  } catch (err) {
    const info = formatFetchFailureMessage(err, targetUrl, isCrossOrigin);
    throw new CashApiError(info.message, 0, info.kind, targetUrl);
  } finally {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
  }

  const contentType = res.headers.get('content-type') ?? '';
  let payload: unknown = null;
  let parsedJson = false;
  if (contentType.includes('application/json')) {
    try {
      payload = await res.json();
      parsedJson = true;
    } catch {
      // Malformed JSON
    }
  } else {
    try {
      const text = await res.text();
      if (text) {
        try {
          payload = JSON.parse(text);
          parsedJson = true;
        } catch {
          // Non-JSON error/HTML page
        }
      }
    } catch {
      // Ignore body read error
    }
  }

  if (!res.ok) {
    const serverMsg =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : '';
    if (serverMsg) {
      throw new CashApiError(`${serverMsg} (HTTP ${res.status})`, res.status, 'http', targetUrl);
    }
    const statusLabel = res.statusText ? ` ${res.statusText}` : '';
    throw new CashApiError(
      `เซิร์ฟเวอร์ตอบกลับผิดพลาด (HTTP ${res.status}${statusLabel}) · ${path}${parsedJson ? '' : ' (ไม่ได้รับข้อมูล JSON)'}`,
      res.status,
      'http',
      targetUrl
    );
  }

  if (!parsedJson) {
    throw new CashApiError(
      `เซิร์ฟเวอร์ไม่ได้ส่งข้อมูล JSON กลับมา (HTTP ${res.status}) · ${path} — ตรวจสอบว่า Backend API เปิดทำงานที่ /api`,
      res.status,
      'parse',
      targetUrl
    );
  }
  return payload as T;
}

// ==================== Unified Auth API ====================
export function fetchAuthMe(token?: string | null): Promise<AuthMeResponse> {
  return apiFetch<AuthMeResponse>('/api/auth/me', { token });
}

export function fetchMe(token?: string | null): Promise<PlayerMeResponse> {
  return apiFetch<PlayerMeResponse>('/api/me', { token });
}

export function registerUser(input: {
  username: string;
  password: string;
  displayName?: string;
}): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/api/auth/register', {
    method: 'POST',
    body: input,
  });
}

export function loginUser(input: {
  username: string;
  password: string;
}): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/api/auth/login', {
    method: 'POST',
    body: input,
  });
}

export function logoutUser(token?: string | null): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
    token,
  });
}

// ==================== Authenticated Wallet & Cash Shop API ====================
export function fetchPlayerState(token?: string | null): Promise<PlayerWalletSnapshot> {
  return apiFetch<PlayerWalletSnapshot>('/api/state', { token });
}

export function fetchHudLayout(token?: string | null): Promise<{ layout: HudLayoutState | null }> {
  return apiFetch<{ layout: HudLayoutState | null }>('/api/profile/hud-layout', { token });
}

export function saveHudLayout(
  layout: HudLayoutState,
  token?: string | null
): Promise<{ layout: HudLayoutState }> {
  return apiFetch<{ layout: HudLayoutState }>('/api/profile/hud-layout', {
    method: 'POST',
    body: { layout },
    token,
  });
}

export function createTopUpRequest(
  input: {
    playerLabel?: string;
    packId: string;
    paymentRef: string;
  },
  token?: string | null
): Promise<{ request: CashTopUpRequest; wallet: PlayerWalletSnapshot }> {
  return apiFetch('/api/requests', { method: 'POST', body: input, token });
}

export function purchaseSkinRequest(
  input: {
    heroId: HeroId;
    skinId: string;
  },
  token?: string | null
): Promise<{ purchase: SkinPurchaseRecord; wallet: PlayerWalletSnapshot }> {
  return apiFetch('/api/shop/purchase', { method: 'POST', body: input, token });
}

// ==================== Admin API (server-enforced role === 'admin') ====================
export function fetchAdminStatus(token?: string | null): Promise<AdminStatusResponse> {
  return apiFetch<AdminStatusResponse>('/api/admin/status', { token });
}

export function setupInitialAdmin(input: {
  username: string;
  password: string;
  setupKey: string;
}): Promise<{ user: AuthUser; username: string; expiresAt: number; token: string; wallet: PlayerWalletSnapshot }> {
  return apiFetch('/api/admin/setup', { method: 'POST', body: input });
}

export function fetchAdminRequests(token?: string | null): Promise<AdminDashboardSnapshot> {
  return apiFetch<AdminDashboardSnapshot>('/api/admin/requests', { token });
}

export function decideAdminRequest(
  requestId: string,
  decision: 'approve' | 'reject',
  note: string,
  token?: string | null
): Promise<{ request: CashTopUpRequest; wallet: PlayerWalletSnapshot }> {
  return apiFetch(`/api/admin/requests/${encodeURIComponent(requestId)}/decide`, {
    method: 'POST',
    body: { decision, note },
    token,
  });
}

export function refundAdminItem(
  input: { requestId?: string; purchaseId?: string; note?: string },
  token?: string | null
): Promise<{
  kind: 'request' | 'purchase';
  request?: CashTopUpRequest;
  purchase?: SkinPurchaseRecord;
  wallet: PlayerWalletSnapshot;
}> {
  return apiFetch('/api/admin/refund', {
    method: 'POST',
    body: input,
    token,
  });
}

// ==================== Realtime WebSocket Client ====================
export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export class CashRealtimeClient {
  private ws: WebSocket | null = null;
  private disposed = false;
  private retryDelay = 1000;
  private retryTimer: number | null = null;
  private sessionToken: string | null = null;
  private readonly onEvent: (event: CashWsEvent) => void;
  private readonly onStatus: (status: RealtimeStatus) => void;

  constructor(
    initialToken: string | null,
    onEvent: (event: CashWsEvent) => void,
    onStatus: (status: RealtimeStatus) => void
  ) {
    this.sessionToken = initialToken;
    this.onEvent = onEvent;
    this.onStatus = onStatus;
    this.connect();
  }

  public setSessionToken(token: string | null): void {
    this.sessionToken = token;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (token) {
        this.ws.send(JSON.stringify({ type: 'auth', token }));
      } else {
        this.ws.send(JSON.stringify({ type: 'auth:logout' }));
      }
    }
  }

  private connect(): void {
    if (this.disposed) return;
    this.onStatus(this.retryDelay > 1000 ? 'reconnecting' : 'connecting');

    try {
      const ws = new WebSocket(getCashWsUrl());
      this.ws = ws;

      ws.onopen = () => {
        if (this.disposed || this.ws !== ws) return;
        this.retryDelay = 1000;
        this.onStatus('connected');
        if (this.sessionToken) {
          ws.send(JSON.stringify({ type: 'auth', token: this.sessionToken }));
        }
      };

      ws.onmessage = (msgEvent) => {
        if (this.disposed || this.ws !== ws) return;
        try {
          const parsed = JSON.parse(String(msgEvent.data)) as CashWsEvent;
          this.onEvent(parsed);
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = () => {
        if (this.disposed || this.ws !== ws) return;
        this.ws = null;
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        // Close event will trigger reconnect
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.disposed) return;
    this.onStatus('reconnecting');
    const delay = this.retryDelay;
    this.retryDelay = Math.min(15000, this.retryDelay * 2);
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, delay);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.onStatus('offline');
  }
}
