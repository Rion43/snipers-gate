import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { KeyboardControls } from '@react-three/drei';
import Ecctrl, { CustomEcctrlRigidBody, useJoystickControls } from 'ecctrl';
import { getMapBounds } from './mapData';
import { emitParticleBurst } from './ParticleSystem';
import { useGameStore } from '../store/gameStore';
import { inputState } from '../controls/inputState';
import { RunnerAvatar } from './RunnerAvatar';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/AudioManager';
import { haptics } from '../controls/haptics';
import { socketClient } from '../net/socketClient';

const IS_SIDE_CAM =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('cam') === 'side';

const KEYBOARD_MAP = [
  { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'leftward', keys: ['ArrowLeft', 'KeyA'] },
  { name: 'rightward', keys: ['ArrowRight', 'KeyD'] },
  { name: 'jump', keys: ['Space'] },
  { name: 'run', keys: ['ShiftLeft', 'ShiftRight'] },
];

const LocalRunnerAvatar: React.FC = () => {
  const runner = useGameStore((s) => s.runners.local);
  if (!runner) return null;
  return <RunnerAvatar runner={runner} />;
};

export const RunnerController: React.FC = () => {
  const { camera } = useThree();
  const ecctrlRef = useRef<CustomEcctrlRigidBody>(null);
  const avatarGroupRef = useRef<THREE.Group>(null);
  const heartbeatTimerRef = useRef(0);
  const footstepTimerRef = useRef(0);
  const netSyncTimerRef = useRef(0);
  const joyActiveRef = useRef(false);

  const stance = useGameStore((s) => s.stance);
  const hp = useGameStore((s) => s.hp);
  const phase = useGameStore((s) => s.phase);
  const freezeTimer = useGameStore((s) => s.freezeTimer);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const matchId = useGameStore((s) => s.matchId);
  const sensitivity = useGameStore((s) => s.settings.sensitivity);
  // Subscribe ONLY to scalar fields (NEVER s.runners.local!) so 18Hz position sync does NOT re-render <Ecctrl> and reset canJump!
  const hasLocalRunner = useGameStore((s) => Boolean(s.runners.local));
  const localAlive = useGameStore((s) => s.runners.local?.alive ?? false);
  const localEscaped = useGameStore((s) => s.runners.local?.escaped ?? false);
  const localSugarUntil = useGameStore((s) => s.runners.local?.sugarUntil ?? 0);
  const localFrozenUntil = useGameStore((s) => s.runners.local?.frozenUntil ?? 0);
  const playDeadGraceUntilRef = useRef(0);
  const mapBounds = getMapBounds(selectedMap);

  const setJoystick = useJoystickControls((s) => s.setJoystick);
  const resetJoystick = useJoystickControls((s) => s.resetJoystick);
  const pressButton1 = useJoystickControls((s) => s.pressButton1);
  const releaseAllButtons = useJoystickControls((s) => s.releaseAllButtons);

  // Dynamic movement speeds by stance, wounded state, and Sugar Rush (+75% turbo!)
  const isWounded = hp === 1;
  const isSugar = Boolean(localSugarUntil && localSugarUntil > performance.now());
  const isFrozen = Boolean(localFrozenUntil && localFrozenUntil > performance.now());
  const maxVelLimit = useMemo(() => {
    // 18% balanced speed reduction + fair wounded recovery (0.72x) & Sugar Rush (+75% turbo, capped at 12 m/s)
    const base = (stance === 'prone' ? 2.2 : stance === 'crouch' ? 4.1 : 6.2) * 0.82;
    const withWound = isWounded ? base * 0.72 : base;
    return Math.min(12.0, isSugar ? withWound * 1.75 : withWound);
  }, [stance, isWounded, isSugar]);

  const sprintMult = isWounded || stance !== 'stand' ? 1.0 : 1.55;

  const camTargetPos = useMemo(() => {
    if (stance === 'prone') return { x: 0, y: 0.35, z: 0 };
    if (stance === 'crouch') return { x: 0, y: 0.72, z: 0 };
    return { x: 0, y: 1.25, z: 0 };
  }, [stance]);

  // Desktop hotkeys: Crouch (C), Prone (Z/Ctrl), Item (E), Emote (G), Space auto-stands from Prone, Shift auto-stands!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const store = useGameStore.getState();
      if (store.phase !== 'playing' || store.role !== 'runner' || store.freezeTimer > 0) return;
      soundEngine.unlock();
      if (e.code === 'KeyC') {
        store.toggleCrouch();
      } else if (e.code === 'KeyZ' || e.code === 'ControlLeft') {
        store.toggleProne();
      } else if (e.code === 'Space' && store.stance === 'prone') {
        // Smooth AAA FPS UX: pressing Jump while Prone stands you up immediately!
        store.setStance('stand');
      } else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && store.stance !== 'stand' && store.hp === 2) {
        // Smooth AAA FPS UX: pressing Sprint automatically stands up from Crouch/Prone!
        store.setStance('stand');
      } else if (e.code === 'KeyE') {
        inputState.useItemRequested = true;
      } else if (e.code === 'KeyG') {
        store.triggerEmote();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      resetJoystick();
      releaseAllButtons();
    };
  }, []);

  const throwTacticalItem = () => {
    const store = useGameStore.getState();
    if (store.inventory === 'none') return;

    const [px, py, pz] = inputState.localRunnerPos;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
    forward.normalize();

    if (store.inventory === 'smoke') {
      const pos: [number, number, number] = [px + forward.x * 4.5, Math.max(0.8, py), pz + forward.z * 4.5];
      store.spawnSmoke(pos);
      socketClient.sendSmoke(pos);
      soundEngine.playSmokeHiss();
    } else if (store.inventory === 'decoy') {
      const pos: [number, number, number] = [px + forward.x * 13, 0.3, pz + forward.z * 13];
      store.spawnDecoy(pos);
      socketClient.sendDecoy(pos);
      soundEngine.playDecoyClatter();
    }
    store.setInventory('none');
  };

  useFrame(({ clock }, rawDelta) => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing' && store.phase !== 'slowmo') return;
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;

    // 1. Bridge Mobile Virtual Joystick -> Ecctrl joystick store (only call resetJoystick on edge transition!)
    const mag = Math.hypot(inputState.moveX, inputState.moveY);
    if (mag > 0.05) {
      joyActiveRef.current = true;
      // Ecctrl joystick angle: 0 = right, PI/2 = forward
      const ang = Math.atan2(inputState.moveY, inputState.moveX);
      setJoystick(Math.min(1, mag), ang, inputState.autoSprint && !isWounded && store.stance === 'stand');
    } else if (joyActiveRef.current) {
      joyActiveRef.current = false;
      resetJoystick();
    }

    if (inputState.jumpRequested) {
      inputState.jumpRequested = false;
      if (store.stance === 'prone') {
        store.setStance('stand');
      } else {
        pressButton1();
        setTimeout(() => releaseAllButtons(), 120);
      }
    }

    // 2. Bridge Touch-Drag TPS camera look -> Ecctrl rotateCamera(pitchDeltaX, yawDeltaY)
    // Ecctrl followCam sits behind character: +pitch looks DOWN (swipe down), -yaw turns RIGHT (swipe right)!
    if (ecctrlRef.current && (inputState.lookDeltaX !== 0 || inputState.lookDeltaY !== 0)) {
      const sens = 0.0058 * store.settings.sensitivity;
      ecctrlRef.current.rotateCamera(inputState.lookDeltaY * sens, -inputState.lookDeltaX * sens);
      inputState.lookDeltaX = 0;
      inputState.lookDeltaY = 0;
    }

    // 3. Tactical item throw
    if (inputState.useItemRequested) {
      inputState.useItemRequested = false;
      throwTacticalItem();
    }

    // 3b. Chaos Mode Special Ability activation (all 12 Runner abilities!)
    if (inputState.chaosAbilityRequested) {
      inputState.chaosAbilityRequested = false;
      const abId = store.assignedAbilityId;
      if (abId && store.triggerChaosAbility()) {
        const bodyForAb = ecctrlRef.current?.group;
        if (abId === 'flashbang') audioManager.playVoiceEvent('blind', 'flashbang');
        else if (abId === 'bandage') soundEngine.playHealChime();
        else if (abId === 'confetti') audioManager.playSfx('confetti', 0.78);
        else if (abId === 'popupbox') soundEngine.playCrateShatter();
        else if (abId === 'spring' && bodyForAb) {
          audioManager.playSfx('spring', 0.82);
          const fwd = new THREE.Vector3();
          camera.getWorldDirection(fwd);
          fwd.y = 0;
          if (fwd.lengthSq() < 0.01) fwd.set(0, 0, -1);
          fwd.normalize();
          bodyForAb.setLinvel({ x: fwd.x * 11, y: 12.8, z: fwd.z * 11 }, true);
        } else if (abId === 'swap' && bodyForAb) {
          audioManager.playVoiceEvent('swap', 'whoosh');
          const cur = bodyForAb.translation();
          emitParticleBurst([cur.x, cur.y, cur.z], 'teleport');
          const others = Object.values(store.runners).filter((r) => !r.isLocal && r.alive && !r.escaped);
          if (others.length > 0) {
            const pick = others[Math.floor(Math.random() * others.length)];
            const oldLocal: [number, number, number] = [cur.x, 0, cur.z];
            // Definitive Rapier Swap Fix: zero linear velocity, wakeUp, lift +0.8m above target so ZERO floor clipping!
            bodyForAb.setLinvel({ x: 0, y: 0, z: 0 }, true);
            bodyForAb.wakeUp();
            bodyForAb.setTranslation(
              { x: pick.position[0], y: Math.max(1.25, pick.position[1] + 0.8), z: pick.position[2] },
              true
            );
            store.updateRunner(pick.id, { position: oldLocal });
            emitParticleBurst([pick.position[0], 1.1, pick.position[2]], 'teleport');
          } else {
            const b = getMapBounds(store.selectedMap);
            const nextZ = Math.max(b.safeGateZ + 3, cur.z - 9);
            bodyForAb.setLinvel({ x: 0, y: 0, z: 0 }, true);
            bodyForAb.wakeUp();
            bodyForAb.setTranslation({ x: cur.x, y: Math.max(1.25, cur.y + 0.8), z: nextZ }, true);
            emitParticleBurst([cur.x, 1.1, nextZ], 'teleport');
          }
        } else if (abId === 'playdead') {
          playDeadGraceUntilRef.current = performance.now() + 480;
          bodyForAb?.setLinvel({ x: 0, y: 0, z: 0 }, true);
          audioManager.playSfx('powerup', 0.7);
        } else {
          audioManager.playSfx('powerup', 0.7);
        }
      }
    }

    // 4. Sync rigid body position to store & check Safe Gate escape
    const body = ecctrlRef.current?.group;
    if (body) {
      let t = body.translation();
      // Only recover if truly fallen out of bounds (t.y < -3.0), NEVER interfere with normal landing/crouch!
      if (t.y < -3.0) {
        body.setTranslation({ x: t.x, y: 1.6, z: t.z }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        t = body.translation();
      }
      const lv = body.linvel();
      const speed = Math.hypot(lv.x, lv.z);
      inputState.localRunnerPos = [t.x, t.y, t.z];

      // Interactive Map Hazards: Candy Land Marshmallow Trampolines & Pool Party Radial Fountains!
      if (store.phase === 'playing') {
        if (store.selectedMap === 'candy') {
          const onTramp1 = Math.hypot(t.x - -6.8, t.z - 12) < 1.85 && t.y < 1.8;
          const onTramp2 = Math.hypot(t.x - 4.0, t.z - -14) < 1.85 && t.y < 1.8;
          if ((onTramp1 || onTramp2) && lv.y < 4.5) {
            const clampedVz = THREE.MathUtils.clamp(lv.z - 5.5, -11.5, -7.5);
            body.setLinvel({ x: lv.x, y: 8.2, z: clampedVz }, true);
            audioManager.playSfx('spring', 0.78);
            emitParticleBurst([t.x, 0.4, t.z], 'confetti');
          }
        } else if (store.selectedMap === 'pool') {
          // 5.5s telegraphed water jet cycle (3.0s active push, 2.5s calm window) with smooth radial falloff
          const fountainActive = (clock.elapsedTime % 5.5) < 3.0;
          if (fountainActive) {
            const fountains: [number, number][] = [[-5.5, -20], [5.5, -24]];
            for (const [fx0, fz0] of fountains) {
              const rx = t.x - fx0;
              const rz = t.z - fz0;
              const r = Math.hypot(rx, rz);
              if (r < 3.0) {
                const falloff = 1 - r / 3.0;
                const dirX = r > 0.1 ? rx / r : fx0 < 0 ? 1 : -1;
                const dirZ = r > 0.1 ? rz / r : 0;
                body.setLinvel(
                  { x: lv.x + dirX * 22 * falloff * dt, y: lv.y, z: lv.z + dirZ * 22 * falloff * dt },
                  true
                );
              }
            }
          }
        }
      }

      if (IS_SIDE_CAM) {
        camera.position.set(t.x + 2.8, 1.35, t.z - 0.6);
        camera.lookAt(t.x, 0.72, t.z);
      }

      // Cancel Play Dead automatically if player moves (after 480ms activation grace window!)
      if (
        speed > 0.6 &&
        performance.now() > playDeadGraceUntilRef.current &&
        store.runners.local?.playDeadUntil &&
        store.runners.local.playDeadUntil > performance.now()
      ) {
        store.updateRunner('local', { playDeadUntil: 0 });
      }

      // Distance to Safe Gate (m)
      const bounds = getMapBounds(store.selectedMap);
      const distGate = Math.max(0, Math.round(Math.hypot(t.x, t.z - bounds.safeGateZ)));
      if (distGate !== store.runnerDistanceToGate) {
        store.setRunnerDistanceToGate(distGate);
      }

      // Check Safe Gate escape trigger (strictly once for alive, un-escaped local runner!)
      const curLocal = store.runners.local;
      if (
        store.phase === 'playing' &&
        curLocal &&
        curLocal.alive &&
        !curLocal.escaped &&
        t.z <= bounds.safeGateZ + 1.2 &&
        Math.abs(t.x) <= 4.8 &&
        store.gateOpenRatio > 0.08
      ) {
        store.escapeRunner('local');
        socketClient.sendEscape();
        soundEngine.playGateSuccess();
      }

      // Smooth exponential damping for avatar feet flush onto y = 0.0
      if (avatarGroupRef.current) {
        const targetY = Math.max(-t.y, -1.03);
        avatarGroupRef.current.position.y = THREE.MathUtils.lerp(
          avatarGroupRef.current.position.y,
          targetY,
          1 - Math.exp(-16 * dt)
        );
      }

      // Realistic wet concrete footstep cadence (silent while Ghost Mode is active!)
      const isGhostNow = Boolean(store.runners.local?.ghostUntil && store.runners.local.ghostUntil > performance.now());
      if (store.phase === 'playing' && !isGhostNow && speed > 0.7 && t.y < 1.65) {
        const sprinting = speed > 6.8 && store.stance === 'stand';
        const stepInterval = sprinting ? 0.31 : store.stance === 'crouch' ? 0.52 : store.stance === 'prone' ? 0.65 : 0.44;
        footstepTimerRef.current += dt;
        if (footstepTimerRef.current >= stepInterval) {
          footstepTimerRef.current = 0;
          soundEngine.playFootstep(sprinting, store.stance !== 'stand');
        }
      } else {
        footstepTimerRef.current = 0.25;
      }

      // Wounded rhythmic camera sway + heartbeat
      if (isWounded && store.phase === 'playing') {
        heartbeatTimerRef.current += rawDelta;
        if (heartbeatTimerRef.current >= 1.05) {
          heartbeatTimerRef.current = 0;
          soundEngine.playHeartbeat();
          haptics.woundedHeartbeat();
        }
        if (speed > 0.4) {
          camera.position.y += Math.sin(clock.elapsedTime * 7.5) * 0.035;
        }
      }

      // Update store & multiplayer at ~18Hz
      netSyncTimerRef.current += rawDelta;
      if (netSyncTimerRef.current >= 0.055) {
        netSyncTimerRef.current = 0;
        const yaw = speed > 0.2 ? Math.atan2(lv.x, lv.z) : inputState.localRunnerYaw;
        inputState.localRunnerYaw = yaw;
        const feetY = Math.max(0, t.y - 1.07);
        store.updateRunner('local', {
          position: [t.x, feetY, t.z],
          rotationY: yaw,
          speed,
        });
        socketClient.sendPlayerState({
          position: [t.x, feetY, t.z],
          rotationY: yaw,
          stance: store.stance,
          speed,
          emoting: store.emoting,
        });
      }
    }
  });

  // Freeze initial spawn position per match so 18Hz store position updates NEVER re-trigger Rapier's RigidBody position teleport back to runnerSpawnZ!
  const initialSpawnPos = useMemo<[number, number, number]>(
    () => [useGameStore.getState().runners.local?.position[0] || 0, 1.15, mapBounds.runnerSpawnZ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedMap, matchId, mapBounds.runnerSpawnZ]
  );

  if (!hasLocalRunner) return null;

  // Keep Ecctrl's Rapier capsule dimensions CONSTANT so toggling Crouch/Prone NEVER recreates the collider or causes floor bouncing!
  // floatHeight MUST stay >= 0.30 with springK=2.4 so gravity doesn't press the capsule into the friction=1 ground!
  const capsuleRadius = 0.32;
  const floatHeight = 0.3;
  const capsuleHalfHeight = 0.45;

  return (
    <KeyboardControls map={KEYBOARD_MAP}>
      <Ecctrl
        key={`${selectedMap}-${matchId}`}
        ref={ecctrlRef}
        position={initialSpawnPos}
        characterInitDir={Math.PI}
        camInitDir={{ x: 0.18, y: Math.PI }}
        camInitDis={-4.6}
        camMaxDis={-6.5}
        camMinDis={-2.2}
        camUpLimit={1.15}
        camLowLimit={-0.35}
        camMoveSpeed={sensitivity}
        camTargetPos={camTargetPos}
        camCollision={true}
        camListenerTarget="domElement"
        capsuleHalfHeight={capsuleHalfHeight}
        capsuleRadius={capsuleRadius}
        floatHeight={floatHeight}
        springK={2.4}
        dampingC={0.16}
        dragDampingC={0.44}
        accDeltaTime={4}
        turnSpeed={24}
        airDragMultiplier={0.42}
        autoBalance={false}
        maxVelLimit={maxVelLimit}
        sprintMult={sprintMult}
        jumpVel={stance === 'prone' ? 0 : isWounded ? 3.2 : 5.2}
        disableFollowCam={phase !== 'playing' && phase !== 'slowmo'}
        disableControl={phase !== 'playing' || freezeTimer > 0 || isFrozen || !localAlive || localEscaped}
      >
        <group ref={avatarGroupRef} position={[0, -1.03, 0]}>
          <LocalRunnerAvatar />
        </group>
      </Ecctrl>
    </KeyboardControls>
  );
};
