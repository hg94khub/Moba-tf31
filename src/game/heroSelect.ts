import type { HeroDefinition, HeroId, SkillKey } from './types';

export type InspectSkillKey = 'rmb' | SkillKey;
export type PreviewMode = 'front' | 'orbit';
export type HeroDifficultyLevel = 1 | 2 | 3;

export interface HeroDifficultyMeta {
  level: HeroDifficultyLevel;
  label: string;
  color: string;
  shortRole: string;
}

export const HERO_DIFFICULTY_META: Record<HeroId, HeroDifficultyMeta> = {
  gunner: {
    level: 1,
    label: 'ง่าย',
    color: '#34d399',
    shortRole: 'Marksman',
  },
  tank: {
    level: 1,
    label: 'ง่าย',
    color: '#34d399',
    shortRole: 'Vanguard',
  },
  mage: {
    level: 2,
    label: 'ปานกลาง',
    color: '#fbbf24',
    shortRole: 'Burst',
  },
  blade: {
    level: 2,
    label: 'ปานกลาง',
    color: '#fbbf24',
    shortRole: 'Duelist',
  },
  wisp: {
    level: 3,
    label: 'สูง',
    color: '#fb7185',
    shortRole: 'Support',
  },
};

export interface HeroStatBar {
  id: 'hp' | 'atk' | 'ap' | 'armor' | 'speed';
  label: string;
  shortLabel: string;
  value: string;
  pct: number;
  color: string;
}

export function computeHeroStatBars(hero: HeroDefinition, roster: HeroDefinition[]): HeroStatBar[] {
  const safeMax = (vals: number[]) => Math.max(1, ...vals);
  const maxHp = safeMax(roster.map((h) => h.maxHp));
  const maxAtk = safeMax(roster.map((h) => h.attackDamage));
  const maxAp = safeMax(roster.map((h) => h.abilityPower));
  const maxArmor = safeMax(roster.map((h) => h.armor));
  const maxSpeed = safeMax(roster.map((h) => h.moveSpeed));

  const pct = (val: number, max: number) =>
    Math.round(Math.max(10, Math.min(100, (val / max) * 100)));

  return [
    {
      id: 'hp',
      label: 'พลังชีวิต',
      shortLabel: 'HP',
      value: String(hero.maxHp),
      pct: pct(hero.maxHp, maxHp),
      color: '#34d399',
    },
    {
      id: 'atk',
      label: 'พลังโจมตี',
      shortLabel: 'ATK',
      value: String(hero.attackDamage),
      pct: pct(hero.attackDamage, maxAtk),
      color: '#fbbf24',
    },
    {
      id: 'ap',
      label: 'พลังเวทย์',
      shortLabel: 'AP',
      value: String(hero.abilityPower),
      pct: pct(hero.abilityPower, maxAp),
      color: '#c084fc',
    },
    {
      id: 'armor',
      label: 'เกราะป้องกัน',
      shortLabel: 'ARM',
      value: String(hero.armor),
      pct: pct(hero.armor, maxArmor),
      color: '#60a5fa',
    },
    {
      id: 'speed',
      label: 'ความเร็วเดิน',
      shortLabel: 'SPD',
      value: hero.moveSpeed.toFixed(1),
      pct: pct(hero.moveSpeed, maxSpeed),
      color: '#22d3ee',
    },
  ];
}

export interface SkillInspectorItem {
  key: InspectSkillKey;
  keyBadge: string;
  keyLabel: string;
  name: string;
  description: string;
  cooldown: number;
  manaCost: number;
  color: string;
  shortTag: string;
}

export function getSkillInspectorItems(hero: HeroDefinition): SkillInspectorItem[] {
  const keys: InspectSkillKey[] = ['rmb', 'q', 'e', 'r'];
  return keys.map((key) => {
    if (key === 'rmb') {
      return {
        key,
        keyBadge: 'RMB',
        keyLabel: 'คลิกขวา',
        name: hero.rmbName,
        description: hero.rmbDescription,
        cooldown: hero.rmbCooldown,
        manaCost: hero.rmbManaCost,
        color: hero.accentColor,
        shortTag: 'ท่าเสริม',
      };
    }
    const sk = hero.skills[key];
    return {
      key,
      keyBadge: key.toUpperCase(),
      keyLabel: key.toUpperCase(),
      name: sk.name,
      description: sk.description,
      cooldown: sk.cooldown,
      manaCost: sk.manaCost,
      color: sk.color,
      shortTag: sk.shortTag,
    };
  });
}

export function normalizeHeroIndex(currentIdx: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return (((currentIdx + delta) % count) + count) % count;
}

export function dampAngle(current: number, target: number, factor: number): number {
  const twoPi = Math.PI * 2;
  let diff = ((target - current + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
  return current + diff * Math.min(1, Math.max(0, factor));
}

export function clampOrbitPitch(pitch: number, minPitch = -0.18, maxPitch = 0.55): number {
  return Math.max(minPitch, Math.min(maxPitch, pitch));
}

export function computeDragYaw(startYaw: number, deltaX: number, sensitivity = 0.011): number {
  return startYaw + deltaX * sensitivity;
}

export function formatRoleLine(hero: HeroDefinition): string {
  // Keep concise role without duplicating English name
  return `${hero.name} · ${hero.role}`;
}

export type BuildPresetId = 'balanced' | 'offense' | 'sustain';
export type LobbyLaneId = 'top' | 'mid' | 'bot';

export interface BuildPresetOption {
  id: BuildPresetId;
  label: string;
  hint: string;
  itemIds: string[];
}

export const BUILD_PRESETS: BuildPresetOption[] = [
  {
    id: 'balanced',
    label: 'สมดุล',
    hint: 'ออกของรอบด้าน',
    itemIds: ['swift_boots', 'iron_blade', 'steel_armor'],
  },
  {
    id: 'offense',
    label: 'โจมตีแรง',
    hint: 'เร่งดาเมจคริติคอล',
    itemIds: ['iron_blade', 'reaper_bow', 'blood_edge'],
  },
  {
    id: 'sustain',
    label: 'ยืนเลนทน',
    hint: 'เกราะหนาฟื้นเลือดไว',
    itemIds: ['vital_ring', 'steel_armor', 'titan_heart'],
  },
];

export interface LobbyLaneOption {
  id: LobbyLaneId;
  label: string;
  shortLabel: string;
}

export const LOBBY_LANES: LobbyLaneOption[] = [
  { id: 'top', label: 'เลนบน', shortLabel: 'บน' },
  { id: 'mid', label: 'เลนกลาง', shortLabel: 'กลาง' },
  { id: 'bot', label: 'เลนล่าง', shortLabel: 'ล่าง' },
];

/**
 * Returns camera X target offset so the 3D hero sits slightly left-of-center
 * in the open arena area between the left roster rail and right inspector panel.
 */
export function getStageHeroShiftX(viewportWidth: number): number {
  if (viewportWidth >= 1280) return 0.56;
  if (viewportWidth >= 1024) return 0.44;
  return 0;
}

export function getHeroRecommendedPreset(heroId: HeroId): BuildPresetId {
  if (heroId === 'tank') return 'sustain';
  if (heroId === 'gunner' || heroId === 'blade') return 'offense';
  return 'balanced';
}

