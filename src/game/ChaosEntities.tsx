import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { CloneEntity, useGameStore } from '../store/gameStore';
import { getMapBounds } from './mapData';
import { RunnerAvatar } from './RunnerAvatar';

function RunningClone({ clone, index }: { clone: CloneEntity; index: number }) {
  const grpRef = useRef<THREE.Group>(null);
  const posRef = useRef(new THREE.Vector3(...clone.position));

  useFrame(({ clock }, rawDelta) => {
    const store = useGameStore.getState();
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;
    const bounds = getMapBounds(store.selectedMap);
    const zigzag = Math.sin(clock.elapsedTime * 4.5 + index * 2.4) * 3.8;
    posRef.current.x = THREE.MathUtils.clamp(posRef.current.x + zigzag * dt, bounds.minX + 1, bounds.maxX - 1);
    posRef.current.z = Math.max(bounds.safeGateZ + 2, posRef.current.z - 6.8 * dt);
    if (grpRef.current) {
      grpRef.current.position.copy(posRef.current);
      grpRef.current.rotation.y = Math.atan2(zigzag, -6.8);
    }
  });

  if (!clone.alive) return null;

  return (
    <group ref={grpRef} position={clone.position}>
      <RunnerAvatar
        runner={{
          id: clone.id,
          name: 'KLON',
          isLocal: false,
          isBot: true,
          characterId: clone.characterId,
          position: clone.position,
          rotationY: Math.PI,
          stance: 'stand',
          hp: 1,
          alive: true,
          escaped: false,
          emoting: false,
          speed: 6.8,
        }}
      />
      {/* Clone hit sphere for Sniper confetti pop */}
      <mesh position={[0, 1.0, 0]} userData={{ cloneId: clone.id }}>
        <capsuleGeometry args={[0.35, 1.0, 6, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function ShockwaveRingMesh({ sw }: { sw: { id: string; position: [number, number, number]; createdAt: number } }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(() => {
    const age = Math.min(1, (performance.now() - sw.createdAt) / 700);
    const scale = 0.6 + age * 4.4;
    if (meshRef.current) meshRef.current.scale.setScalar(scale);
    if (matRef.current) matRef.current.opacity = Math.max(0, (1 - age) * 0.85);
  });

  return (
    <mesh
      ref={meshRef}
      position={[sw.position[0], Math.max(0.15, sw.position[1]), sw.position[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <ringGeometry args={[0.78, 1.0, 24]} />
      <meshBasicMaterial
        ref={matRef}
        color="#ec4899"
        transparent
        opacity={0.85}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

export const ChaosEntities: React.FC = () => {
  const clones = useGameStore((s) => s.clones);
  const popupBoxes = useGameStore((s) => s.popupBoxes);
  const shockwaves = useGameStore((s) => s.shockwaves);

  return (
    <group>
      {/* Active Decoy Shadow Clones */}
      {clones.map((c, idx) => (
        <RunningClone key={c.id} clone={c} index={idx} />
      ))}

      {/* Pop-Up Deployable Lego / Cardboard Cover Boxes (8s or 2 sniper shots!) */}
      {popupBoxes.map((b) =>
        b.broken ? null : (
          <RigidBody key={b.id} type="fixed" position={b.position} colliders={false}>
            <CuboidCollider args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} />
            <mesh castShadow receiveShadow userData={{ isCover: true, popupBoxId: b.id }}>
              <boxGeometry args={b.size} />
              <meshStandardMaterial
                color={b.hp === 1 ? '#fbbf24' : b.color}
                roughness={0.35}
                metalness={0.1}
              />
            </mesh>
            {/* Lego studs on top */}
            {[-0.85, 0, 0.85].map((sx, idx) => (
              <mesh key={idx} position={[sx, b.size[1] / 2 + 0.12, 0]} castShadow>
                <cylinderGeometry args={[0.26, 0.26, 0.24, 12]} />
                <meshStandardMaterial color={b.color} roughness={0.32} />
              </mesh>
            ))}
          </RigidBody>
        )
      )}

      {/* Expanding Shockwave Blast Rings (smooth 60 FPS useFrame animation!) */}
      {shockwaves.map((sw) => (
        <ShockwaveRingMesh key={sw.id} sw={sw} />
      ))}
    </group>
  );
};
