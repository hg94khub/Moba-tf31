import type { LaneId, Team } from './types';

export interface StructureStatusLike {
  team: Team;
  lane: LaneId;
  tier: 1 | 2 | 3;
  alive: boolean;
}

/**
 * Arena of Valor (RoV) sequential lane turret protection rules:
 * - Tier 1 (outer): always attackable while alive.
 * - Tier 2 (inner): invulnerable until the same team's same-lane Tier 1 is destroyed.
 * - Tier 3 (high-ground/base): invulnerable until the same team's same-lane Tier 2 is destroyed.
 */
export function isTowerVulnerable(
  tower: StructureStatusLike,
  allTowers: readonly StructureStatusLike[]
): boolean {
  if (!tower.alive) return false;
  if (tower.tier === 1) return true;
  const requiredTier = (tower.tier - 1) as 1 | 2;
  const frontTower = allTowers.find(
    (t) => t.team === tower.team && t.lane === tower.lane && t.tier === requiredTier
  );
  if (!frontTower) return true;
  return !frontTower.alive;
}

/**
 * Returns the blocking front turret tier (1 or 2) if the tower is still protected,
 * or null if the tower is vulnerable (or destroyed).
 */
export function getTowerBlockerTier(
  tower: StructureStatusLike,
  allTowers: readonly StructureStatusLike[]
): 1 | 2 | null {
  if (!tower.alive || tower.tier === 1) return null;
  const requiredTier = (tower.tier - 1) as 1 | 2;
  const frontTower = allTowers.find(
    (t) => t.team === tower.team && t.lane === tower.lane && t.tier === requiredTier
  );
  return frontTower && frontTower.alive ? requiredTier : null;
}

/**
 * Base Crystal / Core (Nexus) protection rule:
 * Invulnerable until at least ONE lane's innermost Tier 3 (base) turret of that team is destroyed.
 */
export function isNexusVulnerable(
  team: Team,
  allTowers: readonly StructureStatusLike[]
): boolean {
  const baseTowers = allTowers.filter((t) => t.team === team && t.tier === 3);
  if (baseTowers.length === 0) return true;
  return baseTowers.some((t) => !t.alive);
}

/**
 * Counts how many Tier 3 (base) turrets are still standing for a team.
 */
export function countStandingBaseTowers(
  team: Team,
  allTowers: readonly StructureStatusLike[]
): number {
  return allTowers.filter((t) => t.team === team && t.tier === 3 && t.alive).length;
}
