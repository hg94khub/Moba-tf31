import type { BuildPresetId, LobbyLaneId } from './heroSelect';
import type { Difficulty, HeroId } from './types';

export const PLAYER_PREFS_STORAGE_KEY = 'moba_tf31_player_prefs_v1';

export type KeybindsMap = Record<string, string>;

/**
 * Strictly non-sensitive UI preferences persisted in localStorage.
 * Auth secrets (password, passwordHash, session token, role, isAdmin) are NEVER stored here.
 */
export interface PlayerPrefs {
  lastUsername?: string;
  guestId?: string;
  heroId?: HeroId;
  skinId?: string;
  lane?: LobbyLaneId;
  buildPreset?: BuildPresetId;
  botDifficulty?: Difficulty;
  touchEnabled?: boolean;
  soundEnabled?: boolean;
  keybinds?: KeybindsMap;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const VALID_HERO_IDS = new Set<HeroId>(['gunner', 'mage', 'tank', 'wisp', 'blade']);
const VALID_LANES = new Set<LobbyLaneId>(['top', 'mid', 'bot']);
const VALID_PRESETS = new Set<BuildPresetId>(['balanced', 'offense', 'sustain']);
const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'medium', 'hard']);
const SAFE_USERNAME_REGEX = /^[a-zA-Z0-9_.-]{1,32}$/;
const SAFE_GUEST_ID_REGEX = /^guest_[a-zA-Z0-9_-]{6,48}$/;
const SAFE_SKIN_ID_REGEX = /^[a-zA-Z0-9_-]{1,48}$/;
const SAFE_KEYBIND_ENTRY_REGEX = /^[a-zA-Z0-9_.-]{1,24}$/;
const SAFE_KEYBIND_CODE_REGEX = /^[a-zA-Z0-9_+-]{1,24}$/;
const MAX_KEYBIND_ENTRIES = 24;

function sanitizeUsername(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !SAFE_USERNAME_REGEX.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeGuestId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!SAFE_GUEST_ID_REGEX.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeKeybinds(raw: unknown): KeybindsMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: KeybindsMap = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_KEYBIND_ENTRIES) break;
    if (typeof v !== 'string') continue;
    const key = k.trim();
    const val = v.trim();
    if (!SAFE_KEYBIND_ENTRY_REGEX.test(key) || !SAFE_KEYBIND_CODE_REGEX.test(val)) continue;
    out[key] = val;
    count += 1;
  }
  return count > 0 ? out : undefined;
}

/**
 * Explicitly allowlists only non-sensitive UI preference fields.
 * Any unexpected properties (such as password, hash, role, isAdmin, token) are stripped.
 */
export function sanitizePlayerPrefs(raw: unknown): PlayerPrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: PlayerPrefs = {};

  const lastUsername = sanitizeUsername(src.lastUsername);
  if (lastUsername !== undefined) out.lastUsername = lastUsername;

  const guestId = sanitizeGuestId(src.guestId);
  if (guestId !== undefined) out.guestId = guestId;

  if (typeof src.heroId === 'string' && VALID_HERO_IDS.has(src.heroId as HeroId)) {
    out.heroId = src.heroId as HeroId;
  }

  if (typeof src.skinId === 'string' && SAFE_SKIN_ID_REGEX.test(src.skinId.trim())) {
    out.skinId = src.skinId.trim();
  }

  if (typeof src.lane === 'string' && VALID_LANES.has(src.lane as LobbyLaneId)) {
    out.lane = src.lane as LobbyLaneId;
  }

  if (typeof src.buildPreset === 'string' && VALID_PRESETS.has(src.buildPreset as BuildPresetId)) {
    out.buildPreset = src.buildPreset as BuildPresetId;
  }

  if (typeof src.botDifficulty === 'string' && VALID_DIFFICULTIES.has(src.botDifficulty as Difficulty)) {
    out.botDifficulty = src.botDifficulty as Difficulty;
  }

  if (typeof src.touchEnabled === 'boolean') {
    out.touchEnabled = src.touchEnabled;
  }

  if (typeof src.soundEnabled === 'boolean') {
    out.soundEnabled = src.soundEnabled;
  }

  const keybinds = sanitizeKeybinds(src.keybinds);
  if (keybinds !== undefined) out.keybinds = keybinds;

  return out;
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readPlayerPrefs(storage: StorageLike | null = getBrowserStorage()): PlayerPrefs {
  if (!storage) return {};
  try {
    const raw = storage.getItem(PLAYER_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return sanitizePlayerPrefs(parsed);
  } catch {
    return {};
  }
}

export function writePlayerPrefs(
  prefs: PlayerPrefs,
  storage: StorageLike | null = getBrowserStorage()
): PlayerPrefs {
  const clean = sanitizePlayerPrefs(prefs);
  if (!storage) return clean;
  try {
    storage.setItem(PLAYER_PREFS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
  return clean;
}

export function patchPlayerPrefs(
  patch: Partial<PlayerPrefs>,
  storage: StorageLike | null = getBrowserStorage()
): PlayerPrefs {
  const current = readPlayerPrefs(storage);
  const merged: Record<string, unknown> = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) {
      delete merged[key];
    } else {
      merged[key] = value;
    }
  }
  return writePlayerPrefs(merged as PlayerPrefs, storage);
}

export function clearLastUsername(storage: StorageLike | null = getBrowserStorage()): PlayerPrefs {
  return patchPlayerPrefs({ lastUsername: undefined }, storage);
}

export function generateGuestId(): string {
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return `guest_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    }
  } catch {
    // Fall back below
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36).slice(-4);
  return `guest_${rand}${ts}`;
}

export function ensureGuestId(storage: StorageLike | null = getBrowserStorage()): string {
  const current = readPlayerPrefs(storage);
  if (current.guestId) return current.guestId;
  const nextId = generateGuestId();
  writePlayerPrefs({ ...current, guestId: nextId }, storage);
  return nextId;
}

export function isValidSkinIdForHero(
  heroId: HeroId,
  skinId: string | undefined,
  allowedSkinIds: readonly string[]
): skinId is string {
  if (!skinId || !heroId) return false;
  return allowedSkinIds.includes(skinId);
}
