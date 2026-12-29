import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { getMapBounds } from './mapData';
import { useGameStore } from '../store/gameStore';
import { inputState } from '../controls/inputState';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/AudioManager';
import { haptics } from '../controls/haptics';
import { socketClient } from '../net/socketClient';
import { MODEL_PATHS, NormalizedModel } from './ModelAsset';
import { getProceduralTextures } from './textures';
import { emitParticleBurst } from './ParticleSystem';

const MUZZLE_OFFSET = new THREE.Vector3(0.32, -0.18, -1.55);
const CENTER_NDC = new THREE.Vector2(0, 0);
const _sniperEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _muzzleWorld = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _laserEnd = new THREE.Vector3();

export const SniperController: React.FC = () => {
  const { camera, scene, gl } = useThree();
  const yawRef = useRef(0);
  const pitchRef = useRef(-0.26); // Aiming cleanly down the center canyon
  const recoilRef = useRef(0);
  const muzzleFlashRef = useRef<THREE.PointLight>(null);
  const rifleGroupRef = useRef<THREE.Group>(null);
  const flashTimerRef = useRef(0);
  const boltTimerRef = useRef(0);
  const boltSfxPlayedRef = useRef(false);
  const reloadTimerRef = useRef(0);
  const fireBufferRef = useRef(0);
  const raycasterRef = useRef(new THREE.Raycaster());
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const laserEmitTimerRef = useRef(0);
  const laserRayTimerRef = useRef(0);

  const scoped = useGameStore((s) => s.scoped);
  const phase = useGameStore((s) => s.phase);
  const textures = React.useMemo(() => getProceduralTextures(), []);

  // Full PC Mouse (Pointer Lock + Drag fallback) & Keyboard Controls for Sniper
  useEffect(() => {
    const dom = gl.domElement;

    let downPos = { x: 0, y: 0 };
    const onMouseDown = (e: MouseEvent) => {
      const s = useGameStore.getState();
      if (s.phase !== 'playing' || s.freezeTimer > 0) return;
      soundEngine.unlock();

      if (e.button === 2) {
        // Right-click toggles scope (never re-scope mid-reload!)
        if (!s.isReloading) s.setScoped(!s.scoped);
        return;
      }

      if (e.button === 0) {
        downPos = { x: e.clientX, y: e.clientY };
        if (document.pointerLockElement === dom) {
          // Already locked -> Left Click FIRES!
          inputState.sniperFireRequested = true;
        } else {
          // Request Pointer Lock for crisp PC FPS aiming (and allow clean click-to-fire fallback on mouseup!)
          try {
            dom.requestPointerLock?.();
          } catch {
            // Fallback to drag
          }
          draggingRef.current = true;
          lastMouseRef.current = { x: e.clientX, y: e.clientY };
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        if (draggingRef.current && document.pointerLockElement !== dom) {
          const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
          if (moved < 6 && useGameStore.getState().phase === 'playing') {
            inputState.sniperFireRequested = true;
          }
        }
        draggingRef.current = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (useGameStore.getState().phase !== 'playing') return;
      if (document.pointerLockElement === dom) {
        inputState.lookDeltaX += e.movementX;
        inputState.lookDeltaY += e.movementY;
      } else if (draggingRef.current) {
        const dx = e.clientX - lastMouseRef.current.x;
        const dy = e.clientY - lastMouseRef.current.y;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        inputState.lookDeltaX += dx * 1.4;
        inputState.lookDeltaY += dy * 1.4;
      }
    };

    const onWheel = (e: WheelEvent) => {
      const s = useGameStore.getState();
      if (!s.scoped) return;
      s.setZoomLevel(s.zoomLevel + (e.deltaY < 0 ? 1.0 : -1.0));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const s = useGameStore.getState();
      if (s.phase !== 'playing' || s.freezeTimer > 0) return;
      soundEngine.unlock();
      if (e.code === 'Space') {
        e.preventDefault();
        inputState.sniperFireRequested = true;
      } else if (e.code === 'KeyR') {
        if (!s.isReloading && !s.isBolting && s.ammoInMag < 5 && s.ammoReserve > 0) {
          s.startReload();
          reloadTimerRef.current = 1.6;
          audioManager.playSfx('reload', 0.72, 1.0, 0.02);
        }
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        s.triggerBreathHold();
      } else if (e.code === 'KeyT' || e.code === 'KeyQ') {
        if (s.thermalCooldown <= 0) {
          s.triggerThermalScan();
          soundEngine.playThermalPulse();
        }
      } else if (e.code === 'KeyF') {
        s.setScoped(!s.scoped);
      } else if (e.code === 'Digit1') {
        s.setScoped(true);
        s.setZoomLevel(2);
      } else if (e.code === 'Digit2') {
        s.setScoped(true);
        s.setZoomLevel(4);
      } else if (e.code === 'Digit3') {
        s.setScoped(true);
        s.setZoomLevel(6);
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    dom.addEventListener('contextmenu', onContextMenu);

    return () => {
      if (document.pointerLockElement === dom) {
        document.exitPointerLock?.();
      }
      // Restore default 62deg FOV so menu/lobby is NEVER stuck at telephoto zoom!
      if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
        const pCam = camera as THREE.PerspectiveCamera;
        pCam.fov = 62;
        pCam.updateProjectionMatrix();
      }
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      dom.removeEventListener('contextmenu', onContextMenu);
    };
  }, [gl.domElement, camera]);

  const fireShot = (muzzleWorld: THREE.Vector3) => {
    const store = useGameStore.getState();
    if (store.freezeTimer > 0) return;
    if (!store.consumeShot()) {
      if (store.ammoInMag === 0 && !store.isReloading && store.ammoReserve > 0) {
        store.startReload();
        reloadTimerRef.current = 1.6;
        audioManager.playSfx('reload', 0.72, 1.0, 0.02);
      }
      return;
    }

    audioManager.playSfx('sniper_shot', 0.56, 1.0, 0.025);
    haptics.sniperShot();
    // No muzzle smoke burst — keep scope and iron-sight vision 100% clear immediately after firing!
    // Scale recoil cleanly by zoom so 6x shots stay readable on target!
    recoilRef.current = store.scoped ? 0.045 / Math.sqrt(0.5 * store.zoomLevel) : 0.075;
    flashTimerRef.current = 0.075;

    const rapidActive = performance.now() < store.sniperRapidBoltUntil;
    boltTimerRef.current = rapidActive ? 0.14 : 0.92;
    boltSfxPlayedRef.current = rapidActive;

    const freezeArmed = store.sniperFreezeShotArmed;
    const shockArmed = store.sniperShockwaveArmed;
    if (shockArmed) {
      useGameStore.setState({ sniperShockwaveArmed: false });
    }

    // Raycast straight from center of camera crosshair (matrixWorld already synced!)
    const ray = raycasterRef.current;
    ray.setFromCamera(CENTER_NDC, camera);
    const hits = ray.intersectObjects(scene.children, true);

    const hitPoint = _hitPoint;
    ray.ray.at(140, hitPoint);
    let isHeadshot = false;

    for (const hit of hits) {
      const ud = hit.object.userData;
      if (!ud) continue;
      if (ud.isSmoke || ud.isViewmodel) continue;

      if (ud.cloneId) {
        hitPoint.copy(hit.point);
        store.damageClone(ud.cloneId);
        audioManager.playSfx('pop', 0.8);
        emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'confetti');
        store.triggerHitmarker('crate', 'KLON PATLADI');
        break;
      }

      if (ud.popupBoxId) {
        hitPoint.copy(hit.point);
        const shattered = store.damagePopupBox(ud.popupBoxId);
        emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'wood');
        store.triggerHitmarker('crate', shattered ? 'SİPER KIRILDI' : 'SİPER HASARLI');
        if (shattered) soundEngine.playCrateShatter();
        break;
      }

      if (ud.runnerId) {
        const targetBefore = store.runners[ud.runnerId];
        if (!targetBefore || !targetBefore.alive || targetBefore.escaped) continue;
        hitPoint.copy(hit.point);
        const zone = ud.hitZone === 'head' ? 'head' : 'body';
        isHeadshot = zone === 'head';
        const hadBubble = Boolean(targetBefore.bubbleUntil && targetBefore.bubbleUntil > performance.now());
        store.damageRunner(ud.runnerId, zone, store.playerName);
        socketClient.sendHit(ud.runnerId, zone);
        if (hadBubble) {
          audioManager.playSfx('pop', 0.85);
          store.triggerHitmarker('crate', 'KALKAN PATLADI');
          if (freezeArmed) useGameStore.setState({ sniperFreezeShotArmed: false });
        } else {
          if (freezeArmed) {
            useGameStore.setState({ sniperFreezeShotArmed: false });
          }
          if (freezeArmed && !isHeadshot && targetBefore.hp > 1) {
            store.freezeRunner(ud.runnerId, 2500);
            soundEngine.playIceFreeze();
            store.triggerHitmarker('headshot', 'BUZ KÜPÜ (2.5 SN)');
          } else if (isHeadshot) {
            audioManager.playVoiceEvent('headshot', 'headshot');
            haptics.headshot();
            emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'headshot');
            store.triggerHitmarker('headshot', 'HEADSHOT');
          } else {
            if (targetBefore.hp <= 1) audioManager.playVoiceEvent('kill');
            soundEngine.playBodyHit();
            emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'blood');
            store.triggerHitmarker('body', targetBefore.hp <= 1 ? 'ELENDİ' : 'YARALI');
          }
        }
        store.spawnImpact([hitPoint.x, hitPoint.y, hitPoint.z], isHeadshot ? '#facc15' : '#ef4444');
        break;
      }

      if (ud.crateId) {
        hitPoint.copy(hit.point);
        const shattered = store.damageCrate(ud.crateId);
        emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'wood');
        store.spawnImpact([hitPoint.x, hitPoint.y, hitPoint.z], '#d97706');
        store.triggerHitmarker('crate', shattered ? 'KASA PARÇALANDI!' : 'KASA HASARLI');
        if (shattered) {
          soundEngine.playCrateShatter();
          haptics.crateBreak();
        }
        break;
      }

      if (ud.isCover) {
        hitPoint.copy(hit.point);
        emitParticleBurst([hitPoint.x, hitPoint.y, hitPoint.z], 'concrete');
        store.spawnImpact([hitPoint.x, hitPoint.y, hitPoint.z], '#fbbf24');
        break;
      }
    }

    // Shockwave Shot: blasts & pushes live runners within 4m (clamped inside map bounds!)
    if (shockArmed) {
      soundEngine.playShockwave();
      store.triggerShockwaveAt([hitPoint.x, hitPoint.y, hitPoint.z]);
      const liveRunners = useGameStore.getState().runners;
      const bounds = getMapBounds(store.selectedMap);
      for (const r of Object.values(liveRunners)) {
        if (!r.alive || r.escaped) continue;
        const dx = r.position[0] - hitPoint.x;
        const dz = r.position[2] - hitPoint.z;
        const d = Math.hypot(dx, dz);
        if (d < 4.5) {
          const push = (4.5 - d) * 1.15;
          const dirX = d > 0.01 ? dx / d : r.position[0] >= 0 ? 1 : -1;
          const dirZ = d > 0.01 ? dz / d : 0.35;
          const nx = THREE.MathUtils.clamp(r.position[0] + dirX * push, bounds.minX + 0.5, bounds.maxX - 0.5);
          const nz = THREE.MathUtils.clamp(r.position[2] + dirZ * push, bounds.minZ + 0.5, bounds.maxZ - 0.5);
          store.updateRunner(r.id, {
            position: [nx, r.position[1], nz],
            lastHitAt: performance.now(),
          });
        }
      }
    }

    store.spawnTracer(
      [muzzleWorld.x, muzzleWorld.y, muzzleWorld.z],
      [hitPoint.x, hitPoint.y, hitPoint.z],
      isHeadshot
    );
  };

  useFrame(({ clock }, rawDelta) => {
    const store = useGameStore.getState();
    // Auto-release pointer lock on match end / menu so buttons are immediately clickable!
    if (store.phase !== 'playing' && document.pointerLockElement === gl.domElement) {
      document.exitPointerLock?.();
    }
    // Never fight IntroCameraDirector during the 5-second cinematic intro!
    if (store.phase !== 'playing' && store.phase !== 'slowmo') return;
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;

    // Frame-driven Bolt & Reload Timers (timeScale-aware, ZERO leaked setTimeouts!)
    if (boltTimerRef.current > 0) {
      boltTimerRef.current = Math.max(0, boltTimerRef.current - dt);
      if (!boltSfxPlayedRef.current && boltTimerRef.current <= 0.68) {
        boltSfxPlayedRef.current = true;
        audioManager.playSfx('bolt_cycle', 0.65, 1.0, 0.03);
      }
      if (boltTimerRef.current <= 0) {
        store.finishBolt();
        const st = useGameStore.getState();
        if (st.ammoInMag === 0 && !st.isReloading && st.ammoReserve > 0 && st.phase === 'playing') {
          st.startReload();
          reloadTimerRef.current = 1.6;
          audioManager.playSfx('reload', 0.72, 1.0, 0.02);
        }
      }
    }
    if (store.isReloading) {
      if (reloadTimerRef.current <= 0) reloadTimerRef.current = 1.6;
      reloadTimerRef.current = Math.max(0, reloadTimerRef.current - dt);
      if (reloadTimerRef.current <= 0) {
        store.finishReload();
      }
    } else {
      reloadTimerRef.current = 0;
    }

    // Position camera right at the cantilevered front edge of the map's Sniper Perch!
    const bounds = getMapBounds(store.selectedMap);
    camera.position.set(
      bounds.sniperTowerPos[0],
      bounds.sniperTowerPos[1],
      bounds.sniperTowerPos[2] + 0.65
    );

    // Handle Sniper Chaos Mode Ability trigger
    if (inputState.chaosAbilityRequested) {
      inputState.chaosAbilityRequested = false;
      const abId = store.assignedAbilityId;
      if (abId && store.triggerChaosAbility()) {
        if (abId === 'thermal_pulse') soundEngine.playThermalPulse();
        else if (abId === 'freeze_shot') soundEngine.playIceFreeze();
        else soundEngine.playAbilityReady();
      }
    }

    const zoomFactor = store.scoped ? 1 / (store.zoomLevel * 0.85) : 1;
    const sens = 0.0024 * store.settings.sensitivity * zoomFactor;
    yawRef.current -= inputState.lookDeltaX * sens;
    pitchRef.current -= inputState.lookDeltaY * sens;
    inputState.lookDeltaX = 0;
    inputState.lookDeltaY = 0;

    // Wide panoramic sightlines: full 3 corridors + steep downward angle to Safe Gate
    yawRef.current = THREE.MathUtils.clamp(yawRef.current, -1.05, 1.05);
    pitchRef.current = THREE.MathUtils.clamp(pitchRef.current, -1.12, 0.22);

    const t = clock.elapsedTime;
    const swayAmt = store.scoped && !store.breathActive ? 0.004 : 0;
    const swayYaw = Math.sin(t * 1.45) * swayAmt;
    const swayPitch = Math.sin(t * 2.9) * swayAmt * 0.6;

    recoilRef.current = THREE.MathUtils.lerp(recoilRef.current, 0, Math.min(1, dt * 8));

    _sniperEuler.set(
      pitchRef.current + swayPitch + recoilRef.current,
      Math.PI + yawRef.current + swayYaw,
      0,
      'YXZ'
    );
    camera.quaternion.setFromEuler(_sniperEuler);
    // CRITICAL: Sync camera world matrix BEFORE raycasting so flick-shots & laser NEVER lag 1 frame!
    camera.updateMatrixWorld();

    // Smooth FOV zoom
    const persp = camera as THREE.PerspectiveCamera;
    const targetFov = store.scoped ? 60 / store.zoomLevel : 64;
    if (Math.abs(persp.fov - targetFov) > 0.05) {
      persp.fov = THREE.MathUtils.lerp(persp.fov, targetFov, Math.min(1, dt * 14));
      persp.updateProjectionMatrix();
    }

    // Attach 3D Tactical Sniper Rifle viewmodel to camera with recoil, bolt-cycle & reload animation
    if (rifleGroupRef.current) {
      rifleGroupRef.current.position.copy(camera.position);
      rifleGroupRef.current.quaternion.copy(camera.quaternion);
      const breathBobY = Math.sin(t * 1.9) * 0.005;
      const reloadDip = store.isReloading ? -0.22 : 0;
      const boltTilt = store.isBolting ? -0.28 : 0;
      rifleGroupRef.current.translateY(breathBobY + reloadDip);
      rifleGroupRef.current.translateZ(recoilRef.current * 1.8);
      rifleGroupRef.current.rotateZ(boltTilt);
      if (store.isReloading) {
        rifleGroupRef.current.rotateX(-0.35);
      }
    }

    const muzzleWorld = _muzzleWorld.copy(MUZZLE_OFFSET).applyQuaternion(camera.quaternion).add(camera.position);

    if (muzzleFlashRef.current) {
      muzzleFlashRef.current.position.copy(muzzleWorld);
      if (flashTimerRef.current > 0) {
        flashTimerRef.current -= rawDelta;
        muzzleFlashRef.current.intensity = 16;
      } else {
        muzzleFlashRef.current.intensity = 0;
      }
    }

    // 3D Laser Raycast throttled cleanly to 30Hz (hides laser during reload so Runners read rush windows!)
    laserRayTimerRef.current += rawDelta;
    if (laserRayTimerRef.current >= 0.033) {
      laserRayTimerRef.current = 0;
      const ray = raycasterRef.current;
      ray.setFromCamera(CENTER_NDC, camera);
      const hits = ray.intersectObjects(scene.children, true);
      const laserEnd = _laserEnd;
      ray.ray.at(135, laserEnd);

      for (const h of hits) {
        const ud = h.object.userData;
        if (ud && !ud.isViewmodel && (ud.isSmoke || ud.isCover || ud.runnerId || ud.crateId || ud.popupBoxId || ud.cloneId)) {
          laserEnd.copy(h.point);
          break;
        }
      }

      const laserVis = !store.isReloading && store.phase === 'playing';
      store.setSniperLaser(
        [muzzleWorld.x, muzzleWorld.y, muzzleWorld.z],
        [laserEnd.x, laserEnd.y, laserEnd.z],
        laserVis
      );

      laserEmitTimerRef.current += 0.033;
      if (laserEmitTimerRef.current > 0.066) {
        laserEmitTimerRef.current = 0;
        socketClient.sendLaser(
          [muzzleWorld.x, muzzleWorld.y, muzzleWorld.z],
          [laserEnd.x, laserEnd.y, laserEnd.z]
        );
      }
    }

    // 150ms Fire Input Buffer so clicking slightly before bolt finishes fires seamlessly!
    if (inputState.sniperFireRequested) {
      inputState.sniperFireRequested = false;
      fireBufferRef.current = 0.15;
    }
    if (fireBufferRef.current > 0) {
      fireBufferRef.current = Math.max(0, fireBufferRef.current - rawDelta);
      if (!store.isBolting && !store.isReloading && store.freezeTimer <= 0 && store.phase === 'playing') {
        fireBufferRef.current = 0;
        fireShot(muzzleWorld);
      }
    }
  });

  return (
    <group>
      <pointLight ref={muzzleFlashRef} color="#ffaa44" distance={16} intensity={0} />

      {/* First-Person Upgraded Metallic AWP.glb Viewmodel (barrel naturally points along -Z into crosshair!) */}
      <group ref={rifleGroupRef} visible={!scoped && (phase === 'playing' || phase === 'slowmo')}>
        {/* Dedicated warm-rim + cool-fill key lights on the AWP so gunmetal & scope gleam crisply */}
        <pointLight position={[-0.25, 0.45, -0.3]} color="#ffe0ad" intensity={3.8} distance={4} />
        <pointLight position={[0.45, 0.2, -0.5]} color="#9ec5e8" intensity={1.8} distance={3.5} />
        <group position={[0.3, -0.35, -0.74]} rotation={[0.02, -0.04, 0]}>
          <NormalizedModel
            url={MODEL_PATHS.sniperRifle}
            uniformHeight={0.34}
            tint="#8b9490"
            userData={{ isViewmodel: true }}
            castShadow={false}
            receiveShadow={false}
          />
          {/* Subtle Dark Reflective Eyepiece Lens Rim & Tactical Scope Accent */}
          <mesh position={[0, 0.255, 0.24]} rotation={[Math.PI / 2, 0, 0]} userData={{ isViewmodel: true }}>
            <cylinderGeometry args={[0.028, 0.028, 0.02, 16]} />
            <meshStandardMaterial
              map={textures.gunmetalMap}
              color="#14181e"
              emissive="#0c2638"
              emissiveIntensity={0.65}
              roughness={0.12}
              metalness={0.95}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
};
