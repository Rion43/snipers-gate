import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { useGameStore } from '../../store/gameStore';
import { useSumoStore, SumoFighter } from './sumoStore';
import { crumblingArena } from './crumblingArena';
import { CrumblingSumoArena } from './CrumblingSumoArena';
import { inputState } from '../../controls/inputState';
import { audioManager } from '../../audio/AudioManager';
import { emitParticleBurst, emitTrailParticle } from '../../game/ParticleSystem';
import { PartyHumanAvatar } from '../PartyHumanAvatar';
import { MODEL_PATHS, NormalizedModel } from '../../game/ModelAsset';
import { createVolumetricBeamMaterial } from '../../game/shaders';
import { haptics } from '../../controls/haptics';
import { SUMO_CAMERA_CONFIG, TpsCameraRig } from '../../game/tpsCamera';
import { socketClient } from '../../net/socketClient';

// Shared input triggers for Sumo Mode (set by keyboard or SumoHUD touch buttons)
export const sumoInputs = {
  punchRequested: false,
  dashRequested: false,
  jumpRequested: false,
  abilityRequested: false,
};

function makeSumoMarqueeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c101b';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 1024, 10);
  ctx.fillRect(0, 118, 1024, 10);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 54px "Rubik", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUMO GRAND PRIX  ★  CANLI ARENA  ★  DEV MASA', 512, 66);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(-3, 1);
  t.needsUpdate = true;
  return t;
}

const SumoCharacterMesh: React.FC<{ fighter: SumoFighter; isLeader: boolean }> = ({ fighter, isLeader }) => {
  const now = performance.now();
  return (
    <PartyHumanAvatar
      characterId={fighter.characterId}
      name={fighter.name}
      isLocal={fighter.isLocal}
      isLeader={isLeader}
      score={fighter.score}
      x={fighter.x}
      y={fighter.y}
      z={fighter.z}
      yaw={fighter.yaw}
      speed={Math.hypot(fighter.vx, fighter.vz)}
      alive={fighter.alive}
      tintColor={fighter.color}
      punchUntil={fighter.punchUntil}
      hitFlashUntil={fighter.hitFlashUntil}
      knockbackUntil={fighter.knockbackUntil}
      airborne={!fighter.grounded || fighter.y > 0.15}
      isIron={fighter.ironUntil > now}
      isGold={fighter.goldBeltUntil > now}
      isPowerGlove={fighter.giantGloveArmed}
      showBoxingGloves={true}
      hideNameTag={fighter.isLocal}
    />
  );
};

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _fwdLook = new THREE.Vector3();
const _spectateCenter = new THREE.Vector3(0, 0.8, 0);
const _smoothLook = new THREE.Vector3(0, 1.55, 4.3);

// Memoized static stadium geometry so 60Hz fighter store updates NEVER re-reconcile columns/trusses/trophies!
const SumoStadiumEnvironment = React.memo(function SumoStadiumEnvironment({
  marqueeTex,
  spotBeamMat,
  shadowSize,
  quality,
}: {
  marqueeTex: THREE.CanvasTexture;
  spotBeamMat: THREE.ShaderMaterial;
  shadowSize: number;
  quality: 'low' | 'medium' | 'high';
}) {
  return (
    <group>
      <color attach="background" args={['#070b16']} />
      <fogExp2 attach="fog" args={['#070b16', 0.014]} />

      <Environment resolution={128} frames={1}>
        <Lightformer form="circle" intensity={2.4} color="#fff7ed" scale={10} position={[0, 18, 0]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={1.0} color="#38bdf8" scale={[14, 5, 1]} position={[-18, 8, -10]} />
        <Lightformer form="rect" intensity={1.0} color="#f97316" scale={[14, 5, 1]} position={[18, 8, -10]} />
      </Environment>

      <ambientLight intensity={0.32} color="#cbd5e1" />
      <hemisphereLight args={['#38bdf8', '#0f172a', 0.38]} />
      <spotLight
        position={[0, 24, 3]}
        angle={0.58}
        penumbra={0.52}
        intensity={480}
        color="#fff8eb"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <pointLight position={[-14, 10, 10]} color="#38bdf8" intensity={45} distance={42} />
      <pointLight position={[14, 10, -10]} color="#f97316" intensity={45} distance={42} />

      <mesh position={[0, 4, 0]}>
        <cylinderGeometry args={[28, 28, 26, 16, 1, true]} />
        <meshStandardMaterial color="#0f172a" roughness={0.78} metalness={0.25} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, 9.2, 0]}>
        <cylinderGeometry args={[26.5, 26.5, 2.6, 24, 1, true]} />
        <meshStandardMaterial
          map={marqueeTex}
          emissive="#ffffff"
          emissiveMap={marqueeTex}
          emissiveIntensity={1.1}
          side={THREE.BackSide}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[22.5, 0.25, 10, 48]} />
        <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, 5.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[24.8, 0.22, 10, 48]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.5} toneMapped={false} />
      </mesh>
      <mesh position={[0, 17.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[12.5, 0.35, 10, 32]} />
        <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.25} />
      </mesh>
      {[0, 1, 2, 3].map((idx) => {
        const ang = (idx / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <group key={`beam-${idx}`} position={[Math.cos(ang) * 12.2, 17.2, Math.sin(ang) * 12.2]}>
            <mesh>
              <cylinderGeometry args={[0.55, 0.75, 1.1, 12]} />
              <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.58, 0]}>
              <circleGeometry args={[0.68, 14]} />
              <meshStandardMaterial color="#fffbeb" emissive="#fde68a" emissiveIntensity={3} toneMapped={false} />
            </mesh>
            <mesh
              position={[-Math.cos(ang) * 4.5, -8.5, -Math.sin(ang) * 4.5]}
              rotation={[Math.sin(ang) * 0.42, 0, -Math.cos(ang) * 0.42]}
              material={spotBeamMat}
            >
              <coneGeometry args={[5.5, 18, 18, 1, true]} />
            </mesh>
          </group>
        );
      })}

      {Array.from({ length: 8 }).map((_, i) => {
        const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const r = 21.5;
        return (
          <group key={`stcol-${i}`} position={[Math.cos(ang) * r, -4.5, Math.sin(ang) * r]} rotation={[0, -ang + Math.PI / 2, 0]}>
            <NormalizedModel url={MODEL_PATHS.arenaColumn} uniformHeight={13.5} tint="#475569" />
            <NormalizedModel url={MODEL_PATHS.arenaBanner} uniformHeight={5.2} tint={i % 2 === 0 ? '#f97316' : '#38bdf8'} position={[0, 6.2, -1.2]} />
          </group>
        );
      })}
      <group position={[0, 1.2, -19.5]}>
        <mesh position={[0, -1.5, 0]} receiveShadow>
          <cylinderGeometry args={[3.4, 4.0, 3.0, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
        </mesh>
        <NormalizedModel url={MODEL_PATHS.arenaTrophy} uniformHeight={5.8} tint="#facc15" position={[0, 0, 0]} />
        <NormalizedModel url={MODEL_PATHS.poolSpeaker} uniformHeight={4.6} tint="#1e293b" position={[-5.2, -1.5, 1.2]} rotation={[0, 0.3, 0]} />
        <NormalizedModel url={MODEL_PATHS.poolSpeaker} uniformHeight={4.6} tint="#1e293b" position={[5.2, -1.5, 1.2]} rotation={[0, -0.3, 0]} />
      </group>
    </group>
  );
});

export const SumoScene: React.FC = () => {
  const { camera, gl } = useThree();
  const phase = useGameStore((s) => s.phase);
  const totalRounds = useGameStore((s) => s.totalRounds);
  const playerName = useGameStore((s) => s.playerName);
  const customization = useGameStore((s) => s.customization);
  const quality = useGameStore((s) => s.settings.quality);
  const matchId = useGameStore((s) => s.matchId);

  const fighters = useSumoStore((s) => s.fighters);
  const icePatches = useSumoStore((s) => s.icePatches);

  const marqueeTex = useMemo(() => makeSumoMarqueeTexture(), []);
  const spotBeamMat = useMemo(() => createVolumetricBeamMaterial('#ffe4b5', 0.13), []);
  useEffect(
    () => () => {
      marqueeTex.dispose();
      spotBeamMat.dispose();
    },
    [marqueeTex, spotBeamMat]
  );

  // Third-person character camera state (matches Runner TPS feel!)
  // camYaw = 0 places camera at +Z behind local fighter at (0, 0, 5.4), looking toward -Z (arena center!)
  const camRigRef = useRef<TpsCameraRig | null>(null);
  if (!camRigRef.current) camRigRef.current = new TpsCameraRig(SUMO_CAMERA_CONFIG);
  const draggingCamRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const trailTimerRef = useRef(0);
  const skidDustTimerRef = useRef(0);
  const spectateAngleRef = useRef(0);
  const announcedStartRef = useRef(false);
  const lastCountdownSecRef = useRef(0);
  const netSyncRef = useRef(0);

  // Multiplayer Guest: receive Host-authoritative 20Hz Sumo snapshots
  useEffect(() => {
    return socketClient.onPartySnapshot((payload) => {
      if (payload.mode !== 'sumo') return;
      const g = useGameStore.getState();
      if (g.mode !== 'multiplayer' || g.isHost) return;
      const myId = socketClient.getSocketId();
      const d = payload.data as {
        fighters?: SumoFighter[];
        icePatches?: ReturnType<typeof useSumoStore.getState>['icePatches'];
        crumbleSeed?: number;
        round?: number;
        roundElapsed?: number;
        intactTiles?: number;
        shakingTiles?: number;
        roundPauseUntil?: number;
        roundCountdownUntil?: number;
        matchFinished?: boolean;
      };
      if (!d.fighters) return;
      if (typeof d.crumbleSeed === 'number' && d.crumbleSeed !== crumblingArena.currentSeed) {
        crumblingArena.reset(d.crumbleSeed);
      }
      const mapped = d.fighters.map((f) => ({
        ...f,
        isLocal: f.id === myId,
        isRemoteHuman: f.id !== myId && !f.id.startsWith('sumo-bot-'),
      }));
      useSumoStore.setState({
        fighters: mapped,
        icePatches: d.icePatches ?? useSumoStore.getState().icePatches,
        round: d.round ?? useSumoStore.getState().round,
        roundElapsed: d.roundElapsed ?? useSumoStore.getState().roundElapsed,
        intactTiles: d.intactTiles ?? useSumoStore.getState().intactTiles,
        shakingTiles: d.shakingTiles ?? useSumoStore.getState().shakingTiles,
        roundPauseUntil: d.roundPauseUntil ?? 0,
        roundCountdownUntil: d.roundCountdownUntil ?? 0,
        matchFinished: Boolean(d.matchFinished),
      });
      if (d.matchFinished && useGameStore.getState().phase === 'playing') {
        useGameStore.setState({ phase: 'ended' });
      }
    });
  }, []);

  // Initialize Sumo Match when entering Sumo mode
  useEffect(() => {
    useSumoStore.getState().initMatch(playerName, customization.color, totalRounds);
    camRigRef.current?.reset(0, 0, 5.4, 0, 0.28);
    announcedStartRef.current = false;
    if (useGameStore.getState().phase === 'playing') {
      camera.position.set(0, 3.65, 11.45);
      camera.lookAt(0, 1.55, 4.4);
    }
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('crumbleTest') === '1') {
      // Simulate 11.5 seconds of progressive fracture & tumbling for visual QA verification
      let tSim = 0;
      while (tSim < 11.5) {
        tSim += 0.05;
        crumblingArena.step(tSim, 0.05);
      }
      const stats = crumblingArena.getIntactStats();
      useSumoStore.setState({ roundElapsed: 11.5, intactTiles: stats.intact });
    }
  }, [matchId, playerName, customization.color, totalRounds, camera]);

  // PC Mouse (Pointer Lock + Right-Drag TPS Orbit) & Keyboard Controls for Sumo
  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (useGameStore.getState().phase !== 'playing') return;
      if (e.code === 'Space') {
        e.preventDefault();
        sumoInputs.jumpRequested = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        sumoInputs.dashRequested = true;
      } else if (e.code === 'KeyF' || e.code === 'KeyJ') {
        sumoInputs.punchRequested = true;
      } else if (e.code === 'KeyE' || e.code === 'KeyV' || e.code === 'KeyQ') {
        sumoInputs.abilityRequested = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (useGameStore.getState().phase !== 'playing') return;
      audioManager.unlock();
      if (e.button === 0) {
        // Left click ALWAYS punches immediately AND engages smooth TPS Pointer Lock on desktop!
        sumoInputs.punchRequested = true;
        if (document.pointerLockElement !== dom) {
          try {
            dom.requestPointerLock?.();
          } catch {
            // Ignore if browser blocks lock
          }
        }
      } else if (e.button === 2) {
        // Right-mouse drag ALWAYS rotates camera smoothly (never hijacked!)
        draggingCamRef.current = true;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) draggingCamRef.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (useGameStore.getState().phase !== 'playing') return;
      if (document.pointerLockElement === dom) {
        inputState.lookDeltaX += e.movementX;
        inputState.lookDeltaY += e.movementY;
      } else if (draggingCamRef.current) {
        const dx = e.clientX - lastMouseRef.current.x;
        const dy = e.clientY - lastMouseRef.current.y;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        inputState.lookDeltaX += dx * 1.4;
        inputState.lookDeltaY += dy * 1.4;
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onBlur = () => {
      keysRef.current = {};
      draggingCamRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('contextmenu', onContextMenu);
    return () => {
      if (document.pointerLockElement === dom) {
        document.exitPointerLock?.();
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('contextmenu', onContextMenu);
    };
  }, [gl.domElement]);

  useFrame((_, rawDelta) => {
    const game = useGameStore.getState();
    const sumo = useSumoStore.getState();
    const dt = Math.min(rawDelta, 0.05);
    const now = performance.now();

    if (game.phase !== 'playing' || sumo.matchFinished) {
      if (document.pointerLockElement === gl.domElement) {
        document.exitPointerLock?.();
      }
      sumoInputs.punchRequested = false;
      sumoInputs.dashRequested = false;
      sumoInputs.jumpRequested = false;
      sumoInputs.abilityRequested = false;
      inputState.lookDeltaX = 0;
      inputState.lookDeltaY = 0;
      return;
    }

    const camRig = camRigRef.current!;

    // Multiplayer Guest Path MUST run before roundPauseUntil so Host clock skew never freezes Guests!
    if (game.mode === 'multiplayer' && !game.isHost) {
      if (inputState.lookDeltaX !== 0 || inputState.lookDeltaY !== 0) {
        camRig.applyLookDelta(inputState.lookDeltaX, inputState.lookDeltaY, game.settings.sensitivity);
        inputState.lookDeltaX = 0;
        inputState.lookDeltaY = 0;
      }
      crumblingArena.step(sumo.roundElapsed, dt);
      const localGuest = sumo.fighters.find((f) => f.isLocal);
      if (localGuest && localGuest.alive) {
        camRig.update(camera, localGuest.x, localGuest.y, localGuest.z, dt, { isDashing: localGuest.dashUntil > now });
      }
      let sx = inputState.moveX;
      let sy = inputState.moveY;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) sx -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) sx += 1;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) sy += 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) sy -= 1;
      const hasAction =
        sumoInputs.punchRequested || sumoInputs.dashRequested || sumoInputs.jumpRequested || inputState.jumpRequested || sumoInputs.abilityRequested;
      netSyncRef.current += dt;
      if (hasAction || netSyncRef.current >= 0.05) {
        netSyncRef.current = 0;
        socketClient.sendPartyInput({
          moveX: sx,
          moveY: sy,
          camYaw: camRig.yaw,
          punch: sumoInputs.punchRequested,
          dash: sumoInputs.dashRequested,
          jump: sumoInputs.jumpRequested || inputState.jumpRequested,
          ability: sumoInputs.abilityRequested,
        });
        sumoInputs.punchRequested = false;
        sumoInputs.dashRequested = false;
        sumoInputs.jumpRequested = false;
        inputState.jumpRequested = false;
        sumoInputs.abilityRequested = false;
      }
      return;
    }

    // Between-round pause (Host / Solo only)
    if (sumo.roundPauseUntil > 0) {
      if (now >= sumo.roundPauseUntil) {
        if (sumo.round >= sumo.totalRounds) {
          useSumoStore.setState({ matchFinished: true, roundPauseUntil: 0 });
          useGameStore.setState({ phase: 'ended' });
          if (game.mode === 'multiplayer' && game.isHost) {
            socketClient.sendPartySnapshot('sumo', {
              fighters: sumo.fighters,
              icePatches: sumo.icePatches,
              round: sumo.round,
              totalRounds: sumo.totalRounds,
              crumbleSeed: crumblingArena.currentSeed,
              roundElapsed: sumo.roundElapsed,
              roundPauseUntil: 0,
              roundCountdownUntil: 0,
              matchFinished: true,
            });
          }
          audioManager.playVoiceEvent('victory', 'victory');
          emitParticleBurst([0, 3, 0], 'confetti');
        } else {
          camRigRef.current?.reset(0, 0, 5.4, 0, 0.28);
          announcedStartRef.current = false;
          lastCountdownSecRef.current = 4;
          sumo.startNextRound();
        }
      }
      return;
    }

    // 3-second round-start freeze countdown (Round 2, Round 3, etc.)
    if (sumo.roundCountdownUntil > 0) {
      const remMs = sumo.roundCountdownUntil - now;
      sumoInputs.punchRequested = false;
      sumoInputs.dashRequested = false;
      sumoInputs.jumpRequested = false;
      sumoInputs.abilityRequested = false;
      inputState.jumpRequested = false;

      if (inputState.lookDeltaX !== 0 || inputState.lookDeltaY !== 0) {
        camRig.applyLookDelta(inputState.lookDeltaX, inputState.lookDeltaY, game.settings.sensitivity);
        inputState.lookDeltaX = 0;
        inputState.lookDeltaY = 0;
      }
      const localF = sumo.fighters.find((f) => f.isLocal);
      if (localF) {
        camRig.update(camera, localF.x, localF.y, localF.z, dt);
      }

      if (remMs > 0) {
        const sec = Math.ceil(remMs / 1000);
        if (sec !== lastCountdownSecRef.current) {
          lastCountdownSecRef.current = sec;
          audioManager.playSfx('countdown_tick', 0.65, 0.92 + (3 - sec) * 0.08);
          // Trigger lightweight store tick so SumoHUD updates countdown numeral cleanly
          useSumoStore.setState({ roundElapsed: 0 });
        }
        return;
      } else {
        lastCountdownSecRef.current = 0;
        audioManager.playSfx('countdown_go', 0.82);
        useSumoStore.setState({ roundCountdownUntil: 0 });
      }
    }

    // 45ms Hit-Stop freeze frame for punchy impact feel!
    if (sumo.hitStopUntil > now) return;

    // 1. Step organic crumbling stone-tile arena physics
    const nextElapsed = sumo.roundElapsed + dt;
    const crumbleStats = crumblingArena.step(nextElapsed, dt);

    let nextShake = Math.max(0, sumo.cameraShake - dt * 2.8);
    if (crumbleStats.newlyBroken > 0) {
      nextShake = Math.max(nextShake, Math.min(0.45, 0.18 + crumbleStats.newlyBroken * 0.09));
      if (!announcedStartRef.current) {
        announcedStartRef.current = true;
        sumo.setBanner('ZEMİN PARÇALANMAYA BAŞLADI! DİKKAT!', '#f97316', 2200);
      }
    }

    const activeIce = sumo.icePatches.filter((p) => p.expiresAt > now);
    const nextFighters = sumo.fighters.map((f) => ({ ...f, dashHitIds: [...f.dashHitIds] }));
    let nextAbCd = Math.max(0, sumo.abilityCooldown - dt);
    let nextPunchCd = Math.max(0, sumo.punchCooldown - dt);
    let nextDashCd = Math.max(0, sumo.dashCooldown - dt);
    let hitStopUntil = sumo.hitStopUntil;

    // 2. Consume TPS Camera Look Input via AAA TpsCameraRig
    if (inputState.lookDeltaX !== 0 || inputState.lookDeltaY !== 0) {
      camRig.applyLookDelta(inputState.lookDeltaX, inputState.lookDeltaY, game.settings.sensitivity);
      inputState.lookDeltaX = 0;
      inputState.lookDeltaY = 0;
    }

    // Helper: Apply juicy physical knockback launch with escalating Smash-style stagger!
    const applyKnockbackHit = (
      attacker: SumoFighter,
      target: SumoFighter,
      dirX: number,
      dirZ: number,
      horizForce: number,
      upForce: number,
      stunMs: number,
      heavy = false
    ) => {
      const targetIron = target.ironUntil > now;
      const onIce = activeIce.some(
        (p) => p.ownerId !== target.id && Math.hypot(target.x - p.x, target.z - p.z) < p.radius
      );
      const staggerMult = 1 + Math.min(0.65, target.stagger);
      const mult = (targetIron ? 0.24 : 1.0) * staggerMult * (onIce ? 1.25 : 1.0);
      target.vx = target.vx * 0.2 + dirX * horizForce * mult;
      target.vz = target.vz * 0.2 + dirZ * horizForce * mult;
      const postSpd = Math.hypot(target.vx, target.vz);
      if (postSpd > 24.0) {
        const scale = 24.0 / postSpd;
        target.vx *= scale;
        target.vz *= scale;
      }
      target.vy = Math.max(target.vy, upForce * (targetIron ? 0.3 : Math.min(1.2, 0.88 + target.stagger * 0.30)));
      target.grounded = false;
      target.coyoteUntil = 0;
      target.lastHitBy = attacker.id;
      target.lastHitAt = now;
      target.hitFlashUntil = now + 220;
      target.hitStunUntil = now + (targetIron ? 90 : Math.min(240, stunMs * 0.45));
      target.knockbackUntil = now + (targetIron ? 140 : stunMs);
      target.stagger = Math.min(0.65, target.stagger + (heavy ? 0.24 : 0.16));
      target.kbDirX = dirX;
      target.kbDirZ = dirZ;

      emitParticleBurst([target.x, target.y + 1.05, target.z], 'punch');
      if (heavy || target.stagger >= 0.55) {
        emitParticleBurst([target.x, target.y + 0.8, target.z], 'shockwave');
      }
      const involvesLocal = attacker.isLocal || target.isLocal;
      const punchVol = involvesLocal ? (heavy ? 0.92 : 0.82) : 0.26;
      audioManager.playSfx('punch', punchVol, heavy ? 0.78 : 0.96 + Math.random() * 0.12);
      if (involvesLocal) {
        hitStopUntil = now + (heavy ? 58 : 42);
        nextShake = Math.max(nextShake, heavy ? 0.78 : 0.45);
        haptics.sniperShot();
      }
    };

    const doPunch = (attacker: SumoFighter, boostMult = 1.0) => {
      attacker.punchUntil = now + 260;
      const fx = Math.sin(attacker.yaw);
      const fz = Math.cos(attacker.yaw);
      const isGiant = attacker.giantGloveArmed;

      // Crisp forward micro-lunge on punch (only when not stunned)
      if (attacker.hitStunUntil < now) {
        attacker.vx += fx * 4.5;
        attacker.vz += fz * 4.5;
      }

      const isIron = attacker.ironUntil > now;
      const isGold = attacker.goldBeltUntil > now;
      // Airborne Meteor Jump-Punch bonus!
      const isAirPunch = !attacker.grounded && attacker.y > 0.35;
      const horizForce =
        9.6 *
        boostMult *
        (isGiant ? 1.50 : 1.0) *
        (isIron ? 1.2 : 1.0) *
        (isGold ? 1.2 : 1.0) *
        (isAirPunch ? 1.12 : 1.0);
      const upForce = (isGiant ? 5.2 : 3.4) * (isIron ? 1.12 : 1.0);
      const stunMs = isGiant ? 480 : 340;
      const maxRange = isGiant ? 2.35 : 1.75;

      let landed = false;
      for (const target of nextFighters) {
        if (target.id === attacker.id || !target.alive) continue;
        const dx = target.x - attacker.x;
        const dz = target.z - attacker.z;
        const dy = Math.abs(target.y - attacker.y);
        const dist = Math.hypot(dx, dz);
        if (dist < maxRange && dy < 1.9) {
          const dirX = dist > 0.05 ? dx / dist : fx;
          const dirZ = dist > 0.05 ? dz / dist : fz;
          // Crisp front cone OR close point-blank (< 0.95m) — realistic melee contact!
          const dot = dirX * fx + dirZ * fz;
          if (dot > 0.25 || dist < 0.95) {
            const blendX = dirX * 0.72 + fx * 0.28;
            const blendZ = dirZ * 0.72 + fz * 0.28;
            const bLen = Math.hypot(blendX, blendZ) || 1;
            applyKnockbackHit(
              attacker,
              target,
              blendX / bLen,
              blendZ / bLen,
              horizForce,
              upForce,
              stunMs,
              isGiant || isIron
            );
            landed = true;
          }
        }
      }
      // Giant Glove only consumes charge when a punch actually lands (never wasted on whiff!)
      if (landed && isGiant) {
        attacker.giantGloveArmed = false;
      }
      if (!landed && attacker.isLocal) {
        audioManager.playSfx('whoosh', 0.42, 1.12);
      }
    };

    // 3. Process Local Player Input (Camera-Relative TPS Movement + Jump + Dash + Punch + Ability!)
    const local = nextFighters.find((f) => f.isLocal);
    if (local && local.alive) {
      // Raw stick/WASD input in camera screen space: strafeX (+right), forwardY (+forward)
      let strafeX = inputState.moveX;
      let forwardY = inputState.moveY;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) strafeX -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) strafeX += 1;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) forwardY += 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) forwardY -= 1;

      const inputLen = Math.hypot(strafeX, forwardY);
      const inKb = local.knockbackUntil > now;

      // Camera forward & right projected on XZ plane (for camYaw = 0: cam is at +Z, looking along -Z)
      const camFwdX = -Math.sin(camRig.yaw);
      const camFwdZ = -Math.cos(camRig.yaw);
      const camRightX = Math.cos(camRig.yaw);
      const camRightZ = -Math.sin(camRig.yaw);

      let worldMoveX = 0;
      let worldMoveZ = 0;
      if (inputLen > 0.08) {
        const nx = strafeX / inputLen;
        const ny = forwardY / inputLen;
        worldMoveX = camRightX * nx + camFwdX * ny;
        worldMoveZ = camRightZ * nx + camFwdZ * ny;
        const wLen = Math.hypot(worldMoveX, worldMoveZ) || 1;
        worldMoveX /= wLen;
        worldMoveZ /= wLen;

        // Smooth character yaw rotation toward movement direction
        const targetYaw = Math.atan2(worldMoveX, worldMoveZ);
        const diff = Math.atan2(Math.sin(targetYaw - local.yaw), Math.cos(targetYaw - local.yaw));
        local.yaw += diff * (1 - Math.exp(-15 * dt));
      }

      const onIce = activeIce.some(
        (p) => p.ownerId !== local.id && Math.hypot(local.x - p.x, local.z - p.z) < p.radius
      );
      const maxWalkSpd = local.ironUntil > now ? 6.6 : 8.8;
      // Reduced DI/air-control during knockback stun so punches have authentic weight!
      const controlMult = inKb ? 0.22 : !local.grounded ? 0.48 : 1.0;
      const accel = (onIce ? 11.5 : 54.0) * controlMult;

      if (inputLen > 0.08 && local.dashUntil < now) {
        local.vx += worldMoveX * accel * dt;
        local.vz += worldMoveZ * accel * dt;
      }

      // Clamp normal walking speed ONLY when NOT dashing and NOT in knockback!
      const curSpd = Math.hypot(local.vx, local.vz);
      if (curSpd > maxWalkSpd && local.dashUntil < now && !inKb && local.grounded) {
        const damp = 1 - Math.exp(-(onIce ? 0.8 : 9.0) * dt);
        local.vx = THREE.MathUtils.lerp(local.vx, (local.vx / curSpd) * maxWalkSpd, damp);
        local.vz = THREE.MathUtils.lerp(local.vz, (local.vz / curSpd) * maxWalkSpd, damp);
      }

      // Emit custom particle trail behind moving local fighter
      if (game.customization.trail !== 'none' && inputLen > 0.2) {
        trailTimerRef.current += dt;
        if (trailTimerRef.current > 0.06) {
          trailTimerRef.current = 0;
          emitTrailParticle([local.x, local.y, local.z], game.customization.trail);
        }
      }

      // Jump with 120ms Jump Buffer + 130ms Coyote Time!
      if (sumoInputs.jumpRequested || inputState.jumpRequested) {
        sumoInputs.jumpRequested = false;
        inputState.jumpRequested = false;
        local.jumpBufferUntil = now + 120;
      }
      if (local.jumpBufferUntil > now && (local.grounded || local.coyoteUntil > now)) {
        local.jumpBufferUntil = 0;
        local.coyoteUntil = 0;
        local.grounded = false;
        local.vy = 10.6;
        audioManager.playSfx('whoosh', 0.45, 1.35);
        emitParticleBurst([local.x, local.y + 0.1, local.z], 'dust');
      }

      // 120ms Input Buffers for Punch & Dash (never eats early presses!)
      if (sumoInputs.punchRequested) {
        sumoInputs.punchRequested = false;
        local.punchBufferUntil = now + 120;
      }
      if (sumoInputs.dashRequested) {
        sumoInputs.dashRequested = false;
        local.dashBufferUntil = now + 120;
      }

      // Punch — blocked during hitstun or active dash so dash+punch can't double-stack!
      if (local.punchBufferUntil > now && nextPunchCd <= 0 && local.hitStunUntil < now && local.dashUntil < now) {
        local.punchBufferUntil = 0;
        nextPunchCd = 0.48;
        if (inputLen < 0.1) {
          local.yaw = Math.atan2(camFwdX, camFwdZ);
        }
        doPunch(local, 1.0);
      }

      // Shoulder-Tackle Dash — blocked during 220ms hitstun, blends into velocity for clutch edge recovery!
      if (local.dashBufferUntil > now && nextDashCd <= 0 && local.hitStunUntil < now) {
        local.dashBufferUntil = 0;
        nextDashCd = 1.9;
        const dashDirX = inputLen > 0.1 ? worldMoveX : camFwdX;
        const dashDirZ = inputLen > 0.1 ? worldMoveZ : camFwdZ;
        const dashSpd = local.ironUntil > now ? 16.0 : 20.5;
        local.yaw = Math.atan2(dashDirX, dashDirZ);
        local.dashUntil = now + 280;
        local.dashHitIds = [];
        local.vx = (inKb ? local.vx * 0.35 : 0) + dashDirX * dashSpd;
        local.vz = (inKb ? local.vz * 0.35 : 0) + dashDirZ * dashSpd;
        local.vy = Math.max(local.vy, 2.4);
        audioManager.playSfx('whoosh', 0.72, 0.95);
        emitParticleBurst([local.x, local.y + 0.4, local.z], 'dust');
      }

      // Sumo Special Ability
      if (sumoInputs.abilityRequested && nextAbCd <= 0) {
        sumoInputs.abilityRequested = false;
        const ab = sumo.localAbility;
        nextAbCd = ab.cooldown;
        audioManager.playSfx('powerup', 0.8);
        if (ab.id === 'iron_body') {
          local.ironUntil = now + 4000;
          sumo.setBanner('DEMİR MOD AKTİF! (3x AĞIRLIK)', '#94a3b8', 1800);
        } else if (ab.id === 'gold_belt') {
          local.goldBeltUntil = now + 8000;
          sumo.setBanner('ALTIN KEMER! 2X PUAN AKTİF!', '#facc15', 1800);
        } else if (ab.id === 'sumo_shockwave') {
          audioManager.playSfx('slam', 0.92);
          emitParticleBurst([local.x, local.y + 0.4, local.z], 'shockwave');
          nextShake = Math.max(nextShake, 0.92);
          local.vy = Math.max(local.vy, 4.2);
          for (const t of nextFighters) {
            if (t.id === local.id || !t.alive) continue;
            const dx = t.x - local.x;
            const dz = t.z - local.z;
            const d = Math.hypot(dx, dz);
            if (d < 5.2 && d > 0.05) {
              const falloff = 1 - (d / 5.2) * 0.45;
              applyKnockbackHit(local, t, dx / d, dz / d, 14.5 * falloff, 4.8 * falloff, 460, true);
            }
          }
          sumo.setBanner('SUMO ŞOK DALGASI!', '#f97316', 1600);
        } else if (ab.id === 'giant_glove') {
          local.giantGloveArmed = true;
          sumo.setBanner('DEV ELDİVEN HAZIR! SONRAKİ İSABET 2X!', '#ef4444', 1800);
        } else if (ab.id === 'ice_trap') {
          // Toss ice trap 2.6m ahead of fighter so rivals slip into it!
          const tx = local.x + Math.sin(local.yaw) * 2.6;
          const tz = local.z + Math.cos(local.yaw) * 2.6;
          activeIce.push({
            id: `ice-${now}`,
            ownerId: local.id,
            x: tx,
            z: tz,
            radius: 2.6,
            expiresAt: now + 6000,
          });
          sumo.setBanner('KAYGAN BUZ TUZAĞI FIRLATILDI!', '#38bdf8', 1600);
        }
      }
      sumoInputs.punchRequested = false;
      sumoInputs.dashRequested = false;
      sumoInputs.jumpRequested = false;
      sumoInputs.abilityRequested = false;
    }

    // 3b. Host drives Remote Human players from Socket.io party:input!
    if (game.mode === 'multiplayer' && game.isHost) {
      for (const rf of nextFighters) {
        if (!rf.isRemoteHuman || !rf.alive) continue;
        const inp = socketClient.consumeRemotePartyInput(rf.id);
        if (!inp) continue;
        const inKb = rf.knockbackUntil > now;
        const mag = Math.hypot(inp.moveX, inp.moveY);
        const cfX = -Math.sin(inp.camYaw);
        const cfZ = -Math.cos(inp.camYaw);
        const crX = Math.cos(inp.camYaw);
        const crZ = -Math.sin(inp.camYaw);
        if (mag > 0.08) {
          const nx = inp.moveX / mag;
          const ny = inp.moveY / mag;
          const wx = crX * nx + cfX * ny;
          const wz = crZ * nx + cfZ * ny;
          const wl = Math.hypot(wx, wz) || 1;
          const dirX = wx / wl;
          const dirZ = wz / wl;
          const ty = Math.atan2(dirX, dirZ);
          let diff = ty - rf.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rf.yaw += diff * (1 - Math.exp(-16 * dt));
          const acc = (rf.grounded ? 52 : 24) * (inKb ? 0.35 : 1);
          rf.vx += dirX * acc * dt;
          rf.vz += dirZ * acc * dt;
          const sp = Math.hypot(rf.vx, rf.vz);
          if (rf.grounded && sp > 8.8 && !inKb) {
            rf.vx = (rf.vx / sp) * 8.8;
            rf.vz = (rf.vz / sp) * 8.8;
          }
        }
        if (inp.jump && rf.grounded && rf.hitStunUntil < now) {
          rf.grounded = false;
          rf.vy = 10.6;
        }
        if (inp.punch && rf.hitStunUntil < now && rf.punchUntil < now) {
          doPunch(rf, 1.0);
        }
        if (inp.dash && rf.hitStunUntil < now && rf.dashUntil < now) {
          rf.dashUntil = now + 260;
          rf.dashHitIds = [];
          rf.vx = Math.sin(rf.yaw) * 18.5;
          rf.vz = Math.cos(rf.yaw) * 18.5;
        }
        if (inp.ability && rf.hitStunUntil < now && rf.ironUntil < now) {
          // Remote human Shockwave burst (clean 5.4m radial push!)
          emitParticleBurst([rf.x, rf.y + 0.9, rf.z], 'shockwave');
          audioManager.playSfx('punch', 0.85, 0.72);
          for (const t of nextFighters) {
            if (t.id === rf.id || !t.alive || Math.abs(t.y - rf.y) > 2.2) continue;
            const d = Math.hypot(t.x - rf.x, t.z - rf.z);
            if (d < 5.4) {
              const nx = d > 0.05 ? (t.x - rf.x) / d : Math.sin(rf.yaw);
              const nz = d > 0.05 ? (t.z - rf.z) / d : Math.cos(rf.yaw);
              applyKnockbackHit(rf, t, nx, nz, 12.2, 7.6, 560, true);
            }
          }
          rf.ironUntil = now + 2500;
        }
      }
    }

    // 4. Smart Sumo AI Bots (Tile-Aware! Avoid crumbling holes, jump gaps, and throw juicy punches!)
    for (const bot of nextFighters) {
      if (bot.isLocal || bot.isRemoteHuman || !bot.alive) continue;
      bot.aiCooldown = Math.max(0, bot.aiCooldown - dt);
      bot.aiJumpCooldown = Math.max(0, bot.aiJumpCooldown - dt);
      const inKb = bot.knockbackUntil > now;

      const under = crumblingArena.getGroundSupportAt(bot.x, bot.z);
      const distCenter = Math.hypot(bot.x, bot.z);

      let targetX = 0;
      let targetZ = 0;

      // Priority 1: Escape shaking tiles or outer drop-off!
      if (under !== 'solid' || distCenter > 8.6) {
        targetX = 0;
        targetZ = 0;
        // Jump inward if standing on a cracking slab!
        if (under === 'shaking' && bot.grounded && bot.aiJumpCooldown <= 0) {
          bot.grounded = false;
          bot.vy = 9.4;
          bot.aiJumpCooldown = 1.8;
        }
      } else {
        // Chase nearest alive rival on solid ground
        let bestDist = 999;
        for (const other of nextFighters) {
          if (other.id === bot.id || !other.alive) continue;
          const d = Math.hypot(other.x - bot.x, other.z - bot.z);
          if (d < bestDist) {
            bestDist = d;
            targetX = other.x;
            targetZ = other.z;
          }
        }
        if (bestDist < 1.75 && bot.aiCooldown <= 0 && !inKb) {
          bot.aiCooldown = 1.2 + Math.random() * 0.75;
          doPunch(bot, 0.9);
        }
      }

      const dx = targetX - bot.x;
      const dz = targetZ - bot.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.25) {
        const nx = dx / d;
        const nz = dz / d;
        // Look-ahead check: if next step is a void hole, veer toward center!
        const ahead = crumblingArena.getGroundSupportAt(bot.x + nx * 1.4, bot.z + nz * 1.4);
        let moveX = nx;
        let moveZ = nz;
        if (ahead === 'void' && distCenter > 3.2) {
          moveX = -bot.x / distCenter;
          moveZ = -bot.z / distCenter;
        }
        const ctrl = inKb ? 0.16 : !bot.grounded ? 0.38 : 1.0;
        bot.vx += moveX * 36 * ctrl * dt;
        bot.vz += moveZ * 36 * ctrl * dt;

        // Clamp normal bot walk speed ONLY when NOT in knockback!
        const bSpd = Math.hypot(bot.vx, bot.vz);
        if (!inKb && bot.grounded && bSpd > 7.4) {
          const damp = 1 - Math.exp(-8 * dt);
          bot.vx = THREE.MathUtils.lerp(bot.vx, (bot.vx / bSpd) * 7.4, damp);
          bot.vz = THREE.MathUtils.lerp(bot.vz, (bot.vz / bSpd) * 7.4, damp);
        }

        const ty = Math.atan2(moveX, moveZ);
        const diff = Math.atan2(Math.sin(ty - bot.yaw), Math.cos(ty - bot.yaw));
        bot.yaw += diff * (1 - Math.exp(-10 * dt));
      }
    }

    // 5. Continuous Dash Shoulder-Tackle Hit Detection!
    for (const attacker of nextFighters) {
      if (!attacker.alive || attacker.dashUntil <= now) continue;
      const spd = Math.hypot(attacker.vx, attacker.vz);
      if (spd < 6) continue;
      for (const target of nextFighters) {
        if (target.id === attacker.id || !target.alive) continue;
        if (attacker.dashHitIds.includes(target.id)) continue;
        const dx = target.x - attacker.x;
        const dz = target.z - attacker.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.55 && Math.abs(target.y - attacker.y) < 1.8) {
          attacker.dashHitIds.push(target.id);
          const dirX = dist > 0.05 ? dx / dist : attacker.vx / spd;
          const dirZ = dist > 0.05 ? dz / dist : attacker.vz / spd;
          const isGold = attacker.goldBeltUntil > now;
          const isIron = attacker.ironUntil > now;
          const dashForce = 13.2 * (isGold ? 1.15 : 1.0) * (isIron ? 1.2 : 1.0);
          applyKnockbackHit(attacker, target, dirX, dirZ, dashForce, 4.4, 440, true);
        }
      }
    }

    // 6. Integrate Realistic Physics: Ground vs Air Drag, Knockback Skid, Per-Tile Support & Ring-Outs!
    skidDustTimerRef.current += dt;
    const emitSkid = skidDustTimerRef.current > 0.075;
    if (emitSkid) skidDustTimerRef.current = 0;

    for (const f of nextFighters) {
      if (!f.alive) continue;

      const onIce =
        f.grounded &&
        activeIce.some((p) => p.ownerId !== f.id && Math.hypot(f.x - p.x, f.z - p.z) < p.radius);
      const inKb = f.knockbackUntil > now;
      const inDash = f.dashUntil > now;

      // Distinct physically realistic damping:
      // - Airborne: minimal air drag -> true flying knockback arcs!
      // - Knockback skid on ground: low skid friction -> long dramatic slides toward edge!
      // - Ice trap: almost zero friction -> cartoon slip-out!
      // - Normal walking: crisp snappy stop!
      let dragRate = 9.5;
      if (!f.grounded) dragRate = 1.45;
      else if (inDash) dragRate = 2.0;
      else if (onIce) dragRate = 1.15;
      else if (inKb) dragRate = 4.2;

      const damp = Math.exp(-dragRate * dt);
      f.vx *= damp;
      f.vz *= damp;

      if (emitSkid && f.grounded && inKb && Math.hypot(f.vx, f.vz) > 4.5) {
        emitParticleBurst([f.x, 0.08, f.z], 'dust');
      }

      // Gentle stagger decay when untouched for > 2.5s
      if (f.stagger > 0 && now - f.lastHitAt > 2500) {
        f.stagger = Math.max(0, f.stagger - dt * 0.18);
      }

      f.x += f.vx * dt;
      f.z += f.vz * dt;

      // Exact O(1) per-tile floor support check!
      const support = crumblingArena.getGroundSupportAt(f.x, f.z);
      const prevY = f.y;
      const prevVy = f.vy;

      f.vy -= 26.0 * dt;
      f.y += f.vy * dt;

      if (support !== 'void' && prevY >= -0.35 && f.y <= 0 && f.vy <= 0) {
        // Landed or standing on an intact / shaking tile!
        if (!f.grounded && prevVy < -6.0) {
          emitParticleBurst([f.x, 0.06, f.z], 'dust');
        }
        f.y = 0;
        f.vy = 0;
        f.grounded = true;
        f.coyoteUntil = now + 130;
      } else {
        // Airborne or falling through a freshly crumbled hole!
        if (f.y < -0.08 || support === 'void') {
          f.grounded = false;
        }
        if (f.y < -8.0) {
          f.alive = false;
          audioManager.playVoiceEvent('sumo_ringout', 'fall_whistle');
          if (f.lastHitBy && now - f.lastHitAt < 5000) {
            const killer = nextFighters.find((k) => k.id === f.lastHitBy);
            if (killer) {
              const pts = killer.goldBeltUntil > now ? 200 : 100;
              killer.score += pts;
              killer.knockouts += 1;
              sumo.setBanner(`${killer.name} → ${f.name} RİNG DIŞI (+${pts})`, '#f97316', 1800);
            }
          } else {
            sumo.setBanner(`${f.name} DÜŞTÜ!`, '#ef4444', 1500);
          }
        }
      }
    }

    // 7. Elastic Fighter-to-Fighter Body Collision with Momentum Transfer!
    for (let i = 0; i < nextFighters.length; i++) {
      for (let j = i + 1; j < nextFighters.length; j++) {
        const a = nextFighters[i];
        const b = nextFighters[j];
        if (!a.alive || !b.alive) continue;
        if (Math.abs(a.y - b.y) > 1.7) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const minSep = 0.96;
        if (d > 0.001 && d < minSep) {
          const nx = dx / d;
          const nz = dz / d;
          const overlap = (minSep - d) * 0.5;
          const aIron = a.ironUntil > now ? 0.25 : 1.0;
          const bIron = b.ironUntil > now ? 0.25 : 1.0;
          const tot = aIron + bIron;
          a.x -= nx * overlap * 2 * (aIron / tot);
          a.z -= nz * overlap * 2 * (aIron / tot);
          b.x += nx * overlap * 2 * (bIron / tot);
          b.z += nz * overlap * 2 * (bIron / tot);

          // Elastic velocity bump along collision normal
          const rvx = b.vx - a.vx;
          const rvz = b.vz - a.vz;
          const velAlong = rvx * nx + rvz * nz;
          if (velAlong < 0) {
            const jImp = -1.25 * velAlong / tot;
            a.vx -= nx * jImp * aIron;
            a.vz -= nz * jImp * aIron;
            b.vx += nx * jImp * bIron;
            b.vz += nz * jImp * bIron;
          }
        }
      }
    }

    // 8. Check Round End (<= 1 alive fighter remaining)
    const aliveList = nextFighters.filter((f) => f.alive);
    let roundPauseUntil = sumo.roundPauseUntil;
    if (aliveList.length <= 1) {
      if (aliveList.length === 1) {
        aliveList[0].score += 150;
        sumo.setBanner(`RAUND KAZANANI: ${aliveList[0].name}! (+150)`, '#22c55e', 2600);
        emitParticleBurst([aliveList[0].x, aliveList[0].y + 1.5, aliveList[0].z], 'confetti');
        audioManager.playSfx('confetti', 0.75);
      } else {
        sumo.setBanner('BERABERE!', '#facc15', 2200);
      }
      roundPauseUntil = now + 2600;
    }

    // 9. Smooth Third-Person Character Camera via AAA TpsCameraRig
    const sx = (Math.random() - 0.5) * nextShake * 0.55;
    const sy = (Math.random() - 0.5) * nextShake * 0.45;

    if (local && local.alive) {
      camRig.update(camera, local.x, local.y, local.z, dt, {
        isDashing: local.dashUntil > now,
        shake: nextShake,
      });
    } else {
      // Eliminated -> smoothly pull out to calm spectate camera over the crumbling Dohyo
      spectateAngleRef.current += dt * 0.22;
      _camDesired.set(
        Math.sin(spectateAngleRef.current) * 14.5 + sx,
        10.5 + sy,
        Math.cos(spectateAngleRef.current) * 14.5
      );
      camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      _smoothLook.lerp(_spectateCenter, 1 - Math.exp(-4 * dt));
      camera.lookAt(_smoothLook);
    }

    useSumoStore.setState({
      roundElapsed: nextElapsed,
      intactTiles: crumbleStats.intactCount,
      shakingTiles: crumbleStats.shakingCount,
      fighters: nextFighters,
      icePatches: activeIce,
      abilityCooldown: nextAbCd,
      punchCooldown: nextPunchCd,
      dashCooldown: nextDashCd,
      hitStopUntil,
      cameraShake: nextShake,
      roundPauseUntil,
    });

    if (game.mode === 'multiplayer' && game.isHost) {
      netSyncRef.current += dt;
      if (netSyncRef.current >= 0.05) {
        netSyncRef.current = 0;
        socketClient.sendPartySnapshot('sumo', {
          fighters: nextFighters,
          icePatches: activeIce,
          crumbleSeed: crumblingArena.currentSeed,
          round: sumo.round,
          roundElapsed: nextElapsed,
          intactTiles: crumbleStats.intactCount,
          shakingTiles: crumbleStats.shakingCount,
          roundPauseUntil,
          roundCountdownUntil: sumo.roundCountdownUntil,
          matchFinished: sumo.matchFinished,
        });
      }
    }
  });

  const leaderId = useMemo(() => {
    let best: SumoFighter | null = null;
    for (const f of fighters) {
      if (!best || f.score > best.score) best = f;
    }
    return best && best.score > 0 ? best.id : null;
  }, [fighters]);

  const shadowSize = quality === 'high' ? 2048 : 1024;

  return (
    <group>
      <SumoStadiumEnvironment
        marqueeTex={marqueeTex}
        spotBeamMat={spotBeamMat}
        shadowSize={shadowSize}
        quality={quality}
      />

      {/* === 88-TILE FRACTURING & CRUMBLING STONE/TIMBER SUMO DOHYO ARENA! === */}
      <CrumblingSumoArena />

      {/* Slippery Ice Traps */}
      {icePatches.map((patch) => (
        <mesh key={patch.id} position={[patch.x, 0.04, patch.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[patch.radius, 24]} />
          <meshPhysicalMaterial
            color="#7dd3fc"
            emissive="#0ea5e9"
            emissiveIntensity={0.45}
            roughness={0.06}
            metalness={0.1}
            clearcoat={1}
            transparent
            opacity={0.78}
          />
        </mesh>
      ))}

      {/* Sumo Fighters (eliminated fighters vanish cleanly until next round!) */}
      {(phase === 'intro' || phase === 'playing') &&
        fighters.filter((f) => f.alive).map((f) => <SumoCharacterMesh key={f.id} fighter={f} isLeader={f.id === leaderId} />)}
    </group>
  );
};
