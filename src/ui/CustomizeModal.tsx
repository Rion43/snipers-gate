import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CharacterId, HatType, TrailType, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, applyRetroMaterialFilter } from '../game/ModelAsset';
import { useMixamoClips } from '../game/mixamoLoader';
import { HatAttachment } from '../game/HatAttachment';
import { audioManager } from '../audio/AudioManager';

const COLORS = [
  { hex: '#ffffff', label: 'Orijinal' },
  { hex: '#38bdf8', label: 'Buz Mavisi' },
  { hex: '#ef4444', label: 'Kırmızı' },
  { hex: '#22c55e', label: 'Neon Yeşil' },
  { hex: '#facc15', label: 'Altın' },
  { hex: '#a855f7', label: 'Mor' },
  { hex: '#ec4899', label: 'Pembe' },
  { hex: '#f97316', label: 'Turuncu' },
];

const HATS: { id: HatType; label: string }[] = [
  { id: 'none', label: 'Yok' },
  { id: 'crown', label: 'Altın Taç' },
  { id: 'cap', label: 'Kasket' },
  { id: 'party', label: 'Parti Şapkası' },
  { id: 'sunglasses', label: 'Güneş Gözlüğü' },
];

const TRAILS: { id: TrailType; label: string; accent: string }[] = [
  { id: 'none', label: 'Yok', accent: '#64748b' },
  { id: 'rainbow', label: 'Gökkuşağı', accent: '#ec4899' },
  { id: 'stardust', label: 'Yıldız Tozu', accent: '#facc15' },
  { id: 'bubbles', label: 'Baloncuk', accent: '#38bdf8' },
  { id: 'confetti', label: 'Konfeti', accent: '#22c55e' },
  { id: 'neon_flame', label: 'Neon Alev', accent: '#f97316' },
];

const CHARS: { id: CharacterId; label: string }[] = [
  { id: 'boss', label: 'BOSS' },
  { id: 'claire', label: 'CLAIRE' },
  { id: 'vegas', label: 'BIG VEGAS' },
];

const RAINBOW = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];

function Wardrobe3DCharacter({
  characterId,
  color,
  hat,
  trail,
}: {
  characterId: CharacterId;
  color: string;
  hat: HatType;
  trail: TrailType;
}) {
  const url =
    characterId === 'claire'
      ? MODEL_PATHS.humanRunner2
      : characterId === 'vegas'
      ? MODEL_PATHS.humanRunner3
      : MODEL_PATHS.humanRunner;

  const { scene } = useGLTF(url);
  const clips = useMixamoClips();
  const spinRef = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.Group>(null);
  const hatGroupRef = useRef<THREE.Group>(null);

  const { model, scale, mixer, idleAction, headBone, bodyMats } = useMemo(() => {
    const cloned = cloneSkeleton(scene);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = size.y > 0.1 ? 1.82 / size.y : 1;

    let foundHead: THREE.Bone | null = null;
    const mats: THREE.MeshStandardMaterial[] = [];

    cloned.traverse((obj) => {
      if ((obj as THREE.Bone).isBone && (obj.name === 'mixamorigHead' || obj.name === 'mixamorig:Head')) {
        foundHead = obj as THREE.Bone;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        if (mesh.material && !Array.isArray(mesh.material)) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          applyRetroMaterialFilter(mat);
          mesh.material = mat;
          mats.push(mat);
        }
      }
    });

    const m = new THREE.AnimationMixer(cloned);
    const action = m.clipAction(clips.idle);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.reset().play();
    m.update(0.016);

    return { model: cloned, scale: s, mixer: m, idleAction: action, headBone: foundHead as THREE.Bone | null, bodyMats: mats };
  }, [scene, clips]);

  // Apply live outfit color tint cleanly
  useEffect(() => {
    const tint = new THREE.Color(color);
    bodyMats.forEach((mat) => {
      mat.color.copy(tint);
    });
  }, [color, bodyMats]);

  useEffect(() => {
    idleAction.reset().play();
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, idleAction]);

  const headWorld = useMemo(() => new THREE.Vector3(), []);
  const rootWorld = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    mixer.update(dt);
    if (spinRef.current) {
      spinRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.55) * 0.85;
      // Lock Hat / Sunglasses directly onto the real animated Head bone!
      if (headBone && hatGroupRef.current) {
        headBone.getWorldPosition(headWorld);
        spinRef.current.getWorldPosition(rootWorld);
        hatGroupRef.current.position.set(0, Math.max(1.45, headWorld.y - rootWorld.y + 0.2), 0.02);
      }
    }
    if (trailRef.current) {
      trailRef.current.rotation.y = clock.elapsedTime * 1.8;
    }
  });

  const ringColor = color === '#ffffff' ? '#facc15' : color;

  return (
    <group position={[0, -0.92, 0]}>
      {/* Lit Studio Pedestal */}
      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.82, 36]} />
        <meshStandardMaterial color="#141b2b" roughness={0.35} metalness={0.7} />
      </mesh>
      <mesh position={[0, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.76, 0.82, 40]} />
        <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>

      {/* Spinning Character + Live 3D Hat/Sunglasses */}
      <group ref={spinRef}>
        <group scale={scale}>
          <primitive object={model} />
        </group>
        <group ref={hatGroupRef} position={[0, 1.72, 0.02]}>
          <HatAttachment hat={hat} yOffset={0} />
        </group>
      </group>

      {/* Live Animated Trail Preview Orbiting Around Character */}
      {trail !== 'none' && (
        <group ref={trailRef} position={[0, 0.72, 0]}>
          {Array.from({ length: 12 }).map((_, i) => {
            const ang = (i / 12) * Math.PI * 2;
            const yOff = Math.sin(ang * 2) * 0.32;
            const c =
              trail === 'rainbow' || trail === 'confetti'
                ? RAINBOW[i % RAINBOW.length]
                : trail === 'stardust'
                ? '#fde047'
                : trail === 'bubbles'
                ? '#7dd3fc'
                : '#f97316';
            return (
              <mesh key={i} position={[Math.cos(ang) * 0.68, yOff, Math.sin(ang) * 0.68]}>
                <dodecahedronGeometry args={[trail === 'bubbles' ? 0.08 : 0.065, 0]} />
                <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.3} roughness={0.2} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}

export const CustomizeModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const customization = useGameStore((s) => s.customization);
  const selectedCharacter = useGameStore((s) => s.selectedCharacter);
  const setCustomization = useGameStore((s) => s.setCustomization);
  const setSelectedCharacter = useGameStore((s) => s.setSelectedCharacter);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  if (activeModal !== 'customize') return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(6, 9, 16, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        fontFamily: "'Rubik', 'Plus Jakarta Sans', sans-serif",
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 880,
          background: 'rgba(11, 16, 28, 0.96)',
          border: '1px solid rgba(255,255,255,0.18)',
          borderRadius: 20,
          boxShadow: '0 26px 80px rgba(0,0,0,0.78)',
          padding: 'clamp(12px, 2.2vh, 20px) clamp(12px, 2.4vw, 24px)',
          color: '#f8fafc',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 'clamp(12px, 2vw, 22px)',
          maxHeight: '92dvh',
          overflowY: 'auto',
        }}
      >
        {/* LEFT COLUMN: LIVE 3D CHARACTER WARDROBE STAGE */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              position: 'relative',
              height: 'clamp(170px, 46dvh, 340px)',
              borderRadius: 16,
              background: 'radial-gradient(circle at 50% 35%, #1e293b 0%, #090d16 82%)',
              border: '1px solid rgba(255,255,255,0.14)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 10,
                left: 12,
                zIndex: 2,
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: '0.14em',
                color: '#facc15',
                background: 'rgba(9,13,22,0.72)',
                padding: '4px 10px',
                borderRadius: 999,
              }}
            >
              CANLI 3D ÖNİZLEME
            </div>
            <Canvas
              dpr={[1, 1.5]}
              camera={{ fov: 30, near: 0.1, far: 30, position: [0, 0.12, 4.15] }}
              gl={{ alpha: true, antialias: true }}
              style={{ width: '100%', height: '100%' }}
            >
              <ambientLight intensity={1.1} color="#e2ecf7" />
              <directionalLight position={[2.8, 4.8, 4]} intensity={2.2} color="#fff3d6" />
              <directionalLight position={[-3, 2, -2]} intensity={1.1} color="#7dd3fc" />
              <React.Suspense fallback={null}>
                <Wardrobe3DCharacter
                  characterId={selectedCharacter}
                  color={customization.color}
                  hat={customization.hat}
                  trail={customization.trail}
                />
              </React.Suspense>
            </Canvas>
          </div>

          {/* Quick Character Switcher right under the 3D Stage */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {CHARS.map((ch) => {
              const active = selectedCharacter === ch.id;
              return (
                <button
                  key={ch.id}
                  onClick={() => {
                    audioManager.playSfx('ui_click', 0.45);
                    setSelectedCharacter(ch.id);
                  }}
                  style={{
                    padding: '8px 6px',
                    borderRadius: 10,
                    background: active ? '#facc15' : 'rgba(255,255,255,0.06)',
                    border: active ? '1px solid #fef08a' : '1px solid rgba(255,255,255,0.14)',
                    color: active ? '#090d16' : '#e2e8f0',
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: CLEAN CUSTOMIZATION CONTROLS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', color: '#facc15' }}>
                KARAKTER ATÖLYESİ
              </div>
              <div style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.1 }}>GÖRÜNÜM &amp; AKSESUAR</div>
            </div>
            <button
              onClick={() => setActiveModal('none')}
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 10,
                color: '#fff',
                padding: '7px 14px',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              TAMAM
            </button>
          </div>

          {/* 3D Hat & Sunglasses */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#94a3b8', marginBottom: 8 }}>
              ŞAPKA &amp; GÖZLÜK
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
              {HATS.map((h) => {
                const active = customization.hat === h.id;
                return (
                  <button
                    key={h.id}
                    onClick={() => {
                      audioManager.playSfx('ui_click', 0.45);
                      setCustomization({ hat: h.id });
                    }}
                    style={{
                      padding: '10px 10px',
                      borderRadius: 11,
                      background: active ? '#38bdf8' : 'rgba(255,255,255,0.06)',
                      border: active ? '1.5px solid #bae6fd' : '1px solid rgba(255,255,255,0.12)',
                      color: active ? '#090d16' : '#e2e8f0',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {h.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Outfit Color */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#94a3b8', marginBottom: 8 }}>
              KARAKTER RENGİ
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {COLORS.map((c) => {
                const active = customization.color === c.hex;
                return (
                  <button
                    key={c.hex}
                    onClick={() => {
                      audioManager.playSfx('ui_click', 0.4);
                      setCustomization({ color: c.hex });
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '7px 12px',
                      borderRadius: 999,
                      background: active ? 'rgba(250,204,21,0.2)' : 'rgba(255,255,255,0.05)',
                      border: active ? '1.5px solid #facc15' : '1px solid rgba(255,255,255,0.12)',
                      color: '#f8fafc',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ width: 14, height: 14, borderRadius: '50%', background: c.hex, display: 'inline-block' }} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Particle Trail */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#94a3b8', marginBottom: 8 }}>
              KOŞU PARTİKÜL İZİ
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
              {TRAILS.map((tr) => {
                const active = customization.trail === tr.id;
                return (
                  <button
                    key={tr.id}
                    onClick={() => {
                      audioManager.playSfx('ui_click', 0.4);
                      setCustomization({ trail: tr.id });
                    }}
                    style={{
                      padding: '10px 10px',
                      borderRadius: 11,
                      background: active ? tr.accent : 'rgba(255,255,255,0.06)',
                      border: active ? '1.5px solid #ffffff' : '1px solid rgba(255,255,255,0.12)',
                      color: active && (tr.accent === '#facc15' || tr.accent === '#38bdf8' || tr.accent === '#22c55e') ? '#090d16' : '#ffffff',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {tr.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
