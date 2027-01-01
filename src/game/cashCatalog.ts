import type { HeroId } from './types';

export type CashSkinRarity = 'standard' | 'rare' | 'epic' | 'legendary';

export type CashRequestStatus = 'pending' | 'approved' | 'rejected' | 'refunded';

export type SkinPurchaseStatus = 'completed' | 'refunded';

export interface CouponPack {
  id: string;
  labelTH: string;
  coupons: number;
  bonusCoupons: number;
  totalCoupons: number;
  priceTHB: number;
  badgeTH?: string;
}

export interface CashSkinCatalogItem {
  key: string;
  heroId: HeroId;
  heroTitleTH: string;
  skinId: string;
  nameTH: string;
  nameEN: string;
  rarity: CashSkinRarity;
  price: number;
  primary: string;
  secondary: string;
  accent: string;
}

export interface CashTopUpRequest {
  id: string;
  playerId: string;
  playerLabel: string;
  packId: string;
  packLabel: string;
  priceTHB: number;
  coupons: number;
  bonusCoupons: number;
  totalCoupons: number;
  paymentRef: string;
  status: CashRequestStatus;
  createdAt: string;
  updatedAt: string;
  decidedBy?: string;
  adminNote?: string;
  refundedCoupons?: number;
}

export interface SkinPurchaseRecord {
  id: string;
  playerId: string;
  playerLabel: string;
  heroId: HeroId;
  skinId: string;
  skinKey: string;
  skinNameTH: string;
  skinNameEN: string;
  price: number;
  status: SkinPurchaseStatus;
  createdAt: string;
  updatedAt: string;
  refundedBy?: string;
  adminNote?: string;
}

export interface PlayerWalletSnapshot {
  playerId: string;
  couponBalance: number;
  ownedSkins: string[];
  requests: CashTopUpRequest[];
  purchases: SkinPurchaseRecord[];
  updatedAt: string;
}

export type UserRole = 'player' | 'admin';

export interface AuthUser {
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthSessionResponse {
  user: AuthUser;
  token: string;
  expiresAt: number;
  wallet: PlayerWalletSnapshot;
}

export interface AuthMeResponse {
  authenticated: boolean;
  user: AuthUser | null;
  wallet?: PlayerWalletSnapshot;
  adminConfigured: boolean;
  adminEnvManaged: boolean;
  adminSetupEnabled?: boolean;
  adminHashInvalid?: boolean;
}

export interface PlayerMeResponse {
  username: string;
  role: UserRole;
  coupons: number;
  unlockedSkins: string[];
  recentPurchases: SkinPurchaseRecord[];
}

export interface AdminStatusResponse {
  configured: boolean;
  envManaged: boolean;
  envHashInvalid?: boolean;
  hashFormat?: 'scrypt' | 'bcrypt' | 'sha256' | null;
  authenticated: boolean;
  username: string | null;
  role?: UserRole | null;
  setupKeyEnabled?: boolean;
}

export interface AdminPlayerSummary {
  playerId: string;
  username?: string;
  displayName?: string;
  role?: UserRole;
  couponBalance: number;
  ownedSkinsCount: number;
  updatedAt: string;
}

export interface AdminDashboardSnapshot {
  requests: CashTopUpRequest[];
  purchases: SkinPurchaseRecord[];
  players: AdminPlayerSummary[];
  updatedAt: string;
}

export type CashWsEvent =
  | { type: 'connected'; role: 'guest' | 'player' | 'admin'; playerId: string | null; serverTime: string }
  | { type: 'init'; wallet?: PlayerWalletSnapshot; admin?: AdminDashboardSnapshot }
  | { type: 'auth:ok'; user: AuthUser; wallet: PlayerWalletSnapshot; admin?: AdminDashboardSnapshot }
  | { type: 'admin:authed'; username: string; admin: AdminDashboardSnapshot }
  | { type: 'request:created'; request: CashTopUpRequest }
  | { type: 'request:updated'; request: CashTopUpRequest }
  | { type: 'purchase:created'; purchase: SkinPurchaseRecord }
  | { type: 'purchase:updated'; purchase: SkinPurchaseRecord }
  | { type: 'player:updated'; wallet: PlayerWalletSnapshot; summary: AdminPlayerSummary }
  | { type: 'error'; message: string };

export const PLAYER_ID_STORAGE_KEY = 'moba_fps_player_id_v1';
export const AUTH_USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,32}$/;
export const AUTH_MIN_PASSWORD_LEN = 8;
export const AUTH_MAX_PASSWORD_LEN = 128;

export function validateAuthUsername(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const value = sanitizeShortText(raw, 32);
  if (!AUTH_USERNAME_REGEX.test(value)) {
    return {
      ok: false,
      error: 'ชื่อผู้ใช้ต้องเป็นตัวอักษรอังกฤษ ตัวเลข หรือ _ . - ความยาว 3–32 ตัวอักษร',
    };
  }
  return { ok: true, value };
}

export function validateAuthPassword(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string' || raw.length < AUTH_MIN_PASSWORD_LEN || raw.length > AUTH_MAX_PASSWORD_LEN) {
    return {
      ok: false,
      error: `รหัสผ่านต้องมีความยาว ${AUTH_MIN_PASSWORD_LEN}–${AUTH_MAX_PASSWORD_LEN} ตัวอักษร`,
    };
  }
  return { ok: true, value: raw };
}

export function sanitizeDisplayName(raw: unknown, fallback: string): string {
  const cleaned = sanitizeShortText(raw, 32);
  return cleaned.length > 0 ? cleaned : fallback;
}

export const COUPON_PACKS: CouponPack[] = [
  {
    id: 'pack_100',
    labelTH: 'แพ็กเริ่มต้น',
    coupons: 100,
    bonusCoupons: 0,
    totalCoupons: 100,
    priceTHB: 35,
  },
  {
    id: 'pack_300',
    labelTH: 'แพ็กยอดนิยม',
    coupons: 300,
    bonusCoupons: 40,
    totalCoupons: 340,
    priceTHB: 99,
    badgeTH: 'ยอดนิยม',
  },
  {
    id: 'pack_600',
    labelTH: 'แพ็กคุ้มค่า',
    coupons: 600,
    bonusCoupons: 120,
    totalCoupons: 720,
    priceTHB: 189,
    badgeTH: '+20% โบนัส',
  },
  {
    id: 'pack_1200',
    labelTH: 'แพ็กราชันย์',
    coupons: 1200,
    bonusCoupons: 300,
    totalCoupons: 1500,
    priceTHB: 349,
    badgeTH: 'คุ้มสุด',
  },
];

export const RARITY_PRICES: Record<CashSkinRarity, number> = {
  standard: 0,
  rare: 180,
  epic: 320,
  legendary: 490,
};

export const CASH_SKIN_CATALOG: CashSkinCatalogItem[] = [
  {
    key: 'gunner:cyber_marksman',
    heroId: 'gunner',
    heroTitleTH: 'นักแม่นปืน',
    skinId: 'cyber_marksman',
    nameTH: 'มือปืนไซเบอร์',
    nameEN: 'Cyber Marksman',
    rarity: 'rare',
    price: RARITY_PRICES.rare,
    primary: '#1e293b',
    secondary: '#0f172a',
    accent: '#22d3ee',
  },
  {
    key: 'gunner:arctic_ranger',
    heroId: 'gunner',
    heroTitleTH: 'นักแม่นปืน',
    skinId: 'arctic_ranger',
    nameTH: 'เรนเจอร์น้ำแข็ง',
    nameEN: 'Arctic Ranger',
    rarity: 'epic',
    price: RARITY_PRICES.epic,
    primary: '#e0f2fe',
    secondary: '#0284c7',
    accent: '#38bdf8',
  },
  {
    key: 'mage:solar_mage',
    heroId: 'mage',
    heroTitleTH: 'นักเวทย์',
    skinId: 'solar_mage',
    nameTH: 'จอมเวทย์สุริยัน',
    nameEN: 'Solar Mage',
    rarity: 'legendary',
    price: RARITY_PRICES.legendary,
    primary: '#d97706',
    secondary: '#7c2d12',
    accent: '#fbbf24',
  },
  {
    key: 'mage:astral_crystal',
    heroId: 'mage',
    heroTitleTH: 'นักเวทย์',
    skinId: 'astral_crystal',
    nameTH: 'ผลึกดารา',
    nameEN: 'Astral Crystal',
    rarity: 'epic',
    price: RARITY_PRICES.epic,
    primary: '#7c3aed',
    secondary: '#1e1b4b',
    accent: '#22d3ee',
  },
  {
    key: 'tank:crimson_bastion',
    heroId: 'tank',
    heroTitleTH: 'แทงค์',
    skinId: 'crimson_bastion',
    nameTH: 'ป้อมปราการโลหิต',
    nameEN: 'Crimson Bastion',
    rarity: 'legendary',
    price: RARITY_PRICES.legendary,
    primary: '#991b1b',
    secondary: '#0f172a',
    accent: '#ef4444',
  },
  {
    key: 'tank:ancient_obelisk',
    heroId: 'tank',
    heroTitleTH: 'แทงค์',
    skinId: 'ancient_obelisk',
    nameTH: 'เสาหินโบราณ',
    nameEN: 'Ancient Obelisk',
    rarity: 'epic',
    price: RARITY_PRICES.epic,
    primary: '#d6c29f',
    secondary: '#44403c',
    accent: '#10b981',
  },
  {
    key: 'wisp:soul_lantern',
    heroId: 'wisp',
    heroTitleTH: 'แพทย์เงา',
    skinId: 'soul_lantern',
    nameTH: 'โคมวิญญาณ',
    nameEN: 'Soul Lantern',
    rarity: 'epic',
    price: RARITY_PRICES.epic,
    primary: '#0f766e',
    secondary: '#134e4a',
    accent: '#f59e0b',
  },
  {
    key: 'wisp:lunar_medic',
    heroId: 'wisp',
    heroTitleTH: 'แพทย์เงา',
    skinId: 'lunar_medic',
    nameTH: 'แพทย์จันทรา',
    nameEN: 'Lunar Medic',
    rarity: 'rare',
    price: RARITY_PRICES.rare,
    primary: '#cbd5e1',
    secondary: '#312e81',
    accent: '#818cf8',
  },
  {
    key: 'blade:crimson_ronin',
    heroId: 'blade',
    heroTitleTH: 'นักดาบ',
    skinId: 'crimson_ronin',
    nameTH: 'โรนินชาด',
    nameEN: 'Crimson Ronin',
    rarity: 'legendary',
    price: RARITY_PRICES.legendary,
    primary: '#9f1239',
    secondary: '#09090b',
    accent: '#ef4444',
  },
  {
    key: 'blade:mecha_blade',
    heroId: 'blade',
    heroTitleTH: 'นักดาบ',
    skinId: 'mecha_blade',
    nameTH: 'ดาบจักรกล',
    nameEN: 'Mecha Blade',
    rarity: 'epic',
    price: RARITY_PRICES.epic,
    primary: '#94a3b8',
    secondary: '#1f2937',
    accent: '#f97316',
  },
];

export function makeSkinKey(heroId: HeroId, skinId: string): string {
  return `${heroId}:${skinId}`;
}

export function getCouponPackById(packId: string): CouponPack | undefined {
  return COUPON_PACKS.find((p) => p.id === packId);
}

export function getCashSkinItem(heroId: HeroId, skinId: string): CashSkinCatalogItem | undefined {
  const key = makeSkinKey(heroId, skinId);
  return CASH_SKIN_CATALOG.find((s) => s.key === key);
}

export function getSkinPrice(heroId: HeroId, skinId: string): number {
  if (skinId === 'default') return 0;
  return getCashSkinItem(heroId, skinId)?.price ?? 0;
}

export function isSkinOwned(heroId: HeroId, skinId: string, ownedSkins: readonly string[]): boolean {
  if (skinId === 'default') return true;
  return ownedSkins.includes(makeSkinKey(heroId, skinId));
}

export function isValidPlayerId(playerId: unknown): playerId is string {
  return typeof playerId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(playerId);
}

export function sanitizeShortText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

/**
 * Idempotent upsert for request arrays (newest first).
 */
export function upsertRequest(
  list: readonly CashTopUpRequest[],
  item: CashTopUpRequest
): CashTopUpRequest[] {
  const idx = list.findIndex((r) => r.id === item.id);
  if (idx === -1) {
    return [item, ...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const existing = list[idx];
  if (
    existing.updatedAt === item.updatedAt &&
    existing.status === item.status &&
    existing.adminNote === item.adminNote
  ) {
    return [...list];
  }
  const next = [...list];
  next[idx] = item;
  return next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Idempotent upsert for skin purchase arrays (newest first).
 */
export function upsertPurchase(
  list: readonly SkinPurchaseRecord[],
  item: SkinPurchaseRecord
): SkinPurchaseRecord[] {
  const idx = list.findIndex((p) => p.id === item.id);
  if (idx === -1) {
    return [item, ...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const existing = list[idx];
  if (
    existing.updatedAt === item.updatedAt &&
    existing.status === item.status &&
    existing.adminNote === item.adminNote
  ) {
    return [...list];
  }
  const next = [...list];
  next[idx] = item;
  return next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const REQUEST_STATUS_META: Record<
  CashRequestStatus,
  { labelTH: string; color: string; bg: string }
> = {
  pending: { labelTH: 'รออนุมัติ', color: '#fbbf24', bg: 'rgba(251,191,36,0.16)' },
  approved: { labelTH: 'อนุมัติแล้ว', color: '#34d399', bg: 'rgba(52,211,153,0.16)' },
  rejected: { labelTH: 'ปฏิเสธ', color: '#f87171', bg: 'rgba(248,113,113,0.16)' },
  refunded: { labelTH: 'คืนเงินแล้ว', color: '#c084fc', bg: 'rgba(192,132,252,0.16)' },
};

export const PURCHASE_STATUS_META: Record<
  SkinPurchaseStatus,
  { labelTH: string; color: string; bg: string }
> = {
  completed: { labelTH: 'สำเร็จ', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)' },
  refunded: { labelTH: 'คืนเงินแล้ว', color: '#c084fc', bg: 'rgba(192,132,252,0.16)' },
};
