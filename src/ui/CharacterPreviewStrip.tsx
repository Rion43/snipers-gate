import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CharacterId } from '../store/gameStore';
import { MODEL_PATHS, applyRetroMaterialFilter } from '../game/ModelAsset';
import { useMixamoClips } from '../game/mixamoLoader';
import { audioManager } from '../audio/AudioManager';

interface TurntableFigureProps {
  url: string;
  slotIndex: -1 | 0 | 1;
  active: boolean;
  startAngle: number;
}

function TurntableFigure({ url, slotIndex, active, startAngle }: TurntableFigureProps) {
  const { scene } = useGLTF(url);
  const clips = useMixamoClips();
  const { viewport } = useThree();
  const spinRef = useRef<THREE.Group>(null);
  const angleRef = useRef(startAngle);

  const { model, scale, mixer } = useMemo(() => {
    const cloned = cloneSkeleton(scene);
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const s = sz.y > 0.1 ? 1.72 / sz.y : 1;

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        if (mesh.material && !Array.isArray(mesh.material)) {
          const old = mesh.material as THREE.MeshStandardMaterial;
          const phys = new THREE.MeshPhysicalMaterial({
            map: old.map,
            normalMap: old.normalMap,
            roughnessMap: old.roughnessMap,
            color: old.color ? old.color.clone() : new THREE.Color('#ffffff'),
            roughness: 0.5,
            metalness: 0.08,
            clearcoat: 0.22,
            sheen: 0.4,
            sheenColor: new THREE.Color('#e8b28e'),
          });
          applyRetroMaterialFilter(phys);
          mesh.material = phys;
        }
      }
    });

    const m = new THREE.AnimationMixer(cloned);
    return { model: cloned, scale: s, mixer: m };
  }, [scene, clips]);

  // Play real Mixamo Breathing_Idle inside useEffect (survives React 19 StrictMode double-mount -> ZERO T-pose!)
  useEffect(() => {
    const clip = clips.idle;
    if (clip) {
      const act = mixer.clipAction(clip);
      act.reset().setEffectiveWeight(1).play();
      mixer.update(0.15 + Math.abs(slotIndex) * 0.6);
    }
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, clips, slotIndex]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    mixer.update(dt);
    angleRef.current += dt * (active ? 0.68 : 0.42);
    if (spinRef.current) {
      spinRef.current.rotation.y = angleRef.current;
    }
  });

  // Mathematically align each character dead-center inside its 1/3 column card at any resolution!
  const xPos = slotIndex * (viewport.width / 3);
  const zPos = active ? 0.28 : 0;

  return (
    <group position={[xPos, -0.82, zPos]}>
      {/* Dark tactical turntable pedestal */}
      <mesh position={[0, -0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.46, 28]} />
        <meshStandardMaterial
          color={active ? '#1d222b' : '#11151b'}
          roughness={0.35}
          metalness={0.8}
        />
      </mesh>
      <mesh position={[0, -0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.43, 0.47, 32]} />
        <meshBasicMaterial
          color={active ? '#d9a441' : '#334155'}
          transparent
          opacity={active ? 0.95 : 0.45}
        />
      </mesh>

      {/* Slowly spinning real Mixamo character */}
      <group ref={spinRef} scale={scale}>
        <primitive object={model} />
      </group>
    </group>
  );
}

interface CharacterPreviewStripProps {
  selectedCharacter: CharacterId;
  onSelect: (id: CharacterId) => void;
}

const PREVIEW_SLOTS: {
  id: CharacterId;
  name: string;
  role: string;
  accent: string;
  url: string;
  slotIndex: -1 | 0 | 1;
  startAngle: number;
}[] = [
  { id: 'boss', name: 'BOSS', role: 'Taktiksel', accent: '#facc15', url: MODEL_PATHS.humanRunner, slotIndex: -1, startAngle: 0.25 },
  { id: 'claire', name: 'CLAIRE', role: 'Çevik', accent: '#f472b6', url: MODEL_PATHS.humanRunner2, slotIndex: 0, startAngle: -0.2 },
  { id: 'vegas', name: 'BIG VEGAS', role: 'Ağır Gövde', accent: '#38bdf8', url: MODEL_PATHS.humanRunner3, slotIndex: 1, startAngle: 0.45 },
];

export const CharacterPreviewStrip: React.FC<CharacterPreviewStripProps> = ({
  selectedCharacter,
  onSelect,
}) => {
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 'clamp(88px, 26vh, 176px)',
        background: 'rgba(10, 15, 28, 0.84)',
        backdropFilter: 'blur(14px)',
        borderRadius: 12,
        border: '1px solid rgba(255, 255, 255, 0.16)',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.52)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Dedicated Responsive 3D Stage — Characters stay 100% centered on every phone! */}
      <div style={{ position: 'relative', flex: 1, width: '100%', minHeight: 54 }}>
        <Canvas
          dpr={[1, 1.25]}
          camera={{ fov: 26, near: 0.1, far: 30, position: [0, 0.04, 4.95] }}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
        >
          <ambientLight intensity={1.2} color="#e2ecf7" />
          <directionalLight position={[2.5, 4.5, 4]} intensity={2.1} color="#ffe4b5" />
          <directionalLight position={[-3, 2.5, -2.5]} intensity={1.1} color="#7dd3fc" />
          <React.Suspense fallback={null}>
            {PREVIEW_SLOTS.map((slot) => (
              <TurntableFigure
                key={slot.id}
                url={slot.url}
                slotIndex={slot.slotIndex}
                active={selectedCharacter === slot.id}
                startAngle={slot.startAngle}
              />
            ))}
          </React.Suspense>
        </Canvas>
      </div>

      {/* Bottom Compact Character Name Bar strictly BELOW the 3D feet */}
      <div
        style={{
          height: 'clamp(28px, 7vh, 44px)',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          background: 'rgba(7, 11, 20, 0.94)',
          borderTop: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        {PREVIEW_SLOTS.map((slot, i) => {
          const active = selectedCharacter === slot.id;
          return (
            <div
              key={slot.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                borderLeft: i > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none',
                background: active ? `${slot.accent}24` : 'transparent',
                fontFamily: "'Rubik', 'Plus Jakarta Sans', sans-serif",
              }}
            >
              <div
                style={{
                  fontSize: 'clamp(10px, 1.5vw, 13px)',
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  color: active ? slot.accent : '#f8fafc',
                  lineHeight: 1.05,
                }}
              >
                {slot.name}
              </div>
              <div style={{ fontSize: 'clamp(8px, 1vw, 10px)', fontWeight: 600, color: 'rgba(203,213,225,0.75)', marginTop: 1 }}>
                {slot.role}
              </div>
            </div>
          );
        })}
      </div>

      {/* Full-Height Clickable 3-Column Hit & Active Highlight Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
        }}
      >
        {PREVIEW_SLOTS.map((slot, i) => {
          const active = selectedCharacter === slot.id;
          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => {
                audioManager.playSfx('ui_click', 0.5);
                onSelect(slot.id);
              }}
              aria-label={`Select ${slot.name}`}
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                paddingTop: 6,
                background: active
                  ? `linear-gradient(180deg, ${slot.accent}2e 0%, transparent 50%)`
                  : 'transparent',
                border: 'none',
                borderLeft: i > 0 ? '1px solid rgba(255, 255, 255, 0.09)' : 'none',
                boxShadow: active ? `inset 0 0 0 2.5px ${slot.accent}` : 'none',
                cursor: 'pointer',
                touchAction: 'manipulation',
                transition: 'all 0.16s ease',
              }}
            >
              {active && (
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: slot.accent,
                    color: '#090d16',
                    fontSize: 9.5,
                    fontWeight: 900,
                    letterSpacing: '0.08em',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.45)',
                  }}
                >
                  ✓ SEÇİLİ
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
