import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  getMapBounds,
  getMapWaypoints,
  findBlockingAABB,
  getObstacleAABBs,
  resolveObstacleCollisions,
} from './mapData';
import { Stance, useGameStore } from '../store/gameStore';
import { RunnerAvatar } from './RunnerAvatar';
import { soundEngine } from '../audio/soundEngine';

interface BotBrain {
  corridor: 'left' | 'mid' | 'right';
  wpIndex: number;
  pauseTimer: number;
  pos: THREE.Vector3;
  lastCheckPos: THREE.Vector3;
  stuckTimer: number;
  evadeTimer: number;
  evadeDirX: number;
  yaw: number;
  stance: Stance;
  speed: number;
}

const BOT_RADIUS = 0.46;
const BOT_MIN_SEP = 0.85;

export const RunnerAI: React.FC = () => {
  const runners = useGameStore((s) => s.runners);
  const matchId = useGameStore((s) => s.matchId);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const botList = useMemo(
    () => Object.values(runners).filter((r) => r.isBot),
    [runners]
  );

  const brainsRef = useRef<Record<string, BotBrain>>({});
  const groupRefs = useRef<Record<string, THREE.Group | null>>({});
  const syncTimerRef = useRef(0);

  // CRITICAL: Reset AI brains cleanly on every new match or map change so Match 2+ bots never skip cover!
  React.useEffect(() => {
    brainsRef.current = {};
  }, [matchId, selectedMap]);

  useFrame((_, rawDelta) => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing' && store.phase !== 'slowmo') return;
    if (store.freezeTimer > 0) return;
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;
    const nowMs = performance.now();

    const mapId = store.selectedMap;
    const bounds = getMapBounds(mapId);
    const waypointsMap = getMapWaypoints(mapId);
    const aabbs = getObstacleAABBs(store.crates, mapId, store.popupBoxes);
    const laserEnd = new THREE.Vector3(...store.sniperLaserEnd);
    const corridors: ('left' | 'mid' | 'right')[] = ['left', 'mid', 'right'];

    syncTimerRef.current += dt;
    const shouldSyncStore = syncTimerRef.current >= 0.12;
    if (shouldSyncStore) syncTimerRef.current = 0;

    const aliveBrains: BotBrain[] = [];

    let idx = 0;
    for (const r of Object.values(store.runners)) {
      if (!r.isBot) continue;
      idx++;

      let brain = brainsRef.current[r.id];
      if (!brain) {
        brain = {
          corridor: corridors[idx % 3],
          wpIndex: 0,
          pauseTimer: 0.25 + (idx % 4) * 0.2,
          pos: new THREE.Vector3(r.position[0], 0, r.position[2]),
          lastCheckPos: new THREE.Vector3(r.position[0], 0, r.position[2]),
          stuckTimer: 0,
          evadeTimer: 0,
          evadeDirX: idx % 2 === 0 ? 1 : -1,
          yaw: Math.PI,
          stance: 'stand',
          speed: 0,
        };
        brainsRef.current[r.id] = brain;
      } else {
        // Only treat large external Chaos Mode Swap / Shockwave displacements (> 2.2m) as teleport overrides
        // (avoids rubber-banding bots backward during normal 0.12s store sync intervals!)
        const extDist = Math.hypot(r.position[0] - brain.pos.x, r.position[2] - brain.pos.z);
        if (extDist > 2.2) {
          brain.pos.set(r.position[0], 0, r.position[2]);
          brain.lastCheckPos.copy(brain.pos);
          brain.pauseTimer = 0;
        }
      }

      const grp = groupRefs.current[r.id];
      const botFrozen = Boolean(r.frozenUntil && r.frozenUntil > nowMs);
      if (!r.alive || r.escaped || botFrozen) {
        brain.speed = 0;
        if (grp) {
          grp.position.set(brain.pos.x, 0, brain.pos.z);
        }
        continue;
      }

      aliveBrains.push(brain);

      const wps = waypointsMap[brain.corridor];
      const wp = wps[Math.min(brain.wpIndex, wps.length - 1)];
      const targetX = wp.pos[0];
      const targetZ = wp.pos[2];

      const distToLaser = Math.hypot(brain.pos.x - laserEnd.x, brain.pos.z - laserEnd.z);
      const underThreat = store.sniperLaserVisible && distToLaser < 6.5;

      if (brain.pauseTimer > 0) {
        brain.pauseTimer -= dt;
        // During Thermal X-Ray, moving bots stay exposed; only bots already paused behind cover may crouch/prone!
        brain.stance = underThreat ? 'prone' : 'crouch';
        brain.speed = 0;
        brain.stuckTimer = 0;
        brain.lastCheckPos.copy(brain.pos);
      } else {
        const dxWp = targetX - brain.pos.x;
        const dzWp = targetZ - brain.pos.z;
        const distWp = Math.hypot(dxWp, dzWp);

        const isLastWp = brain.wpIndex >= wps.length - 1;
        if (distWp < 1.35 && !isLastWp) {
          brain.wpIndex++;
          brain.stuckTimer = 0;
          brain.evadeTimer = 0;
          if (wp.pauseBehindCover) {
            brain.pauseTimer = store.alarmActive ? 0.25 : 0.65 + Math.random() * 0.9;
          }
          brain.speed = 0;
        } else {
          let steerX = targetX;
          let steerZ = targetZ;

          // Anti-stuck detector: if bot moved < 0.35m in 0.9s, sidestep cleanly around cover!
          brain.stuckTimer += dt;
          if (brain.stuckTimer >= 0.9) {
            const moved = brain.pos.distanceTo(brain.lastCheckPos);
            brain.lastCheckPos.copy(brain.pos);
            brain.stuckTimer = 0;
            if (moved < 0.35) {
              brain.evadeTimer = 1.1;
              // Prefer stepping toward the open center of the arena if near side walls
              brain.evadeDirX = brain.pos.x < -16 ? 1 : brain.pos.x > 16 ? -1 : -brain.evadeDirX;
              if (distWp < 3.6 && brain.wpIndex < wps.length - 1) {
                brain.wpIndex++;
              }
            }
          }

          if (brain.evadeTimer > 0) {
            brain.evadeTimer -= dt;
            steerX = brain.pos.x + brain.evadeDirX * 4.5;
            steerZ = brain.pos.z - 1.2;
          } else {
            // Smart 2-phase obstacle detour: step SIDEWAYS past near edge first before advancing!
            const blocker = findBlockingAABB(brain.pos.x, brain.pos.z, targetX, targetZ, 0.55, aabbs);
            if (blocker) {
              const clearLeft = blocker.minX - 0.95;
              const clearRight = blocker.maxX + 0.95;
              const goLeft =
                clearLeft > bounds.minX + 0.8 &&
                (clearRight >= bounds.maxX - 0.8 || Math.abs(brain.pos.x - clearLeft) < Math.abs(brain.pos.x - clearRight));
              const edgeX = goLeft ? clearLeft : clearRight;
              // If still horizontally overlapping the wall, move laterally along the NEAR face first!
              if (brain.pos.x > blocker.minX - 0.65 && brain.pos.x < blocker.maxX + 0.65) {
                steerX = edgeX;
                steerZ = brain.pos.z > blocker.maxZ ? blocker.maxZ + 0.95 : blocker.minZ - 0.95;
              } else {
                steerX = edgeX;
                steerZ = blocker.minZ - 0.9;
              }
            }
          }

          let sx = steerX - brain.pos.x;
          let sz = steerZ - brain.pos.z;
          const sLen = Math.hypot(sx, sz);
          if (sLen > 1e-4) {
            sx /= sLen;
            sz /= sLen;
          }

          brain.stance = underThreat ? 'crouch' : wp.crouchZone ? 'crouch' : 'stand';
          const baseSpeed = brain.stance === 'crouch' ? 4.2 : 6.4;
          const woundMult = r.hp === 1 ? 0.55 : 1.0;
          const moveSpeed = baseSpeed * woundMult;

          brain.pos.x += sx * moveSpeed * dt;
          brain.pos.z += sz * moveSpeed * dt;
          brain.pos.y = 0;

          const targetYaw = Math.atan2(sx, sz);
          let diff = targetYaw - brain.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          brain.yaw += diff * Math.min(1, dt * 10);
          brain.speed = moveSpeed;
        }
      }
    }

    // Soft bot-vs-bot separation
    for (let i = 0; i < aliveBrains.length; i++) {
      for (let j = i + 1; j < aliveBrains.length; j++) {
        const a = aliveBrains[i];
        const b = aliveBrains[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 1e-6 && dSq < BOT_MIN_SEP * BOT_MIN_SEP) {
          const d = Math.sqrt(dSq);
          const push = (BOT_MIN_SEP - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.pos.x -= nx * push;
          a.pos.z -= nz * push;
          b.pos.x += nx * push;
          b.pos.z += nz * push;
        }
      }
    }

    // Final hard wall-proof collision pass + sync transforms/store
    for (const r of Object.values(store.runners)) {
      if (!r.isBot) continue;
      const brain = brainsRef.current[r.id];
      const grp = groupRefs.current[r.id];
      if (!brain) continue;

      if (r.alive && !r.escaped) {
        const colPos = { x: brain.pos.x, z: brain.pos.z };
        resolveObstacleCollisions(colPos, BOT_RADIUS, aabbs, mapId);
        brain.pos.x = colPos.x;
        brain.pos.z = colPos.z;
        brain.pos.y = 0;

        if (
          store.phase === 'playing' &&
          store.gateOpenRatio > 0.08 &&
          brain.pos.z <= bounds.safeGateZ + 0.8 &&
          Math.abs(brain.pos.x) <= 4.8
        ) {
          store.escapeRunner(r.id);
          soundEngine.playGateSuccess();
        }
      }

      if (grp) {
        grp.position.set(brain.pos.x, 0, brain.pos.z);
        grp.rotation.y = brain.yaw;
      }

      if (shouldSyncStore) {
        store.updateRunner(r.id, {
          position: [brain.pos.x, 0, brain.pos.z],
          rotationY: brain.yaw,
          stance: brain.stance,
          speed: brain.speed,
        });
      }
    }
  });

  return (
    <group>
      {botList.map((bot) => (
        <group
          key={bot.id}
          ref={(el) => {
            groupRefs.current[bot.id] = el;
          }}
          position={[bot.position[0], 0, bot.position[2]]}
          rotation={[0, bot.rotationY, 0]}
        >
          <RunnerAvatar runner={bot} showThermalSilhouette />
        </group>
      ))}
    </group>
  );
};
