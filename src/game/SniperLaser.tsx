import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';

export const SniperLaser: React.FC = () => {
  const start = useGameStore((s) => s.sniperLaserStart);
  const end = useGameStore((s) => s.sniperLaserEnd);
  const visible = useGameStore((s) => s.sniperLaserVisible);
  const phase = useGameStore((s) => s.phase);

  const transform = useMemo(() => {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const len = Math.max(0.05, a.distanceTo(b));
    const dir = b.clone().sub(a).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return { mid, len, quat, end: b };
  }, [start, end]);

  if (!visible || (phase !== 'playing' && phase !== 'slowmo')) return null;

  return (
    <group>
      {/* Crisp tactical red 3D laser beam */}
      <mesh position={transform.mid} quaternion={transform.quat}>
        <cylinderGeometry args={[0.011, 0.014, transform.len, 6]} />
        <meshStandardMaterial
          color="#ff1a1a"
          emissive="#ff1111"
          emissiveIntensity={3.5}
          transparent
          opacity={0.45}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Bright red laser impact dot */}
      <mesh position={transform.end}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial
          color="#ff3333"
          emissive="#ff0000"
          emissiveIntensity={5.0}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};
