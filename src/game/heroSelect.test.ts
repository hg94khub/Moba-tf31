import test from 'node:test';
import assert from 'node:assert/strict';
import { HERO_LIST, HEROES } from './constants';
import {
  HERO_DIFFICULTY_META,
  clampOrbitPitch,
  computeDragYaw,
  computeHeroStatBars,
  dampAngle,
  getSkillInspectorItems,
  normalizeHeroIndex,
} from './heroSelect';

test('every hero has difficulty metadata on 1..3 scale', () => {
  for (const hero of HERO_LIST) {
    const meta = HERO_DIFFICULTY_META[hero.id];
    assert.ok(meta, `missing difficulty meta for ${hero.id}`);
    assert.ok(meta.level >= 1 && meta.level <= 3);
    assert.ok(meta.label.length > 0);
    assert.ok(meta.shortRole.length > 0);
  }
});

test('computeHeroStatBars scales relative to roster maximums within [10, 100]', () => {
  const bars = computeHeroStatBars(HEROES.tank, HERO_LIST);
  assert.equal(bars.length, 5);
  const hpBar = bars.find((b) => b.id === 'hp');
  const armorBar = bars.find((b) => b.id === 'armor');
  assert.equal(hpBar?.pct, 100, 'Tank should have highest HP bar');
  assert.equal(armorBar?.pct, 100, 'Tank should have highest Armor bar');

  const mageBars = computeHeroStatBars(HEROES.mage, HERO_LIST);
  const apBar = mageBars.find((b) => b.id === 'ap');
  assert.equal(apBar?.pct, 100, 'Mage should have highest AP bar');

  for (const hero of HERO_LIST) {
    for (const bar of computeHeroStatBars(hero, HERO_LIST)) {
      assert.ok(bar.pct >= 10 && bar.pct <= 100, `${hero.id} ${bar.id} pct out of bounds: ${bar.pct}`);
    }
  }
});

test('getSkillInspectorItems returns RMB, Q, E, R in exact order with positive cooldowns', () => {
  for (const hero of HERO_LIST) {
    const items = getSkillInspectorItems(hero);
    assert.deepEqual(
      items.map((i) => i.key),
      ['rmb', 'q', 'e', 'r']
    );
    assert.deepEqual(
      items.map((i) => i.keyBadge),
      ['RMB', 'Q', 'E', 'R']
    );
    for (const item of items) {
      assert.ok(item.name.length > 0);
      assert.ok(item.description.length > 0);
      assert.ok(item.cooldown > 0);
      assert.ok(item.manaCost >= 0);
    }
  }
});

test('normalizeHeroIndex wraps cleanly in both directions', () => {
  assert.equal(normalizeHeroIndex(0, -1, 5), 4);
  assert.equal(normalizeHeroIndex(4, 1, 5), 0);
  assert.equal(normalizeHeroIndex(2, 1, 5), 3);
  assert.equal(normalizeHeroIndex(0, 0, 0), 0);
});

test('orbit math clamps pitch, rotates yaw, and damps shortest angle arc', () => {
  assert.equal(clampOrbitPitch(-2), -0.18);
  assert.equal(clampOrbitPitch(2), 0.55);
  assert.equal(clampOrbitPitch(0.2), 0.2);

  const yaw = computeDragYaw(0.5, 100, 0.01);
  assert.equal(yaw, 1.5);

  // Shortest path across PI / -PI wrap
  const damped = dampAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  assert.ok(Math.abs(Math.abs(damped) - Math.PI) < 0.01, `expected wrap near PI, got ${damped}`);
});

import {
  BUILD_PRESETS,
  LOBBY_LANES,
  getHeroRecommendedPreset,
  getStageHeroShiftX,
} from './heroSelect';
import { getItemById } from './constants';

test('BUILD_PRESETS reference valid shop items and cover balanced/offense/sustain', () => {
  assert.deepEqual(
    BUILD_PRESETS.map((p) => p.id),
    ['balanced', 'offense', 'sustain']
  );
  for (const preset of BUILD_PRESETS) {
    assert.ok(preset.itemIds.length >= 2);
    for (const id of preset.itemIds) {
      assert.ok(getItemById(id), `preset ${preset.id} references missing item ${id}`);
    }
  }
});

test('LOBBY_LANES exposes top/mid/bot and hero presets resolve cleanly', () => {
  assert.deepEqual(
    LOBBY_LANES.map((l) => l.id),
    ['top', 'mid', 'bot']
  );
  assert.equal(getHeroRecommendedPreset('tank'), 'sustain');
  assert.equal(getHeroRecommendedPreset('gunner'), 'offense');
  assert.equal(getHeroRecommendedPreset('mage'), 'balanced');
});

test('getStageHeroShiftX shifts hero slightly left-of-center on desktop and centers on mobile', () => {
  assert.equal(getStageHeroShiftX(390), 0);
  assert.equal(getStageHeroShiftX(768), 0);
  assert.ok(getStageHeroShiftX(1024) > 0);
  assert.ok(getStageHeroShiftX(1440) >= getStageHeroShiftX(1024));
});

