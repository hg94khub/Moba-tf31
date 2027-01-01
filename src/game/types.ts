export type Team = 'blue' | 'red';
export type HeroId = 'gunner' | 'mage' | 'tank' | 'wisp' | 'blade';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type LaneId = 'top' | 'mid' | 'bot';
export type GamePhase = 'menu' | 'playing' | 'ended';
export type BotState = 'LANE' | 'FARM' | 'FIGHT' | 'RETREAT' | 'BASE';
export type SkillKey = 'q' | 'e' | 'r';
export type CameraMode = 'first' | 'third';

export interface Vec2 {
  x: number;
  z: number;
}

export interface SkillDefinition {
  key: SkillKey;
  name: string;
  description: string;
  cooldown: number;
  manaCost: number;
  color: string;
  shortTag: string;
}

export interface HeroDefinition {
  id: HeroId;
  name: string;
  title: string;
  role: string;
  summary: string;
  accentColor: string;
  maxHp: number;
  hpPerLevel: number;
  maxMana: number;
  manaPerLevel: number;
  hpRegen: number;
  manaRegen: number;
  attackDamage: number;
  damagePerLevel: number;
  abilityPower: number;
  armor: number;
  armorPerLevel: number;
  moveSpeed: number;
  attackSpeed: number; // shots/swings per second
  attackRange: number;
  isMelee: boolean;
  projectileSpeed: number;
  skills: Record<SkillKey, SkillDefinition>;
  rmbName: string;
  rmbDescription: string;
  rmbCooldown: number;
  rmbManaCost: number;
}

export interface ItemStats {
  damage?: number;
  abilityPower?: number;
  armor?: number;
  maxHp?: number;
  maxMana?: number;
  attackSpeed?: number; // bonus multiplier e.g. 0.25 = +25%
  moveSpeed?: number;   // flat units/sec
  hpRegen?: number;
  lifesteal?: number;   // 0..1
  cdr?: number;         // 0..0.4
  critChance?: number;  // 0..1
}

export interface ItemDefinition {
  id: string;
  name: string;
  category: 'attack' | 'magic' | 'defense' | 'utility';
  cost: number;
  description: string;
  color: string;
  stats: ItemStats;
}

export interface SkillState {
  level: number;
  cooldownRemaining: number;
  maxCooldown: number;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  team: Team;
  heroId: HeroId;
  heroName: string;
  isPlayer: boolean;
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  alive: boolean;
  respawnTimer: number;
  items: string[];
}

export type JungleCampKind = 'creep' | 'blue_buff' | 'red_buff' | 'dragon' | 'baron';

export interface ProjectedBar {
  id: string;
  x: number; // screen px
  y: number; // screen px
  width: number;
  hpRatio: number;
  shieldRatio: number;
  team: Team | 'neutral';
  kind: 'hero' | 'minion' | 'tower' | 'nexus' | 'monster' | 'boss';
  label?: string;
  level?: number;
  stunned?: boolean;
  corroded?: boolean;
  revealed?: boolean;
  protected?: boolean;
  resetting?: boolean;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  crit: boolean;
}

export interface MinimapEntity {
  id: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  team: Team | 'neutral';
  kind: 'player' | 'hero' | 'minion' | 'tower' | 'nexus' | 'drone' | 'revive' | 'camp' | 'buff' | 'boss';
  heroId?: HeroId;
  cloaked?: boolean;
  yaw?: number;
  radiusNorm?: number;
  protected?: boolean;
  campKind?: JungleCampKind;
  alive?: boolean;
}

export interface MinimapVisionCircle {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  r: number; // normalized radius relative to map width
}

export interface EventBanner {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'blue' | 'red' | 'gold' | 'neutral';
}

export interface HudSnapshot {
  phase: GamePhase;
  winner: Team | null;
  matchTime: number;
  blueKills: number;
  redKills: number;
  blueNexusHp: number;
  blueNexusMaxHp: number;
  redNexusHp: number;
  redNexusMaxHp: number;
  blueNexusProtected: boolean;
  redNexusProtected: boolean;
  blueTowersLeft: number;
  redTowersLeft: number;
  nextWaveIn: number;

  // Player state
  playerHeroId: HeroId;
  playerName: string;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  level: number;
  exp: number;
  expToNext: number;
  gold: number;
  skillPoints: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  alive: boolean;
  respawnTimer: number;
  spectatingName: string | null;
  inBase: boolean;
  recallRemaining: number; // > 0 when channeling B
  stunnedRemaining: number;
  slowedRemaining: number;
  cloakedRemaining: number;
  corrodedRemaining: number;
  blueBuffRemaining: number;
  redBuffRemaining: number;
  dragonBuffRemaining: number;
  baronBuffRemaining: number;
  nearReviveAllyName: string | null;
  damageFlash: number; // 0..1
  healFlash: number;   // 0..1
  hitMarkerTick: number;
  hitMarkerKill: boolean;
  pointerLocked: boolean;
  cameraMode: CameraMode;
  rmbCooldown: number;
  rmbMaxCooldown: number;
  skills: Record<SkillKey, SkillState>;
  items: string[];
  stats: {
    damage: number;
    ap: number;
    armor: number;
    moveSpeed: number;
    attackSpeed: number;
    cdr: number;
    crit: number;
  };
  towerWarning: boolean;

  // UI overlays data
  projectedBars: ProjectedBar[];
  floatingDamages: FloatingDamage[];
  minimap: MinimapEntity[];
  minimapVision: MinimapVisionCircle[];
  scoreboard: ScoreboardEntry[];
  eventBanner: EventBanner | null;
  killFeed: Array<{ id: number; text: string; team: Team }>;
}
