import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TrailType, useGameStore } from '../store/gameStore';

export type BurstKind =
  | 'blood'
  | 'headshot'
  | 'concrete'
  | 'wood'
  | 'muzzle'
  | 'splash'
  | 'punch'
  | 'confetti'
  | 'teleport'
  | 'dust'
  | 'drop'
  | 'shockwave';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  gravity: number;
  drag: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 600;
const MIST_COUNT = 22;

const RAINBOW_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];

const pool: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
  active: false,
  x: 0,
  y: -50,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  age: 0,
  life: 1,
  size: 0.1,
  gravity: 16,
  drag: 0.96,
  color: new THREE.Color('#ffffff'),
}));

let cursor = 0;

function allocParticle(): Particle {
  const p = pool[cursor];
  cursor = (cursor + 1) % MAX_PARTICLES;
  p.active = true;
  p.age = 0;
  return p;
}

export function emitTrailParticle(pos: [number, number, number], trail: TrailType) {
  if (trail === 'none') return;
  const p = allocParticle();
  p.x = pos[0] + (Math.random() - 0.5) * 0.35;
  p.y = pos[1] + 0.35 + Math.random() * 0.35;
  p.z = pos[2] + (Math.random() - 0.5) * 0.35;
  p.vx = (Math.random() - 0.5) * 0.8;
  p.vy = 0.6 + Math.random() * 0.9;
  p.vz = (Math.random() - 0.5) * 0.8;
  p.life = 0.48 + Math.random() * 0.25;
  p.drag = 0.94;

  if (trail === 'rainbow') {
    p.size = 0.15;
    p.gravity = 0.5;
    p.color.set(RAINBOW_COLORS[Math.floor(Math.random() * RAINBOW_COLORS.length)]);
  } else if (trail === 'stardust') {
    p.size = 0.12;
    p.gravity = -0.6;
    p.color.set(Math.random() > 0.4 ? '#fde047' : '#ffffff');
  } else if (trail === 'bubbles') {
    p.size = 0.16;
    p.gravity = -2.2;
    p.color.set(Math.random() > 0.5 ? '#7dd3fc' : '#e0f2fe');
  } else if (trail === 'confetti') {
    p.size = 0.14;
    p.gravity = 4.2;
    p.color.set(RAINBOW_COLORS[Math.floor(Math.random() * RAINBOW_COLORS.length)]);
  } else {
    // neon_flame
    p.size = 0.17;
    p.gravity = -2.6;
    p.color.set(Math.random() > 0.5 ? '#ff5500' : '#facc15');
  }
}

export function emitParticleBurst(pos: [number, number, number], kind: BurstKind) {
  const count =
    kind === 'headshot' || kind === 'confetti'
      ? 46
      : kind === 'teleport' || kind === 'shockwave'
      ? 34
      : kind === 'blood' || kind === 'punch'
      ? 26
      : kind === 'wood' || kind === 'drop'
      ? 24
      : kind === 'concrete'
      ? 18
      : kind === 'muzzle'
      ? 12
      : 6;

  for (let i = 0; i < count; i++) {
    const p = allocParticle();
    p.x = pos[0] + (Math.random() - 0.5) * 0.25;
    p.y = pos[1] + (Math.random() - 0.5) * 0.25;
    p.z = pos[2] + (Math.random() - 0.5) * 0.25;

    const ang = Math.random() * Math.PI * 2;
    const elev = Math.random();

    if (kind === 'blood' || kind === 'headshot') {
      const spd = (kind === 'headshot' ? 4.2 : 2.8) + Math.random() * 4.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.4 + elev * (kind === 'headshot' ? 5.2 : 3.2);
      p.vz = Math.sin(ang) * spd;
      p.life = 0.55 + Math.random() * 0.55;
      p.size = (kind === 'headshot' ? 0.11 : 0.085) + Math.random() * 0.09;
      p.gravity = 15;
      p.drag = 0.94;
      p.color.set(i % 4 === 0 && kind === 'headshot' ? '#ff3020' : i % 2 === 0 ? '#991010' : '#cc1818');
    } else if (kind === 'punch') {
      const spd = 4.2 + Math.random() * 5.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.5 + elev * 4.2;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.35 + Math.random() * 0.25;
      p.size = 0.14 + Math.random() * 0.11;
      p.gravity = 10;
      p.drag = 0.92;
      p.color.set(i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#facc15' : '#f97316');
    } else if (kind === 'confetti') {
      const spd = 3.2 + Math.random() * 5.6;
      p.vx = Math.cos(ang) * spd;
      p.vy = 3.4 + elev * 5.8;
      p.vz = Math.sin(ang) * spd;
      p.life = 1.1 + Math.random() * 0.8;
      p.size = 0.15 + Math.random() * 0.09;
      p.gravity = 5.5;
      p.drag = 0.94;
      p.color.set(RAINBOW_COLORS[i % RAINBOW_COLORS.length]);
    } else if (kind === 'teleport') {
      const r = 0.65 + Math.random() * 0.4;
      p.x = pos[0] + Math.cos(ang) * r;
      p.y = pos[1] + Math.random() * 1.6;
      p.z = pos[2] + Math.sin(ang) * r;
      p.vx = Math.cos(ang) * 2.2;
      p.vy = 2.4 + elev * 3.0;
      p.vz = Math.sin(ang) * 2.2;
      p.life = 0.55 + Math.random() * 0.35;
      p.size = 0.15 + Math.random() * 0.1;
      p.gravity = -1.5;
      p.drag = 0.94;
      p.color.set(i % 3 === 0 ? '#f0abfc' : i % 2 === 0 ? '#a855f7' : '#38bdf8');
    } else if (kind === 'shockwave') {
      const spd = 7.5 + Math.random() * 4.0;
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.6 + elev * 2.0;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.42 + Math.random() * 0.25;
      p.size = 0.18 + Math.random() * 0.12;
      p.gravity = 4;
      p.drag = 0.92;
      p.color.set(i % 2 === 0 ? '#fbbf24' : '#fb7185');
    } else if (kind === 'drop') {
      const spd = 1.6 + Math.random() * 3.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.0 + elev * 2.8;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.6 + Math.random() * 0.4;
      p.size = 0.22 + Math.random() * 0.16;
      p.gravity = 8;
      p.drag = 0.92;
      p.color.set(i % 2 === 0 ? '#cbd5e1' : '#94a3b8');
    } else if (kind === 'concrete') {
      const isSpark = i < 8;
      const spd = (isSpark ? 5.5 : 2.2) + Math.random() * 3.5;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.5 + elev * 4.5;
      p.vz = Math.sin(ang) * spd;
      p.life = isSpark ? 0.35 + Math.random() * 0.25 : 0.6 + Math.random() * 0.45;
      p.size = isSpark ? 0.055 : 0.14 + Math.random() * 0.12;
      p.gravity = isSpark ? 14 : 6;
      p.drag = isSpark ? 0.96 : 0.9;
      p.color.set(isSpark ? '#ffd27a' : '#858078');
    } else if (kind === 'wood') {
      const spd = 2.6 + Math.random() * 4.6;
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.0 + elev * 4.8;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.65 + Math.random() * 0.5;
      p.size = 0.12 + Math.random() * 0.1;
      p.gravity = 15;
      p.drag = 0.95;
      p.color.set(i % 2 === 0 ? '#8c6239' : '#634324');
    } else if (kind === 'muzzle') {
      const spd = 1.2 + Math.random() * 2.8;
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.4 + elev * 1.4;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.45 + Math.random() * 0.35;
      p.size = 0.18 + Math.random() * 0.18;
      p.gravity = -0.8;
      p.drag = 0.9;
      p.color.set(i < 4 ? '#ffbe66' : '#a8acb2');
    } else if (kind === 'dust') {
      const spd = 0.7 + Math.random() * 1.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.6 + elev * 1.1;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.32 + Math.random() * 0.2;
      p.size = 0.09 + Math.random() * 0.07;
      p.gravity = 2;
      p.drag = 0.92;
      p.color.set('#e2e8f0');
    } else {
      // splash
      const spd = 0.9 + Math.random() * 1.6;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.1 + elev * 1.5;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.28 + Math.random() * 0.2;
      p.size = 0.045 + Math.random() * 0.04;
      p.gravity = 12;
      p.drag = 0.95;
      p.color.set('#cfdbe6');
    }
  }
}

function makeSoftMistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0, 'rgba(220,218,210,0.45)');
  g.addColorStop(0.5, 'rgba(180,178,172,0.18)');
  g.addColorStop(1, 'rgba(150,150,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

export const ParticleSystem: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const mistRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const mistTex = useMemo(() => makeSoftMistTexture(), []);
  const splashTimerRef = useRef(0);
  const trailTimerRef = useRef(0);
  const lastActiveCountRef = useRef(0);
  const partyMode = useGameStore((s) => s.partyMode);
  const selectedMap = useGameStore((s) => s.selectedMap);

  useEffect(() => () => mistTex.dispose(), [mistTex]);

  const mistWisps = useMemo(
    () =>
      Array.from({ length: MIST_COUNT }, (_, i) => ({
        x: (Math.random() - 0.5) * 44,
        y: 1.2 + Math.random() * 2.2,
        z: -42 + (i / MIST_COUNT) * 86,
        speed: 0.65 + Math.random() * 0.9,
        scale: 6.5 + Math.random() * 6.5,
      })),
    []
  );

  useFrame(({ camera }, rawDelta) => {
    const store = useGameStore.getState();
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;

    // 1. Footstep dust/splash + custom trail behind moving Sniper-mode runners
    if (store.partyMode === 'sniper' && store.phase === 'playing') {
      splashTimerRef.current += dt;
      if (splashTimerRef.current > 0.16) {
        splashTimerRef.current = 0;
        for (const r of Object.values(store.runners)) {
          if (r.alive && !r.escaped && r.speed > 2.0 && r.stance !== 'prone') {
            emitParticleBurst(
              [r.position[0], 0.08, r.position[2]],
              store.selectedMap === 'classic' ? 'splash' : 'dust'
            );
          }
        }
      }

      if (store.customization.trail !== 'none') {
        trailTimerRef.current += dt;
        if (trailTimerRef.current > 0.06) {
          trailTimerRef.current = 0;
          const local = store.runners.local;
          if (local && local.alive && !local.escaped && local.speed > 1.2) {
            emitTrailParticle(local.position, store.customization.trail);
          }
        }
      }
    }

    // 2. Step pooled GPU-instanced physics particles (compacted draw count + idle skip!)
    const mesh = meshRef.current;
    if (mesh) {
      let activeCount = 0;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pool[i];
        if (!p.active) continue;

        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }

        p.vy -= p.gravity * dt;
        const damp = Math.pow(p.drag, dt * 60);
        p.vx *= damp;
        p.vz *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        if (p.y < 0.04 && p.gravity > 0) {
          p.y = 0.04;
          p.vy = -p.vy * 0.25;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }

        const lifeRatio = 1 - p.age / p.life;
        const sc = p.size * (0.25 + 0.75 * lifeRatio);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.age * 5, p.age * 4, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        mesh.setMatrixAt(activeCount, dummy.matrix);
        mesh.setColorAt(activeCount, p.color);
        activeCount++;
      }

      mesh.count = activeCount;
      if (activeCount > 0 || lastActiveCountRef.current > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      lastActiveCountRef.current = activeCount;
    }

    // 3. Low-lying mist wisps ONLY in Classic rainy night arena
    const mist = mistRef.current;
    if (mist) {
      const showMist = store.partyMode === 'sniper' && store.selectedMap === 'classic';
      mist.visible = showMist;
      if (showMist) {
        for (let i = 0; i < MIST_COUNT; i++) {
          const w = mistWisps[i];
          w.x += w.speed * dt;
          if (w.x > 24) w.x = -24;
          dummy.position.set(w.x, w.y, w.z);
          dummy.quaternion.copy(camera.quaternion);
          dummy.scale.set(w.scale, w.scale * 0.55, 1);
          dummy.updateMatrix();
          mist.setMatrixAt(i, dummy.matrix);
        }
        mist.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* Pooled GPU Instanced Physics Particles (8-tri octahedron, compacted draw count) */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_PARTICLES]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.35} metalness={0.15} emissive="#222222" emissiveIntensity={0.25} />
      </instancedMesh>

      {/* Atmospheric Mist Wisps (Classic Arena only) */}
      {partyMode === 'sniper' && selectedMap === 'classic' && (
        <instancedMesh ref={mistRef} args={[undefined, undefined, MIST_COUNT]} frustumCulled={false}>
          <planeGeometry args={[1, 1]} />
          <meshStandardMaterial
            map={mistTex}
            transparent
            opacity={0.22}
            depthWrite={false}
            roughness={1}
          />
        </instancedMesh>
      )}
    </group>
  );
};
