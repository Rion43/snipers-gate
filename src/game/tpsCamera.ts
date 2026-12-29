import * as THREE from 'three';

export interface TpsSolidBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  bottomY: number;
  topY: number;
}

export interface TpsPillar {
  x: number;
  z: number;
  r: number;
  minY?: number;
  maxY?: number;
}

export interface TpsColliderWorld {
  wallHalfSize?: number; // square outer arena walls (±wallHalfSize)
  pillars?: TpsPillar[];
  boxes?: TpsSolidBox[];
  getFloorHeightAt?: (x: number, z: number, currentY: number) => number;
  getCeilingHeightAt?: (x: number, z: number, currentY: number) => number;
}

export interface TpsCameraConfig {
  baseArmDist: number;
  dashArmDist: number;
  minArmDist: number;
  underpassArmDist: number;
  pivotHeight: number;
  baseYOffset: number;
  lookAheadDist: number;
  sphereRadius: number;
  floorClearance: number;
  minPitch: number;
  maxPitch: number;
  pullInLambda: number;
  pullOutLambda: number;
  duckInLambda: number;
  riseOutLambda: number;
  pivotLambdaXZ: number;
  pivotLambdaY: number;
  lookLambda: number;
}

export const CROWN_CAMERA_CONFIG: TpsCameraConfig = {
  baseArmDist: 5.5,
  dashArmDist: 6.1,
  minArmDist: 1.45,
  underpassArmDist: 3.15,
  pivotHeight: 1.48,
  baseYOffset: 0.36,
  lookAheadDist: 0.95,
  sphereRadius: 0.38,
  floorClearance: 0.42,
  minPitch: -0.08,
  maxPitch: 0.82,
  pullInLambda: 24.0,
  pullOutLambda: 4.2,
  duckInLambda: 18.0,
  riseOutLambda: 4.5,
  pivotLambdaXZ: 22.0,
  pivotLambdaY: 14.0,
  lookLambda: 16.0,
};

export const SUMO_CAMERA_CONFIG: TpsCameraConfig = {
  baseArmDist: 6.1,
  dashArmDist: 6.8,
  minArmDist: 1.8,
  underpassArmDist: 4.5,
  pivotHeight: 1.55,
  baseYOffset: 0.45,
  lookAheadDist: 1.1,
  sphereRadius: 0.38,
  floorClearance: 0.45,
  minPitch: 0.04,
  maxPitch: 0.88,
  pullInLambda: 22.0,
  pullOutLambda: 4.5,
  duckInLambda: 16.0,
  riseOutLambda: 4.5,
  pivotLambdaXZ: 20.0,
  pivotLambdaY: 14.0,
  lookLambda: 15.0,
};

/**
 * Zero-Allocation Commercial-Grade AAA Third-Person Spring-Arm Camera Rig.
 * - Damps pivot, arm distance, and vertical ceiling offset in SPHERICAL coordinates (zero 180° arc-cutting!)
 * - 12-sample sphere-sweep + 3-step binary bisection against walls, pillars, overhead decks, and solid blocks
 * - Asymmetric exponential damping: fast pull-in (lambda 24) on obstruction, silky slow ease-out (lambda 4.2) on clearance
 * - Smooth underpass ceiling compression: glides cleanly under low roofs & eases out gently on exit with ZERO snap!
 */
export class TpsCameraRig {
  public yaw = 0;
  public pitch = 0.25;

  private initialized = false;
  private currentArmDist = 5.5;
  private currentYOffset = 0.36;
  private smoothPivot = new THREE.Vector3();
  private smoothLook = new THREE.Vector3();
  private targetLook = new THREE.Vector3();

  private config: TpsCameraConfig;

  constructor(config: TpsCameraConfig) {
    this.config = config;
    this.currentArmDist = config.baseArmDist;
    this.currentYOffset = config.baseYOffset;
  }

  public reset(x: number, y: number, z: number, yaw = 0, pitch = 0.25) {
    this.yaw = yaw;
    this.pitch = THREE.MathUtils.clamp(pitch, this.config.minPitch, this.config.maxPitch);
    this.currentArmDist = this.config.baseArmDist;
    this.currentYOffset = this.config.baseYOffset;
    this.smoothPivot.set(x, y + this.config.pivotHeight, z);
    this.smoothLook.set(
      x - Math.sin(yaw) * this.config.lookAheadDist,
      y + this.config.pivotHeight,
      z - Math.cos(yaw) * this.config.lookAheadDist
    );
    this.initialized = true;
  }

  public applyLookDelta(dx: number, dy: number, sensitivity: number) {
    if (dx === 0 && dy === 0) return;
    // Reject sudden pointer-lock / touch focus spikes (> 120px in a single frame)
    const cx = Math.max(-120, Math.min(120, dx));
    const cy = Math.max(-120, Math.min(120, dy));
    const sens = 0.0046 * sensitivity;
    this.yaw -= cx * sens;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + cy * sens * 0.82,
      this.config.minPitch,
      this.config.maxPitch
    );
  }

  private isSphereObstructed(x: number, y: number, z: number, world?: TpsColliderWorld): boolean {
    if (!world) return false;
    const r = this.config.sphereRadius;

    if (world.wallHalfSize !== undefined) {
      const limit = world.wallHalfSize - r;
      if (Math.abs(x) > limit || Math.abs(z) > limit) return true;
    }

    if (world.pillars) {
      for (let i = 0; i < world.pillars.length; i++) {
        const p = world.pillars[i];
        if (p.minY !== undefined && y + r < p.minY) continue;
        if (p.maxY !== undefined && y - r > p.maxY) continue;
        const dx = x - p.x;
        const dz = z - p.z;
        const sumR = p.r + r;
        if (dx * dx + dz * dz < sumR * sumR) return true;
      }
    }

    if (world.boxes) {
      for (let i = 0; i < world.boxes.length; i++) {
        const b = world.boxes[i];
        if (
          x + r > b.minX &&
          x - r < b.maxX &&
          z + r > b.minZ &&
          z - r < b.maxZ &&
          y + r > b.bottomY &&
          y - r < b.topY
        ) {
          return true;
        }
      }
    }

    return false;
  }

  private sweepArm(
    px: number,
    py: number,
    pz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    world?: TpsColliderWorld
  ): number {
    if (!world) return maxDist;
    const SAMPLES = 12;
    let prevT = 0;
    for (let i = 1; i <= SAMPLES; i++) {
      const t = (i / SAMPLES) * maxDist;
      const sx = px + dx * t;
      const sy = py + dy * t;
      const sz = pz + dz * t;
      if (this.isSphereObstructed(sx, sy, sz, world)) {
        // 3-step binary bisection for ~5cm precision without jitter!
        let lo = prevT;
        let hi = t;
        for (let b = 0; b < 3; b++) {
          const mid = (lo + hi) * 0.5;
          if (this.isSphereObstructed(px + dx * mid, py + dy * mid, pz + dz * mid, world)) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        return Math.max(this.config.minArmDist, lo - 0.08);
      }
      prevT = t;
    }
    return maxDist;
  }

  public update(
    camera: THREE.Camera,
    targetX: number,
    targetY: number,
    targetZ: number,
    dt: number,
    opts: {
      isDashing?: boolean;
      shake?: number;
      world?: TpsColliderWorld;
    } = {}
  ) {
    const cfg = this.config;
    const pivotGoalY = Math.max(-1.2, targetY) + cfg.pivotHeight;

    if (!this.initialized) {
      this.reset(targetX, targetY, targetZ, this.yaw, this.pitch);
    }

    // 1. Smoothly damp spherical pivot (eliminates vertical step jitter on ramps/stairs)
    const dXZ = 1 - Math.exp(-cfg.pivotLambdaXZ * dt);
    const dY = 1 - Math.exp(-cfg.pivotLambdaY * dt);
    this.smoothPivot.x += (targetX - this.smoothPivot.x) * dXZ;
    this.smoothPivot.z += (targetZ - this.smoothPivot.z) * dXZ;
    this.smoothPivot.y += (pivotGoalY - this.smoothPivot.y) * dY;

    const px = this.smoothPivot.x;
    const py = this.smoothPivot.y;
    const pz = this.smoothPivot.z;

    // 2. Unit spherical orbit ray from pivot toward camera
    const cosP = Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw) * cosP;
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * cosP;

    let desiredDist = opts.isDashing ? cfg.dashArmDist : cfg.baseArmDist;
    let desiredYOff = cfg.baseYOffset;

    // 3. Underpass Corridor Probe (4 samples along arm) — smoothly lowers Y & shortens arm under roofs!
    if (opts.world?.getCeilingHeightAt) {
      let lowestCeil = 99;
      for (let s = 0; s <= 3; s++) {
        const frac = (s / 3) * desiredDist;
        const c = opts.world.getCeilingHeightAt(px + dirX * frac, pz + dirZ * frac, targetY);
        if (c < lowestCeil) lowestCeil = c;
      }
      if (lowestCeil < 50) {
        const idealCamY = py + dirY * desiredDist + desiredYOff;
        const maxSafeY = lowestCeil - cfg.sphereRadius;
        if (idealCamY > maxSafeY) {
          desiredDist = Math.min(desiredDist, cfg.underpassArmDist);
          const newIdealY = py + dirY * desiredDist;
          desiredYOff = Math.max(-1.6, Math.min(desiredYOff, maxSafeY - newIdealY));
        }
      }
    }

    // 4. Asymmetric Damping on vertical offset (fast duck-in under ceiling, silky slow rise-out on exit!)
    const yLambda = desiredYOff < this.currentYOffset ? cfg.duckInLambda : cfg.riseOutLambda;
    this.currentYOffset += (desiredYOff - this.currentYOffset) * (1 - Math.exp(-yLambda * dt));

    // 5. 12-Sample Sphere-Sweep Collision along orbit ray
    const hitDist = this.sweepArm(px, py + this.currentYOffset * 0.5, pz, dirX, dirY, dirZ, desiredDist, opts.world);

    // 6. Asymmetric Damping on Spring-Arm Length (fast pull-in on obstruction, silky ease-out on clearance!)
    const armLambda = hitDist < this.currentArmDist ? cfg.pullInLambda : cfg.pullOutLambda;
    this.currentArmDist += (hitDist - this.currentArmDist) * (1 - Math.exp(-armLambda * dt));

    // Hard penetration guard: never exceed hitDist + 0.08m
    if (this.currentArmDist > hitDist + 0.08) {
      this.currentArmDist = hitDist + 0.08;
    }

    // 7. Compute Final Camera World Position + Floor Clearance + Micro Shake
    const shake = opts.shake || 0;
    const sx = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.48 : 0;
    const sy = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.38 : 0;

    const camX = px + dirX * this.currentArmDist + sx;
    const camZ = pz + dirZ * this.currentArmDist;
    let camY = py + dirY * this.currentArmDist + this.currentYOffset + sy;

    if (opts.world?.getFloorHeightAt) {
      // Query floor using the player's targetY (NOT camY!) so walking under roofs/overpasses NEVER snaps camera onto the ceiling!
      const floorAtCam = opts.world.getFloorHeightAt(camX, camZ, targetY);
      if (camY < floorAtCam + cfg.floorClearance) {
        camY = floorAtCam + cfg.floorClearance;
      }
    }

    camera.position.set(camX, camY, camZ);

    // 8. Smooth Forward LookAt Target
    this.targetLook.set(
      px - Math.sin(this.yaw) * cfg.lookAheadDist,
      py + Math.min(0, this.currentYOffset * 0.35),
      pz - Math.cos(this.yaw) * cfg.lookAheadDist
    );
    this.smoothLook.lerp(this.targetLook, 1 - Math.exp(-cfg.lookLambda * dt));
    camera.lookAt(this.smoothLook);
  }
}
