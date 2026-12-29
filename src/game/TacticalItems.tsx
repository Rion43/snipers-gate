import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getMapBounds } from './mapData';
import { useGameStore } from '../store/gameStore';
import { inputState } from '../controls/inputState';
import { soundEngine } from '../audio/soundEngine';
import { MODEL_PATHS, NormalizedModel } from './ModelAsset';

export const TacticalItems: React.FC = () => {
  const smokes = useGameStore((s) => s.smokes);
  const decoys = useGameStore((s) => s.decoys);
  const tracers = useGameStore((s) => s.tracers);
  const impacts = useGameStore((s) => s.impacts);
  const medkitAvailable = useGameStore((s) => s.medkitAvailable);
  const role = useGameStore((s) => s.role);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const mapBounds = getMapBounds(selectedMap);

  const medkitMeshRef = useRef<THREE.Group>(null);
  const prevPosRef = useRef(new THREE.Vector3());

  useFrame(({ clock }, rawDelta) => {
    const state = useGameStore.getState();
    const dt = Math.min(rawDelta, 0.05) * state.timeScale;

    // Spin medkit beacon
    if (medkitMeshRef.current) {
      medkitMeshRef.current.rotation.y = clock.elapsedTime * 1.4;
      medkitMeshRef.current.position.y = 0.65 + Math.sin(clock.elapsedTime * 2.5) * 0.12;
    }

    if (state.phase !== 'playing' || state.role !== 'runner') return;

    const [px, py, pz] = inputState.localRunnerPos;
    const playerPos = new THREE.Vector3(px, py, pz);

    // 1. Check Medkit channeling (2.4s stationary via frame-rate-independent velocity < 0.45 m/s)
    if (state.medkitAvailable && state.hp === 1) {
      const bounds = getMapBounds(state.selectedMap);
      const mx = bounds.medkitPos[0];
      const mz = bounds.medkitPos[2];
      const distSq = (px - mx) * (px - mx) + (pz - mz) * (pz - mz);
      // Use 2D horizontal speed so Ecctrl vertical spring bob never interrupts Medkit channeling!
      const instSpeed = dt > 0.001 ? Math.hypot(px - prevPosRef.current.x, pz - prevPosRef.current.z) / dt : 0;

      if (distSq < 2.6 * 2.6 && instSpeed < 0.45) {
        const nextProg = Math.min(1, state.medkitProgress + dt / 2.4);
        if (nextProg >= 1) {
          state.consumeMedkit();
          soundEngine.playHealChime();
        } else {
          state.setMedkitProgress(nextProg);
        }
      } else if (state.medkitProgress > 0) {
        state.setMedkitProgress(0);
      }
    } else if (state.medkitProgress > 0) {
      state.setMedkitProgress(0);
    }

    prevPosRef.current.copy(playerPos);
  });

  return (
    <group>
      {/* Risky Mid-Corridor Medkit */}
      {medkitAvailable && (
        <group position={[mapBounds.medkitPos[0], 0, mapBounds.medkitPos[2]]}>
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <cylinderGeometry args={[0.9, 1.0, 0.16, 16]} />
            <meshStandardMaterial color="#2a313c" roughness={0.6} metalness={0.5} />
          </mesh>
          <group ref={medkitMeshRef} position={[0, 0.25, 0]}>
            <NormalizedModel
              url={MODEL_PATHS.medkit}
              uniformHeight={0.78}
              emissive="#ef4444"
              emissiveIntensity={0.35}
            />
          </group>
          <pointLight position={[0, 1.3, 0]} color="#ff4444" distance={6} intensity={1.8} />
        </group>
      )}

      {/* Active Smoke Clouds (Multi-puff volumetric billowing smoke blocking Sniper sight & laser!) */}
      {smokes.map((sm) => {
        const age = (performance.now() - sm.createdAt) / sm.duration;
        const scale = age < 0.14 ? 0.25 + (age / 0.14) * 0.75 : age > 0.82 ? (1 - age) / 0.18 : 1;
        const puffs: [number, number, number, number, string][] = sm.confetti
          ? [
              [1.6, 0.7, 1.1, 0.72, '#ec4899'],
              [-1.7, 0.5, -0.9, 0.68, '#38bdf8'],
              [0.3, 1.6, -1.2, 0.66, '#facc15'],
              [-1.1, 1.3, 1.4, 0.62, '#22c55e'],
              [1.2, -0.2, -1.5, 0.6, '#a855f7'],
              [-0.4, 0.9, 1.8, 0.58, '#f97316'],
            ]
          : [
              [1.6, 0.7, 1.1, 0.72, '#cbd5e1'],
              [-1.7, 0.5, -0.9, 0.68, '#94a3b8'],
              [0.3, 1.6, -1.2, 0.66, '#b8c4d0'],
              [-1.1, 1.3, 1.4, 0.62, '#a8b4c2'],
              [1.2, -0.2, -1.5, 0.6, '#8c99a8'],
              [-0.4, 0.9, 1.8, 0.58, '#d4dce6'],
            ];
        return (
          <group key={sm.id} position={sm.position} scale={Math.max(0.05, scale)}>
            {/* Main smoke raycast blocker */}
            <mesh userData={{ isSmoke: true }}>
              <sphereGeometry args={[sm.radius, 16, 16]} />
              <meshStandardMaterial
                color={sm.confetti ? '#f472b6' : '#b8c4d0'}
                roughness={1}
                metalness={0}
                transparent
                opacity={0.82}
                depthWrite={false}
              />
            </mesh>
            {puffs.map(([px, py, pz, rMult, col], idx) => (
              <mesh key={idx} position={[px, py, pz]}>
                <dodecahedronGeometry args={[sm.radius * rMult, 1]} />
                <meshStandardMaterial
                  color={col}
                  roughness={1}
                  transparent
                  opacity={0.68}
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Active Decoy Pings (visible alert ring for Sniper!) */}
      {decoys.map((dc) => (
        <group key={dc.id} position={dc.position}>
          <mesh position={[0, 0.2, 0]}>
            <dodecahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.6} />
          </mesh>
          {role === 'sniper' && (
            <mesh position={[0, 1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.8, 1.4, 20]} />
              <meshStandardMaterial
                color="#ff4444"
                emissive="#ff2222"
                emissiveIntensity={2.2}
                side={THREE.DoubleSide}
                transparent
                opacity={0.85}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* Bullet Tracers */}
      {tracers.map((tr) => {
        const start = new THREE.Vector3(...tr.from);
        const end = new THREE.Vector3(...tr.to);
        const mid = start.clone().add(end).multiplyScalar(0.5);
        const len = start.distanceTo(end);
        const dir = end.clone().sub(start).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

        return (
          <mesh key={tr.id} position={mid} quaternion={quat}>
            <cylinderGeometry args={[0.035, 0.035, len, 6]} />
            <meshStandardMaterial
              color={tr.isHeadshot ? '#fde047' : '#ffedd5'}
              emissive={tr.isHeadshot ? '#facc15' : '#ff9933'}
              emissiveIntensity={3.2}
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
        );
      })}

      {/* ULTRAKILL Chunky Retro Impact & Blood Burst Cubes */}
      {impacts.map((imp) => (
        <group key={imp.id} position={imp.position}>
          {[
            [0, 0.1, 0],
            [0.35, 0.45, 0.2],
            [-0.32, 0.35, -0.25],
            [0.2, 0.65, -0.3],
            [-0.25, 0.15, 0.35],
          ].map((off, idx) => (
            <mesh key={idx} position={[off[0], off[1], off[2]]}>
              <boxGeometry args={[0.24, 0.24, 0.24]} />
              <meshStandardMaterial
                color={imp.color}
                emissive={imp.color}
                emissiveIntensity={3.2}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};
