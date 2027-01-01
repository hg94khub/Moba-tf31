import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  BARON_BUFF_DURATION,
  BARON_PIT_POS,
  BLUE_BASE,
  BLUE_BUFF_DURATION,
  BLUE_NEXUS_POS,
  BOSS_PIT_RADIUS,
  BOT_NAMES_BLUE,
  BOT_NAMES_RED,
  DIFFICULTY_CONFIG,
  DRAGON_BUFF_DURATION,
  DRAGON_PIT_POS,
  FIRST_WAVE_DELAY,
  FOUNTAIN_RADIUS,
  HERO_RADIUS,
  HEROES,
  JUNGLE_CAMPS,
  JUNGLE_OBSTACLES,
  LANE_COORD,
  LANE_WAYPOINTS,
  MAP_HALF,
  MAX_LEVEL,
  MINION_RADIUS,
  MINION_WAVE_INTERVAL,
  NEXUS_RADIUS,
  RECALL_DURATION,
  RED_BASE,
  RED_BUFF_DURATION,
  RED_NEXUS_POS,
  SHOP_ITEMS,
  TOWER_PLACEMENTS,
  TOWER_RADIUS,
  TOWER_RANGE,
  expRequiredForLevel,
  getItemById,
  respawnTimeForLevel,
  type JungleCampDef,
} from './constants';
import {
  createHeroModel,
  createJungleMonsterModel,
  createMinionModel,
  createNexusModel,
  createTowerModel,
  createViewModel,
  createWispDroneModel,
  type HeroModelRefs,
  type NexusModelRefs,
  type TowerModelRefs,
  type WispDroneModelRefs,
} from './models';
import {
  createHeroAnimState,
  triggerHeroAction,
  triggerHitRecoil,
  updateHeroLocomotionAndAction,
  updateViewModelMotion,
  type HeroAnimState,
} from './heroAnimator';
import { applySkinToHeroModel, getSkinById, getSkinVfxColors, type SkinVfxColors } from './skins';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import { getTowerBlockerTier, isNexusVulnerable, isTowerVulnerable } from './towerProtection';
import {
  computeLeashRingOpacity,
  computeRayBlockedLength,
  isOutsideLeashRange,
  pointHitsSolidObstacle,
  resolveCircleAgainstObstacles,
  segmentHitsSolidObstacle,
  type AabbObstacle,
  type CylinderObstacle,
} from './mapCollision';
import type {
  BotState,
  CameraMode,
  Difficulty,
  EventBanner,
  FloatingDamage,
  GamePhase,
  HeroId,
  HudSnapshot,
  JungleCampKind,
  LaneId,
  MinimapEntity,
  MinimapVisionCircle,
  ProjectedBar,
  ScoreboardEntry,
  SkillKey,
  Team,
  Vec2,
} from './types';

interface HeroEntity {
  id: string;
  name: string;
  team: Team;
  heroId: HeroId;
  skinId: string;
  isPlayer: boolean;
  lane: LaneId;
  waypointIndex: number;
  botState: BotState;
  botDecisionTimer: number;
  botStrafeDir: number;

  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  dashVel: THREE.Vector3;
  dashTimer: number;
  speedBuffTimer: number;
  slowTimer: number;
  stunTimer: number;
  shield: number;
  shieldTimer: number;

  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  level: number;
  exp: number;
  gold: number;
  skillPoints: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  alive: boolean;
  respawnTimer: number;
  recallTimer: number;

  attackCooldown: number;
  rmbCooldown: number;
  skills: Record<SkillKey, { level: number; cd: number; maxCd: number }>;
  items: string[];
  recentAttackers: Map<string, number>;
  lastHitTime: number;
  walkPhase: number;
  walkBlend: number;
  moveVelX: number;
  moveVelZ: number;
  isMoving: boolean;
  swingAnim: number;
  spree: number;

  cloakTimer: number;
  cloakCanRevive: boolean;
  cloakedVisualState: 'none' | 'ally' | 'enemyHidden';
  corrodeTimer: number;
  corrodeTickTimer: number;
  corrodeAttackerId: string;
  corrodeTeam: Team;
  corrodeDps: number;
  lastDeathPos: THREE.Vector3 | null;
  reviveBeacon: THREE.Group | null;
  bladeCombo?: number;
  bladeSpinTimer?: number;
  blueBuffTimer: number;
  redBuffTimer: number;
  dragonBuffTimer: number;
  baronBuffTimer: number;

  anim: HeroAnimState;
  model: HeroModelRefs | null;
}

interface MinionEntity {
  id: string;
  team: Team;
  lane: LaneId;
  ranged: boolean;
  waypointIndex: number;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  moveSpeed: number;
  alive: boolean;
  slowTimer: number;
  stunTimer: number;
  mesh: THREE.Group;
}

interface TowerEntity {
  id: string;
  team: Team;
  lane: LaneId;
  tier: 1 | 2 | 3;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  alive: boolean;
  targetId: string | null;
  refs: TowerModelRefs;
}

interface NexusEntity {
  id: string;
  team: Team;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  refs: NexusModelRefs;
}

interface JungleMonsterEntity {
  id: string;
  campId: string;
  name: string;
  kind: JungleCampKind;
  def: JungleCampDef;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  aggroTargetId: string | null;
  resetting: boolean;
  attackCooldown: number;
  slowTimer: number;
  stunTimer: number;
  baseY: number;
  mesh: THREE.Group;
}

interface ProjectileEntity {
  team: Team;
  ownerId: string;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  isMagic: boolean;
  aoeRadius: number;
  slowDuration: number;
  life: number;
  homingTargetId?: string;
  homingKind?: 'hero' | 'minion';
  isCrit?: boolean;
  color: number;
  canHealAllies?: boolean;
  healAmount?: number;
  hasteOnHeal?: boolean;
  corrodeDuration?: number;
  corrodeDps?: number;
  vfxStyle?: 'default' | 'mage_rmb' | 'gunner_bullet' | 'gunner_q' | 'mage_e' | 'wisp_dart' | 'tank_wave';
  vfxColors?: SkinVfxColors;
  vfxTimer?: number;
  mesh: THREE.Object3D;
}

interface WispDroneEntity {
  id: string;
  team: Team;
  ownerId: string;
  targetAllyId: string;
  pos: THREE.Vector3;
  remaining: number;
  healTickTimer: number;
  healAmount: number;
  visionRadius: number;
  orbitAngle: number;
  vfxColors?: SkinVfxColors;
  refs: WispDroneModelRefs;
  visionRing: THREE.Group;
  scanSweep: THREE.Mesh;
  tetherLines: THREE.Line[];
}

interface ParticleEntity {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
  mesh: THREE.Object3D;
  mat: THREE.Material;
  isSprite?: boolean;
  spin?: number;
  targetPos?: THREE.Vector3;
  startPos?: THREE.Vector3;
  arcHeight?: number;
}

interface EffectMeshEntity {
  mesh: THREE.Object3D;
  life: number;
  maxLife: number;
  onUpdate?: (t: number, mesh: THREE.Object3D) => void;
}

interface HazardZone {
  team: Team;
  ownerId: string;
  pos: THREE.Vector3;
  radius: number;
  remaining: number;
  tickTimer: number;
  damagePerTick: number;
  slowDuration: number;
  kind: 'lightning' | 'fire';
  vfxColors?: SkinVfxColors;
  mesh: THREE.Object3D;
  outerRing?: THREE.Mesh;
}

interface WorldIceWall {
  mesh: THREE.Object3D;
  obstacle: AabbObstacle;
  remaining: number;
  age: number;
  center: THREE.Vector3;
  vfxColors?: SkinVfxColors;
}

interface FloatingWorldNumber {
  id: number;
  pos: THREE.Vector3;
  text: string;
  color: string;
  crit: boolean;
  life: number;
}

// Reusable scratch vectors to avoid GC inside loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _fwd = new THREE.Vector3(0, 0, 1);

function createGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.25)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRuneCircleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    ctx.translate(c, c);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';

    // Outer glow aura
    const aura = ctx.createRadialGradient(0, 0, c * 0.5, 0, 0, c);
    aura.addColorStop(0, 'rgba(255,255,255,0.02)');
    aura.addColorStop(0.75, 'rgba(255,255,255,0.16)');
    aura.addColorStop(0.92, 'rgba(255,255,255,0.35)');
    aura.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, c, 0, Math.PI * 2);
    ctx.fill();

    // Concentric rings
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, c * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, c * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, c * 0.48, 0, Math.PI * 2);
    ctx.stroke();

    // 6-pointed arcane star
    ctx.lineWidth = 2.5;
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i * Math.PI * 2) / 3 + (s * Math.PI) / 3;
        const x = Math.cos(a) * c * 0.78;
        const y = Math.sin(a) * c * 0.78;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Rune glyph ticks around outer ring band
    ctx.lineWidth = 2.5;
    const glyphCount = 18;
    for (let i = 0; i < glyphCount; i++) {
      const a = (i * Math.PI * 2) / glyphCount;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(c * 0.81, -4);
      ctx.lineTo(c * 0.89, 0);
      ctx.lineTo(c * 0.81, 4);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(c * 0.85, -6);
        ctx.lineTo(c * 0.85, 6);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHexShieldTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 2.4;
    const r = 20;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row <= Math.ceil(size / dy) + 1; row++) {
      for (let col = -1; col <= Math.ceil(size / dx) + 1; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const x = cx + Math.cos(a) * (r - 1.5);
          const y = cy + Math.sin(a) * (r - 1.5);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        if ((row + col) % 3 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGroundCrackTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    ctx.translate(c, c);

    // Subtle darkened crater fade
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, c * 0.92);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.65)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, c * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Jagged fissures radiating outward
    const spokes = 11;
    for (let i = 0; i < spokes; i++) {
      const baseAngle = (i * Math.PI * 2) / spokes + (i % 3) * 0.14;
      let px = Math.cos(baseAngle) * 8;
      let py = Math.sin(baseAngle) * 8;
      const lenSteps = 5;
      const maxLen = c * (0.62 + (i % 4) * 0.08);
      // Outer faint glow rim
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      const pts: Array<[number, number]> = [[px, py]];
      for (let s = 1; s <= lenSteps; s++) {
        const d = (maxLen * s) / lenSteps;
        const jitter = ((s + i) % 2 === 0 ? 1 : -1) * 0.11;
        px = Math.cos(baseAngle + jitter) * d;
        py = Math.sin(baseAngle + jitter) * d;
        pts.push([px, py]);
        ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Inner dark crack core
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      // Small branch fork
      if (i % 2 === 0 && pts[2]) {
        const [bx, by] = pts[2];
        const fa = baseAngle + (i % 4 === 0 ? 0.45 : -0.45);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(fa) * 28, by + Math.sin(fa) * 28);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScorchTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
    grad.addColorStop(0.0, 'rgba(12, 10, 9, 0.9)');
    grad.addColorStop(0.32, 'rgba(28, 16, 10, 0.72)');
    grad.addColorStop(0.6, 'rgba(234, 88, 12, 0.35)');
    grad.addColorStop(0.82, 'rgba(249, 115, 22, 0.12)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadarSweepTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    ctx.translate(c, c);
    // Dashed outer ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, c * 0.96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Mid subtle ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, c * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    // Sweeping radar wedge gradient (60 deg)
    const steps = 28;
    const maxA = Math.PI * 0.48;
    for (let i = 0; i < steps; i++) {
      const a0 = -maxA + (i / steps) * maxA;
      const a1 = -maxA + ((i + 1.2) / steps) * maxA;
      const alpha = Math.pow(i / steps, 2.1) * 0.48;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, c * 0.95, a0, a1);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp leading scan edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(c * 0.95, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Square radial energy-crescent texture aligned to Three.js RingGeometry planar UVs
 * (inner edge around r=0.44, razor-bright peak at r=0.88, soft outer taper to r=1.0).
 */
function createSlashArcTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const rad = ctx.createRadialGradient(c, c, c * 0.42, c, c, c);
    rad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    rad.addColorStop(0.32, 'rgba(255, 255, 255, 0.22)');
    rad.addColorStop(0.68, 'rgba(255, 255, 255, 0.72)');
    rad.addColorStop(0.84, 'rgba(255, 255, 255, 1.0)');
    rad.addColorStop(0.95, 'rgba(255, 255, 255, 0.38)');
    rad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);

    // Subtle radial speed-streaks for dynamic anime/MOBA blade motion
    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2;
      const alpha = 0.06 + ((i * 7) % 5) * 0.025;
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * c * 0.56, Math.sin(ang) * c * 0.56);
      ctx.lineTo(Math.cos(ang) * c * 0.96, Math.sin(ang) * c * 0.96);
      ctx.stroke();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp 4-point star flare + bloom sprite for muzzle flashes, railguns & spell impacts. */
function createSparkFlareTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const bloom = ctx.createRadialGradient(c, c, 0, c, c, c * 0.72);
    bloom.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    bloom.addColorStop(0.24, 'rgba(255, 255, 255, 0.72)');
    bloom.addColorStop(0.62, 'rgba(255, 255, 255, 0.14)');
    bloom.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    for (let axis = 0; axis < 2; axis++) {
      ctx.rotate(axis === 0 ? 0 : Math.PI / 2);
      const beam = ctx.createLinearGradient(-c, 0, c, 0);
      beam.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
      beam.addColorStop(0.38, 'rgba(255, 255, 255, 0.65)');
      beam.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
      beam.addColorStop(0.62, 'rgba(255, 255, 255, 0.65)');
      beam.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-c * 0.96, 0);
      ctx.quadraticCurveTo(0, -5.5, c * 0.96, 0);
      ctx.quadraticCurveTo(0, 5.5, -c * 0.96, 0);
      ctx.fill();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Unit-radius curved blade crescent in the XY plane that tapers smoothly to needle points
 * at both tips while keeping planar circular UVs aligned with createSlashArcTexture().
 */
function createTaperedCrescentGeo(
  innerR: number,
  outerR: number,
  arcAngle: number,
  centerAngle: number,
  segments = 32,
  taperPow = 0.72
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];
  const spineR = THREE.MathUtils.lerp(outerR, innerR, 0.14);

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const ang = centerAngle + (u - 0.5) * arcAngle;
    const taper = Math.pow(Math.sin(u * Math.PI), taperPow);
    const rIn = THREE.MathUtils.lerp(spineR, innerR, taper);
    const rOut = THREE.MathUtils.lerp(spineR, outerR, taper);
    const c = Math.cos(ang);
    const s = Math.sin(ang);

    const vIn = i * 2;
    const vOut = i * 2 + 1;

    positions[vIn * 3] = c * rIn;
    positions[vIn * 3 + 1] = s * rIn;
    positions[vIn * 3 + 2] = 0;

    positions[vOut * 3] = c * rOut;
    positions[vOut * 3 + 1] = s * rOut;
    positions[vOut * 3 + 2] = 0;

    uvs[vIn * 2] = (c * rIn / outerR + 1) * 0.5;
    uvs[vIn * 2 + 1] = (s * rIn / outerR + 1) * 0.5;

    uvs[vOut * 2] = (c * rOut / outerR + 1) * 0.5;
    uvs[vOut * 2 + 1] = (s * rOut / outerR + 1) * 0.5;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const d = a + 2;
      const e = a + 3;
      indices.push(a, b, d, b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export class MobaGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  public audio = new GameAudio();

  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private hudTimer = 0;
  private elapsed = 0;

  // Groups for easy cleanup on match restart
  private staticGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private towerLine: THREE.Line;

  // Reusable VFX geometries & soft radial bloom sprite texture
  private particleGeo = new THREE.SphereGeometry(0.18, 10, 8);
  private projSphereGeo = new THREE.SphereGeometry(0.26, 14, 10);
  private projTailGeo = (() => {
    const g = new THREE.ConeGeometry(0.22, 1.9, 12, 1, true);
    g.rotateX(-Math.PI / 2); // cone tip points toward -Z (behind velocity +Z)
    g.translate(0, 0, -0.95);
    return g;
  })();
  private ringOuterGeo = new THREE.RingGeometry(0.68, 0.94, 48);
  private runeRingGeo = new THREE.RingGeometry(0.86, 1.0, 48);
  private ringDiscGeo = new THREE.CircleGeometry(0.92, 48);
  private decalPlaneGeo = (() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  private shardGeo = (() => {
    const g = new THREE.OctahedronGeometry(0.2, 0);
    g.scale(0.55, 1.9, 0.55);
    return g;
  })();
  private casingGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8);
  private iceCrystalGeo = new THREE.CylinderGeometry(0.22, 0.62, 1.0, 5);
  private pillarGeo = new THREE.CylinderGeometry(0.72, 0.96, 1.0, 24, 1, true);
  private beamCylGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 14, 1, false);
  private slashCrescentGeo = createTaperedCrescentGeo(0.42, 1.0, Math.PI * 0.88, Math.PI * 0.5, 32, 0.72);
  private slashRimGeo = createTaperedCrescentGeo(0.82, 1.0, Math.PI * 0.78, Math.PI * 0.5, 32, 0.82);
  private cycloneCrescentAGeo = createTaperedCrescentGeo(0.42, 1.0, Math.PI * 1.02, 0, 36, 0.68);
  private cycloneCrescentBGeo = createTaperedCrescentGeo(0.52, 0.98, Math.PI * 1.02, Math.PI, 36, 0.68);
  private waveCrescentGeo = createTaperedCrescentGeo(0.36, 1.0, Math.PI * 0.88, -Math.PI * 0.5, 28, 0.72);
  private waveRimGeo = createTaperedCrescentGeo(0.78, 1.02, Math.PI * 0.78, -Math.PI * 0.5, 28, 0.82);
  private glowTex = createGlowTexture();
  private runeTex = createRuneCircleTexture();
  private hexShieldTex = createHexShieldTexture();
  private crackTex = createGroundCrackTexture();
  private scorchTex = createScorchTexture();
  private radarTex = createRadarSweepTexture();
  private slashTex = createSlashArcTexture();
  private sparkTex = createSparkFlareTexture();
  private whiteCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private brassCasingMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.25 });

  // World state
  private phase: GamePhase = 'menu';
  private winner: Team | null = null;
  private selectedHero: HeroId = 'gunner';
  private selectedSkinId = 'default';
  private difficulty: Difficulty = 'medium';
  private matchTime = 0;
  private waveTimer = FIRST_WAVE_DELAY;
  private firstBloodDone = false;
  private blueKills = 0;
  private redKills = 0;
  private nextId = 1;
  private nextBannerId = 1;
  private nextDmgId = 1;

  private obstacles: AabbObstacle[] = [];
  private cylinderObstacles: CylinderObstacle[] = [];
  private campLeashRings = new Map<
    string,
    {
      ring: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      fill: THREE.Mesh;
      fillMat: THREE.MeshBasicMaterial;
      def: JungleCampDef;
      baseColor: number;
    }
  >();
  private heroes: HeroEntity[] = [];
  private minions: MinionEntity[] = [];
  private towers: TowerEntity[] = [];
  private nexuses: Record<Team, NexusEntity> | null = null;
  private monsters: JungleMonsterEntity[] = [];
  private campRespawnTimers = new Map<string, number>();
  private towerShieldPulse = new Map<string, number>();
  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleEntity[] = [];
  private effects: EffectMeshEntity[] = [];
  private hazards: HazardZone[] = [];
  private iceWalls: WorldIceWall[] = [];
  private drones: WispDroneEntity[] = [];
  private floatingNumbers: FloatingWorldNumber[] = [];
  private fountainRings: THREE.Mesh[] = [];

  private eventBanner: EventBanner | null = null;
  private eventBannerTimer = 0;
  private killFeed: Array<{ id: number; text: string; team: Team; life: number }> = [];

  // Input state
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private pointerLocked = false;
  private lastPointerLockExit = 0;
  private fallbackDrag = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private shopOpen = false;
  private scoreboardOpen = false;
  private layoutEditorOpen = false;
  private touchMode = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFire = false;
  private touchSecondary = false;
  private touchSprint = false;

  // Player feedback
  private damageFlash = 0;
  private healFlash = 0;
  private hitMarkerTick = 0;
  private hitMarkerKill = false;
  private screenShake = 0;
  private cameraMode: CameraMode = 'third';
  private viewModelAnchor = new THREE.Group();
  private currentViewModel: THREE.Group | null = null;
  private tpDistance = 8.4;
  private currentTpDist = 8.4;
  private spectateIdx = 0;
  private passiveGoldTimer = 0;
  private recallSoundTimer = 0;

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bc4e2);
    this.scene.fog = new THREE.FogExp2(0x9bc4e2, 0.0033);

    // Environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      72,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.15,
      560
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.add(this.viewModelAnchor);
    this.viewModelAnchor.visible = false;
    this.scene.add(this.camera);

    // Textures
    this.textures = createProceduralTextures(this.renderer);

    // Lights
    this.setupLighting();

    // Static map geometry
    this.scene.add(this.staticGroup);
    this.scene.add(this.dynamicGroup);
    this.buildMap();

    // Tower warning laser line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.towerLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.9 })
    );
    this.towerLine.visible = false;
    this.scene.add(this.towerLine);

    // Pre-build a preview set of towers & nexus for the animated menu camera
    this.buildStructures();

    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();

    // Start render loop
    this.lastTime = performance.now();
    this.loop(this.lastTime);
    this.emitSnapshot();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xbbe1ff, 0x3b4d32, 0.9);
    hemi.position.set(0, 80, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sun.position.set(88, 145, 68);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    const d = 178;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 15;
    sun.shadow.camera.far = 390;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rim.position.set(-90, 62, -78);
    this.scene.add(rim);
  }

  private buildMap(): void {
    this.cylinderObstacles = [];
    this.campLeashRings.clear();

    // Ground plane extending well past expanded playable arena
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.grass,
      roughness: 0.94,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(620, 620), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.staticGroup.add(ground);

    // Stone lane paths (raised +0.03 to avoid Z-fighting)
    const laneMat = new THREE.MeshStandardMaterial({
      map: this.textures.laneStone,
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const laneWidth = 15.5;
    const addLaneSegment = (x1: number, z1: number, x2: number, z2: number, width = laneWidth) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz) + width * 0.48;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, len), laneMat);
      mesh.position.set((x1 + x2) * 0.5, 0.03, (z1 + z2) * 0.5);
      mesh.rotation.y = Math.atan2(dx, dz);
      mesh.receiveShadow = true;
      this.staticGroup.add(mesh);
    };

    const lc = LANE_COORD;
    const end = 110;
    // Top lane (Blue -> Top-Left -> Red)
    addLaneSegment(-lc, end, -lc, -lc);
    addLaneSegment(-lc, -lc, end, -lc);
    // Bot lane (Blue -> Bot-Right -> Red)
    addLaneSegment(-end, lc, lc, lc);
    addLaneSegment(lc, lc, lc, -end);
    // Mid lane (diagonal)
    addLaneSegment(-end, end, end, -end, 16.5);

    // Diagonal River crossing Mid (from -X,-Z to +X,+Z connecting Dragon Pit & Baron Pit)
    const riverMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.river,
      roughness: 0.16,
      metalness: 0.14,
      transparent: true,
      opacity: 0.86,
      color: 0x38bdf8,
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(21, 325), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = Math.PI / 4;
    river.position.set(0, 0.015, 0);
    river.receiveShadow = true;
    this.staticGroup.add(river);

    // Mid stone bridge over river
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xcbc5b9, roughness: 0.76, metalness: 0.08 });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(20, 0.34, 27), bridgeMat);
    bridge.position.set(0, 0.12, 0);
    bridge.rotation.y = -Math.PI / 4;
    bridge.receiveShadow = true;
    this.staticGroup.add(bridge);

    // Side parapet rails along Mid bridge (+ solid cylinder colliders along rail centerline)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x8b8679, roughness: 0.72, metalness: 0.12 });
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 25), railMat);
      const offset = s * 9.5;
      const cx = offset * Math.SQRT1_2;
      const cz = offset * Math.SQRT1_2;
      rail.position.set(cx, 0.62, cz);
      rail.rotation.y = -Math.PI / 4;
      rail.castShadow = true;
      this.staticGroup.add(rail);
      for (let t = -12; t <= 12; t += 2.4) {
        this.cylinderObstacles.push({
          x: cx - t * Math.SQRT1_2,
          z: cz + t * Math.SQRT1_2,
          radius: 0.85,
          height: 1.6,
        });
      }
    }

    // Epic Boss Pits along the river (Dragon Pit upper-left, Baron Pit lower-right)
    const rockMat = new THREE.MeshStandardMaterial({
      map: this.textures.rock,
      roughness: 0.9,
      metalness: 0.08,
    });
    const buildBossPit = (pos: Vec2, color: number, isBaron: boolean) => {
      const pitFloor = new THREE.Mesh(
        new THREE.CircleGeometry(BOSS_PIT_RADIUS - 1.5, 32),
        new THREE.MeshStandardMaterial({
          color: isBaron ? 0x1e1b33 : 0x1e3a4a,
          roughness: 0.68,
          metalness: 0.18,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      pitFloor.rotation.x = -Math.PI / 2;
      pitFloor.position.set(pos.x, 0.04, pos.z);
      pitFloor.receiveShadow = true;
      this.staticGroup.add(pitFloor);

      const runeRing = new THREE.Mesh(
        new THREE.RingGeometry(BOSS_PIT_RADIUS * 0.56, BOSS_PIT_RADIUS * 0.63, 40),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      runeRing.rotation.x = -Math.PI / 2;
      runeRing.position.set(pos.x, 0.08, pos.z);
      this.staticGroup.add(runeRing);
      this.fountainRings.push(runeRing);

      // Decorative rock pillars framing the outer rim of the pit (leaving river entrance open) + cylinder colliders
      const faceAngle = isBaron ? Math.atan2(-1, -1) : Math.atan2(1, 1);
      for (let i = 0; i < 9; i++) {
        const arc = faceAngle + Math.PI * 0.52 + (i / 8) * Math.PI * 0.96;
        const r = BOSS_PIT_RADIUS + 0.6;
        const h = 4.2 + Math.sin(i * 1.4) * 1.4;
        const bx = pos.x + Math.cos(arc) * r;
        const bz = pos.z + Math.sin(arc) * r;
        const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(3.1, 0), rockMat);
        boulder.position.set(bx, h * 0.42, bz);
        boulder.scale.set(1.15, h * 0.34, 1.0);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        this.staticGroup.add(boulder);
        this.cylinderObstacles.push({
          x: bx,
          z: bz,
          radius: 3.45,
          height: Math.max(4.5, h * 0.34 * 3.1 + 1.2),
        });
      }
    };
    buildBossPit(DRAGON_PIT_POS, 0xfbbf24, false);
    buildBossPit(BARON_PIT_POS, 0xa855f7, true);

    // Subtle camp spawn rings + translucent Monster Leash Range boundaries for every jungle camp & boss pit
    for (const camp of JUNGLE_CAMPS) {
      const baseColor =
        camp.kind === 'blue_buff'
          ? 0x38bdf8
          : camp.kind === 'red_buff'
            ? 0xf97316
            : camp.kind === 'dragon'
              ? 0xfbbf24
              : camp.kind === 'baron'
                ? 0xa855f7
                : 0xa3e635;

      if (camp.kind !== 'dragon' && camp.kind !== 'baron') {
        const spawnRing = new THREE.Mesh(
          new THREE.RingGeometry(camp.kind === 'creep' ? 3.2 : 3.8, camp.kind === 'creep' ? 3.65 : 4.35, 28),
          new THREE.MeshBasicMaterial({ color: baseColor, side: THREE.DoubleSide, transparent: true, opacity: 0.42, depthWrite: false })
        );
        spawnRing.rotation.x = -Math.PI / 2;
        spawnRing.position.set(camp.x, 0.06, camp.z);
        this.staticGroup.add(spawnRing);
      }

      const leashFillMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.02,
        depthWrite: false,
      });
      const leashFill = new THREE.Mesh(new THREE.CircleGeometry(camp.leashRadius, 48), leashFillMat);
      leashFill.rotation.x = -Math.PI / 2;
      leashFill.position.set(camp.x, 0.055, camp.z);
      this.staticGroup.add(leashFill);

      const leashRingMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const leashRing = new THREE.Mesh(
        new THREE.RingGeometry(camp.leashRadius - 0.42, camp.leashRadius, 56),
        leashRingMat
      );
      leashRing.rotation.x = -Math.PI / 2;
      leashRing.position.set(camp.x, 0.075, camp.z);
      this.staticGroup.add(leashRing);

      this.campLeashRings.set(camp.id, {
        ring: leashRing,
        mat: leashRingMat,
        fill: leashFill,
        fillMat: leashFillMat,
        def: camp,
        baseColor,
      });
    }

    // Base plazas & Healing Fountains (Blue stone/crystal vs Red volcanic basalt/lava)
    const bluePlazaMat = new THREE.MeshStandardMaterial({
      map: this.textures.baseTile,
      roughness: 0.62,
      metalness: 0.22,
    });
    const redPlazaMat = new THREE.MeshStandardMaterial({
      map: this.textures.redBaseTile,
      roughness: 0.68,
      metalness: 0.26,
      emissive: 0x450a0a,
      emissiveIntensity: 0.35,
    });
    const buildBase = (pos: Vec2, team: Team) => {
      const color = team === 'blue' ? 0x38bdf8 : 0xf97316;
      const darkColor = team === 'blue' ? 0x1d4ed8 : 0xb91c1c;
      const cx = team === 'blue' ? -108 : 108;
      const cz = team === 'blue' ? 108 : -108;

      const plaza = new THREE.Mesh(
        new THREE.CylinderGeometry(38, 41, 0.28, 28),
        team === 'blue' ? bluePlazaMat : redPlazaMat
      );
      plaza.position.set(cx, 0.08, cz);
      plaza.receiveShadow = true;
      this.staticGroup.add(plaza);

      // Decorative corner bastion crystal pillars around each base perimeter
      const pillarMat = new THREE.MeshStandardMaterial({
        color: team === 'blue' ? 0xcbd5e1 : 0x272121,
        roughness: 0.5,
        metalness: 0.35,
      });
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color,
        emissive: darkColor,
        emissiveIntensity: 1.5,
        roughness: 0.14,
        clearcoat: 1.0,
      });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.35;
        const px = cx + Math.cos(ang) * 41.5;
        const pz = cz + Math.sin(ang) * 41.5;
        if (Math.hypot(px, pz) < Math.hypot(cx, cz) - 6) continue; // Keep lane exits wide open
        if (Math.hypot(px - pos.x, pz - pos.z) < 24) continue; // Keep fountain & spawn camera clear
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 6.2, 6), pillarMat);
        pil.position.set(px, 3.1, pz);
        pil.castShadow = true;
        this.staticGroup.add(pil);
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), crystalMat);
        cap.position.set(px, 7.2, pz);
        cap.scale.set(0.85, 1.45, 0.85);
        this.staticGroup.add(cap);
        this.cylinderObstacles.push({
          x: px,
          z: pz,
          radius: 1.65,
          height: 8.2,
        });
      }

      // Fountain healing pad
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(FOUNTAIN_RADIUS, FOUNTAIN_RADIUS + 1.4, 0.36, 28),
        new THREE.MeshStandardMaterial({
          color: darkColor,
          emissive: color,
          emissiveIntensity: 0.38,
          roughness: 0.32,
          metalness: 0.45,
        })
      );
      pad.position.set(pos.x, 0.14, pos.z);
      pad.receiveShadow = true;
      this.staticGroup.add(pad);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(FOUNTAIN_RADIUS * 0.72, 0.26, 10, 36),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(pos.x, 0.44, pos.z);
      this.staticGroup.add(ring);
      this.fountainRings.push(ring);

      // Shop pedestal landmark inside base
      const shopBase = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 2.2, 1.1, 6),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.7 })
      );
      const sx = pos.x + (team === 'blue' ? 7 : -7);
      const sz = pos.z + (team === 'blue' ? 7 : -7);
      shopBase.position.set(sx, 0.55, sz);
      shopBase.castShadow = true;
      this.staticGroup.add(shopBase);
      const shopGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.05, 0),
        new THREE.MeshPhysicalMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.4, roughness: 0.12 })
      );
      shopGem.position.set(sx, 2.6, sz);
      this.staticGroup.add(shopGem);
      this.fountainRings.push(shopGem);
      this.cylinderObstacles.push({
        x: sx,
        z: sz,
        radius: 2.25,
        height: 3.4,
      });
    };
    buildBase(BLUE_BASE, 'blue');
    buildBase(RED_BASE, 'red');

    // Jungle obstacle ruins & rocks + collision AABBs
    const ruinMat = new THREE.MeshStandardMaterial({
      color: 0xbcb6a8,
      roughness: 0.78,
      metalness: 0.08,
    });
    this.obstacles = [];
    for (const obs of JUNGLE_OBSTACLES) {
      const geo = new THREE.BoxGeometry(obs.rx * 2, obs.h, obs.rz * 2);
      const mat = obs.kind === 'ruin' ? ruinMat : rockMat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(obs.x, obs.h * 0.5, obs.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.staticGroup.add(mesh);

      // Decorative cap / trim so obstacles read as composite ruins/boulders
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(obs.rx * 2.12, 0.75, obs.rz * 2.12),
        obs.kind === 'ruin'
          ? new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.4 })
          : new THREE.MeshStandardMaterial({ color: 0x4d6b47, roughness: 0.92 })
      );
      cap.position.set(obs.x, obs.h + 0.2, obs.z);
      cap.receiveShadow = true;
      this.staticGroup.add(cap);

      this.obstacles.push({
        minX: obs.x - obs.rx,
        maxX: obs.x + obs.rx,
        minZ: obs.z - obs.rz,
        maxZ: obs.z + obs.rz,
        height: obs.h,
      });
    }

    // Natural outdoor perimeter: Cliff ring + Instanced pine groves
    this.buildPerimeterFoliage(rockMat);
  }

  private buildPerimeterFoliage(rockMat: THREE.Material): void {
    const cliffPositions: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];
    const step = 22;
    const edge = MAP_HALF + 12;
    for (let i = -edge; i <= edge; i += step) {
      cliffPositions.push({ x: i, z: -edge, sx: 26, sy: 18 + Math.abs(Math.sin(i * 0.08)) * 12, sz: 16 });
      cliffPositions.push({ x: i, z: edge, sx: 26, sy: 18 + Math.abs(Math.cos(i * 0.08)) * 12, sz: 16 });
      cliffPositions.push({ x: -edge, z: i, sx: 16, sy: 18 + Math.abs(Math.cos(i * 0.09)) * 12, sz: 26 });
      cliffPositions.push({ x: edge, z: i, sx: 16, sy: 18 + Math.abs(Math.sin(i * 0.09)) * 12, sz: 26 });
    }
    const cliffGeo = new THREE.BoxGeometry(1, 1, 1);
    const cliffMesh = new THREE.InstancedMesh(cliffGeo, rockMat, cliffPositions.length);
    cliffMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    cliffPositions.forEach((c, i) => {
      dummy.position.set(c.x, c.sy * 0.5 - 1, c.z);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.rotation.y = (i % 5) * 0.12 - 0.24;
      dummy.updateMatrix();
      cliffMesh.setMatrixAt(i, dummy.matrix);
    });
    cliffMesh.computeBoundingSphere();
    this.staticGroup.add(cliffMesh);

    // Stylized pine trees scattered in jungle edges & outside perimeter
    const treeCoords: Array<{ x: number; z: number; s: number }> = [];
    const lc = LANE_COORD;
    const nearAnyLane = (x: number, z: number): boolean => {
      if (Math.abs(x + lc) < 13 && z > -(lc + 12) && z < lc + 8) return true;
      if (Math.abs(x - lc) < 13 && z > -(lc + 8) && z < lc + 12) return true;
      if (Math.abs(z + lc) < 13 && x > -(lc + 12) && x < lc + 8) return true;
      if (Math.abs(z - lc) < 13 && x > -(lc + 8) && x < lc + 12) return true;
      if (Math.abs(x + z) < 16.5) return true; // mid lane
      if (Math.hypot(x + 108, z - 108) < 48) return true; // blue base plaza
      if (Math.hypot(x - 108, z + 108) < 48) return true; // red base plaza
      if (Math.hypot(x - BLUE_BASE.x, z - BLUE_BASE.z) < 30) return true; // blue fountain & camera
      if (Math.hypot(x - RED_BASE.x, z - RED_BASE.z) < 30) return true; // red fountain & camera
      if (Math.abs(x - z) < 13.5) return true; // river channel
      if (Math.hypot(x - DRAGON_PIT_POS.x, z - DRAGON_PIT_POS.z) < BOSS_PIT_RADIUS + 4) return true;
      if (Math.hypot(x - BARON_PIT_POS.x, z - BARON_PIT_POS.z) < BOSS_PIT_RADIUS + 4) return true;
      for (const camp of JUNGLE_CAMPS) {
        if (Math.hypot(x - camp.x, z - camp.z) < 10) return true;
      }
      for (const o of JUNGLE_OBSTACLES) {
        if (Math.abs(x - o.x) < o.rx + 4.5 && Math.abs(z - o.z) < o.rz + 4.5) return true;
      }
      return false;
    };

    // Seeded pseudo-random for symmetrical clean groves
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 115; i++) {
      const x = -142 + rand() * 284;
      const z = -142 + rand() * 284;
      if (!nearAnyLane(x, z)) {
        const s = 0.9 + rand() * 0.5;
        treeCoords.push({ x, z, s });
        this.cylinderObstacles.push({
          x,
          z,
          radius: 0.9 * s,
          height: 6.5 * s,
        });
      }
    }
    // Outer ring trees placed cleanly outside the square cliff perimeter (never cutting corners)
    const outerOffset = edge + 14;
    const outerSpan = edge + 18;
    const perSide = 16;
    for (let i = 0; i < perSide; i++) {
      const t = -outerSpan + (i / (perSide - 1)) * (outerSpan * 2);
      const j = () => (rand() - 0.5) * 10;
      treeCoords.push({ x: t, z: -outerOffset - Math.abs(j()), s: 1.2 + rand() * 0.55 });
      treeCoords.push({ x: t, z: outerOffset + Math.abs(j()), s: 1.2 + rand() * 0.55 });
      treeCoords.push({ x: -outerOffset - Math.abs(j()), z: t, s: 1.2 + rand() * 0.55 });
      treeCoords.push({ x: outerOffset + Math.abs(j()), z: t, s: 1.2 + rand() * 0.55 });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
    const leavesGeo = new THREE.ConeGeometry(2.6, 7.2, 7);
    const leavesMat = new THREE.MeshStandardMaterial({ color: 0x2f5e39, roughness: 0.84 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const leaves = new THREE.InstancedMesh(leavesGeo, leavesMat, treeCoords.length);
    trunks.castShadow = !isSoftwareGl;
    leaves.castShadow = !isSoftwareGl;
    const tint = new THREE.Color();

    treeCoords.forEach((t, i) => {
      dummy.position.set(t.x, 1.6 * t.s, t.z);
      dummy.scale.setScalar(t.s);
      dummy.rotation.y = i * 0.7;
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 5.4 * t.s, t.z);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.32 + (rand() - 0.5) * 0.06, 0.34, 0.25 + rand() * 0.14);
      leaves.setColorAt(i, tint);
    });
    trunks.computeBoundingSphere();
    leaves.computeBoundingSphere();
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    this.staticGroup.add(trunks, leaves);
  }

  private clearDynamic(): void {
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
    this.obstacles = this.obstacles.filter((o) => !o.temp);
    this.heroes = [];
    this.minions = [];
    this.towers = [];
    this.nexuses = null;
    this.monsters = [];
    this.campRespawnTimers.clear();
    this.towerShieldPulse.clear();
    this.projectiles = [];
    this.particles = [];
    this.effects = [];
    this.hazards = [];
    this.iceWalls = [];
    this.drones = [];
    this.floatingNumbers = [];
    this.killFeed = [];
    this.towerLine.visible = false;
  }

  private buildStructures(): void {
    this.towers = [];
    for (const p of TOWER_PLACEMENTS) {
      const refs = createTowerModel(p.team);
      refs.group.position.set(p.x, 0, p.z);
      this.dynamicGroup.add(refs.group);
      const maxHp = p.tier === 1 ? 1900 : p.tier === 2 ? 2350 : 2800;
      this.towers.push({
        id: `tower_${p.team}_${p.lane}_${p.tier}`,
        team: p.team,
        lane: p.lane,
        tier: p.tier,
        pos: new THREE.Vector3(p.x, 0, p.z),
        hp: maxHp,
        maxHp,
        attackCooldown: 0,
        alive: true,
        targetId: null,
        refs,
      });
    }

    const blueRefs = createNexusModel('blue');
    blueRefs.group.position.set(BLUE_NEXUS_POS.x, 0, BLUE_NEXUS_POS.z);
    this.dynamicGroup.add(blueRefs.group);

    const redRefs = createNexusModel('red');
    redRefs.group.position.set(RED_NEXUS_POS.x, 0, RED_NEXUS_POS.z);
    this.dynamicGroup.add(redRefs.group);

    this.nexuses = {
      blue: {
        id: 'nexus_blue',
        team: 'blue',
        pos: new THREE.Vector3(BLUE_NEXUS_POS.x, 0, BLUE_NEXUS_POS.z),
        hp: 4500,
        maxHp: 4500,
        alive: true,
        refs: blueRefs,
      },
      red: {
        id: 'nexus_red',
        team: 'red',
        pos: new THREE.Vector3(RED_NEXUS_POS.x, 0, RED_NEXUS_POS.z),
        hp: 4500,
        maxHp: 4500,
        alive: true,
        refs: redRefs,
      },
    };
    this.syncStructureShields();
    this.spawnJungleCamps();
  }

  private syncStructureShields(): void {
    for (const t of this.towers) {
      const locked = t.alive && !isTowerVulnerable(t, this.towers);
      t.refs.shieldDome.visible = locked;
      t.refs.shieldRing.visible = locked;
    }
    if (this.nexuses) {
      for (const n of [this.nexuses.blue, this.nexuses.red]) {
        const locked = n.alive && !isNexusVulnerable(n.team, this.towers);
        n.refs.shieldDome.visible = locked;
        n.refs.shieldRing.visible = locked;
      }
    }
  }

  private spawnJungleCamp(def: JungleCampDef): void {
    const offsets =
      def.count === 2
        ? [
            { x: -1.9, z: 0.9 },
            { x: 1.9, z: -0.9 },
          ]
        : [{ x: 0, z: 0 }];
    for (let i = 0; i < offsets.length; i++) {
      const mesh = createJungleMonsterModel(def.kind, def.scale);
      const sx = def.x + offsets[i].x;
      const sz = def.z + offsets[i].z;
      const baseY = def.kind === 'dragon' ? 0.5 : 0;
      mesh.position.set(sx, baseY, sz);
      this.dynamicGroup.add(mesh);
      this.monsters.push({
        id: `mon_${def.id}_${i}_${this.nextId++}`,
        campId: def.id,
        name: def.name,
        kind: def.kind,
        def,
        homePos: new THREE.Vector3(sx, baseY, sz),
        pos: new THREE.Vector3(sx, baseY, sz),
        hp: def.maxHp,
        maxHp: def.maxHp,
        alive: true,
        aggroTargetId: null,
        resetting: false,
        attackCooldown: 0.4,
        slowTimer: 0,
        stunTimer: 0,
        baseY,
        mesh,
      });
    }
  }

  private spawnJungleCamps(): void {
    this.monsters = [];
    this.campRespawnTimers.clear();
    for (const def of JUNGLE_CAMPS) {
      this.spawnJungleCamp(def);
    }
  }

  public startGame(heroId: HeroId, difficulty: Difficulty, skinId = 'default'): void {
    this.audio.unlock();
    this.selectedHero = heroId;
    this.selectedSkinId = skinId;
    this.difficulty = difficulty;
    this.phase = 'playing';
    this.winner = null;
    this.matchTime = 0;
    this.waveTimer = FIRST_WAVE_DELAY;
    this.firstBloodDone = false;
    this.blueKills = 0;
    this.redKills = 0;
    this.damageFlash = 0;
    this.healFlash = 0;
    this.shopOpen = false;
    this.scoreboardOpen = false;
    this.layoutEditorOpen = false;
    this.resetTouchInputs();
    this.eventBanner = null;
    this.passiveGoldTimer = 0;

    this.clearDynamic();
    this.buildStructures();
    this.spawnHeroes(heroId);
    this.attachViewModel(heroId);
    this.syncCameraVisibility();

    this.pushBanner(
      'เริ่มการแข่งขัน!',
      this.touchMode
        ? 'ลากจอยซ้ายเพื่อเดิน · ลากฝั่งขวาเพื่อเล็ง · กดปุ่มยิงและสกิล'
        : 'ทำลาย Nexus ฝั่งตรงข้าม · กด V สลับมุมมองบุคคลที่ 1 / 3',
      'blue'
    );
    if (!this.touchMode) {
      this.requestPointerLock();
    }
    this.emitSnapshot();
  }

  public returnToMenu(): void {
    this.exitPointerLock();
    this.phase = 'menu';
    this.winner = null;
    this.shopOpen = false;
    this.scoreboardOpen = false;
    this.layoutEditorOpen = false;
    this.resetTouchInputs();
    this.viewModelAnchor.visible = false;
    this.clearDynamic();
    this.buildStructures();
    this.emitSnapshot();
  }

  public setCameraMode(mode: CameraMode): void {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    this.syncCameraVisibility();
    this.emitSnapshot();
  }

  public toggleCameraMode(): void {
    this.setCameraMode(this.cameraMode === 'third' ? 'first' : 'third');
  }

  private attachViewModel(heroId: HeroId): void {
    if (this.currentViewModel) {
      this.viewModelAnchor.remove(this.currentViewModel);
      this.currentViewModel = null;
    }
    const vm = createViewModel(heroId, 'blue');
    applySkinToHeroModel(vm, getSkinById(heroId, this.selectedSkinId));
    this.currentViewModel = vm;
    this.viewModelAnchor.add(vm);
  }

  private syncCameraVisibility(): void {
    const p = this.getPlayer();
    const isFP = this.cameraMode === 'first' && this.phase === 'playing' && Boolean(p?.alive);
    this.viewModelAnchor.visible = isFP;
    if (p?.model) {
      p.model.group.visible = !isFP;
    }
  }

  public setShopOpen(open: boolean): void {
    this.shopOpen = open;
    if (open) {
      this.scoreboardOpen = false;
      this.resetTouchInputs();
      this.exitPointerLock();
      this.emitSnapshot();
    } else if (this.phase === 'playing' && !this.touchMode && !this.layoutEditorOpen) {
      this.requestPointerLock();
    }
  }

  public setLayoutEditorOpen(open: boolean): void {
    this.layoutEditorOpen = open;
    if (open) {
      this.resetTouchInputs();
      this.exitPointerLock();
    }
  }

  public setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
    if (!enabled) {
      this.resetTouchInputs();
    } else {
      this.exitPointerLock();
    }
  }

  public resetTouchInputs(): void {
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFire = false;
    this.touchSecondary = false;
    this.touchSprint = false;
  }

  public setTouchMove(x: number, y: number): void {
    const nx = Number.isFinite(x) ? x : 0;
    const ny = Number.isFinite(y) ? y : 0;
    const len = Math.hypot(nx, ny);
    if (len > 1) {
      this.touchMoveX = nx / len;
      this.touchMoveY = ny / len;
    } else {
      this.touchMoveX = nx;
      this.touchMoveY = ny;
    }
  }

  public addTouchLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'playing' || this.shopOpen || this.layoutEditorOpen) return;
    const p = this.getPlayer();
    if (!p || !p.alive) return;
    const sens = 0.0052;
    p.yaw -= dx * sens;
    p.pitch = THREE.MathUtils.clamp(p.pitch - dy * sens, -0.58, 0.52);
  }

  public setTouchFire(active: boolean): void {
    this.touchFire = active;
  }

  public setTouchSecondary(active: boolean): void {
    this.touchSecondary = active;
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public triggerTouchJump(): void {
    if (this.phase !== 'playing' || this.shopOpen || this.layoutEditorOpen) return;
    const p = this.getPlayer();
    if (!p || !p.alive || p.stunTimer > 0) return;
    if (p.grounded) {
      p.vel.y = 10.2;
      p.grounded = false;
      if (p.recallTimer > 0) p.recallTimer = 0;
    }
  }

  public setScoreboardOpen(open: boolean): void {
    this.scoreboardOpen = open;
  }

  public buyItem(itemId: string): boolean {
    const player = this.getPlayer();
    if (!player || this.phase !== 'playing') return false;
    const item = getItemById(itemId);
    if (!item) return false;
    if (!this.isInOwnBaseShopZone(player) && player.alive) {
      this.pushBanner('ต้องอยู่ในพื้นที่ฐานเพื่อซื้อไอเทม', 'กด B เพื่อวาร์ปกลับฐาน', 'neutral');
      return false;
    }
    if (player.items.length >= 6 || player.gold < item.cost) return false;
    player.gold -= item.cost;
    player.items.push(item.id);
    this.recalcHeroStats(player, true);
    this.audio.buyItem();
    this.emitSnapshot();
    return true;
  }

  public upgradeSkill(key: SkillKey): void {
    const player = this.getPlayer();
    if (!player || player.skillPoints <= 0) return;
    const maxLvl = key === 'r' ? 3 : 5;
    if (player.skills[key].level >= maxLvl) return;
    if (key === 'r' && player.level < (player.skills.r.level === 0 ? 1 : player.skills.r.level === 1 ? 6 : 11)) {
      return;
    }
    player.skills[key].level += 1;
    player.skillPoints -= 1;
    this.audio.gold();
    this.emitSnapshot();
  }

  public requestPointerLock(): void {
    try {
      if (
        this.phase !== 'playing' ||
        this.shopOpen ||
        this.layoutEditorOpen ||
        this.touchMode ||
        document.pointerLockElement === this.renderer.domElement
      ) {
        return;
      }
      // Chromium rejects pointer lock requests made within ~1.25s after exiting pointer lock
      if (performance.now() - this.lastPointerLockExit < 1400) {
        return;
      }
      const req = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (req && typeof req.catch === 'function') {
        req.catch(() => {
          // ignore cooldown or iframe restrictions; fallback drag-look remains active
        });
      }
    } catch {
      // ignore iframe restrictions; fallback drag-look works seamlessly
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        this.lastPointerLockExit = performance.now();
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  public triggerRecall(): void {
    const p = this.getPlayer();
    if (!p || !p.alive || p.recallTimer > 0) return;
    p.recallTimer = RECALL_DURATION;
    this.recallSoundTimer = 0.01;
    this.pushBanner('กำลังวาร์ปกลับฐาน...', 'ห้ามเคลื่อนที่หรือรับดาเมจเป็นเวลา 5 วินาที', 'blue');
  }

  public castPlayerSkill(key: SkillKey): void {
    const p = this.getPlayer();
    if (!p || !p.alive || p.stunTimer > 0) return;
    this.tryCastSkill(p, key);
  }

  private spawnHeroes(playerHeroId: HeroId): void {
    // Blue team: Player + 4 bots showcasing all 5 unique hero classes
    const allHeroIds: HeroId[] = ['gunner', 'mage', 'tank', 'wisp', 'blade'];
    const blueOtherHeroes = allHeroIds.filter((h) => h !== playerHeroId);
    const blueComp: HeroId[] = [playerHeroId, blueOtherHeroes[0], blueOtherHeroes[1], blueOtherHeroes[2], blueOtherHeroes[3]];
    const blueLanes: LaneId[] = ['mid', 'top', 'bot', 'bot', 'top'];

    for (let i = 0; i < 5; i++) {
      const isPlayer = i === 0;
      const offset = i * 2.5 - 5;
      const pos = new THREE.Vector3(BLUE_BASE.x + 2 + offset * 0.5, 0, BLUE_BASE.z - 2 - offset * 0.5);
      const hero = this.createHeroEntity(
        isPlayer ? 'player' : `blue_bot_${i}`,
        isPlayer ? `คุณ (${HEROES[blueComp[i]].title})` : BOT_NAMES_BLUE[i - 1],
        'blue',
        blueComp[i],
        blueLanes[i],
        isPlayer,
        pos
      );
      hero.yaw = -Math.PI * 0.25; // face toward Red base (North-East)
      // Render 3D hero model for ALL heroes including the player (Third-Person view!)
      hero.model = createHeroModel(hero.heroId, 'blue');
      if (isPlayer) {
        hero.skinId = this.selectedSkinId;
        applySkinToHeroModel(hero.model.group, getSkinById(hero.heroId, this.selectedSkinId));
      }
      this.applyHexShieldMaterial(hero);
      hero.model.group.position.copy(pos);
      hero.model.group.rotation.y = hero.yaw;
      this.dynamicGroup.add(hero.model.group);
      this.heroes.push(hero);
    }

    // Red team: 5 unique bots including Blade & Wisp
    const redComp: HeroId[] = ['mage', 'tank', 'gunner', 'wisp', 'blade'];
    const redLanes: LaneId[] = ['mid', 'top', 'bot', 'top', 'bot'];
    for (let i = 0; i < 5; i++) {
      const offset = i * 2.5 - 5;
      const pos = new THREE.Vector3(RED_BASE.x - 2 + offset * 0.5, 0, RED_BASE.z + 2 - offset * 0.5);
      const hero = this.createHeroEntity(
        `red_bot_${i}`,
        BOT_NAMES_RED[i],
        'red',
        redComp[i],
        redLanes[i],
        false,
        pos
      );
      hero.yaw = Math.PI * 0.75; // face toward Blue base (South-West)
      hero.model = createHeroModel(hero.heroId, 'red');
      this.applyHexShieldMaterial(hero);
      hero.model.group.position.copy(pos);
      hero.model.group.rotation.y = hero.yaw;
      this.dynamicGroup.add(hero.model.group);
      this.heroes.push(hero);
    }
  }

  private createHeroEntity(
    id: string,
    name: string,
    team: Team,
    heroId: HeroId,
    lane: LaneId,
    isPlayer: boolean,
    pos: THREE.Vector3
  ): HeroEntity {
    const def = HEROES[heroId];
    const diffMult = !isPlayer && team === 'red' ? DIFFICULTY_CONFIG[this.difficulty].hpMult : 1;
    const h: HeroEntity = {
      id,
      name,
      team,
      heroId,
      skinId: isPlayer ? this.selectedSkinId : 'default',
      isPlayer,
      lane,
      waypointIndex: team === 'blue' ? 0 : LANE_WAYPOINTS[lane].length - 1,
      botState: 'LANE',
      botDecisionTimer: 0,
      botStrafeDir: Math.random() > 0.5 ? 1 : -1,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      grounded: true,
      dashVel: new THREE.Vector3(),
      dashTimer: 0,
      speedBuffTimer: 0,
      slowTimer: 0,
      stunTimer: 0,
      shield: 0,
      shieldTimer: 0,
      hp: Math.round(def.maxHp * diffMult),
      maxHp: Math.round(def.maxHp * diffMult),
      mana: def.maxMana,
      maxMana: def.maxMana,
      level: 1,
      exp: 0,
      gold: 500, // Starting gold so player can buy 1 starter item immediately!
      skillPoints: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      cs: 0,
      alive: true,
      respawnTimer: 0,
      recallTimer: 0,
      attackCooldown: 0,
      rmbCooldown: 0,
      skills: {
        q: { level: 1, cd: 0, maxCd: def.skills.q.cooldown },
        e: { level: 1, cd: 0, maxCd: def.skills.e.cooldown },
        r: { level: 1, cd: 0, maxCd: def.skills.r.cooldown },
      },
      items: [],
      recentAttackers: new Map(),
      lastHitTime: -99,
      walkPhase: 0,
      walkBlend: 0,
      moveVelX: 0,
      moveVelZ: 0,
      isMoving: false,
      swingAnim: 0,
      spree: 0,
      cloakTimer: 0,
      cloakCanRevive: false,
      cloakedVisualState: 'none',
      corrodeTimer: 0,
      corrodeTickTimer: 0,
      corrodeAttackerId: '',
      corrodeTeam: team,
      corrodeDps: 0,
      lastDeathPos: null,
      reviveBeacon: null,
      blueBuffTimer: 0,
      redBuffTimer: 0,
      dragonBuffTimer: 0,
      baronBuffTimer: 0,
      anim: createHeroAnimState(0, 0),
      model: null,
    };
    return h;
  }

  private getHeroStats(h: HeroEntity) {
    const def = HEROES[h.heroId];
    const diffMult = !h.isPlayer && h.team === 'red' ? DIFFICULTY_CONFIG[this.difficulty] : null;
    let bonusDmg = 0;
    let bonusAp = 0;
    let bonusArmor = 0;
    let bonusHp = 0;
    let bonusMana = 0;
    let bonusAs = 0;
    let bonusMs = 0;
    let bonusHpRegen = 0;
    let lifesteal = 0;
    let cdr = 0;
    let crit = 0;
    for (const itemId of h.items) {
      const it = getItemById(itemId);
      if (!it) continue;
      bonusDmg += it.stats.damage ?? 0;
      bonusAp += it.stats.abilityPower ?? 0;
      bonusArmor += it.stats.armor ?? 0;
      bonusHp += it.stats.maxHp ?? 0;
      bonusMana += it.stats.maxMana ?? 0;
      bonusAs += it.stats.attackSpeed ?? 0;
      bonusMs += it.stats.moveSpeed ?? 0;
      bonusHpRegen += it.stats.hpRegen ?? 0;
      lifesteal += it.stats.lifesteal ?? 0;
      cdr += it.stats.cdr ?? 0;
      crit += it.stats.critChance ?? 0;
    }
    const lvl = h.level - 1;
    const baseMaxHp = (def.maxHp + lvl * def.hpPerLevel + bonusHp) * (diffMult ? diffMult.hpMult : 1);
    let dmg = (def.attackDamage + lvl * def.damagePerLevel + bonusDmg) * (diffMult ? diffMult.damageMult : 1);
    let ap = (def.abilityPower + lvl * 8 + bonusAp) * (diffMult ? diffMult.damageMult : 1);
    let moveSpeed = def.moveSpeed + bonusMs;
    let manaRegen = def.manaRegen + lvl * 0.7;
    let hpRegen = def.hpRegen + lvl * 0.6 + bonusHpRegen;
    if (h.blueBuffTimer > 0) {
      cdr += 0.25;
      manaRegen += 16;
      ap *= 1.15;
    }
    if (h.redBuffTimer > 0) {
      dmg *= 1.22;
      moveSpeed *= 1.18;
    }
    if (h.dragonBuffTimer > 0) {
      dmg *= 1.2;
      ap *= 1.2;
      hpRegen += 10;
    }
    if (h.baronBuffTimer > 0) {
      dmg *= 1.3;
      ap *= 1.3;
      moveSpeed *= 1.15;
    }
    return {
      maxHp: Math.round(baseMaxHp),
      maxMana: Math.round(def.maxMana + lvl * def.manaPerLevel + bonusMana),
      hpRegen,
      manaRegen,
      damage: dmg,
      ap,
      armor: def.armor + lvl * def.armorPerLevel + bonusArmor,
      attackSpeed: def.attackSpeed * (1 + bonusAs + lvl * 0.025),
      moveSpeed,
      attackRange: def.attackRange,
      lifesteal: Math.min(0.45, lifesteal),
      cdr: Math.min(0.45, cdr),
      critChance: Math.min(0.75, crit),
    };
  }

  private recalcHeroStats(h: HeroEntity, healDiff = false): void {
    const s = this.getHeroStats(h);
    const hpDiff = s.maxHp - h.maxHp;
    const manaDiff = s.maxMana - h.maxMana;
    h.maxHp = s.maxHp;
    h.maxMana = s.maxMana;
    if (healDiff) {
      if (hpDiff > 0) h.hp += hpDiff;
      if (manaDiff > 0) h.mana += manaDiff;
    }
    h.hp = Math.min(h.maxHp, h.hp);
    h.mana = Math.min(h.maxMana, h.mana);
  }

  private getPlayer(): HeroEntity | undefined {
    return this.heroes.find((h) => h.isPlayer);
  }

  private isInOwnFountain(h: HeroEntity): boolean {
    const base = h.team === 'blue' ? BLUE_BASE : RED_BASE;
    return Math.hypot(h.pos.x - base.x, h.pos.z - base.z) <= FOUNTAIN_RADIUS + 2.5;
  }

  private isInOwnBaseShopZone(h: HeroEntity): boolean {
    if (this.isInOwnFountain(h)) return true;
    // Also cover the full expanded stone/volcanic base plaza around the Nexus (radius 40)
    const cx = h.team === 'blue' ? -108 : 108;
    const cz = h.team === 'blue' ? 108 : -108;
    return Math.hypot(h.pos.x - cx, h.pos.z - cz) <= 40;
  }

  private pushBanner(title: string, subtitle: string | undefined, tone: EventBanner['tone']): void {
    this.eventBanner = { id: this.nextBannerId++, title, subtitle, tone };
    this.eventBannerTimer = 2.8;
  }

  private pushKillFeed(text: string, team: Team): void {
    this.killFeed.unshift({ id: this.nextId++, text, team, life: 6.0 });
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private addFloatingNumber(pos: THREE.Vector3, text: string, color: string, crit = false): void {
    this.floatingNumbers.push({
      id: this.nextDmgId++,
      pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 2.3, (Math.random() - 0.5) * 0.9)),
      text,
      color,
      crit,
      life: 0.9,
    });
    if (this.floatingNumbers.length > 36) this.floatingNumbers.shift();
  }

  private spawnFlash(pos: THREE.Vector3, color: number, size = 2.4, duration = 0.22, useSpark = false): void {
    const mat = new THREE.SpriteMaterial({
      map: useSpark ? this.sparkTex : this.glowTex,
      color,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      rotation: useSpark ? Math.random() * Math.PI * 0.5 : 0,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.setScalar(size * 0.65);
    this.dynamicGroup.add(sprite);
    this.effects.push({
      mesh: sprite,
      life: duration,
      maxLife: duration,
      onUpdate: (t, o) => {
        const ease = 1 - Math.pow(1 - t, 3);
        const s = size * (0.65 + ease * 0.9) * (1 - t * 0.35);
        o.scale.setScalar(Math.max(0.01, s));
        mat.opacity = Math.pow(1 - t, 1.75) * 0.96;
      },
    });
  }

  private spawnMuzzleFlash(pos: THREE.Vector3, dir: THREE.Vector3, color: number, scale = 1.0): void {
    const flatDir = _v1.copy(dir).normalize();
    this.spawnFlash(pos, 0xffffff, 1.45 * scale, 0.11, true);
    this.spawnFlash(pos.clone().addScaledVector(flatDir, 0.22), color, 2.2 * scale, 0.14, true);

    const jetGroup = new THREE.Group();
    jetGroup.position.copy(pos);
    jetGroup.quaternion.setFromUnitVectors(_fwd, flatDir);

    const coneMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(this.projTailGeo, coneMat);
    // Point the open flash forward along +Z
    cone.rotation.y = Math.PI;
    cone.scale.set(0.7 * scale, 0.7 * scale, 0.65 * scale);
    jetGroup.add(cone);

    this.dynamicGroup.add(jetGroup);
    this.effects.push({
      mesh: jetGroup,
      life: 0.12,
      maxLife: 0.12,
      onUpdate: (t) => {
        const s = 1 + t * 0.5;
        jetGroup.scale.set(s, s, 1 + t * 0.8);
        coneMat.opacity = Math.pow(1 - t, 1.8) * 0.88;
      },
    });
  }

  private spawnLightningBolt(start: THREE.Vector3, end: THREE.Vector3, color: number, duration = 0.36): void {
    const group = new THREE.Group();
    const diff = new THREE.Vector3().subVectors(end, start);
    const len = Math.max(0.5, diff.length());
    const fwd = diff.clone().divideScalar(len);
    const refUp = Math.abs(fwd.y) < 0.9 ? _up : _fwd;
    const right = new THREE.Vector3().crossVectors(fwd, refUp).normalize();
    const ortho = new THREE.Vector3().crossVectors(right, fwd).normalize();

    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const segments = 7;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      if (i > 0 && i < segments) {
        const jitter = (1 - Math.abs(t - 0.5) * 0.6) * Math.min(2.6, len * 0.12);
        p.addScaledVector(right, (Math.random() - 0.5) * 2 * jitter);
        p.addScaledVector(ortho, (Math.random() - 0.5) * 2 * jitter);
      }
      pts.push(p);
    }

    const addSeg = (a: THREE.Vector3, b: THREE.Vector3, rScale: number) => {
      const segVec = _v2.subVectors(b, a);
      const segLen = segVec.length();
      if (segLen < 0.05) return;
      const q = new THREE.Quaternion().setFromUnitVectors(_up, _v3.copy(segVec).normalize());
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

      const outer = new THREE.Mesh(this.beamCylGeo, outerMat);
      outer.position.copy(mid);
      outer.quaternion.copy(q);
      outer.scale.set(0.28 * rScale, segLen * 1.04, 0.28 * rScale);
      group.add(outer);

      const core = new THREE.Mesh(this.beamCylGeo, coreMat);
      core.position.copy(mid);
      core.quaternion.copy(q);
      core.scale.set(0.105 * rScale, segLen * 1.04, 0.105 * rScale);
      group.add(core);
    };

    for (let i = 0; i < segments; i++) {
      addSeg(pts[i], pts[i + 1], 1.0);
      // Forked side branches off middle vertices
      if (i >= 1 && i <= segments - 2 && i % 2 === 1) {
        const bStart = pts[i];
        const sideSign = i === 1 ? 1 : -1;
        const bMid = bStart
          .clone()
          .addScaledVector(fwd, len * 0.11)
          .addScaledVector(right, sideSign * (1.2 + Math.random() * 1.4))
          .addScaledVector(ortho, (Math.random() - 0.5) * 1.8);
        const bEnd = bMid
          .clone()
          .addScaledVector(fwd, len * 0.09)
          .addScaledVector(right, sideSign * (1.0 + Math.random() * 1.2));
        addSeg(bStart, bMid, 0.58);
        addSeg(bMid, bEnd, 0.38);
      }
    }

    this.dynamicGroup.add(group);
    this.effects.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        const flicker = t < 0.3 ? 1.0 : 0.72 + Math.sin(t * 48) * 0.28;
        const fade = Math.pow(1 - t, 1.35) * flicker;
        outerMat.opacity = fade * 0.88;
        coreMat.opacity = fade;
      },
    });
  }

  private spawnParticles(pos: THREE.Vector3, color: number, count: number, speed = 8, gravity = 14, scale0 = 1): void {
    const maxParticles = 180;
    const room = maxParticles - this.particles.length;
    if (room <= 0) return;
    const actualCount = Math.min(count, room);

    for (let i = 0; i < actualCount; i++) {
      const useSprite = i % 2 === 0;
      const life = 0.32 + Math.random() * 0.38;
      let mesh: THREE.Object3D;
      let mat: THREE.Material;

      if (useSprite) {
        mat = new THREE.SpriteMaterial({
          map: this.glowTex,
          color: i % 4 === 0 ? 0xffffff : color,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        mesh = new THREE.Sprite(mat as THREE.SpriteMaterial);
        mesh.scale.setScalar(scale0 * (0.55 + Math.random() * 0.45));
      } else {
        mat = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xffffff : color,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        mesh = new THREE.Mesh(this.particleGeo, mat);
        mesh.scale.setScalar(scale0 * (0.55 + Math.random() * 0.5));
      }

      mesh.position.copy(pos);
      this.dynamicGroup.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.9);
      this.particles.push({
        pos: pos.clone(),
        vel: new THREE.Vector3(Math.cos(theta) * spd, speed * (0.28 + Math.random() * 0.78), Math.sin(theta) * spd),
        life,
        maxLife: life,
        gravity,
        scale0: mesh.scale.x,
        mesh,
        mat,
        isSprite: useSprite,
      });
    }
  }

  private spawnRingEffect(pos: THREE.Vector3, color: number, maxRadius: number, duration = 0.48): void {
    const group = new THREE.Group();
    group.position.set(pos.x, 0.28, pos.z);

    // Outer crisp additive shockwave ring
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringOuterGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    // Inner soft energy flash disc
    const discMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(this.ringDiscGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.02;
    group.add(disc);

    // Rising vertical energy pillar on big impacts (ults, tower kills, Nexus, level-ups)
    let pillarMat: THREE.MeshBasicMaterial | null = null;
    let pillar: THREE.Mesh | null = null;
    if (maxRadius >= 6.0) {
      pillarMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      pillar = new THREE.Mesh(this.pillarGeo, pillarMat);
      pillar.position.y = 3.5;
      pillar.scale.set(0.55, 7.0, 0.55);
      group.add(pillar);
      this.spawnFlash(pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffffff, Math.min(14, maxRadius * 1.15), duration * 0.72);
    }

    this.dynamicGroup.add(group);
    this.effects.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        const ease = 1 - Math.pow(1 - t, 3);
        const s = THREE.MathUtils.lerp(0.45, maxRadius * 1.12, ease);
        ring.scale.set(s, s, 1);
        ringMat.opacity = Math.pow(1 - t, 1.35) * 0.95;

        const ds = THREE.MathUtils.lerp(0.3, maxRadius * 0.98, ease);
        disc.scale.set(ds, ds, 1);
        discMat.opacity = Math.pow(1 - t, 2.2) * 0.42;

        if (pillar && pillarMat) {
          const ps = THREE.MathUtils.lerp(0.35, maxRadius * 0.48, ease);
          pillar.scale.set(ps, 5.5 + ease * 8.5, ps);
          pillar.position.y = pillar.scale.y * 0.5;
          pillarMat.opacity = Math.pow(1 - t, 1.8) * 0.42;
        }
      },
    });
  }

  private spawnBeamEffect(start: THREE.Vector3, end: THREE.Vector3, color: number, radius = 0.35, duration = 0.32): void {
    const diff = _v1.subVectors(end, start);
    const len = diff.length();
    if (len < 0.2) return;

    const group = new THREE.Group();
    group.position.copy(start).addScaledVector(diff, 0.5);
    group.quaternion.setFromUnitVectors(_up, _v2.copy(diff).normalize());

    // Bright white-hot inner beam core
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Mesh(this.beamCylGeo, coreMat);
    core.scale.set(radius * 0.48, len, radius * 0.48);
    group.add(core);

    // Wider colored additive glow sheath
    const glowMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Mesh(this.beamCylGeo, glowMat);
    glow.scale.set(radius * 1.45, len, radius * 1.45);
    group.add(glow);

    this.dynamicGroup.add(group);
    this.spawnFlash(start, color, Math.max(1.2, radius * 4.2), duration * 0.9);
    this.spawnFlash(end, color, Math.max(1.4, radius * 4.8), duration * 0.95);

    this.effects.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        const shrink = 1 - t * 0.72;
        core.scale.set(radius * 0.48 * shrink, len, radius * 0.48 * shrink);
        glow.scale.set(radius * 1.45 * (1 - t * 0.45), len, radius * 1.45 * (1 - t * 0.45));
        const fade = Math.pow(1 - t, 1.4);
        coreMat.opacity = fade * 0.95;
        glowMat.opacity = fade * 0.62;
      },
    });
  }

  private applyHexShieldMaterial(hero: HeroEntity): void {
    if (!hero.model) return;
    const oldMat = hero.model.shieldMesh.material as THREE.Material;
    oldMat.dispose();
    const vfx = this.getHeroSkinVfx(hero);
    const baseColor = hero.team === 'blue' ? 0x38bdf8 : 0xfb7185;
    hero.model.shieldMesh.material = new THREE.MeshBasicMaterial({
      map: this.hexShieldTex,
      color: vfx ? vfx.primary : baseColor,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }

  private spawnDualShockwave(pos: THREE.Vector3, innerColor: number, outerColor: number, maxRadius: number, duration = 0.52): void {
    const group = new THREE.Group();
    group.position.set(pos.x, 0.24, pos.z);

    const innerMat = new THREE.MeshBasicMaterial({
      color: innerColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerRing = new THREE.Mesh(this.runeRingGeo, innerMat);
    innerRing.rotation.x = -Math.PI / 2;
    group.add(innerRing);

    const outerMat = new THREE.MeshBasicMaterial({
      color: outerColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(this.ringOuterGeo, outerMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = -0.02;
    group.add(outerRing);

    this.dynamicGroup.add(group);
    this.effects.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        const easeFast = 1 - Math.pow(1 - t, 3.2);
        const easeDelayed = 1 - Math.pow(1 - Math.max(0, (t - 0.1) / 0.9), 2.4);
        const sIn = THREE.MathUtils.lerp(0.5, maxRadius * 0.92, easeFast);
        const sOut = THREE.MathUtils.lerp(0.4, maxRadius * 1.24, easeDelayed);
        innerRing.scale.set(sIn, sIn, 1);
        outerRing.scale.set(sOut, sOut, 1);
        innerMat.opacity = Math.pow(1 - t, 1.5) * 0.95;
        outerMat.opacity = Math.pow(1 - t, 1.2) * 0.88;
      },
    });
  }

  private spawnLowShockwave(pos: THREE.Vector3, color: number, accentColor: number, maxRadius: number, duration = 0.56): void {
    const group = new THREE.Group();
    group.position.set(pos.x, 0.2, pos.z);

    // Primary razor-flat ground shockwave
    const mainMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mainRing = new THREE.Mesh(this.ringOuterGeo, mainMat);
    mainRing.rotation.x = -Math.PI / 2;
    group.add(mainRing);

    // Secondary low pressure wave lip hugging the ground
    const lipMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lipWall = new THREE.Mesh(this.pillarGeo, lipMat);
    lipWall.scale.set(0.6, 0.48, 0.6);
    lipWall.position.y = 0.24;
    group.add(lipWall);

    // Inner bright fast crest
    const crestMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const crest = new THREE.Mesh(this.runeRingGeo, crestMat);
    crest.rotation.x = -Math.PI / 2;
    crest.position.y = 0.05;
    group.add(crest);

    this.dynamicGroup.add(group);
    this.effects.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        const ease = 1 - Math.pow(1 - t, 3.0);
        const s = THREE.MathUtils.lerp(0.9, maxRadius * 1.15, ease);
        mainRing.scale.set(s, s, 1);
        mainMat.opacity = Math.pow(1 - t, 1.35) * 0.95;

        const ws = THREE.MathUtils.lerp(0.8, maxRadius * 1.05, ease);
        lipWall.scale.set(ws, Math.max(0.18, 0.95 * (1 - t * 0.65)), ws);
        lipWall.position.y = lipWall.scale.y * 0.5;
        lipMat.opacity = Math.pow(1 - t, 1.7) * 0.72;

        const cs = THREE.MathUtils.lerp(0.6, maxRadius * 1.28, ease);
        crest.scale.set(cs, cs, 1);
        crestMat.opacity = Math.pow(1 - t, 2.0) * 0.85;
      },
    });
  }

  private spawnGroundCrack(pos: THREE.Vector3, color: number, size: number, duration = 2.6): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.crackTex,
      color,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const decal = new THREE.Mesh(this.decalPlaneGeo, mat);
    decal.position.set(pos.x, 0.09, pos.z);
    decal.rotation.y = Math.random() * Math.PI * 2;
    decal.scale.setScalar(size);
    this.dynamicGroup.add(decal);
    this.effects.push({
      mesh: decal,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        mat.opacity = t < 0.55 ? 0.92 : (1 - (t - 0.55) / 0.45) * 0.92;
      },
    });
  }

  private spawnScorchDecal(pos: THREE.Vector3, size: number, duration = 2.8): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.scorchTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const decal = new THREE.Mesh(this.decalPlaneGeo, mat);
    decal.position.set(pos.x, 0.08, pos.z);
    decal.rotation.y = Math.random() * Math.PI * 2;
    decal.scale.setScalar(size);
    this.dynamicGroup.add(decal);
    this.effects.push({
      mesh: decal,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        mat.opacity = t < 0.5 ? 0.85 : (1 - (t - 0.5) / 0.5) * 0.85;
      },
    });
  }

  private spawnScorchLine(start: THREE.Vector3, dir: THREE.Vector3, length: number, duration = 2.6, sparkColor = 0xf97316): void {
    const flatDir = new THREE.Vector3(dir.x, 0, dir.z);
    if (flatDir.lengthSq() < 0.001) flatDir.set(0, 0, 1);
    flatDir.normalize();
    const step = 4.6;
    const count = Math.min(12, Math.floor(length / step));
    for (let i = 0; i <= count; i++) {
      const dist = i * step + 1.5;
      const p = new THREE.Vector3(start.x + flatDir.x * dist, 0.08, start.z + flatDir.z * dist);
      this.spawnScorchDecal(p, 3.0 + Math.random() * 1.1, duration + Math.random() * 0.6);
      if (i % 2 === 0) {
        this.spawnParticles(new THREE.Vector3(p.x, 0.35, p.z), sparkColor, 2, 4.0, -3, 0.45);
      }
    }
  }

  private spawnChargingLaser(origin: THREE.Vector3, dir: THREE.Vector3, range: number, color: number, vfx?: SkinVfxColors): void {
    const end = origin.clone().addScaledVector(dir, range);
    const start = origin.clone().addScaledVector(dir, 1.2);
    const outerColor = vfx?.primary ?? color;
    const flareColor = vfx?.core ?? 0xfef08a;
    const coreColor = vfx?.core ?? 0xffffff;
    const sparkColor = vfx?.secondary ?? 0xf97316;

    // 1. Converging outer charge-up telegraph funnel that tightens into the beam
    const diff = _v1.subVectors(end, start);
    const len = diff.length();
    const group = new THREE.Group();
    group.position.copy(start).addScaledVector(diff, 0.5);
    group.quaternion.setFromUnitVectors(_up, _v2.copy(diff).normalize());

    const chargeMat = new THREE.MeshBasicMaterial({
      color: outerColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const chargeTube = new THREE.Mesh(this.beamCylGeo, chargeMat);
    chargeTube.scale.set(1.9, len, 1.9);
    group.add(chargeTube);
    this.dynamicGroup.add(group);

    this.effects.push({
      mesh: group,
      life: 0.24,
      maxLife: 0.24,
      onUpdate: (t) => {
        const tighten = THREE.MathUtils.lerp(2.1, 0.12, Math.pow(t, 1.5));
        chargeTube.scale.set(tighten, len, tighten);
        chargeMat.opacity = THREE.MathUtils.lerp(0.28, 0.95, t);
      },
    });

    // 2. Converging muzzle charge star flare + 3 shockwave rings + dual-core firing railgun beam + scorched path
    this.spawnFlash(start, flareColor, 5.4, 0.32, true);
    for (let i = 0; i < 3; i++) {
      const rPos = start.clone().addScaledVector(dir, 1.8 + i * 3.4);
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? coreColor : i === 2 ? sparkColor : outerColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.runeRingGeo, rMat);
      ring.position.copy(rPos);
      ring.quaternion.setFromUnitVectors(_fwd, _v2.copy(dir).normalize());
      this.dynamicGroup.add(ring);
      const maxS = 1.6 + i * 0.55;
      this.effects.push({
        mesh: ring,
        life: 0.32,
        maxLife: 0.32,
        onUpdate: (t) => {
          const s = THREE.MathUtils.lerp(0.35, maxS, 1 - Math.pow(1 - t, 2.5));
          ring.scale.setScalar(s);
          rMat.opacity = Math.pow(1 - t, 1.5) * 0.9;
        },
      });
    }
    this.spawnBeamEffect(start, end, outerColor, 0.78, 0.48);
    this.spawnBeamEffect(start, end, coreColor, 0.3, 0.32);
    this.spawnScorchLine(start, dir, range, 3.0, sparkColor);
  }

  private spawnShellCasing(pos: THREE.Vector3, rightDir: THREE.Vector3): void {
    if (this.particles.length >= 175) return;
    const mesh = new THREE.Mesh(this.casingGeo, this.brassCasingMat);
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    this.dynamicGroup.add(mesh);

    const sideSpd = 3.2 + Math.random() * 2.2;
    this.particles.push({
      pos: pos.clone(),
      vel: new THREE.Vector3(
        rightDir.x * sideSpd + (Math.random() - 0.5) * 1.1,
        3.8 + Math.random() * 1.8,
        rightDir.z * sideSpd + (Math.random() - 0.5) * 1.1
      ),
      life: 0.72,
      maxLife: 0.72,
      gravity: 19,
      scale0: 1.0,
      mesh,
      mat: this.brassCasingMat,
      spin: 18,
    });
  }

  private spawnWindStreaks(pos: THREE.Vector3, dashDir: THREE.Vector3, color: number, vfx?: SkinVfxColors): void {
    const flat = new THREE.Vector3(dashDir.x, 0, dashDir.z);
    if (flat.lengthSq() < 0.001) flat.set(0, 0, -1);
    flat.normalize();
    const right = new THREE.Vector3(-flat.z, 0, flat.x);

    // Exhaust jetpack burst behind player
    const exhaustFlash = vfx?.core ?? 0xfbbf24;
    const exhaustSparks = vfx?.primary ?? 0xf97316;
    const streakColor = vfx?.secondary ?? color;
    this.spawnFlash(pos.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(flat, -0.7), exhaustFlash, 2.8, 0.2);
    this.spawnParticles(pos.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(flat, -0.6), exhaustSparks, 6, 8, 2, 0.65);

    // Side wind-shear streak ribbons
    for (const s of [-1, 1]) {
      const start = pos.clone().add(new THREE.Vector3(0, 1.15 + s * 0.18, 0)).addScaledVector(right, s * 1.15).addScaledVector(flat, -1.6);
      const end = start.clone().addScaledVector(flat, 4.4);
      this.spawnBeamEffect(start, end, streakColor, 0.09, 0.26);
    }
  }

  private spawnShardBurst(
    pos: THREE.Vector3,
    color: number,
    count: number,
    speed = 9,
    gravity = 16,
    scale0 = 1.0,
    additive = true
  ): void {
    const maxParticles = 180;
    const room = maxParticles - this.particles.length;
    if (room <= 0) return;
    const actualCount = Math.min(count, room);
    for (let i = 0; i < actualCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: additive && i % 4 === 0 ? 0xffffff : color,
        transparent: true,
        opacity: additive ? 0.92 : 0.9,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: !additive,
      });
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      const sc = scale0 * (0.65 + Math.random() * 0.75);
      mesh.scale.setScalar(sc);
      mesh.position.copy(pos);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.dynamicGroup.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.85);
      this.particles.push({
        pos: pos.clone(),
        vel: new THREE.Vector3(Math.cos(theta) * spd, speed * (0.3 + Math.random() * 0.72), Math.sin(theta) * spd),
        life: 0.42 + Math.random() * 0.34,
        maxLife: 0.76,
        gravity,
        scale0: sc,
        mesh,
        mat,
        spin: 12 + Math.random() * 8,
      });
    }
  }

  private spawnRuneTelegraphAndPillar(pos: THREE.Vector3, radius: number, color: number, coreColor: number, vfx?: SkinVfxColors): void {
    const runeCol = vfx?.secondary ?? color;
    const pillarCol = vfx?.primary ?? coreColor;
    const flashCol = vfx?.core ?? 0xffffff;
    const group = new THREE.Group();
    group.position.set(pos.x, 0.22, pos.z);

    // Rotating arcane rune circle on the ground
    const runeMat = new THREE.MeshBasicMaterial({
      map: this.runeTex,
      color: runeCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rune = new THREE.Mesh(this.decalPlaneGeo, runeMat);
    rune.scale.setScalar(radius * 2.05);
    group.add(rune);

    // Erupting energy pillar (appears cleanly right after telegraph spin)
    const pillarMat = new THREE.MeshBasicMaterial({
      color: pillarCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(this.pillarGeo, pillarMat);
    pillar.scale.set(0.1, 0.1, 0.1);
    group.add(pillar);

    this.dynamicGroup.add(group);
    const totalDur = 0.88;
    let erupted = false;
    this.effects.push({
      mesh: group,
      life: totalDur,
      maxLife: totalDur,
      onUpdate: (t) => {
        rune.rotation.y = t * Math.PI * 1.4;
        if (t < 0.32) {
          const p = t / 0.32;
          rune.scale.setScalar(radius * 2.05 * THREE.MathUtils.lerp(0.65, 1.04, p));
          runeMat.opacity = 0.65 + p * 0.35;
        } else {
          if (!erupted) {
            erupted = true;
            this.spawnDualShockwave(pos, flashCol, runeCol, radius, 0.5);
            this.spawnFlash(new THREE.Vector3(pos.x, 2.2, pos.z), flashCol, radius * 1.05, 0.28);
            this.spawnParticles(new THREE.Vector3(pos.x, 1.2, pos.z), pillarCol, 14, 13, 10, 0.95);
          }
          const e = (t - 0.32) / 0.68;
          const ease = 1 - Math.pow(1 - e, 2.8);
          const pr = THREE.MathUtils.lerp(radius * 0.35, radius * 0.72, ease);
          const ph = THREE.MathUtils.lerp(2.5, 19.0, ease);
          pillar.scale.set(pr, ph, pr);
          pillar.position.y = ph * 0.5;
          pillarMat.opacity = Math.pow(1 - e, 1.5) * 0.78;
          runeMat.opacity = Math.pow(1 - e, 1.3) * 0.9;
        }
      },
    });
  }

  private spawnBurningFireRing(pos: THREE.Vector3, radius: number, duration = 3.0, vfx?: SkinVfxColors): void {
    const outerCol = vfx?.primary ?? 0xf97316;
    const innerCol = vfx?.core ?? 0xfde047;
    const emberAltCol = vfx?.secondary ?? 0xf97316;
    this.spawnScorchDecal(pos, radius * 1.75, duration + 0.8);
    const group = new THREE.Group();
    group.position.set(pos.x, 0.16, pos.z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: outerCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringOuterGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(radius);
    group.add(ring);

    const innerMat = new THREE.MeshBasicMaterial({
      color: innerCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(this.runeRingGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.scale.setScalar(radius * 0.88);
    group.add(inner);

    this.dynamicGroup.add(group);
    let emberTick = 0;
    this.effects.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        const flicker = 0.78 + Math.sin(this.elapsed * 22 + pos.x) * 0.22;
        const fade = t < 0.75 ? 1 : (1 - t) / 0.25;
        ringMat.opacity = 0.85 * flicker * fade;
        innerMat.opacity = 0.52 * flicker * fade;
        emberTick += 0.016;
        if (emberTick > 0.18 && t < 0.88) {
          emberTick = 0;
          const a = Math.random() * Math.PI * 2;
          const r = radius * (0.45 + Math.random() * 0.45);
          this.spawnParticles(new THREE.Vector3(pos.x + Math.cos(a) * r, 0.25, pos.z + Math.sin(a) * r), Math.random() < 0.4 ? innerCol : emberAltCol, 2, 3.2, -5.5, 0.52);
        }
      },
    });
  }

  private spawnShieldRipple(target: HeroEntity): void {
    const vfx = this.getHeroSkinVfx(target);
    const color = vfx?.primary ?? (target.team === 'blue' ? 0x67e8f9 : 0xfb7185);
    const sparkColor = vfx?.secondary ?? 0x38bdf8;
    const baseR = target.heroId === 'tank' ? 2.5 : 2.0;
    const mat = new THREE.MeshBasicMaterial({
      map: this.hexShieldTex,
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(this.projSphereGeo, mat);
    shell.position.set(target.pos.x, target.pos.y + 1.7, target.pos.z);
    const scaleBase = baseR / 0.26;
    shell.scale.setScalar(scaleBase * 1.02);
    this.dynamicGroup.add(shell);

    this.effects.push({
      mesh: shell,
      life: 0.28,
      maxLife: 0.28,
      onUpdate: (t) => {
        shell.position.set(target.pos.x, target.pos.y + 1.7, target.pos.z);
        shell.scale.setScalar(scaleBase * THREE.MathUtils.lerp(1.02, 1.38, t));
        mat.opacity = Math.pow(1 - t, 1.6) * 0.92;
      },
    });
    this.spawnParticles(new THREE.Vector3(target.pos.x, target.pos.y + 1.7, target.pos.z), sparkColor, 4, 6.5, 6, 0.55);
  }

  private spawnHealStream(fromPos: THREE.Vector3, target: HeroEntity, count = 6, vfx?: SkinVfxColors): void {
    const colA = vfx?.primary ?? 0x34d399;
    const colB = vfx?.secondary ?? 0x22d3ee;
    // 1. Flowing particles travelling smoothly toward the target
    const maxParticles = 180;
    const room = maxParticles - this.particles.length;
    const actual = Math.min(count, room);
    for (let i = 0; i < actual; i++) {
      const color = i % 2 === 0 ? colA : colB;
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const sc = 0.55 + Math.random() * 0.3;
      sprite.scale.setScalar(sc);
      sprite.position.copy(fromPos);
      this.dynamicGroup.add(sprite);

      const dur = 0.34 + i * 0.045;
      this.particles.push({
        pos: fromPos.clone(),
        vel: new THREE.Vector3(),
        life: dur,
        maxLife: dur,
        gravity: 0,
        scale0: sc,
        mesh: sprite,
        mat,
        isSprite: true,
        startPos: fromPos.clone(),
        targetPos: target.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.4 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8)),
        arcHeight: 1.2 + Math.random() * 1.4,
      });
    }

    // 2. Rising restoration ring around the healed ally
    const rMat = new THREE.MeshBasicMaterial({
      color: colA,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.runeRingGeo, rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(target.pos.x, target.pos.y + 0.25, target.pos.z);
    this.dynamicGroup.add(ring);
    this.effects.push({
      mesh: ring,
      life: 0.55,
      maxLife: 0.55,
      onUpdate: (t) => {
        ring.position.set(target.pos.x, target.pos.y + 0.25 + t * 2.1, target.pos.z);
        const s = THREE.MathUtils.lerp(1.0, 2.5, t);
        ring.scale.set(s, s, 1);
        rMat.opacity = Math.pow(1 - t, 1.4) * 0.85;
      },
    });
  }

  private createIceWallGroup(center: THREE.Vector3, isWideX: boolean, vfx?: SkinVfxColors): THREE.Group {
    const group = new THREE.Group();
    group.position.set(center.x, 0, center.z);
    if (!isWideX) group.rotation.y = Math.PI / 2;

    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: vfx?.primary ?? 0xa5f3fc,
      emissive: vfx?.emissive ?? 0x0284c7,
      emissiveIntensity: 0.58,
      roughness: 0.08,
      metalness: 0.14,
      transparent: true,
      opacity: 0.82,
    });
    const edgeMat = new THREE.MeshBasicMaterial({
      color: vfx?.core ?? 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // 7 jagged translucent crystal spires forming the blocking ridge
    const heights = [3.6, 4.7, 5.2, 4.9, 5.3, 4.6, 3.5];
    for (let i = 0; i < heights.length; i++) {
      const h = heights[i];
      const xOff = (i - 3) * 1.58;
      const spire = new THREE.Mesh(this.iceCrystalGeo, crystalMat);
      spire.scale.set(1.5 + (i % 2) * 0.2, h, 1.3);
      spire.position.set(xOff, h * 0.5, (i % 2 === 0 ? 1 : -1) * 0.12);
      spire.rotation.y = (i * 0.7) % Math.PI;
      spire.rotation.z = (i - 3) * 0.04;
      group.add(spire);
    }

    // Glowing aura strip at the base
    const baseGlow = new THREE.Mesh(this.decalPlaneGeo, edgeMat);
    baseGlow.scale.set(12.2, 1, 2.8);
    baseGlow.position.y = 0.12;
    group.add(baseGlow);

    return group;
  }

  private createLightningRuneZone(pos: THREE.Vector3, radius: number, vfx?: SkinVfxColors): { group: THREE.Group; outerRing: THREE.Mesh } {
    const group = new THREE.Group();
    group.position.set(pos.x, 0.22, pos.z);

    const runeMat = new THREE.MeshBasicMaterial({
      map: this.runeTex,
      color: vfx?.primary ?? 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rune = new THREE.Mesh(this.decalPlaneGeo, runeMat);
    rune.scale.setScalar(radius * 2.08);
    group.add(rune);

    const outerMat = new THREE.MeshBasicMaterial({
      color: vfx?.secondary ?? 0xe879f9,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(this.runeRingGeo, outerMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.scale.setScalar(radius);
    outerRing.position.y = 0.04;
    group.add(outerRing);

    return { group, outerRing };
  }

  private spawnSlashArc(pos: THREE.Vector3, dir: THREE.Vector3, color: number, radius = 4.6, tilt = 0.25, rimColor = 0xffffff): void {
    const flat = new THREE.Vector3(dir.x, 0, dir.z);
    if (flat.lengthSq() < 0.001) flat.set(0, 0, -1);
    flat.normalize();

    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 1.55, pos.z);
    group.rotation.y = Math.atan2(-flat.x, -flat.z);
    group.rotation.z = tilt;

    const arcMat = new THREE.MeshBasicMaterial({
      map: this.slashTex,
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(this.slashCrescentGeo, arcMat);
    arc.scale.setScalar(radius * 1.05);
    arc.rotation.x = -Math.PI / 2;
    group.add(arc);

    const rimMat = new THREE.MeshBasicMaterial({
      map: this.slashTex,
      color: rimColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rim = new THREE.Mesh(this.slashRimGeo, rimMat);
    rim.scale.setScalar(radius * 1.04);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.04;
    group.add(rim);

    const sweepSign = tilt >= 0 ? 1 : -1;
    this.dynamicGroup.add(group);
    this.effects.push({
      mesh: group,
      life: 0.25,
      maxLife: 0.25,
      onUpdate: (t) => {
        const s = THREE.MathUtils.lerp(0.72, 1.42, 1 - Math.pow(1 - t, 2.6));
        group.scale.set(s, 1, s);
        arc.rotation.z = THREE.MathUtils.lerp(-0.55 * sweepSign, 0.55 * sweepSign, t);
        rim.rotation.z = arc.rotation.z;
        arcMat.opacity = Math.pow(1 - t, 1.25) * 0.96;
        rimMat.opacity = Math.pow(1 - t, 1.55) * 0.98;
      },
    });
    const tipPos = new THREE.Vector3(pos.x, pos.y + 1.5, pos.z).addScaledVector(flat, radius * 0.72);
    this.spawnFlash(tipPos, color, radius * 0.52, 0.16, true);
  }

  private spawnBladeWard(hero: HeroEntity, duration = 2.6, vfx?: SkinVfxColors): void {
    const color = vfx?.primary ?? (hero.team === 'blue' ? 0x60a5fa : 0xfb7185);
    const altCol = vfx?.core ?? 0xe0f2fe;
    const group = new THREE.Group();
    group.position.set(hero.pos.x, hero.pos.y + 1.5, hero.pos.z);

    // Orbiting energy ring
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.runeRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(2.6);
    group.add(ring);

    // 4 orbiting energy mini-blades reusing cached shardGeo
    const bladeMats: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const bm = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? altCol : color,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      bladeMats.push(bm);
      const blade = new THREE.Mesh(this.shardGeo, bm);
      blade.scale.set(0.85, 2.5, 0.35);
      blade.position.set(Math.cos(a) * 2.55, 0.15, Math.sin(a) * 2.55);
      blade.rotation.y = -a;
      blade.rotation.x = 0.25;
      group.add(blade);
    }

    this.dynamicGroup.add(group);
    this.effects.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      onUpdate: (t) => {
        group.position.set(hero.pos.x, hero.pos.y + 1.5, hero.pos.z);
        group.rotation.y += 0.14;
        const fade = t < 0.75 ? 1 : (1 - t) / 0.25;
        ringMat.opacity = 0.65 * fade;
        for (const bm of bladeMats) bm.opacity = 0.9 * fade;
      },
    });
  }

  private spawnCycloneSlash(hero: HeroEntity, color: number, radius = 8.5, vfx?: SkinVfxColors): void {
    const mainCol = vfx?.primary ?? color;
    const rimCol = vfx?.core ?? 0xffffff;
    const swirlCol = vfx?.secondary ?? 0x93c5fd;
    const group = new THREE.Group();
    group.position.set(hero.pos.x, hero.pos.y + 1.15, hero.pos.z);

    const crescentA = new THREE.Mesh(
      this.cycloneCrescentAGeo,
      new THREE.MeshBasicMaterial({
        map: this.slashTex,
        color: mainCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    crescentA.scale.setScalar(radius * 1.04);
    crescentA.rotation.x = -Math.PI / 2 + 0.14;
    crescentA.position.y = 0.35;
    group.add(crescentA);

    const crescentB = new THREE.Mesh(
      this.cycloneCrescentBGeo,
      new THREE.MeshBasicMaterial({
        map: this.slashTex,
        color: rimCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    crescentB.scale.setScalar(radius);
    crescentB.rotation.x = -Math.PI / 2 - 0.14;
    crescentB.position.y = 0.55;
    group.add(crescentB);

    const outerMat = new THREE.MeshBasicMaterial({
      color: mainCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(this.ringOuterGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;
    outer.scale.setScalar(radius);
    group.add(outer);

    const swirlMat = new THREE.MeshBasicMaterial({
      map: this.radarTex,
      color: swirlCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const swirl = new THREE.Mesh(this.decalPlaneGeo, swirlMat);
    swirl.scale.setScalar(radius * 2.05);
    swirl.position.y = -0.85;
    group.add(swirl);

    this.dynamicGroup.add(group);
    this.effects.push({
      mesh: group,
      life: 0.48,
      maxLife: 0.48,
      onUpdate: (t) => {
        group.position.set(hero.pos.x, hero.pos.y + 1.15, hero.pos.z);
        swirl.rotation.y = t * Math.PI * 4.2;
        crescentA.rotation.z = t * Math.PI * 5.2;
        crescentB.rotation.z = t * Math.PI * 5.2;
        const s = THREE.MathUtils.lerp(0.62, 1.18, 1 - Math.pow(1 - t, 2.5));
        outer.scale.setScalar(radius * s);
        crescentA.scale.setScalar(radius * 1.04 * s);
        crescentB.scale.setScalar(radius * 0.96 * s);
        const fade = Math.pow(1 - t, 1.35);
        outerMat.opacity = fade * 0.9;
        (crescentA.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;
        (crescentB.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
        swirlMat.opacity = fade * 0.62;
      },
    });
    this.spawnParticles(hero.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), mainCol, 16, 14, 6, 0.82);
  }

  private spawnEnergyRift(start: THREE.Vector3, dir: THREE.Vector3, length: number, color: number, vfx?: SkinVfxColors): void {
    const mainCol = vfx?.primary ?? color;
    const coreCol = vfx?.core ?? 0xffffff;
    const secCol = vfx?.secondary ?? 0x93c5fd;
    const flat = new THREE.Vector3(dir.x, 0, dir.z);
    if (flat.lengthSq() < 0.001) flat.set(0, 0, -1);
    flat.normalize();

    const end = start.clone().addScaledVector(flat, length);
    const mid = start.clone().lerp(end, 0.5);
    const beamStart = new THREE.Vector3(start.x, 1.45, start.z);
    const beamEnd = new THREE.Vector3(end.x, 1.45, end.z);

    // Sleek dual-core dimensional slash streak + crisp crossing tapered crescents across dash path
    this.spawnBeamEffect(beamStart, beamEnd, mainCol, 0.36, 0.44);
    this.spawnBeamEffect(beamStart, beamEnd, coreCol, 0.12, 0.30);
    this.spawnSlashArc(mid, flat, mainCol, 6.4, 0.38, coreCol);
    this.spawnSlashArc(end.clone().addScaledVector(flat, -1.5), flat, secCol, 7.2, -0.42, coreCol);

    // Glowing rift crack decals spaced cleanly along the ground line
    const count = Math.min(6, Math.max(3, Math.floor(length / 4.5)));
    for (let i = 0; i <= count; i++) {
      const dist = (length * i) / count;
      const p = new THREE.Vector3(start.x + flat.x * dist, 0.1, start.z + flat.z * dist);
      this.spawnGroundCrack(p, mainCol, 3.8 + (i % 2) * 0.9, 2.2);
      this.spawnParticles(new THREE.Vector3(p.x, 0.6, p.z), i % 2 === 0 ? coreCol : mainCol, 3, 7, 10, 0.6);
    }

    // Dual shockwave rings + crisp star flare burst at origin and exit point
    this.spawnDualShockwave(start, coreCol, mainCol, 5.8, 0.44);
    this.spawnDualShockwave(end, coreCol, secCol, 9.2, 0.56);
    this.spawnFlash(new THREE.Vector3(end.x, 1.6, end.z), mainCol, 6.4, 0.32, true);
  }

  // ==================== DAMAGE & REWARDS ====================
  private applyDamageToHero(
    target: HeroEntity,
    rawAmount: number,
    attackerId: string,
    attackerTeam: Team,
    isMagic = false,
    isCrit = false
  ): void {
    if (!target.alive || this.phase !== 'playing') return;
    const stats = this.getHeroStats(target);
    let resist = isMagic ? stats.armor * 0.45 : stats.armor;
    if (target.corrodeTimer > 0) resist *= 0.72; // Corrosive dart shreds armor
    const mult = 100 / (100 + Math.max(0, resist));
    let dmg = Math.max(4, Math.round(rawAmount * mult));

    // Interrupt recall
    if (target.recallTimer > 0) {
      target.recallTimer = 0;
      if (target.isPlayer) this.pushBanner('วาร์ปถูกขัดจังหวะ!', 'ได้รับความเสียหายระหว่างร่าย', 'neutral');
    }

    // Shield absorb
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
      if (absorbed > 0) this.spawnShieldRipple(target);
    }
    target.hp -= dmg;
    target.lastHitTime = this.matchTime;
    target.recentAttackers.set(attackerId, this.matchTime);
    triggerHitRecoil(target.anim, isCrit ? 0.88 : 0.55);

    // Lifesteal for attacker
    const attacker = this.heroes.find((h) => h.id === attackerId);
    if (attacker && attacker.alive && !isMagic) {
      const ls = this.getHeroStats(attacker).lifesteal;
      if (ls > 0) attacker.hp = Math.min(attacker.maxHp, attacker.hp + dmg * ls);
    }

    if (target.isPlayer) {
      this.damageFlash = Math.min(1, this.damageFlash + 0.48);
      this.audio.hurt();
      this.screenShake = Math.min(0.4, this.screenShake + 0.14);
    }
    if (attacker?.isPlayer) {
      this.hitMarkerTick++;
      this.hitMarkerKill = target.hp <= 0;
      this.audio.hitMarker(target.hp <= 0);
      this.addFloatingNumber(target.pos, `${isCrit ? '!' : ''}${dmg}`, isCrit ? '#fbbf24' : isMagic ? '#67e8f9' : '#f8fafc', isCrit);
    }

    if (target.hp <= 0) {
      target.hp = 0;
      this.handleHeroDeath(target, attackerId, attackerTeam);
    }
  }

  private handleHeroDeath(victim: HeroEntity, killerId: string, killerTeam: Team): void {
    victim.alive = false;
    victim.deaths += 1;
    victim.spree = 0;
    victim.recallTimer = 0;
    victim.shield = 0;
    victim.cloakTimer = 0;
    victim.cloakCanRevive = false;
    victim.corrodeTimer = 0;
    victim.lastDeathPos = victim.pos.clone();
    victim.respawnTimer = respawnTimeForLevel(victim.level);
    if (victim.model) victim.model.group.visible = false;
    this.spawnReviveBeacon(victim);
    if (victim.isPlayer) this.audio.playerDeath();

    this.spawnParticles(victim.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), victim.team === 'blue' ? 0x38bdf8 : 0xf87171, 16, 11, 15, 1.15);

    if (killerTeam === 'blue') this.blueKills += 1;
    else this.redKills += 1;

    const killer = this.heroes.find((h) => h.id === killerId);
    const killerLabel = killer ? killer.name : killerTeam === 'blue' ? 'ป้อมทีมน้ำเงิน' : 'ป้อมทีมแดง';

    if (killer) {
      killer.kills += 1;
      killer.spree += 1;
      const bounty = 300 + Math.min(200, (victim.level - 1) * 18);
      this.grantGoldExp(killer, bounty, 165 + victim.level * 22);
      if (killer.isPlayer) this.audio.gold();
    }

    // Grant assists to nearby recent attackers
    for (const [aid, time] of victim.recentAttackers.entries()) {
      if (aid === killerId || this.matchTime - time > 10) continue;
      const helper = this.heroes.find((h) => h.id === aid && h.team === killerTeam);
      if (helper) {
        helper.assists += 1;
        this.grantGoldExp(helper, 110, 75);
      }
    }
    victim.recentAttackers.clear();

    this.pushKillFeed(`${killerLabel} สังหาร ${victim.name}`, killerTeam);

    if (!this.firstBloodDone) {
      this.firstBloodDone = true;
      this.pushBanner('First Blood!', `${killerLabel} คว้าคิลแรกของเกม`, killerTeam);
    } else if (killer && killer.spree >= 3) {
      this.pushBanner(`${killer.name} สังหารต่อเนื่อง!`, `${killer.spree} คิลติดกัน`, killerTeam);
    } else if (victim.isPlayer) {
      this.pushBanner('คุณถูกสังหาร', `เกิดใหม่ใน ${victim.respawnTimer} วินาที`, 'red');
    } else if (killer?.isPlayer) {
      this.pushBanner(`สังหาร ${victim.name}!`, '+300 ทอง', 'gold');
    }
  }

  private applyDamageToMinion(m: MinionEntity, rawAmount: number, attackerId: string, isCrit = false): void {
    if (!m.alive) return;
    m.hp -= Math.round(rawAmount);
    const attacker = this.heroes.find((h) => h.id === attackerId);
    if (attacker?.isPlayer) {
      this.hitMarkerTick++;
      this.hitMarkerKill = m.hp <= 0;
      this.audio.hitMarker(m.hp <= 0);
      this.addFloatingNumber(m.pos, `${Math.round(rawAmount)}`, isCrit ? '#fbbf24' : '#e2e8f0', isCrit);
    }
    if (m.hp <= 0) {
      m.alive = false;
      this.dynamicGroup.remove(m.mesh);
      this.spawnParticles(m.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), m.team === 'blue' ? 0x38bdf8 : 0xf87171, 6, 6, 14, 0.7);
      // Grant EXP to nearby enemy heroes, gold to last hitter
      for (const h of this.heroes) {
        if (h.alive && h.team !== m.team && h.pos.distanceTo(m.pos) <= 28) {
          this.grantGoldExp(h, h.id === attackerId ? (m.ranged ? 28 : 38) : 6, m.ranged ? 42 : 52);
        }
      }
      if (attacker) {
        attacker.cs += 1;
        if (attacker.isPlayer) this.audio.gold();
      }
    }
  }

  private applyDamageToTower(t: TowerEntity, rawAmount: number, attackerId: string): void {
    if (!t.alive || this.phase !== 'playing') return;
    const attacker = this.heroes.find((h) => h.id === attackerId);
    // RoV sequential lane protection: invulnerable until front turret falls
    if (!isTowerVulnerable(t, this.towers)) {
      this.towerShieldPulse.set(t.id, 0.45);
      if (attacker?.isPlayer) {
        const blockerTier = getTowerBlockerTier(t, this.towers);
        this.addFloatingNumber(
          t.pos.clone().add(new THREE.Vector3(0, 7.2, 0)),
          blockerTier ? `ป้องกัน! (ทำลาย T${blockerTier} ก่อน)` : 'ป้องกัน!',
          '#67e8f9',
          false
        );
      }
      return;
    }

    t.hp -= Math.round(rawAmount);
    if (attacker?.isPlayer) {
      this.hitMarkerTick++;
      this.hitMarkerKill = t.hp <= 0;
      this.audio.hitMarker(t.hp <= 0);
      this.addFloatingNumber(t.pos.clone().add(new THREE.Vector3(0, 6.2, 0)), `${Math.round(rawAmount)}`, '#fb923c', false);
    }
    if (t.hp <= 0) {
      const wasNexusLocked = this.nexuses ? !isNexusVulnerable(t.team, this.towers) : false;
      t.hp = 0;
      t.alive = false;
      this.dynamicGroup.remove(t.refs.group);
      this.audio.towerDestroyed();
      this.spawnParticles(t.pos.clone().add(new THREE.Vector3(0, 6, 0)), 0xf97316, 28, 16, 18, 1.5);
      this.spawnRingEffect(t.pos, 0xf97316, 12, 0.65);
      this.screenShake = Math.min(0.55, this.screenShake + 0.35);

      // Update RoV protection shields & burst VFX for newly unlocked turret / Nexus
      const nextTierTower = this.towers.find(
        (other) => other.team === t.team && other.lane === t.lane && other.tier === t.tier + 1 && other.alive
      );
      if (nextTierTower) {
        this.spawnParticles(nextTierTower.pos.clone().add(new THREE.Vector3(0, 6, 0)), 0x67e8f9, 18, 12, 8, 1.25);
        this.spawnRingEffect(nextTierTower.pos, 0x67e8f9, 11, 0.7);
      }
      const nowNexusUnlocked = this.nexuses ? isNexusVulnerable(t.team, this.towers) : false;
      this.syncStructureShields();

      const destroyTeam: Team = t.team === 'blue' ? 'red' : 'blue';
      for (const h of this.heroes) {
        if (h.team === destroyTeam) {
          this.grantGoldExp(h, 180, 140);
        }
      }
      const laneName = t.lane === 'top' ? 'บน' : t.lane === 'mid' ? 'กลาง' : 'ล่าง';
      if (wasNexusLocked && nowNexusUnlocked && this.nexuses) {
        const targetNexus = this.nexuses[t.team];
        this.spawnParticles(targetNexus.pos.clone().add(new THREE.Vector3(0, 6.2, 0)), 0xfde047, 32, 16, 10, 1.6);
        this.spawnRingEffect(targetNexus.pos, 0xfde047, 18, 0.9);
        this.pushBanner(
          t.team === 'red' ? 'เกราะฐานหลักศัตรูแตกแล้ว!' : 'เกราะฐานหลักฝั่งเราแตกแล้ว!',
          `ป้อมหน้าฐานเลน${laneName}ล่ม · โจมตี Core/Nexus ได้แล้ว!`,
          destroyTeam
        );
      } else {
        this.pushBanner(
          t.team === 'red' ? `ป้อมศัตรู T${t.tier} ถูกทำลาย!` : `ป้อมฝั่งเรา T${t.tier} ถูกทำลาย!`,
          `เลน${laneName} · ทั้งทีมได้รับ +180 ทอง`,
          destroyTeam
        );
      }
      this.pushKillFeed(`ป้อม T${t.tier} เลน${laneName} ฝั่ง${t.team === 'blue' ? 'น้ำเงิน' : 'แดง'} ถูกทำลาย`, destroyTeam);
    }
  }

  private applyDamageToNexus(n: NexusEntity, rawAmount: number, attackerId: string): void {
    if (!n.alive || this.phase !== 'playing') return;
    const attacker = this.heroes.find((h) => h.id === attackerId);
    // RoV Core / Nexus protection: invulnerable until at least 1 Tier-3 base turret is destroyed
    if (!isNexusVulnerable(n.team, this.towers)) {
      this.towerShieldPulse.set(n.id, 0.5);
      if (attacker?.isPlayer) {
        this.addFloatingNumber(
          n.pos.clone().add(new THREE.Vector3(0, 7.6, 0)),
          'ป้องกัน! (ทำลายป้อมหน้าฐานก่อน)',
          '#67e8f9',
          true
        );
      }
      return;
    }

    n.hp -= Math.round(rawAmount);
    if (attacker?.isPlayer) {
      this.hitMarkerTick++;
      this.audio.hitMarker(n.hp <= 0);
      this.addFloatingNumber(n.pos.clone().add(new THREE.Vector3(0, 6.2, 0)), `${Math.round(rawAmount)}`, '#fde047', true);
    }
    if (n.hp <= 0) {
      n.hp = 0;
      n.alive = false;
      this.spawnParticles(n.pos.clone().add(new THREE.Vector3(0, 6, 0)), 0xfde047, 45, 20, 16, 1.9);
      this.spawnRingEffect(n.pos, 0xfde047, 22, 0.9);
      this.winner = n.team === 'red' ? 'blue' : 'red';
      this.phase = 'ended';
      this.exitPointerLock();
      if (this.winner === 'blue') this.audio.victory();
      else this.audio.defeat();
      this.pushBanner(this.winner === 'blue' ? 'ชัยชนะ!' : 'พ่ายแพ้!', 'Nexus ถูกทำลายแล้ว', this.winner);
      this.emitSnapshot();
    }
  }

  private applyDamageToMonster(m: JungleMonsterEntity, rawAmount: number, attackerId: string, isCrit = false): void {
    if (!m.alive || this.phase !== 'playing') return;
    const attacker = this.heroes.find((h) => h.id === attackerId);
    if (m.resetting) {
      // Monster returning to spawn ignores damage/re-aggro until healed home (prevents infinite kiting)
      if (attacker?.isPlayer) {
        this.addFloatingNumber(
          m.pos.clone().add(new THREE.Vector3(0, m.kind === 'dragon' || m.kind === 'baron' ? 5.2 : 2.6, 0)),
          'กำลังกลับจุดเกิด',
          '#fde047',
          false
        );
      }
      return;
    }
    const dmg = Math.max(1, Math.round(rawAmount));
    m.hp -= dmg;
    if (attacker) m.aggroTargetId = attacker.id;
    if (attacker?.isPlayer) {
      this.hitMarkerTick++;
      this.hitMarkerKill = m.hp <= 0;
      this.audio.hitMarker(m.hp <= 0);
      this.addFloatingNumber(
        m.pos.clone().add(new THREE.Vector3(0, m.kind === 'dragon' || m.kind === 'baron' ? 5.2 : 2.6, 0)),
        `${isCrit ? '!' : ''}${dmg}`,
        isCrit ? '#fbbf24' : '#f8fafc',
        isCrit
      );
    }
    if (m.hp <= 0) {
      m.hp = 0;
      m.alive = false;
      this.dynamicGroup.remove(m.mesh);
      const burstCol =
        m.kind === 'dragon'
          ? 0xfbbf24
          : m.kind === 'baron'
            ? 0xa855f7
            : m.kind === 'blue_buff'
              ? 0x38bdf8
              : m.kind === 'red_buff'
                ? 0xf97316
                : 0xa3e635;
      this.spawnParticles(m.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), burstCol, m.def.teamWideReward ? 34 : 14, 14, 12, m.def.teamWideReward ? 1.55 : 0.95);
      this.spawnRingEffect(m.pos, burstCol, m.def.teamWideReward ? 16 : 6.5, m.def.teamWideReward ? 0.8 : 0.45);

      if (attacker) {
        if (m.def.teamWideReward) {
          for (const mate of this.heroes) {
            if (mate.team === attacker.team) {
              this.grantGoldExp(mate, m.def.goldReward, m.def.expReward);
              if (m.kind === 'dragon') {
                mate.dragonBuffTimer = DRAGON_BUFF_DURATION;
              } else if (m.kind === 'baron') {
                mate.baronBuffTimer = BARON_BUFF_DURATION;
                mate.shield = Math.max(mate.shield, 350);
                mate.shieldTimer = Math.max(mate.shieldTimer, 18);
              }
            }
          }
          const isBlue = attacker.team === 'blue';
          this.pushBanner(
            isBlue ? `ทีมเราสังหาร ${m.name}!` : `ทีมศัตรูสังหาร ${m.name}!`,
            m.kind === 'dragon'
              ? `ทั้งทีม +${m.def.goldReward} ทอง · บัฟมังกร ATK/AP +20%`
              : `ทั้งทีม +${m.def.goldReward} ทอง · บัฟอสูรโบราณ ATK/AP +30% + โล่ 350`,
            m.kind === 'dragon' ? 'gold' : attacker.team
          );
          this.pushKillFeed(`${attacker.name} สังหาร ${m.name}!`, attacker.team);
          this.audio.towerDestroyed();
        } else {
          this.grantGoldExp(attacker, m.def.goldReward, m.def.expReward);
          attacker.cs += 1;
          if (m.kind === 'blue_buff') {
            attacker.blueBuffTimer = BLUE_BUFF_DURATION;
            if (attacker.isPlayer) {
              this.pushBanner('ได้รับบัฟฟ้า (Blue Buff)!', 'ลดคูลดาวน์ +25% · ฟื้นมานาไว · พลังเวทย์ +15%', 'blue');
              this.audio.levelUp();
            }
          } else if (m.kind === 'red_buff') {
            attacker.redBuffTimer = RED_BUFF_DURATION;
            if (attacker.isPlayer) {
              this.pushBanner('ได้รับบัฟแดง (Red Buff)!', 'พลังโจมตี +22% · วิ่งเร็ว +18%', 'red');
              this.audio.levelUp();
            }
          } else if (attacker.isPlayer) {
            this.audio.gold();
          }
        }
      }

      // Schedule camp respawn once all units belonging to this camp are defeated
      const stillAlive = this.monsters.some((other) => other.campId === m.campId && other.alive);
      if (!stillAlive && !this.campRespawnTimers.has(m.campId)) {
        this.campRespawnTimers.set(m.campId, m.def.respawnSec);
      }
    }
  }

  private grantGoldExp(h: HeroEntity, gold: number, exp: number): void {
    h.gold += Math.round(gold);
    if (h.level >= MAX_LEVEL) return;
    h.exp += exp;
    while (h.level < MAX_LEVEL && h.exp >= expRequiredForLevel(h.level)) {
      h.exp -= expRequiredForLevel(h.level);
      h.level += 1;
      h.skillPoints += 1;
      this.recalcHeroStats(h, true);
      if (h.isPlayer) {
        this.audio.levelUp();
        this.pushBanner(`เลเวลอัป! Lv.${h.level}`, 'ได้แต้มอัปเกรดสกิล +1 (กดปุ่ม + ที่ไอคอนสกิล)', 'gold');
      } else {
        // Bots auto-upgrade R -> E -> Q priority
        if (h.level === 6 || h.level === 11) {
          h.skills.r.level = Math.min(3, h.skills.r.level + 1);
          h.skillPoints -= 1;
        } else {
          const targetKey: SkillKey = h.skills.q.level <= h.skills.e.level ? 'q' : 'e';
          if (h.skills[targetKey].level < 5) {
            h.skills[targetKey].level += 1;
            h.skillPoints -= 1;
          }
        }
      }
      this.spawnRingEffect(h.pos, 0xfde047, 5.5, 0.65);
    }
  }

  // ==================== ATTACKS & SKILLS ====================
  private getLookDirection(h: HeroEntity, out: THREE.Vector3): THREE.Vector3 {
    const cp = Math.cos(h.pitch);
    out.set(-Math.sin(h.yaw) * cp, Math.sin(h.pitch), -Math.cos(h.yaw) * cp).normalize();
    return out;
  }

  // Compute weapon origin & direction — aligns with center crosshair ray in both First-Person and Third-Person
  private getAimOriginAndDir(h: HeroEntity): { origin: THREE.Vector3; dir: THREE.Vector3 } {
    if (h.isPlayer) {
      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      if (this.cameraMode === 'first') {
        const right = new THREE.Vector3(Math.cos(h.yaw), 0, -Math.sin(h.yaw));
        const origin = this.camera.position.clone().addScaledVector(camDir, 0.7).addScaledVector(right, 0.14);
        return { origin, dir: camDir };
      }
      const targetPoint = this.camera.position.clone().addScaledVector(camDir, 44);
      const right = new THREE.Vector3(Math.cos(h.yaw), 0, -Math.sin(h.yaw));
      const origin = h.pos.clone().add(new THREE.Vector3(0, 1.9, 0)).addScaledVector(right, 0.45);
      const dir = targetPoint.sub(origin).normalize();
      return { origin, dir };
    }
    const origin = h.pos.clone().add(new THREE.Vector3(0, 1.95, 0));
    const dir = this.getLookDirection(h, _v2).clone();
    const spread = DIFFICULTY_CONFIG[this.difficulty].aimSpread;
    if (spread > 0) {
      const yawJitter = (Math.random() - 0.5) * spread;
      const cos = Math.cos(yawJitter);
      const sin = Math.sin(yawJitter);
      const nx = dir.x * cos - dir.z * sin;
      const nz = dir.x * sin + dir.z * cos;
      dir.x = nx;
      dir.z = nz;
      dir.normalize();
    }
    return { origin, dir };
  }

  private firePrimary(h: HeroEntity): void {
    if (!h.alive || h.stunTimer > 0 || h.attackCooldown > 0) return;
    if (h.recallTimer > 0) h.recallTimer = 0;

    const def = HEROES[h.heroId];
    const stats = this.getHeroStats(h);
    h.attackCooldown = 1 / stats.attackSpeed;
    const ambushBonus = h.cloakTimer > 0 ? 1.4 : 1.0;
    if (h.cloakTimer > 0) {
      h.cloakTimer = 0;
      h.cloakCanRevive = false;
    }
    const isCrit = Math.random() < stats.critChance;
    const dmg = stats.damage * (isCrit ? 1.75 : 1.0) * ambushBonus;

    const { origin, dir } = this.getAimOriginAndDir(h);

    if (h.isPlayer) {
      if (h.heroId === 'gunner') this.audio.shootGun();
      else if (h.heroId === 'mage') this.audio.shootMage();
      else if (h.heroId === 'wisp') this.audio.shootDart();
      else if (h.heroId === 'blade') this.audio.slashSword();
      else this.audio.swingHammer();
    }
    h.swingAnim = 1;

    const vfx = this.getHeroSkinVfx(h);
    if (def.isMelee) {
      const range = def.attackRange + 1.2;
      const hitPos = h.pos.clone().addScaledVector(dir, 2.8);
      if (h.heroId === 'blade') {
        const combo = ((h.bladeCombo ?? 0) + 1) % 3;
        h.bladeCombo = combo;
        triggerHeroAction(h.anim, 'primary', 0.34, combo);
        const color = vfx?.primary ?? (h.team === 'blue' ? 0x38bdf8 : 0xfb7185);
        const rimCol = vfx?.core ?? 0xffffff;
        const tilt = combo === 0 ? 0.36 : combo === 1 ? -0.36 : 1.18;
        const arcR = combo === 2 ? 5.9 : 5.2;
        this.spawnSlashArc(h.pos, dir, color, arcR, tilt, rimCol);
        if (combo === 2) {
          this.spawnFlash(hitPos.clone().add(new THREE.Vector3(0, 1.4, 0)), rimCol, 3.8, 0.18, true);
        }
        this.spawnParticles(hitPos.clone().add(new THREE.Vector3(0, 1.35, 0)), color, combo === 2 ? 8 : 5, 10, 8, 0.68);
      } else {
        // Wide melee cleave arc in front of Tank with skin-matched armor impact sparks
        triggerHeroAction(h.anim, 'primary', 0.38);
        const colA = vfx?.secondary ?? 0xfbbf24;
        const colB = vfx?.primary ?? 0x38bdf8;
        this.spawnDualShockwave(hitPos, colA, colB, 4.4, 0.3);
        this.spawnParticles(hitPos.clone().add(new THREE.Vector3(0, 1.1, 0)), colB, 5, 8, 12, 0.65);
        this.spawnParticles(hitPos.clone().add(new THREE.Vector3(0, 1.1, 0)), colA, 4, 7, 14, 0.6);
      }
      this.dealConeDamage(h, range, 0.25, dmg, false, isCrit);
    } else if (h.heroId === 'wisp') {
      triggerHeroAction(h.anim, 'primary', 0.24);
      const color = vfx?.primary ?? (h.team === 'blue' ? 0x2dd4bf : 0xfb7185);
      const healAmt = 26 + stats.ap * 0.55;
      const muzzle = origin.clone().addScaledVector(dir, 1.25);
      this.spawnMuzzleFlash(muzzle, dir, color, 0.75);
      this.spawnProjectile(h.team, h.id, muzzle, dir.multiplyScalar(def.projectileSpeed), 0.48, dmg, true, 0, 0, 1.05, color, isCrit || ambushBonus > 1, undefined, undefined, {
        canHealAllies: true,
        healAmount: healAmt,
        corrodeDuration: 2.4,
        corrodeDps: 10 + stats.ap * 0.16,
      }, 'wisp_dart', vfx);
    } else if (h.heroId === 'gunner') {
      triggerHeroAction(h.anim, 'primary', 0.18);
      const color = vfx?.primary ?? (h.team === 'blue' ? 0xfbbf24 : 0xfb7185);
      const sparkCol = vfx?.core ?? 0xfde047;
      const muzzlePos = origin.clone().addScaledVector(dir, 1.35);
      const rightDir = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      this.spawnMuzzleFlash(muzzlePos, dir, color, 0.95);
      this.spawnShellCasing(origin.clone().addScaledVector(dir, 0.6).addScaledVector(rightDir, 0.35), rightDir);
      this.spawnParticles(muzzlePos, sparkCol, 3, 7, 6, 0.42);
      this.spawnProjectile(h.team, h.id, muzzlePos, dir.multiplyScalar(def.projectileSpeed), 0.42, dmg, false, 0, 0, 1.05, color, isCrit, undefined, undefined, undefined, 'gunner_bullet', vfx);
    } else {
      triggerHeroAction(h.anim, 'primary', 0.28);
      const color = vfx?.primary ?? (h.team === 'blue' ? 0xc084fc : 0xfb7185);
      const muzzle = origin.clone().addScaledVector(dir, 1.25);
      this.spawnMuzzleFlash(muzzle, dir, color, 0.88);
      this.spawnProjectile(h.team, h.id, muzzle, dir.multiplyScalar(def.projectileSpeed), 0.45, dmg, true, 0, 0, 1.1, color, isCrit, undefined, undefined, undefined, 'mage_rmb', vfx);
    }
  }

  private fireSecondary(h: HeroEntity): void {
    if (!h.alive || h.stunTimer > 0 || h.rmbCooldown > 0) return;
    const def = HEROES[h.heroId];
    if (h.mana < def.rmbManaCost) return;
    const stats = this.getHeroStats(h);
    h.mana -= def.rmbManaCost;
    h.rmbCooldown = def.rmbCooldown * (1 - stats.cdr);
    if (h.recallTimer > 0) h.recallTimer = 0;
    const ambushBonus = h.cloakTimer > 0 ? 1.35 : 1.0;
    if (h.cloakTimer > 0) {
      h.cloakTimer = 0;
      h.cloakCanRevive = false;
    }

    const { origin, dir } = this.getAimOriginAndDir(h);
    const vfx = this.getHeroSkinVfx(h);
    h.swingAnim = 1.2;

    if (h.heroId === 'gunner') {
      if (h.isPlayer) this.audio.shootGun();
      triggerHeroAction(h.anim, 'rmb', 0.24);
      const dmg = stats.damage * 1.15;
      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      const muzzle = origin.clone().addScaledVector(dir, 1.35);
      const mainCol = vfx?.primary ?? 0x7dd3fc;
      const altCol = vfx?.secondary ?? 0xfbbf24;
      const sparkCol = vfx?.core ?? 0xfde047;
      this.spawnMuzzleFlash(muzzle, dir, mainCol, 1.25);
      this.spawnShellCasing(origin.clone().addScaledVector(dir, 0.65).addScaledVector(side, 0.35), side);
      this.spawnShellCasing(origin.clone().addScaledVector(dir, 0.55).addScaledVector(side, 0.5), side);
      this.spawnParticles(muzzle, sparkCol, 5, 9, 6, 0.5);
      this.spawnProjectile(h.team, h.id, origin.clone().addScaledVector(dir, 1.3), dir.clone().multiplyScalar(92), 0.5, dmg, false, 0, 0, 0.9, mainCol, true, undefined, undefined, undefined, 'gunner_bullet', vfx);
      this.spawnProjectile(h.team, h.id, origin.clone().addScaledVector(dir, 1.3).addScaledVector(side, 0.45), dir.clone().multiplyScalar(92), 0.45, dmg * 0.72, false, 0, 0, 0.9, altCol, false, undefined, undefined, undefined, 'gunner_bullet', vfx);
    } else if (h.heroId === 'mage') {
      if (h.isPlayer) this.audio.shootMage();
      triggerHeroAction(h.anim, 'rmb', 0.32);
      const dmg = stats.ap * 1.15 + 32;
      const muzzle = origin.clone().addScaledVector(dir, 1.25);
      const mainCol = vfx?.primary ?? 0xa855f7;
      this.spawnMuzzleFlash(muzzle, dir, mainCol, 1.15);
      this.spawnProjectile(h.team, h.id, muzzle, dir.clone().multiplyScalar(64), 0.68, dmg, true, 2.5, 2.2, 1.1, mainCol, false, undefined, undefined, undefined, 'mage_rmb', vfx);
    } else if (h.heroId === 'wisp') {
      if (h.isPlayer) this.audio.shootDart();
      triggerHeroAction(h.anim, 'rmb', 0.28);
      const dmg = (stats.damage * 0.72 + stats.ap * 0.45) * ambushBonus;
      const healAmt = 24 + stats.ap * 0.42;
      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      const color = vfx?.primary ?? (h.team === 'blue' ? 0x22d3ee : 0xfb7185);
      this.spawnMuzzleFlash(origin.clone().addScaledVector(dir, 1.25), dir, color, 0.95);
      for (const spread of [-0.075, 0, 0.075]) {
        const dVec = dir.clone().addScaledVector(side, spread).normalize();
        this.spawnProjectile(h.team, h.id, origin.clone().addScaledVector(dVec, 1.25), dVec.multiplyScalar(78), 0.44, dmg, true, 0, 1.5, 0.95, color, spread === 0, undefined, undefined, {
          canHealAllies: true,
          healAmount: healAmt,
          corrodeDuration: 3.0,
          corrodeDps: 12 + stats.ap * 0.18,
        }, 'wisp_dart', vfx);
      }
    } else if (h.heroId === 'blade') {
      // Blade RMB: short forward dash-slash releasing a skin-themed energy sword wave
      if (h.isPlayer) this.audio.slashSword();
      triggerHeroAction(h.anim, 'rmb', 0.36);
      const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
      h.dashVel.copy(flat).multiplyScalar(32);
      h.dashTimer = 0.2;
      const dmg = stats.damage * 1.45 + 22;
      const color = vfx?.primary ?? (h.team === 'blue' ? 0x60a5fa : 0xfb7185);
      const rimCol = vfx?.core ?? 0xffffff;
      this.spawnSlashArc(h.pos, flat, color, 6.2, 0.08, rimCol);
      this.spawnFlash(h.pos.clone().add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(flat, 2.2), color, 3.6, 0.2, true);
      this.spawnBeamEffect(h.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), h.pos.clone().addScaledVector(flat, 7.5).add(new THREE.Vector3(0, 1.4, 0)), color, 0.16, 0.24);
      this.dealLineDamage(h, origin, flat, 10.5, 2.2, dmg, false);
      this.spawnProjectile(h.team, h.id, origin.clone().addScaledVector(flat, 1.6), flat.clone().multiplyScalar(50), 0.85, dmg * 0.65, true, 2.6, 1.8, 0.36, color, true, undefined, undefined, undefined, 'tank_wave', vfx);
    } else {
      if (h.isPlayer) this.audio.stunSlam();
      triggerHeroAction(h.anim, 'rmb', 0.42);
      const dmg = stats.damage * 1.35 + 25;
      const waveCol = vfx?.primary ?? 0x38bdf8;
      this.spawnGroundCrack(h.pos.clone().addScaledVector(dir, 2.4), waveCol, 4.6, 2.0);
      this.spawnProjectile(h.team, h.id, origin.clone().add(new THREE.Vector3(0, -1.0, 0)).addScaledVector(dir, 1.6), new THREE.Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(32), 1.4, dmg, true, 3.8, 1.8, 0.55, waveCol, false, undefined, undefined, undefined, 'tank_wave', vfx);
    }
  }

  private tryCastSkill(h: HeroEntity, key: SkillKey): boolean {
    if (!h.alive || h.stunTimer > 0) return false;
    const sk = h.skills[key];
    const def = HEROES[h.heroId].skills[key];
    if (sk.level <= 0 || sk.cd > 0 || h.mana < def.manaCost) return false;

    const stats = this.getHeroStats(h);
    h.mana -= def.manaCost;
    const cd = def.cooldown * (1 - stats.cdr) * (1 - (sk.level - 1) * 0.05);
    sk.cd = cd;
    sk.maxCd = cd;
    if (h.recallTimer > 0) h.recallTimer = 0;

    const { origin, dir } = this.getAimOriginAndDir(h);
    const flatDir = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    const lvlScale = 1 + (sk.level - 1) * 0.24;
    const vfx = this.getHeroSkinVfx(h);

    if (h.heroId === 'gunner') {
      if (key === 'q') {
        // ระเบิดเพลิง AOE Grenade with curved arc trail + lingering skin-themed blast ring
        if (h.isPlayer) this.audio.explosion();
        triggerHeroAction(h.anim, 'q', 0.34);
        const qCol = vfx?.primary ?? 0xf97316;
        this.spawnMuzzleFlash(origin.clone().addScaledVector(dir, 1.25), dir, qCol, 1.15);
        const dmg = (105 + stats.damage * 1.25 + stats.ap * 0.8) * lvlScale;
        this.spawnProjectile(h.team, h.id, origin.addScaledVector(dir, 1.4), dir.multiplyScalar(36).add(new THREE.Vector3(0, 6.2, 0)), 0.75, dmg, true, 8.5, 1.5, 1.4, qCol, true, undefined, undefined, undefined, 'gunner_q', vfx);
      } else if (key === 'e') {
        // พุ่งถอยหลัง Tactical dash back with skin-themed jetpack exhaust & side wind streaks
        if (h.isPlayer) this.audio.dash();
        triggerHeroAction(h.anim, 'e', 0.36);
        const eCol = vfx?.primary ?? 0x38bdf8;
        h.dashVel.copy(flatDir).multiplyScalar(-34);
        h.dashTimer = 0.24;
        h.speedBuffTimer = 2.6;
        h.vel.y = 6.5;
        this.spawnWindStreaks(h.pos, flatDir.clone().negate(), eCol, vfx);
        this.spawnRingEffect(h.pos, eCol, 4.5, 0.32);
      } else {
        // ยิงเลเซอร์ทะลุ Piercing Railgun Laser with converging charge beam & skin-themed scorch line
        triggerHeroAction(h.anim, 'r', 0.48);
        if (h.isPlayer) {
          this.audio.laser();
          this.screenShake = Math.min(0.45, this.screenShake + 0.28);
        }
        const range = 62;
        this.spawnChargingLaser(origin, dir, range, vfx?.primary ?? 0xfbbf24, vfx);
        const dmg = (240 + stats.damage * 2.2 + stats.ap * 1.1) * lvlScale;
        this.dealLineDamage(h, origin, dir, range, 2.2, dmg, true);
      }
    } else if (h.heroId === 'mage') {
      if (key === 'q') {
        // กำแพงน้ำแข็ง Sculpted crystalline wall + shattering shards matching active skin
        if (h.isPlayer) this.audio.iceWall();
        triggerHeroAction(h.anim, 'q', 0.38);
        const wallCenter = h.pos.clone().addScaledVector(flatDir, 10.5);
        wallCenter.y = 2.4;
        const isWideX = Math.abs(flatDir.z) >= Math.abs(flatDir.x);
        const wallGroup = this.createIceWallGroup(wallCenter, isWideX, vfx);
        wallGroup.scale.y = 0.05;
        this.dynamicGroup.add(wallGroup);
        const obs: AabbObstacle = {
          minX: wallCenter.x - (isWideX ? 5.75 : 0.9),
          maxX: wallCenter.x + (isWideX ? 5.75 : 0.9),
          minZ: wallCenter.z - (isWideX ? 0.9 : 5.75),
          maxZ: wallCenter.z + (isWideX ? 0.9 : 5.75),
          height: 4.8,
          temp: true,
        };
        this.obstacles.push(obs);
        this.iceWalls.push({ mesh: wallGroup, obstacle: obs, remaining: 4.5, age: 0, center: wallCenter.clone(), vfxColors: vfx });
        const dmg = (78 + stats.ap * 1.05) * lvlScale;
        this.dealRadiusDamage(h, wallCenter, 7.2, dmg, true, 2.5, 0);
        this.spawnDualShockwave(wallCenter, vfx?.core ?? 0xe0f2fe, vfx?.primary ?? 0x22d3ee, 6.2, 0.42);
        this.spawnShardBurst(wallCenter, vfx?.primary ?? 0x67e8f9, 16, 10, 14, 1.1, true);
        this.spawnParticles(wallCenter, vfx?.secondary ?? 0xbae6fd, 10, 7, 10, 0.85);
      } else if (key === 'e') {
        // ลูกไฟพื้นที่ Fireball AOE that inscribes an arcane rune circle & erupts into a skin-themed pillar
        if (h.isPlayer) this.audio.explosion();
        triggerHeroAction(h.anim, 'e', 0.36);
        const muzzle = origin.clone().addScaledVector(dir, 1.35);
        const eCol = vfx?.primary ?? 0xef4444;
        this.spawnMuzzleFlash(muzzle, dir, eCol, 1.25);
        const dmg = (135 + stats.ap * 1.65) * lvlScale;
        this.spawnProjectile(h.team, h.id, muzzle, dir.multiplyScalar(42), 0.9, dmg, true, 9.5, 0, 1.8, eCol, true, undefined, undefined, undefined, 'mage_e', vfx);
      } else {
        // พายุสายฟ้า Expanding magic rune circle + forked lightning bolts matching active skin
        if (h.isPlayer) this.audio.lightning();
        triggerHeroAction(h.anim, 'r', 0.55);
        const targetPos = h.pos.clone().addScaledVector(flatDir, 22);
        targetPos.y = 0.25;
        const radius = 11;
        const boltCol = vfx?.primary ?? 0xa855f7;
        const flashCol = vfx?.core ?? 0xf5d0fe;
        const { group: zoneGroup, outerRing } = this.createLightningRuneZone(targetPos, radius, vfx);
        this.dynamicGroup.add(zoneGroup);
        this.spawnLightningBolt(new THREE.Vector3(targetPos.x, 26, targetPos.z), targetPos, boltCol, 0.42);
        this.spawnFlash(targetPos, flashCol, 5.2, 0.28, true);
        this.spawnDualShockwave(targetPos, flashCol, boltCol, radius * 1.15, 0.65);
        this.hazards.push({
          team: h.team,
          ownerId: h.id,
          pos: targetPos,
          radius,
          remaining: 4.2,
          tickTimer: 0.1,
          damagePerTick: (95 + stats.ap * 0.92) * lvlScale,
          slowDuration: 1.4,
          kind: 'lightning',
          vfxColors: vfx,
          mesh: zoneGroup,
          outerRing,
        });
      }
    } else if (h.heroId === 'wisp') {
      if (key === 'q') {
        // Nano-Dart Triage: Long-range skin-themed bio-needle dart
        if (h.isPlayer) this.audio.shootDart();
        triggerHeroAction(h.anim, 'q', 0.3);
        h.swingAnim = 1.1;
        const ambushMult = h.cloakTimer > 0 ? 1.35 : 1.0;
        if (h.cloakTimer > 0) {
          h.cloakTimer = 0;
          h.cloakCanRevive = false;
        }
        const dmg = (105 + stats.ap * 1.4 + stats.damage * 0.55) * lvlScale * ambushMult;
        const healAmt = (135 + stats.ap * 1.55) * lvlScale;
        const color = vfx?.primary ?? (h.team === 'blue' ? 0x14b8a6 : 0xf43f5e);
        const muzzle = origin.clone().addScaledVector(dir, 1.3);
        this.spawnMuzzleFlash(muzzle, dir, color, 1.1);
        this.spawnProjectile(h.team, h.id, muzzle, dir.multiplyScalar(96), 0.72, dmg, true, 0, 1.8, 1.15, color, true, undefined, undefined, {
          canHealAllies: true,
          healAmount: healAmt,
          hasteOnHeal: true,
          corrodeDuration: 4.0,
          corrodeDps: (22 + stats.ap * 0.34) * lvlScale,
        }, 'wisp_dart', vfx);
        this.spawnParticles(origin, color, 8, 6, 4, 0.65);
      } else if (key === 'e') {
        // Wisp Drone: Skin-matched rotating ground scanner + heal stream + enemy reveal tethers
        if (h.isPlayer) this.audio.droneDeploy();
        triggerHeroAction(h.anim, 'e', 0.38);
        this.deployWispDrone(h, (44 + stats.ap * 0.48) * lvlScale, 9.0 + (sk.level - 1) * 0.8);
      } else {
        // Umbra Cloak: Skin-themed shatter burst before fading out
        if (h.isPlayer) this.audio.cloak();
        triggerHeroAction(h.anim, 'r', 0.46);
        const duration = 4.5 + (sk.level - 1) * 0.65;
        h.cloakTimer = duration;
        h.cloakCanRevive = true;
        h.speedBuffTimer = Math.max(h.speedBuffTimer, duration * 0.85);
        const burstPos = h.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
        this.spawnShardBurst(burstPos, vfx?.emissive ?? 0x0f172a, 18, 11, 2, 1.25, Boolean(vfx));
        this.spawnShardBurst(burstPos, vfx?.secondary ?? 0x4f46e5, 10, 9, 1, 0.9, true);
        this.spawnDualShockwave(h.pos, vfx?.primary ?? 0x22d3ee, vfx?.secondary ?? 0x818cf8, 5.4, 0.55);
        this.spawnParticles(burstPos, vfx?.core ?? 0x22d3ee, 10, 8, 2, 0.72);

        const revived = this.tryReviveNearbyAlly(h, 13);
        if (!revived) {
          const pulseHeal = (85 + stats.ap * 0.85) * lvlScale;
          for (const ally of this.heroes) {
            if (ally.alive && ally.team === h.team && ally.pos.distanceTo(h.pos) <= 10) {
              this.applyHealToHero(ally, pulseHeal, h.id, true);
            }
          }
          if (h.isPlayer) {
            this.pushBanner('Umbra Cloak ทำงาน!', 'พรางตัว & เร่งความเร็ว · เข้าใกล้เพื่อนที่ล้มเพื่อชุบชีวิตทันที', 'blue');
          }
        }
      }
    } else if (h.heroId === 'blade') {
      const color = vfx?.primary ?? (h.team === 'blue' ? 0x60a5fa : 0xfb7185);
      if (key === 'q') {
        // ม่านดาบปัดป้อง: orbiting skin-themed blade ward shield + close deflect slash
        if (h.isPlayer) this.audio.parryWard();
        triggerHeroAction(h.anim, 'q', 0.42);
        const shieldAmt = (165 + stats.damage * 1.4 + stats.maxHp * 0.14) * lvlScale;
        h.shield = Math.max(h.shield, shieldAmt);
        h.shieldTimer = 2.8;
        this.spawnBladeWard(h, 2.8, vfx);
        this.spawnDualShockwave(h.pos, vfx?.core ?? 0xe0f2fe, color, 5.4, 0.42);
        const dmg = (70 + stats.damage * 0.95) * lvlScale;
        this.dealRadiusDamage(h, h.pos, 6.2, dmg, false, 1.2, 0.35);
      } else if (key === 'e') {
        // พายุคมดาบ: spinning AOE slash pulling nearby enemies slightly inward
        if (h.isPlayer) this.audio.spinSlash();
        triggerHeroAction(h.anim, 'e', 0.44);
        h.bladeSpinTimer = 0.42;
        const dmg = (115 + stats.damage * 1.4 + stats.ap * 0.5) * lvlScale;
        const radius = 8.8;
        this.spawnCycloneSlash(h, color, radius, vfx);
        // Pull nearby enemy heroes/minions slightly toward Blade for follow-up combo
        for (const enemy of this.heroes) {
          if (!enemy.alive || enemy.team === h.team) continue;
          const d = enemy.pos.distanceTo(h.pos);
          if (d > 2.2 && d <= radius + 1.2) {
            const pull = h.pos.clone().sub(enemy.pos).setY(0).normalize();
            enemy.pos.addScaledVector(pull, Math.min(2.6, d - 2.0));
            this.resolvePositionCollision(enemy.pos, HERO_RADIUS);
          }
        }
        this.dealRadiusDamage(h, h.pos, radius, dmg, false, 1.4, 0);
      } else {
        // ดาบผ่ามิติ: ultra-fast long dash through enemies leaving skin-themed energy rift & dual shockwave
        triggerHeroAction(h.anim, 'r', 0.46);
        if (h.isPlayer) {
          this.audio.riftDash();
          this.screenShake = Math.min(0.5, this.screenShake + 0.32);
        }
        const startPos = h.pos.clone();
        const dashDist = 21;
        h.dashVel.copy(flatDir).multiplyScalar(58);
        h.dashTimer = 0.32;
        h.speedBuffTimer = Math.max(h.speedBuffTimer, 2.2);
        const dmg = (210 + stats.damage * 2.15 + stats.ap * 0.85) * lvlScale;
        this.spawnEnergyRift(startPos, flatDir, dashDist, color, vfx);
        this.dealLineDamage(h, origin, flatDir, dashDist + 2.5, 3.0, dmg, true);
      }
    } else {
      // Tank
      if (key === 'q') {
        // พุ่งชน Shield Charge forward with skin-themed impact & ground crack
        if (h.isPlayer) this.audio.dash();
        triggerHeroAction(h.anim, 'q', 0.42);
        const colA = vfx?.primary ?? 0x38bdf8;
        const colB = vfx?.secondary ?? 0xfbbf24;
        h.dashVel.copy(flatDir).multiplyScalar(36);
        h.dashTimer = 0.34;
        const dmg = (95 + stats.damage * 1.2 + stats.maxHp * 0.04) * lvlScale;
        const impactPos = h.pos.clone().addScaledVector(flatDir, 4.5);
        this.dealRadiusDamage(h, impactPos, 6.2, dmg, false, 1.2, 0.5, flatDir);
        this.spawnGroundCrack(impactPos, colA, 7.2, 2.5);
        this.spawnDualShockwave(h.pos.clone().addScaledVector(flatDir, 3), colB, colA, 5.8, 0.38);
        this.spawnParticles(impactPos.clone().add(new THREE.Vector3(0, 1.1, 0)), colB, 10, 10, 14, 0.85);
        this.spawnParticles(impactPos.clone().add(new THREE.Vector3(0, 1.1, 0)), colA, 10, 11, 14, 0.85);
      } else if (key === 'e') {
        // โล่ป้องกัน Hex energy barrier shield activation
        if (h.isPlayer) this.audio.shield();
        triggerHeroAction(h.anim, 'e', 0.42);
        const amount = (210 + stats.maxHp * 0.22) * lvlScale;
        h.shield = Math.max(h.shield, amount);
        h.shieldTimer = 4.5;
        this.spawnShieldRipple(h);
        this.spawnDualShockwave(h.pos, vfx?.primary ?? 0x67e8f9, vfx?.secondary ?? 0x3b82f6, 4.8, 0.48);
      } else {
        // ทุบพื้นสตั๊น Earthshatter: skin-themed low wide shockwave + massive ground crack
        triggerHeroAction(h.anim, 'r', 0.58);
        if (h.isPlayer) {
          this.audio.stunSlam();
          this.screenShake = Math.min(0.6, this.screenShake + 0.4);
          h.swingAnim = 1.6;
        }
        const colMain = vfx?.primary ?? 0xfbbf24;
        const colSec = vfx?.secondary ?? 0x38bdf8;
        const colCore = vfx?.core ?? 0xfde047;
        const dmg = (175 + stats.damage * 1.35 + stats.maxHp * 0.07) * lvlScale;
        this.spawnGroundCrack(h.pos, colMain, 14.5, 3.6);
        this.spawnLowShockwave(h.pos, colMain, colSec, 13.5, 0.6);
        this.spawnFlash(h.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), colCore, 7.6, 0.34, true);
        this.spawnParticles(h.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), colCore, 18, 15, 20, 1.1);
        this.spawnParticles(h.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), colSec, 10, 12, 18, 0.9);
        this.dealRadiusDamage(h, h.pos, 13, dmg, true, 1.5, 2.2);
      }
    }
    return true;
  }

  private applyHealToHero(target: HeroEntity, rawAmount: number, healerId: string, withHaste = false): void {
    if (!target.alive || this.phase !== 'playing') return;
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + rawAmount);
    const actual = Math.round(target.hp - before);
    if (withHaste) target.speedBuffTimer = Math.max(target.speedBuffTimer, 2.4);

    if (actual > 0 || withHaste) {
      const healer = this.heroes.find((h) => h.id === healerId);
      const healerVfx = this.getHeroSkinVfx(healer);
      if (target.isPlayer) {
        this.healFlash = Math.min(0.55, this.healFlash + 0.36);
        if (actual > 0) this.addFloatingNumber(target.pos, `+${actual}`, '#34d399', false);
        this.audio.healChime();
      } else if (healer?.isPlayer && actual > 0) {
        this.addFloatingNumber(target.pos, `+${actual}`, '#2dd4bf', false);
        this.audio.healChime();
      }
      const srcPos = healer && healer.id !== target.id
        ? healer.pos.clone().add(new THREE.Vector3(0, 1.65, 0))
        : target.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 2.8, (Math.random() - 0.5) * 1.6));
      this.spawnHealStream(srcPos, target, 6, healerVfx);
    }
  }

  private spawnReviveBeacon(victim: HeroEntity): void {
    if (victim.reviveBeacon) {
      this.dynamicGroup.remove(victim.reviveBeacon);
      victim.reviveBeacon = null;
    }
    const g = new THREE.Group();
    g.position.set(victim.pos.x, 0.14, victim.pos.z);
    const color = victim.team === 'blue' ? 0x22d3ee : 0xfb7185;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.48, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.6, 5.2, 12, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 2.6;
    g.add(beam);

    const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.12), crossMat);
    c1.position.y = 2.2;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.12), crossMat);
    c2.position.y = 2.2;
    g.add(c1, c2);

    this.dynamicGroup.add(g);
    victim.reviveBeacon = g;
  }

  private removeReviveBeacon(h: HeroEntity): void {
    if (h.reviveBeacon) {
      this.dynamicGroup.remove(h.reviveBeacon);
      h.reviveBeacon = null;
    }
    h.lastDeathPos = null;
  }

  private tryReviveNearbyAlly(caster: HeroEntity, radius: number): boolean {
    let bestAlly: HeroEntity | null = null;
    let bestDist = radius;
    for (const ally of this.heroes) {
      if (ally.alive || ally.team !== caster.team || ally.id === caster.id || !ally.lastDeathPos) continue;
      const d = Math.hypot(ally.lastDeathPos.x - caster.pos.x, ally.lastDeathPos.z - caster.pos.z);
      if (d <= bestDist) {
        bestDist = d;
        bestAlly = ally;
      }
    }
    if (!bestAlly || !bestAlly.lastDeathPos) return false;

    bestAlly.alive = true;
    bestAlly.respawnTimer = 0;
    bestAlly.hp = Math.round(bestAlly.maxHp * 0.58);
    bestAlly.mana = Math.round(bestAlly.maxMana * 0.6);
    bestAlly.shield = 160 + bestAlly.level * 18;
    bestAlly.shieldTimer = 4.5;
    bestAlly.stunTimer = 0;
    bestAlly.slowTimer = 0;
    bestAlly.corrodeTimer = 0;
    bestAlly.pos.copy(bestAlly.lastDeathPos);
    bestAlly.speedBuffTimer = 2.5;
    if (bestAlly.model) {
      bestAlly.model.group.position.copy(bestAlly.pos);
      bestAlly.model.group.visible = true;
    }
    this.removeReviveBeacon(bestAlly);
    caster.cloakCanRevive = false;
    caster.assists += 1;

    const reviveVfx = this.getHeroSkinVfx(caster);
    this.spawnRingEffect(bestAlly.pos, reviveVfx?.primary ?? 0x2dd4bf, 8.5, 0.72);
    this.spawnParticles(bestAlly.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), reviveVfx?.core ?? 0x6ee7b7, 24, 12, 6, 1.0);
    if (caster.isPlayer || bestAlly.isPlayer) this.audio.revive();
    this.pushKillFeed(`${caster.name} ชุบชีวิต ${bestAlly.name}!`, caster.team);
    this.pushBanner('ชุบชีวิตสำเร็จ!', `${bestAlly.name} กลับเข้าสู่สนามรบทันที`, caster.team);
    return true;
  }

  private deployWispDrone(owner: HeroEntity, healAmount: number, duration: number): void {
    // Replace existing drone owned by the same hero
    for (let i = this.drones.length - 1; i >= 0; i--) {
      if (this.drones[i].ownerId === owner.id) {
        this.dynamicGroup.remove(this.drones[i].refs.group);
        this.dynamicGroup.remove(this.drones[i].visionRing);
        this.disposeVfxMaterials(this.drones[i].visionRing);
        for (const tl of this.drones[i].tetherLines) {
          this.dynamicGroup.remove(tl);
          tl.geometry.dispose();
          (tl.material as THREE.Material).dispose();
        }
        this.drones.splice(i, 1);
      }
    }

    // Pick lowest HP% living ally within 30u (preferring injured teammates, falling back to self)
    let targetAlly: HeroEntity = owner;
    let bestRatio = owner.hp / Math.max(1, owner.maxHp);
    for (const ally of this.heroes) {
      if (!ally.alive || ally.team !== owner.team || ally.id === owner.id) continue;
      if (ally.pos.distanceTo(owner.pos) <= 30) {
        const ratio = ally.hp / Math.max(1, ally.maxHp);
        if (ratio < 0.92 && ratio < bestRatio + 0.15) {
          bestRatio = ratio;
          targetAlly = ally;
        }
      }
    }

    const vfx = this.getHeroSkinVfx(owner);
    const refs = createWispDroneModel(owner.team);
    if (vfx) {
      applySkinToHeroModel(refs.group, getSkinById(owner.heroId, owner.skinId));
    }
    const startPos = owner.pos.clone().add(new THREE.Vector3(0.95, 3.05, 0.18));
    refs.group.position.copy(startPos);
    refs.group.scale.setScalar(1.22);
    this.dynamicGroup.add(refs.group);

    const visionRadius = 24;
    const scanColor = vfx?.primary ?? (owner.team === 'blue' ? 0x22d3ee : 0xfb7185);
    const sweepColor = vfx?.secondary ?? scanColor;
    const visionRing = new THREE.Group();
    visionRing.position.set(targetAlly.pos.x, 0.14, targetAlly.pos.z);

    // Outer dashed boundary ring
    const outerBoundary = new THREE.Mesh(
      new THREE.RingGeometry(visionRadius - 0.35, visionRadius, 48),
      new THREE.MeshBasicMaterial({
        color: scanColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      })
    );
    outerBoundary.rotation.x = -Math.PI / 2;
    visionRing.add(outerBoundary);

    // Rotating radar sweep sector on the ground
    const scanSweep = new THREE.Mesh(
      this.decalPlaneGeo,
      new THREE.MeshBasicMaterial({
        map: this.radarTex,
        color: sweepColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scanSweep.scale.setScalar(visionRadius * 2.0);
    scanSweep.position.y = 0.02;
    visionRing.add(scanSweep);

    this.dynamicGroup.add(visionRing);

    // Pre-allocate up to 5 reveal tether lines linking drone to enemy heroes inside vision
    const tetherLines: THREE.Line[] = [];
    for (let k = 0; k < 5; k++) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const mat = new THREE.LineBasicMaterial({
        color: vfx?.primary ?? (owner.team === 'blue' ? 0x67e8f9 : 0xfb7185),
        transparent: true,
        opacity: 0.85,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.dynamicGroup.add(line);
      tetherLines.push(line);
    }

    this.drones.push({
      id: `drone_${this.nextId++}`,
      team: owner.team,
      ownerId: owner.id,
      targetAllyId: targetAlly.id,
      pos: startPos,
      remaining: duration,
      healTickTimer: 0.35,
      healAmount,
      visionRadius,
      orbitAngle: 0,
      vfxColors: vfx,
      refs,
      visionRing,
      scanSweep,
      tetherLines,
    });

    if (owner.isPlayer && targetAlly.id !== owner.id) {
      this.pushBanner('Wisp Drone ประกบแล้ว!', `กำลังฮีลและส่องจุดอับให้ ${targetAlly.name}`, 'blue');
    }
  }

  private isHeroRevealed(h: HeroEntity): boolean {
    if (h.cloakTimer <= 0) return true;
    // Revealed if inside enemy Wisp Drone vision radius
    for (const d of this.drones) {
      if (d.team !== h.team && Math.hypot(h.pos.x - d.pos.x, h.pos.z - d.pos.z) <= d.visionRadius) {
        return true;
      }
    }
    // Towers grant close true-sight
    for (const t of this.towers) {
      if (t.alive && t.team !== h.team && Math.hypot(h.pos.x - t.pos.x, h.pos.z - t.pos.z) <= 13) {
        return true;
      }
    }
    return false;
  }

  private dealConeDamage(h: HeroEntity, range: number, minDot: number, dmg: number, isMagic: boolean, isCrit: boolean): void {
    const dir = this.getLookDirection(h, _v2);
    const flatFwd = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    for (const enemy of this.heroes) {
      if (!enemy.alive || enemy.team === h.team) continue;
      const to = _v3.subVectors(enemy.pos, h.pos);
      to.y = 0;
      const dist = to.length();
      if (dist <= range && (dist < 2.2 || to.normalize().dot(flatFwd) >= minDot)) {
        this.applyDamageToHero(enemy, dmg, h.id, h.team, isMagic, isCrit);
      }
    }
    for (const m of this.minions) {
      if (!m.alive || m.team === h.team) continue;
      const to = _v3.subVectors(m.pos, h.pos);
      to.y = 0;
      if (to.length() <= range) this.applyDamageToMinion(m, dmg, h.id, isCrit);
    }
    for (const mon of this.monsters) {
      if (!mon.alive) continue;
      const to = _v3.subVectors(mon.pos, h.pos);
      to.y = 0;
      if (to.length() <= range + mon.def.bodyRadius) {
        this.applyDamageToMonster(mon, dmg, h.id, isCrit);
      }
    }
    for (const t of this.towers) {
      if (t.alive && t.team !== h.team && t.pos.distanceTo(h.pos) <= range + TOWER_RADIUS) {
        this.applyDamageToTower(t, dmg * 0.9, h.id);
      }
    }
    const enemyNexus = this.nexuses?.[h.team === 'blue' ? 'red' : 'blue'];
    if (enemyNexus?.alive && enemyNexus.pos.distanceTo(h.pos) <= range + NEXUS_RADIUS) {
      this.applyDamageToNexus(enemyNexus, dmg * 0.9, h.id);
    }
  }

  private dealRadiusDamage(
    h: HeroEntity,
    center: THREE.Vector3,
    radius: number,
    dmg: number,
    isMagic: boolean,
    slowDuration = 0,
    stunDuration = 0,
    knockDir?: THREE.Vector3
  ): void {
    for (const enemy of this.heroes) {
      if (!enemy.alive || enemy.team === h.team) continue;
      const d = Math.hypot(enemy.pos.x - center.x, enemy.pos.z - center.z);
      if (d <= radius) {
        this.applyDamageToHero(enemy, dmg, h.id, h.team, isMagic, false);
        if (slowDuration > 0) enemy.slowTimer = Math.max(enemy.slowTimer, slowDuration);
        if (stunDuration > 0) enemy.stunTimer = Math.max(enemy.stunTimer, stunDuration);
        if (knockDir) {
          enemy.dashVel.copy(knockDir).multiplyScalar(18);
          enemy.dashTimer = 0.2;
        }
      }
    }
    for (const m of this.minions) {
      if (!m.alive || m.team === h.team) continue;
      const d = Math.hypot(m.pos.x - center.x, m.pos.z - center.z);
      if (d <= radius) {
        this.applyDamageToMinion(m, dmg, h.id, false);
        if (slowDuration > 0) m.slowTimer = Math.max(m.slowTimer, slowDuration);
        if (stunDuration > 0) m.stunTimer = Math.max(m.stunTimer, stunDuration);
      }
    }
    for (const mon of this.monsters) {
      if (!mon.alive) continue;
      const d = Math.hypot(mon.pos.x - center.x, mon.pos.z - center.z);
      if (d <= radius + mon.def.bodyRadius) {
        this.applyDamageToMonster(mon, dmg, h.id, false);
        if (slowDuration > 0) mon.slowTimer = Math.max(mon.slowTimer, slowDuration);
        if (stunDuration > 0) mon.stunTimer = Math.max(mon.stunTimer, stunDuration);
      }
    }
    for (const t of this.towers) {
      if (t.alive && t.team !== h.team && Math.hypot(t.pos.x - center.x, t.pos.z - center.z) <= radius + TOWER_RADIUS) {
        this.applyDamageToTower(t, dmg * 0.45, h.id);
      }
    }
    const enemyNexus = this.nexuses?.[h.team === 'blue' ? 'red' : 'blue'];
    if (enemyNexus?.alive && Math.hypot(enemyNexus.pos.x - center.x, enemyNexus.pos.z - center.z) <= radius + NEXUS_RADIUS) {
      this.applyDamageToNexus(enemyNexus, dmg * 0.45, h.id);
    }
  }

  private dealLineDamage(
    h: HeroEntity,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    width: number,
    dmg: number,
    isMagic: boolean
  ): void {
    const effectiveLength = computeRayBlockedLength(origin, dir, length, 0.2, this.obstacles, this.cylinderObstacles);
    const check = (targetPos: THREE.Vector3, extraRadius: number): boolean => {
      const to = _v3.subVectors(targetPos, origin);
      const along = to.dot(dir);
      if (along < 0 || along > effectiveLength) return false;
      const perpSq = to.lengthSq() - along * along;
      const r = width + extraRadius;
      return perpSq <= r * r;
    };
    for (const enemy of this.heroes) {
      if (enemy.alive && enemy.team !== h.team && check(enemy.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), HERO_RADIUS)) {
        this.applyDamageToHero(enemy, dmg, h.id, h.team, isMagic, true);
      }
    }
    for (const m of this.minions) {
      if (m.alive && m.team !== h.team && check(m.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), MINION_RADIUS)) {
        this.applyDamageToMinion(m, dmg, h.id, true);
      }
    }
    for (const mon of this.monsters) {
      if (mon.alive && check(mon.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), mon.def.bodyRadius)) {
        this.applyDamageToMonster(mon, dmg, h.id, true);
      }
    }
    for (const t of this.towers) {
      if (t.alive && t.team !== h.team && check(t.pos.clone().add(new THREE.Vector3(0, 3.5, 0)), TOWER_RADIUS)) {
        this.applyDamageToTower(t, dmg * 0.5, h.id);
      }
    }
    const enemyNexus = this.nexuses?.[h.team === 'blue' ? 'red' : 'blue'];
    if (enemyNexus?.alive && check(enemyNexus.pos.clone().add(new THREE.Vector3(0, 4, 0)), NEXUS_RADIUS)) {
      this.applyDamageToNexus(enemyNexus, dmg * 0.5, h.id);
    }
  }

  private getHeroSkinVfx(hero?: HeroEntity | null): SkinVfxColors | undefined {
    if (!hero || !hero.skinId || hero.skinId === 'default') return undefined;
    return getSkinVfxColors(hero.heroId, hero.skinId) ?? undefined;
  }

  private spawnProjectile(
    team: Team,
    ownerId: string,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    radius: number,
    damage: number,
    isMagic: boolean,
    aoeRadius: number,
    slowDuration: number,
    life: number,
    color: number,
    isCrit = false,
    homingTargetId?: string,
    homingKind?: 'hero' | 'minion',
    bioOpts?: {
      canHealAllies?: boolean;
      healAmount?: number;
      hasteOnHeal?: boolean;
      corrodeDuration?: number;
      corrodeDps?: number;
    },
    vfxStyle: ProjectileEntity['vfxStyle'] = 'default',
    vfxColors?: SkinVfxColors
  ): void {
    const effectiveColor = vfxColors?.primary ?? color;
    const group = new THREE.Group();
    const visualScale = Math.max(0.75, radius * 2.05);

    if (vfxStyle === 'mage_rmb') {
      // Mage primary/RMB: Skin-themed glowing core + outer halo + counter-tilted orbiting rune rings
      const coreColor = vfxColors?.core ?? 0xfde047;
      const haloColor = vfxColors?.secondary ?? vfxColors?.primary ?? 0xa855f7;
      const coreMat = new THREE.MeshBasicMaterial({ color: coreColor });
      const core = new THREE.Mesh(this.projSphereGeo, coreMat);
      core.scale.setScalar(visualScale * 0.78);
      group.add(core);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex,
        color: haloColor,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      halo.scale.setScalar(visualScale * 3.5);
      group.add(halo);

      const flare = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: coreColor,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      flare.scale.setScalar(visualScale * 2.5);
      group.add(flare);

      const goldRing = new THREE.Mesh(
        this.runeRingGeo,
        new THREE.MeshBasicMaterial({ color: coreColor, side: THREE.DoubleSide, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      goldRing.scale.setScalar(visualScale * 0.8);
      goldRing.rotation.x = 0.6;
      group.add(goldRing);
      group.userData.__spinRing = goldRing;

      const arcaneRing = new THREE.Mesh(
        this.runeRingGeo,
        new THREE.MeshBasicMaterial({ color: haloColor, side: THREE.DoubleSide, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      arcaneRing.scale.setScalar(visualScale * 0.95);
      arcaneRing.rotation.y = 0.8;
      group.add(arcaneRing);
      group.userData.__spinRingB = arcaneRing;
    } else if (vfxStyle === 'gunner_bullet') {
      // Gunner normal/RMB: High-speed elongated tracer streak + crisp star core glint
      const coreMat = vfxColors
        ? new THREE.MeshBasicMaterial({ color: vfxColors.core })
        : this.whiteCoreMat;
      const core = new THREE.Mesh(this.projSphereGeo, coreMat);
      core.scale.set(visualScale * 0.34, visualScale * 0.34, visualScale * 2.4);
      group.add(core);

      const tail = new THREE.Mesh(
        this.projTailGeo,
        new THREE.MeshBasicMaterial({ color: effectiveColor, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      tail.scale.set(visualScale * 0.4, visualScale * 0.4, visualScale * 3.0);
      group.add(tail);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: vfxColors?.secondary ?? effectiveColor,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      halo.scale.setScalar(visualScale * 2.25);
      group.add(halo);
    } else if (vfxStyle === 'tank_wave') {
      // Blade RMB / Tank RMB: Crescent energy wave with skin-matched colors
      const crestColor = vfxColors?.primary ?? 0x38bdf8;
      const rimColor = vfxColors?.core ?? 0xfbbf24;
      const crest = new THREE.Mesh(
        this.waveCrescentGeo,
        new THREE.MeshBasicMaterial({ map: this.slashTex, color: crestColor, side: THREE.DoubleSide, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      crest.scale.setScalar(visualScale * 2.4);
      crest.rotation.x = -Math.PI / 2;
      group.add(crest);

      const rim = new THREE.Mesh(
        this.waveRimGeo,
        new THREE.MeshBasicMaterial({ map: this.slashTex, color: rimColor, side: THREE.DoubleSide, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      rim.scale.setScalar(visualScale * 2.45);
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.08;
      group.add(rim);
    } else if (vfxStyle === 'wisp_dart') {
      // Wisp bio-dart: Sleek needle projectile + star sparkle matching active skin
      const dartHaloColor = vfxColors?.secondary ?? 0x34d399;
      const coreMat = vfxColors
        ? new THREE.MeshBasicMaterial({ color: vfxColors.core })
        : this.whiteCoreMat;
      const core = new THREE.Mesh(this.projSphereGeo, coreMat);
      core.scale.set(visualScale * 0.36, visualScale * 0.36, visualScale * 2.0);
      group.add(core);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: dartHaloColor,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      halo.scale.setScalar(visualScale * 2.7);
      group.add(halo);

      const tail = new THREE.Mesh(
        this.projTailGeo,
        new THREE.MeshBasicMaterial({ color: effectiveColor, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      tail.scale.set(visualScale * 0.55, visualScale * 0.55, visualScale * 2.0);
      group.add(tail);
    } else {
      // Default composite projectile (also used for mage_e & gunner_q orbs)
      const isSkillOrb = vfxStyle === 'mage_e' || vfxStyle === 'gunner_q';
      const coreMat = vfxColors
        ? new THREE.MeshBasicMaterial({ color: vfxColors.core })
        : this.whiteCoreMat;
      const core = new THREE.Mesh(this.projSphereGeo, coreMat);
      core.scale.setScalar(visualScale * 0.72);
      group.add(core);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: isSkillOrb ? this.sparkTex : this.glowTex,
        color: effectiveColor,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      halo.scale.setScalar(visualScale * (isSkillOrb ? 3.9 : 3.15));
      group.add(halo);

      const tail = new THREE.Mesh(
        this.projTailGeo,
        new THREE.MeshBasicMaterial({ color: vfxColors?.secondary ?? effectiveColor, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      tail.scale.set(visualScale * 0.85, visualScale * 0.85, visualScale * (vel.length() > 55 ? 1.55 : 1.1));
      group.add(tail);

      if (isSkillOrb) {
        const spinRing = new THREE.Mesh(
          this.runeRingGeo,
          new THREE.MeshBasicMaterial({ color: vfxColors?.core ?? 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        spinRing.scale.setScalar(visualScale * 1.15);
        group.add(spinRing);
        group.userData.__spinRing = spinRing;
      }
    }

    group.position.copy(pos);
    if (vel.lengthSq() > 0.001) {
      group.quaternion.setFromUnitVectors(_fwd, _v3.copy(vel).normalize());
    }
    this.dynamicGroup.add(group);

    if (radius >= 0.38 || aoeRadius > 0) {
      this.spawnFlash(pos, effectiveColor, visualScale * 2.2, 0.14);
    }

    this.projectiles.push({
      team,
      ownerId,
      pos: pos.clone(),
      vel: vel.clone(),
      radius,
      damage,
      isMagic,
      aoeRadius,
      slowDuration,
      life,
      isCrit,
      homingTargetId,
      homingKind,
      color: effectiveColor,
      canHealAllies: bioOpts?.canHealAllies,
      healAmount: bioOpts?.healAmount,
      hasteOnHeal: bioOpts?.hasteOnHeal,
      corrodeDuration: bioOpts?.corrodeDuration,
      corrodeDps: bioOpts?.corrodeDps,
      vfxStyle,
      vfxColors,
      vfxTimer: 0,
      mesh: group,
    });
  }

  // ==================== COLLISION ====================
  private resolvePositionCollision(pos: THREE.Vector3, radius: number): void {
    // Map boundary, jungle/ice-wall AABBs, and solid cylinder rocks/rails/pillars/trunks
    resolveCircleAgainstObstacles(pos, radius, MAP_HALF, this.obstacles, this.cylinderObstacles);

    // Living towers
    for (const t of this.towers) {
      if (!t.alive) continue;
      const dx = pos.x - t.pos.x;
      const dz = pos.z - t.pos.z;
      const minD = TOWER_RADIUS + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        pos.x = t.pos.x + (dx / d) * minD;
        pos.z = t.pos.z + (dz / d) * minD;
      }
    }

    // Nexuses
    if (this.nexuses) {
      for (const n of [this.nexuses.blue, this.nexuses.red]) {
        if (!n.alive) continue;
        const dx = pos.x - n.pos.x;
        const dz = pos.z - n.pos.z;
        const minD = NEXUS_RADIUS + radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          pos.x = n.pos.x + (dx / d) * minD;
          pos.z = n.pos.z + (dz / d) * minD;
        }
      }
    }
  }

  // ==================== MINIONS ====================
  private spawnMinionWave(): void {
    const lanes: LaneId[] = ['top', 'mid', 'bot'];
    for (const team of ['blue', 'red'] as Team[]) {
      for (const lane of lanes) {
        const wps = LANE_WAYPOINTS[lane];
        const start = team === 'blue' ? wps[0] : wps[wps.length - 1];
        const nextIdx = team === 'blue' ? 1 : wps.length - 2;
        const toward = wps[nextIdx];
        const dx = toward.x - start.x;
        const dz = toward.z - start.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        const fx = dx / len;
        const fz = dz / len;

        // 2 melee + 1 ranged per lane
        for (let i = 0; i < 3; i++) {
          const ranged = i === 2;
          const lateral = (i - 1) * 1.9;
          const px = start.x - fx * (i * 1.8) + -fz * lateral;
          const pz = start.z - fz * (i * 1.8) + fx * lateral;
          const mesh = createMinionModel(team, ranged);
          mesh.position.set(px, 0, pz);
          this.dynamicGroup.add(mesh);
          const maxHp = ranged ? 210 : 320;
          this.minions.push({
            id: `min_${this.nextId++}`,
            team,
            lane,
            ranged,
            waypointIndex: team === 'blue' ? 1 : wps.length - 2,
            pos: new THREE.Vector3(px, 0, pz),
            hp: maxHp,
            maxHp,
            damage: ranged ? 22 : 16,
            attackRange: ranged ? 14 : 3.2,
            attackCooldown: 0,
            moveSpeed: 7.4,
            alive: true,
            slowTimer: 0,
            stunTimer: 0,
            mesh,
          });
        }
      }
    }
    this.pushBanner('มินเนียนออกเดินทางแล้ว!', 'กองทัพทั้ง 3 เลนเริ่มบุก', 'neutral');
  }

  private updateMinions(dt: number): void {
    for (const m of this.minions) {
      if (!m.alive) continue;
      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      if (m.slowTimer > 0) m.slowTimer -= dt;
      if (m.stunTimer > 0) {
        m.stunTimer -= dt;
        continue;
      }

      // Find nearest enemy target in aggro range (minion -> tower -> hero -> nexus)
      let targetPos: THREE.Vector3 | null = null;
      let targetKind: 'minion' | 'hero' | 'tower' | 'nexus' | null = null;
      let targetObj: unknown = null;
      let bestDist = 17;

      for (const em of this.minions) {
        if (!em.alive || em.team === m.team) continue;
        const d = m.pos.distanceTo(em.pos);
        if (d < bestDist) {
          bestDist = d;
          targetPos = em.pos;
          targetKind = 'minion';
          targetObj = em;
        }
      }
      if (!targetObj) {
        for (const t of this.towers) {
          if (!t.alive || t.team === m.team) continue;
          if (!isTowerVulnerable(t, this.towers)) continue;
          const d = m.pos.distanceTo(t.pos) - TOWER_RADIUS;
          if (d < bestDist) {
            bestDist = d;
            targetPos = t.pos;
            targetKind = 'tower';
            targetObj = t;
          }
        }
      }
      if (!targetObj) {
        for (const eh of this.heroes) {
          if (!eh.alive || eh.team === m.team) continue;
          if (eh.cloakTimer > 0 && !this.isHeroRevealed(eh)) continue;
          const d = m.pos.distanceTo(eh.pos);
          if (d < bestDist) {
            bestDist = d;
            targetPos = eh.pos;
            targetKind = 'hero';
            targetObj = eh;
          }
        }
      }
      if (!targetObj && this.nexuses) {
        const en = this.nexuses[m.team === 'blue' ? 'red' : 'blue'];
        if (en.alive && isNexusVulnerable(en.team, this.towers) && m.pos.distanceTo(en.pos) - NEXUS_RADIUS < 18) {
          bestDist = m.pos.distanceTo(en.pos) - NEXUS_RADIUS;
          targetPos = en.pos;
          targetKind = 'nexus';
          targetObj = en;
        }
      }

      const wps = LANE_WAYPOINTS[m.lane];
      let moveTarget: THREE.Vector3 | null = null;

      if (targetPos && targetObj && targetKind) {
        if (bestDist <= m.attackRange) {
          if (m.attackCooldown <= 0) {
            m.attackCooldown = m.ranged ? 1.35 : 1.05;
            if (m.ranged) {
              const dir = _v1.subVectors(targetPos, m.pos);
              dir.y = 0.2;
              dir.normalize();
              this.spawnProjectile(m.team, m.id, m.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), dir.multiplyScalar(28), 0.28, m.damage, false, 0, 0, 0.85, m.team === 'blue' ? 0x60a5fa : 0xf87171);
            } else {
              if (targetKind === 'minion') this.applyDamageToMinion(targetObj as MinionEntity, m.damage, m.id);
              else if (targetKind === 'hero') this.applyDamageToHero(targetObj as HeroEntity, m.damage, m.id, m.team, false);
              else if (targetKind === 'tower') this.applyDamageToTower(targetObj as TowerEntity, m.damage, m.id);
              else if (targetKind === 'nexus') this.applyDamageToNexus(targetObj as NexusEntity, m.damage, m.id);
            }
          }
          m.mesh.rotation.y = Math.atan2(-(targetPos.x - m.pos.x), -(targetPos.z - m.pos.z));
        } else {
          moveTarget = targetPos;
        }
      } else {
        const wp = wps[m.waypointIndex];
        if (wp) {
          if (Math.hypot(wp.x - m.pos.x, wp.z - m.pos.z) < 6) {
            m.waypointIndex = m.team === 'blue' ? Math.min(wps.length - 1, m.waypointIndex + 1) : Math.max(0, m.waypointIndex - 1);
          }
          moveTarget = _v2.set(wp.x, 0, wp.z);
        }
      }

      if (moveTarget) {
        const dx = moveTarget.x - m.pos.x;
        const dz = moveTarget.z - m.pos.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.2) {
          const spd = m.moveSpeed * (m.slowTimer > 0 ? 0.55 : 1);
          m.pos.x += (dx / len) * spd * dt;
          m.pos.z += (dz / len) * spd * dt;
          m.mesh.rotation.y = Math.atan2(-dx, -dz);
          this.resolvePositionCollision(m.pos, MINION_RADIUS);
        }
      }
      m.mesh.position.copy(m.pos);
    }
    this.minions = this.minions.filter((m) => m.alive);
  }

  // ==================== TOWERS ====================
  private updateTowers(dt: number): void {
    const player = this.getPlayer();
    let playerTargetedBy: TowerEntity | null = null;

    for (const t of this.towers) {
      if (!t.alive) continue;
      t.refs.crystal.rotation.y += dt * 1.4;
      t.refs.ring.rotation.z += dt * 0.9;
      // Animate RoV energy shield on protected turrets
      const isLocked = !isTowerVulnerable(t, this.towers);
      t.refs.shieldDome.visible = isLocked;
      t.refs.shieldRing.visible = isLocked;
      if (isLocked) {
        const pulse = this.towerShieldPulse.get(t.id) ?? 0;
        if (pulse > 0) this.towerShieldPulse.set(t.id, Math.max(0, pulse - dt));
        t.refs.shieldRing.rotation.z += dt * 1.6;
        t.refs.shieldMat.opacity = 0.14 + Math.sin(this.elapsed * 3.5 + t.tier) * 0.04 + pulse * 0.55;
      }
      if (t.attackCooldown > 0) t.attackCooldown -= dt;

      // Acquire target: prioritize minions, then heroes
      let targetPos: THREE.Vector3 | null = null;
      let targetId: string | null = null;
      let targetKind: 'hero' | 'minion' | null = null;
      let bestDist = TOWER_RANGE;

      for (const m of this.minions) {
        if (!m.alive || m.team === t.team) continue;
        const d = t.pos.distanceTo(m.pos);
        if (d < bestDist) {
          bestDist = d;
          targetPos = m.pos;
          targetId = m.id;
          targetKind = 'minion';
        }
      }
      if (!targetId) {
        bestDist = TOWER_RANGE;
        for (const h of this.heroes) {
          if (!h.alive || h.team === t.team) continue;
          if (h.cloakTimer > 0 && !this.isHeroRevealed(h)) continue;
          const d = t.pos.distanceTo(h.pos);
          if (d < bestDist) {
            bestDist = d;
            targetPos = h.pos;
            targetId = h.id;
            targetKind = 'hero';
          }
        }
      }

      t.targetId = targetId;
      if (player && targetId === player.id && t.team === 'red') {
        playerTargetedBy = t;
      }

      // Dynamic Tower Attack Range ring visibility & danger highlight
      if (t.team === 'red' && player && player.alive) {
        const distP = Math.hypot(player.pos.x - t.pos.x, player.pos.z - t.pos.z);
        if (targetId === player.id) {
          t.refs.rangeRingMat.color.setHex(0xff2d20);
          t.refs.rangeRingMat.opacity = 0.96;
          t.refs.rangeFillMat.color.setHex(0xff2d20);
          t.refs.rangeFillMat.opacity = 0.16 + Math.sin(this.elapsed * 9) * 0.04;
        } else if (distP <= TOWER_RANGE) {
          t.refs.rangeRingMat.color.setHex(0xf97316);
          t.refs.rangeRingMat.opacity = 0.88;
          t.refs.rangeFillMat.color.setHex(0xf97316);
          t.refs.rangeFillMat.opacity = 0.13;
        } else if (distP <= TOWER_RANGE + 8) {
          t.refs.rangeRingMat.color.setHex(0xef4444);
          t.refs.rangeRingMat.opacity = 0.72;
          t.refs.rangeFillMat.color.setHex(0xef4444);
          t.refs.rangeFillMat.opacity = 0.085;
        } else {
          t.refs.rangeRingMat.color.setHex(0xef4444);
          t.refs.rangeRingMat.opacity = 0.48;
          t.refs.rangeFillMat.color.setHex(0xef4444);
          t.refs.rangeFillMat.opacity = 0.05;
        }
      } else if (t.team === 'blue') {
        t.refs.rangeRingMat.opacity = 0.28;
        t.refs.rangeFillMat.opacity = 0.035;
      }

      if (targetPos && targetId && targetKind && t.attackCooldown <= 0) {
        t.attackCooldown = 1.25;
        const start = t.pos.clone().add(t.refs.muzzleOffset);
        const dir = _v1.subVectors(targetPos, start).normalize();
        const dmg = targetKind === 'minion' ? 115 : 108 + (t.tier - 1) * 26;
        this.spawnProjectile(
          t.team,
          t.id,
          start,
          dir.multiplyScalar(38),
          0.55,
          dmg,
          false,
          0,
          0,
          1.4,
          t.team === 'blue' ? 0x38bdf8 : 0xff453a,
          false,
          targetId,
          targetKind
        );
        if (player && player.pos.distanceTo(t.pos) < 38) this.audio.towerShot();
      }
    }

    if (playerTargetedBy && player?.alive) {
      const arr = this.towerLine.geometry.attributes.position as THREE.BufferAttribute;
      arr.setXYZ(0, playerTargetedBy.pos.x, 11.35, playerTargetedBy.pos.z);
      arr.setXYZ(1, player.pos.x, 2.0, player.pos.z);
      arr.needsUpdate = true;
      this.towerLine.visible = true;
    } else {
      this.towerLine.visible = false;
    }
  }

  // ==================== HEROES & AI ====================
  private updateHeroes(dt: number): void {
    for (const h of this.heroes) {
      // Passive timers
      if (h.attackCooldown > 0) h.attackCooldown -= dt;
      if (h.rmbCooldown > 0) h.rmbCooldown -= dt;
      for (const k of ['q', 'e', 'r'] as SkillKey[]) {
        if (h.skills[k].cd > 0) h.skills[k].cd = Math.max(0, h.skills[k].cd - dt);
      }
      if (h.speedBuffTimer > 0) h.speedBuffTimer -= dt;
      if (h.slowTimer > 0) h.slowTimer -= dt;
      if (h.stunTimer > 0) h.stunTimer -= dt;
      if (h.blueBuffTimer > 0) h.blueBuffTimer = Math.max(0, h.blueBuffTimer - dt);
      if (h.redBuffTimer > 0) h.redBuffTimer = Math.max(0, h.redBuffTimer - dt);
      if (h.dragonBuffTimer > 0) h.dragonBuffTimer = Math.max(0, h.dragonBuffTimer - dt);
      if (h.baronBuffTimer > 0) h.baronBuffTimer = Math.max(0, h.baronBuffTimer - dt);
      if (h.shieldTimer > 0) {
        h.shieldTimer -= dt;
        if (h.shieldTimer <= 0) h.shield = 0;
      }
      if (h.cloakTimer > 0) {
        h.cloakTimer = Math.max(0, h.cloakTimer - dt);
        if (h.cloakTimer <= 0) h.cloakCanRevive = false;
      }
      if (h.corrodeTimer > 0) {
        h.corrodeTimer -= dt;
        h.corrodeTickTimer -= dt;
        if (h.corrodeTickTimer <= 0 && h.alive) {
          h.corrodeTickTimer = 0.65;
          this.applyDamageToHero(h, h.corrodeDps * 0.65, h.corrodeAttackerId, h.corrodeTeam, true, false);
          this.spawnParticles(h.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x14b8a6, 3, 3.5, 4, 0.45);
        }
      }
      if (h.swingAnim > 0) h.swingAnim = Math.max(0, h.swingAnim - dt * 4);

      if (!h.alive) {
        if (h.reviveBeacon) {
          h.reviveBeacon.rotation.y += dt * 1.4;
          h.reviveBeacon.position.y = 0.14 + Math.sin(this.elapsed * 3.2) * 0.08;
        }
        h.respawnTimer -= dt;
        if (h.respawnTimer <= 0) {
          h.alive = true;
          h.hp = h.maxHp;
          h.mana = h.maxMana;
          h.stunTimer = 0;
          h.slowTimer = 0;
          h.corrodeTimer = 0;
          this.removeReviveBeacon(h);
          const base = h.team === 'blue' ? BLUE_BASE : RED_BASE;
          h.pos.set(base.x + (Math.random() - 0.5) * 6, 0, base.z + (Math.random() - 0.5) * 6);
          h.waypointIndex = h.team === 'blue' ? 0 : LANE_WAYPOINTS[h.lane].length - 1;
          if (h.model) {
            h.model.group.position.copy(h.pos);
            h.model.group.visible = true;
          }
          if (h.isPlayer) this.pushBanner('เกิดใหม่แล้ว!', 'ลุยต่อเพื่อคว้าชัยชนะ', 'blue');
        }
        continue;
      }

      // Field-revive trigger while cloaked and passing near a fallen teammate's beacon
      if (h.cloakTimer > 0 && h.cloakCanRevive) {
        this.tryReviveNearbyAlly(h, 7.5);
      }

      // Regen + Fountain Healing
      const stats = this.getHeroStats(h);
      const inBase = this.isInOwnFountain(h);
      if (inBase) {
        h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.24 * dt);
        h.mana = Math.min(h.maxMana, h.mana + h.maxMana * 0.32 * dt);
        if (h.isPlayer && h.hp < h.maxHp - 5) this.healFlash = Math.min(0.45, this.healFlash + dt * 1.4);
      } else {
        h.hp = Math.min(h.maxHp, h.hp + stats.hpRegen * dt);
        h.mana = Math.min(h.maxMana, h.mana + stats.manaRegen * dt);
      }

      // Recall channeling
      if (h.recallTimer > 0) {
        h.recallTimer -= dt;
        if (h.isPlayer) {
          this.recallSoundTimer -= dt;
          if (this.recallSoundTimer <= 0) {
            this.audio.recallTick();
            this.recallSoundTimer = 1.0;
          }
        }
        if (h.recallTimer <= 0) {
          h.recallTimer = 0;
          const base = h.team === 'blue' ? BLUE_BASE : RED_BASE;
          h.pos.set(base.x, 0, base.z);
          this.spawnRingEffect(h.pos, 0x38bdf8, 5, 0.55);
          if (h.isPlayer) this.pushBanner('กลับมาถึงฐานแล้ว!', 'กด P เพื่อเปิดร้านค้าไอเทม', 'blue');
        }
      }

      // Dash velocity override
      if (h.dashTimer > 0) {
        h.dashTimer -= dt;
        h.pos.x += h.dashVel.x * dt;
        h.pos.z += h.dashVel.z * dt;
        this.resolvePositionCollision(h.pos, HERO_RADIUS);
      }

      h.isMoving = false;
      const prevPosX = h.pos.x;
      const prevPosZ = h.pos.z;
      if (h.isPlayer) {
        this.updatePlayerMovement(h, stats.moveSpeed, dt);
      } else {
        this.updateBotAI(h, stats.moveSpeed, dt);
      }
      const invDt = dt > 0.0001 ? 1 / dt : 0;
      const actualVx = (h.pos.x - prevPosX) * invDt;
      const actualVz = (h.pos.z - prevPosZ) * invDt;
      const baseSpd = Math.max(1, stats.moveSpeed);
      const fwdX = -Math.sin(h.yaw);
      const fwdZ = -Math.cos(h.yaw);
      const rightX = Math.cos(h.yaw);
      const rightZ = -Math.sin(h.yaw);
      const localMoveForward = (actualVx * fwdX + actualVz * fwdZ) / baseSpd;
      const localMoveRight = (actualVx * rightX + actualVz * rightZ) / baseSpd;
      const moveSpeedRatio = Math.hypot(actualVx, actualVz) / baseSpd;

      // Smoothly blend between idle stance and full stride cycle
      h.walkBlend = THREE.MathUtils.damp(h.walkBlend, h.isMoving ? 1 : 0, 11, dt);

      // Sync 3D model using multi-joint procedural kinematics (torso lean, strafe roll, skirt/hair flow, cast recoil)
      if (h.model) {
        const spinning = !!(h.bladeSpinTimer && h.bladeSpinTimer > 0);
        if (spinning) {
          h.bladeSpinTimer = Math.max(0, h.bladeSpinTimer! - dt);
        }
        const droneDeployed = this.drones.some((d) => d.ownerId === h.id);
        updateHeroLocomotionAndAction(
          h.model,
          h.heroId,
          h.anim,
          {
            posX: h.pos.x,
            posY: h.pos.y,
            posZ: h.pos.z,
            yaw: h.yaw,
            pitch: h.pitch,
            walkPhase: h.walkPhase,
            walkBlend: h.walkBlend,
            grounded: h.grounded,
            dashing: h.dashTimer > 0,
            spinning,
            spinSpeed: 24,
            elapsed: this.elapsed,
            phaseOffset: h.id.length * 0.7,
            droneDeployed,
            localMoveForward,
            localMoveRight,
            moveSpeedRatio,
          },
          dt
        );

        h.model.shieldMesh.visible = h.shield > 0;
        if (h.shield > 0) {
          h.model.shieldMesh.rotation.y += dt * 1.15;
          const sm = h.model.shieldMesh.material as THREE.MeshBasicMaterial;
          sm.opacity = 0.36 + Math.sin(this.elapsed * 5.2) * 0.08;
        }

        // Cloak transparency / enemy stealth visibility
        const isFPPlayer = h.isPlayer && this.cameraMode === 'first';
        if (h.cloakTimer > 0) {
          const revealed = this.isHeroRevealed(h);
          if (h.team === 'blue' || revealed) {
            if (!isFPPlayer) h.model.group.visible = true;
            if (h.cloakedVisualState !== 'ally') {
              h.model.group.traverse((obj) => {
                if ((obj as THREE.Mesh).isMesh && obj !== h.model!.shieldMesh) {
                  const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
                  if (mat && 'opacity' in mat) {
                    if (mat.userData.__origOpacity === undefined) {
                      mat.userData.__origOpacity = mat.opacity;
                      mat.userData.__origTransparent = mat.transparent;
                    }
                    mat.transparent = true;
                    mat.opacity = Math.min(mat.userData.__origOpacity as number, 0.36);
                  }
                }
              });
              h.cloakedVisualState = 'ally';
            }
          } else {
            h.model.group.visible = false;
            h.cloakedVisualState = 'enemyHidden';
          }
        } else if (h.cloakedVisualState !== 'none') {
          if (!isFPPlayer) h.model.group.visible = true;
          h.model.group.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh && obj !== h.model!.shieldMesh) {
              const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
              if (mat && 'opacity' in mat && mat.userData.__origOpacity !== undefined) {
                mat.opacity = mat.userData.__origOpacity as number;
                mat.transparent = Boolean(mat.userData.__origTransparent);
              }
            }
          });
          h.cloakedVisualState = 'none';
        }
      }
    }
  }

  private dampAngle(current: number, target: number, lambda: number, dt: number): number {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    else if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * (1 - Math.exp(-lambda * dt));
  }

  private updatePlayerMovement(p: HeroEntity, baseSpeed: number, dt: number): void {
    if (p.stunTimer > 0 || this.shopOpen || this.layoutEditorOpen) {
      p.moveVelX = THREE.MathUtils.damp(p.moveVelX, 0, 14, dt);
      p.moveVelZ = THREE.MathUtils.damp(p.moveVelZ, 0, 14, dt);
      return;
    }

    const fwd = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    const right = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    const move = new THREE.Vector3();
    if (this.keys.has('KeyW')) move.add(fwd);
    if (this.keys.has('KeyS')) move.sub(fwd);
    if (this.keys.has('KeyD')) move.add(right);
    if (this.keys.has('KeyA')) move.sub(right);
    if (Math.abs(this.touchMoveY) > 0.04) move.addScaledVector(fwd, -this.touchMoveY);
    if (Math.abs(this.touchMoveX) > 0.04) move.addScaledVector(right, this.touchMoveX);

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const spd =
      baseSpeed *
      (sprinting ? 1.28 : 1.0) *
      (p.speedBuffTimer > 0 ? 1.35 : 1.0) *
      (p.slowTimer > 0 ? 0.58 : 1.0);

    let targetVx = 0;
    let targetVz = 0;
    if (move.lengthSq() > 0.01) {
      move.normalize();
      targetVx = move.x * spd;
      targetVz = move.z * spd;
      if (p.recallTimer > 0) p.recallTimer = 0;
    }

    // Smooth responsive acceleration & deceleration
    const accelLambda = targetVx !== 0 || targetVz !== 0 ? 18 : 14;
    p.moveVelX = THREE.MathUtils.damp(p.moveVelX, targetVx, accelLambda, dt);
    p.moveVelZ = THREE.MathUtils.damp(p.moveVelZ, targetVz, accelLambda, dt);

    const curSpeed = Math.hypot(p.moveVelX, p.moveVelZ);
    if (curSpeed > 0.15) {
      p.pos.x += p.moveVelX * dt;
      p.pos.z += p.moveVelZ * dt;
      p.walkPhase += dt * Math.min(14, curSpeed * 0.72);
      p.isMoving = curSpeed > 0.8;
    } else {
      p.moveVelX = 0;
      p.moveVelZ = 0;
    }

    // Jump physics
    if (this.keys.has('Space') && p.grounded) {
      p.vel.y = 10.2;
      p.grounded = false;
      if (p.recallTimer > 0) p.recallTimer = 0;
    }
    p.vel.y -= 26 * dt;
    p.pos.y += p.vel.y * dt;
    if (p.pos.y <= 0) {
      p.pos.y = 0;
      p.vel.y = 0;
      p.grounded = true;
    }

    this.resolvePositionCollision(p.pos, HERO_RADIUS);

    // Hold LMB/RMB or touch Fire/Secondary to attack
    if (this.mouseDownLeft || this.touchFire) this.firePrimary(p);
    if (this.mouseDownRight || this.touchSecondary) this.fireSecondary(p);
  }

  private updateBotAI(h: HeroEntity, baseSpeed: number, dt: number): void {
    if (h.stunTimer > 0) return;
    const diff = DIFFICULTY_CONFIG[this.difficulty];
    const hpRatio = h.hp / Math.max(1, h.maxHp);
    const inBase = this.isInOwnFountain(h);

    // Auto-buy affordable items when in base
    if (inBase && h.items.length < 6) {
      const affordable = SHOP_ITEMS.filter((it) => it.cost <= h.gold && !h.items.includes(it.id));
      if (affordable.length > 0) {
        const pick = affordable[affordable.length - 1];
        h.gold -= pick.cost;
        h.items.push(pick.id);
        this.recalcHeroStats(h, true);
      }
    }

    // State transitions
    h.botDecisionTimer -= dt;
    if (h.botDecisionTimer <= 0) {
      h.botDecisionTimer = 0.6 + Math.random() * 0.5;
      if (Math.random() < 0.35) h.botStrafeDir *= -1;
      if (inBase && hpRatio < 0.88) h.botState = 'BASE';
      else if (hpRatio < 0.3) h.botState = 'RETREAT';
      else h.botState = 'LANE';
    }

    const basePos = h.team === 'blue' ? BLUE_BASE : RED_BASE;
    const wps = LANE_WAYPOINTS[h.lane];
    const spd = baseSpeed * (h.speedBuffTimer > 0 ? 1.3 : 1.0) * (h.slowTimer > 0 ? 0.58 : 1.0);
    let moved = false;

    if (h.botState === 'BASE') {
      if (hpRatio >= 0.9) h.botState = 'LANE';
      return;
    }

    if (h.botState === 'RETREAT') {
      const dx = basePos.x - h.pos.x;
      const dz = basePos.z - h.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 4) {
        h.pos.x += (dx / dist) * spd * dt;
        h.pos.z += (dz / dist) * spd * dt;
        h.yaw = this.dampAngle(h.yaw, Math.atan2(-dx, -dz), 10, dt);
        moved = true;
      } else {
        h.botState = 'BASE';
      }
      this.resolvePositionCollision(h.pos, HERO_RADIUS);
      h.isMoving = moved;
      if (moved) h.walkPhase += dt * spd * 0.7;
      return;
    }

    // Find enemy heroes / minions / towers / nexus
    let targetPos: THREE.Vector3 | null = null;
    let targetKind: 'hero' | 'minion' | 'tower' | 'nexus' | null = null;
    let bestDist = 30;

    for (const eh of this.heroes) {
      if (!eh.alive || eh.team === h.team) continue;
      if (eh.cloakTimer > 0 && !this.isHeroRevealed(eh)) continue;
      const d = h.pos.distanceTo(eh.pos);
      if (d < bestDist) {
        bestDist = d;
        targetPos = eh.pos;
        targetKind = 'hero';
      }
    }
    if (!targetPos) {
      for (const em of this.minions) {
        if (!em.alive || em.team === h.team) continue;
        const d = h.pos.distanceTo(em.pos);
        if (d < bestDist) {
          bestDist = d;
          targetPos = em.pos;
          targetKind = 'minion';
        }
      }
    }
    if (!targetPos) {
      for (const t of this.towers) {
        if (!t.alive || t.team === h.team) continue;
        if (!isTowerVulnerable(t, this.towers)) continue;
        const d = h.pos.distanceTo(t.pos);
        if (d < 28) {
          bestDist = d - TOWER_RADIUS;
          targetPos = t.pos;
          targetKind = 'tower';
          break;
        }
      }
    }
    if (!targetPos && this.nexuses) {
      const en = this.nexuses[h.team === 'blue' ? 'red' : 'blue'];
      if (en.alive && isNexusVulnerable(en.team, this.towers) && h.pos.distanceTo(en.pos) < 34) {
        bestDist = h.pos.distanceTo(en.pos) - NEXUS_RADIUS;
        targetPos = en.pos;
        targetKind = 'nexus';
      }
    }

    // Don't suicide dive enemy tower without friendly minions nearby
    let unsafeUnderTower = false;
    for (const t of this.towers) {
      if (!t.alive || t.team === h.team) continue;
      if (h.pos.distanceTo(t.pos) < TOWER_RANGE + 1.5) {
        const allyMinionInside = this.minions.some((m) => m.alive && m.team === h.team && m.pos.distanceTo(t.pos) < TOWER_RANGE);
        if (!allyMinionInside) {
          unsafeUnderTower = true;
          const dx = h.pos.x - t.pos.x;
          const dz = h.pos.z - t.pos.z;
          const l = Math.max(0.1, Math.hypot(dx, dz));
          h.pos.x += (dx / l) * spd * dt;
          h.pos.z += (dz / l) * spd * dt;
          h.yaw = this.dampAngle(h.yaw, Math.atan2(-dx, -dz), 10, dt);
          moved = true;
          break;
        }
      }
    }

    if (!unsafeUnderTower && targetPos && targetKind) {
      h.botState = targetKind === 'hero' ? 'FIGHT' : 'FARM';
      const dx = targetPos.x - h.pos.x;
      const dz = targetPos.z - h.pos.z;
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      h.yaw = this.dampAngle(h.yaw, Math.atan2(-dx, -dz), 10, dt);
      h.pitch = 0;

      const desiredRange = HEROES[h.heroId].attackRange * 0.78;
      if (bestDist > desiredRange) {
        h.pos.x += (dx / dist) * spd * dt;
        h.pos.z += (dz / dist) * spd * dt;
        moved = true;
      } else {
        // Light strafing
        const sx = (-dz / dist) * h.botStrafeDir;
        const sz = (dx / dist) * h.botStrafeDir;
        h.pos.x += sx * spd * 0.42 * dt;
        h.pos.z += sz * spd * 0.42 * dt;
        moved = true;
      }

      // Wisp Bot smart triage & cloak support AI
      if (h.heroId === 'wisp' && Math.random() < diff.skillRate * dt * 0.9) {
        const nearFallenAlly = this.heroes.some(
          (a) => !a.alive && a.team === h.team && a.id !== h.id && a.lastDeathPos && a.lastDeathPos.distanceTo(h.pos) < 13
        );
        const injuredAlly = this.heroes.find(
          (a) => a.alive && a.team === h.team && a.id !== h.id && a.hp / a.maxHp < 0.72 && a.pos.distanceTo(h.pos) < 26
        );
        if ((nearFallenAlly || hpRatio < 0.48) && h.skills.r.cd <= 0 && h.level >= 2) {
          this.tryCastSkill(h, 'r');
        } else if (injuredAlly && h.skills.e.cd <= 0) {
          this.tryCastSkill(h, 'e');
        } else if (injuredAlly && h.skills.q.cd <= 0) {
          h.yaw = Math.atan2(-(injuredAlly.pos.x - h.pos.x), -(injuredAlly.pos.z - h.pos.z));
          this.tryCastSkill(h, 'q');
        }
      }

      // Blade Bot aggressive duelist AI: parry under pressure, cyclone pull when close, rift finish
      if (h.heroId === 'blade' && targetKind === 'hero' && Math.random() < diff.skillRate * dt * 0.95) {
        if (hpRatio < 0.72 && h.skills.q.cd <= 0) {
          this.tryCastSkill(h, 'q');
        } else if (bestDist <= 9.5 && h.skills.e.cd <= 0) {
          this.tryCastSkill(h, 'e');
        } else if (bestDist <= 18 && h.skills.r.cd <= 0 && h.level >= 3) {
          this.tryCastSkill(h, 'r');
        }
      }

      if (bestDist <= HEROES[h.heroId].attackRange + 2) {
        this.firePrimary(h);
        if (Math.random() < diff.skillRate * dt * 0.6) {
          if (targetKind === 'hero' && h.skills.r.cd <= 0 && h.level >= 3) this.tryCastSkill(h, 'r');
          else if (h.skills.e.cd <= 0) this.tryCastSkill(h, 'e');
          else if (h.skills.q.cd <= 0) this.tryCastSkill(h, 'q');
          else this.fireSecondary(h);
        }
      }
    } else if (!unsafeUnderTower) {
      // Advance along lane waypoints
      const wp = wps[h.waypointIndex];
      if (wp) {
        const dx = wp.x - h.pos.x;
        const dz = wp.z - h.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 7) {
          h.waypointIndex = h.team === 'blue' ? Math.min(wps.length - 1, h.waypointIndex + 1) : Math.max(0, h.waypointIndex - 1);
        } else {
          h.pos.x += (dx / dist) * spd * dt;
          h.pos.z += (dz / dist) * spd * dt;
          h.yaw = this.dampAngle(h.yaw, Math.atan2(-dx, -dz), 9, dt);
          moved = true;
        }
      }
    }

    this.resolvePositionCollision(h.pos, HERO_RADIUS);
    h.isMoving = moved;
    if (moved) h.walkPhase += dt * spd * 0.72;
  }

  // ==================== PROJECTILES, HAZARDS, EFFECTS ====================
  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      let hit = false;

      // Tower homing bolts
      if (p.homingTargetId) {
        let tPos: THREE.Vector3 | null = null;
        if (p.homingKind === 'hero') {
          const th = this.heroes.find((h) => h.id === p.homingTargetId && h.alive);
          if (th) tPos = th.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
        } else {
          const tm = this.minions.find((m) => m.id === p.homingTargetId && m.alive);
          if (tm) tPos = tm.pos.clone().add(new THREE.Vector3(0, 0.9, 0));
        }
        if (tPos) {
          const spd = p.vel.length();
          p.vel.subVectors(tPos, p.pos).normalize().multiplyScalar(spd);
        }
      } else if (p.aoeRadius === 8.5) {
        p.vel.y -= 18 * dt;
      }

      const prevX = p.pos.x;
      const prevY = p.pos.y;
      const prevZ = p.pos.z;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.vel.lengthSq() > 0.001) {
        p.mesh.quaternion.setFromUnitVectors(_fwd, _v3.copy(p.vel).normalize());
      }

      // Hero-specific in-flight signature trails & orbiting projectile rings
      const spinRing = p.mesh.userData.__spinRing as THREE.Object3D | undefined;
      if (spinRing) {
        spinRing.rotation.z += dt * 9.5;
        spinRing.rotation.x += dt * 4.2;
      }
      const spinRingB = p.mesh.userData.__spinRingB as THREE.Object3D | undefined;
      if (spinRingB) {
        spinRingB.rotation.y -= dt * 8.4;
        spinRingB.rotation.z -= dt * 5.0;
      }
      p.vfxTimer = (p.vfxTimer ?? 0) + dt;
      const pv = p.vfxColors;
      if (p.vfxStyle === 'mage_rmb' && p.vfxTimer >= 0.045) {
        p.vfxTimer = 0;
        const a = this.elapsed * 18 + i;
        const offset = new THREE.Vector3(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0);
        this.spawnParticles(p.pos.clone().add(offset), Math.random() < 0.5 ? (pv?.core ?? 0xfde047) : (pv?.primary ?? 0xa855f7), 1, 2.2, 0, 0.42);
      } else if (p.vfxStyle === 'gunner_q' && p.vfxTimer >= 0.035) {
        p.vfxTimer = 0;
        this.spawnParticles(p.pos.clone(), Math.random() < 0.45 ? (pv?.core ?? 0xfde047) : (pv?.primary ?? 0xf97316), 1, 2.5, 4, 0.48);
      } else if (p.vfxStyle === 'mage_e' && p.vfxTimer >= 0.04) {
        p.vfxTimer = 0;
        this.spawnParticles(p.pos.clone(), Math.random() < 0.5 ? (pv?.core ?? 0xfbbf24) : (pv?.primary ?? 0xef4444), 1, 3.0, 2, 0.55);
      } else if (p.vfxStyle === 'wisp_dart' && p.vfxTimer >= 0.05) {
        p.vfxTimer = 0;
        this.spawnParticles(p.pos.clone(), Math.random() < 0.5 ? (pv?.primary ?? 0x34d399) : (pv?.secondary ?? 0x22d3ee), 1, 1.8, 0, 0.36);
      } else if (p.vfxStyle === 'tank_wave' && p.vfxTimer >= 0.05) {
        p.vfxTimer = 0;
        this.spawnParticles(p.pos.clone(), Math.random() < 0.5 ? (pv?.primary ?? 0x38bdf8) : (pv?.secondary ?? 0xfbbf24), 1, 2.4, 2, 0.42);
      }

      // Ground impact
      if (p.pos.y <= 0.25) hit = true;

      // Check solid obstacle hit with swept segment test (prevents fast bullets tunneling through boulders/walls)
      if (!hit && !p.homingTargetId) {
        if (
          segmentHitsSolidObstacle(
            prevX,
            prevY,
            prevZ,
            p.pos.x,
            p.pos.y,
            p.pos.z,
            Math.max(0.12, p.radius * 0.6),
            this.obstacles,
            this.cylinderObstacles
          )
        ) {
          hit = true;
          this.spawnParticles(p.pos.clone(), p.color, 3, 4.5, 10, 0.35);
        }
      }

      // Check entity hits (ally heal for Nano-Dart Triage + enemy damage/corrosion)
      if (!hit && p.canHealAllies && p.healAmount) {
        for (const h of this.heroes) {
          if (!h.alive || h.team !== p.team || h.id === p.ownerId) continue;
          if (h.hp >= h.maxHp - 1 && !p.hasteOnHeal) continue;
          const dx = p.pos.x - h.pos.x;
          const dz = p.pos.z - h.pos.z;
          const dy = p.pos.y - (h.pos.y + 1.55);
          if (dx * dx + dz * dz < (HERO_RADIUS + p.radius + 0.35) * (HERO_RADIUS + p.radius + 0.35) && Math.abs(dy) < 2.2) {
            this.applyHealToHero(h, p.healAmount, p.ownerId, p.hasteOnHeal);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const h of this.heroes) {
          if (!h.alive || h.team === p.team) continue;
          const dx = p.pos.x - h.pos.x;
          const dz = p.pos.z - h.pos.z;
          const dy = p.pos.y - (h.pos.y + 1.55);
          if (dx * dx + dz * dz < (HERO_RADIUS + p.radius) * (HERO_RADIUS + p.radius) && Math.abs(dy) < 2.2) {
            if (p.aoeRadius <= 0) {
              this.applyDamageToHero(h, p.damage, p.ownerId, p.team, p.isMagic, p.isCrit);
              if (p.slowDuration > 0) h.slowTimer = Math.max(h.slowTimer, p.slowDuration);
              if (p.corrodeDuration && p.corrodeDps) {
                h.corrodeTimer = Math.max(h.corrodeTimer, p.corrodeDuration);
                h.corrodeTickTimer = Math.min(h.corrodeTickTimer || 0.65, 0.65);
                h.corrodeAttackerId = p.ownerId;
                h.corrodeTeam = p.team;
                h.corrodeDps = Math.max(h.corrodeDps, p.corrodeDps);
              }
            }
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const m of this.minions) {
          if (!m.alive || m.team === p.team) continue;
          const dx = p.pos.x - m.pos.x;
          const dz = p.pos.z - m.pos.z;
          if (dx * dx + dz * dz < (MINION_RADIUS + p.radius + 0.35) * (MINION_RADIUS + p.radius + 0.35) && p.pos.y < 2.5) {
            if (p.aoeRadius <= 0) {
              this.applyDamageToMinion(m, p.damage, p.ownerId, p.isCrit);
              if (p.slowDuration > 0) m.slowTimer = Math.max(m.slowTimer, p.slowDuration);
            }
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const mon of this.monsters) {
          if (!mon.alive) continue;
          const dx = p.pos.x - mon.pos.x;
          const dz = p.pos.z - mon.pos.z;
          const hitR = mon.def.bodyRadius + p.radius + 0.45;
          if (dx * dx + dz * dz < hitR * hitR && p.pos.y < (mon.kind === 'dragon' || mon.kind === 'baron' ? 9.5 : 4.2)) {
            if (p.aoeRadius <= 0) {
              this.applyDamageToMonster(mon, p.damage, p.ownerId, p.isCrit);
              if (p.slowDuration > 0) mon.slowTimer = Math.max(mon.slowTimer, p.slowDuration);
            }
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const t of this.towers) {
          if (!t.alive || t.team === p.team) continue;
          const dx = p.pos.x - t.pos.x;
          const dz = p.pos.z - t.pos.z;
          if (dx * dx + dz * dz < (TOWER_RADIUS + p.radius) * (TOWER_RADIUS + p.radius) && p.pos.y < 12) {
            if (p.aoeRadius <= 0) this.applyDamageToTower(t, p.damage, p.ownerId);
            hit = true;
            break;
          }
        }
      }
      if (!hit && this.nexuses) {
        const en = this.nexuses[p.team === 'blue' ? 'red' : 'blue'];
        if (en.alive) {
          const dx = p.pos.x - en.pos.x;
          const dz = p.pos.z - en.pos.z;
          if (dx * dx + dz * dz < (NEXUS_RADIUS + p.radius) * (NEXUS_RADIUS + p.radius) && p.pos.y < 10) {
            if (p.aoeRadius <= 0) this.applyDamageToNexus(en, p.damage, p.ownerId);
            hit = true;
          }
        }
      }

      if (hit || p.life <= 0) {
        if (p.aoeRadius > 0) {
          const owner = this.heroes.find((h) => h.id === p.ownerId);
          if (owner) {
            this.dealRadiusDamage(owner, p.pos, p.aoeRadius, p.damage, p.isMagic, p.slowDuration, 0);
          }
          const pv = p.vfxColors;
          if (p.vfxStyle === 'mage_e') {
            this.spawnRuneTelegraphAndPillar(p.pos, p.aoeRadius, pv?.secondary ?? 0xa855f7, pv?.primary ?? 0xf97316, pv);
          } else if (p.vfxStyle === 'gunner_q') {
            this.spawnBurningFireRing(p.pos, p.aoeRadius, 3.0, pv);
            this.spawnDualShockwave(p.pos, pv?.core ?? 0xfde047, pv?.primary ?? 0xf97316, p.aoeRadius, 0.48);
            this.spawnFlash(p.pos, pv?.core ?? 0xfde047, Math.max(4.0, p.aoeRadius * 0.95), 0.28);
            this.spawnParticles(p.pos, pv?.primary ?? 0xf97316, 18, 13, 14, 1.05);
          } else if (p.vfxStyle === 'tank_wave') {
            this.spawnGroundCrack(p.pos, pv?.primary ?? 0x38bdf8, p.aoeRadius * 1.45, 2.2);
            this.spawnDualShockwave(p.pos, pv?.core ?? 0xfbbf24, pv?.primary ?? 0x38bdf8, p.aoeRadius, 0.44);
            this.spawnParticles(p.pos, pv?.secondary ?? 0x38bdf8, 10, 9, 14, 0.85);
          } else {
            this.spawnRingEffect(p.pos, p.color, p.aoeRadius, 0.5);
            this.spawnFlash(p.pos, pv?.core ?? 0xffffff, Math.max(3.6, p.aoeRadius * 0.9), 0.24);
            this.spawnParticles(p.pos, p.color, 18, 12, 15, 1.05);
          }
        } else if (hit) {
          this.spawnFlash(p.pos, p.vfxColors?.core ?? p.color, p.isCrit ? 3.8 : 2.3, 0.18, p.isCrit);
          this.spawnParticles(p.pos, p.color, p.isCrit ? 10 : 6, 7, 11, p.isCrit ? 0.85 : 0.6);
        }
        this.dynamicGroup.remove(p.mesh);
        this.disposeVfxMaterials(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateDrones(dt: number): void {
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      d.remaining -= dt;
      d.orbitAngle += dt * 1.9;
      for (const r of d.refs.rotors) r.rotation.y += dt * 32;

      // Follow target ally (or re-attach to owner if target died)
      let target = this.heroes.find((h) => h.id === d.targetAllyId && h.alive);
      if (!target) {
        target = this.heroes.find((h) => h.id === d.ownerId && h.alive);
        if (target) d.targetAllyId = target.id;
      }

      if (target) {
        const desiredX = target.pos.x + Math.cos(d.orbitAngle) * 1.85;
        const desiredY = target.pos.y + 3.15 + Math.sin(this.elapsed * 3.8 + d.orbitAngle) * 0.2;
        const desiredZ = target.pos.z + Math.sin(d.orbitAngle) * 1.85;
        d.pos.x = THREE.MathUtils.damp(d.pos.x, desiredX, 6.5, dt);
        d.pos.y = THREE.MathUtils.damp(d.pos.y, desiredY, 6.5, dt);
        d.pos.z = THREE.MathUtils.damp(d.pos.z, desiredZ, 6.5, dt);
        d.refs.group.position.copy(d.pos);
        d.refs.group.rotation.y = Math.atan2(-(target.pos.x - d.pos.x), -(target.pos.z - d.pos.z));
        d.visionRing.position.set(d.pos.x, 0.14, d.pos.z);
        d.scanSweep.rotation.y += dt * 2.1;

        // Update reveal tether lines connecting drone to revealed enemy heroes inside visionRadius
        let tetherIdx = 0;
        for (const eh of this.heroes) {
          if (tetherIdx >= d.tetherLines.length) break;
          if (!eh.alive || eh.team === d.team) continue;
          const dist = Math.hypot(eh.pos.x - d.pos.x, eh.pos.z - d.pos.z);
          if (dist <= d.visionRadius) {
            const line = d.tetherLines[tetherIdx++];
            const arr = line.geometry.attributes.position as THREE.BufferAttribute;
            arr.setXYZ(0, d.pos.x, d.pos.y, d.pos.z);
            arr.setXYZ(1, eh.pos.x, eh.pos.y + 1.75, eh.pos.z);
            arr.needsUpdate = true;
            const lm = line.material as THREE.LineBasicMaterial;
            lm.color.setHex(eh.cloakTimer > 0 ? 0xfbbf24 : d.vfxColors?.primary ?? (d.team === 'blue' ? 0x67e8f9 : 0xfb7185));
            lm.opacity = 0.68 + Math.sin(this.elapsed * 12) * 0.25;
            line.visible = true;
          }
        }
        for (let k = tetherIdx; k < d.tetherLines.length; k++) {
          d.tetherLines[k].visible = false;
        }

        // Continuous heal beam & flowing skin-themed particle stream
        d.healTickTimer -= dt;
        if (d.healTickTimer <= 0) {
          d.healTickTimer = 0.72;
          if (target.hp < target.maxHp - 1) {
            this.applyHealToHero(target, d.healAmount, d.ownerId, false);
            this.spawnHealStream(d.pos.clone(), target, 5, d.vfxColors);
            this.spawnBeamEffect(d.pos.clone(), target.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), d.vfxColors?.primary ?? (d.team === 'blue' ? 0x34d399 : 0xfb7185), 0.14, 0.34);
          }
          // Subtle radar ping ring on ground
          this.spawnDualShockwave(new THREE.Vector3(d.pos.x, 0.2, d.pos.z), d.vfxColors?.primary ?? (d.team === 'blue' ? 0x22d3ee : 0xfb7185), d.vfxColors?.secondary ?? (d.team === 'blue' ? 0x34d399 : 0xf43f5e), 6.0, 0.42);
        }
      }

      if (d.remaining <= 0 || !target) {
        this.dynamicGroup.remove(d.refs.group);
        this.dynamicGroup.remove(d.visionRing);
        this.disposeVfxMaterials(d.visionRing);
        for (const tl of d.tetherLines) {
          this.dynamicGroup.remove(tl);
          tl.geometry.dispose();
          (tl.material as THREE.Material).dispose();
        }
        this.drones.splice(i, 1);
      }
    }
  }

  private updateHazardsAndWalls(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.remaining -= dt;
      hz.tickTimer -= dt;
      // Rotate Mage R arcane rune circle smoothly & pulse outer ring
      hz.mesh.rotation.y += dt * 0.65;
      if (hz.outerRing) {
        const pulse = 0.98 + Math.sin(this.elapsed * 8) * 0.035;
        hz.outerRing.scale.setScalar(hz.radius * pulse);
      }
      if (hz.tickTimer <= 0) {
        hz.tickTimer = 0.65;
        const owner = this.heroes.find((h) => h.id === hz.ownerId);
        if (owner) {
          this.dealRadiusDamage(owner, hz.pos, hz.radius, hz.damagePerTick, true, hz.slowDuration, 0);
        }
        // Forked jagged lightning bolt + star impact flash + dual shockwave rings + spark burst matching skin
        const bx = hz.pos.x + (Math.random() - 0.5) * hz.radius * 1.15;
        const bz = hz.pos.z + (Math.random() - 0.5) * hz.radius * 1.15;
        const strikePos = new THREE.Vector3(bx, 0.25, bz);
        const boltCol = hz.vfxColors?.primary ?? 0xa855f7;
        const flashCol = hz.vfxColors?.core ?? 0xf5d0fe;
        const sparkCol = hz.vfxColors?.secondary ?? 0xd8b4fe;
        this.spawnLightningBolt(new THREE.Vector3(bx, 25, bz), strikePos, boltCol, 0.34);
        this.spawnFlash(strikePos, flashCol, 4.4, 0.24, true);
        this.spawnDualShockwave(strikePos, flashCol, boltCol, 4.6, 0.38);
        this.spawnParticles(new THREE.Vector3(bx, 0.7, bz), sparkCol, 6, 8, 10, 0.8);
      }
      if (hz.remaining <= 0) {
        this.dynamicGroup.remove(hz.mesh);
        this.disposeVfxMaterials(hz.mesh);
        this.hazards.splice(i, 1);
      }
    }

    for (let i = this.iceWalls.length - 1; i >= 0; i--) {
      const w = this.iceWalls[i];
      w.remaining -= dt;
      w.age += dt;
      if (w.age < 0.24) {
        const p = Math.min(1, w.age / 0.24);
        w.mesh.scale.y = THREE.MathUtils.lerp(0.05, 1.0, 1 - Math.pow(1 - p, 3));
      } else if (w.mesh.scale.y !== 1) {
        w.mesh.scale.y = 1;
      }
      if (w.remaining <= 0) {
        // Shatter into glowing crystal shards matching active skin when wall melts/expires
        this.spawnShardBurst(w.center, w.vfxColors?.primary ?? 0x67e8f9, 14, 9, 15, 1.0, true);
        this.spawnDualShockwave(w.center, w.vfxColors?.core ?? 0xe0f2fe, w.vfxColors?.secondary ?? 0x22d3ee, 5.2, 0.38);
        this.dynamicGroup.remove(w.mesh);
        this.disposeVfxMaterials(w.mesh);
        this.obstacles = this.obstacles.filter((o) => o !== w.obstacle);
        this.iceWalls.splice(i, 1);
      }
    }
  }

  private disposeVfxMaterials(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const m = (child as THREE.Mesh | THREE.Sprite).material;
      if (m && !Array.isArray(m) && m !== this.whiteCoreMat && m !== this.brassCasingMat) {
        m.dispose();
      }
    });
  }

  private updateParticlesAndEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      const t = Math.max(0, p.life / p.maxLife);
      if (p.startPos && p.targetPos) {
        // Curved homing flow for Wisp healing particle streams
        const u = 1 - t;
        p.pos.lerpVectors(p.startPos, p.targetPos, u);
        p.pos.y += Math.sin(u * Math.PI) * (p.arcHeight ?? 1.2);
      } else {
        p.vel.y -= p.gravity * dt;
        p.vel.multiplyScalar(Math.max(0.8, 1 - dt * 1.4));
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.y < 0.12) {
          p.pos.y = 0.12;
          if (p.vel.y < -1) p.vel.y *= -0.4;
        }
      }
      if (p.spin) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.z += p.spin * 0.72 * dt;
      }
      p.mesh.position.copy(p.pos);
      p.mesh.scale.setScalar(Math.max(0.01, p.scale0 * (0.2 + t * 0.8)));
      if ('opacity' in p.mat && p.mat !== this.brassCasingMat) {
        (p.mat as THREE.SpriteMaterial | THREE.MeshBasicMaterial).opacity = Math.pow(t, 1.35) * 0.95;
      }
      if (p.life <= 0) {
        this.dynamicGroup.remove(p.mesh);
        if (p.mat !== this.brassCasingMat) p.mat.dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      const t = Math.min(1, 1 - e.life / e.maxLife);
      e.onUpdate?.(t, e.mesh);
      if (e.life <= 0) {
        this.dynamicGroup.remove(e.mesh);
        this.disposeVfxMaterials(e.mesh);
        this.effects.splice(i, 1);
      }
    }

    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.floatingNumbers[i];
      fn.life -= dt;
      fn.pos.y += dt * 2.2;
      if (fn.life <= 0) this.floatingNumbers.splice(i, 1);
    }

    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].life -= dt;
      if (this.killFeed[i].life <= 0) this.killFeed.splice(i, 1);
    }

    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.eventBanner = null;
    }
  }

  // ==================== MAIN LOOP ====================
  private loop = (now: number): void => {
    if (this.disposed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsed += dt;

    // Subtle map animations (always active)
    this.fountainRings.forEach((r, idx) => {
      if (idx % 2 === 0) r.rotation.z += dt * 0.8;
      else r.rotation.y += dt * 1.6;
    });
    if (this.nexuses) {
      for (const n of [this.nexuses.blue, this.nexuses.red]) {
        if (!n.alive) continue;
        n.refs.core.rotation.y += dt * 0.85;
        n.refs.core.position.y = 6.2 + Math.sin(this.elapsed * 1.8) * 0.45;
        n.refs.ringA.rotation.y -= dt * 0.6;
        n.refs.ringB.rotation.z += dt * 0.7;
        const locked = !isNexusVulnerable(n.team, this.towers);
        n.refs.shieldDome.visible = locked;
        n.refs.shieldRing.visible = locked;
        if (locked) {
          const pulse = this.towerShieldPulse.get(n.id) ?? 0;
          if (pulse > 0) this.towerShieldPulse.set(n.id, Math.max(0, pulse - dt));
          n.refs.shieldDome.rotation.y += dt * 0.35;
          n.refs.shieldRing.rotation.z -= dt * 1.25;
          n.refs.shieldMat.opacity = 0.16 + Math.sin(this.elapsed * 3.0) * 0.04 + pulse * 0.5;
        }
      }
    }

    if (this.phase === 'menu') {
      // Orbit sunlit expanded battlefield for menu background
      const ang = this.elapsed * 0.1;
      this.camera.position.set(Math.cos(ang) * 138, 66, Math.sin(ang) * 138);
      this.camera.lookAt(0, 2, 0);
      this.towers.forEach((t) => {
        t.refs.crystal.rotation.y += dt * 1.2;
        t.refs.ring.rotation.z += dt * 0.7;
      });
    } else if (this.phase === 'playing') {
      this.matchTime += dt;
      this.passiveGoldTimer += dt;
      if (this.passiveGoldTimer >= 1.0) {
        this.passiveGoldTimer -= 1.0;
        for (const h of this.heroes) h.gold += 3;
      }

      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.waveTimer = MINION_WAVE_INTERVAL;
        this.spawnMinionWave();
      }

      this.updateHeroes(dt);
      this.updateMinions(dt);
      this.updateMonsters(dt);
      this.updateTowers(dt);
      this.updateProjectiles(dt);
      this.updateDrones(dt);
      this.updateHazardsAndWalls(dt);
      this.updateParticlesAndEffects(dt);
      this.updateCameraAndViewModel(dt);

      // Flash decays
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
      this.healFlash = Math.max(0, this.healFlash - dt * 1.8);
      this.screenShake = Math.max(0, this.screenShake - dt * 1.6);
    } else {
      // End screen slow camera pan
      this.updateParticlesAndEffects(dt);
      const losePos = this.winner === 'blue' ? RED_NEXUS_POS : BLUE_NEXUS_POS;
      const ang = this.elapsed * 0.25;
      this.camera.position.set(losePos.x + Math.cos(ang) * 38, 22, losePos.z + Math.sin(ang) * 38);
      this.camera.lookAt(losePos.x, 4, losePos.z);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.055) {
      this.hudTimer = 0;
      this.emitSnapshot();
    }

    if (isSoftwareGl) {
      if (this.phase === 'menu') {
        this.frameId = window.setTimeout(() => this.loop(performance.now()), 650);
      } else {
        this.afterDraw(() => this.loop(performance.now()));
      }
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private updateMonsters(dt: number): void {
    // Handle camp respawn timers
    for (const [campId, timer] of Array.from(this.campRespawnTimers.entries())) {
      const next = timer - dt;
      if (next <= 0) {
        this.campRespawnTimers.delete(campId);
        const def = JUNGLE_CAMPS.find((c) => c.id === campId);
        if (def) {
          this.spawnJungleCamp(def);
          if (def.teamWideReward) {
            this.pushBanner(`${def.name} เกิดแล้ว!`, 'เตรียมรวมทีมชิงบอสแม่น้ำ', 'gold');
          }
        }
      } else {
        this.campRespawnTimers.set(campId, next);
      }
    }

    for (const m of this.monsters) {
      if (!m.alive) continue;
      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      if (m.slowTimer > 0) m.slowTimer -= dt;
      if (m.stunTimer > 0) {
        m.stunTimer -= dt;
        continue;
      }

      // Gentle idle hover / breathing
      if (m.kind === 'dragon') {
        m.mesh.position.y = m.baseY + Math.sin(this.elapsed * 2.6 + m.homePos.x) * 0.42;
      } else {
        m.mesh.position.y = m.baseY + Math.abs(Math.sin(this.elapsed * 1.9 + m.homePos.z)) * 0.08;
      }

      let target: HeroEntity | null = m.aggroTargetId
        ? (this.heroes.find((h) => h.id === m.aggroTargetId && h.alive) ?? null)
        : null;

      if (!m.resetting && isOutsideLeashRange(m.pos.x, m.pos.z, m.homePos.x, m.homePos.z, m.def.leashRadius)) {
        m.resetting = true;
        m.aggroTargetId = null;
        target = null;
        const player = this.getPlayer();
        if (player && Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) < 48) {
          this.addFloatingNumber(
            m.pos.clone().add(new THREE.Vector3(0, m.kind === 'dragon' || m.kind === 'baron' ? 5.6 : 2.9, 0)),
            'กำลังกลับจุดเกิด!',
            '#fde047',
            false
          );
        }
      }

      if (m.resetting) {
        const dx = m.homePos.x - m.pos.x;
        const dz = m.homePos.z - m.pos.z;
        const len = Math.hypot(dx, dz);
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.4 * dt);
        if (len < 0.85) {
          m.pos.x = m.homePos.x;
          m.pos.z = m.homePos.z;
          m.resetting = false;
          m.hp = m.maxHp;
        } else {
          m.pos.x += (dx / len) * (m.def.moveSpeed * 1.45) * dt;
          m.pos.z += (dz / len) * (m.def.moveSpeed * 1.45) * dt;
          m.mesh.rotation.y = Math.atan2(dx, dz);
        }
        m.mesh.position.x = m.pos.x;
        m.mesh.position.z = m.pos.z;
        continue;
      }

      // Check proximity aggro only if no active target
      if (!target) {
        let bestD = m.def.aggroRadius;
        for (const h of this.heroes) {
          if (!h.alive || (h.cloakTimer > 0 && !this.isHeroRevealed(h))) continue;
          const d = Math.hypot(h.pos.x - m.pos.x, h.pos.z - m.pos.z);
          if (d < bestD) {
            bestD = d;
            target = h;
          }
        }
        if (target) m.aggroTargetId = target.id;
      }

      if (target) {
        const dx = target.pos.x - m.pos.x;
        const dz = target.pos.z - m.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > m.def.leashRadius + 6) {
          m.resetting = true;
          m.aggroTargetId = null;
          continue;
        }
        m.mesh.rotation.y = Math.atan2(dx, dz);
        if (d <= m.def.attackRange + HERO_RADIUS) {
          if (m.attackCooldown <= 0) {
            m.attackCooldown = m.def.attackInterval;
            if (m.kind === 'dragon' || m.kind === 'baron') {
              const start = m.pos.clone().add(new THREE.Vector3(0, m.kind === 'dragon' ? 3.8 : 4.2, 0));
              const dir = _v1.subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), start).normalize();
              this.spawnProjectile(
                'red', // Treated visually as hostile monster orb
                m.id,
                start,
                dir.multiplyScalar(32),
                0.72,
                m.def.damage,
                m.kind === 'baron',
                0,
                m.kind === 'baron' ? 1.2 : 0,
                1.4,
                m.kind === 'dragon' ? 0xf59e0b : 0xa855f7,
                false,
                target.id,
                'hero'
              );
            } else {
              this.applyDamageToHero(target, m.def.damage, m.id, 'red', false, false);
              this.spawnParticles(target.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), m.kind === 'blue_buff' ? 0x38bdf8 : m.kind === 'red_buff' ? 0xf97316 : 0xd6d3d1, 5, 5, 10, 0.55);
            }
          }
        } else {
          const spd = m.def.moveSpeed * (m.slowTimer > 0 ? 0.6 : 1);
          m.pos.x += (dx / Math.max(0.1, d)) * spd * dt;
          m.pos.z += (dz / Math.max(0.1, d)) * spd * dt;
          this.resolvePositionCollision(m.pos, m.def.bodyRadius);
        }
      }
      m.mesh.position.x = m.pos.x;
      m.mesh.position.z = m.pos.z;
    }

    this.monsters = this.monsters.filter((m) => m.alive);

    // Animate ground Monster Leash Range rings (subtle far away, bright near/aggro, pulsing amber-red on reset)
    const player = this.getPlayer();
    const px = player ? player.pos.x : this.camera.position.x;
    const pz = player ? player.pos.z : this.camera.position.z;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 9);
    for (const [campId, entry] of this.campLeashRings.entries()) {
      const campMonsters = this.monsters.filter((m) => m.campId === campId && m.alive);
      if (campMonsters.length === 0) {
        entry.ring.visible = false;
        entry.fill.visible = false;
        continue;
      }
      entry.ring.visible = true;
      entry.fill.visible = true;
      const isResetting = campMonsters.some((m) => m.resetting);
      const isAggro = campMonsters.some((m) => m.aggroTargetId !== null);
      const dist = Math.hypot(px - entry.def.x, pz - entry.def.z);
      const vis = computeLeashRingOpacity(dist, entry.def.leashRadius, isAggro, isResetting);
      if (isResetting) {
        const warnCol = pulse > 0.5 ? 0xf87171 : 0xfbbf24;
        entry.mat.color.setHex(warnCol);
        entry.fillMat.color.setHex(warnCol);
        entry.mat.opacity = 0.62 + pulse * 0.34;
        entry.fillMat.opacity = 0.1 + pulse * 0.12;
      } else {
        entry.mat.color.setHex(entry.baseColor);
        entry.fillMat.color.setHex(entry.baseColor);
        entry.mat.opacity = vis.ringOpacity;
        entry.fillMat.opacity = vis.fillOpacity;
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 140);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 140);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private updateCameraAndViewModel(dt: number): void {
    const player = this.getPlayer();
    if (!player) return;

    this.syncCameraVisibility();

    if (player.alive) {
      const shakeX = (Math.random() - 0.5) * this.screenShake * 0.28;
      const shakeY = (Math.random() - 0.5) * this.screenShake * 0.28;

      if (this.cameraMode === 'first') {
        // First-Person camera right at hero eye height looking through the crosshair
        this.camera.position.set(player.pos.x + shakeX, player.pos.y + 2.52 + shakeY, player.pos.z);
        this.camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

        // Smooth camera sway, stride bob, and hero-specific weapon swing/recoil motion
        updateViewModelMotion(
          this.viewModelAnchor,
          player.heroId,
          player.anim,
          {
            walkPhase: player.walkPhase,
            walkBlend: player.walkBlend,
            grounded: player.grounded,
            dashing: player.dashTimer > 0,
            yaw: player.yaw,
            pitch: player.pitch,
            elapsed: this.elapsed,
          },
          dt
        );
      } else {
        // Over-the-shoulder Third-Person camera framed to showcase the hero silhouette & lane ahead
        const pivot = _v1.set(player.pos.x, player.pos.y + 2.48, player.pos.z);
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);
        const cp = Math.cos(player.pitch);
        const backX = Math.sin(player.yaw) * cp;
        const backY = -Math.sin(player.pitch) * 0.85 + 0.18;
        const backZ = Math.cos(player.yaw) * cp;

        const shoulderOffset = 1.02;
        // Check obstacle pull-in target distance (AABBs + solid boulders/pillars/trunks) and damp smoothly
        let targetDist = this.tpDistance;
        const checkX = pivot.x + backX * this.tpDistance + rightX * shoulderOffset;
        const checkY = Math.max(1.35, pivot.y + backY * this.tpDistance);
        const checkZ = pivot.z + backZ * this.tpDistance + rightZ * shoulderOffset;
        if (
          pointHitsSolidObstacle(checkX, checkY, checkZ, 0.55, this.obstacles, this.cylinderObstacles) ||
          segmentHitsSolidObstacle(
            pivot.x + rightX * shoulderOffset,
            pivot.y,
            pivot.z + rightZ * shoulderOffset,
            checkX,
            checkY,
            checkZ,
            0.35,
            this.obstacles,
            this.cylinderObstacles
          )
        ) {
          targetDist = this.tpDistance * 0.36;
        }
        this.currentTpDist = THREE.MathUtils.damp(this.currentTpDist, targetDist, 10, dt);

        const desiredX = pivot.x + backX * this.currentTpDist + rightX * shoulderOffset;
        const desiredY = Math.max(1.35, pivot.y + backY * this.currentTpDist);
        const desiredZ = pivot.z + backZ * this.currentTpDist + rightZ * shoulderOffset;

        const bound = MAP_HALF - 0.8;
        const finalX = THREE.MathUtils.clamp(desiredX, -bound, bound);
        const finalZ = THREE.MathUtils.clamp(desiredZ, -bound, bound);

        this.camera.position.set(finalX + shakeX, desiredY + shakeY, finalZ);
        this.camera.rotation.set(player.pitch - 0.08, player.yaw, 0, 'YXZ');
      }

      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const baseFov = this.cameraMode === 'first' ? 72 : 64;
      const targetFov = sprinting || player.speedBuffTimer > 0 ? baseFov + 6 : baseFov;
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Spectate living ally bot while respawning
      const allies = this.heroes.filter((h) => h.team === 'blue' && !h.isPlayer && h.alive);
      if (allies.length > 0) {
        const ally = allies[this.spectateIdx % allies.length];
        const back = new THREE.Vector3(Math.sin(ally.yaw) * 10, 5.5, Math.cos(ally.yaw) * 10);
        this.camera.position.lerp(ally.pos.clone().add(back), Math.min(1, dt * 6));
        this.camera.lookAt(ally.pos.x, 1.8, ally.pos.z);
      }
    }
  }

  // ==================== HUD PROJECTION ====================
  private toScreen(pos: THREE.Vector3, w: number, h: number): { x: number; y: number; visible: boolean } {
    _projVec.copy(pos).project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return { x: 0, y: 0, visible: false };
    return {
      x: (_projVec.x * 0.5 + 0.5) * w,
      y: (-_projVec.y * 0.5 + 0.5) * h,
      visible: true,
    };
  }

  private emitSnapshot(): void {
    const player = this.getPlayer();
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    const projectedBars: ProjectedBar[] = [];
    const floatingDamages: FloatingDamage[] = [];
    const minimap: MinimapEntity[] = [];
    const minimapVision: MinimapVisionCircle[] = [];
    const mapSize = MAP_HALF * 2;
    const toNorm = (v: number) => THREE.MathUtils.clamp((v + MAP_HALF) / mapSize, 0, 1);

    if (this.phase === 'playing') {
      // Build shared Blue team vision sources (used for both Fog of War mask & enemy hero minimap filtering)
      const visionSources: Array<{ x: number; z: number; r: number }> = [];
      const addVision = (x: number, z: number, worldRadius: number) => {
        visionSources.push({ x, z, r: worldRadius });
        minimapVision.push({ x: toNorm(x), y: toNorm(z), r: worldRadius / mapSize });
      };

      for (const hr of this.heroes) {
        if (hr.alive && hr.team === 'blue') addVision(hr.pos.x, hr.pos.z, 34);
      }
      for (const d of this.drones) {
        if (d.team === 'blue') addVision(d.pos.x, d.pos.z, d.visionRadius);
      }
      for (const m of this.minions) {
        if (m.alive && m.team === 'blue') addVision(m.pos.x, m.pos.z, 20);
      }
      for (const t of this.towers) {
        if (t.alive && t.team === 'blue') addVision(t.pos.x, t.pos.z, 28);
      }
      if (this.nexuses?.blue.alive) {
        addVision(this.nexuses.blue.pos.x, this.nexuses.blue.pos.z, 36);
      }

      const isInBlueVision = (x: number, z: number): boolean => {
        for (const vs of visionSources) {
          const dx = x - vs.x;
          const dz = z - vs.z;
          if (dx * dx + dz * dz <= vs.r * vs.r) return true;
        }
        return false;
      };

      // Heroes (respect Fog of War shared vision & stealth / Wisp Drone true-sight)
      for (const hr of this.heroes) {
        if (!hr.alive) {
          if (hr.team === 'blue' && hr.lastDeathPos) {
            minimap.push({
              id: `rev_${hr.id}`,
              x: toNorm(hr.lastDeathPos.x),
              y: toNorm(hr.lastDeathPos.z),
              team: hr.team,
              kind: 'revive',
            });
          }
          continue;
        }
        const hiddenByCloak = hr.team === 'red' && hr.cloakTimer > 0 && !this.isHeroRevealed(hr);
        if (hiddenByCloak) continue;

        const visibleOnMinimap = hr.team === 'blue' || isInBlueVision(hr.pos.x, hr.pos.z);
        if (visibleOnMinimap) {
          minimap.push({
            id: hr.id,
            x: toNorm(hr.pos.x),
            y: toNorm(hr.pos.z),
            team: hr.team,
            kind: hr.isPlayer ? 'player' : 'hero',
            heroId: hr.heroId,
            cloaked: hr.cloakTimer > 0,
            yaw: hr.yaw,
          });
        }
        if (!hr.isPlayer && hr.pos.distanceTo(this.camera.position) < 68) {
          const p = this.toScreen(_v1.set(hr.pos.x, hr.pos.y + 3.6, hr.pos.z), w, h);
          if (p.visible) {
            projectedBars.push({
              id: hr.id,
              x: p.x,
              y: p.y,
              width: 68,
              hpRatio: Math.max(0, hr.hp / Math.max(1, hr.maxHp)),
              shieldRatio: Math.min(1, hr.shield / Math.max(1, hr.maxHp)),
              team: hr.team,
              kind: 'hero',
              label: hr.name,
              level: hr.level,
              stunned: hr.stunTimer > 0,
              corroded: hr.corrodeTimer > 0,
              revealed: hr.cloakTimer > 0 && this.isHeroRevealed(hr),
            });
          }
        }
      }
      // Wisp Drones (vision reveal circles on minimap)
      for (const d of this.drones) {
        minimap.push({
          id: d.id,
          x: toNorm(d.pos.x),
          y: toNorm(d.pos.z),
          team: d.team,
          kind: 'drone',
          radiusNorm: d.visionRadius / (MAP_HALF * 2),
        });
      }
      // Minions
      for (const m of this.minions) {
        if (!m.alive) continue;
        minimap.push({ id: m.id, x: toNorm(m.pos.x), y: toNorm(m.pos.z), team: m.team, kind: 'minion' });
        if (m.pos.distanceTo(this.camera.position) < 42) {
          const p = this.toScreen(_v1.set(m.pos.x, m.pos.y + 2.2, m.pos.z), w, h);
          if (p.visible) {
            projectedBars.push({
              id: m.id,
              x: p.x,
              y: p.y,
              width: 34,
              hpRatio: Math.max(0, m.hp / m.maxHp),
              shieldRatio: 0,
              team: m.team,
              kind: 'minion',
            });
          }
        }
      }
      // Towers (with RoV protection badge & minimap shield state)
      for (const t of this.towers) {
        if (!t.alive) continue;
        const protectedFlag = !isTowerVulnerable(t, this.towers);
        minimap.push({
          id: t.id,
          x: toNorm(t.pos.x),
          y: toNorm(t.pos.z),
          team: t.team,
          kind: 'tower',
          protected: protectedFlag,
        });
        if (t.pos.distanceTo(this.camera.position) < 76) {
          const p = this.toScreen(_v1.set(t.pos.x, 14.0, t.pos.z), w, h);
          if (p.visible) {
            projectedBars.push({
              id: t.id,
              x: p.x,
              y: p.y,
              width: 86,
              hpRatio: Math.max(0, t.hp / t.maxHp),
              shieldRatio: 0,
              team: t.team,
              kind: 'tower',
              label: `ป้อม T${t.tier}`,
              protected: protectedFlag,
            });
          }
        }
      }
      // Nexuses
      if (this.nexuses) {
        for (const n of [this.nexuses.blue, this.nexuses.red]) {
          if (!n.alive) continue;
          const protectedFlag = !isNexusVulnerable(n.team, this.towers);
          minimap.push({
            id: n.id,
            x: toNorm(n.pos.x),
            y: toNorm(n.pos.z),
            team: n.team,
            kind: 'nexus',
            protected: protectedFlag,
          });
          if (n.pos.distanceTo(this.camera.position) < 88) {
            const p = this.toScreen(_v1.set(n.pos.x, 11.4, n.pos.z), w, h);
            if (p.visible) {
              projectedBars.push({
                id: n.id,
                x: p.x,
                y: p.y,
                width: 118,
                hpRatio: Math.max(0, n.hp / n.maxHp),
                shieldRatio: 0,
                team: n.team,
                kind: 'nexus',
                label: n.team === 'blue' ? 'Nexus ทีมน้ำเงิน' : 'Nexus ทีมแดง',
                protected: protectedFlag,
              });
            }
          }
        }
      }
      // Jungle camps, buffs & epic river bosses on minimap (always show objective spawns clearly)
      const shownCampIds = new Set<string>();
      for (const mon of this.monsters) {
        if (!mon.alive) continue;
        if (!shownCampIds.has(mon.campId)) {
          shownCampIds.add(mon.campId);
          minimap.push({
            id: `camp_${mon.campId}`,
            x: toNorm(mon.def.x),
            y: toNorm(mon.def.z),
            team: 'neutral',
            kind: mon.kind === 'dragon' || mon.kind === 'baron' ? 'boss' : mon.kind === 'creep' ? 'camp' : 'buff',
            campKind: mon.kind,
            alive: true,
          });
        }
        if (mon.pos.distanceTo(this.camera.position) < (mon.kind === 'dragon' || mon.kind === 'baron' ? 84 : 52)) {
          const isBoss = mon.kind === 'dragon' || mon.kind === 'baron';
          const yOff = isBoss ? 8.2 : mon.kind === 'creep' ? 2.8 : 4.2;
          const p = this.toScreen(_v1.set(mon.pos.x, mon.pos.y + yOff, mon.pos.z), w, h);
          if (p.visible) {
            projectedBars.push({
              id: mon.id,
              x: p.x,
              y: p.y,
              width: isBoss ? 124 : mon.kind === 'creep' ? 46 : 74,
              hpRatio: Math.max(0, mon.hp / mon.maxHp),
              shieldRatio: 0,
              team: 'neutral',
              kind: isBoss ? 'boss' : 'monster',
              label: mon.name,
              resetting: mon.resetting,
            });
          }
        }
      }
      for (const def of JUNGLE_CAMPS) {
        if (!shownCampIds.has(def.id)) {
          minimap.push({
            id: `camp_dead_${def.id}`,
            x: toNorm(def.x),
            y: toNorm(def.z),
            team: 'neutral',
            kind: def.kind === 'dragon' || def.kind === 'baron' ? 'boss' : def.kind === 'creep' ? 'camp' : 'buff',
            campKind: def.kind,
            alive: false,
          });
        }
      }
      // Floating damage
      for (const fn of this.floatingNumbers) {
        const p = this.toScreen(fn.pos, w, h);
        if (p.visible) {
          floatingDamages.push({ id: fn.id, x: p.x, y: p.y, text: fn.text, color: fn.color, crit: fn.crit });
        }
      }
    }

    const scoreboard: ScoreboardEntry[] = this.heroes.map((hr) => ({
      id: hr.id,
      name: hr.name,
      team: hr.team,
      heroId: hr.heroId,
      heroName: HEROES[hr.heroId].title,
      isPlayer: hr.isPlayer,
      level: hr.level,
      kills: hr.kills,
      deaths: hr.deaths,
      assists: hr.assists,
      cs: hr.cs,
      gold: hr.gold,
      alive: hr.alive,
      respawnTimer: Math.ceil(hr.respawnTimer),
      items: [...hr.items],
    }));

    const pStats = player ? this.getHeroStats(player) : null;
    const alliesAlive = this.heroes.filter((h) => h.team === 'blue' && !h.isPlayer && h.alive);
    const spectatingName =
      player && !player.alive && alliesAlive.length > 0 ? alliesAlive[this.spectateIdx % alliesAlive.length].name : null;

    const snap: HudSnapshot = {
      phase: this.phase,
      winner: this.winner,
      matchTime: this.matchTime,
      blueKills: this.blueKills,
      redKills: this.redKills,
      blueNexusHp: this.nexuses?.blue.hp ?? 4500,
      blueNexusMaxHp: this.nexuses?.blue.maxHp ?? 4500,
      redNexusHp: this.nexuses?.red.hp ?? 4500,
      redNexusMaxHp: this.nexuses?.red.maxHp ?? 4500,
      blueTowersLeft: this.towers.filter((t) => t.team === 'blue' && t.alive).length,
      redTowersLeft: this.towers.filter((t) => t.team === 'red' && t.alive).length,
      blueNexusProtected: !isNexusVulnerable('blue', this.towers),
      redNexusProtected: !isNexusVulnerable('red', this.towers),
      nextWaveIn: Math.max(0, Math.ceil(this.waveTimer)),

      playerHeroId: player?.heroId ?? this.selectedHero,
      playerName: player?.name ?? 'ผู้เล่น',
      hp: Math.round(player?.hp ?? 0),
      maxHp: Math.round(player?.maxHp ?? 1),
      shield: Math.round(player?.shield ?? 0),
      mana: Math.round(player?.mana ?? 0),
      maxMana: Math.round(player?.maxMana ?? 1),
      level: player?.level ?? 1,
      exp: Math.round(player?.exp ?? 0),
      expToNext: player ? expRequiredForLevel(player.level) : 140,
      gold: Math.round(player?.gold ?? 0),
      skillPoints: player?.skillPoints ?? 0,
      kills: player?.kills ?? 0,
      deaths: player?.deaths ?? 0,
      assists: player?.assists ?? 0,
      cs: player?.cs ?? 0,
      alive: player?.alive ?? true,
      respawnTimer: Math.ceil(player?.respawnTimer ?? 0),
      spectatingName,
      inBase: player ? this.isInOwnBaseShopZone(player) || !player.alive : false,
      recallRemaining: player ? Math.max(0, player.recallTimer) : 0,
      stunnedRemaining: player ? Math.max(0, player.stunTimer) : 0,
      slowedRemaining: player ? Math.max(0, player.slowTimer) : 0,
      cloakedRemaining: player ? Math.max(0, player.cloakTimer) : 0,
      corrodedRemaining: player ? Math.max(0, player.corrodeTimer) : 0,
      blueBuffRemaining: player ? Math.max(0, player.blueBuffTimer) : 0,
      redBuffRemaining: player ? Math.max(0, player.redBuffTimer) : 0,
      dragonBuffRemaining: player ? Math.max(0, player.dragonBuffTimer) : 0,
      baronBuffRemaining: player ? Math.max(0, player.baronBuffTimer) : 0,
      nearReviveAllyName:
        player && player.alive && player.heroId === 'wisp'
          ? (this.heroes.find(
              (a) => !a.alive && a.team === player.team && a.id !== player.id && a.lastDeathPos && a.lastDeathPos.distanceTo(player.pos) < 16
            )?.name ?? null)
          : null,
      damageFlash: this.damageFlash,
      healFlash: this.healFlash,
      hitMarkerTick: this.hitMarkerTick,
      hitMarkerKill: this.hitMarkerKill,
      pointerLocked: this.pointerLocked,
      cameraMode: this.cameraMode,
      rmbCooldown: player?.rmbCooldown ?? 0,
      rmbMaxCooldown: player ? HEROES[player.heroId].rmbCooldown : 3,
      skills: player
        ? {
            q: { level: player.skills.q.level, cooldownRemaining: player.skills.q.cd, maxCooldown: player.skills.q.maxCd },
            e: { level: player.skills.e.level, cooldownRemaining: player.skills.e.cd, maxCooldown: player.skills.e.maxCd },
            r: { level: player.skills.r.level, cooldownRemaining: player.skills.r.cd, maxCooldown: player.skills.r.maxCd },
          }
        : {
            q: { level: 1, cooldownRemaining: 0, maxCooldown: 1 },
            e: { level: 1, cooldownRemaining: 0, maxCooldown: 1 },
            r: { level: 1, cooldownRemaining: 0, maxCooldown: 1 },
          },
      items: player ? [...player.items] : [],
      stats: {
        damage: Math.round(pStats?.damage ?? 0),
        ap: Math.round(pStats?.ap ?? 0),
        armor: Math.round(pStats?.armor ?? 0),
        moveSpeed: Math.round((pStats?.moveSpeed ?? 0) * 10) / 10,
        attackSpeed: Math.round((pStats?.attackSpeed ?? 0) * 100) / 100,
        cdr: Math.round((pStats?.cdr ?? 0) * 100),
        crit: Math.round((pStats?.critChance ?? 0) * 100),
      },
      towerWarning: this.towerLine.visible,

      projectedBars,
      floatingDamages,
      minimap,
      minimapVision,
      scoreboard,
      eventBanner: this.eventBanner,
      killFeed: this.killFeed.map((k) => ({ id: k.id, text: k.text, team: k.team })),
    };

    this.onSnapshot(snap);
  }

  // ==================== INPUT HANDLERS ====================
  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return;
    if (['Space', 'Tab', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);

    const player = this.getPlayer();
    if (!player) return;

    if (e.code === 'KeyQ') this.tryCastSkill(player, 'q');
    else if (e.code === 'KeyE') this.tryCastSkill(player, 'e');
    else if (e.code === 'KeyR') this.tryCastSkill(player, 'r');
    else if (e.code === 'KeyB') this.triggerRecall();
    else if (e.code === 'Digit1') this.upgradeSkill('q');
    else if (e.code === 'Digit2') this.upgradeSkill('e');
    else if (e.code === 'Digit3') this.upgradeSkill('r');
    else if (e.code === 'ArrowRight' || (e.code === 'Space' && !player.alive)) this.spectateIdx += 1;
    else if (e.code === 'ArrowLeft' && !player.alive) this.spectateIdx = Math.max(0, this.spectateIdx - 1);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.shopOpen || this.scoreboardOpen) return;
    this.audio.unlock();
    if (!this.pointerLocked) {
      this.requestPointerLock();
      this.fallbackDrag = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
    if (e.button === 0) this.mouseDownLeft = true;
    else if (e.button === 2) this.mouseDownRight = true;
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDownLeft = false;
    else if (e.button === 2) this.mouseDownRight = false;
    this.fallbackDrag = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.shopOpen) return;
    const p = this.getPlayer();
    if (!p || !p.alive) return;
    const sens = 0.0024;
    if (this.pointerLocked) {
      if (Math.abs(e.movementX) > 180 || Math.abs(e.movementY) > 180) return;
      p.yaw -= e.movementX * sens;
      p.pitch = THREE.MathUtils.clamp(p.pitch - e.movementY * sens, -0.58, 0.52);
    } else if (this.fallbackDrag) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      p.yaw -= dx * sens * 1.6;
      p.pitch = THREE.MathUtils.clamp(p.pitch - dy * sens * 1.6, -0.58, 0.52);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing' || this.shopOpen || this.cameraMode !== 'third') return;
    this.tpDistance = THREE.MathUtils.clamp(this.tpDistance + Math.sign(e.deltaY) * 0.85, 5.4, 13.5);
  };

  private onPointerLockChange = (): void => {
    const wasLocked = this.pointerLocked;
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      if (wasLocked) {
        this.lastPointerLockExit = performance.now();
      }
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
    }
  };

  private onPointerLockError = (): void => {
    // Browser declined pointer lock (e.g. cooldown or iframe); fallback drag-look stays active
    this.pointerLocked = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.textures.dispose();
    this.particleGeo.dispose();
    this.projSphereGeo.dispose();
    this.projTailGeo.dispose();
    this.ringOuterGeo.dispose();
    this.runeRingGeo.dispose();
    this.ringDiscGeo.dispose();
    this.decalPlaneGeo.dispose();
    this.shardGeo.dispose();
    this.casingGeo.dispose();
    this.iceCrystalGeo.dispose();
    this.pillarGeo.dispose();
    this.beamCylGeo.dispose();
    this.slashCrescentGeo.dispose();
    this.slashRimGeo.dispose();
    this.cycloneCrescentAGeo.dispose();
    this.cycloneCrescentBGeo.dispose();
    this.waveCrescentGeo.dispose();
    this.waveRimGeo.dispose();
    this.glowTex.dispose();
    this.runeTex.dispose();
    this.hexShieldTex.dispose();
    this.crackTex.dispose();
    this.scorchTex.dispose();
    this.radarTex.dispose();
    this.slashTex.dispose();
    this.sparkTex.dispose();
    this.whiteCoreMat.dispose();
    this.brassCasingMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
