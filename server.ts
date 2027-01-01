import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import { CashStore, CashStoreError, SESSION_TTL_MS, type AuthSession } from './server/cashStore.ts';
import { type CashWsEvent } from './src/game/cashCatalog.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_COOKIE_NAME = 'moba_session';

const store = new CashStore();

// Simple in-memory rate limiter for auth endpoints
interface RateEntry {
  count: number;
  resetAt: number;
}
const loginAttempts = new Map<string, RateEntry>();
const MAX_LOGIN_ATTEMPTS = 20;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function clearRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function extractSessionToken(req: http.IncomingMessage): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) return { token: cookieToken, viaCookie: true };
  return { token: null, viaCookie: false };
}

function shouldUseSecureCookie(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https') {
    return true;
  }
  if (req.secure) return true;
  const host = String(req.headers.host ?? '');
  return host.startsWith('localhost') || host.startsWith('127.0.0.1');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (shouldUseSecureCookie(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (shouldUseSecureCookie(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function parseAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const rawList = process.env.CASH_ALLOWED_ORIGIN ?? '';
  for (const part of rawList.split(',')) {
    const trimmed = part.trim();
    if (!trimmed || trimmed === '*') continue;
    try {
      allowed.add(new URL(trimmed).origin);
    } catch {
      // Ignore invalid origin entry
    }
  }
  const appUrl = (process.env.APP_URL ?? '').trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(appUrl);
      allowed.add(parsed.origin);
      // Pair AI Studio dev and shared preview origins for the same applet ID
      if (parsed.hostname.startsWith('ais-dev-') && parsed.hostname.endsWith('.run.app')) {
        allowed.add(`${parsed.protocol}//${parsed.hostname.replace(/^ais-dev-/, 'ais-pre-')}`);
      } else if (parsed.hostname.startsWith('ais-pre-') && parsed.hostname.endsWith('.run.app')) {
        allowed.add(`${parsed.protocol}//${parsed.hostname.replace(/^ais-pre-/, 'ais-dev-')}`);
      }
    } catch {
      // Ignore invalid APP_URL
    }
  }
  return allowed;
}

function isOriginMatchingTargetHost(origin: string, req: Request): boolean {
  try {
    const originHost = new URL(origin).host;
    const targetHost = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
      .split(',')[0]
      .trim();
    return originHost.length > 0 && originHost === targetHost;
  } catch {
    return false;
  }
}

function isAllowedCorsOrigin(origin: string | undefined, req: Request): boolean {
  if (!origin) return false;
  if (isOriginMatchingTargetHost(origin, req)) return true;
  let normalized: string;
  try {
    normalized = new URL(origin).origin;
  } catch {
    return false;
  }
  return parseAllowedOrigins().has(normalized);
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'CashShopClient') return true;
  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser direct API clients without cookies
  return isOriginMatchingTargetHost(origin, req);
}

interface AuthedRequest extends Request {
  authSession?: AuthSession;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractSessionToken(req);
  const session = store.getSession(token);
  if (!session) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    return;
  }
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
      return;
    }
  }
  req.authSession = session;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractSessionToken(req);
  const session = store.getSession(token);
  if (!session) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบด้วยบัญชีแอดมินก่อนใช้งาน' });
    return;
  }
  if (session.role !== 'admin') {
    res.status(403).json({ error: 'สิทธิ์ไม่เพียงพอ เฉพาะบัญชีแอดมินเท่านั้น' });
    return;
  }
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
      return;
    }
  }
  req.authSession = session;
  next();
}

function handleError(res: Response, err: unknown): void {
  if (err instanceof CashStoreError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  console.error('[cash-server]', err);
  res.status(500).json({ error: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' });
}

// ==================== WebSocket hub ====================
interface TrackedSocket {
  ws: WebSocket;
  sessionToken: string | null;
  playerId: string | null;
  isAdmin: boolean;
  isAlive: boolean;
}

const trackedSockets = new Set<TrackedSocket>();

function sendWs(ws: WebSocket, event: CashWsEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcastEvent(event: CashWsEvent, targetPlayerId?: string): void {
  for (const client of trackedSockets) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (client.isAdmin) {
      sendWs(client.ws, event);
    } else if (targetPlayerId && client.playerId === targetPlayerId) {
      sendWs(client.ws, event);
    }
  }
}

function revokeSocketSession(token: string | null): void {
  if (!token) return;
  for (const client of trackedSockets) {
    if (client.sessionToken === token) {
      client.sessionToken = null;
      client.playerId = null;
      client.isAdmin = false;
    }
  }
}

// ==================== Express app ====================
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'รูปแบบข้อมูลคำขอ (JSON) ไม่ถูกต้อง' });
    return;
  }
  next(err);
});

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  const origin = req.headers.origin;
  const originAllowed = isAllowedCorsOrigin(origin, req);
  if (originAllowed && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  // Handle /api/* CORS preflight directly so it never falls through to Vite middleware or SPA fallback.
  if (req.method === 'OPTIONS' && req.path.startsWith('/api/')) {
    if (!origin || originAllowed) {
      res.status(204).end();
    } else {
      res.status(403).json({
        error: `Origin ${origin} ไม่ได้รับอนุญาตจาก CORS (ตั้งค่า CASH_ALLOWED_ORIGIN หากต้องการเชื่อมต่อข้ามโดเมน)`,
      });
    }
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'cash-shop', time: new Date().toISOString() });
});

// ==================== Unified Player & Admin Auth ====================
app.get('/api/auth/me', (req, res) => {
  const cfg = store.getAdminAuthStatus(process.env);
  const { token } = extractSessionToken(req);
  const session = store.getSession(token);
  if (!session) {
    res.json({
      authenticated: false,
      user: null,
      adminConfigured: cfg.configured,
      adminEnvManaged: cfg.envManaged,
      adminSetupEnabled: !cfg.configured && cfg.setupKeyRequired && !cfg.envHashInvalid,
      adminHashInvalid: cfg.envHashInvalid,
    });
    return;
  }
  res.json({
    authenticated: true,
    user: store.getSessionUser(session),
    wallet: store.getPlayerSnapshot(session.userId),
    adminConfigured: cfg.configured,
    adminEnvManaged: cfg.envManaged,
    adminSetupEnabled: !cfg.configured && cfg.setupKeyRequired && !cfg.envHashInvalid,
    adminHashInvalid: cfg.envHashInvalid,
  });
});

app.post('/api/auth/register', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'สมัครสมาชิกบ่อยเกินไป กรุณารอสักครู่' });
    return;
  }
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
    return;
  }
  try {
    const { username, password, displayName } = req.body ?? {};
    const { user, wallet } = store.registerPlayer({ username, password, displayName }, process.env);
    clearRateLimit(ip);
    const session = store.createAuthSession(user);
    setSessionCookie(req, res, session.token);
    res.status(201).json({
      user,
      token: session.token,
      expiresAt: session.expiresAt,
      wallet,
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 5 นาที' });
    return;
  }
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
    return;
  }
  try {
    const { username, password } = req.body ?? {};
    const result = store.verifyUserCredentials(username, password, process.env);
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error, reason: result.reason });
      return;
    }
    clearRateLimit(ip);
    const session = store.createAuthSession(result.user);
    setSessionCookie(req, res, session.token);
    res.json({
      user: result.user,
      token: session.token,
      expiresAt: session.expiresAt,
      wallet: store.getPlayerSnapshot(result.user.userId),
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/auth/logout', (req, res) => {
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
    return;
  }
  const { token } = extractSessionToken(req);
  store.revokeSession(token);
  revokeSocketSession(token);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const { token } = extractSessionToken(req);
  const session = store.getSession(token);
  if (!session) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    return;
  }
  try {
    const wallet = store.getPlayerSnapshot(session.userId);
    res.json({
      username: session.username,
      role: session.role,
      coupons: wallet.couponBalance,
      unlockedSkins: wallet.ownedSkins,
      recentPurchases: wallet.purchases.slice(0, 20),
    });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== Player Wallet & Cash Shop ====================
app.get('/api/state', requireAuth, (req: AuthedRequest, res) => {
  try {
    const session = req.authSession!;
    const wallet = store.getPlayerSnapshot(session.userId);
    res.json(wallet);
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/profile/hud-layout', requireAuth, (req: AuthedRequest, res) => {
  try {
    const session = req.authSession!;
    const layout = store.getPlayerHudLayout(session.userId);
    res.json({ layout });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/profile/hud-layout', requireAuth, (req: AuthedRequest, res) => {
  try {
    const session = req.authSession!;
    const rawLayout = req.body && typeof req.body === 'object' ? (req.body as { layout?: unknown }).layout : null;
    if (!rawLayout || typeof rawLayout !== 'object') {
      res.status(400).json({ error: 'รูปแบบข้อมูลการจัดวางปุ่มไม่ถูกต้อง' });
      return;
    }
    const layout = store.savePlayerHudLayout(session.userId, rawLayout);
    res.json({ layout });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/requests', requireAuth, (req: AuthedRequest, res) => {
  try {
    const session = req.authSession!;
    const { packId, paymentRef, playerLabel } = req.body ?? {};
    const label =
      typeof playerLabel === 'string' && playerLabel.trim().length > 0
        ? playerLabel.trim()
        : session.displayName;
    const { request, wallet } = store.createTopUpRequest({
      playerId: session.userId,
      playerLabel: label,
      packId,
      paymentRef,
    });
    broadcastEvent({ type: 'request:created', request }, request.playerId);
    broadcastEvent(
      {
        type: 'player:updated',
        wallet,
        summary: store.getPlayerSummary(request.playerId),
      },
      request.playerId
    );
    res.status(201).json({ request, wallet });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/shop/purchase', requireAuth, (req: AuthedRequest, res) => {
  try {
    const session = req.authSession!;
    const { heroId, skinId } = req.body ?? {};
    const { purchase, wallet, summary } = store.purchaseSkin({
      playerId: session.userId,
      playerLabel: session.displayName,
      heroId,
      skinId,
    });
    broadcastEvent({ type: 'purchase:created', purchase }, purchase.playerId);
    broadcastEvent({ type: 'player:updated', wallet, summary }, purchase.playerId);
    res.status(201).json({ purchase, wallet });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== Admin Routes (role === 'admin' strictly) ====================
app.get('/api/admin/status', (req, res) => {
  const cfg = store.getAdminAuthStatus(process.env);
  const { token } = extractSessionToken(req);
  const session = store.getSession(token);
  const isAdmin = session?.role === 'admin';
  res.json({
    configured: cfg.configured,
    envManaged: cfg.envManaged,
    envHashInvalid: cfg.envHashInvalid,
    hashFormat: cfg.hashFormat,
    authenticated: isAdmin,
    username: isAdmin ? session.username : null,
    role: session?.role ?? null,
    setupKeyEnabled: cfg.setupKeyRequired,
  });
});

app.post('/api/admin/setup', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'ลองตั้งค่าบ่อยเกินไป กรุณารอสักครู่' });
    return;
  }
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
    return;
  }
  try {
    const { username, password, setupKey } = req.body ?? {};
    const adminUser = store.claimInitialAdmin(username, password, process.env, setupKey);
    clearRateLimit(ip);
    const session = store.createAuthSession(adminUser);
    setSessionCookie(req, res, session.token);
    res.status(201).json({
      user: adminUser,
      username: session.username,
      expiresAt: session.expiresAt,
      token: session.token,
      wallet: store.getPlayerSnapshot(adminUser.userId),
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 5 นาที' });
    return;
  }
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
    return;
  }
  try {
    const { username, password } = req.body ?? {};
    const result = store.verifyAdminCredentials(username, password, process.env);
    if (!result.ok) {
      const status =
        result.reason === 'invalid_hash_format'
          ? 500
          : result.reason === 'not_configured'
          ? 503
          : 401;
      res.status(status).json({ error: result.error, reason: result.reason });
      return;
    }
    clearRateLimit(ip);
    const session = store.createAuthSession(result.user);
    setSessionCookie(req, res, session.token);
    res.json({
      user: result.user,
      username: session.username,
      expiresAt: session.expiresAt,
      token: session.token,
      wallet: store.getPlayerSnapshot(result.user.userId),
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/admin/logout', (req, res) => {
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)' });
    return;
  }
  const { token } = extractSessionToken(req);
  store.revokeSession(token);
  revokeSocketSession(token);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/admin/requests', requireAdmin, (_req, res) => {
  try {
    res.json(store.getAdminDashboardSnapshot());
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/admin/requests/:id/decide', requireAdmin, (req: AuthedRequest, res) => {
  try {
    const requestId = String(req.params.id ?? '');
    const { decision, note } = req.body ?? {};
    const adminUser = req.authSession!.username;
    const { request, wallet, summary } = store.decideRequest({
      requestId,
      decision,
      adminUser,
      note,
    });
    broadcastEvent({ type: 'request:updated', request }, request.playerId);
    broadcastEvent({ type: 'player:updated', wallet, summary }, request.playerId);
    res.json({ request, wallet, summary });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/admin/refund', requireAdmin, (req: AuthedRequest, res) => {
  try {
    const { requestId, purchaseId, note } = req.body ?? {};
    const adminUser = req.authSession!.username;
    const result = store.refund({ requestId, purchaseId, adminUser, note });
    if (result.kind === 'request' && result.request) {
      broadcastEvent({ type: 'request:updated', request: result.request }, result.request.playerId);
    }
    if (result.kind === 'purchase' && result.purchase) {
      broadcastEvent(
        { type: 'purchase:updated', purchase: result.purchase },
        result.purchase.playerId
      );
    }
    broadcastEvent(
      { type: 'player:updated', wallet: result.wallet, summary: result.summary },
      result.wallet.playerId
    );
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== HTTP server + WebSocket + Vite ====================
async function bootstrap() {
  const httpServer = http.createServer(app);

  const wss = new WebSocketServer({ server: httpServer, path: '/ws/cash' });

  wss.on('connection', (ws, req) => {
    const { token } = extractSessionToken(req);
    const session = store.getSession(token);

    const tracked: TrackedSocket = {
      ws,
      sessionToken: session ? token : null,
      playerId: session ? session.userId : null,
      isAdmin: session?.role === 'admin',
      isAlive: true,
    };
    trackedSockets.add(tracked);

    sendWs(ws, {
      type: 'connected',
      role: tracked.isAdmin ? 'admin' : tracked.playerId ? 'player' : 'guest',
      playerId: tracked.playerId,
      serverTime: new Date().toISOString(),
    });

    if (session) {
      sendWs(ws, {
        type: 'init',
        wallet: store.getPlayerSnapshot(session.userId),
        admin: session.role === 'admin' ? store.getAdminDashboardSnapshot() : undefined,
      });
    }

    ws.on('pong', () => {
      tracked.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; token?: string };
        if (msg.type === 'ping') {
          sendWs(ws, {
            type: 'connected',
            role: tracked.isAdmin ? 'admin' : tracked.playerId ? 'player' : 'guest',
            playerId: tracked.playerId,
            serverTime: new Date().toISOString(),
          });
          return;
        }
        if (msg.type === 'auth') {
          const authSession = store.getSession(msg.token);
          if (!authSession) {
            tracked.sessionToken = null;
            tracked.playerId = null;
            tracked.isAdmin = false;
            sendWs(ws, { type: 'error', message: 'เซสชันไม่ถูกต้องหรือหมดอายุ' });
            return;
          }
          tracked.sessionToken = msg.token ?? null;
          tracked.playerId = authSession.userId;
          tracked.isAdmin = authSession.role === 'admin';
          sendWs(ws, {
            type: 'auth:ok',
            user: store.getSessionUser(authSession),
            wallet: store.getPlayerSnapshot(authSession.userId),
            admin: authSession.role === 'admin' ? store.getAdminDashboardSnapshot() : undefined,
          });
          return;
        }
        if (msg.type === 'admin:auth') {
          const authSession = store.getSession(msg.token);
          if (!authSession || authSession.role !== 'admin') {
            tracked.isAdmin = false;
            sendWs(ws, { type: 'error', message: 'ไม่มีสิทธิ์แอดมินหรือโทเค็นหมดอายุ' });
            return;
          }
          tracked.sessionToken = msg.token ?? null;
          tracked.playerId = authSession.userId;
          tracked.isAdmin = true;
          sendWs(ws, {
            type: 'admin:authed',
            username: authSession.username,
            admin: store.getAdminDashboardSnapshot(),
          });
          return;
        }
        if (msg.type === 'auth:logout' || msg.type === 'admin:logout') {
          tracked.sessionToken = null;
          tracked.playerId = null;
          tracked.isAdmin = false;
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      trackedSockets.delete(tracked);
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of trackedSockets) {
      if (!client.isAlive) {
        client.ws.terminate();
        trackedSockets.delete(client);
        continue;
      }
      client.isAlive = false;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.ping();
      }
    }
  }, 30000);
  heartbeat.unref?.();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/|\/ws\/).*/, (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[cash-server] Listening on http://0.0.0.0:${PORT} (mode: ${IS_PROD ? 'production' : 'development'})`);
  });
}

bootstrap().catch((err) => {
  console.error('[cash-server] Failed to start:', err);
  process.exit(1);
});
