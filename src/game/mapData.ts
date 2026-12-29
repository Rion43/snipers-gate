export type MapId = 'classic' | 'toyroom' | 'kitchen' | 'pool' | 'candy';

export interface MapBoundsConfig {
  width: number;
  length: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  runnerSpawnZ: number;
  safeGateZ: number;
  sniperTowerPos: [number, number, number];
  medkitPos: [number, number, number];
}

export interface CoverBlock {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  material: 'concrete' | 'metal' | 'canyon' | 'containerRed' | 'containerBlue' | 'hazard';
  corridor: 'left' | 'mid' | 'right' | 'perimeter' | 'tower';
}

export interface CoverAABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface WaypointNode {
  pos: [number, number, number];
  pauseBehindCover?: boolean;
  crouchZone?: boolean;
}

export const MAP_BOUNDS = {
  width: 52, // x: -26..+26
  length: 112, // z: -56..+56
  minX: -23.6,
  maxX: 23.6,
  minZ: -47.0,
  maxZ: 52.0,
  runnerSpawnZ: 45,
  safeGateZ: -46,
  sniperTowerPos: [0, 15.8, -45.65] as [number, number, number],
  medkitPos: [0, 0.5, 1.4] as [number, number, number],
};

export const TOYROOM_BOUNDS: MapBoundsConfig = {
  width: 28,
  length: 102,
  minX: -12.8,
  maxX: 12.8,
  minZ: -48.5,
  maxZ: 49.0,
  runnerSpawnZ: 46,
  safeGateZ: -47,
  sniperTowerPos: [0, 14.8, -45.25],
  medkitPos: [-1.2, 0.5, 14.0],
};

export const KITCHEN_BOUNDS: MapBoundsConfig = {
  width: 28,
  length: 106,
  minX: -12.8,
  maxX: 12.8,
  minZ: -50.5,
  maxZ: 51.0,
  runnerSpawnZ: 48,
  safeGateZ: -49,
  sniperTowerPos: [0, 15.0, -47.25],
  medkitPos: [-0.8, 0.5, 13.3],
};

export function getMapBounds(mapId: MapId): MapBoundsConfig {
  if (mapId === 'toyroom') return TOYROOM_BOUNDS;
  if (mapId === 'kitchen' || mapId === 'pool' || mapId === 'candy') return KITCHEN_BOUNDS;
  return MAP_BOUNDS;
}

// 3-Corridor Rain-Soaked Detention Compound
export const MAP_COVERS: CoverBlock[] = [
  // === PERIMETER CONCRETE FORTRESS WALLS ===
  { id: 'wall-west-low', position: [-26.5, 5.5, 0], size: [3, 11, 114], material: 'canyon', corridor: 'perimeter' },
  { id: 'wall-west-high', position: [-30.5, 11, 0], size: [6, 22, 118], material: 'canyon', corridor: 'perimeter' },
  { id: 'wall-east-low', position: [26.5, 5.5, 0], size: [3, 11, 114], material: 'canyon', corridor: 'perimeter' },
  { id: 'wall-east-high', position: [30.5, 11, 0], size: [6, 22, 118], material: 'canyon', corridor: 'perimeter' },
  { id: 'wall-south', position: [0, 6.5, 56], size: [58, 13, 3], material: 'canyon', corridor: 'perimeter' },

  // North Fortress Wall (Height = 9.5m — WELL BELOW Sniper Balcony at y = 15.8m!)
  { id: 'wall-north-l', position: [-16, 4.75, -49.5], size: [22, 9.5, 2.5], material: 'concrete', corridor: 'perimeter' },
  { id: 'wall-north-r', position: [16, 4.75, -49.5], size: [22, 9.5, 2.5], material: 'concrete', corridor: 'perimeter' },
  { id: 'wall-north-top', position: [0, 7.75, -49.5], size: [10, 3.5, 2.5], material: 'concrete', corridor: 'perimeter' },

  // === STARTING SAFE BUNKER WALL (full-coverage themed wall with clean side exits, zero spawn-kill slits!) ===
  { id: 'spawn-wall-l', position: [-10.5, 1.75, 39], size: [12.0, 3.5, 1.2], material: 'concrete', corridor: 'left' },
  { id: 'spawn-wall-m', position: [0, 1.75, 39], size: [11.0, 3.5, 1.2], material: 'concrete', corridor: 'mid' },
  { id: 'spawn-wall-r', position: [10.5, 1.75, 39], size: [12.0, 3.5, 1.2], material: 'concrete', corridor: 'right' },

  // === LEFT CORRIDOR: HEAVY CARGO WING (Stacked Corrugated Shipping Containers, Concrete T-Walls & L-Bunkers) ===
  { id: 'left-1a', position: [-17.5, 1.45, 27.5], size: [6.2, 2.9, 2.6], material: 'containerBlue', corridor: 'left' },
  { id: 'left-1b', position: [-13.4, 1.65, 24.0], size: [1.1, 3.3, 5.2], material: 'concrete', corridor: 'left' },
  { id: 'left-2a', position: [-19.4, 1.7, 13.5], size: [6.8, 3.4, 1.2], material: 'concrete', corridor: 'left' },
  { id: 'left-2b', position: [-12.0, 1.4, 8.5], size: [5.4, 2.8, 1.15], material: 'concrete', corridor: 'left' },
  { id: 'left-3a', position: [-18.4, 1.45, -2.5], size: [6.4, 2.9, 2.6], material: 'containerRed', corridor: 'left' },
  { id: 'left-3b', position: [-13.8, 1.7, -7.2], size: [1.15, 3.4, 5.8], material: 'concrete', corridor: 'left' },
  { id: 'left-4', position: [-19.0, 1.65, -17.5], size: [6.4, 3.3, 1.2], material: 'concrete', corridor: 'left' },
  { id: 'left-5', position: [-12.6, 1.45, -28.0], size: [5.8, 2.9, 1.15], material: 'concrete', corridor: 'left' },

  // === MID CORRIDOR: INSPECTION ROAD (Balanced bolt-window rhythm + Central Security Medkit Checkpoint) ===
  { id: 'mid-0', position: [2.8, 0.75, 30.5], size: [4.4, 1.5, 1.0], material: 'concrete', corridor: 'mid' },
  { id: 'mid-1', position: [-3.8, 0.75, 22], size: [4.6, 1.5, 1.0], material: 'concrete', corridor: 'mid' },
  { id: 'mid-2', position: [4.2, 0.75, 13], size: [4.4, 1.5, 1.0], material: 'concrete', corridor: 'mid' },
  { id: 'mid-med-cover', position: [0, 0.72, 0.2], size: [4.2, 1.44, 0.95], material: 'hazard', corridor: 'mid' },
  { id: 'mid-3', position: [-4.5, 0.72, -13], size: [4.5, 1.44, 1.0], material: 'concrete', corridor: 'mid' },
  { id: 'mid-4', position: [3.8, 0.72, -23.5], size: [4.4, 1.44, 1.0], material: 'concrete', corridor: 'mid' },
  { id: 'mid-5', position: [-2.2, 0.9, -32.0], size: [4.2, 1.8, 1.0], material: 'concrete', corridor: 'mid' },

  // === RIGHT CORRIDOR: UTILITY & STORAGE YARD (Steel Pipelines, Stacked Containers against Wall & Breakable Crates) ===
  { id: 'right-pipe-1', position: [16.0, 0.55, 17], size: [7.2, 1.1, 1.1], material: 'metal', corridor: 'right' },
  { id: 'right-wall-1', position: [20.6, 1.45, 4.0], size: [6.0, 2.9, 2.6], material: 'containerBlue', corridor: 'right' },
  { id: 'right-pipe-2', position: [14.5, 0.48, -11], size: [7.0, 0.96, 0.96], material: 'metal', corridor: 'right' },
  { id: 'right-pipe-3', position: [19.0, 0.52, -23], size: [6.4, 1.04, 1.04], material: 'metal', corridor: 'right' },
  { id: 'right-container-low', position: [20.8, 1.45, -34], size: [6.2, 2.9, 2.6], material: 'containerRed', corridor: 'right' },

  // === FINAL 10m OPEN KILLZONE (z = -36 to -46): Crouch-safe staging barriers ===
  { id: 'final-low-l', position: [-6.5, 0.68, -36], size: [3.8, 1.36, 0.9], material: 'hazard', corridor: 'mid' },
  { id: 'final-low-r', position: [6.5, 0.68, -36], size: [3.8, 1.36, 0.9], material: 'hazard', corridor: 'mid' },

  // === SNIPER TOWER STRUCTURE ===
  { id: 'tower-base', position: [0, 7.0, -52.5], size: [10.5, 14, 5.5], material: 'metal', corridor: 'tower' },
  { id: 'tower-deck', position: [0, 14.1, -47.8], size: [10.5, 0.6, 4.6], material: 'metal', corridor: 'tower' },
  { id: 'tower-parapet', position: [0, 14.62, -45.7], size: [10.5, 0.46, 0.35], material: 'hazard', corridor: 'tower' },
  { id: 'tower-pillar-l', position: [-5.0, 16.8, -46.2], size: [0.55, 5.2, 0.55], material: 'metal', corridor: 'tower' },
  { id: 'tower-pillar-r', position: [5.0, 16.8, -46.2], size: [0.55, 5.2, 0.55], material: 'metal', corridor: 'tower' },
  { id: 'tower-roof', position: [0, 19.5, -49.2], size: [11.5, 0.65, 8.2], material: 'metal', corridor: 'tower' },
];

// Sandbag cluster positions for InstancedMesh
export const SANDBAG_CLUSTERS: [number, number, number, number][] = [
  [12, 0.25, 31, 0.1],
  [13.1, 0.25, 31, -0.05],
  [14.2, 0.25, 31, 0.08],
  [12.6, 0.62, 31, 0.02],
  [13.7, 0.62, 31, -0.03],

  [17.5, 0.25, 12, -0.2],
  [18.6, 0.25, 12.2, 0.05],
  [19.7, 0.25, 12.4, -0.1],
  [18.1, 0.62, 12.1, 0.0],
  [19.2, 0.62, 12.3, 0.04],

  [11, 0.25, -2, 0.15],
  [12.1, 0.25, -2.1, -0.05],
  [13.2, 0.25, -2.2, 0.1],
  [11.6, 0.62, -2.05, 0.02],
  [12.7, 0.62, -2.15, -0.04],

  [15.5, 0.25, -16, -0.1],
  [16.6, 0.25, -16, 0.06],
  [17.7, 0.25, -16, -0.04],
  [16.1, 0.62, -16, 0.03],

  [-7.5, 0.25, 18, 0.25],
  [-6.4, 0.25, 18.2, -0.1],
  [-7.0, 0.62, 18.1, 0.08],

  [6.5, 0.25, -6, -0.2],
  [7.6, 0.25, -6.2, 0.1],
  [7.0, 0.62, -6.1, -0.05],
];

// Sandbag row 2D footprints matching the Rapier CuboidColliders: [cx, cz, widthX, depthZ]
const SANDBAG_ROW_FOOTPRINTS: [number, number, number, number][] = [
  [13.1, 31, 3.4, 0.9],
  [18.6, 12.2, 3.4, 0.9],
  [12.1, -2.1, 3.4, 0.9],
  [16.6, -16, 3.4, 0.9],
  [-7.0, 18.1, 2.4, 0.9],
  [7.0, -6.1, 2.4, 0.9],
];

export function getObstacleAABBs(
  crates: { id: string; position: [number, number, number]; size: [number, number, number]; broken: boolean }[],
  mapId: MapId = 'classic',
  extraBoxes: { id: string; position: [number, number, number]; size: [number, number, number]; broken: boolean }[] = []
): CoverAABB[] {
  const list: CoverAABB[] = [];
  const covers =
    mapId === 'toyroom'
      ? TOYROOM_COVERS
      : mapId === 'kitchen' || mapId === 'pool' || mapId === 'candy'
      ? KITCHEN_COVERS
      : MAP_COVERS;

  for (const b of covers) {
    const bottomY = b.position[1] - b.size[1] / 2;
    if (bottomY >= 1.8) continue; // ignore elevated sniper deck / roof / pillars
    list.push({
      id: b.id,
      minX: b.position[0] - b.size[0] / 2,
      maxX: b.position[0] + b.size[0] / 2,
      minZ: b.position[2] - b.size[2] / 2,
      maxZ: b.position[2] + b.size[2] / 2,
      height: b.position[1] + b.size[1] / 2,
    });
  }

  for (const c of crates) {
    if (c.broken) continue;
    list.push({
      id: c.id,
      minX: c.position[0] - c.size[0] / 2,
      maxX: c.position[0] + c.size[0] / 2,
      minZ: c.position[2] - c.size[2] / 2,
      maxZ: c.position[2] + c.size[2] / 2,
      height: c.position[1] + c.size[1] / 2,
    });
  }

  for (const bx of extraBoxes) {
    if (bx.broken) continue;
    list.push({
      id: bx.id,
      minX: bx.position[0] - bx.size[0] / 2,
      maxX: bx.position[0] + bx.size[0] / 2,
      minZ: bx.position[2] - bx.size[2] / 2,
      maxZ: bx.position[2] + bx.size[2] / 2,
      height: bx.position[1] + bx.size[1] / 2,
    });
  }

  if (mapId === 'classic') {
    SANDBAG_ROW_FOOTPRINTS.forEach(([cx, cz, w, d], idx) => {
      list.push({
        id: `sandbag-${idx}`,
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        height: 0.9,
      });
    });
  }

  return list;
}

// 2-pass Circle-vs-AABB collision resolver so bots can NEVER pass through walls or cover
export function resolveObstacleCollisions(
  pos: { x: number; z: number },
  radius: number,
  aabbs: CoverAABB[],
  mapId: MapId = 'classic'
): CoverAABB | null {
  let blocker: CoverAABB | null = null;
  const bounds = getMapBounds(mapId);

  for (let pass = 0; pass < 2; pass++) {
    // Arena inner walls clamp
    if (pos.x < bounds.minX) pos.x = bounds.minX;
    if (pos.x > bounds.maxX) pos.x = bounds.maxX;
    if (pos.z < bounds.minZ) pos.z = bounds.minZ;
    if (pos.z > bounds.maxZ) pos.z = bounds.maxZ;

    for (const box of aabbs) {
      const cx = Math.max(box.minX, Math.min(pos.x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (!blocker) blocker = box;
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Center is inside the box -> push out along minimum penetration axis
          const dl = Math.abs(pos.x - box.minX);
          const dr = Math.abs(box.maxX - pos.x);
          const dn = Math.abs(pos.z - box.minZ);
          const df = Math.abs(box.maxZ - pos.z);
          const m = Math.min(dl, dr, dn, df);
          if (m === dl) pos.x = box.minX - radius;
          else if (m === dr) pos.x = box.maxX + radius;
          else if (m === dn) pos.z = box.minZ - radius;
          else pos.z = box.maxZ + radius;
        }
      }
    }
  }

  return blocker;
}

// Slab ray-vs-expanded-AABB test to detect obstacles blocking the segment (x0,z0)->(x1,z1)
export function findBlockingAABB(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  pad: number,
  aabbs: CoverAABB[]
): CoverAABB | null {
  const dx = x1 - x0;
  const dz = z1 - z0;
  let closestT = 1.0;
  let hit: CoverAABB | null = null;

  for (const b of aabbs) {
    const minX = b.minX - pad;
    const maxX = b.maxX + pad;
    const minZ = b.minZ - pad;
    const maxZ = b.maxZ + pad;

    let tmin = 0;
    let tmax = closestT;

    if (Math.abs(dx) < 1e-6) {
      if (x0 < minX || x0 > maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (minX - x0) * invD;
      let t2 = (maxX - x0) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (z0 < minZ || z0 > maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (minZ - z0) * invD;
      let t2 = (maxZ - z0) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < closestT) {
      closestT = tmin;
      hit = b;
    }
  }

  return hit;
}

// Gap-routed waypoints for AI Runners along all 3 corridors (NEVER cross through walls!)
export const CORRIDOR_WAYPOINTS: Record<'left' | 'mid' | 'right', WaypointNode[]> = {
  left: [
    { pos: [-5.2, 0, 39.5] },
    { pos: [-17.5, 0, 31.2], pauseBehindCover: true },
    { pos: [-22.2, 0, 27.0] },
    { pos: [-19.5, 0, 16.2], pauseBehindCover: true },
    { pos: [-14.6, 0, 13.0] },
    { pos: [-12.0, 0, 10.6], pauseBehindCover: true },
    { pos: [-8.0, 0, 8.2] },
    { pos: [-18.2, 0, 1.6], pauseBehindCover: true },
    { pos: [-22.8, 0, -2.5] },
    { pos: [-19.0, 0, -15.2], pauseBehindCover: true },
    { pos: [-14.4, 0, -18.0] },
    { pos: [-12.5, 0, -25.8], pauseBehindCover: true },
    { pos: [-8.2, 0, -29.0] },
    { pos: [-6.5, 0, -33.2], pauseBehindCover: true, crouchZone: true },
    { pos: [-3.2, 0, -36.5] },
    { pos: [-1.5, 0, -46.5] },
  ],
  mid: [
    { pos: [4.8, 0, 38.5] },
    { pos: [-3.5, 0, 24.2], pauseBehindCover: true, crouchZone: true },
    { pos: [0.4, 0, 21.5] },
    { pos: [4.2, 0, 15.2], pauseBehindCover: true, crouchZone: true },
    { pos: [0.6, 0, 12.5] },
    { pos: [0.0, 0, 2.4], pauseBehindCover: true, crouchZone: true },
    { pos: [-3.2, 0, -0.5] },
    { pos: [-4.5, 0, -10.8], pauseBehindCover: true, crouchZone: true },
    { pos: [-0.8, 0, -13.5] },
    { pos: [3.8, 0, -21.8], pauseBehindCover: true, crouchZone: true },
    { pos: [0.2, 0, -25.0] },
    { pos: [0.0, 0, -46.5] },
  ],
  right: [
    { pos: [18.2, 0, 39.0] },
    { pos: [13.1, 0, 32.6], pauseBehindCover: true, crouchZone: true },
    { pos: [9.8, 0, 28.0] },
    { pos: [16.0, 0, 19.2], pauseBehindCover: true, crouchZone: true },
    { pos: [11.0, 0, 16.5] },
    { pos: [18.6, 0, 14.0], pauseBehindCover: true, crouchZone: true },
    { pos: [15.8, 0, 9.5] },
    { pos: [19.8, 0, 7.6], pauseBehindCover: true },
    { pos: [15.4, 0, 4.2] },
    { pos: [14.5, 0, -8.8], pauseBehindCover: true, crouchZone: true },
    { pos: [9.6, 0, -11.5] },
    { pos: [19.0, 0, -20.8], pauseBehindCover: true, crouchZone: true },
    { pos: [14.2, 0, -23.5] },
    { pos: [6.5, 0, -33.2], pauseBehindCover: true, crouchZone: true },
    { pos: [3.2, 0, -36.5] },
    { pos: [1.5, 0, -46.5] },
  ],
};

// === NEW MAP 1: DAĞINIK OYUNCAK ODASI (~100m, 4 Zones — Team-Level Balanced Sightlines & 3-Lane Rhythm) ===
export const TOYROOM_COVERS: CoverBlock[] = [
  // Zone 1 (0m-20m, z: 48..28): Full Head-Safe Spawn Toy Box (2.8m tall — blocks Sniper spawn-kill!), ABC Blocks, Rubik Cube, Teddy Bear
  { id: 'toy-spawn-box', position: [0, 1.4, 42.0], size: [9.0, 2.8, 1.2], material: 'concrete', corridor: 'mid' },
  { id: 'toy-abc-l', position: [-8.2, 1.4, 34], size: [3.6, 2.8, 3.6], material: 'concrete', corridor: 'left' },
  { id: 'toy-rubik-r', position: [8.0, 1.25, 33], size: [2.7, 2.5, 2.7], material: 'hazard', corridor: 'right' },
  { id: 'toy-teddy-m', position: [-1.5, 1.4, 29.5], size: [3.4, 2.8, 2.6], material: 'concrete', corridor: 'mid' },

  // Zone 2 (20m-50m, z: 28..-2): Fire Truck (Left Heavy), Drum, Books, Mid Staging, Pillow (Right Crouch)
  { id: 'toy-mid-1', position: [1.8, 0.72, 20.5], size: [3.8, 1.44, 1.6], material: 'containerBlue', corridor: 'mid' },
  { id: 'toy-firetruck', position: [-7.5, 1.15, 19.5], size: [6.4, 2.3, 2.6], material: 'containerRed', corridor: 'left' },
  { id: 'toy-drum', position: [7.6, 0.72, 18.0], size: [3.0, 1.44, 3.0], material: 'hazard', corridor: 'right' },
  { id: 'toy-books', position: [-1.2, 0.75, 11.5], size: [4.6, 1.5, 3.2], material: 'containerBlue', corridor: 'mid' },
  { id: 'toy-pillow', position: [6.8, 0.65, 5.5], size: [4.8, 1.3, 3.4], material: 'concrete', corridor: 'right' },
  { id: 'toy-crayons-l', position: [-7.6, 1.2, 4.0], size: [4.4, 2.4, 1.5], material: 'hazard', corridor: 'left' },
  { id: 'toy-lego-m', position: [0.5, 0.725, -1.5], size: [5.2, 1.45, 1.2], material: 'containerRed', corridor: 'mid' },

  // Zone 3 (50m-80m, z: -2..-32): Train Tracks @ z=-15 & z=-24 — Barricades shifted south of Track 2 (ZERO train clipping!)
  { id: 'toy-mid-2', position: [-1.6, 0.75, -7.2], size: [3.8, 1.5, 1.6], material: 'hazard', corridor: 'mid' },
  { id: 'toy-lego-bar-l', position: [-8.6, 1.15, -9.5], size: [4.8, 2.3, 1.3], material: 'containerBlue', corridor: 'left' },
  { id: 'toy-lego-bar-r', position: [8.4, 0.7, -9.5], size: [4.8, 1.4, 1.3], material: 'containerRed', corridor: 'right' },
  { id: 'toy-mid-3', position: [1.8, 0.78, -18.0], size: [3.8, 1.56, 1.6], material: 'containerBlue', corridor: 'mid' },
  { id: 'toy-lego-bar2-l', position: [-7.8, 1.15, -20.2], size: [5.0, 2.3, 1.3], material: 'hazard', corridor: 'left' },
  { id: 'toy-lego-bar2-r', position: [7.6, 0.65, -20.5], size: [4.8, 1.3, 1.3], material: 'containerBlue', corridor: 'right' },
  { id: 'toy-blocks-mid', position: [0, 0.85, -29.0], size: [4.2, 1.7, 1.5], material: 'concrete', corridor: 'mid' },

  // Zone 4 (80m-100m, z: -32..-49): 2.0m Final Staging Forts for fair 9-10m last-second sprint!
  { id: 'toy-ball-l', position: [-5.4, 1.0, -36.5], size: [2.4, 2.0, 2.0], material: 'hazard', corridor: 'left' },
  { id: 'toy-ball-r', position: [5.8, 1.0, -37.5], size: [2.4, 2.0, 2.0], material: 'containerRed', corridor: 'right' },
];

export const TOYROOM_WAYPOINTS: Record<'left' | 'mid' | 'right', WaypointNode[]> = {
  left: [
    { pos: [-7.0, 0, 41.5] },
    { pos: [-8.2, 0, 36.8], pauseBehindCover: true },
    { pos: [-11.0, 0, 33.0] },
    { pos: [-7.5, 0, 22.0], pauseBehindCover: true, crouchZone: true },
    { pos: [-11.2, 0, 18.0] },
    { pos: [-6.8, 0, 6.2], pauseBehindCover: true, crouchZone: true },
    { pos: [-10.8, 0, 2.0] },
    { pos: [-8.6, 0, -7.2], pauseBehindCover: true, crouchZone: true },
    { pos: [-4.5, 0, -14.5] },
    { pos: [-7.8, 0, -18.2], pauseBehindCover: true, crouchZone: true },
    { pos: [-3.2, 0, -25.5] },
    { pos: [-5.4, 0, -34.5], crouchZone: true },
    { pos: [-1.8, 0, -47.0] },
  ],
  mid: [
    { pos: [6.2, 0, 41.0] },
    { pos: [-1.5, 0, 32.0], pauseBehindCover: true },
    { pos: [2.2, 0, 28.0] },
    { pos: [-1.2, 0, 14.4], pauseBehindCover: true, crouchZone: true },
    { pos: [2.8, 0, 10.5] },
    { pos: [0.5, 0, 0.5], pauseBehindCover: true, crouchZone: true },
    { pos: [-3.2, 0, -4.0] },
    { pos: [0.0, 0, -14.0], crouchZone: true },
    { pos: [0.0, 0, -26.0], pauseBehindCover: true, crouchZone: true },
    { pos: [3.2, 0, -30.0] },
    { pos: [0.0, 0, -47.0] },
  ],
  right: [
    { pos: [7.2, 0, 41.5] },
    { pos: [8.0, 0, 35.8], pauseBehindCover: true },
    { pos: [6.2, 0, 32.0] },
    { pos: [7.6, 0, 20.6], pauseBehindCover: true, crouchZone: true },
    { pos: [10.8, 0, 16.5] },
    { pos: [6.8, 0, 8.2], pauseBehindCover: true, crouchZone: true },
    { pos: [10.8, 0, 4.5] },
    { pos: [8.4, 0, -7.2], pauseBehindCover: true, crouchZone: true },
    { pos: [4.4, 0, -14.5] },
    { pos: [7.6, 0, -18.5], pauseBehindCover: true, crouchZone: true },
    { pos: [3.6, 0, -26.5] },
    { pos: [5.8, 0, -36.0], crouchZone: true },
    { pos: [1.8, 0, -47.0] },
  ],
};

// === NEW MAP 2 / POOL / CANDY SHARED TACTICAL LAYOUT (~105m, 4 Zones — Zero Mid Dead Zones!) ===
export const KITCHEN_COVERS: CoverBlock[] = [
  // Zone 1 (0m-25m, z: 50..25): Full-Width Themed Spawn Bunker Wall (ZERO spawn-kill slits!) + Clean Side Exits
  { id: 'kit-bread-basket', position: [0, 1.45, 43.0], size: [10.6, 2.9, 1.6], material: 'concrete', corridor: 'mid' },
  { id: 'kit-spawn-flank-l', position: [-7.8, 1.45, 43.0], size: [5.2, 2.9, 1.5], material: 'hazard', corridor: 'left' },
  { id: 'kit-spawn-flank-r', position: [7.8, 1.45, 43.0], size: [5.2, 2.9, 1.5], material: 'containerBlue', corridor: 'right' },
  { id: 'kit-cereal-l', position: [-7.8, 1.8, 34.5], size: [4.2, 3.6, 1.6], material: 'hazard', corridor: 'left' },
  { id: 'kit-milk-r', position: [7.8, 1.4, 33.5], size: [2.8, 2.8, 2.8], material: 'containerBlue', corridor: 'right' },
  { id: 'kit-mug-m', position: [1.2, 1.3, 28.0], size: [2.8, 2.6, 2.8], material: 'containerRed', corridor: 'mid' },

  // Zone 2 (25m-55m, z: 25..-5): Left Heavy Safe (Toaster + Tall Plates) vs Mid Medkit Shadow vs Right Crouch/Prone
  { id: 'kit-toaster-l', position: [-7.4, 1.15, 19.5], size: [4.2, 2.3, 2.8], material: 'metal', corridor: 'left' },
  { id: 'kit-butter-r', position: [7.2, 0.68, 17.5], size: [4.4, 1.36, 2.6], material: 'hazard', corridor: 'right' },
  { id: 'kit-fruit-m', position: [-0.8, 0.76, 10.5], size: [4.0, 1.52, 3.6], material: 'containerRed', corridor: 'mid' },
  { id: 'kit-plates-l', position: [-8.2, 1.15, 3.5], size: [3.6, 2.3, 3.6], material: 'concrete', corridor: 'left' },
  { id: 'kit-rollpin-r', position: [6.4, 0.48, 2.0], size: [5.6, 0.96, 1.1], material: 'concrete', corridor: 'right' },
  { id: 'kit-choco-m', position: [-1.0, 0.52, -3.5], size: [5.2, 1.04, 1.6], material: 'canyon', corridor: 'mid' },

  // Zone 3 (55m-85m, z: -5..-35): Steam Kettle + Mid Staging Covers (eliminates 44.7m dead zone!) + Spice Barriers
  { id: 'kit-mid-1', position: [1.5, 0.74, -11.5], size: [3.8, 1.48, 1.6], material: 'containerBlue', corridor: 'mid' },
  { id: 'kit-kettle-l', position: [-6.5, 1.45, -14.0], size: [3.8, 2.9, 3.8], material: 'metal', corridor: 'left' },
  { id: 'kit-spice-r', position: [8.2, 0.72, -13.0], size: [4.2, 1.44, 1.6], material: 'containerRed', corridor: 'right' },
  { id: 'kit-juice-l', position: [-8.0, 1.4, -27.5], size: [2.8, 2.8, 2.8], material: 'hazard', corridor: 'left' },
  { id: 'kit-mug-r', position: [7.5, 0.75, -29.0], size: [2.8, 1.5, 2.6], material: 'containerBlue', corridor: 'right' },
  { id: 'kit-mid-2', position: [-1.5, 0.85, -31.5], size: [3.8, 1.7, 1.6], material: 'hazard', corridor: 'mid' },

  // Zone 4 (85m-105m, z: -35..-51): 2.0m Final Staging Forts for fair 10m Safe Gate dash!
  { id: 'kit-sugar-l', position: [-4.8, 1.0, -38.5], size: [2.4, 2.0, 2.0], material: 'concrete', corridor: 'left' },
  { id: 'kit-sugar-r', position: [5.2, 1.0, -39.5], size: [2.4, 2.0, 2.0], material: 'concrete', corridor: 'right' },
];

export const KITCHEN_WAYPOINTS: Record<'left' | 'mid' | 'right', WaypointNode[]> = {
  left: [
    { pos: [-7.0, 0, 43.0] },
    { pos: [-7.8, 0, 36.8], pauseBehindCover: true },
    { pos: [-11.2, 0, 34.0] },
    { pos: [-7.4, 0, 22.0], pauseBehindCover: true, crouchZone: true },
    { pos: [-11.0, 0, 18.5] },
    { pos: [-8.2, 0, 6.4], pauseBehindCover: true, crouchZone: true },
    { pos: [-11.2, 0, 3.0] },
    { pos: [-6.5, 0, -10.8], pauseBehindCover: true, crouchZone: true },
    { pos: [-10.6, 0, -14.5] },
    { pos: [-8.0, 0, -25.0], pauseBehindCover: true, crouchZone: true },
    { pos: [-4.5, 0, -28.5] },
    { pos: [-4.8, 0, -37.2], crouchZone: true },
    { pos: [-1.8, 0, -49.0] },
  ],
  mid: [
    { pos: [6.4, 0, 42.5] },
    { pos: [1.2, 0, 30.8], pauseBehindCover: true },
    { pos: [-2.2, 0, 27.0] },
    { pos: [-0.8, 0, 13.6], pauseBehindCover: true, crouchZone: true },
    { pos: [2.8, 0, 9.8] },
    { pos: [-1.0, 0, -1.2], pauseBehindCover: true, crouchZone: true },
    { pos: [3.2, 0, -5.0] },
    { pos: [1.5, 0, -9.2], pauseBehindCover: true, crouchZone: true },
    { pos: [4.0, 0, -21.5], crouchZone: true },
    { pos: [-1.5, 0, -29.2], pauseBehindCover: true, crouchZone: true },
    { pos: [0.0, 0, -49.0] },
  ],
  right: [
    { pos: [7.2, 0, 43.0] },
    { pos: [7.8, 0, 36.2], pauseBehindCover: true },
    { pos: [10.8, 0, 33.0] },
    { pos: [7.2, 0, 20.0], pauseBehindCover: true, crouchZone: true },
    { pos: [10.8, 0, 16.5] },
    { pos: [6.4, 0, 4.2], pauseBehindCover: true, crouchZone: true },
    { pos: [10.6, 0, 1.0] },
    { pos: [8.2, 0, -10.8], pauseBehindCover: true, crouchZone: true },
    { pos: [4.6, 0, -14.0] },
    { pos: [7.5, 0, -26.5], pauseBehindCover: true, crouchZone: true },
    { pos: [3.8, 0, -30.5] },
    { pos: [5.2, 0, -38.5], crouchZone: true },
    { pos: [1.8, 0, -49.0] },
  ],
};

export function getMapWaypoints(mapId: MapId): Record<'left' | 'mid' | 'right', WaypointNode[]> {
  if (mapId === 'toyroom') return TOYROOM_WAYPOINTS;
  if (mapId === 'kitchen' || mapId === 'pool' || mapId === 'candy') return KITCHEN_WAYPOINTS;
  return CORRIDOR_WAYPOINTS;
}
