import * as THREE from 'three';
import { audioManager } from '../../audio/AudioManager';
import { emitParticleBurst } from '../../game/ParticleSystem';

export interface BandSpec {
  band: number;
  rMin: number;
  rMax: number;
  count: number;
  startSec: number;
  endSec: number;
  baseHex: string[];
  thickness: number;
}

export const CORE_RADIUS = 4.48;

// 4 concentric rings of individual beveled wedge slabs (total = 88 physical tiles!)
export const ARENA_BANDS: BandSpec[] = [
  {
    band: 0,
    rMin: 4.52,
    rMax: 6.12,
    count: 16,
    startSec: 29.0,
    endSec: 38.0,
    baseHex: ['#9c7550', '#a8815b', '#916b47', '#a27b54'],
    thickness: 0.94,
  },
  {
    band: 1,
    rMin: 6.16,
    rMax: 7.78,
    count: 20,
    startSec: 20.5,
    endSec: 28.5,
    baseHex: ['#876444', '#94704f', '#7d5b3d', '#8e6b4a'],
    thickness: 0.92,
  },
  {
    band: 2,
    rMin: 7.82,
    rMax: 9.44,
    count: 24,
    startSec: 12.5,
    endSec: 20.0,
    baseHex: ['#4b5563', '#525f70', '#444e5c', '#586678'],
    thickness: 0.9,
  },
  {
    band: 3,
    rMin: 9.48,
    rMax: 11.15,
    count: 28,
    startSec: 5.0,
    endSec: 12.2,
    baseHex: ['#334155', '#3b4b61', '#2d3a4b', '#415269'],
    thickness: 0.88,
  },
];

export type TileState = 'intact' | 'shaking' | 'falling' | 'gone';

export interface ArenaTile {
  id: number;
  band: number;
  sector: number;
  rMin: number;
  rMax: number;
  rMid: number;
  angMid: number;
  angSpan: number;
  midX: number;
  midZ: number;
  warnTime: number;
  breakTime: number;
  state: TileState;
  shakeProgress: number;
  // Local displacement & 3D tumbling state when breaking/falling
  dx: number;
  dy: number;
  dz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  rvx: number;
  rvy: number;
  rvz: number;
  baseColor: THREE.Color;
  seed: number;
  dustAccum: number;
}

class CrumblingArenaController {
  tiles: ArenaTile[] = [];
  bandTiles: ArenaTile[][] = [[], [], [], []];
  currentSeed = 1;
  private lastBreakSoundAt = 0;
  private lastCrackSoundAt = 0;

  constructor() {
    this.reset();
  }

  reset(seed?: number) {
    this.currentSeed = typeof seed === 'number' ? seed : Math.floor(Math.random() * 1_000_000_000) + 1;
    // Deterministic Mulberry32 PRNG so Host & all Multiplayer Guests share the EXACT same stone fracture pattern!
    let sState = this.currentSeed >>> 0;
    const rand = () => {
      sState = (sState + 0x6d2b79f5) >>> 0;
      let t = Math.imul(sState ^ (sState >>> 15), 1 | sState);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    this.tiles = [];
    this.bandTiles = [[], [], [], []];
    this.lastBreakSoundAt = 0;
    this.lastCrackSoundAt = 0;

    let id = 0;
    for (const spec of ARENA_BANDS) {
      // Pick 2-3 organic fault-line angles per band so chunks fracture in realistic spreading clusters!
      const faultCount = spec.band >= 2 ? 3 : 2;
      const faults = Array.from(
        { length: faultCount },
        (_, k) => (k / faultCount) * Math.PI * 2 + rand() * 1.4
      );
      const angSpan = (Math.PI * 2) / spec.count;

      for (let s = 0; s < spec.count; s++) {
        const angMid = (s + 0.5) * angSpan;
        const rMid = (spec.rMin + spec.rMax) * 0.5;
        const midX = Math.cos(angMid) * rMid;
        const midZ = Math.sin(angMid) * rMid;

        // Shortest angular distance to nearest fault epicenter (0..PI)
        let minDist = Math.PI;
        for (const f of faults) {
          const d = Math.abs(Math.atan2(Math.sin(angMid - f), Math.cos(angMid - f)));
          if (d < minDist) minDist = d;
        }
        // Normalize angular propagation (0 at fault -> 1 farthest from fault) + organic jitter
        const normDist = Math.min(1, minDist / (Math.PI / faultCount + 0.35));
        const jitter = (rand() - 0.5) * 0.16;
        const frac = THREE.MathUtils.clamp(normDist + jitter, 0, 1);
        const breakTime = THREE.MathUtils.lerp(spec.startSec, spec.endSec, frac);
        const warnDuration = 2.35;

        const hex = spec.baseHex[s % spec.baseHex.length];
        const tile: ArenaTile = {
          id: id++,
          band: spec.band,
          sector: s,
          rMin: spec.rMin,
          rMax: spec.rMax,
          rMid,
          angMid,
          angSpan,
          midX,
          midZ,
          warnTime: Math.max(0.5, breakTime - warnDuration),
          breakTime,
          state: 'intact',
          shakeProgress: 0,
          dx: 0,
          dy: 0,
          dz: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          ry: 0,
          rz: 0,
          rvx: 0,
          rvy: 0,
          rvz: 0,
          baseColor: new THREE.Color(hex),
          seed: rand() * 100,
          dustAccum: rand() * 0.35,
        };
        this.tiles.push(tile);
        this.bandTiles[spec.band].push(tile);
      }
    }
  }

  step(elapsed: number, dt: number): { intactCount: number; shakingCount: number; newlyBroken: number } {
    const now = performance.now();
    let intactCount = 0;
    let shakingCount = 0;
    let newlyBroken = 0;

    for (const tile of this.tiles) {
      if (tile.state === 'gone') continue;

      if (tile.state === 'intact') {
        if (elapsed >= tile.warnTime) {
          tile.state = 'shaking';
          tile.shakeProgress = 0;
          if (now - this.lastCrackSoundAt > 550) {
            this.lastCrackSoundAt = now;
            audioManager.playSfx('crate_break', 0.24, 0.72 + Math.random() * 0.25, 0.06);
          }
        } else {
          intactCount++;
          continue;
        }
      }

      if (tile.state === 'shaking') {
        const warnDur = Math.max(0.5, tile.breakTime - tile.warnTime);
        const p = THREE.MathUtils.clamp((elapsed - tile.warnTime) / warnDur, 0, 1);
        tile.shakeProgress = p;

        // High-frequency fracture tremor + progressive cantilever sag before snapping off!
        const freq = 42 + p * 36;
        const amp = 0.015 + p * p * 0.055;
        const radX = Math.cos(tile.angMid);
        const radZ = Math.sin(tile.angMid);

        tile.dx = Math.sin(elapsed * freq + tile.seed) * amp * 0.45;
        tile.dz = Math.cos(elapsed * (freq * 1.13) + tile.seed) * amp * 0.45;
        tile.dy = -p * p * 0.16 + Math.sin(elapsed * freq * 1.3 + tile.seed) * amp;

        // Progressive radial outward lean (hinging downward at the outer rim!)
        const tilt = p * p * 0.18;
        tile.rx = Math.sin(tile.angMid) * tilt;
        tile.rz = -Math.cos(tile.angMid) * tilt;

        // Drip realistic dust/stone crumbs from the cracking seam
        tile.dustAccum += dt * (0.8 + p * 2.4);
        if (tile.dustAccum >= 0.65) {
          tile.dustAccum = 0;
          emitParticleBurst([tile.midX + radX * 0.4, -0.35, tile.midZ + radZ * 0.4], 'dust');
        }

        if (elapsed >= tile.breakTime) {
          tile.state = 'falling';
          newlyBroken++;

          // Cantilever snap-off velocity: kicks slightly outward + pitches dramatically nose-down!
          const outSpd = 1.6 + Math.random() * 1.6;
          tile.vx = radX * outSpd;
          tile.vz = radZ * outSpd;
          tile.vy = -1.1 - Math.random() * 0.9;

          // Tangent axis for natural outward-tumbling pitch
          const tumble = 2.1 + Math.random() * 2.2;
          tile.rvx = Math.sin(tile.angMid) * tumble + (Math.random() - 0.5) * 0.9;
          tile.rvz = -Math.cos(tile.angMid) * tumble + (Math.random() - 0.5) * 0.9;
          tile.rvy = (Math.random() - 0.5) * 1.4;

          emitParticleBurst([tile.midX, -0.1, tile.midZ], 'drop');
          if (now - this.lastBreakSoundAt > 190) {
            this.lastBreakSoundAt = now;
            audioManager.playSfx('tile_drop', 0.58, 0.85 + Math.random() * 0.25, 0.06);
          }
        } else {
          shakingCount++;
          intactCount++;
        }
        continue;
      }

      if (tile.state === 'falling') {
        tile.vy -= 25 * dt;
        tile.dx += tile.vx * dt;
        tile.dy += tile.vy * dt;
        tile.dz += tile.vz * dt;
        tile.rx += tile.rvx * dt;
        tile.ry += tile.rvy * dt;
        tile.rz += tile.rvz * dt;

        if (tile.dy < -30) {
          tile.state = 'gone';
        }
      }
    }

    return { intactCount, shakingCount, newlyBroken };
  }

  /**
   * O(1) exact per-tile floor support check at world (x, z).
   * Returns 'solid' on intact tile/core, 'shaking' on cracking tile, 'void' over fallen/outside space.
   */
  getGroundSupportAt(x: number, z: number): 'solid' | 'shaking' | 'void' {
    const r = Math.hypot(x, z);
    if (r <= CORE_RADIUS + 0.08) return 'solid';
    if (r > 11.28) return 'void';

    // Find which concentric band this radius falls into (with small generous edge tolerance for smooth walking)
    let bandIdx = -1;
    for (let i = 0; i < ARENA_BANDS.length; i++) {
      if (r >= ARENA_BANDS[i].rMin - 0.14 && r <= ARENA_BANDS[i].rMax + 0.14) {
        bandIdx = i;
        break;
      }
    }
    if (bandIdx === -1) return 'void';

    const list = this.bandTiles[bandIdx];
    const spec = ARENA_BANDS[bandIdx];
    let ang = Math.atan2(z, x);
    if (ang < 0) ang += Math.PI * 2;
    const sector = Math.floor((ang / (Math.PI * 2)) * spec.count) % spec.count;
    const tile = list[sector];
    if (!tile) return 'void';

    if (tile.state === 'intact') return 'solid';
    if (tile.state === 'shaking') return 'shaking';
    return 'void';
  }

  /**
   * Returns remaining intact fraction (0..1) and active outer safe radius estimate for HUD & AI.
   */
  getIntactStats(): { intact: number; total: number; safeRadius: number } {
    let intact = 0;
    let maxIntactBand = -1;
    for (const t of this.tiles) {
      if (t.state === 'intact') {
        intact++;
        if (t.band > maxIntactBand) maxIntactBand = t.band;
      }
    }
    const safeRadius = maxIntactBand >= 0 ? ARENA_BANDS[maxIntactBand].rMax - 0.6 : CORE_RADIUS - 0.4;
    return { intact, total: this.tiles.length, safeRadius };
  }
}

export const crumblingArena = new CrumblingArenaController();
