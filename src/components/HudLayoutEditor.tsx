import { useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Grid,
  Home,
  Lock,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Unlock,
  X,
} from 'lucide-react';
import {
  HUD_CONTROL_IDS,
  HUD_CONTROL_META,
  HUD_MAX_OPACITY,
  HUD_MAX_SCALE,
  HUD_MIN_OPACITY,
  HUD_MIN_SCALE,
  HUD_PRESETS,
  type HudControlId,
  type HudLayoutState,
  type HudPresetId,
  applyDragPosition,
  clampControlConfig,
  cloneHudLayout,
  createPresetLayout,
} from '../game/hudLayout';

interface HudLayoutEditorProps {
  initialLayout: HudLayoutState;
  isGuest: boolean;
  onSave: (nextLayout: HudLayoutState) => Promise<void> | void;
  onCancel: () => void;
}

function controlIcon(id: HudControlId) {
  if (id === 'fire') return <Crosshair className="w-5 h-5" />;
  if (id === 'reload') return <RefreshCw className="w-4 h-4" />;
  if (id === 'jump') return <ArrowUp className="w-4 h-4" />;
  if (id === 'shop') return <ShoppingBag className="w-4 h-4" />;
  if (id === 'recall') return <Home className="w-4 h-4" />;
  return null;
}

export function HudLayoutEditor({
  initialLayout,
  isGuest,
  onSave,
  onCancel,
}: HudLayoutEditorProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState<HudLayoutState>(() => cloneHudLayout(initialLayout));
  const [selectedId, setSelectedId] = useState<HudControlId>('fire');
  const [draggingId, setDraggingId] = useState<HudControlId | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedCfg = draft.controls[selectedId];
  const selectedMeta = HUD_CONTROL_META[selectedId];

  const updateControl = (id: HudControlId, patch: Partial<HudLayoutState['controls'][HudControlId]>) => {
    setDraft((prev) => ({
      ...prev,
      presetId: 'custom',
      controls: {
        ...prev.controls,
        [id]: clampControlConfig({
          ...prev.controls[id],
          ...patch,
          id,
        }),
      },
    }));
  };

  const applyPreset = (presetId: HudPresetId) => {
    setDraft((prev) => {
      const next = createPresetLayout(presetId);
      next.snapToGrid = prev.snapToGrid;
      return next;
    });
  };

  const handleReset = () => {
    setDraft(createPresetLayout('two_finger'));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>, id: HudControlId) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);
    if (draft.controls[id].locked) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointer events
    }
    setDraggingId(id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>, id: HudControlId) => {
    if (draggingId !== id) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pctX = ((e.clientX - rect.left) / rect.width) * 100;
    const pctY = ((e.clientY - rect.top) / rect.height) * 100;

    setDraft((prev) => ({
      ...prev,
      presetId: 'custom',
      controls: {
        ...prev.controls,
        [id]: applyDragPosition(prev.controls[id], pctX, pctY, prev.snapToGrid, prev.gridStepPct),
      },
    }));
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  const handleConfirmSave = async () => {
    setSaving(true);
    try {
      await onSave(cloneHudLayout(draft));
    } finally {
      setSaving(false);
    }
  };

  const gridPct = draft.gridStepPct;

  return (
    <div
      className="fixed inset-0 z-50 safe-area-inset overflow-hidden select-none"
      style={{ backgroundColor: 'rgba(2,6,23,0.72)' }}
      data-hud-editor="true"
    >
      {/* Interactive Full-Screen Drag Stage */}
      <div
        ref={stageRef}
        className="relative w-full h-full touch-none-strict"
        style={
          draft.snapToGrid
            ? {
                backgroundImage:
                  'linear-gradient(to right, rgba(251,191,36,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(251,191,36,0.14) 1px, transparent 1px)',
                backgroundSize: `${gridPct}% ${gridPct}%`,
              }
            : undefined
        }
      >
        {/* Subtle center crosshair guide */}
        <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 border border-white/25 rounded-full" />

        {/* All editable HUD controls */}
        {HUD_CONTROL_IDS.map((id) => {
          const cfg = draft.controls[id];
          const meta = HUD_CONTROL_META[id];
          const selected = id === selectedId;
          const isJoystick = id === 'joystick';
          const hiddenStyle = !cfg.visible;

          return (
            <button
              key={id}
              type="button"
              data-editor-control={id}
              onPointerDown={(e) => handlePointerDown(e, id)}
              onPointerMove={(e) => handlePointerMove(e, id)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              aria-label={`แก้ไขปุ่ม ${meta.labelTH}`}
              style={{
                left: `${cfg.x}%`,
                top: `${cfg.y}%`,
                width: `${meta.baseSizePx}px`,
                height: `${meta.baseSizePx}px`,
                transform: `translate(-50%, -50%) scale(${cfg.scale})`,
                opacity: hiddenStyle ? 0.24 : cfg.opacity,
                borderColor: selected ? '#fbbf24' : meta.accent,
                backgroundColor: isJoystick ? 'rgba(15,23,42,0.72)' : 'rgba(9,15,30,0.88)',
                boxShadow: selected
                  ? '0 0 0 3px rgba(251,191,36,0.55), 0 0 24px rgba(251,191,36,0.35)'
                  : '0 4px 14px rgba(0,0,0,0.5)',
              }}
              className={`touch-none-strict fixed z-10 rounded-full border-2 flex flex-col items-center justify-center text-white ${
                cfg.locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
              } ${hiddenStyle ? 'border-dashed' : ''}`}
            >
              {isJoystick ? (
                <div className="w-11 h-11 rounded-full bg-sky-500/40 border border-white/70 flex items-center justify-center text-[10px] font-display font-bold">
                  MOVE
                </div>
              ) : (
                <>
                  {controlIcon(id) ?? (
                    <span className="font-display font-bold text-sm" style={{ color: meta.accent }}>
                      {meta.badge}
                    </span>
                  )}
                  <span className="text-[9px] leading-tight mt-0.5">{meta.shortLabelTH}</span>
                </>
              )}

              {/* Lock / Hidden indicator chips */}
              {cfg.locked && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center border border-slate-950">
                  <Lock className="w-2.5 h-2.5" />
                </span>
              )}
              {hiddenStyle && (
                <span className="absolute -bottom-1 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-600 text-[8px] text-slate-300">
                  ซ่อน
                </span>
              )}
            </button>
          );
        })}

        {/* Compact Top Editor Toolbar */}
        <div
          className="fixed top-2 left-1/2 -translate-x-1/2 z-30 w-[96vw] max-w-4xl rounded-2xl border border-amber-400/40 p-2.5 shadow-2xl flex flex-col gap-2"
          style={{ backgroundColor: 'rgba(6,11,24,0.95)' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Row 1: Title + Presets + Grid + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-display font-bold text-xs sm:text-sm text-amber-300 pr-1">
                ปรับปุ่ม
              </span>
              {HUD_PRESETS.map((preset) => {
                const active = draft.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-preset-btn={preset.id}
                    onClick={() => applyPreset(preset.id)}
                    title={preset.descTH}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-400 border-amber-300 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400/60'
                    }`}
                  >
                    {preset.labelTH}
                  </button>
                );
              })}

              <button
                type="button"
                data-snap-toggle="true"
                onClick={() => setDraft((prev) => ({ ...prev, snapToGrid: !prev.snapToGrid }))}
                aria-pressed={draft.snapToGrid}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer ${
                  draft.snapToGrid
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Grid className="w-3 h-3" />
                <span>ชิดตาราง</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="px-2 py-1 rounded-lg text-[11px] font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>รีเซ็ต</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onCancel}
                className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:border-rose-400 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>ยกเลิก</span>
              </button>
              <button
                type="button"
                data-editor-save="true"
                disabled={saving}
                onClick={() => {
                  void handleConfirmSave();
                }}
                className="px-3 py-1 rounded-lg border border-emerald-400 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-display font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</span>
              </button>
            </div>
          </div>

          {/* Row 2: Selected control inspector (scale, opacity, lock, hide/show) */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 pt-2 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: selectedMeta.accent }}
              />
              <span className="font-semibold text-white truncate">{selectedMeta.labelTH}</span>
              <span className="text-slate-400 tabular-nums hidden sm:inline">
                ({Math.round(selectedCfg.x)}%, {Math.round(selectedCfg.y)}%)
              </span>
              {isGuest && (
                <span className="text-[10px] text-sky-300 hidden md:inline">
                  · บันทึกในเครื่อง (Guest)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Scale */}
              <label className="flex items-center gap-1.5 text-slate-300">
                <span>ขนาด</span>
                <input
                  type="range"
                  aria-label="ขนาดปุ่ม"
                  min={HUD_MIN_SCALE}
                  max={HUD_MAX_SCALE}
                  step={0.05}
                  value={selectedCfg.scale}
                  onChange={(e) => updateControl(selectedId, { scale: Number(e.target.value) })}
                  className="w-20 accent-amber-400 cursor-pointer"
                />
                <span className="w-8 text-right tabular-nums text-amber-200 font-display">
                  {Math.round(selectedCfg.scale * 100)}%
                </span>
              </label>

              {/* Opacity */}
              <label className="flex items-center gap-1.5 text-slate-300">
                <span>ความทึบ</span>
                <input
                  type="range"
                  aria-label="ความทึบปุ่ม"
                  min={HUD_MIN_OPACITY}
                  max={HUD_MAX_OPACITY}
                  step={0.05}
                  value={selectedCfg.opacity}
                  onChange={(e) => updateControl(selectedId, { opacity: Number(e.target.value) })}
                  className="w-20 accent-sky-400 cursor-pointer"
                />
                <span className="w-8 text-right tabular-nums text-sky-200 font-display">
                  {Math.round(selectedCfg.opacity * 100)}%
                </span>
              </label>

              {/* Lock */}
              <button
                type="button"
                data-editor-lock="true"
                onClick={() => updateControl(selectedId, { locked: !selectedCfg.locked })}
                aria-pressed={selectedCfg.locked}
                className={`px-2 py-1 rounded-md border flex items-center gap-1 cursor-pointer ${
                  selectedCfg.locked
                    ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {selectedCfg.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>{selectedCfg.locked ? 'ล็อกอยู่' : 'ล็อก'}</span>
              </button>

              {/* Show / Hide optional button */}
              <button
                type="button"
                data-editor-visible="true"
                disabled={!selectedMeta.optional}
                title={
                  selectedMeta.optional
                    ? 'แสดงหรือซ่อนปุ่มนี้'
                    : 'ปุ่มหลักจำเป็นต้องแสดงไว้เสมอ'
                }
                onClick={() => updateControl(selectedId, { visible: !selectedCfg.visible })}
                className={`px-2 py-1 rounded-md border flex items-center gap-1 ${
                  !selectedMeta.optional
                    ? 'opacity-45 cursor-not-allowed bg-slate-900 border-slate-800 text-slate-500'
                    : selectedCfg.visible
                    ? 'bg-slate-900 border-slate-700 text-emerald-300 cursor-pointer'
                    : 'bg-rose-950/60 border-rose-500/60 text-rose-200 cursor-pointer'
                }`}
              >
                {selectedCfg.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{selectedCfg.visible ? 'แสดง' : 'ซ่อน'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
