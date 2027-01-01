import type { Difficulty, HeroDefinition, HeroId, ItemDefinition, JungleCampKind, LaneId, Team, Vec2 } from './types';

// Playable arena half-size: -156 to +156 (total 312 x 312 units — expanded MOBA battlefield)
export const MAP_HALF = 156;
export const LANE_COORD = 124;
export const FOUNTAIN_RADIUS = 15.5;
export const TOWER_RANGE = 24;
export const TOWER_RADIUS = 2.8;
export const NEXUS_RADIUS = 5.0;
export const HERO_RADIUS = 1.05;
export const MINION_RADIUS = 0.65;
export const MINION_WAVE_INTERVAL = 30;
export const FIRST_WAVE_DELAY = 3;
export const MAX_LEVEL = 15;
export const RECALL_DURATION = 5.0;

export const BLUE_BASE: Vec2 = { x: -130, z: 130 };
export const RED_BASE: Vec2 = { x: 130, z: -130 };

export const BLUE_NEXUS_POS: Vec2 = { x: -106, z: 106 };
export const RED_NEXUS_POS: Vec2 = { x: 106, z: -106 };

// Epic river boss pits (matching reference map layout)
export const DRAGON_PIT_POS: Vec2 = { x: -48, z: -48 };
export const BARON_PIT_POS: Vec2 = { x: 48, z: 48 };
export const BOSS_PIT_RADIUS = 18;

// Waypoints ordered from BLUE -> RED
export const LANE_WAYPOINTS: Record<LaneId, Vec2[]> = {
  top: [
    { x: -110, z: 108 },
    { x: -122, z: 78 },
    { x: -124, z: 24 },
    { x: -124, z: -40 },
    { x: -124, z: -110 },
    { x: -110, z: -124 },
    { x: -40, z: -124 },
    { x: 24, z: -124 },
    { x: 78, z: -122 },
    { x: 110, z: -108 },
  ],
  mid: [
    { x: -106, z: 106 },
    { x: -80, z: 80 },
    { x: -50, z: 50 },
    { x: -20, z: 20 },
    { x: 0, z: 0 },
    { x: 20, z: -20 },
    { x: 50, z: -50 },
    { x: 80, z: -80 },
    { x: 106, z: -106 },
  ],
  bot: [
    { x: -108, z: 110 },
    { x: -78, z: 122 },
    { x: -24, z: 124 },
    { x: 40, z: 124 },
    { x: 110, z: 124 },
    { x: 124, z: 110 },
    { x: 124, z: 40 },
    { x: 124, z: -24 },
    { x: 122, z: -78 },
    { x: 108, z: -110 },
  ],
};

export interface TowerPlacement {
  team: Team;
  lane: LaneId;
  tier: 1 | 2 | 3; // 1 = outer, 2 = inner, 3 = base
  x: number;
  z: number;
}

export const TOWER_PLACEMENTS: TowerPlacement[] = [
  // Blue Top (outer -> inner -> base)
  { team: 'blue', lane: 'top', tier: 3, x: -122, z: 68 },
  { team: 'blue', lane: 'top', tier: 2, x: -124, z: 12 },
  { team: 'blue', lane: 'top', tier: 1, x: -124, z: -52 },
  // Blue Mid
  { team: 'blue', lane: 'mid', tier: 3, x: -80, z: 80 },
  { team: 'blue', lane: 'mid', tier: 2, x: -54, z: 54 },
  { team: 'blue', lane: 'mid', tier: 1, x: -26, z: 26 },
  // Blue Bot
  { team: 'blue', lane: 'bot', tier: 3, x: -68, z: 122 },
  { team: 'blue', lane: 'bot', tier: 2, x: -12, z: 124 },
  { team: 'blue', lane: 'bot', tier: 1, x: 52, z: 124 },

  // Red Top
  { team: 'red', lane: 'top', tier: 3, x: 68, z: -122 },
  { team: 'red', lane: 'top', tier: 2, x: 12, z: -124 },
  { team: 'red', lane: 'top', tier: 1, x: -52, z: -124 },
  // Red Mid
  { team: 'red', lane: 'mid', tier: 3, x: 80, z: -80 },
  { team: 'red', lane: 'mid', tier: 2, x: 54, z: -54 },
  { team: 'red', lane: 'mid', tier: 1, x: 26, z: -26 },
  // Red Bot
  { team: 'red', lane: 'bot', tier: 3, x: 122, z: -68 },
  { team: 'red', lane: 'bot', tier: 2, x: 124, z: -12 },
  { team: 'red', lane: 'bot', tier: 1, x: 124, z: 52 },
];

export interface JungleObstacle {
  x: number;
  z: number;
  rx: number; // half width X
  rz: number; // half width Z
  h: number;
  kind: 'ruin' | 'rock';
}

// Symmetrical jungle walls/cliffs carving authentic MOBA corridors while keeping all lanes, bases, camps & pits open
export const JUNGLE_OBSTACLES: JungleObstacle[] = [
  // Upper-left jungle (Blue Top/Mid + backing walls around Dragon pit)
  { x: -96, z: 24, rx: 8, rz: 4.5, h: 7.2, kind: 'ruin' },
  { x: -94, z: -6, rx: 6, rz: 4.5, h: 7.0, kind: 'rock' },
  { x: -92, z: -76, rx: 8, rz: 7, h: 8.5, kind: 'rock' },
  { x: -52, z: -96, rx: 8, rz: 4.5, h: 7.2, kind: 'ruin' },
  { x: -64, z: -64, rx: 5.5, rz: 5.5, h: 8.2, kind: 'rock' }, // Back wall behind Dragon pit
  { x: -24, z: -58, rx: 4.5, rz: 4.5, h: 6.2, kind: 'rock' },
  { x: -48, z: -10, rx: 4.5, rz: 4.5, h: 5.8, kind: 'ruin' },

  // Lower-right jungle (symmetric mirror across origin + backing walls around Baron pit)
  { x: 96, z: -24, rx: 8, rz: 4.5, h: 7.2, kind: 'ruin' },
  { x: 94, z: 6, rx: 6, rz: 4.5, h: 7.0, kind: 'rock' },
  { x: 92, z: 76, rx: 8, rz: 7, h: 8.5, kind: 'rock' },
  { x: 52, z: 96, rx: 8, rz: 4.5, h: 7.2, kind: 'ruin' },
  { x: 64, z: 64, rx: 5.5, rz: 5.5, h: 8.2, kind: 'rock' }, // Back wall behind Baron pit
  { x: 24, z: 58, rx: 4.5, rz: 4.5, h: 6.2, kind: 'rock' },
  { x: 48, z: 10, rx: 4.5, rz: 4.5, h: 5.8, kind: 'ruin' },
];

export interface JungleCampDef {
  id: string;
  name: string;
  kind: JungleCampKind;
  side: Team | 'neutral';
  x: number;
  z: number;
  maxHp: number;
  damage: number;
  attackRange: number;
  attackInterval: number;
  moveSpeed: number;
  aggroRadius: number;
  leashRadius: number;
  respawnSec: number;
  goldReward: number;
  expReward: number;
  teamWideReward: boolean;
  scale: number;
  bodyRadius: number;
  count: number; // 1 for buff/boss, 2 for small camp pack
}

export const JUNGLE_CAMPS: JungleCampDef[] = [
  // Blue side jungle
  {
    id: 'buff_blue_side',
    name: 'ผู้พิทักษ์บัฟฟ้า',
    kind: 'blue_buff',
    side: 'blue',
    x: -74,
    z: 10,
    maxHp: 1150,
    damage: 44,
    attackRange: 4.5,
    attackInterval: 1.25,
    moveSpeed: 8.5,
    aggroRadius: 11,
    leashRadius: 18,
    respawnSec: 65,
    goldReward: 130,
    expReward: 170,
    teamWideReward: false,
    scale: 1.38,
    bodyRadius: 1.65,
    count: 1,
  },
  {
    id: 'camp_blue_golem',
    name: 'โกเลมป่า',
    kind: 'creep',
    side: 'blue',
    x: -94,
    z: -36,
    maxHp: 620,
    damage: 26,
    attackRange: 3.8,
    attackInterval: 1.2,
    moveSpeed: 8.2,
    aggroRadius: 10,
    leashRadius: 15,
    respawnSec: 40,
    goldReward: 75,
    expReward: 105,
    teamWideReward: false,
    scale: 0.95,
    bodyRadius: 1.15,
    count: 2,
  },
  {
    id: 'buff_red_blue',
    name: 'ผู้พิทักษ์บัฟฟ้า',
    kind: 'blue_buff',
    side: 'red',
    x: -24,
    z: -88,
    maxHp: 1150,
    damage: 44,
    attackRange: 4.5,
    attackInterval: 1.25,
    moveSpeed: 8.5,
    aggroRadius: 11,
    leashRadius: 18,
    respawnSec: 65,
    goldReward: 130,
    expReward: 170,
    teamWideReward: false,
    scale: 1.38,
    bodyRadius: 1.65,
    count: 1,
  },
  {
    id: 'camp_blue_low',
    name: 'มอนสเตอร์ป่า',
    kind: 'creep',
    side: 'blue',
    x: -66,
    z: 92,
    maxHp: 620,
    damage: 26,
    attackRange: 3.8,
    attackInterval: 1.2,
    moveSpeed: 8.2,
    aggroRadius: 10,
    leashRadius: 15,
    respawnSec: 40,
    goldReward: 75,
    expReward: 105,
    teamWideReward: false,
    scale: 0.95,
    bodyRadius: 1.15,
    count: 2,
  },

  // Red side jungle (symmetric)
  {
    id: 'buff_red_side',
    name: 'ผู้พิทักษ์บัฟแดง',
    kind: 'red_buff',
    side: 'red',
    x: 74,
    z: -10,
    maxHp: 1150,
    damage: 48,
    attackRange: 4.5,
    attackInterval: 1.2,
    moveSpeed: 8.8,
    aggroRadius: 11,
    leashRadius: 18,
    respawnSec: 65,
    goldReward: 130,
    expReward: 170,
    teamWideReward: false,
    scale: 1.38,
    bodyRadius: 1.65,
    count: 1,
  },
  {
    id: 'camp_red_golem',
    name: 'โกเลมป่า',
    kind: 'creep',
    side: 'red',
    x: 94,
    z: 36,
    maxHp: 620,
    damage: 26,
    attackRange: 3.8,
    attackInterval: 1.2,
    moveSpeed: 8.2,
    aggroRadius: 10,
    leashRadius: 15,
    respawnSec: 40,
    goldReward: 75,
    expReward: 105,
    teamWideReward: false,
    scale: 0.95,
    bodyRadius: 1.15,
    count: 2,
  },
  {
    id: 'buff_blue_red',
    name: 'ผู้พิทักษ์บัฟแดง',
    kind: 'red_buff',
    side: 'blue',
    x: 24,
    z: 88,
    maxHp: 1150,
    damage: 48,
    attackRange: 4.5,
    attackInterval: 1.2,
    moveSpeed: 8.8,
    aggroRadius: 11,
    leashRadius: 18,
    respawnSec: 65,
    goldReward: 130,
    expReward: 170,
    teamWideReward: false,
    scale: 1.38,
    bodyRadius: 1.65,
    count: 1,
  },
  {
    id: 'camp_red_upper',
    name: 'มอนสเตอร์ป่า',
    kind: 'creep',
    side: 'red',
    x: 66,
    z: -92,
    maxHp: 620,
    damage: 26,
    attackRange: 3.8,
    attackInterval: 1.2,
    moveSpeed: 8.2,
    aggroRadius: 10,
    leashRadius: 15,
    respawnSec: 40,
    goldReward: 75,
    expReward: 105,
    teamWideReward: false,
    scale: 0.95,
    bodyRadius: 1.15,
    count: 2,
  },

  // River Epic Bosses (matching Dragon Pit & Baron / Ancient Beast in reference image)
  {
    id: 'boss_dragon',
    name: 'มังกรบรรพกาล',
    kind: 'dragon',
    side: 'neutral',
    x: DRAGON_PIT_POS.x,
    z: DRAGON_PIT_POS.z,
    maxHp: 3200,
    damage: 78,
    attackRange: 9.5,
    attackInterval: 1.65,
    moveSpeed: 7.4,
    aggroRadius: 14,
    leashRadius: 20,
    respawnSec: 110,
    goldReward: 260,
    expReward: 240,
    teamWideReward: true,
    scale: 2.35,
    bodyRadius: 3.2,
    count: 1,
  },
  {
    id: 'boss_baron',
    name: 'อสูรโบราณ (Baron)',
    kind: 'baron',
    side: 'neutral',
    x: BARON_PIT_POS.x,
    z: BARON_PIT_POS.z,
    maxHp: 4600,
    damage: 98,
    attackRange: 11.0,
    attackInterval: 1.55,
    moveSpeed: 6.8,
    aggroRadius: 15,
    leashRadius: 21,
    respawnSec: 135,
    goldReward: 350,
    expReward: 320,
    teamWideReward: true,
    scale: 2.7,
    bodyRadius: 3.6,
    count: 1,
  },
];

// Additional small buff markers mirroring opposite-side jungle camps cleanly:
// Keep Blue Buff & Red Buff clearly marked inside both jungles (reference image highlights both sides).
export const BLUE_BUFF_DURATION = 65;
export const RED_BUFF_DURATION = 65;
export const DRAGON_BUFF_DURATION = 75;
export const BARON_BUFF_DURATION = 85;

export const HEROES: Record<HeroId, HeroDefinition> = {
  gunner: {
    id: 'gunner',
    name: 'Gunner',
    title: 'นักแม่นปืน',
    role: 'Marksman · ยิงไกล',
    summary: 'ดาเมจต่อเนื่องสูง ระยะยิงไกล เคลื่อนไหวคล่องตัว พร้อมปืนใหญ่เลเซอร์ทะลุแนวศัตรู',
    accentColor: '#f59e0b',
    maxHp: 640,
    hpPerLevel: 76,
    maxMana: 360,
    manaPerLevel: 38,
    hpRegen: 6,
    manaRegen: 9,
    attackDamage: 56,
    damagePerLevel: 7.5,
    abilityPower: 25,
    armor: 22,
    armorPerLevel: 3.4,
    moveSpeed: 13.8,
    attackSpeed: 2.35,
    attackRange: 34,
    isMelee: false,
    projectileSpeed: 76,
    rmbName: 'นัดเจาะเกราะ',
    rmbDescription: 'ยิงกระสุนความเร็วสูง 2 นัดซ้อน ดาเมจแรงและแม่นยำ',
    rmbCooldown: 3.5,
    rmbManaCost: 28,
    skills: {
      q: {
        key: 'q',
        name: 'ระเบิดเพลิง',
        description: 'ขว้างระเบิดไฟระเบิดเป็นพื้นที่กว้าง สร้างดาเมจเผาไหม้ทันที',
        cooldown: 7.5,
        manaCost: 48,
        color: '#f97316',
        shortTag: 'AOE ไฟ',
      },
      e: {
        key: 'e',
        name: 'พุ่งถอยหลัง',
        description: 'กระโดดพุ่งถอยหลบฉุกเฉิน พร้อมเร่งความเร็วชั่วคราว',
        cooldown: 9.0,
        manaCost: 35,
        color: '#38bdf8',
        shortTag: 'พุ่งหนี',
      },
      r: {
        key: 'r',
        name: 'ยิงเลเซอร์ทะลุ',
        description: 'ยิงลำแสงเรลกันทะลุศัตรูทุกตัวในแนวตรง ระยะไกลมาก',
        cooldown: 34,
        manaCost: 95,
        color: '#fbbf24',
        shortTag: 'Ultimate',
      },
    },
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    title: 'นักเวทย์',
    role: 'Burst · คุมพื้นที่',
    summary: 'จ้าวแห่งเวทย์พื้นที่ สร้างกำแพงน้ำแข็งกั้นทาง ลูกไฟระเบิดแรง และพายุสายฟ้าทำลายล้าง',
    accentColor: '#38bdf8',
    maxHp: 580,
    hpPerLevel: 68,
    maxMana: 520,
    manaPerLevel: 58,
    hpRegen: 5.5,
    manaRegen: 13.5,
    attackDamage: 42,
    damagePerLevel: 4.5,
    abilityPower: 65,
    armor: 18,
    armorPerLevel: 2.8,
    moveSpeed: 12.9,
    attackSpeed: 1.5,
    attackRange: 30,
    isMelee: false,
    projectileSpeed: 54,
    rmbName: 'ผลึกเวทย์คู่',
    rmbDescription: 'ยิงศรเวทย์น้ำแข็งความเร็วสูง ลดความเร็วศัตรู',
    rmbCooldown: 3.8,
    rmbManaCost: 32,
    skills: {
      q: {
        key: 'q',
        name: 'กำแพงน้ำแข็ง',
        description: 'สร้างกำแพงน้ำแข็งขวางหน้า กั้นศัตรูและทำความเสียหายพร้อมสโลว์',
        cooldown: 11,
        manaCost: 58,
        color: '#67e8f9',
        shortTag: 'ขวางทาง',
      },
      e: {
        key: 'e',
        name: 'ลูกไฟพื้นที่',
        description: 'ยิงลูกไฟยักษ์ระเบิดเป็นวงกว้าง สร้างดาเมจเวทย์รุนแรง',
        cooldown: 7,
        manaCost: 65,
        color: '#ef4444',
        shortTag: 'AOE เวทย์',
      },
      r: {
        key: 'r',
        name: 'พายุสายฟ้า',
        description: 'เรียกพายุสายฟ้าฟาดลงพื้นที่ต่อเนื่อง ทำดาเมจมหาศาล',
        cooldown: 38,
        manaCost: 115,
        color: '#a855f7',
        shortTag: 'Ultimate',
      },
    },
  },
  tank: {
    id: 'tank',
    name: 'Tank',
    title: 'แทงค์',
    role: 'Vanguard · ระยะใกล้',
    summary: 'เกราะหนา HP สูง เข้าเปิดไฟต์แนวหน้า พุ่งชนศัตรู เปิดโล่ป้องกัน และทุบพื้นสตั๊นหมู่',
    accentColor: '#10b981',
    maxHp: 960,
    hpPerLevel: 122,
    maxMana: 320,
    manaPerLevel: 32,
    hpRegen: 10.5,
    manaRegen: 8,
    attackDamage: 68,
    damagePerLevel: 8.5,
    abilityPower: 28,
    armor: 42,
    armorPerLevel: 5.5,
    moveSpeed: 12.6,
    attackSpeed: 1.35,
    attackRange: 8.5,
    isMelee: true,
    projectileSpeed: 0,
    rmbName: 'คลื่นค้อนหนัก',
    rmbDescription: 'ฟาดค้อนปล่อยคลื่นกระแทกระยะกลาง สโลว์ศัตรูข้างหน้า',
    rmbCooldown: 4.0,
    rmbManaCost: 24,
    skills: {
      q: {
        key: 'q',
        name: 'พุ่งชน',
        description: 'พุ่งกระแทกไปข้างหน้าอย่างเร็ว สร้างดาเมจและผลักศัตรู',
        cooldown: 8.5,
        manaCost: 42,
        color: '#34d399',
        shortTag: 'พุ่งชน',
      },
      e: {
        key: 'e',
        name: 'โล่ป้องกัน',
        description: 'เปิดบาเรียดูดซับดาเมจจำนวนมากเป็นเวลา 4.5 วินาที',
        cooldown: 12,
        manaCost: 45,
        color: '#60a5fa',
        shortTag: 'โล่',
      },
      r: {
        key: 'r',
        name: 'ทุบพื้นสตั๊น',
        description: 'ทุบค้อนลงพื้นเกิดแรงสั่นสะเทือน สตั๊นศัตรูรอบตัว 2.2 วินาที',
        cooldown: 36,
        manaCost: 85,
        color: '#eab308',
        shortTag: 'Ultimate',
      },
    },
  },
  wisp: {
    id: 'wisp',
    name: 'Wisp',
    title: 'แพทย์เงา',
    role: 'Support · ลอบสังหาร',
    summary: 'หน่วยแพทย์ยุทธวิธีในชุดพรางเงา ยิงกระสุนชีวภาพฮีลเพื่อนหรือกัดกร่อนศัตรู ปล่อยโดรนช่วยฮีลต่อเนื่องและส่องจุดอับ พร้อมผ้าคลุมพรางตัวเข้าชุบชีวิตหรือถอนตัว',
    accentColor: '#22d3ee',
    maxHp: 620,
    hpPerLevel: 74,
    maxMana: 460,
    manaPerLevel: 50,
    hpRegen: 7.5,
    manaRegen: 12,
    attackDamage: 48,
    damagePerLevel: 6.0,
    abilityPower: 52,
    armor: 20,
    armorPerLevel: 3.1,
    moveSpeed: 14.3,
    attackSpeed: 1.95,
    attackRange: 32,
    isMelee: false,
    projectileSpeed: 74,
    rmbName: 'เข็มชีวภาพกระจาย',
    rmbDescription: 'ยิงเข็มชีวภาพ 3 นัดซ้อน ฮีลเพื่อนร่วมทีมที่โดน หรือฉีดสารกัดกร่อนลดความเร็วศัตรู',
    rmbCooldown: 3.4,
    rmbManaCost: 30,
    skills: {
      q: {
        key: 'q',
        name: 'Nano-Dart Triage',
        description: 'ยิงกระสุนชีวภาพฟื้นฟูพลังชีวิตระยะไกลให้เพื่อนร่วมทีม พร้อมเพิ่มความเร็ว หรือฉีดสารกัดกร่อนลดเกราะและทำดาเมจต่อเนื่องใส่ศัตรู',
        cooldown: 5.5,
        manaCost: 42,
        color: '#2dd4bf',
        shortTag: 'ฮีล/กัดกร่อน',
      },
      e: {
        key: 'e',
        name: 'Wisp Drone',
        description: 'ปล่อยโดรนประกบเพื่อนร่วมทีม (หรือตัวเอง) คอยฮีลต่อเนื่องและส่องจุดอับ เปิดเผยศัตรูรวมถึงร่างพรางตัวในรัศมีกว้าง',
        cooldown: 13,
        manaCost: 56,
        color: '#22d3ee',
        shortTag: 'โดรนฮีล',
      },
      r: {
        key: 'r',
        name: 'Umbra Cloak',
        description: 'พรางตัวระยะสั้นและเร่งความเร็วเพื่อถอนตัวออกจากวงล้อม หรือเข้าไปชุบชีวิตเพื่อนที่ล้มอยู่ใกล้เคียงทันที (โจมตีออกจากเงาแรงขึ้น)',
        cooldown: 32,
        manaCost: 80,
        color: '#818cf8',
        shortTag: 'Ultimate',
      },
    },
  },
  blade: {
    id: 'blade',
    name: 'Blade',
    title: 'นักดาบ',
    role: 'Duelist · ประชิด',
    summary: 'จอมดาบแนวหน้าความคล่องตัวสูง พุ่งเข้าปะทะแนวหลัง ปัดป้องการโจมตีด้วยม่านดาบ หมุนฟันดึงศัตรู และพุ่งผ่ามิติทิ้งรอยแยกพลังงาน',
    accentColor: '#60a5fa',
    maxHp: 760,
    hpPerLevel: 94,
    maxMana: 380,
    manaPerLevel: 40,
    hpRegen: 8.5,
    manaRegen: 10,
    attackDamage: 66,
    damagePerLevel: 8.8,
    abilityPower: 38,
    armor: 28,
    armorPerLevel: 4.1,
    moveSpeed: 14.5,
    attackSpeed: 1.85,
    attackRange: 9.2,
    isMelee: true,
    projectileSpeed: 0,
    rmbName: 'พุ่งฟัน',
    rmbDescription: 'พุ่งฟันระยะสั้นไปข้างหน้า ปล่อยคลื่นดาบพลังงานเจาะแนวศัตรูและลดความเร็ว',
    rmbCooldown: 3.2,
    rmbManaCost: 26,
    skills: {
      q: {
        key: 'q',
        name: 'ม่านดาบปัดป้อง',
        description: 'สร้างวงม่านดาบหมุนรอบตัวชั่วคราว มอบเกราะพลังงานปัดป้องและฟันโต้กลับศัตรูใกล้ตัว',
        cooldown: 9.5,
        manaCost: 44,
        color: '#60a5fa',
        shortTag: 'ปัดป้อง',
      },
      e: {
        key: 'e',
        name: 'พายุคมดาบ',
        description: 'ฟันหมุนรอบตัวเป็นวง AOE ดึงศัตรูเข้าหาตัวเล็กน้อยพร้อมคลื่นดาบพลังงาน',
        cooldown: 7.5,
        manaCost: 48,
        color: '#38bdf8',
        shortTag: 'AOE หมุน',
      },
      r: {
        key: 'r',
        name: 'ดาบผ่ามิติ',
        description: 'พุ่งผ่าแนวศัตรูอย่างรวดเร็ว ทิ้งรอยแยกพลังงานบนพื้นก่อนระเบิดคลื่นกระแทกสองชั้น',
        cooldown: 32,
        manaCost: 85,
        color: '#93c5fd',
        shortTag: 'Ultimate',
      },
    },
  },
};

export const HERO_LIST: HeroDefinition[] = [HEROES.gunner, HEROES.mage, HEROES.tank, HEROES.wisp, HEROES.blade];

export const SHOP_ITEMS: ItemDefinition[] = [
  {
    id: 'iron_blade',
    name: 'ดาบเหล็กกล้า',
    category: 'attack',
    cost: 450,
    description: 'พลังโจมตี +22',
    color: '#f97316',
    stats: { damage: 22 },
  },
  {
    id: 'swift_boots',
    name: 'รองเท้าลมกรด',
    category: 'utility',
    cost: 500,
    description: 'ความเร็วเคลื่อนที่ +3.0 · เร่งยิง +10%',
    color: '#38bdf8',
    stats: { moveSpeed: 3.0, attackSpeed: 0.1 },
  },
  {
    id: 'steel_armor',
    name: 'เกราะเหล็กเสริม',
    category: 'defense',
    cost: 600,
    description: 'เกราะ +24 · HP สูงสุด +160',
    color: '#94a3b8',
    stats: { armor: 24, maxHp: 160 },
  },
  {
    id: 'vital_ring',
    name: 'แหวนฟื้นพลัง',
    category: 'defense',
    cost: 550,
    description: 'ฟื้นฟู HP +12/วิ · HP +140 · ดูดเลือด 6%',
    color: '#10b981',
    stats: { hpRegen: 12, maxHp: 140, lifesteal: 0.06 },
  },
  {
    id: 'mana_tome',
    name: 'ตำรามานา',
    category: 'magic',
    cost: 550,
    description: 'พลังเวทย์ +30 · มานา +200 · ลดคูลดาวน์ 10%',
    color: '#6366f1',
    stats: { abilityPower: 30, maxMana: 200, cdr: 0.1 },
  },
  {
    id: 'reaper_bow',
    name: 'คันธนูวายุ',
    category: 'attack',
    cost: 950,
    description: 'พลังโจมตี +28 · ความเร็วโจมตี +30% · คริ +15%',
    color: '#fbbf24',
    stats: { damage: 28, attackSpeed: 0.3, critChance: 0.15 },
  },
  {
    id: 'titan_heart',
    name: 'หัวใจไททัน',
    category: 'defense',
    cost: 1200,
    description: 'HP +480 · เกราะ +28 · ฟื้นฟู HP +18/วิ',
    color: '#22c55e',
    stats: { maxHp: 480, armor: 28, hpRegen: 18 },
  },
  {
    id: 'archmage_staff',
    name: 'คทามหาเวทย์',
    category: 'magic',
    cost: 1300,
    description: 'พลังเวทย์ +82 · มานา +280 · ลดคูลดาวน์ 15%',
    color: '#a855f7',
    stats: { abilityPower: 82, maxMana: 280, cdr: 0.15 },
  },
  {
    id: 'blood_edge',
    name: 'ดาบดูดวิญญาณ',
    category: 'attack',
    cost: 1350,
    description: 'พลังโจมตี +56 · ดูดเลือด 15% · คริ +20%',
    color: '#ef4444',
    stats: { damage: 56, lifesteal: 0.15, critChance: 0.2 },
  },
  {
    id: 'chrono_core',
    name: 'แกนกาลเวลา',
    category: 'utility',
    cost: 1100,
    description: 'ลดคูลดาวน์ 20% · ความเร็ว +2.0 · HP +220 · มานา +180',
    color: '#06b6d4',
    stats: { cdr: 0.2, moveSpeed: 2.0, maxHp: 220, maxMana: 180 },
  },
];

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  { label: string; desc: string; damageMult: number; hpMult: number; aimSpread: number; skillRate: number }
> = {
  easy: {
    label: 'ง่าย',
    desc: 'เหมาะสำหรับมือใหม่ บอทตอบสนองช้าลง',
    damageMult: 0.78,
    hpMult: 0.88,
    aimSpread: 0.14,
    skillRate: 0.35,
  },
  medium: {
    label: 'ปานกลาง',
    desc: 'สมดุล ต่อสู้สนุกทั้ง 3 เลน',
    damageMult: 1.0,
    hpMult: 1.0,
    aimSpread: 0.08,
    skillRate: 0.65,
  },
  hard: {
    label: 'ยาก',
    desc: 'บอทแม่นยำ ใช้สกิลเก่ง และดันเลนดุดัน',
    damageMult: 1.18,
    hpMult: 1.14,
    aimSpread: 0.04,
    skillRate: 0.92,
  },
};

export function expRequiredForLevel(level: number): number {
  return Math.round(140 + (level - 1) * 95 + Math.pow(level - 1, 1.35) * 18);
}

export function respawnTimeForLevel(level: number): number {
  return Math.min(30, Math.max(5, Math.round(5 + (level - 1) * 1.75)));
}

export const BOT_NAMES_BLUE = ['วายุ', 'คีรี', 'ธันวา', 'ศิลา'];
export const BOT_NAMES_RED = ['อัคคี', 'ทมิฬ', 'ราเชน', 'สายฟ้า', 'วาริน'];

export function getHeroById(id: HeroId): HeroDefinition {
  return HEROES[id];
}

export function getItemById(id: string): ItemDefinition | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}
