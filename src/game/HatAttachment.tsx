import React from 'react';
import { HatType } from '../store/gameStore';

interface HatAttachmentProps {
  hat: HatType;
  yOffset?: number;
}

/**
 * Multi-part stylized 3D Hat / Accessory attached to a player's head across all 3 modes!
 * Zero MeshBasicMaterial — full PBR MeshStandardMaterial with metallic/roughness shine.
 */
export const HatAttachment: React.FC<HatAttachmentProps> = ({ hat, yOffset = 1.84 }) => {
  if (hat === 'none') return null;

  if (hat === 'crown') {
    return (
      <group position={[0, yOffset, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.21, 0.18, 0.14, 16]} />
          <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.18} emissive="#a16207" emissiveIntensity={0.35} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const ang = (i / 5) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(ang) * 0.17, 0.11, Math.sin(ang) * 0.17]} castShadow>
              <coneGeometry args={[0.055, 0.14, 6]} />
              <meshStandardMaterial color="#fde047" metalness={0.88} roughness={0.16} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.02, 0.2]}>
          <octahedronGeometry args={[0.045, 0]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.2} roughness={0.1} />
        </mesh>
      </group>
    );
  }

  if (hat === 'cap') {
    return (
      <group position={[0, yOffset - 0.02, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#ef4444" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.02, 0.2]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[0.32, 0.035, 0.24]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.23, 0]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
      </group>
    );
  }

  if (hat === 'party') {
    return (
      <group position={[0, yOffset + 0.16, 0]}>
        <mesh castShadow>
          <coneGeometry args={[0.19, 0.44, 16]} />
          <meshStandardMaterial color="#ec4899" roughness={0.35} metalness={0.15} />
        </mesh>
        <mesh position={[0, -0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.18, 0.035, 8, 16]} />
          <meshStandardMaterial color="#facc15" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <sphereGeometry args={[0.065, 10, 10]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} roughness={0.3} />
        </mesh>
      </group>
    );
  }

  // sunglasses
  return (
    <group position={[0, yOffset - 0.16, 0.17]}>
      <mesh position={[-0.085, 0, 0]} castShadow>
        <boxGeometry args={[0.13, 0.07, 0.035]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.08} />
      </mesh>
      <mesh position={[0.085, 0, 0]} castShadow>
        <boxGeometry args={[0.13, 0.07, 0.035]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.08} />
      </mesh>
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[0.06, 0.022, 0.03]} />
        <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.2} />
      </mesh>
    </group>
  );
};
