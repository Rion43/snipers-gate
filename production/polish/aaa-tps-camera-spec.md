# AAA Third-Person Spring-Arm Camera Rig Specification (`src/game/tpsCamera.ts`)

**Project:** SNIPER'S GATE — *Taç Kapmaca (King of the Crown)* & *Sumo*  
**Owner:** Engine Programmer  
**Target Module:** `src/game/tpsCamera.ts` (shared core engine module — zero dependency on `src/modes/*`)  
**Status:** Ready for Implementation

---

## 1. Root Cause Diagnosis (Current Implementation Audit)

Inspection of [`CrownScene.tsx`](file:///C:/Users/PC1/.gemini/antigravity/scratch/snipers-gate/src/modes/crown/CrownScene.tsx#L1373-L1434), [`crownArena.ts`](file:///C:/Users/PC1/.gemini/antigravity/scratch/snipers-gate/src/modes/crown/crownArena.ts#L61-L206), and [`SumoScene.tsx`](file:///C:/Users/PC1/.gemini/antigravity/scratch/snipers-gate/src/modes/sumo/SumoScene.tsx#L988-L1034) identified five root causes behind the reported camera snap, ceiling clip, and jank:

1. **Binary Underpass Cliff + Stiff Symmetric Lerp (`CrownScene.tsx:1401-1430`) — THE EXIT SNAP:**
   - `activeCeil = Math.min(ceilAtPlayer, ceilAtCam)` drops instantaneously from `99` to `2.15` under `throne-dais` (`±3.8m`) and `rampart-*` (`±14.6..17.5m`), hard-clamping `armDist` (`5.4 → 3.1m`) and `camY` (`3.11..5.8m → 1.87m`).
   - On the exact frame both points clear the slab footprint, `activeCeil` jumps back to `99`, instantaneously restoring `armDist = 5.4m` and `camY = 3.11..5.8m`.
   - `camera.position.lerp(_camDesired, 1 - Math.exp(-14 * dt))` uses a symmetric, stiff `lambda = 14` (`90%` in `164ms`), violently whipping the camera backward and upward (*"çıkınca birden kameran tak yukarı doğru dönüyor"*).
2. **Endpoint-Only Ceiling Check Misses Mid-Arm Geometry:**
   - Only `pivot` and `testCam` are checked. Mid-arm pillars (`CASTLE_PILLARS`), solid Tier-1 blocks (`garden-*`, `crate-*`), ramp undersides (`RAMPS`), and overhanging deck edges (`PLATFORMS` slabs `bottomY..topY`) are never swept — causing camera clipping through columns and stone decks.
   - `getCeilingHeightAt(testCamX, testCamZ, local.y)` tests against the player's feet `local.y` instead of the camera ray's `y`, causing false triggers when the player is lower than the camera and missed ceilings on ramps (`y > 1.65m`).
3. **No Camera Sphere Radius (Grazing-Angle Near-Plane Clip):**
   - Outer wall clamping subtracts `0.4m` along the ray (`tx - 0.4`), not perpendicularly. At shallow wall angles, perpendicular clearance drops below the camera's near plane, clipping into perimeter walls.
4. **Cartesian Position Lerp Causes Arc-Cutting:**
   - Lerping `camera.position` in Cartesian space during fast 180° turns pulls the camera chord straight through the player's head and blurs asymmetric arm damping.
5. **Input Duplication & Pointer-Lock Spike Risk:**
   - Mouse/pointer-lock/drag handlers and sensitivity math are duplicated across `CrownScene.tsx` and `SumoScene.tsx`, lack per-frame delta spike clamping (Chromium/Windows pointer-lock first-frame spike bug), and have inconsistent pitch clamps (`[0.04, 0.88]` vs `[0.04, 0.92]`) that disallow looking slightly up at Tier-3 sky-bridges or airborne knockbacks.

---

## 2. Architecture Overview

`src/game/tpsCamera.ts` implements a **zero-allocation, spherical-space Spring-Arm Camera Rig** inspired by *Super Mario Odyssey*, *Fortnite*, and *Fall Guys*.

```mermaid
flowchart LR
    Input["Unified Look Input\n(PointerLock / RightDrag / Touch)"] --> Rig["TpsCameraRig.update()"]
    Target["Target State\n(x, y, z, dashing, shake)"] --> Rig
    World["TpsColliderWorld\n(Bounds, Platforms, Ramps, Pillars)"] --> Sweep["12-Sample Sphere Sweep\n(R = 0.38m + 3-step bisect)"]
    Rig --> Ceil["Underpass Ceiling Solver\n(Smooth Y-Offset + Arm Target)"]
    Ceil --> Sweep
    Sweep --> Asym["Asymmetric Exp Damping\n(In: 24/18 | Out: 4.2/4.5)"]
    Asym --> Out["THREE.PerspectiveCamera\n(Position + Smooth LookAt)"]
```

### Design Principles
- **Zero Heap Allocations in `update()`:** All internal state lives on the `TpsCameraRig` instance as scalar primitives and pre-allocated `THREE.Vector3` fields. All sweep math uses scalar `number` registers.
- **Spherical-Space Damping (Zero Arc-Cutting):** `smoothPivot`, `currentArmDist`, and `currentCamYOffset` are damped independently before reconstructing final world `camera.position`. Fast 360° orbits stay perfectly circular around the player.
- **Strict Engine Dependency Direction:** `src/game/tpsCamera.ts` imports ONLY `three` and `../controls/inputState`. Mode files (`CrownScene.tsx`, `SumoScene.tsx`) construct a static `TpsColliderWorld` descriptor once and pass it into the rig.

---

## 3. Exact Mathematical Algorithm

### 3.1 Unified Input Consumption (`applyLookInput`)
Per frame (`dt` clamped to `<= 0.05s`):
1. Read `inputState.lookDeltaX`, `inputState.lookDeltaY` and immediately zero both.
2. **Pointer-Lock Spike Guard:** Clamp each raw delta to `[-120, +120]` pixels before scaling (eliminates Chrome/Edge Windows pointer-lock first-frame `±400px` jump).
3. Apply sensitivity:
   ```ts
   const sens = config.baseSensitivity * userSensitivity; // baseSensitivity = 0.0048
   this.yaw -= clampedDX * sens;
   this.pitch = clamp(
     this.pitch + clampedDY * sens * config.pitchSensScale, // pitchSensScale = 0.85
     config.minPitch, // -0.08 rad (~ -4.6 deg, lets player look up at Tier 3 / air)
     config.maxPitch  // +0.82 rad (~ +47.0 deg, prevents steep floor-clipping)
   );
   ```
4. **Unified Pointer Event Helper (`attachTpsPointerControls`):**
   - Pointer-lock `mousemove`: `inputState.lookDeltaX += e.movementX; inputState.lookDeltaY += e.movementY;`
   - Right-drag `mousemove` (when unlocked): `inputState.lookDeltaX += dx * 1.4; inputState.lookDeltaY += dy * 1.4;`
   - Mobile right-screen touch swipe: continues writing directly to `inputState.lookDeltaX / lookDeltaY` with zero conflict.

### 3.2 Smooth Pivot Tracking
Prevents stairs, ramp seams, and micro-bounces from jittering the camera:
- Clamp target Y with optional `config.minPivotY` (Sumo uses `-1.2` so falling off the Dohyo keeps the arena framed).
- Target pivot: `(targetX, Math.max(minPivotY, targetY) + config.pivotHeight, targetZ)`.
- Exponential damping:
  - XZ: `lambdaPivotXZ = 22.0` (`aXZ = 1 - Math.exp(-22.0 * dt)`)
  - Y: `lambdaPivotY = 14.0` (`aY = 1 - Math.exp(-14.0 * dt)`)
- On first frame (`!initialized`) or after `rig.snap(...)`, set `smoothPivot` and `smoothLook` directly with zero lerp lag.

### 3.3 Underpass Ceiling Detection & Vertical Compression (No Claustrophobic Slam)
Before sweeping the ray, evaluate whether the player or ideal horizontal camera corridor sits beneath an overhead slab (`bottomY > 0.2`, e.g., Throne Dais `2.15m`, Ramparts `2.15m`, Sky-Bridges `4.95m`):

1. **Corridor Ceiling Probe (4 horizontal samples along `t = 0.0, 0.35, 0.70, 1.0` of `desiredArmDist`):**
   - For each sample `(hx, hz)` along horizontal orbit direction `(sin(yaw), cos(yaw))`:
     - Find lowest `p.bottomY` across `world.platforms` where `p.bottomY > 0.2`, `(hx, hz)` is inside `[p.minX - R, p.maxX + R] × [p.minZ - R, p.maxZ + R]`, AND `p.bottomY >= smoothPivotY - 0.15` (so standing *on top* of the dais at `y = 2.6` never triggers its own `bottomY = 2.15`!).
   - Let `corridorCeilY` be the minimum across the 4 samples (or `Infinity` if open sky).

2. **Compute `targetCamYOffset` and `ceilingArmCap`:**
   - Ideal unconstrained camera Y at `desiredArmDist`:
     $$y_{\text{ideal}} = \text{pivotY} + \sin(\text{pitch}) \cdot d_{\text{desired}} + \text{config.defaultYOffset}$$
   - Safe ceiling Y with sphere radius `R = 0.38m`:
     $$y_{\text{ceilSafe}} = \text{corridorCeilY} - R$$
   - If `y_ideal > y_ceilSafe` (overhead deck would clip the ideal orbit):
     - Compute the exact negative vertical offset needed so the camera ducks cleanly under the archway instead of slamming to `1.35m` behind the player's head:
       $$\text{targetCamYOffset} = \max\Big(\text{config.minYOffset},\; y_{\text{ceilSafe}} - (\text{pivotY} + \sin(\text{pitch}) \cdot d_{\text{underpass}})\Big)$$
       where `d_underpass = Math.min(desiredArmDist, config.underpassArmDist)` (`3.25m` in Crown) and `config.minYOffset = -1.6m`.
     - Set `ceilingArmCap = d_underpass`.
   - Else (open sky):
     - `targetCamYOffset = config.defaultYOffset` (`+0.35m` Crown, `+0.45m` Sumo).
     - `ceilingArmCap = desiredArmDist`.

3. **Asymmetric Damping of `currentCamYOffset`:**
   - **Entering / Ducking (`targetCamYOffset < currentCamYOffset`):**
     $$\lambda_{Y,\text{in}} = 18.0 \quad (\text{90\% in } 128\text{ms})$$
   - **Exiting / Rising (`targetCamYOffset > currentCamYOffset`):**
     $$\lambda_{Y,\text{out}} = 4.5 \quad (\text{87\% in } 0.45\text{s — silky, zero snap!})$$

### 3.4 Multi-Sample Sphere-Sweep Spring Arm (`R = 0.38m`, 12 Samples + 3-Step Bisect)
Using the damped `currentCamYOffset` and `maxDist = ceilingArmCap`, construct the candidate ray from `P = (pivotX, pivotY, pivotZ)` to `Q`:
```ts
const idealX = pivotX + sinYaw * cosPitch * maxDist;
const idealY = pivotY + sinPitch * maxDist + this.currentCamYOffset;
const idealZ = pivotZ + cosYaw * cosPitch * maxDist;
```
Define `isSphereObstructed(x, y, z, R, world)`:
1. **Outer Rectangular Bounds** (if `world.boundsHalfX / Z` set):
   - Obstructed if `|x| > boundsHalfX - R` or `|z| > boundsHalfZ - R`.
2. **Outer Cylinder Bound** (if `world.boundsRadius` set, e.g., Sumo stadium `25.5m`):
   - Obstructed if `x*x + z*z > (boundsRadius - R)^2`.
3. **Pillars (`world.pillars`):**
   - For each pillar `(px, pz, pr, minY, maxY)`:
     - If `y + R < (minY ?? -999)` or `y - R > (maxY ?? 999)` continue.
     - Let `rr = pr + R`; obstructed if `(x - px)^2 + (z - pz)^2 < rr * rr`.
4. **Platforms — Solid Blocks AND Overhead Slabs (`world.platforms`):**
   - For each box `p`:
     - Inflate all 6 faces by `R = 0.38m`:
       `x >= p.minX - R && x <= p.maxX + R && z >= p.minZ - R && z <= p.maxZ + R && y >= p.bottomY - R && y <= p.topY + R`.
     - This single unified inflated-AABB test handles BOTH solid Tier-1 blocks (`bottomY = 0`) AND elevated Tier-2/Tier-3 deck slabs (`bottomY = 2.15..2.6`, `4.95..5.4`) identically!
5. **Walkable Ramps (`world.ramps`):**
   - For each ramp `r`:
     - If `x >= r.minX - R && x <= r.maxX + R && z >= r.minZ - R && z <= r.maxZ + R`:
       - Evaluate `rampTopY = evalRampY(r, clamp(x, r.minX, r.maxX), clamp(z, r.minZ, r.maxZ))`.
       - Obstructed if `y >= r.lowY - R && y <= rampTopY + R` (solid ramp volume beneath slope).

**Sweep Execution (`sweepSamples = 12`):**
1. March `i = 1 .. 12`, `t = i / 12` along `P → Q`:
   - Evaluate `(sx, sy, sz) = P + (Q - P) * t`.
   - At the first `i` where `isSphereObstructed(sx, sy, sz, R, world)` is `true`:
     - Run **3 binary-search refinement iterations** between `lo = (i - 1) / 12` and `hi = i / 12` to locate the exact contact fraction `tHit` to within `1 / 96` of arm length (~`5.6cm` precision, 15 total checks worst case).
     - Set `hitDist = Math.max(config.minArmDist, lo * maxDist)`.
     - Break.
2. If no sample hit, `hitDist = maxDist`.

### 3.5 Asymmetric Arm Damping + Anti-Clip Penetration Guard
1. **Asymmetric Exponential Damping:**
   ```ts
   const lambdaArm = hitDist < this.currentArmDist
     ? config.armPullInLambda   // 24.0 (fast pull-in: 90% in 96ms)
     : config.armPullOutLambda; // 4.2  (silky pull-out: 85% in 0.45s)
   this.currentArmDist += (hitDist - this.currentArmDist) * (1 - Math.exp(-lambdaArm * dt));
   ```
2. **Hard Penetration Guard (Zero-Clip Guarantee):**
   - If the player dashes backward into a wall or pillar at 20 m/s, `lambda = 24` might lag by 1–2 frames (`~0.15m`).
   - Clamp: `if (this.currentArmDist > hitDist + 0.08) this.currentArmDist = hitDist + 0.08;` (only when obstructed, never affects pull-out!).
   - Because `R = 0.38m` and camera near plane is `0.1..0.15m`, a max `0.08m` soft cushion still leaves `>= 0.30m` physical clearance to the wall/slab!

### 3.6 Final Position, Floor Clearance, Ceiling Safety & Smooth LookAt
1. Reconstruct damped camera position along the ray at `tEff = currentArmDist / Math.max(0.001, maxDist)`:
   ```ts
   let camX = pivotX + sinYaw * cosPitch * this.currentArmDist;
   let camY = pivotY + sinPitch * this.currentArmDist + this.currentCamYOffset;
   let camZ = pivotZ + cosYaw * cosPitch * this.currentArmDist;
   ```
2. **Floor Clearance:**
   - If `world.getFloorY` is provided:
     `const floorY = world.getFloorY(camX, camZ, camY);`
     `camY = Math.max(camY, floorY + config.floorClearance);` (`floorClearance = 0.42m`)
3. **Final Ceiling Hard Guard:**
   - If `corridorCeilY < Infinity`:
     `camY = Math.min(camY, corridorCeilY - config.cameraRadius);` (guarantees zero ceiling clip even during fast jump-under-dais transitions).
4. **Camera Shake (Post-Clamp Offset):**
   - Add damped random trauma `(sx, sy)` scaled by `shakeIntensity` directly to `camera.position` (never stored in rig state so shake doesn't feed back into sweep).
5. **Smooth LookAt:**
   - Forward look lead:
     ```ts
     const lookX = pivotX - sinYaw * config.forwardLead;
     const lookY = pivotY;
     const lookZ = pivotZ - cosYaw * config.forwardLead;
     ```
   - Damp `smoothLook` with `lambdaLook = 16.0`, then call `camera.lookAt(this.smoothLook)`.

---

## 4. TypeScript Public API (`src/game/tpsCamera.ts`)

```ts
import * as THREE from 'three';

/** Axis-aligned platform or overhead deck slab (matches Crown's PlatformBox). */
export interface TpsBoxCollider {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly topY: number;
  readonly bottomY: number; // <= 0.2: solid ground block; > 0.2: elevated overhead slab
}

/** Walkable ramp prism (matches Crown's RampSlab). */
export interface TpsRampCollider {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly axis: 'x' | 'z';
  readonly lowCoord: number;
  readonly highCoord: number;
  readonly lowY: number;
  readonly highY: number;
}

/** Vertical cylindrical pillar (matches Crown's PillarDef). */
export interface TpsPillarCollider {
  readonly x: number;
  readonly z: number;
  readonly r: number;
  readonly minY?: number;
  readonly maxY?: number;
}

/** Static, zero-allocation collision descriptor for an arena. */
export interface TpsColliderWorld {
  readonly boundsHalfX?: number;
  readonly boundsHalfZ?: number;
  readonly boundsRadius?: number; // Optional circular stadium boundary (Sumo)
  readonly platforms?: readonly TpsBoxCollider[];
  readonly ramps?: readonly TpsRampCollider[];
  readonly pillars?: readonly TpsPillarCollider[];
  readonly getFloorY?: (x: number, z: number, refY: number) => number;
}

export interface TpsCameraConfig {
  /** Base horizontal orbit distance (m). */
  baseArmDist: number;
  /** Orbit distance during dash/boost (m). */
  dashArmDist: number;
  /** Minimum arm distance when tightly obstructed (m). */
  minArmDist: number;
  /** Comfortable arm distance while under an overhead deck (m). */
  underpassArmDist: number;
  /** Height above target feet for the orbit pivot (m). */
  pivotHeight: number;
  /** Optional minimum world Y for pivot (prevents diving into void in Sumo). */
  minPivotY: number;
  /** Vertical offset above spherical orbit in open sky (m). */
  defaultYOffset: number;
  /** Maximum downward vertical compression in low underpasses (m). */
  minYOffset: number;
  /** Forward look-ahead distance past player along camera heading (m). */
  forwardLead: number;
  /** Camera sphere-sweep collision radius (m). Default: 0.38. */
  cameraRadius: number;
  /** Minimum clearance above floor surfaces (m). Default: 0.42. */
  floorClearance: number;
  /** Number of primary samples along pivot->ideal ray. Default: 12. */
  sweepSamples: number;
  /** Pitch clamp bounds in radians. Default: [-0.08, 0.82]. */
  minPitch: number;
  maxPitch: number;
  /** Base mouse/touch look sensitivity & pitch multiplier. */
  baseSensitivity: number;
  pitchSensScale: number;
  /** Asymmetric spring-arm damping rates (1/s). */
  armPullInLambda: number;   // 24.0
  armPullOutLambda: number;  // 4.2
  yOffsetInLambda: number;   // 18.0
  yOffsetOutLambda: number;  // 4.5
  pivotXZLambda: number;     // 22.0
  pivotYLambda: number;      // 14.0
  lookLambda: number;        // 16.0
  dashDistLambda: number;    // 7.0
}

export interface TpsUpdateParams {
  dt: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  isDashing?: boolean;
  shakeIntensity?: number;
  userSensitivity?: number;
  world?: TpsColliderWorld;
}

export const CROWN_CAMERA_CONFIG: TpsCameraConfig = {
  baseArmDist: 5.4,
  dashArmDist: 6.0,
  minArmDist: 1.35,
  underpassArmDist: 3.25,
  pivotHeight: 1.48,
  minPivotY: -2.0,
  defaultYOffset: 0.35,
  minYOffset: -1.6,
  forwardLead: 0.9,
  cameraRadius: 0.38,
  floorClearance: 0.42,
  sweepSamples: 12,
  minPitch: -0.08,
  maxPitch: 0.82,
  baseSensitivity: 0.0048,
  pitchSensScale: 0.85,
  armPullInLambda: 24.0,
  armPullOutLambda: 4.2,
  yOffsetInLambda: 18.0,
  yOffsetOutLambda: 4.5,
  pivotXZLambda: 22.0,
  pivotYLambda: 14.0,
  lookLambda: 16.0,
  dashDistLambda: 7.0,
};

export const SUMO_CAMERA_CONFIG: TpsCameraConfig = {
  ...CROWN_CAMERA_CONFIG,
  baseArmDist: 6.1,
  dashArmDist: 6.8,
  minArmDist: 1.6,
  underpassArmDist: 6.1,
  pivotHeight: 1.55,
  minPivotY: -1.2,
  defaultYOffset: 0.45,
  forwardLead: 1.1,
};

/**
 * Shared, zero-allocation AAA Third-Person Spring-Arm Camera Rig.
 * Not thread-safe (designed for single-threaded R3F useFrame loop).
 *
 * @example
 * const rig = new TpsCameraRig(CROWN_CAMERA_CONFIG, 0, 0.24);
 * // On match start:
 * rig.snap(0, 0, 8.0, 0, 0.24, camera);
 * // Inside useFrame:
 * rig.update(camera, { dt, targetX: local.x, targetY: local.y, targetZ: local.z, world: CROWN_WORLD });
 */
export class TpsCameraRig {
  public yaw: number;
  public pitch: number;
  public readonly config: TpsCameraConfig;

  // Damped internal rig state (scalar primitives — zero per-frame allocations)
  private initialized = false;
  private currentArmDist: number;
  private desiredBaseDist: number;
  private currentCamYOffset: number;
  private pivotX = 0;
  private pivotY = 0;
  private pivotZ = 0;
  private readonly smoothLook = new THREE.Vector3();

  constructor(config: TpsCameraConfig, initialYaw = 0, initialPitch = 0.24);

  /** Immediately teleports rig state & camera (use on match/round reset). */
  public snap(
    targetX: number,
    targetY: number,
    targetZ: number,
    yaw: number,
    pitch: number,
    camera?: THREE.Camera,
    world?: TpsColliderWorld
  ): void;

  /** Consumes inputState.lookDeltaX/Y with spike guard and updates yaw/pitch. */
  public consumeLookInput(userSensitivity?: number): void;

  /** Advances spring-arm sweep, asymmetric damping, and writes camera.position + lookAt. */
  public update(camera: THREE.Camera, params: TpsUpdateParams): void;
}
```

---

## 5. Integration Plan (Crown & Sumo)

1. **`CrownScene.tsx`:**
   - Define module-level static `CROWN_CAMERA_WORLD: TpsColliderWorld = { boundsHalfX: COURTYARD_HALF, boundsHalfZ: COURTYARD_HALF, platforms: PLATFORMS, ramps: RAMPS, pillars: CASTLE_PILLARS, getFloorY: getFloorHeightAt }` (zero allocation).
   - Replace `camYawRef`, `camPitchRef`, `camInitRef`, `_camDesired`, `_fwdLook`, `_smoothLook`, and lines `1373–1434` with `const camRigRef = useRef(() => new TpsCameraRig(CROWN_CAMERA_CONFIG, 0, 0.24))`.
   - Movement heading reads `camRigRef.current.yaw` directly.
   - Match reset calls `camRigRef.current.snap(0, 0, 8.0, 0, 0.24, camera, CROWN_CAMERA_WORLD)`.
2. **`SumoScene.tsx`:**
   - Define module-level static `SUMO_CAMERA_WORLD: TpsColliderWorld = { boundsRadius: 25.5 }`.
   - Replace `camYawRef`, `camPitchRef`, `camInitRef`, `_camTarget`, `_camDesired`, `_fwdLook`, `_smoothLook`, and both camera blocks (countdown lines `405–427` and live play lines `989–1021`) with `TpsCameraRig(SUMO_CAMERA_CONFIG, 0, 0.28)`.
   - Eliminated spectate mode (lines `1022–1033`) remains untouched, using its own `_spectateCenter` lerp.

---

## 6. Performance Budget & Verification Plan

- **Per-Frame Cost:** 12 samples (+ up to 3 bisect) × (22 platforms + 8 ramps + 8 pillars) = worst-case `~570` scalar comparisons (`< 0.06 ms/frame` on mobile JS engines, `0 B` heap allocated).
- **Automated Unit Tests (recommended in `tests/tpsCamera.test.ts`):**
  1. **Underpass Exit Smoothness:** Place target under `throne-dais` (`x=0, y=0, z=0`, `bottomY=2.15`), stabilize for 60 frames, move target out to `z=5.0` at `60Hz`: assert `max(|camY[t] - camY[t-1]|) < 0.08m` per frame and `90%` recovery takes `~0.45–0.65s` (no snap!).
  2. **Zero Ceiling Clip:** Under `throne-dais` (`bottomY=2.15`) at `pitch = 0.75 rad`, assert `camera.position.y <= 2.15 - 0.38 = 1.77m` on every frame.
  3. **Pillar & Wall Grazing Clearance:** Orbit 360° next to a pillar (`r=0.52`) and outer wall (`±17.6m`): assert signed distance to every obstacle `>= 0.30m` on every frame.
  4. **Pointer-Lock Spike Rejection:** Inject `lookDeltaX = 500`, assert single-frame yaw delta is capped at `120 * 0.0048 = 0.576 rad`.
- **Live Browser Verification:** Walk under the Throne Dais and Perimeter Ramparts, orbit 360° against columns and walls, exit the underpass while sprinting/dashing, and verify smooth silky pull-out with zero clipping or upward snap.
