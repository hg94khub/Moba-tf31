export interface AabbObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  temp?: boolean;
}

export interface CylinderObstacle {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Push a circle (x, z, radius) out of map bounds, AABB walls/ruins, and cylinder rocks/pillars/trunks.
 * Mutates `pos.x` and `pos.z` in place.
 */
export function resolveCircleAgainstObstacles(
  pos: Vec3Like,
  radius: number,
  mapHalf: number,
  aabbs: readonly AabbObstacle[],
  cylinders: readonly CylinderObstacle[]
): void {
  const bound = mapHalf - radius - 1;
  if (pos.x < -bound) pos.x = -bound;
  else if (pos.x > bound) pos.x = bound;
  if (pos.z < -bound) pos.z = -bound;
  else if (pos.z > bound) pos.z = bound;

  // Run 2 relaxation passes so corners between overlapping pit boulders/rails never push entity into another rock
  for (let pass = 0; pass < 2; pass++) {
    for (const o of aabbs) {
      if (pos.y > o.height) continue;
      const cx = pos.x < o.minX ? o.minX : pos.x > o.maxX ? o.maxX : pos.x;
      const cz = pos.z < o.minZ ? o.minZ : pos.z > o.maxZ ? o.maxZ : pos.z;
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq);
        if (d > 0.001) {
          pos.x = cx + (dx / d) * radius;
          pos.z = cz + (dz / d) * radius;
        } else {
          const dl = Math.abs(pos.x - o.minX);
          const dr = Math.abs(o.maxX - pos.x);
          const dt = Math.abs(pos.z - o.minZ);
          const db = Math.abs(o.maxZ - pos.z);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) pos.x = o.minX - radius;
          else if (m === dr) pos.x = o.maxX + radius;
          else if (m === dt) pos.z = o.minZ - radius;
          else pos.z = o.maxZ + radius;
        }
      }
    }

    for (const c of cylinders) {
      if (pos.y > c.height) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.radius + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        if (dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          pos.x = c.x + (dx / d) * minD;
          pos.z = c.z + (dz / d) * minD;
        } else {
          pos.x = c.x + minD;
        }
      }
    }
  }
}

/**
 * Returns true if point (x, y, z) inflated by `pad` lies inside any solid AABB or cylinder obstacle.
 */
export function pointHitsSolidObstacle(
  x: number,
  y: number,
  z: number,
  pad: number,
  aabbs: readonly AabbObstacle[],
  cylinders: readonly CylinderObstacle[]
): boolean {
  for (const o of aabbs) {
    if (y > o.height + pad) continue;
    if (x >= o.minX - pad && x <= o.maxX + pad && z >= o.minZ - pad && z <= o.maxZ + pad) {
      return true;
    }
  }
  for (const c of cylinders) {
    if (y > c.height + pad) continue;
    const dx = x - c.x;
    const dz = z - c.z;
    const r = c.radius + pad;
    if (dx * dx + dz * dz <= r * r) {
      return true;
    }
  }
  return false;
}

/**
 * Swept segment intersection test against all solid AABBs and cylinders so fast projectiles never tunnel through rocks.
 */
export function segmentHitsSolidObstacle(
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  pad: number,
  aabbs: readonly AabbObstacle[],
  cylinders: readonly CylinderObstacle[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.0001) {
    return pointHitsSolidObstacle(x2, y2, z2, pad, aabbs, cylinders);
  }
  // Step at most 0.75 units so even thin bridge rails / boulders can't be skipped
  const steps = Math.max(1, Math.ceil(dist / 0.75));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (pointHitsSolidObstacle(x1 + dx * t, y1 + dy * t, z1 + dz * t, pad, aabbs, cylinders)) {
      return true;
    }
  }
  return false;
}

/**
 * Returns the maximum unblocked length along ray `origin + dir * t` before hitting a solid obstacle.
 */
export function computeRayBlockedLength(
  origin: Vec3Like,
  dir: Vec3Like,
  maxLen: number,
  pad: number,
  aabbs: readonly AabbObstacle[],
  cylinders: readonly CylinderObstacle[]
): number {
  const dirLen = Math.hypot(dir.x, dir.y, dir.z);
  if (dirLen < 0.0001 || maxLen <= 0) return 0;
  const nx = dir.x / dirLen;
  const ny = dir.y / dirLen;
  const nz = dir.z / dirLen;
  const stepSize = 0.8;
  const steps = Math.max(1, Math.ceil(maxLen / stepSize));
  for (let i = 1; i <= steps; i++) {
    const t = Math.min(maxLen, i * stepSize);
    if (pointHitsSolidObstacle(origin.x + nx * t, origin.y + ny * t, origin.z + nz * t, pad, aabbs, cylinders)) {
      return Math.max(0, t - stepSize * 0.5);
    }
  }
  return maxLen;
}

/**
 * True when a monster has been pulled strictly outside its spawn camp leash radius.
 */
export function isOutsideLeashRange(
  mx: number,
  mz: number,
  homeX: number,
  homeZ: number,
  leashRadius: number
): boolean {
  const dx = mx - homeX;
  const dz = mz - homeZ;
  return dx * dx + dz * dz > leashRadius * leashRadius;
}

/**
 * Ground leash ring opacity: subtle when far away, bright/clear near the camp or while fighting/resetting.
 */
export function computeLeashRingOpacity(
  playerDist: number,
  leashRadius: number,
  isAggro: boolean,
  isResetting: boolean
): { ringOpacity: number; fillOpacity: number } {
  if (isResetting) {
    return { ringOpacity: 0.92, fillOpacity: 0.22 };
  }
  if (isAggro) {
    return { ringOpacity: 0.78, fillOpacity: 0.14 };
  }
  const nearThresh = leashRadius + 10;
  const farThresh = leashRadius + 38;
  if (playerDist <= nearThresh) {
    return { ringOpacity: 0.58, fillOpacity: 0.09 };
  }
  if (playerDist >= farThresh) {
    return { ringOpacity: 0.11, fillOpacity: 0.01 };
  }
  const t = 1 - (playerDist - nearThresh) / (farThresh - nearThresh);
  return {
    ringOpacity: 0.11 + t * (0.58 - 0.11),
    fillOpacity: 0.01 + t * (0.09 - 0.01),
  };
}
