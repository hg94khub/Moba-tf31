import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import {
  type AdminDashboardSnapshot,
  type AdminPlayerSummary,
  type AuthUser,
  type CashTopUpRequest,
  type PlayerWalletSnapshot,
  type SkinPurchaseRecord,
  type UserRole,
  getCashSkinItem,
  getCouponPackById,
  isValidPlayerId,
  makeSkinKey,
  sanitizeDisplayName,
  sanitizeShortText,
  validateAuthPassword,
  validateAuthUsername,
} from '../src/game/cashCatalog.ts';
import type { HeroId } from '../src/game/types.ts';
import { type HudLayoutState, sanitizeHudLayout } from '../src/game/hudLayout.ts';

export class CashStoreError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface StoredPlayerRecord {
  playerId: string;
  couponBalance: number;
  ownedSkins: string[];
  hudLayout?: HudLayoutState;
  updatedAt: string;
}

interface StoredUserRecord {
  userId: string;
  username: string;
  usernameLower: string;
  displayName: string;
  passwordHash: string;
  role: 'player';
  createdAt: string;
  updatedAt: string;
}

interface StoredClaimedAdmin {
  username: string;
  passwordHash: string;
  claimedAt: string;
}

interface PersistedState {
  version: 2;
  claimedAdmin: StoredClaimedAdmin | null;
  users: Record<string, StoredUserRecord>;
  players: Record<string, StoredPlayerRecord>;
  requests: CashTopUpRequest[];
  purchases: SkinPurchaseRecord[];
}

export interface AuthSession {
  token: string;
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
  createdAt: number;
  expiresAt: number;
  userCreatedAt: string;
}

/** @deprecated Use AuthSession */
export type AdminSession = AuthSession;

export interface AdminEnvConfig {
  ADMIN_USER?: string;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_SETUP_KEY?: string;
}

export const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const SCRYPT_KEY_LEN = 64;
const SCRYPT_COST = 16384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLEL = 1;

function nowIso(): string {
  return new Date().toISOString();
}

function emptyState(): PersistedState {
  return {
    version: 2,
    claimedAdmin: null,
    users: {},
    players: {},
    requests: [],
    purchases: [],
  };
}

function makeAdminUserId(username: string): string {
  const safe = username.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 48) || 'root';
  return `admin_${safe}`;
}

export type SupportedHashFormat = 'scrypt' | 'bcrypt' | 'sha256';

const RESERVED_ADMIN_USERNAMES = new Set(['admin', 'administrator', 'superadmin', 'root']);
const SCRYPT_HASH_REGEX = /^scrypt\$([A-Za-z0-9_-]{8,128})\$([0-9a-fA-F]{64,128})$/;
const BCRYPT_HASH_REGEX = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
const SHA256_SALTED_REGEX = /^sha256\$([A-Za-z0-9_-]{4,128})\$([0-9a-fA-F]{64})$/;
const SHA256_BARE_REGEX = /^(?:sha256\$)?([0-9a-fA-F]{64})$/;

export function detectPasswordHashFormat(storedHash: string): SupportedHashFormat | null {
  if (typeof storedHash !== 'string') return null;
  const trimmed = storedHash.trim();
  if (!trimmed) return null;
  if (SCRYPT_HASH_REGEX.test(trimmed)) return 'scrypt';
  if (BCRYPT_HASH_REGEX.test(trimmed)) return 'bcrypt';
  if (SHA256_SALTED_REGEX.test(trimmed) || SHA256_BARE_REGEX.test(trimmed)) return 'sha256';
  return null;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto
    .scryptSync(password, salt, SCRYPT_KEY_LEN, {
      N: SCRYPT_COST,
      r: SCRYPT_BLOCK_SIZE,
      p: SCRYPT_PARALLEL,
    })
    .toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const match = SCRYPT_HASH_REGEX.exec(storedHash.trim());
  if (!match) return false;
  const [, salt, expectedHex] = match;
  if (expectedHex.length % 2 !== 0) return false;
  try {
    const derived = crypto.scryptSync(password, salt, expectedHex.length / 2, {
      N: SCRYPT_COST,
      r: SCRYPT_BLOCK_SIZE,
      p: SCRYPT_PARALLEL,
    });
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const trimmed = storedHash.trim();
  const format = detectPasswordHashFormat(trimmed);
  if (!format) return false;

  if (format === 'scrypt') {
    return verifyPasswordScrypt(password, trimmed);
  }

  if (format === 'bcrypt') {
    try {
      const normalized = trimmed.startsWith('$2y$') ? `$2b$${trimmed.slice(4)}` : trimmed;
      return bcrypt.compareSync(password, normalized);
    } catch {
      return false;
    }
  }

  const saltedMatch = SHA256_SALTED_REGEX.exec(trimmed);
  if (saltedMatch) {
    const [, salt, expectedHex] = saltedMatch;
    const derived = crypto.createHash('sha256').update(`${salt}${password}`, 'utf8').digest();
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }

  const bareMatch = SHA256_BARE_REGEX.exec(trimmed);
  if (bareMatch) {
    const [, expectedHex] = bareMatch;
    const derived = crypto.createHash('sha256').update(password, 'utf8').digest();
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }

  return false;
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Still perform constant-time compare against dummy buffer to reduce timing variance
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function resolveConfinedStorePath(baseDir: string, fileName: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid store file path');
  }
  return resolvedTarget;
}

export class CashStore {
  private state: PersistedState;
  private readonly filePath: string | null;
  private readonly sessions = new Map<string, AuthSession>();

  constructor(options?: { dataDir?: string; fileName?: string; disableDisk?: boolean }) {
    if (options?.disableDisk) {
      this.filePath = null;
      this.state = emptyState();
      return;
    }
    const baseDir = options?.dataDir ?? path.resolve(process.cwd(), '.data');
    const fileName = options?.fileName ?? 'cash-shop-state.json';
    this.filePath = resolveConfinedStorePath(baseDir, fileName);
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): PersistedState {
    if (!this.filePath || !fs.existsSync(this.filePath)) {
      return emptyState();
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        version: 2,
        claimedAdmin:
          parsed.claimedAdmin &&
          typeof parsed.claimedAdmin.username === 'string' &&
          typeof parsed.claimedAdmin.passwordHash === 'string'
            ? parsed.claimedAdmin
            : null,
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        players: parsed.players && typeof parsed.players === 'object' ? parsed.players : {},
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
        purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
      };
    } catch {
      return emptyState();
    }
  }

  private persist(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  private ensurePlayer(playerId: string): StoredPlayerRecord {
    const existing = this.state.players[playerId];
    if (existing) return existing;
    const created: StoredPlayerRecord = {
      playerId,
      couponBalance: 0,
      ownedSkins: [],
      updatedAt: nowIso(),
    };
    this.state.players[playerId] = created;
    return created;
  }

  private findUserByPlayerId(playerId: string): StoredUserRecord | undefined {
    return Object.values(this.state.users).find((u) => u.userId === playerId);
  }

  private getConfiguredAdminUsername(env: AdminEnvConfig): string | null {
    const envUser = (env.ADMIN_USER ?? '').trim();
    if (envUser.length > 0) return envUser;
    if (this.state.claimedAdmin) return this.state.claimedAdmin.username;
    return null;
  }

  public isReservedAdminUsername(username: string, env: AdminEnvConfig): boolean {
    const lower = username.trim().toLowerCase();
    if (!lower) return false;
    if (RESERVED_ADMIN_USERNAMES.has(lower)) return true;
    const configured = this.getConfiguredAdminUsername(env);
    return Boolean(configured && lower === configured.toLowerCase());
  }

  public getAdminAuthStatus(env: AdminEnvConfig): {
    configured: boolean;
    envManaged: boolean;
    envUsername: string | null;
    setupKeyRequired: boolean;
    envHashInvalid: boolean;
    hashFormat: SupportedHashFormat | null;
    errorMessage: string | null;
  } {
    const envHash = (env.ADMIN_PASSWORD_HASH ?? '').trim();
    const envUser = (env.ADMIN_USER ?? '').trim();
    const setupKeyRequired = (env.ADMIN_SETUP_KEY ?? '').trim().length > 0;

    if (envHash.length > 0) {
      const hashFormat = detectPasswordHashFormat(envHash);
      if (!hashFormat) {
        return {
          configured: false,
          envManaged: false,
          envUsername: null,
          setupKeyRequired: false,
          envHashInvalid: true,
          hashFormat: null,
          errorMessage:
            'Admin secrets invalid: ADMIN_PASSWORD_HASH ยังไม่ใช่รูปแบบแฮชที่รองรับ (ต้องเป็น scrypt$..., bcrypt $2b$..., หรือ SHA-256 64 หลัก)',
        };
      }
      if (!envUser) {
        return {
          configured: false,
          envManaged: false,
          envUsername: null,
          setupKeyRequired: false,
          envHashInvalid: false,
          hashFormat,
          errorMessage:
            'Admin secrets not configured: พบ ADMIN_PASSWORD_HASH แล้ว แต่ยังไม่ได้ตั้งค่า ADMIN_USER ใน Secrets',
        };
      }
      return {
        configured: true,
        envManaged: true,
        envUsername: envUser,
        setupKeyRequired: false,
        envHashInvalid: false,
        hashFormat,
        errorMessage: null,
      };
    }

    if (envUser.length > 0) {
      return {
        configured: false,
        envManaged: false,
        envUsername: null,
        setupKeyRequired: false,
        envHashInvalid: false,
        hashFormat: null,
        errorMessage:
          'Admin secrets not configured: พบ ADMIN_USER แล้ว แต่ยังไม่ได้ตั้งค่า ADMIN_PASSWORD_HASH ใน Secrets',
      };
    }

    if (this.state.claimedAdmin) {
      return {
        configured: true,
        envManaged: false,
        envUsername: null,
        setupKeyRequired: false,
        envHashInvalid: false,
        hashFormat: detectPasswordHashFormat(this.state.claimedAdmin.passwordHash),
        errorMessage: null,
      };
    }

    return {
      configured: false,
      envManaged: false,
      envUsername: null,
      setupKeyRequired,
      envHashInvalid: false,
      hashFormat: null,
      errorMessage:
        'Admin secrets not configured: ยังไม่ได้ตั้งค่า ADMIN_USER และ ADMIN_PASSWORD_HASH ใน Server Secrets',
    };
  }

  public claimInitialAdmin(
    rawUsername: unknown,
    rawPassword: unknown,
    env: AdminEnvConfig,
    rawSetupKey?: unknown
  ): AuthUser {
    const envHash = (env.ADMIN_PASSWORD_HASH ?? '').trim();
    const envUser = (env.ADMIN_USER ?? '').trim();
    if (envHash.length > 0 || envUser.length > 0) {
      throw new CashStoreError('บัญชีแอดมินถูกกำหนดผ่าน Secrets แล้ว', 403);
    }
    if (this.state.claimedAdmin) {
      throw new CashStoreError('บัญชีแอดมินถูกตั้งค่าแล้ว ไม่สามารถตั้งซ้ำได้', 409);
    }
    const expectedSetupKey = (env.ADMIN_SETUP_KEY ?? '').trim();
    if (!expectedSetupKey) {
      throw new CashStoreError(
        'ไม่อนุญาตให้ตั้งค่าบัญชีแอดมินผ่านหน้าเว็บ กรุณากำหนด ADMIN_USER และ ADMIN_PASSWORD_HASH หรือ ADMIN_SETUP_KEY ใน Secrets ของเซิร์ฟเวอร์',
        403
      );
    }
    if (typeof rawSetupKey !== 'string' || !safeEqualStrings(rawSetupKey.trim(), expectedSetupKey)) {
      throw new CashStoreError('รหัสยืนยันตั้งค่าแอดมิน (Setup Key) ไม่ถูกต้อง', 403);
    }
    const validUser = validateAuthUsername(rawUsername);
    if (!validUser.ok) throw new CashStoreError(validUser.error, 400);
    const validPass = validateAuthPassword(rawPassword);
    if (!validPass.ok) throw new CashStoreError(validPass.error, 400);

    const usernameLower = validUser.value.toLowerCase();
    if (this.state.users[usernameLower]) {
      throw new CashStoreError('ชื่อผู้ใช้นี้ถูกใช้โดยบัญชีผู้เล่นแล้ว กรุณาเลือกชื่ออื่น', 409);
    }

    const claimedAt = nowIso();
    this.state.claimedAdmin = {
      username: validUser.value,
      passwordHash: hashPasswordScrypt(validPass.value),
      claimedAt,
    };
    const userId = makeAdminUserId(validUser.value);
    this.ensurePlayer(userId);
    this.persist();
    return {
      userId,
      username: validUser.value,
      displayName: `${validUser.value} (แอดมิน)`,
      role: 'admin',
      createdAt: claimedAt,
    };
  }

  /**
   * Registers a new player account. Always enforces role === 'player'.
   */
  public registerPlayer(
    input: {
      username: unknown;
      password: unknown;
      displayName?: unknown;
    },
    env: AdminEnvConfig
  ): { user: AuthUser; wallet: PlayerWalletSnapshot } {
    const validUser = validateAuthUsername(input.username);
    if (!validUser.ok) throw new CashStoreError(validUser.error, 400);
    const validPass = validateAuthPassword(input.password);
    if (!validPass.ok) throw new CashStoreError(validPass.error, 400);

    const username = validUser.value;
    const usernameLower = username.toLowerCase();

    if (this.isReservedAdminUsername(username, env)) {
      throw new CashStoreError('ชื่อผู้ใช้นี้สงวนไว้สำหรับผู้ดูแลระบบ', 409);
    }
    if (this.state.users[usernameLower]) {
      throw new CashStoreError('ชื่อผู้ใช้นี้มีผู้ใช้งานแล้ว กรุณาใช้ชื่ออื่น', 409);
    }

    const displayName = sanitizeDisplayName(input.displayName, username);
    const ts = nowIso();
    const userId = `u_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const record: StoredUserRecord = {
      userId,
      username,
      usernameLower,
      displayName,
      passwordHash: hashPasswordScrypt(validPass.value),
      role: 'player',
      createdAt: ts,
      updatedAt: ts,
    };

    this.state.users[usernameLower] = record;
    this.ensurePlayer(userId);
    this.persist();

    const user: AuthUser = {
      userId: record.userId,
      username: record.username,
      displayName: record.displayName,
      role: 'player',
      createdAt: record.createdAt,
    };
    return { user, wallet: this.getPlayerSnapshot(userId) };
  }

  public verifyAdminCredentials(
    rawUsername: unknown,
    rawPassword: unknown,
    env: AdminEnvConfig
  ):
    | { ok: true; username: string; user: AuthUser }
    | { ok: false; reason: 'not_configured' | 'invalid_hash_format' | 'invalid_credentials'; error: string } {
    if (typeof rawUsername !== 'string' || typeof rawPassword !== 'string') {
      return { ok: false, reason: 'invalid_credentials', error: 'ชื่อผู้ใช้หรือรหัสผ่านแอดมินไม่ถูกต้อง' };
    }
    const status = this.getAdminAuthStatus(env);
    if (status.envHashInvalid) {
      return {
        ok: false,
        reason: 'invalid_hash_format',
        error: status.errorMessage ?? 'Admin secrets invalid: ADMIN_PASSWORD_HASH ไม่ใช่รูปแบบแฮช',
      };
    }
    if (!status.configured) {
      return {
        ok: false,
        reason: 'not_configured',
        error: status.errorMessage ?? 'Admin secrets not configured',
      };
    }

    const username = rawUsername.trim();
    const envUser = (env.ADMIN_USER ?? '').trim();
    const envHash = (env.ADMIN_PASSWORD_HASH ?? '').trim();

    if (status.envManaged && envUser.length > 0 && envHash.length > 0) {
      const userMatch = safeEqualStrings(username, envUser);
      const passMatch = verifyPasswordHash(rawPassword, envHash);
      if (userMatch && passMatch) {
        const userId = makeAdminUserId(envUser);
        this.ensurePlayer(userId);
        return {
          ok: true,
          username: envUser,
          user: {
            userId,
            username: envUser,
            displayName: `${envUser} (แอดมิน)`,
            role: 'admin',
            createdAt: nowIso(),
          },
        };
      }
      return { ok: false, reason: 'invalid_credentials', error: 'ชื่อผู้ใช้หรือรหัสผ่านแอดมินไม่ถูกต้อง' };
    }

    if (this.state.claimedAdmin) {
      const userMatch = safeEqualStrings(username, this.state.claimedAdmin.username);
      const passMatch = verifyPasswordHash(rawPassword, this.state.claimedAdmin.passwordHash);
      if (userMatch && passMatch) {
        const adminName = this.state.claimedAdmin.username;
        const userId = makeAdminUserId(adminName);
        this.ensurePlayer(userId);
        return {
          ok: true,
          username: adminName,
          user: {
            userId,
            username: adminName,
            displayName: `${adminName} (แอดมิน)`,
            role: 'admin',
            createdAt: this.state.claimedAdmin.claimedAt,
          },
        };
      }
    }

    return { ok: false, reason: 'invalid_credentials', error: 'ชื่อผู้ใช้หรือรหัสผ่านแอดมินไม่ถูกต้อง' };
  }

  /**
   * Unified server-side authentication for both admin and player accounts.
   * Role is strictly determined by server credential store.
   */
  public verifyUserCredentials(
    rawUsername: unknown,
    rawPassword: unknown,
    env: AdminEnvConfig
  ):
    | { ok: true; user: AuthUser }
    | { ok: false; reason: 'invalid_credentials' | 'admin_not_configured' | 'admin_hash_invalid'; statusCode: number; error: string } {
    if (typeof rawUsername !== 'string' || typeof rawPassword !== 'string') {
      return {
        ok: false,
        reason: 'invalid_credentials',
        statusCode: 401,
        error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
      };
    }
    const trimmedUser = rawUsername.trim();
    const adminStatus = this.getAdminAuthStatus(env);

    if (adminStatus.configured) {
      const adminResult = this.verifyAdminCredentials(trimmedUser, rawPassword, env);
      if (adminResult.ok) {
        return { ok: true, user: adminResult.user };
      }
    }

    const usernameLower = trimmedUser.toLowerCase();
    const record = this.state.users[usernameLower];
    if (record) {
      if (!verifyPasswordHash(rawPassword, record.passwordHash)) {
        return {
          ok: false,
          reason: 'invalid_credentials',
          statusCode: 401,
          error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
        };
      }
      this.ensurePlayer(record.userId);
      return {
        ok: true,
        user: {
          userId: record.userId,
          username: record.username,
          displayName: record.displayName,
          role: 'player',
          createdAt: record.createdAt,
        },
      };
    }

    // If caller attempted an admin username (configured ADMIN_USER or reserved admin name) while admin secrets are unconfigured/invalid,
    // surface a clear diagnostic error instead of a vague invalid-credentials response.
    if (!adminStatus.configured && this.isReservedAdminUsername(trimmedUser, env)) {
      return {
        ok: false,
        reason: adminStatus.envHashInvalid ? 'admin_hash_invalid' : 'admin_not_configured',
        statusCode: adminStatus.envHashInvalid ? 500 : 503,
        error: adminStatus.errorMessage ?? 'Admin secrets not configured',
      };
    }

    return {
      ok: false,
      reason: 'invalid_credentials',
      statusCode: 401,
      error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
    };
  }

  public createAuthSession(user: AuthUser): AuthSession {
    this.pruneExpiredSessions();
    const now = Date.now();
    const session: AuthSession = {
      token: crypto.randomBytes(32).toString('base64url'),
      userId: user.userId,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
      userCreatedAt: user.createdAt,
    };
    this.sessions.set(session.token, session);
    return session;
  }

  public createSession(username: string): AuthSession {
    return this.createAuthSession({
      userId: makeAdminUserId(username),
      username,
      displayName: `${username} (แอดมิน)`,
      role: 'admin',
      createdAt: nowIso(),
    });
  }

  public getSessionUser(session: AuthSession): AuthUser {
    return {
      userId: session.userId,
      username: session.username,
      displayName: session.displayName,
      role: session.role,
      createdAt: session.userCreatedAt,
    };
  }

  public getSession(token: string | null | undefined): AuthSession | null {
    if (!token || typeof token !== 'string') return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  public revokeSession(token: string | null | undefined): void {
    if (!token) return;
    this.sessions.delete(token);
  }

  private pruneExpiredSessions(): void {
    const now = Date.now();
    for (const [token, session] of this.sessions.entries()) {
      if (now > session.expiresAt) {
        this.sessions.delete(token);
      }
    }
  }

  public getPlayerSnapshot(playerId: string): PlayerWalletSnapshot {
    if (!isValidPlayerId(playerId)) {
      throw new CashStoreError('รหัสผู้เล่นไม่ถูกต้อง', 400);
    }
    const p = this.state.players[playerId];
    return {
      playerId,
      couponBalance: p?.couponBalance ?? 0,
      ownedSkins: p ? [...p.ownedSkins] : [],
      requests: this.state.requests
        .filter((r) => r.playerId === playerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      purchases: this.state.purchases
        .filter((pur) => pur.playerId === playerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      updatedAt: p?.updatedAt ?? nowIso(),
    };
  }

  public getPlayerHudLayout(playerId: string): HudLayoutState | null {
    if (!isValidPlayerId(playerId)) {
      throw new CashStoreError('รหัสผู้เล่นไม่ถูกต้อง', 400);
    }
    const p = this.state.players[playerId];
    return p?.hudLayout ? sanitizeHudLayout(p.hudLayout) : null;
  }

  public savePlayerHudLayout(playerId: string, rawLayout: unknown): HudLayoutState {
    if (!isValidPlayerId(playerId)) {
      throw new CashStoreError('รหัสผู้เล่นไม่ถูกต้อง', 400);
    }
    const clean = sanitizeHudLayout(rawLayout);
    const player = this.ensurePlayer(playerId);
    player.hudLayout = clean;
    player.updatedAt = nowIso();
    this.persist();
    return clean;
  }

  public getPlayerSummary(playerId: string): AdminPlayerSummary {
    const p = this.state.players[playerId];
    const u = this.findUserByPlayerId(playerId);
    const isAdminId = playerId.startsWith('admin_');
    return {
      playerId,
      username: u?.username,
      displayName: u?.displayName ?? (isAdminId ? 'แอดมิน' : undefined),
      role: isAdminId ? 'admin' : 'player',
      couponBalance: p?.couponBalance ?? 0,
      ownedSkinsCount: p?.ownedSkins.length ?? 0,
      updatedAt: p?.updatedAt ?? nowIso(),
    };
  }

  public getAdminDashboardSnapshot(): AdminDashboardSnapshot {
    const players: AdminPlayerSummary[] = Object.values(this.state.players)
      .map((p) => this.getPlayerSummary(p.playerId))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return {
      requests: [...this.state.requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      purchases: [...this.state.purchases].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      players,
      updatedAt: nowIso(),
    };
  }

  public createTopUpRequest(input: {
    playerId: unknown;
    playerLabel?: unknown;
    packId: unknown;
    paymentRef?: unknown;
  }): { request: CashTopUpRequest; wallet: PlayerWalletSnapshot } {
    if (!isValidPlayerId(input.playerId)) {
      throw new CashStoreError('รหัสผู้เล่นไม่ถูกต้อง', 400);
    }
    if (typeof input.packId !== 'string') {
      throw new CashStoreError('กรุณาเลือกแพ็กคูปอง', 400);
    }
    const pack = getCouponPackById(input.packId);
    if (!pack) {
      throw new CashStoreError('ไม่พบแพ็กคูปองที่เลือก', 400);
    }

    const playerLabel = sanitizeShortText(input.playerLabel, 40) || 'ผู้เล่น';
    const paymentRef = sanitizeShortText(input.paymentRef, 64) || 'รอตรวจสอบสลิป';
    const ts = nowIso();
    const request: CashTopUpRequest = {
      id: `req_${crypto.randomUUID().slice(0, 12)}`,
      playerId: input.playerId,
      playerLabel,
      packId: pack.id,
      packLabel: pack.labelTH,
      priceTHB: pack.priceTHB,
      coupons: pack.coupons,
      bonusCoupons: pack.bonusCoupons,
      totalCoupons: pack.totalCoupons,
      paymentRef,
      status: 'pending',
      createdAt: ts,
      updatedAt: ts,
    };

    const player = this.ensurePlayer(input.playerId);
    player.updatedAt = ts;
    this.state.requests.unshift(request);
    this.persist();

    return {
      request,
      wallet: this.getPlayerSnapshot(input.playerId),
    };
  }

  public decideRequest(input: {
    requestId: string;
    decision: unknown;
    adminUser: string;
    note?: unknown;
  }): { request: CashTopUpRequest; wallet: PlayerWalletSnapshot; summary: AdminPlayerSummary } {
    const req = this.state.requests.find((r) => r.id === input.requestId);
    if (!req) {
      throw new CashStoreError('ไม่พบคำขอเติมคูปองนี้', 404);
    }
    if (req.status !== 'pending') {
      throw new CashStoreError('คำขอนี้ถูกดำเนินการไปแล้ว', 409);
    }
    if (input.decision !== 'approve' && input.decision !== 'reject') {
      throw new CashStoreError('คำสั่งอนุมัติไม่ถูกต้อง (ต้องเป็น approve หรือ reject)', 400);
    }

    const ts = nowIso();
    const note = sanitizeShortText(input.note, 200);
    req.status = input.decision === 'approve' ? 'approved' : 'rejected';
    req.decidedBy = input.adminUser;
    req.updatedAt = ts;
    if (note) req.adminNote = note;

    const player = this.ensurePlayer(req.playerId);
    if (input.decision === 'approve') {
      player.couponBalance += req.totalCoupons;
    }
    player.updatedAt = ts;
    this.persist();

    return {
      request: { ...req },
      wallet: this.getPlayerSnapshot(req.playerId),
      summary: this.getPlayerSummary(req.playerId),
    };
  }

  public purchaseSkin(input: {
    playerId: unknown;
    playerLabel?: unknown;
    heroId: unknown;
    skinId: unknown;
  }): {
    purchase: SkinPurchaseRecord;
    wallet: PlayerWalletSnapshot;
    summary: AdminPlayerSummary;
  } {
    if (!isValidPlayerId(input.playerId)) {
      throw new CashStoreError('รหัสผู้เล่นไม่ถูกต้อง', 400);
    }
    if (typeof input.heroId !== 'string' || typeof input.skinId !== 'string') {
      throw new CashStoreError('ข้อมูลสกินไม่ถูกต้อง', 400);
    }
    const item = getCashSkinItem(input.heroId as HeroId, input.skinId);
    if (!item) {
      throw new CashStoreError('ไม่พบสกินที่ต้องการซื้อในร้านค้า', 404);
    }

    const player = this.ensurePlayer(input.playerId);
    const skinKey = makeSkinKey(item.heroId, item.skinId);
    if (player.ownedSkins.includes(skinKey)) {
      throw new CashStoreError('คุณเป็นเจ้าของสกินนี้อยู่แล้ว', 409);
    }
    if (player.couponBalance < item.price) {
      throw new CashStoreError(`คูปองไม่เพียงพอ (ต้องการ ${item.price} คูปอง)`, 400);
    }

    const ts = nowIso();
    player.couponBalance -= item.price;
    player.ownedSkins.push(skinKey);
    player.updatedAt = ts;

    const purchase: SkinPurchaseRecord = {
      id: `pur_${crypto.randomUUID().slice(0, 12)}`,
      playerId: input.playerId,
      playerLabel: sanitizeShortText(input.playerLabel, 40) || 'ผู้เล่น',
      heroId: item.heroId,
      skinId: item.skinId,
      skinKey,
      skinNameTH: item.nameTH,
      skinNameEN: item.nameEN,
      price: item.price,
      status: 'completed',
      createdAt: ts,
      updatedAt: ts,
    };

    this.state.purchases.unshift(purchase);
    this.persist();

    return {
      purchase,
      wallet: this.getPlayerSnapshot(input.playerId),
      summary: this.getPlayerSummary(input.playerId),
    };
  }

  public refund(input: {
    requestId?: unknown;
    purchaseId?: unknown;
    adminUser: string;
    note?: unknown;
  }): {
    kind: 'request' | 'purchase';
    request?: CashTopUpRequest;
    purchase?: SkinPurchaseRecord;
    wallet: PlayerWalletSnapshot;
    summary: AdminPlayerSummary;
  } {
    const note = sanitizeShortText(input.note, 200);
    const ts = nowIso();

    if (typeof input.requestId === 'string' && input.requestId.trim()) {
      const req = this.state.requests.find((r) => r.id === input.requestId);
      if (!req) throw new CashStoreError('ไม่พบคำขอที่ต้องการคืนเงิน', 404);
      if (req.status !== 'approved') {
        throw new CashStoreError('สามารถคืนเงินได้เฉพาะคำขอที่อนุมัติแล้วเท่านั้น', 409);
      }

      const player = this.ensurePlayer(req.playerId);
      const deductible = Math.min(player.couponBalance, req.totalCoupons);
      player.couponBalance -= deductible;
      player.updatedAt = ts;

      req.status = 'refunded';
      req.refundedCoupons = deductible;
      req.decidedBy = input.adminUser;
      req.updatedAt = ts;
      if (note) req.adminNote = note;
      this.persist();

      return {
        kind: 'request',
        request: { ...req },
        wallet: this.getPlayerSnapshot(req.playerId),
        summary: this.getPlayerSummary(req.playerId),
      };
    }

    if (typeof input.purchaseId === 'string' && input.purchaseId.trim()) {
      const pur = this.state.purchases.find((p) => p.id === input.purchaseId);
      if (!pur) throw new CashStoreError('ไม่พบรายการซื้อสกินที่ต้องการคืนเงิน', 404);
      if (pur.status !== 'completed') {
        throw new CashStoreError('รายการซื้อนี้ถูกคืนเงินไปแล้ว', 409);
      }

      const player = this.ensurePlayer(pur.playerId);
      player.ownedSkins = player.ownedSkins.filter((k) => k !== pur.skinKey);
      player.couponBalance += pur.price;
      player.updatedAt = ts;

      pur.status = 'refunded';
      pur.refundedBy = input.adminUser;
      pur.updatedAt = ts;
      if (note) pur.adminNote = note;
      this.persist();

      return {
        kind: 'purchase',
        purchase: { ...pur },
        wallet: this.getPlayerSnapshot(pur.playerId),
        summary: this.getPlayerSummary(pur.playerId),
      };
    }

    throw new CashStoreError('กรุณาระบุ requestId หรือ purchaseId ที่ต้องการคืนเงิน', 400);
  }
}
