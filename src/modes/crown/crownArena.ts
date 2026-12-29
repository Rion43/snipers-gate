// 3-Tier Vertical Royal Sky-Citadel — True Multi-Surface Platform, Ramp & Ceiling Collision Engine
// Designed by team-level (production/levels/crown-citadel/layout.md & visual-direction.md)
// Supports walking UNDER Tier 2 Throne/Ramparts & Tier 3 Sky-Bridges while others sprint ABOVE!

export const COURTYARD_HALF = 17.6;
export const PLAYER_CLAMP = 17.05;
export const DAIS_HALF = 3.8;
export const DAIS_Y = 2.6;
export const RAMPART_Y = 2.6;
export const SKY_Y = 5.4;
export const STEP_HEIGHT = 0.62;
export const PLAYER_HEIGHT = 1.75;
export const CROWN_GRAVITY = 26.0;

export interface PlatformBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  bottomY: number; // Allows passing underneath when player head < bottomY!
}

export interface RampSlab {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  lowCoord: number;  // coordinate where y = lowY
  highCoord: number; // coordinate where y = highY
  lowY: number;
  highY: number;
}

export interface LaunchPadDef {
  id: string;
  x: number;
  z: number;
  baseY: number;
  radius: number;
  vy: number;
  vx: number;
  vz: number;
  tier: 'courtyard' | 'rampart';
}

export interface PillarDef {
  x: number;
  z: number;
  r: number;
  minY?: number;
  maxY?: number;
}

// ============================================================
// 1. MULTI-SURFACE WALKABLE PLATFORMS (Tier 1, Tier 2, Tier 3)
// ============================================================
export const PLATFORMS: PlatformBox[] = [
  // --- TIER 1: 4 Jumpable Garden Hedge Islands (y = 1.1m) ---
  { id: 'garden-nw', minX: -9.0, maxX: -6.2, minZ: -9.0, maxZ: -6.2, topY: 1.1, bottomY: 0 },
  { id: 'garden-ne', minX: 6.2, maxX: 9.0, minZ: -9.0, maxZ: -6.2, topY: 1.1, bottomY: 0 },
  { id: 'garden-sw', minX: -9.0, maxX: -6.2, minZ: 6.2, maxZ: 9.0, topY: 1.1, bottomY: 0 },
  { id: 'garden-se', minX: 6.2, maxX: 9.0, minZ: 6.2, maxZ: 9.0, topY: 1.1, bottomY: 0 },

  // --- TIER 1 -> 2: 4 Two-Step Wooden Crate Parkour Climbs (y = 1.25m & y = 2.05m) ---
  { id: 'crate-n1', minX: -4.8, maxX: -3.2, minZ: -13.6, maxZ: -12.0, topY: 1.25, bottomY: 0 },
  { id: 'crate-n2', minX: -4.8, maxX: -3.2, minZ: -14.8, maxZ: -13.4, topY: 2.05, bottomY: 0 },
  { id: 'crate-s1', minX: 3.2, maxX: 4.8, minZ: 12.0, maxZ: 13.6, topY: 1.25, bottomY: 0 },
  { id: 'crate-s2', minX: 3.2, maxX: 4.8, minZ: 13.4, maxZ: 14.8, topY: 2.05, bottomY: 0 },
  { id: 'crate-w1', minX: -13.6, maxX: -12.0, minZ: 3.2, maxZ: 4.8, topY: 1.25, bottomY: 0 },
  { id: 'crate-w2', minX: -14.8, maxX: -13.4, minZ: 3.2, maxZ: 4.8, topY: 2.05, bottomY: 0 },
  { id: 'crate-e1', minX: 12.0, maxX: 13.6, minZ: -4.8, maxZ: -3.2, topY: 1.25, bottomY: 0 },
  { id: 'crate-e2', minX: 13.4, maxX: 14.8, minZ: -4.8, maxZ: -3.2, topY: 2.05, bottomY: 0 },

  // --- TIER 2 (y = 2.6m): Central Throne Dais (Vaulted Archway Underpass beneath bottomY = 2.15m!) ---
  { id: 'throne-dais', minX: -DAIS_HALF, maxX: DAIS_HALF, minZ: -DAIS_HALF, maxZ: DAIS_HALF, topY: DAIS_Y, bottomY: 2.15 },

  // --- TIER 2 (y = 2.6m): Continuous 360-deg Walkable Perimeter Castle Ramparts ---
  { id: 'rampart-n', minX: -17.5, maxX: 17.5, minZ: -17.5, maxZ: -14.6, topY: RAMPART_Y, bottomY: 2.15 },
  { id: 'rampart-s', minX: -17.5, maxX: 17.5, minZ: 14.6, maxZ: 17.5, topY: RAMPART_Y, bottomY: 2.15 },
  { id: 'rampart-w', minX: -17.5, maxX: -14.6, minZ: -14.6, maxZ: 14.6, topY: RAMPART_Y, bottomY: 2.15 },
  { id: 'rampart-e', minX: 14.6, maxX: 17.5, minZ: -14.6, maxZ: 14.6, topY: RAMPART_Y, bottomY: 2.15 },

  // --- TIER 3 (y = 5.4m): 4 Corner Watchtower Rooftop Decks (5m x 5m, open headroom beneath!) ---
  { id: 'tower-nw', minX: -17.4, maxX: -12.4, minZ: -17.4, maxZ: -12.4, topY: SKY_Y, bottomY: 4.95 },
  { id: 'tower-ne', minX: 12.4, maxX: 17.4, minZ: -17.4, maxZ: -12.4, topY: SKY_Y, bottomY: 4.95 },
  { id: 'tower-sw', minX: -17.4, maxX: -12.4, minZ: 12.4, maxZ: 17.4, topY: SKY_Y, bottomY: 4.95 },
  { id: 'tower-se', minX: 12.4, maxX: 17.4, minZ: 12.4, maxZ: 17.4, topY: SKY_Y, bottomY: 4.95 },

  // --- TIER 3 (y = 5.4m): 2 Elevated Cedar Sky-Bridges spanning NW<->NE and SW<->SE! ---
  { id: 'skybridge-n', minX: -12.4, maxX: 12.4, minZ: -14.8, maxZ: -12.4, topY: SKY_Y, bottomY: 4.95 },
  { id: 'skybridge-s', minX: -12.4, maxX: 12.4, minZ: 12.4, maxZ: 14.8, topY: SKY_Y, bottomY: 4.95 },
];

// ============================================================
// 2. WALKABLE RAMPS (4 Central Throne Ramps + 4 Outer Rampart Stair-Ramps)
// ============================================================
export const RAMPS: RampSlab[] = [
  // 4 Cardinal Ramps leading up to Central Throne Dais (y=0 -> y=2.6m)
  { id: 'ramp-throne-n', minX: -1.6, maxX: 1.6, minZ: -8.6, maxZ: -3.8, axis: 'z', lowCoord: -8.6, highCoord: -3.8, lowY: 0, highY: DAIS_Y },
  { id: 'ramp-throne-s', minX: -1.6, maxX: 1.6, minZ: 3.8, maxZ: 8.6, axis: 'z', lowCoord: 8.6, highCoord: 3.8, lowY: 0, highY: DAIS_Y },
  { id: 'ramp-throne-w', minX: -8.6, maxX: -3.8, minZ: -1.6, maxZ: 1.6, axis: 'x', lowCoord: -8.6, highCoord: -3.8, lowY: 0, highY: DAIS_Y },
  { id: 'ramp-throne-e', minX: 3.8, maxX: 8.6, minZ: -1.6, maxZ: 1.6, axis: 'x', lowCoord: 8.6, highCoord: 3.8, lowY: 0, highY: DAIS_Y },

  // 4 Outer Stone Stair-Ramps connecting Courtyard (y=0) -> Perimeter Rampart Ring (y=2.6m)!
  { id: 'stair-n', minX: 2.2, maxX: 5.0, minZ: -14.6, maxZ: -9.8, axis: 'z', lowCoord: -9.8, highCoord: -14.6, lowY: 0, highY: RAMPART_Y },
  { id: 'stair-s', minX: -5.0, maxX: -2.2, minZ: 9.8, maxZ: 14.6, axis: 'z', lowCoord: 9.8, highCoord: 14.6, lowY: 0, highY: RAMPART_Y },
  { id: 'stair-w', minX: -14.6, maxX: -9.8, minZ: -5.0, maxZ: -2.2, axis: 'x', lowCoord: -9.8, highCoord: -14.6, lowY: 0, highY: RAMPART_Y },
  { id: 'stair-e', minX: 9.8, maxX: 14.6, minZ: 2.2, maxZ: 5.0, axis: 'x', lowCoord: 9.8, highCoord: 14.6, lowY: 0, highY: RAMPART_Y },
];

// ============================================================
// 3. 6 LAUNCH PADS (4 Courtyard Super-Trampolines -> Tier 3 Towers + 2 Rampart Bounce Pads -> Sky-Bridges!)
// Computed from CROWN_GRAVITY = 26.0 via sqrt(2 * g * apexDeltaY)
// ============================================================
export const TRAMPOLINES: LaunchPadDef[] = [
  // 4 Courtyard Super-Trampolines placed cleanly outside tower eaves so arcs land squarely on Watchtowers!
  { id: 'tramp-nw', x: -10.2, z: -10.2, baseY: 0, radius: 1.65, vy: 18.6, vx: -6.6, vz: -6.6, tier: 'courtyard' },
  { id: 'tramp-ne', x: 10.2, z: -10.2, baseY: 0, radius: 1.65, vy: 18.6, vx: 6.6, vz: -6.6, tier: 'courtyard' },
  { id: 'tramp-sw', x: -10.2, z: 10.2, baseY: 0, radius: 1.65, vy: 18.6, vx: -6.6, vz: 6.6, tier: 'courtyard' },
  { id: 'tramp-se', x: 10.2, z: 10.2, baseY: 0, radius: 1.65, vy: 18.6, vx: 6.6, vz: 6.6, tier: 'courtyard' },

  // 2 Rampart Mid-Tier Bounce Pads launching cleanly onto the Central Throne Dais!
  { id: 'bounce-w', x: -16.0, z: 0.0, baseY: RAMPART_Y, radius: 1.35, vy: 14.8, vx: 21.5, vz: 0, tier: 'rampart' },
  { id: 'bounce-e', x: 16.0, z: 0.0, baseY: RAMPART_Y, radius: 1.35, vy: 14.8, vx: -21.5, vz: 0, tier: 'rampart' },
];

// ============================================================
// 4. ARCHITECTURAL PILLARS (Open Underpass Corners + Watchtower Supports)
// ============================================================
export const CASTLE_PILLARS: PillarDef[] = [
  // 4 Throne Dais Support Pillars (keeps vaulted underpass wide open in center!)
  { x: -3.3, z: -3.3, r: 0.52, minY: 0, maxY: 2.6 },
  { x: 3.3, z: -3.3, r: 0.52, minY: 0, maxY: 2.6 },
  { x: -3.3, z: 3.3, r: 0.52, minY: 0, maxY: 2.6 },
  { x: 3.3, z: 3.3, r: 0.52, minY: 0, maxY: 2.6 },
  // 4 Inner Courtyard Colonnade Columns (r = 1.18m matches actual 3D arenaColumn GLB footprint!)
  { x: -12.6, z: -6.5, r: 1.18, minY: 0, maxY: 5.4 },
  { x: 12.6, z: -6.5, r: 1.18, minY: 0, maxY: 5.4 },
  { x: -12.6, z: 6.5, r: 1.18, minY: 0, maxY: 5.4 },
  { x: 12.6, z: 6.5, r: 1.18, minY: 0, maxY: 5.4 },
];

// AI Navigation Waypoints (4 Throne Ramp Entries + 4 Outer Stair Entries + 4 Corner Trampolines)
export const RAMP_ENTRIES: [number, number][] = [
  [0, -9.2],
  [0, 9.2],
  [-9.2, 0],
  [9.2, 0],
  [3.6, -9.4],
  [-3.6, 9.4],
  [-9.4, -3.6],
  [9.4, 3.6],
];

function evalRampY(r: RampSlab, x: number, z: number): number {
  const coord = r.axis === 'z' ? z : x;
  const t = (coord - r.lowCoord) / (r.highCoord - r.lowCoord);
  return r.lowY + Math.max(0, Math.min(1, t)) * (r.highY - r.lowY);
}

/**
 * Multi-Surface Floor Resolver: returns the highest walkable surface at (x, z)
 * that is at or below `currentY + STEP_HEIGHT` (so walking UNDER Tier 2/3 bridges never snaps you upward!).
 */
export function getFloorHeightAt(x: number, z: number, currentY = 10): number {
  let bestY = 0; // Courtyard floor is always y = 0

  for (const p of PLATFORMS) {
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
      if (p.topY <= currentY + STEP_HEIGHT && p.topY > bestY) {
        bestY = p.topY;
      }
    }
  }

  for (const r of RAMPS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const ry = evalRampY(r, x, z);
      if (ry <= currentY + STEP_HEIGHT && ry > bestY) {
        bestY = ry;
      }
    }
  }

  return bestY;
}

/**
 * Ceiling Resolver: prevents jumping upward THROUGH the underside of Tier 2 Throne/Ramparts or Tier 3 Sky-Bridges!
 */
export function getCeilingHeightAt(x: number, z: number, currentY: number): number {
  let lowestCeil = 99;
  for (const p of PLATFORMS) {
    if (p.bottomY <= 0.2) continue;
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
      if (p.bottomY >= currentY + 0.5 && p.bottomY < lowestCeil) {
        lowestCeil = p.bottomY;
      }
    }
  }
  return lowestCeil;
}

/**
 * True minimum-penetration AABB push-out against solid Tier-1 blocks (garden hedges & parkour crates).
 * Eliminates getting stuck inside crates when jumping/landing or pushed by another fighter!
 */
export function resolveElevationSlide(
  _oldX: number,
  _oldZ: number,
  newX: number,
  newZ: number,
  feetY: number
): { x: number; z: number; blocked: boolean } {
  let rx = newX;
  let rz = newZ;
  let blocked = false;
  const r = 0.42;

  for (const p of PLATFORMS) {
    if (p.bottomY > 0.2) continue; // elevated bridges/dais allow walking underneath!
    if (p.topY - feetY <= STEP_HEIGHT) continue; // player is high enough to step/land ON TOP!

    const minX = p.minX - r;
    const maxX = p.maxX + r;
    const minZ = p.minZ - r;
    const maxZ = p.maxZ + r;

    if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
      blocked = true;
      const penLeft = rx - minX;
      const penRight = maxX - rx;
      const penTop = rz - minZ;
      const penBottom = maxZ - rz;
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) rx = minX;
      else if (minPen === penRight) rx = maxX;
      else if (minPen === penTop) rz = minZ;
      else rz = maxZ;
    }
  }

  return { x: rx, z: rz, blocked };
}

/**
 * Smooth circle-vs-circle pushout against castle columns & outer courtyard walls.
 */
export function resolveArenaBoundsAndPillars(
  x: number,
  z: number,
  y: number,
  entityRadius = 0.5
): { x: number; z: number } {
  let rx = Math.max(-PLAYER_CLAMP, Math.min(PLAYER_CLAMP, x));
  let rz = Math.max(-PLAYER_CLAMP, Math.min(PLAYER_CLAMP, z));

  for (const p of CASTLE_PILLARS) {
    if (p.minY !== undefined && y < p.minY) continue;
    if (p.maxY !== undefined && y >= p.maxY - 0.1) continue;
    const dx = rx - p.x;
    const dz = rz - p.z;
    const d = Math.hypot(dx, dz);
    const minD = p.r + entityRadius;
    if (d < minD) {
      if (d > 0.001) {
        rx = p.x + (dx / d) * minD;
        rz = p.z + (dz / d) * minD;
      } else {
        rx = p.x + minD;
      }
    }
  }

  rx = Math.max(-PLAYER_CLAMP, Math.min(PLAYER_CLAMP, rx));
  rz = Math.max(-PLAYER_CLAMP, Math.min(PLAYER_CLAMP, rz));
  return { x: rx, z: rz };
}
