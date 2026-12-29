import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { getMapBounds } from './mapData';
import { useGameStore } from '../store/gameStore';
import { inputState } from '../controls/inputState';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/AudioManager';
import { haptics } from '../controls/haptics';
import { emitParticleBurst } from './ParticleSystem';

// AI Sniper used in Runner Solo mode
export const SniperAI: React.FC = () => {
  const { scene } = useThree();
  const aimPointRef = useRef(new THREE.Vector3(0, 1, 15));
  const lockTimerRef = useRef(0);
  const fireCooldownRef = useRef(1.8);
  const thermalTimerRef = useRef(18);
  const raycasterRef = useRef(new THREE.Raycaster());
  const decoyDistractIdRef = useRef<string | null>(null);
  const decoyDistractUntilRef = useRef(0);

  useFrame(({ clock }, rawDelta) => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing' || store.mode !== 'runner_solo') return;
    if (store.freezeTimer > 0) return;
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;
    const bounds = getMapBounds(store.selectedMap);

    const muzzle = new THREE.Vector3(
      bounds.sniperTowerPos[0],
      bounds.sniperTowerPos[1] - 0.1,
      bounds.sniperTowerPos[2] + 1.8
    );

    // If Flashbanged by Runner Chaos Ability -> Sniper AI loses target & cannot fire for 2.5s!
    if (store.sniperBlindedUntil > performance.now()) {
      lockTimerRef.current = 0;
      store.setSniperLaser([muzzle.x, muzzle.y, muzzle.z], [muzzle.x, muzzle.y - 3, muzzle.z + 6], false);
      return;
    }

    fireCooldownRef.current = Math.max(0, fireCooldownRef.current - dt);
    thermalTimerRef.current -= dt;

    // Periodic AI Thermal Scan (forces player to go Prone!)
    if (thermalTimerRef.current <= 0) {
      thermalTimerRef.current = 25;
      store.triggerThermalScan();
      soundEngine.playThermalPulse();
    }

    // 1. Check if a fresh Decoy is distracting the Sniper AI (capped at 2.6s per decoy — zero infinite stunlock!)
    const nowMs = performance.now();
    const latestDecoy = store.decoys[store.decoys.length - 1];
    let targetPos: THREE.Vector3 | null = null;
    let targetRunnerId: string | null = null;
    let targetCloneId: string | null = null;

    if (latestDecoy && latestDecoy.id !== decoyDistractIdRef.current) {
      decoyDistractIdRef.current = latestDecoy.id;
      decoyDistractUntilRef.current = nowMs + 2600;
    }
    const distractedByDecoy = Boolean(latestDecoy && nowMs < decoyDistractUntilRef.current);

    if (distractedByDecoy && latestDecoy) {
      targetPos = new THREE.Vector3(...latestDecoy.position);
      lockTimerRef.current = 0;
    } else {
      // 1b. Active Shadow Clones can fool & draw AI Sniper fire!
      const liveClone = store.clones.find((c) => c.alive && c.expiresAt > nowMs);
      if (liveClone) {
        targetPos = new THREE.Vector3(liveClone.position[0], 1.25, liveClone.position[2]);
        targetCloneId = liveClone.id;
      } else {
      // 2. Scan for visible alive runners (ignore Ghost & Play Dead runners!)
      const candidates = Object.values(store.runners).filter(
        (r) =>
          r.alive &&
          !r.escaped &&
          !(r.ghostUntil && r.ghostUntil > nowMs) &&
          !(r.playDeadUntil && r.playDeadUntil > nowMs)
      );
      for (const r of candidates) {
        const pos = r.isLocal
          ? new THREE.Vector3(
              inputState.localRunnerPos[0],
              r.stance === 'prone' ? 0.35 : r.stance === 'crouch' ? 0.95 : 1.35,
              inputState.localRunnerPos[2]
            )
          : new THREE.Vector3(
              r.position[0],
              r.stance === 'prone' ? 0.35 : r.stance === 'crouch' ? 0.95 : 1.35,
              r.position[2]
            );

        const dir = pos.clone().sub(muzzle).normalize();
        const dist = pos.distanceTo(muzzle);
        raycasterRef.current.set(muzzle, dir);
        raycasterRef.current.far = dist + 0.5;
        const hits = raycasterRef.current.intersectObjects(scene.children, true);

        let blocked = false;
        for (const h of hits) {
          const ud = h.object.userData;
          if (!ud) continue;
          if (ud.isSmoke) {
            blocked = true;
            break;
          }
          if (ud.isCover || ud.crateId) {
            if (h.distance < dist - 0.65) {
              blocked = true;
            }
            break;
          }
          if (ud.runnerId === r.id) {
            break;
          }
        }

        if (!blocked) {
          targetPos = pos;
          targetRunnerId = r.id;
          if (r.isLocal) break; // Prioritize exposed local player
        }
      }
      }
    }

    // Smoothly sweep laser toward target or patrol canyon
    if (targetPos) {
      aimPointRef.current.lerp(targetPos, Math.min(1, dt * 4.5));
      if (targetRunnerId || targetCloneId) {
        lockTimerRef.current += dt;
      }
    } else {
      lockTimerRef.current = Math.max(0, lockTimerRef.current - dt * 1.5);
      const t = clock.elapsedTime;
      const patrolAmpX = bounds.maxX * 0.78;
      const patrol = new THREE.Vector3(Math.sin(t * 0.55) * patrolAmpX, 0.8, 8 + Math.cos(t * 0.35) * 24);
      aimPointRef.current.lerp(patrol, Math.min(1, dt * 2.2));
    }

    // Raycast actual laser beam endpoint
    const laserDir = aimPointRef.current.clone().sub(muzzle).normalize();
    raycasterRef.current.set(muzzle, laserDir);
    raycasterRef.current.far = 140;
    const laserHits = raycasterRef.current.intersectObjects(scene.children, true);
    const actualEnd = aimPointRef.current.clone();

    for (const h of laserHits) {
      const ud = h.object.userData;
      if (ud && (ud.isSmoke || ud.isCover || ud.crateId || ud.runnerId)) {
        actualEnd.copy(h.point);
        break;
      }
    }

    store.setSniperLaser(
      [muzzle.x, muzzle.y, muzzle.z],
      [actualEnd.x, actualEnd.y, actualEnd.z],
      true
    );

    // Fire when locked on for 0.85s (gives fair counterplay to dive behind cover!)
    if ((targetRunnerId || targetCloneId) && lockTimerRef.current >= 0.85 && fireCooldownRef.current <= 0) {
      lockTimerRef.current = 0;
      fireCooldownRef.current = 2.3;
      audioManager.playSfx('sniper_shot', 0.28, 0.94, 0.04);

      const spread = 0.28;
      const shotEnd = actualEnd.clone().add(
        new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, 0)
      );
      store.spawnTracer([muzzle.x, muzzle.y, muzzle.z], [shotEnd.x, shotEnd.y, shotEnd.z]);
      store.spawnImpact([shotEnd.x, shotEnd.y, shotEnd.z], '#ffaa44');

      // If AI Sniper was fooled by a Shadow Clone, pop the clone in confetti!
      if (targetCloneId) {
        store.damageClone(targetCloneId);
        emitParticleBurst([shotEnd.x, shotEnd.y, shotEnd.z], 'confetti');
        return;
      }

      // Check if hit target runner
      const target = targetRunnerId ? store.runners[targetRunnerId] : undefined;
      if (target && target.alive) {
        const runnerPos = target.isLocal
          ? new THREE.Vector3(...inputState.localRunnerPos)
          : new THREE.Vector3(...target.position);
        const horizDist = Math.hypot(shotEnd.x - runnerPos.x, shotEnd.z - runnerPos.z);
        const isMini = Boolean(target.miniUntil && target.miniUntil > nowMs);
        const hitRadius = isMini ? 0.85 * 0.45 : 0.85;

        if (horizDist < hitRadius) {
          const hadBubble = Boolean(target.bubbleUntil && target.bubbleUntil > nowMs);
          // 22% chance headshot when standing, 0% when crouched/prone
          const zone = target.stance === 'stand' && Math.random() < 0.22 ? 'head' : 'body';
          store.damageRunner(target.id, zone, 'SNIPER AI');
          if (hadBubble) {
            emitParticleBurst([shotEnd.x, shotEnd.y, shotEnd.z], 'confetti');
          } else {
            emitParticleBurst([shotEnd.x, shotEnd.y, shotEnd.z], zone === 'head' ? 'headshot' : 'blood');
            if (zone === 'head') {
              soundEngine.playHeadshotDing();
            } else {
              soundEngine.playBodyHit();
              if (target.isLocal) haptics.woundedHeartbeat();
            }
          }
        } else {
          emitParticleBurst([shotEnd.x, shotEnd.y, shotEnd.z], 'concrete');
          if (target.isLocal && horizDist < 4.5) {
            // Near miss -> supersonic bullet whizz!
            soundEngine.playBulletWhizz();
          }
        }
      }
    }
  });

  return null;
};
