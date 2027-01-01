import test from 'node:test';
import assert from 'node:assert/strict';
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

const sampleAabbs: AabbObstacle[] = [
  { minX: -5, maxX: 5, minZ: -2, maxZ: 2, height: 6 },
];

const sampleCylinders: CylinderObstacle[] = [
  { x: 20, z: 20, radius: 3.45, height: 5.0 },
];

test('resolveCircleAgainstObstacles pushes entities outside AABB walls and cylinder boulders', () => {
  const inBox = { x: 0, y: 0, z: 0.5 };
  resolveCircleAgainstObstacles(inBox, 1.05, 156, sampleAabbs, sampleCylinders);
  assert.ok(inBox.z >= 2 + 1.05 - 0.001, `expected z pushed outside AABB, got ${inBox.z}`);

  const inBoulder = { x: 20.5, y: 0, z: 20.5 };
  resolveCircleAgainstObstacles(inBoulder, 1.05, 156, sampleAabbs, sampleCylinders);
  const distFromCenter = Math.hypot(inBoulder.x - 20, inBoulder.z - 20);
  assert.ok(distFromCenter >= 3.45 + 1.05 - 0.001, `expected entity outside boulder radius, got ${distFromCenter}`);

  // High altitude clears obstacle height
  const flying = { x: 20, y: 10, z: 20 };
  resolveCircleAgainstObstacles(flying, 1.05, 156, sampleAabbs, sampleCylinders);
  assert.equal(flying.x, 20);
  assert.equal(flying.z, 20);
});

test('segmentHitsSolidObstacle catches fast projectiles crossing boulders or thin walls', () => {
  assert.equal(segmentHitsSolidObstacle(10, 1.5, 20, 30, 1.5, 20, 0.25, sampleAabbs, sampleCylinders), true);
  assert.equal(segmentHitsSolidObstacle(0, 1.5, -10, 0, 1.5, 10, 0.2, sampleAabbs, sampleCylinders), true);
  assert.equal(segmentHitsSolidObstacle(10, 1.5, 10, 30, 1.5, 10, 0.2, sampleAabbs, sampleCylinders), false);
  assert.equal(pointHitsSolidObstacle(20, 1.5, 20, 0.1, sampleAabbs, sampleCylinders), true);
});

test('computeRayBlockedLength clamps beam length before hitting solid rock', () => {
  const blocked = computeRayBlockedLength(
    { x: 10, y: 1.5, z: 20 },
    { x: 1, y: 0, z: 0 },
    30,
    0.2,
    sampleAabbs,
    sampleCylinders
  );
  assert.ok(blocked > 5 && blocked < 7.2, `expected ray blocked near boulder face (~6.35), got ${blocked}`);

  const clear = computeRayBlockedLength(
    { x: 10, y: 1.5, z: 5 },
    { x: 1, y: 0, z: 0 },
    30,
    0.2,
    sampleAabbs,
    sampleCylinders
  );
  assert.equal(clear, 30);
});

test('isOutsideLeashRange detects when monster leaves spawn boundary', () => {
  assert.equal(isOutsideLeashRange(0, 0, 0, 0, 15), false);
  assert.equal(isOutsideLeashRange(15, 0, 0, 0, 15), false);
  assert.equal(isOutsideLeashRange(15.1, 0, 0, 0, 15), true);
  assert.equal(isOutsideLeashRange(14, 15, 0, 0, 20), true);
});

test('computeLeashRingOpacity increases smoothly from far to near to aggro/resetting', () => {
  const far = computeLeashRingOpacity(80, 18, false, false);
  const near = computeLeashRingOpacity(20, 18, false, false);
  const aggro = computeLeashRingOpacity(20, 18, true, false);
  const reset = computeLeashRingOpacity(40, 18, false, true);

  assert.ok(far.ringOpacity < near.ringOpacity);
  assert.ok(near.ringOpacity < aggro.ringOpacity);
  assert.ok(aggro.ringOpacity < reset.ringOpacity);
});
