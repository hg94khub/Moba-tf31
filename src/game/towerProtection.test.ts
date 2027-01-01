import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BARON_PIT_POS,
  BLUE_NEXUS_POS,
  DRAGON_PIT_POS,
  JUNGLE_CAMPS,
  JUNGLE_OBSTACLES,
  LANE_COORD,
  MAP_HALF,
  RED_NEXUS_POS,
  TOWER_PLACEMENTS,
} from './constants';
import {
  countStandingBaseTowers,
  getTowerBlockerTier,
  isNexusVulnerable,
  isTowerVulnerable,
  type StructureStatusLike,
} from './towerProtection';

function makeTowerState(): StructureStatusLike[] {
  return TOWER_PLACEMENTS.map((p) => ({
    team: p.team,
    lane: p.lane,
    tier: p.tier,
    alive: true,
  }));
}

test('has 18 lane turrets (3 tiers x 3 lanes x 2 teams)', () => {
  assert.equal(TOWER_PLACEMENTS.length, 18);
  for (const team of ['blue', 'red'] as const) {
    for (const lane of ['top', 'mid', 'bot'] as const) {
      const tiers = TOWER_PLACEMENTS.filter((t) => t.team === team && t.lane === lane)
        .map((t) => t.tier)
        .sort();
      assert.deepEqual(tiers, [1, 2, 3]);
    }
  }
});

test('RoV sequential lane protection unlocks T1 -> T2 -> T3 independently per lane', () => {
  const towers = makeTowerState();
  const find = (team: 'blue' | 'red', lane: 'top' | 'mid' | 'bot', tier: 1 | 2 | 3) =>
    towers.find((t) => t.team === team && t.lane === lane && t.tier === tier)!;

  // Initially only T1 turrets are vulnerable
  for (const lane of ['top', 'mid', 'bot'] as const) {
    assert.equal(isTowerVulnerable(find('red', lane, 1), towers), true);
    assert.equal(isTowerVulnerable(find('red', lane, 2), towers), false);
    assert.equal(isTowerVulnerable(find('red', lane, 3), towers), false);
    assert.equal(getTowerBlockerTier(find('red', lane, 2), towers), 1);
    assert.equal(getTowerBlockerTier(find('red', lane, 3), towers), 2);
  }

  // Destroy Red Mid T1 -> only Red Mid T2 unlocks; Mid T3 and other lanes stay locked
  find('red', 'mid', 1).alive = false;
  assert.equal(isTowerVulnerable(find('red', 'mid', 2), towers), true);
  assert.equal(getTowerBlockerTier(find('red', 'mid', 2), towers), null);
  assert.equal(isTowerVulnerable(find('red', 'mid', 3), towers), false);
  assert.equal(isTowerVulnerable(find('red', 'top', 2), towers), false);
  assert.equal(isTowerVulnerable(find('red', 'bot', 2), towers), false);

  // Destroy Red Mid T2 -> Red Mid T3 unlocks
  find('red', 'mid', 2).alive = false;
  assert.equal(isTowerVulnerable(find('red', 'mid', 3), towers), true);
  assert.equal(getTowerBlockerTier(find('red', 'mid', 3), towers), null);

  // Blue side remains unaffected
  assert.equal(isTowerVulnerable(find('blue', 'mid', 2), towers), false);
});

test('Nexus stays invulnerable until at least one Tier-3 base turret falls', () => {
  const towers = makeTowerState();
  assert.equal(isNexusVulnerable('red', towers), false);
  assert.equal(isNexusVulnerable('blue', towers), false);
  assert.equal(countStandingBaseTowers('red', towers), 3);

  // Destroying all T1 & T2 turrets across every lane does NOT unlock Red Nexus
  for (const t of towers) {
    if (t.team === 'red' && (t.tier === 1 || t.tier === 2)) t.alive = false;
  }
  assert.equal(isNexusVulnerable('red', towers), false);
  assert.equal(countStandingBaseTowers('red', towers), 3);

  // Destroying one Tier-3 base turret unlocks Red Nexus immediately
  towers.find((t) => t.team === 'red' && t.lane === 'bot' && t.tier === 3)!.alive = false;
  assert.equal(isNexusVulnerable('red', towers), true);
  assert.equal(countStandingBaseTowers('red', towers), 2);
  assert.equal(isNexusVulnerable('blue', towers), false);
});

test('jungle camps, buffs, and epic river bosses sit in valid clear map positions', () => {
  const byKind = (kind: string) => JUNGLE_CAMPS.filter((c) => c.kind === kind);
  assert.equal(byKind('blue_buff').length, 2);
  assert.equal(byKind('red_buff').length, 2);
  assert.equal(byKind('creep').length, 4);
  assert.equal(byKind('dragon').length, 1);
  assert.equal(byKind('baron').length, 1);

  // Both sides literally have both Blue Buff and Red Buff
  assert.equal(JUNGLE_CAMPS.some((c) => c.side === 'blue' && c.kind === 'blue_buff'), true);
  assert.equal(JUNGLE_CAMPS.some((c) => c.side === 'blue' && c.kind === 'red_buff'), true);
  assert.equal(JUNGLE_CAMPS.some((c) => c.side === 'red' && c.kind === 'blue_buff'), true);
  assert.equal(JUNGLE_CAMPS.some((c) => c.side === 'red' && c.kind === 'red_buff'), true);

  const dragon = byKind('dragon')[0];
  const baron = byKind('baron')[0];
  assert.deepEqual({ x: dragon.x, z: dragon.z }, DRAGON_PIT_POS);
  assert.deepEqual({ x: baron.x, z: baron.z }, BARON_PIT_POS);

  for (const camp of JUNGLE_CAMPS) {
    assert.ok(Math.abs(camp.x) < MAP_HALF - 15, `${camp.id} x out of bounds`);
    assert.ok(Math.abs(camp.z) < MAP_HALF - 15, `${camp.id} z out of bounds`);
    assert.ok(Math.hypot(camp.x - BLUE_NEXUS_POS.x, camp.z - BLUE_NEXUS_POS.z) > 35, `${camp.id} too close to Blue base`);
    assert.ok(Math.hypot(camp.x - RED_NEXUS_POS.x, camp.z - RED_NEXUS_POS.z) > 35, `${camp.id} too close to Red base`);
    // Clear of Top/Bot lane centers
    assert.ok(Math.abs(Math.abs(camp.x) - LANE_COORD) > 15 || Math.abs(camp.z) > LANE_COORD, `${camp.id} overlaps side lane`);
    assert.ok(Math.abs(Math.abs(camp.z) - LANE_COORD) > 15 || Math.abs(camp.x) > LANE_COORD, `${camp.id} overlaps top/bot lane`);
    // Clear of Mid lane diagonal (x + z = 0)
    const distMid = Math.abs(camp.x + camp.z) / Math.SQRT2;
    assert.ok(distMid > 12, `${camp.id} too close to Mid lane (${distMid.toFixed(1)})`);
    // No obstacle overlap
    for (const o of JUNGLE_OBSTACLES) {
      const dx = Math.max(0, Math.abs(camp.x - o.x) - o.rx);
      const dz = Math.max(0, Math.abs(camp.z - o.z) - o.rz);
      const gap = Math.hypot(dx, dz);
      assert.ok(gap > camp.bodyRadius + 1.0, `${camp.id} overlaps obstacle at (${o.x}, ${o.z})`);
    }
  }
});
