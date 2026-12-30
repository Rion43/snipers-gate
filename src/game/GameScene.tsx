import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier';
import { SceneGraphics } from './SceneGraphics';
import { MapScene } from './MapScene';
import { ToyRoomMap } from './ToyRoomMap';
import { KitchenMap } from './KitchenMap';
import { PoolPartyMap } from './PoolPartyMap';
import { CandyLandMap } from './CandyLandMap';
import { ChaosEntities } from './ChaosEntities';
import { disposeDaytimeTextures } from './daytimeTextures';
import { RunnerController } from './RunnerController';
import { SniperController } from './SniperController';
import { RunnerAI } from './RunnerAI';
import { SniperAI } from './SniperAI';
import { SniperLaser } from './SniperLaser';
import { TacticalItems } from './TacticalItems';
import { ParticleSystem } from './ParticleSystem';
import { RunnerAvatar } from './RunnerAvatar';
import { IntroCameraDirector } from './IntroCameraDirector';
import { SumoScene } from '../modes/sumo/SumoScene';
import { ColorDropScene } from '../modes/colorDrop/ColorDropScene';
import { CrownScene } from '../modes/crown/CrownScene';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../audio/soundEngine';


const IS_MOBILE =
  typeof window !== 'undefined' &&
  (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    window.matchMedia?.('(pointer: coarse)').matches);

function MenuOrbitCamera() {
  const { camera } = useThree();
  const phase = useGameStore((s) => s.phase);
  const partyMode = useGameStore((s) => s.partyMode);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const isThumbShot =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('thumbShot') === '1';

  useFrame(({ clock }) => {
    if (phase !== 'menu' && phase !== 'lobby') return;
    if (isThumbShot && partyMode === 'sniper') {
      const persp = camera as THREE.PerspectiveCamera;
      if (persp.fov !== 48) {
        persp.fov = 48;
        persp.updateProjectionMatrix();
      }
      if (selectedMap === 'toyroom') {
        camera.position.set(6.8, 3.3, 6.2);
        camera.lookAt(-2.2, 1.5, -13.0);
      } else if (selectedMap === 'kitchen') {
        camera.position.set(6.4, 3.6, -13.2);
        camera.lookAt(-1.8, 1.7, -23.5);
      } else if (selectedMap === 'pool') {
        camera.position.set(0, 5.2, 6.0);
        camera.lookAt(0, 2.2, -26.0);
      } else if (selectedMap === 'candy') {
        camera.position.set(5.2, 3.8, -11.5);
        camera.lookAt(-4.5, 2.6, -24.5);
      }
      return;
    }
    const t = clock.elapsedTime * 0.18;
    if (partyMode === 'sumo') {
      camera.position.set(Math.sin(t) * 14, 12.5 + Math.sin(t * 0.6) * 0.8, Math.cos(t) * 14);
      camera.lookAt(0, 0.4, 0);
    } else if (partyMode === 'colorDrop') {
      camera.position.set(Math.sin(t * 0.8) * 5.5, 16.5, 15.5 + Math.cos(t * 0.8) * 1.5);
      camera.lookAt(0, 0.8, -1.5);
    } else if (partyMode === 'crown') {
      camera.position.set(Math.sin(t) * 18.5, 11.5 + Math.sin(t * 0.6) * 0.9, Math.cos(t) * 18.5);
      camera.lookAt(0, 2.2, 0);
    } else if (selectedMap === 'classic') {
      camera.position.set(Math.sin(t) * 18, 13.5 + Math.sin(t * 0.7) * 1.8, 32 + Math.cos(t) * 8);
      camera.lookAt(0, 4, -28);
    } else {
      camera.position.set(Math.sin(t) * 3.2, 7.2 + Math.sin(t * 0.65) * 0.6, 14 + Math.cos(t) * 4.0);
      camera.lookAt(0, 1.8, -28);
    }
  });

  return null;
}

function MatchLoop() {
  const alarmBeepTimerRef = useRef(0);

  useFrame((_, rawDelta) => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing') return;
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;
    store.tickMatch(dt);

    if (store.alarmActive) {
      alarmBeepTimerRef.current += rawDelta;
      if (alarmBeepTimerRef.current >= 1.25) {
        alarmBeepTimerRef.current = 0;
        soundEngine.playAlarmBeep();
      }
    }
  });

  return null;
}

function InterpolatedRemoteRunner({ runner }: { runner: import('../store/gameStore').RunnerState }) {
  const grpRef = useRef<THREE.Group>(null);
  const posRef = useRef(new THREE.Vector3(...runner.position));
  const yawRef = useRef(runner.rotationY);

  useFrame((_, rawDelta) => {
    if (!grpRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-16 * dt);
    posRef.current.x = THREE.MathUtils.lerp(posRef.current.x, runner.position[0], alpha);
    posRef.current.y = THREE.MathUtils.lerp(posRef.current.y, runner.position[1], alpha);
    posRef.current.z = THREE.MathUtils.lerp(posRef.current.z, runner.position[2], alpha);
    let diff = runner.rotationY - yawRef.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    yawRef.current += diff * alpha;
    grpRef.current.position.copy(posRef.current);
    grpRef.current.rotation.y = yawRef.current;
  });

  return (
    <group ref={grpRef} position={runner.position} rotation={[0, runner.rotationY, 0]}>
      <RunnerAvatar runner={runner} showThermalSilhouette />
    </group>
  );
}

function RemoteRunners() {
  const runners = useGameStore((s) => s.runners);
  const remotes = useMemo(
    () => Object.values(runners).filter((r) => !r.isLocal && !r.isBot),
    [runners]
  );

  return (
    <group>
      {remotes.map((r) => (
        <InterpolatedRemoteRunner key={r.id} runner={r} />
      ))}
    </group>
  );
}


export const GameScene: React.FC = () => {
  const role = useGameStore((s) => s.role);
  const mode = useGameStore((s) => s.mode);
  const partyMode = useGameStore((s) => s.partyMode);
  const phase = useGameStore((s) => s.phase);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const quality = useGameStore((s) => s.settings.quality);

  React.useEffect(() => {
    if (partyMode !== 'sniper' || selectedMap === 'classic') {
      disposeDaytimeTextures();
    }
  }, [partyMode, selectedMap]);
  const timeScale = useGameStore((s) => s.timeScale);

  // Crisp Retina-aware fixed DPR + preserveDrawingBuffer prevents iOS Safari 1-frame black WebGL compositor blinks!
  const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const stableDpr = IS_MOBILE
    ? quality === 'low'
      ? 1.15
      : Math.min(nativeDpr, 1.5)
    : quality === 'low'
    ? 1.2
    : quality === 'high'
    ? Math.min(nativeDpr, 2.0)
    : Math.min(nativeDpr, 1.6);

  const isPlaying = phase === 'playing' || phase === 'slowmo';
  const isInMatch = phase === 'intro' || isPlaying;

  return (
    <Canvas
      shadows={quality !== 'low' ? 'soft' : false}
      dpr={stableDpr}
      camera={{ fov: 62, near: 0.1, far: 260, position: [14, 15, 40] }}
      gl={{
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
        });
      }}
      style={{ width: '100%', height: '100%' }}
    >
      {/* Dynamic Scene Background */}
      <color
        attach="background"
        args={[
          partyMode === 'sumo'
            ? '#060913'
            : partyMode === 'colorDrop'
            ? '#111827'
            : partyMode === 'crown'
            ? '#7dd3fc'
            : selectedMap === 'toyroom'
            ? '#bfe8ff'
            : selectedMap === 'kitchen'
            ? '#d8f2ff'
            : selectedMap === 'pool'
            ? '#7dd3fc'
            : selectedMap === 'candy'
            ? '#fbcfe8'
            : '#121518',
        ]}
      />

      {/* Keep Sniper Physics world mounted & paused when viewing other modes in menu — prevents expensive 2-second Rapier WASM trimesh rebuilds on iPhone! */}
      <group visible={partyMode === 'sniper'}>
        <Physics
          paused={partyMode !== 'sniper'}
          gravity={[0, -9.81, 0]}
          timeStep={isPlaying ? (1 / 60) * timeScale : 1 / 60}
        >
          {/* Explicit CuboidCollider ground (top at y = 0.0) — NEVER use visible={false} with auto colliders! */}
          <RigidBody type="fixed" colliders={false} name="courtyard-ground">
            <CuboidCollider args={[60, 1, 80]} position={[0, -1, 0]} friction={1} />
          </RigidBody>
          <React.Suspense fallback={null}>
            {selectedMap === 'classic' && <MapScene />}
            {selectedMap === 'toyroom' && <ToyRoomMap />}
            {selectedMap === 'kitchen' && <KitchenMap />}
            {selectedMap === 'pool' && <PoolPartyMap />}
            {selectedMap === 'candy' && <CandyLandMap />}
          </React.Suspense>
          <React.Suspense fallback={null}>
            {partyMode === 'sniper' && isInMatch && <ChaosEntities />}
          </React.Suspense>
          <React.Suspense fallback={null}>
            {partyMode === 'sniper' && isInMatch && role === 'runner' && <RunnerController />}
            {partyMode === 'sniper' && isInMatch && role === 'sniper' && <SniperController />}
          </React.Suspense>
        </Physics>

        {partyMode === 'sniper' && (
          <>
            <React.Suspense fallback={null}>
              {isInMatch && <RunnerAI />}
              {isPlaying && mode === 'runner_solo' && <SniperAI />}
              {isInMatch && <RemoteRunners />}
              {isPlaying && <SniperLaser />}
              {isPlaying && <TacticalItems />}
            </React.Suspense>
            <MatchLoop />
          </>
        )}
      </group>

      {partyMode === 'sumo' && (
        <React.Suspense fallback={null}>
          <SumoScene />
        </React.Suspense>
      )}
      {partyMode === 'colorDrop' && (
        <React.Suspense fallback={null}>
          <ColorDropScene />
        </React.Suspense>
      )}
      {partyMode === 'crown' && (
        <React.Suspense fallback={null}>
          <CrownScene />
        </React.Suspense>
      )}

      <React.Suspense fallback={null}>
        <MenuOrbitCamera />
        <IntroCameraDirector />
        <ParticleSystem />
      </React.Suspense>

      <SceneGraphics />
    </Canvas>
  );
};
