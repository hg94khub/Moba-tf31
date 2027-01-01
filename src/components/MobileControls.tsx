import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Crosshair,
  Home,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { HEROES } from '../game/constants';
import {
  HUD_CONTROL_META,
  type HudControlConfig,
  type HudControlId,
  type HudLayoutState,
} from '../game/hudLayout';
import type { HudSnapshot, SkillKey } from '../game/types';

interface MobileControlsProps {
  snap: HudSnapshot;
  layout: HudLayoutState;
  onMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFireChange: (active: boolean) => void;
  onSecondaryChange: (active: boolean) => void;
  onJump: () => void;
  onCastSkill: (key: SkillKey) => void;
  onRecall: () => void;
  onOpenShop: () => void;
}

const JOYSTICK_MAX_RADIUS = 38;

function positionStyle(cfg: HudControlConfig, sizePx: number) {
  return {
    left: `${cfg.x}%`,
    top: `${cfg.y}%`,
    width: `${sizePx}px`,
    height: `${sizePx}px`,
    transform: `translate(-50%, -50%) scale(${cfg.scale})`,
    opacity: cfg.opacity,
  } as const;
}

function safeSetPointerCapture(el: Element, pointerId: number) {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Ignore on synthetic pointer events or unsupported webviews
  }
}

export function MobileControls({
  snap,
  layout,
  onMove,
  onLookDelta,
  onFireChange,
  onSecondaryChange,
  onJump,
  onCastSkill,
  onRecall,
  onOpenShop,
}: MobileControlsProps) {
  const hero = HEROES[snap.playerHeroId];

  // Multi-touch joystick state
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  // Multi-touch aim pad state (covers right half behind buttons)
  const aimPointerId = useRef<number | null>(null);
  const aimLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Active button visual feedback
  const [pressedIds, setPressedIds] = useState<Partial<Record<HudControlId, boolean>>>({});

  // Dismissible portrait rotate hint for phones
  const [isPortraitPhone, setIsPortraitPhone] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerWidth < window.innerHeight && window.innerWidth <= 640;
      setIsPortraitPhone(portrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  // Ensure continuous inputs stop cleanly on unmount
  useEffect(() => {
    return () => {
      onMove(0, 0);
      onFireChange(false);
      onSecondaryChange(false);
    };
  }, [onMove, onFireChange, onSecondaryChange]);

  const markPressed = (id: HudControlId, active: boolean) => {
    setPressedIds((prev) => (prev[id] === active ? prev : { ...prev, [id]: active }));
  };

  // ==================== Joystick pointer handlers ====================
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerId.current = e.pointerId;
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setJoyActive(true);
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const updateJoyFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, JOYSTICK_MAX_RADIUS);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;
    setJoyKnob({ x: knobX, y: knobY });

    const normX = knobX / JOYSTICK_MAX_RADIUS;
    const normY = knobY / JOYSTICK_MAX_RADIUS;
    const dead = 0.1;
    if (Math.hypot(normX, normY) < dead) {
      onMove(0, 0);
    } else {
      onMove(normX, normY);
    }
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyActive(false);
    setJoyKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  // ==================== Aim pad pointer handlers ====================
  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current !== null) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    aimPointerId.current = e.pointerId;
    aimLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - aimLast.current.x;
    const dy = e.clientY - aimLast.current.y;
    aimLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current !== e.pointerId) return;
    aimPointerId.current = null;
  };

  const renderHoldButton = (
    id: 'fire' | 'reload',
    onChange: (active: boolean) => void,
    children: React.ReactNode
  ) => {
    const cfg = layout.controls[id];
    const meta = HUD_CONTROL_META[id];
    if (!cfg.visible) return null;
    const active = Boolean(pressedIds[id]);
    const isFire = id === 'fire';
    const rmbCd = id === 'reload' && snap.rmbCooldown > 0.05 ? snap.rmbCooldown : 0;

    return (
      <button
        key={id}
        type="button"
        data-touch-control={id}
        aria-label={meta.labelTH}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          safeSetPointerCapture(e.currentTarget, e.pointerId);
          markPressed(id, true);
          onChange(true);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          markPressed(id, false);
          onChange(false);
        }}
        onPointerCancel={() => {
          markPressed(id, false);
          onChange(false);
        }}
        style={{
          ...positionStyle(cfg, meta.baseSizePx),
          borderColor: active ? '#fef08a' : meta.accent,
          background: isFire
            ? active
              ? 'radial-gradient(circle, rgba(239,68,68,0.88) 0%, rgba(127,29,29,0.92) 100%)'
              : 'radial-gradient(circle, rgba(185,28,28,0.72) 0%, rgba(69,10,10,0.86) 100%)'
            : active
            ? 'rgba(245,158,11,0.5)'
            : 'rgba(15,23,42,0.78)',
          boxShadow: active ? `0 0 18px ${meta.accent}aa` : '0 4px 14px rgba(0,0,0,0.45)',
        }}
        className="pointer-events-auto touch-none-strict fixed z-20 rounded-full border-2 flex flex-col items-center justify-center text-white select-none active:scale-95 transition-transform"
      >
        {children}
        {rmbCd > 0 && (
          <span className="absolute inset-0 rounded-full bg-slate-950/80 flex items-center justify-center font-display font-bold text-xs tabular-nums">
            {rmbCd.toFixed(1)}
          </span>
        )}
      </button>
    );
  };

  const renderSkillButton = (id: 'skill1' | 'skill2' | 'ult', key: SkillKey) => {
    const cfg = layout.controls[id];
    const meta = HUD_CONTROL_META[id];
    if (!cfg.visible) return null;
    const def = hero.skills[key];
    const st = snap.skills[key];
    const onCd = st.cooldownRemaining > 0.05;
    const noMana = snap.mana < def.manaCost;
    const active = Boolean(pressedIds[id]);

    return (
      <button
        key={id}
        type="button"
        data-touch-control={id}
        aria-label={meta.labelTH}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          markPressed(id, true);
          onCastSkill(key);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          markPressed(id, false);
        }}
        onPointerCancel={() => markPressed(id, false)}
        style={{
          ...positionStyle(cfg, meta.baseSizePx),
          borderColor: active ? '#ffffff' : def.color || meta.accent,
          backgroundColor: active ? 'rgba(30,41,59,0.92)' : 'rgba(9,15,30,0.82)',
          boxShadow: active ? `0 0 16px ${def.color}bb` : '0 4px 12px rgba(0,0,0,0.45)',
        }}
        className={`pointer-events-auto touch-none-strict fixed z-20 rounded-full border-2 flex flex-col items-center justify-center text-white overflow-hidden select-none ${
          noMana ? 'grayscale-[0.55]' : ''
        }`}
      >
        <span
          className="font-display font-bold text-sm leading-none"
          style={{ color: def.color || '#fff' }}
        >
          {meta.badge}
        </span>
        <span className="text-[9px] text-slate-200 leading-tight mt-0.5 truncate max-w-[85%]">
          {def.shortTag}
        </span>
        {onCd && (
          <span className="absolute inset-0 bg-slate-950/82 flex items-center justify-center font-display font-bold text-sm text-white tabular-nums">
            {Math.ceil(st.cooldownRemaining)}
          </span>
        )}
      </button>
    );
  };

  const renderTapButton = (
    id: 'jump' | 'shop' | 'recall',
    onTap: () => void,
    icon: React.ReactNode,
    label: string
  ) => {
    const cfg = layout.controls[id];
    const meta = HUD_CONTROL_META[id];
    if (!cfg.visible) return null;
    const active = Boolean(pressedIds[id]);

    return (
      <button
        key={id}
        type="button"
        data-touch-control={id}
        aria-label={meta.labelTH}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          markPressed(id, true);
          onTap();
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          markPressed(id, false);
        }}
        onPointerCancel={() => markPressed(id, false)}
        style={{
          ...positionStyle(cfg, meta.baseSizePx),
          borderColor: active ? '#fde047' : meta.accent,
          backgroundColor: active ? 'rgba(30,41,59,0.92)' : 'rgba(9,15,30,0.78)',
        }}
        className="pointer-events-auto touch-none-strict fixed z-20 rounded-full border-2 flex flex-col items-center justify-center text-white select-none shadow-lg"
      >
        {icon}
        <span className="text-[9px] font-medium leading-none mt-0.5">{label}</span>
      </button>
    );
  };

  const joyCfg = layout.controls.joystick;
  const joyMeta = HUD_CONTROL_META.joystick;

  return (
    <div
      className="fixed inset-0 z-[15] pointer-events-none safe-area-inset overflow-hidden"
      data-mobile-controls="true"
    >
      {/* Right-side invisible touch-drag camera/aim surface (multi-touch safe) */}
      <div
        data-touch-aim-pad="true"
        onPointerDown={handleAimDown}
        onPointerMove={handleAimMove}
        onPointerUp={handleAimUp}
        onPointerCancel={handleAimUp}
        className="pointer-events-auto touch-none-strict fixed top-14 right-0 bottom-0 left-[38%] z-[16]"
        aria-label="พื้นที่ลากเพื่อเล็งกล้อง"
      />

      {/* Virtual Movement Joystick */}
      {joyCfg.visible && (
        <div
          data-touch-control="joystick"
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          style={{
            ...positionStyle(joyCfg, joyMeta.baseSizePx),
            borderColor: joyActive ? '#38bdf8' : 'rgba(148,163,184,0.65)',
            background:
              'radial-gradient(circle, rgba(15,23,42,0.52) 0%, rgba(2,6,23,0.78) 100%)',
          }}
          className="pointer-events-auto touch-none-strict fixed z-20 rounded-full border-2 flex items-center justify-center shadow-xl"
          role="application"
          aria-label="จอยสติ๊กเคลื่อนที่"
        >
          {/* Subtle cardinal ticks */}
          <span className="absolute top-1.5 w-1.5 h-1.5 rounded-full bg-sky-300/60" />
          <span className="absolute bottom-1.5 w-1.5 h-1.5 rounded-full bg-sky-300/40" />
          <span className="absolute left-1.5 w-1.5 h-1.5 rounded-full bg-sky-300/40" />
          <span className="absolute right-1.5 w-1.5 h-1.5 rounded-full bg-sky-300/40" />

          {/* Knob */}
          <div
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              background: joyActive
                ? 'radial-gradient(circle at 35% 35%, #7dd3fc, #0284c7)'
                : 'radial-gradient(circle at 35% 35%, #94a3b8, #334155)',
            }}
            className="w-12 h-12 rounded-full border-2 border-white/80 shadow-lg flex items-center justify-center pointer-events-none"
          >
            <span className="w-3 h-3 rounded-full bg-white/80" />
          </div>
        </div>
      )}

      {/* Primary Fire / Attack */}
      {renderHoldButton(
        'fire',
        onFireChange,
        <>
          <Crosshair className="w-6 h-6 text-amber-100" />
          <span className="text-[9px] font-display font-bold tracking-wide mt-0.5">ยิง</span>
        </>
      )}

      {/* Reload / Secondary Attack (RMB) */}
      {renderHoldButton(
        'reload',
        onSecondaryChange,
        <>
          <RefreshCw className="w-4 h-4 text-amber-300" />
          <span className="text-[8px] font-semibold mt-0.5 leading-none">รีโหลด/รอง</span>
        </>
      )}

      {/* Skills Q / E / R */}
      {renderSkillButton('skill1', 'q')}
      {renderSkillButton('skill2', 'e')}
      {renderSkillButton('ult', 'r')}

      {/* Jump / Dash */}
      {renderTapButton(
        'jump',
        onJump,
        <ArrowUp className="w-4 h-4 text-slate-100" />,
        'โดด'
      )}

      {/* Interact / Shop */}
      {renderTapButton(
        'shop',
        onOpenShop,
        <ShoppingBag className="w-4 h-4 text-amber-300" />,
        'ร้าน'
      )}

      {/* Recall B */}
      {renderTapButton(
        'recall',
        onRecall,
        <Home className="w-4 h-4 text-sky-300" />,
        'ฐาน'
      )}

      {/* Gentle dismissible Portrait Rotate Hint */}
      {isPortraitPhone && !rotateHintDismissed && (
        <div
          data-rotate-hint="true"
          className="pointer-events-auto fixed top-[224px] left-1/2 -translate-x-1/2 z-30 w-[90vw] max-w-xs rounded-xl border border-amber-400/60 px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xl"
          style={{ backgroundColor: 'rgba(10,16,32,0.94)' }}
        >
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-amber-300 -rotate-90" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-display font-bold text-amber-200 flex items-center gap-1">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>แนะนำให้หมุนแนวนอน</span>
            </div>
            <div className="text-[11px] text-slate-300 leading-snug">
              หมุนหน้าจอเพื่อใช้จอยซ้ายและปุ่มสกิลได้ถนัดขึ้น
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRotateHintDismissed(true)}
            aria-label="ปิดคำแนะนำหมุนหน้าจอ"
            className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
