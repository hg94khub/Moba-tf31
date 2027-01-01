import test from 'node:test';
import assert from 'node:assert/strict';
import { HERO_LIST } from './constants';
import {
  HERO_SKINS,
  RARITY_META,
  blendHexColor,
  createDefaultSkinMap,
  getAllNonDefaultSkins,
  getHeroSkins,
  getSkinAccentColor,
  getSkinById,
  getSkinVfxColors,
  resolveVfxColor,
} from './skins';

test('each hero has Default plus exactly 2 selectable skins (10 skins total)', () => {
  assert.equal(HERO_LIST.length, 5);
  for (const hero of HERO_LIST) {
    const skins = getHeroSkins(hero.id);
    assert.equal(skins.length, 3, `${hero.id} should have Default + 2 skins`);
    assert.equal(skins[0].isDefault, true);
    assert.equal(skins[0].id, 'default');
    for (const s of skins) {
      assert.equal(s.heroId, hero.id);
      assert.ok(s.nameTH.length > 0);
      assert.ok(s.nameEN.length > 0);
      assert.ok(RARITY_META[s.rarity]);
      assert.ok(s.palette.primary.startsWith('#'));
      assert.ok(s.palette.secondary.startsWith('#'));
      assert.ok(s.palette.accent.startsWith('#'));
      assert.ok(s.palette.emissive.startsWith('#'));
      assert.ok(s.palette.metalness >= 0 && s.palette.metalness <= 1);
      assert.ok(s.palette.roughness >= 0 && s.palette.roughness <= 1);
    }
  }
  assert.equal(getAllNonDefaultSkins().length, 10);
});

test('all requested skin names are present across the 5 heroes', () => {
  const names = getAllNonDefaultSkins().map((s) => s.nameEN);
  const expected = [
    'Cyber Marksman',
    'Arctic Ranger',
    'Solar Mage',
    'Astral Crystal',
    'Crimson Bastion',
    'Ancient Obelisk',
    'Soul Lantern',
    'Lunar Medic',
    'Crimson Ronin',
    'Mecha Blade',
  ];
  assert.deepEqual(names, expected);
});

test('getSkinById falls back to Default for unknown skin ids', () => {
  const fallback = getSkinById('gunner', 'non_existent');
  assert.equal(fallback.id, 'default');
  assert.equal(fallback.heroId, 'gunner');

  const cyber = getSkinById('gunner', 'cyber_marksman');
  assert.equal(cyber.nameEN, 'Cyber Marksman');
  assert.equal(HERO_SKINS.gunner[1].id, 'cyber_marksman');
});

test('createDefaultSkinMap initializes all 5 heroes to default', () => {
  const map = createDefaultSkinMap();
  for (const hero of HERO_LIST) {
    assert.equal(map[hero.id], 'default');
  }
});

test('getSkinAccentColor and blendHexColor return valid colors', () => {
  assert.equal(getSkinAccentColor('gunner', 'default', '#f59e0b'), '#f59e0b');
  assert.equal(getSkinAccentColor('gunner', 'cyber_marksman', '#f59e0b'), '#22d3ee');
  const blended = blendHexColor(0x000000, '#ffffff', 0.5);
  assert.ok(blended > 0 && blended < 0xffffff);
});

test('every non-default skin exposes distinct VFX colors while default returns null', () => {
  for (const hero of HERO_LIST) {
    assert.equal(getSkinVfxColors(hero.id, 'default'), null);
    assert.equal(resolveVfxColor(hero.id, 'default', 'primary', 0xf97316), 0xf97316);

    const skins = getHeroSkins(hero.id).filter((s) => !s.isDefault);
    assert.equal(skins.length, 2);

    const vfxA = getSkinVfxColors(hero.id, skins[0].id);
    const vfxB = getSkinVfxColors(hero.id, skins[1].id);
    assert.ok(vfxA && vfxB, `${hero.id} non-default skins must define VFX palettes`);
    for (const vfx of [vfxA, vfxB]) {
      for (const key of ['core', 'primary', 'secondary', 'emissive'] as const) {
        assert.ok(Number.isInteger(vfx[key]) && vfx[key] >= 0 && vfx[key] <= 0xffffff);
      }
    }
    assert.notEqual(
      vfxA.primary,
      vfxB.primary,
      `${hero.id} skins (${skins[0].id} vs ${skins[1].id}) must have distinct primary VFX colors`
    );
    assert.equal(resolveVfxColor(hero.id, skins[0].id, 'primary', 0x123456), vfxA.primary);
  }
});

