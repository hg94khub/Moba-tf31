import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HUD_CONTROL_IDS,
  HUD_MAX_OPACITY,
  HUD_MAX_SCALE,
  HUD_MIN_OPACITY,
  HUD_MIN_SCALE,
  applyDragPosition,
  cloneHudLayout,
  createPresetLayout,
  sanitizeHudLayout,
  snapPercentage,
} from './hudLayout.ts';

test('all 3 preset layouts contain every control within valid safe bounds', () => {
  for (const preset of ['two_finger', 'three_finger', 'four_finger_claw'] as const) {
    const layout = createPresetLayout(preset);
    assert.equal(layout.presetId, preset);
    assert.equal(layout.version, 1);
    for (const id of HUD_CONTROL_IDS) {
      const cfg = layout.controls[id];
      assert.ok(cfg, `missing control ${id} in ${preset}`);
      assert.ok(cfg.x >= 3 && cfg.x <= 97, `${id}.x out of bounds: ${cfg.x}`);
      assert.ok(cfg.y >= 5 && cfg.y <= 95, `${id}.y out of bounds: ${cfg.y}`);
      assert.ok(cfg.scale >= HUD_MIN_SCALE && cfg.scale <= HUD_MAX_SCALE);
      assert.ok(cfg.opacity >= HUD_MIN_OPACITY && cfg.opacity <= HUD_MAX_OPACITY);
    }
  }
  const two = createPresetLayout('two_finger');
  const claw = createPresetLayout('four_finger_claw');
  // Four-finger claw puts primary fire near top-left for index finger
  assert.notEqual(two.controls.fire.x, claw.controls.fire.x);
  assert.ok(claw.controls.fire.y < 35);
});

test('snapPercentage snaps values to the configured grid step', () => {
  assert.equal(snapPercentage(13.8, 4), 12);
  assert.equal(snapPercentage(14.1, 4), 16);
  assert.equal(snapPercentage(50, 5), 50);
  assert.equal(snapPercentage(52.4, 5), 50);
  assert.equal(snapPercentage(52.6, 5), 55);
});

test('applyDragPosition respects lock flag, snap-to-grid, and viewport clamps', () => {
  const layout = createPresetLayout('two_finger');
  const moved = applyDragPosition(layout.controls.fire, 14.3, 999, true, 4);
  assert.equal(moved.x, 16);
  assert.equal(moved.y, 95);

  const freeMoved = applyDragPosition(layout.controls.fire, 14.3, 21.7, false, 4);
  assert.equal(freeMoved.x, 14.3);
  assert.equal(freeMoved.y, 21.7);

  const locked = { ...layout.controls.fire, locked: true };
  const afterLockedDrag = applyDragPosition(locked, 10, 10, true, 4);
  assert.equal(afterLockedDrag.x, locked.x);
  assert.equal(afterLockedDrag.y, locked.y);
});

test('sanitizeHudLayout clamps out-of-range/corrupt data and preserves required control visibility', () => {
  const corrupt = {
    presetId: 'malicious_preset',
    snapToGrid: 'yes',
    gridStepPct: 999,
    controls: {
      joystick: { x: -500, y: 900, scale: 99, opacity: 0.01, visible: false, locked: true },
      fire: { x: Number.NaN, y: 'bad', scale: -2, opacity: 5, visible: false },
      recall: { x: 40, y: 60, scale: 1.2, opacity: 0.5, visible: false, locked: false },
      extraInjected: { x: 1, y: 2 },
    },
  };

  const clean = sanitizeHudLayout(corrupt);
  assert.equal(clean.presetId, 'custom');
  assert.equal(clean.gridStepPct, 10);
  assert.equal(clean.controls.joystick.x, 3);
  assert.equal(clean.controls.joystick.y, 95);
  assert.equal(clean.controls.joystick.scale, HUD_MAX_SCALE);
  assert.equal(clean.controls.joystick.opacity, HUD_MIN_OPACITY);
  // Required controls stay visible even if payload tries to hide them
  assert.equal(clean.controls.joystick.visible, true);
  assert.equal(clean.controls.fire.visible, true);
  assert.equal(clean.controls.joystick.locked, true);
  // Optional control may be hidden
  assert.equal(clean.controls.recall.visible, false);
  assert.equal(clean.controls.recall.scale, 1.2);
  // Unexpected keys are dropped
  assert.equal('extraInjected' in clean.controls, false);
});

test('cloneHudLayout performs a deep copy of controls map', () => {
  const orig = createPresetLayout('three_finger');
  const copy = cloneHudLayout(orig);
  copy.controls.fire.x = 50;
  assert.notEqual(orig.controls.fire.x, copy.controls.fire.x);
});
