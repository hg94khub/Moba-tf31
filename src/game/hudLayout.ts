export type HudControlId =
  | 'joystick'
  | 'fire'
  | 'reload'
  | 'skill1'
  | 'skill2'
  | 'ult'
  | 'jump'
  | 'shop'
  | 'recall';

export type HudPresetId = 'two_finger' | 'three_finger' | 'four_finger_claw';

export interface HudControlConfig {
  id: HudControlId;
  x: number; // viewport % (center anchor), clamped 3..97
  y: number; // viewport % (center anchor), clamped 5..95
  scale: number; // 0.6..1.6
  opacity: number; // 0.25..1.0
  visible: boolean;
  locked: boolean;
}

export interface HudLayoutState {
  version: 1;
  presetId: HudPresetId | 'custom';
  snapToGrid: boolean;
  gridStepPct: number;
  controls: Record<HudControlId, HudControlConfig>;
}

export interface HudControlMeta {
  id: HudControlId;
  labelTH: string;
  shortLabelTH: string;
  badge: string;
  baseSizePx: number;
  optional: boolean;
  accent: string;
}

export const HUD_CONTROL_IDS: HudControlId[] = [
  'joystick',
  'fire',
  'reload',
  'skill1',
  'skill2',
  'ult',
  'jump',
  'shop',
  'recall',
];

export const HUD_CONTROL_META: Record<HudControlId, HudControlMeta> = {
  joystick: {
    id: 'joystick',
    labelTH: 'จอยสติ๊กเคลื่อนที่',
    shortLabelTH: 'เดิน',
    badge: 'MOVE',
    baseSizePx: 128,
    optional: false,
    accent: '#38bdf8',
  },
  fire: {
    id: 'fire',
    labelTH: 'ยิง / โจมตี',
    shortLabelTH: 'โจมตี',
    badge: 'ATK',
    baseSizePx: 78,
    optional: false,
    accent: '#ef4444',
  },
  reload: {
    id: 'reload',
    labelTH: 'รีโหลด / ท่าเสริม',
    shortLabelTH: 'รอง',
    badge: 'RMB',
    baseSizePx: 54,
    optional: true,
    accent: '#f59e0b',
  },
  skill1: {
    id: 'skill1',
    labelTH: 'สกิล 1 (Q)',
    shortLabelTH: 'สกิล 1',
    badge: 'Q',
    baseSizePx: 60,
    optional: false,
    accent: '#38bdf8',
  },
  skill2: {
    id: 'skill2',
    labelTH: 'สกิล 2 (E)',
    shortLabelTH: 'สกิล 2',
    badge: 'E',
    baseSizePx: 60,
    optional: false,
    accent: '#22c55e',
  },
  ult: {
    id: 'ult',
    labelTH: 'ท่าไม้ตาย (R)',
    shortLabelTH: 'อัลติ',
    badge: 'R',
    baseSizePx: 62,
    optional: true,
    accent: '#fbbf24',
  },
  jump: {
    id: 'jump',
    labelTH: 'กระโดด / หลบ',
    shortLabelTH: 'โดด',
    badge: 'JMP',
    baseSizePx: 56,
    optional: true,
    accent: '#cbd5e1',
  },
  shop: {
    id: 'shop',
    labelTH: 'ร้านค้า / โต้ตอบ',
    shortLabelTH: 'ร้าน',
    badge: 'SHOP',
    baseSizePx: 50,
    optional: true,
    accent: '#f59e0b',
  },
  recall: {
    id: 'recall',
    labelTH: 'วาร์ปกลับฐาน (B)',
    shortLabelTH: 'กลับฐาน',
    badge: 'B',
    baseSizePx: 48,
    optional: true,
    accent: '#38bdf8',
  },
};

export interface HudPresetMeta {
  id: HudPresetId;
  labelTH: string;
  descTH: string;
}

export const HUD_PRESETS: HudPresetMeta[] = [
  { id: 'two_finger', labelTH: '2 นิ้ว', descTH: 'มาตรฐาน เล่นสบาย' },
  { id: 'three_finger', labelTH: '3 นิ้ว', descTH: 'ยิงซ้ายบน เล็งขวา' },
  { id: 'four_finger_claw', labelTH: '4 นิ้ว Claw', descTH: 'โปร กดสกิลพร้อมเล็ง' },
];

export const HUD_MIN_SCALE = 0.6;
export const HUD_MAX_SCALE = 1.6;
export const HUD_MIN_OPACITY = 0.25;
export const HUD_MAX_OPACITY = 1.0;
export const HUD_DEFAULT_GRID_STEP = 4;

const HUD_LAYOUT_STORAGE_PREFIX = 'moba_fps_hud_layout_v1:';
const HUD_TOUCH_PREF_KEY = 'moba_fps_touch_enabled_v1';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function snapPercentage(value: number, stepPct = HUD_DEFAULT_GRID_STEP): number {
  const step = Math.max(1, Math.min(10, Number.isFinite(stepPct) ? stepPct : HUD_DEFAULT_GRID_STEP));
  return Math.round(value / step) * step;
}

export function clampControlConfig(cfg: HudControlConfig): HudControlConfig {
  const meta = HUD_CONTROL_META[cfg.id];
  return {
    id: cfg.id,
    x: Number(clamp(Number.isFinite(cfg.x) ? cfg.x : 50, 3, 97).toFixed(2)),
    y: Number(clamp(Number.isFinite(cfg.y) ? cfg.y : 50, 5, 95).toFixed(2)),
    scale: Number(clamp(Number.isFinite(cfg.scale) ? cfg.scale : 1, HUD_MIN_SCALE, HUD_MAX_SCALE).toFixed(2)),
    opacity: Number(clamp(Number.isFinite(cfg.opacity) ? cfg.opacity : 0.9, HUD_MIN_OPACITY, HUD_MAX_OPACITY).toFixed(2)),
    visible: meta.optional ? Boolean(cfg.visible) : true,
    locked: Boolean(cfg.locked),
  };
}

export function applyDragPosition(
  cfg: HudControlConfig,
  nextX: number,
  nextY: number,
  snapToGrid: boolean,
  gridStepPct = HUD_DEFAULT_GRID_STEP
): HudControlConfig {
  if (cfg.locked) return cfg;
  const x = snapToGrid ? snapPercentage(nextX, gridStepPct) : nextX;
  const y = snapToGrid ? snapPercentage(nextY, gridStepPct) : nextY;
  return clampControlConfig({ ...cfg, x, y });
}

function makeControl(
  id: HudControlId,
  x: number,
  y: number,
  scale = 1,
  opacity = 0.88,
  visible = true,
  locked = false
): HudControlConfig {
  return clampControlConfig({ id, x, y, scale, opacity, visible, locked });
}

export function createPresetLayout(presetId: HudPresetId): HudLayoutState {
  if (presetId === 'three_finger') {
    return {
      version: 1,
      presetId,
      snapToGrid: true,
      gridStepPct: HUD_DEFAULT_GRID_STEP,
      controls: {
        joystick: makeControl('joystick', 14, 72, 1.0, 0.88),
        fire: makeControl('fire', 14, 28, 1.08, 0.92),
        reload: makeControl('reload', 88, 52, 0.95, 0.86),
        skill1: makeControl('skill1', 74, 76, 1.0, 0.9),
        skill2: makeControl('skill2', 78, 58, 1.0, 0.9),
        ult: makeControl('ult', 88, 72, 1.05, 0.92),
        jump: makeControl('jump', 64, 82, 0.96, 0.85),
        shop: makeControl('shop', 90, 26, 0.92, 0.85),
        recall: makeControl('recall', 52, 84, 0.9, 0.8),
      },
    };
  }

  if (presetId === 'four_finger_claw') {
    return {
      version: 1,
      presetId,
      snapToGrid: true,
      gridStepPct: HUD_DEFAULT_GRID_STEP,
      controls: {
        joystick: makeControl('joystick', 14, 72, 1.0, 0.85),
        fire: makeControl('fire', 12, 26, 1.05, 0.9),
        reload: makeControl('reload', 24, 26, 0.92, 0.85),
        skill1: makeControl('skill1', 76, 26, 0.96, 0.88),
        skill2: makeControl('skill2', 88, 26, 0.96, 0.88),
        ult: makeControl('ult', 88, 60, 1.04, 0.9),
        jump: makeControl('jump', 88, 80, 1.02, 0.88),
        shop: makeControl('shop', 74, 82, 0.9, 0.84),
        recall: makeControl('recall', 62, 84, 0.88, 0.8),
      },
    };
  }

  // Default: 2-Finger ergonomic landscape layout
  return {
    version: 1,
    presetId: 'two_finger',
    snapToGrid: true,
    gridStepPct: HUD_DEFAULT_GRID_STEP,
    controls: {
      joystick: makeControl('joystick', 14, 72, 1.0, 0.88),
      fire: makeControl('fire', 86, 74, 1.08, 0.94),
      reload: makeControl('reload', 90, 48, 0.95, 0.86),
      skill1: makeControl('skill1', 72, 80, 0.98, 0.9),
      skill2: makeControl('skill2', 74, 62, 0.98, 0.9),
      ult: makeControl('ult', 84, 52, 1.0, 0.92),
      jump: makeControl('jump', 62, 82, 0.94, 0.85),
      shop: makeControl('shop', 90, 28, 0.9, 0.86),
      recall: makeControl('recall', 52, 84, 0.88, 0.8),
    },
  };
}

export function cloneHudLayout(layout: HudLayoutState): HudLayoutState {
  const controls = {} as Record<HudControlId, HudControlConfig>;
  for (const id of HUD_CONTROL_IDS) {
    controls[id] = { ...layout.controls[id] };
  }
  return {
    version: 1,
    presetId: layout.presetId,
    snapToGrid: Boolean(layout.snapToGrid),
    gridStepPct: layout.gridStepPct,
    controls,
  };
}

/**
 * Strictly validates and clamps untrusted HUD layout objects from server or localStorage.
 */
export function sanitizeHudLayout(raw: unknown): HudLayoutState {
  const fallback = createPresetLayout('two_finger');
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const validPresets = new Set<string>(['two_finger', 'three_finger', 'four_finger_claw', 'custom']);
  const presetId =
    typeof obj.presetId === 'string' && validPresets.has(obj.presetId)
      ? (obj.presetId as HudPresetId | 'custom')
      : 'custom';

  const snapToGrid = typeof obj.snapToGrid === 'boolean' ? obj.snapToGrid : fallback.snapToGrid;
  const gridStepPct =
    typeof obj.gridStepPct === 'number' && Number.isFinite(obj.gridStepPct)
      ? Math.round(clamp(obj.gridStepPct, 2, 10))
      : HUD_DEFAULT_GRID_STEP;

  const rawControls =
    obj.controls && typeof obj.controls === 'object' ? (obj.controls as Record<string, unknown>) : {};

  const controls = {} as Record<HudControlId, HudControlConfig>;
  for (const id of HUD_CONTROL_IDS) {
    const def = fallback.controls[id];
    const rc =
      rawControls[id] && typeof rawControls[id] === 'object'
        ? (rawControls[id] as Record<string, unknown>)
        : {};
    controls[id] = clampControlConfig({
      id,
      x: typeof rc.x === 'number' ? rc.x : def.x,
      y: typeof rc.y === 'number' ? rc.y : def.y,
      scale: typeof rc.scale === 'number' ? rc.scale : def.scale,
      opacity: typeof rc.opacity === 'number' ? rc.opacity : def.opacity,
      visible: typeof rc.visible === 'boolean' ? rc.visible : def.visible,
      locked: typeof rc.locked === 'boolean' ? rc.locked : def.locked,
    });
  }

  return {
    version: 1,
    presetId,
    snapToGrid,
    gridStepPct,
    controls,
  };
}

export function isTouchPreferredDevice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(pointer: coarse)').matches) return true;
  } catch {
    // ignore
  }
  if (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) return true;
  return window.innerWidth <= 960;
}

export function loadTouchControlsPref(): boolean | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const v = window.localStorage.getItem(HUD_TOUCH_PREF_KEY);
    if (v === '1') return true;
    if (v === '0') return false;
    return null;
  } catch {
    return null;
  }
}

export function saveTouchControlsPref(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(HUD_TOUCH_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function loadCachedHudLayout(scopeKey: string): HudLayoutState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${HUD_LAYOUT_STORAGE_PREFIX}${scopeKey}`);
    if (!raw) return null;
    return sanitizeHudLayout(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCachedHudLayout(scopeKey: string, layout: HudLayoutState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      `${HUD_LAYOUT_STORAGE_PREFIX}${scopeKey}`,
      JSON.stringify(sanitizeHudLayout(layout))
    );
  } catch {
    // ignore
  }
}
