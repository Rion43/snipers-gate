import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { useGameStore } from '../../store/gameStore';
import {
  CROWN_WIN_TIME,
  CrownFighter,
  useCrownStore,
} from './crownStore';
import {
  CASTLE_PILLARS,
  COURTYARD_HALF,
  CROWN_GRAVITY,
  DAIS_HALF,
  DAIS_Y,
  getCeilingHeightAt,
  getFloorHeightAt,
  PLATFORMS,
  PLAYER_CLAMP,
  PLAYER_HEIGHT,
  RAMP_ENTRIES,
  RAMPART_Y,
  RAMPS,
  resolveArenaBoundsAndPillars,
  resolveElevationSlide,
  SKY_Y,
  TRAMPOLINES,
} from './crownArena';
import { inputState } from '../../controls/inputState';
import { audioManager } from '../../audio/AudioManager';
import { emitParticleBurst, emitTrailParticle } from '../../game/ParticleSystem';
import { PartyHumanAvatar } from '../PartyHumanAvatar';
import { MODEL_PATHS, NormalizedModel } from '../../game/ModelAsset';
import { haptics } from '../../controls/haptics';
import { CROWN_CAMERA_CONFIG, TpsCameraRig, TpsColliderWorld } from '../../game/tpsCamera';
import { socketClient } from '../../net/socketClient';

// Commercial Fall Guys / Mario Odyssey camera world: only collide camera arm with outer walls & floor
// (NEVER slam camera into the player's back under thin bridges/underpasses or snap on exit!)
const CROWN_CAM_WORLD: TpsColliderWorld = {
  wallHalfSize: COURTYARD_HALF - 0.15,
  getFloorHeightAt,
};

export const crownInputs = {
  punchRequested: false,
  dashRequested: false,
  jumpRequested: false,
  abilityRequested: false,
};

function makeMediterraneanStoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d6c6ac';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const cols = 8;
  const w = 512 / cols;
  const h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 216 + ((r * 13 + col * 29) % 24);
      ctx.fillStyle = `rgb(${shade}, ${shade - 14}, ${shade - 34})`;
      ctx.fillRect(col * w + off + 3, r * h + 3, w - 6, h - 6);
      ctx.strokeStyle = 'rgba(130, 110, 86, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(col * w + off + 3, r * h + 3, w - 6, h - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeMarbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#faf3e8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(205, 175, 125, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 44);
    ctx.bezierCurveTo(90, i * 44 + 16, 170, i * 44 - 14, 256, i * 44 + 8);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.45)';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 248);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeCedarPlankTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a66e3f';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    ctx.fillStyle = i % 2 === 0 ? '#b27846' : '#9b6437';
    ctx.fillRect(0, y + 2, 256, 28);
    ctx.fillStyle = '#5c381c';
    ctx.fillRect(0, y, 256, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const GoldenCrownMesh: React.FC<{ x: number; y: number; z: number; isHeld: boolean }> = ({ x, y, z, isHeld }) => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += dt * (isHeld ? 2.4 : 3.2);
    groupRef.current.position.y = isHeld ? y : y + Math.sin(clock.elapsedTime * 4.5) * 0.14;
  });

  const crownScale = isHeld ? 1.15 : 1.95;

  return (
    <group position={[x, y, z]} ref={groupRef}>
      <group scale={crownScale}>
        <mesh castShadow>
          <cylinderGeometry args={[0.38, 0.31, 0.24, 12]} />
          <meshStandardMaterial color="#facc15" emissive="#d97706" emissiveIntensity={0.7} metalness={0.82} roughness={0.18} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const ang = (i / 5) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(ang) * 0.3, 0.23, Math.sin(ang) * 0.3]}>
              <mesh castShadow>
                <coneGeometry args={[0.1, 0.29, 6]} />
                <meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.8} metalness={0.85} roughness={0.15} />
              </mesh>
              <mesh position={[0, 0.16, 0]}>
                <octahedronGeometry args={[0.07, 0]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? '#ef4444' : '#22c55e'}
                  emissive={i % 2 === 0 ? '#ef4444' : '#22c55e'}
                  emissiveIntensity={1.5}
                  toneMapped={false}
                />
              </mesh>
            </group>
          );
        })}
      </group>
      {/* Subtle Tall Golden Beacon so everyone tracks the Crown across all 3 tiers! */}
      <mesh position={[0, 5.8, 0]}>
        <cylinderGeometry args={[0.14, 0.44, 11.6, 12, 1, true]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#facc15"
          emissiveIntensity={1.2}
          transparent
          opacity={isHeld ? 0.15 : 0.26}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

// Memoized 3-Tier Sunlit Mediterranean Royal Sky-Citadel (<= 45 draw calls, 60 FPS mobile-ready!)
const RoyalSkyCitadelEnvironment = React.memo(function RoyalSkyCitadelEnvironment({
  stoneTex,
  marbleTex,
  cedarTex,
  shadowSize,
  quality,
}: {
  stoneTex: THREE.CanvasTexture;
  marbleTex: THREE.CanvasTexture;
  cedarTex: THREE.CanvasTexture;
  shadowSize: number;
  quality: 'low' | 'medium' | 'high';
}) {
  const merlonsRef = useRef<THREE.InstancedMesh>(null);
  const cypressRef = useRef<THREE.InstancedMesh>(null);

  // Instanced Sandstone Battlement Merlons around the Tier-2 Perimeter Rampart Walls
  useEffect(() => {
    const mesh = merlonsRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    let idx = 0;
    const step = 2.6;
    for (let i = -6; i <= 6; i++) {
      const p = i * step;
      if (Math.abs(p) > 12.2) continue; // leave corner watchtowers clean
      // North & South outer parapets (top of Tier-2 ramparts at y = 3.75)
      dummy.position.set(p, 3.75, -COURTYARD_HALF - 0.1);
      dummy.scale.set(1.25, 0.9, 0.65);
      dummy.updateMatrix();
      if (idx < 64) mesh.setMatrixAt(idx++, dummy.matrix);

      dummy.position.set(p, 3.75, COURTYARD_HALF + 0.1);
      dummy.updateMatrix();
      if (idx < 64) mesh.setMatrixAt(idx++, dummy.matrix);

      // West & East outer parapets
      dummy.position.set(-COURTYARD_HALF - 0.1, 3.75, p);
      dummy.scale.set(0.65, 0.9, 1.25);
      dummy.updateMatrix();
      if (idx < 64) mesh.setMatrixAt(idx++, dummy.matrix);

      dummy.position.set(COURTYARD_HALF + 0.1, 3.75, p);
      dummy.updateMatrix();
      if (idx < 64) mesh.setMatrixAt(idx++, dummy.matrix);
    }
    mesh.count = idx;
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  // Instanced Mediterranean Cypress Trees around garden islands & outer skyline!
  useEffect(() => {
    const mesh = cypressRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const spots: [number, number, number, number][] = [
      // 4 center accents on the 4 garden hedge islands (y = 1.1)
      [-7.6, 2.35, -7.6, 0.95],
      [7.6, 2.35, -7.6, 0.95],
      [-7.6, 2.35, 7.6, 0.95],
      [7.6, 2.35, 7.6, 0.95],
      // Outer scenic cypress ring beyond castle walls
      [-22, 3.4, -14, 1.7],
      [-22, 3.8, 0, 1.9],
      [-22, 3.2, 14, 1.6],
      [22, 3.4, -14, 1.7],
      [22, 3.8, 0, 1.9],
      [22, 3.2, 14, 1.6],
      [-14, 3.4, -22, 1.7],
      [0, 3.9, -22, 2.0],
      [14, 3.4, -22, 1.7],
      [-14, 3.4, 22, 1.7],
      [14, 3.4, 22, 1.7],
    ];
    spots.forEach(([x, y, z, s], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(s * 0.72, s * 2.1, s * 0.72);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      {/* Sunlit Mediterranean Azure Sky */}
      <color attach="background" args={['#7dd3fc']} />
      <fogExp2 attach="fog" args={['#bae6fd', 0.0062]} />

      <Environment resolution={128} frames={1}>
        <Lightformer form="circle" intensity={2.8} color="#fff7dc" scale={14} position={[20, 26, 14]} />
        <Lightformer form="rect" intensity={1.2} color="#38bdf8" scale={[28, 10, 1]} position={[0, 18, -26]} />
        <Lightformer form="rect" intensity={0.9} color="#fde68a" scale={[28, 8, 1]} position={[0, 8, 26]} />
      </Environment>

      {/* Budget: 1 hemisphereLight + 1 directionalLight + 2 pointLights */}
      <hemisphereLight args={['#e0f2fe', '#c29b6e', 0.95]} />
      <directionalLight
        position={[22, 34, 16]}
        intensity={2.45}
        color="#fff6e0"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <pointLight position={[0, 6.2, 0]} color="#fbbf24" intensity={34} distance={24} />
      <pointLight position={[0, 1.4, 0]} color="#22d3ee" intensity={14} distance={14} />

      {/* ================================================================ */}
      {/* TIER 1 (y = 0m): SUNLIT MEDITERRANEAN COURTYARD & GARDEN ISLANDS */}
      {/* ================================================================ */}
      <mesh position={[0, -0.5, 0]} receiveShadow>
        <boxGeometry args={[COURTYARD_HALF * 2 + 6, 1, COURTYARD_HALF * 2 + 6]} />
        <meshStandardMaterial map={stoneTex} roughness={0.78} metalness={0.04} />
      </mesh>

      {/* Central Starlight Turquoise Water Pool right inside the Vaulted Underpass (y = 0.02)! */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.3, 24]} />
        <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.45} roughness={0.14} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.3, 2.65, 24]} />
        <meshStandardMaterial color="#f3e6cf" roughness={0.5} />
      </mesh>

      {/* 4 Royal Crimson Carpet Walkways */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[2.8, 0.04, 28.0]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[28.0, 0.04, 2.8]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.82} />
      </mesh>

      {/* 4 Jumpable Emerald Garden Hedge Islands (y = 1.1m — awesome juke & parkour islands!) */}
      {[
        [-7.6, -7.6],
        [7.6, -7.6],
        [-7.6, 7.6],
        [7.6, 7.6],
      ].map(([gx, gz], i) => (
        <group key={`garden-${i}`} position={[gx, 0, gz]}>
          {/* Sandstone Planter Curb */}
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.85, 0.7, 2.85]} />
            <meshStandardMaterial color="#eadbc3" roughness={0.65} />
          </mesh>
          {/* Lush Emerald Manicured Hedge Top (walkable at y = 1.1m!) */}
          <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.65, 0.44, 2.65]} />
            <meshStandardMaterial color="#22a06b" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* 4 Two-Step Wooden Crate Parkour Climbs (y = 1.25m -> 2.05m -> Tier 2 Ramparts!) */}
      {[
        { pos1: [-4.0, 0, -12.8] as [number, number, number], pos2: [-4.0, 0, -14.1] as [number, number, number] },
        { pos1: [4.0, 0, 12.8] as [number, number, number], pos2: [4.0, 0, 14.1] as [number, number, number] },
        { pos1: [-12.8, 0, 4.0] as [number, number, number], pos2: [-14.1, 0, 4.0] as [number, number, number] },
        { pos1: [12.8, 0, -4.0] as [number, number, number], pos2: [14.1, 0, -4.0] as [number, number, number] },
      ].map((c, i) => (
        <group key={`parkour-crates-${i}`}>
          <NormalizedModel url={MODEL_PATHS.crate} uniformHeight={1.25} position={c.pos1} />
          <NormalizedModel url={MODEL_PATHS.crate} uniformHeight={2.05} position={c.pos2} />
        </group>
      ))}

      {/* ================================================================ */}
      {/* TIER 2 (y = 2.6m): OPEN-UNDERPASS THRONE + 360° PERIMETER RAMPARTS */}
      {/* ================================================================ */}
      {/* Central Elevated Marble Throne Deck (bottomY = 2.15m -> vaulted underpass open underneath!) */}
      <group>
        <mesh position={[0, DAIS_Y - 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[DAIS_HALF * 2, 0.44, DAIS_HALF * 2]} />
          <meshStandardMaterial map={marbleTex} roughness={0.44} metalness={0.1} />
        </mesh>
        <mesh position={[0, DAIS_Y - 0.06, 0]} receiveShadow>
          <boxGeometry args={[DAIS_HALF * 2 + 0.16, 0.16, DAIS_HALF * 2 + 0.16]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.72} roughness={0.25} />
        </mesh>
        <mesh position={[0, DAIS_Y + 0.02, 0]} receiveShadow>
          <boxGeometry args={[5.4, 0.04, 5.4]} />
          <meshStandardMaterial color="#dc2626" roughness={0.8} />
        </mesh>
        <mesh position={[0, DAIS_Y + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.95, 1.35, 28]} />
          <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={1.15} toneMapped={false} />
        </mesh>
        {/* 4 Support Columns under the Throne Corners (Vaulted Underpass stays wide open!) */}
        {[
          [-3.3, -3.3],
          [3.3, -3.3],
          [-3.3, 3.3],
          [3.3, 3.3],
        ].map(([px, pz], i) => (
          <mesh key={`dais-col-${i}`} position={[px, DAIS_Y / 2 - 0.1, pz]} castShadow receiveShadow>
            <cylinderGeometry args={[0.48, 0.54, DAIS_Y - 0.2, 12]} />
            <meshStandardMaterial color="#efe3cf" roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* Continuous 360° Walkable Perimeter Castle Rampart Ring (y = 2.6m, width 2.9m!) */}
      {[
        { pos: [0, RAMPART_Y - 0.22, -16.05] as [number, number, number], size: [35.0, 0.44, 2.9] as [number, number, number] },
        { pos: [0, RAMPART_Y - 0.22, 16.05] as [number, number, number], size: [35.0, 0.44, 2.9] as [number, number, number] },
        { pos: [-16.05, RAMPART_Y - 0.22, 0] as [number, number, number], size: [2.9, 0.44, 29.2] as [number, number, number] },
        { pos: [16.05, RAMPART_Y - 0.22, 0] as [number, number, number], size: [2.9, 0.44, 29.2] as [number, number, number] },
      ].map((w, i) => (
        <mesh key={`rampart-deck-${i}`} position={w.pos} castShadow receiveShadow>
          <boxGeometry args={w.size} />
          <meshStandardMaterial map={marbleTex} roughness={0.62} />
        </mesh>
      ))}

      {/* Outer Warm Sandstone Castle Perimeter Curtain Walls (rise to y = 3.55m around ramparts) */}
      {[
        { pos: [0, 1.75, -COURTYARD_HALF - 0.2] as [number, number, number], size: [36.4, 3.5, 0.7] as [number, number, number] },
        { pos: [0, 1.75, COURTYARD_HALF + 0.2] as [number, number, number], size: [36.4, 3.5, 0.7] as [number, number, number] },
        { pos: [-COURTYARD_HALF - 0.2, 1.75, 0] as [number, number, number], size: [0.7, 3.5, 36.4] as [number, number, number] },
        { pos: [COURTYARD_HALF + 0.2, 1.75, 0] as [number, number, number], size: [0.7, 3.5, 36.4] as [number, number, number] },
      ].map((w, i) => (
        <mesh key={`outer-wall-${i}`} position={w.pos} castShadow receiveShadow>
          <boxGeometry args={w.size} />
          <meshStandardMaterial color="#e6d6bc" roughness={0.78} />
        </mesh>
      ))}

      {/* Instanced Sandstone Merlons & Mediterranean Cypress Trees (2 draw calls total!) */}
      <instancedMesh ref={merlonsRef} args={[undefined, undefined, 64]} frustumCulled={false} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#efe2cc" roughness={0.76} />
      </instancedMesh>
      <instancedMesh ref={cypressRef} args={[undefined, undefined, 20]} frustumCulled={false} castShadow>
        <coneGeometry args={[0.9, 2.2, 8]} />
        <meshStandardMaterial color="#1f8a5b" roughness={0.88} />
      </instancedMesh>

      {/* ALL 8 WALKABLE RAMPS (4 Central Throne Ramps + 4 Outer Rampart Stair-Ramps) */}
      {RAMPS.map((r) => {
        const lenX = r.maxX - r.minX;
        const lenZ = r.maxZ - r.minZ;
        const cx = (r.minX + r.maxX) / 2;
        const cz = (r.minZ + r.maxZ) / 2;
        const run = Math.abs(r.highCoord - r.lowCoord);
        const rise = r.highY - r.lowY;
        const hyp = Math.hypot(run, rise);
        const slope = Math.atan2(rise, run);
        const sign = r.highCoord > r.lowCoord ? -1 : 1; // +Z high -> -rotX; -Z high -> +rotX
        const isThroneRamp = r.id.startsWith('ramp-throne');

        if (r.axis === 'z') {
          return (
            <group key={r.id} position={[cx, (r.lowY + r.highY) / 2 - 0.14, cz]} rotation={[sign * slope, 0, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[lenX, 0.3, hyp]} />
                <meshStandardMaterial map={isThroneRamp ? marbleTex : cedarTex} roughness={0.62} />
              </mesh>
              {isThroneRamp && (
                <mesh position={[0, 0.16, 0]} receiveShadow>
                  <boxGeometry args={[1.9, 0.03, hyp - 0.1]} />
                  <meshStandardMaterial color="#dc2626" roughness={0.82} />
                </mesh>
              )}
            </group>
          );
        }
        return (
          <group key={r.id} position={[cx, (r.lowY + r.highY) / 2 - 0.14, cz]} rotation={[0, Math.PI / 2, 0]}>
            <group rotation={[sign * slope, 0, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[lenZ, 0.3, hyp]} />
                <meshStandardMaterial map={isThroneRamp ? marbleTex : cedarTex} roughness={0.62} />
              </mesh>
              {isThroneRamp && (
                <mesh position={[0, 0.16, 0]} receiveShadow>
                  <boxGeometry args={[1.9, 0.03, hyp - 0.1]} />
                  <meshStandardMaterial color="#dc2626" roughness={0.82} />
                </mesh>
              )}
            </group>
          </group>
        );
      })}

      {/* ================================================================ */}
      {/* TIER 3 (y = 5.4m): 4 CORNER WATCHTOWER DECKS + 2 CEDAR SKY-BRIDGES! */}
      {/* ================================================================ */}
      {[
        { id: 'nw', x: -14.9, z: -14.9, color: '#dc2626' },
        { id: 'ne', x: 14.9, z: -14.9, color: '#2563eb' },
        { id: 'sw', x: -14.9, z: 14.9, color: '#2563eb' },
        { id: 'se', x: 14.9, z: 14.9, color: '#dc2626' },
      ].map((t) => (
        <group key={`watchtower-${t.id}`} position={[t.x, 0, t.z]}>
          {/* Walkable Tier-3 Rooftop Deck (5m x 5m at y = 5.4m) */}
          <mesh position={[0, SKY_Y - 0.22, 0]} castShadow receiveShadow>
            <boxGeometry args={[5.0, 0.44, 5.0]} />
            <meshStandardMaterial map={marbleTex} roughness={0.5} />
          </mesh>
          {/* Golden Trim */}
          <mesh position={[0, SKY_Y - 0.06, 0]}>
            <boxGeometry args={[5.15, 0.14, 5.15]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.65} roughness={0.3} />
          </mesh>
          {/* 4 Corner Pavilion Pillars supporting High Terracotta Canopy (high eaves y = 9.4m -> zero camera clipping!) */}
          {[
            [-2.15, -2.15],
            [2.15, -2.15],
            [-2.15, 2.15],
            [2.15, 2.15],
          ].map(([cx, cz], ci) => (
            <mesh key={`pp-${ci}`} position={[cx, SKY_Y + 2.0, cz]} castShadow>
              <cylinderGeometry args={[0.18, 0.22, 4.0, 8]} />
              <meshStandardMaterial color="#f3e6cf" roughness={0.55} />
            </mesh>
          ))}
          {/* Warm Terracotta Roof Pavilion */}
          <mesh position={[0, SKY_Y + 5.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[4.1, 2.6, 4]} />
            <meshStandardMaterial color="#d96b43" roughness={0.62} />
          </mesh>
          {/* Royal Colored Finial */}
          <mesh position={[0, SKY_Y + 6.65, 0]}>
            <sphereGeometry args={[0.32, 10, 10]} />
            <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={0.65} />
          </mesh>
        </group>
      ))}

      {/* 2 SUSPENDED CEDAR WOODEN SKY-BRIDGES (y = 5.4m, NW<->NE & SW<->SE!) */}
      {[-13.6, 13.6].map((bz, bi) => (
        <group key={`skybridge-${bi}`} position={[0, SKY_Y - 0.18, bz]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[24.8, 0.36, 2.4]} />
            <meshStandardMaterial map={cedarTex} roughness={0.68} />
          </mesh>
          {/* Outer Wooden Safety Railings (inner side kept open for heroic jump-offs!) */}
          <mesh position={[0, 0.55, bz < 0 ? -1.12 : 1.12]} castShadow>
            <boxGeometry args={[24.8, 0.14, 0.14]} />
            <meshStandardMaterial color="#784421" roughness={0.75} />
          </mesh>
          {[-10, -5, 0, 5, 10].map((px) => (
            <mesh key={px} position={[px, 0.3, bz < 0 ? -1.12 : 1.12]}>
              <boxGeometry args={[0.16, 0.65, 0.16]} />
              <meshStandardMaterial color="#784421" roughness={0.75} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 4 Tall Inner Courtyard Colonnade Columns (Real 3D GLB arenaColumn) */}
      {CASTLE_PILLARS.slice(4, 8).map((p, i) => (
        <group key={`col-${i}`} position={[p.x, 0, p.z]}>
          <NormalizedModel url={MODEL_PATHS.arenaColumn} uniformHeight={5.2} tint="#f3e6cf" />
        </group>
      ))}

      {/* 6 GLOWING LAUNCH PADS (4 Courtyard Super-Trampolines -> Tier 3 Towers + 2 Rampart High Bounce Pads!) */}
      {TRAMPOLINES.map((tr) => (
        <group key={tr.id} position={[tr.x, tr.baseY, tr.z]}>
          <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[tr.radius, tr.radius + 0.18, 0.28, 20]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.32, 0]} receiveShadow>
            <cylinderGeometry args={[tr.radius * 0.84, tr.radius * 0.84, 0.14, 20]} />
            <meshStandardMaterial
              color={tr.tier === 'courtyard' ? '#38bdf8' : '#a855f7'}
              emissive={tr.tier === 'courtyard' ? '#0284c7' : '#7e22ce'}
              emissiveIntensity={0.9}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[tr.radius * 0.86, 0.09, 10, 28]} />
            <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={1.5} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
});

const CrownCharacterMesh: React.FC<{ fighter: CrownFighter; isHolder: boolean; isLeader: boolean }> = ({
  fighter,
  isHolder,
  isLeader,
}) => {
  const now = performance.now();
  return (
    <PartyHumanAvatar
      characterId={fighter.characterId}
      name={fighter.name}
      isLocal={fighter.isLocal}
      isLeader={isLeader || isHolder}
      score={Math.floor(fighter.crownTime)}
      x={fighter.x}
      y={fighter.y}
      z={fighter.z}
      yaw={fighter.yaw}
      speed={Math.hypot(fighter.vx, fighter.vz)}
      alive={true}
      tintColor={fighter.color}
      punchUntil={fighter.punchUntil}
      hitFlashUntil={fighter.hitFlashUntil}
      knockbackUntil={fighter.knockbackUntil}
      airborne={!fighter.grounded || fighter.y - getFloorHeightAt(fighter.x, fighter.z, fighter.y) > 0.22}
      isGold={isHolder}
      isIron={fighter.turboUntil > now}
      showBoxingGloves={false}
      hideNameTag={fighter.isLocal}
      highlightLocalRing={isHolder}
    />
  );
};

const _camDesired = new THREE.Vector3();
const _fwdLook = new THREE.Vector3();
const _smoothLook = new THREE.Vector3(0, 1.55, 9.4);

export const CrownScene: React.FC = () => {
  const { camera, gl } = useThree();
  const playerName = useGameStore((s) => s.playerName);
  const customization = useGameStore((s) => s.customization);
  const quality = useGameStore((s) => s.settings.quality);
  const matchId = useGameStore((s) => s.matchId);

  const fighters = useCrownStore((s) => s.fighters);
  const crown = useCrownStore((s) => s.crown);

  const stoneTex = useMemo(() => makeMediterraneanStoneTexture(), []);
  const marbleTex = useMemo(() => makeMarbleTexture(), []);
  const cedarTex = useMemo(() => makeCedarPlankTexture(), []);
  useEffect(
    () => () => {
      stoneTex.dispose();
      marbleTex.dispose();
      cedarTex.dispose();
    },
    [stoneTex, marbleTex, cedarTex]
  );

  const camRigRef = useRef<TpsCameraRig | null>(null);
  if (!camRigRef.current) camRigRef.current = new TpsCameraRig(CROWN_CAMERA_CONFIG);
  const draggingCamRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const trailTimerRef = useRef(0);
  const netSyncRef = useRef(0);

  // Multiplayer Guest: receive Host-authoritative 20Hz Crown snapshots
  useEffect(() => {
    return socketClient.onPartySnapshot((payload) => {
      if (payload.mode !== 'crown') return;
      const g = useGameStore.getState();
      if (g.mode !== 'multiplayer' || g.isHost) return;
      const myId = socketClient.getSocketId();
      const d = payload.data as {
        fighters?: CrownFighter[];
        crown?: ReturnType<typeof useCrownStore.getState>['crown'];
        matchTimeLeft?: number;
        matchFinished?: boolean;
        winnerId?: string | null;
      };
      if (!d.fighters) return;
      const mapped = d.fighters.map((f) => ({
        ...f,
        isLocal: f.id === myId,
        isRemoteHuman: f.id !== myId && !f.id.startsWith('crown-bot-'),
      }));
      useCrownStore.setState({
        fighters: mapped,
        crown: d.crown ?? useCrownStore.getState().crown,
        matchTimeLeft: d.matchTimeLeft ?? useCrownStore.getState().matchTimeLeft,
        matchFinished: Boolean(d.matchFinished),
        winnerId: d.winnerId ?? null,
      });
      if (d.matchFinished && useGameStore.getState().phase === 'playing') {
        useGameStore.setState({ phase: 'ended' });
      }
    });
  }, []);

  useEffect(() => {
    useCrownStore.getState().initMatch(playerName, customization.color);
    camRigRef.current?.reset(0, 0, 10.2, 0, 0.24);
    if (useGameStore.getState().phase === 'playing') {
      camera.position.set(0, 3.75, 15.2);
      camera.lookAt(0, 1.6, 9.2);
    }
  }, [matchId, playerName, customization.color, camera]);

  // PC Mouse + Keyboard Controls
  useEffect(() => {
    const dom = gl.domElement;
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (useGameStore.getState().phase !== 'playing') return;
      if (e.code === 'Space') {
        e.preventDefault();
        crownInputs.jumpRequested = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        crownInputs.dashRequested = true;
      } else if (e.code === 'KeyF' || e.code === 'KeyJ') {
        crownInputs.punchRequested = true;
      } else if (e.code === 'KeyE' || e.code === 'KeyV' || e.code === 'KeyQ') {
        crownInputs.abilityRequested = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      if (useGameStore.getState().phase !== 'playing') return;
      audioManager.unlock();
      if (e.button === 0) {
        crownInputs.punchRequested = true;
        if (document.pointerLockElement !== dom) {
          try {
            dom.requestPointerLock?.();
          } catch {
            // ignore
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
      if (document.pointerLockElement === dom) document.exitPointerLock?.();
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
    const cs = useCrownStore.getState();
    const dt = Math.min(rawDelta, 0.05);
    const now = performance.now();

    if (game.phase !== 'playing' || cs.matchFinished) {
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock?.();
      crownInputs.punchRequested = false;
      crownInputs.dashRequested = false;
      crownInputs.jumpRequested = false;
      crownInputs.abilityRequested = false;
      inputState.lookDeltaX = 0;
      inputState.lookDeltaY = 0;
      return;
    }

    if (cs.hitStopUntil > now) return;

    const nextFighters = cs.fighters.map((f) => ({ ...f, dashHitIds: [...f.dashHitIds] }));
    const nextCrown = { ...cs.crown };
    let nextTimeLeft = Math.max(0, cs.matchTimeLeft - dt);
    let nextAbCd = Math.max(0, cs.abilityCooldown - dt);
    let nextPunchCd = Math.max(0, cs.punchCooldown - dt);
    let nextDashCd = Math.max(0, cs.dashCooldown - dt);
    let hitStopUntil = cs.hitStopUntil;
    let nextShake = Math.max(0, cs.cameraShake - dt * 2.8);

    // 1. Unified AAA Camera Look Input (Pointer Lock + Right-Drag + Mobile Swipe with spike rejection!)
    const camRig = camRigRef.current!;
    if (inputState.lookDeltaX !== 0 || inputState.lookDeltaY !== 0) {
      camRig.applyLookDelta(inputState.lookDeltaX, inputState.lookDeltaY, game.settings.sensitivity);
      inputState.lookDeltaX = 0;
      inputState.lookDeltaY = 0;
    }

    // Multiplayer Guest Path: run own smooth TPS camera & send local inputs at 20Hz!
    if (game.mode === 'multiplayer' && !game.isHost) {
      const localGuest = cs.fighters.find((f) => f.isLocal);
      if (localGuest) {
        camRig.update(camera, localGuest.x, localGuest.y, localGuest.z, dt, {
          isDashing: localGuest.dashUntil > now,
          world: CROWN_CAM_WORLD,
        });
      }
      let sx = inputState.moveX;
      let sy = inputState.moveY;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) sx -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) sx += 1;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) sy += 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) sy -= 1;
      const hasAction =
        crownInputs.punchRequested || crownInputs.dashRequested || crownInputs.jumpRequested || inputState.jumpRequested || crownInputs.abilityRequested;
      netSyncRef.current += dt;
      if (hasAction || netSyncRef.current >= 0.05) {
        netSyncRef.current = 0;
        socketClient.sendPartyInput({
          moveX: sx,
          moveY: sy,
          camYaw: camRig.yaw,
          punch: crownInputs.punchRequested,
          dash: crownInputs.dashRequested,
          jump: crownInputs.jumpRequested || inputState.jumpRequested,
          ability: crownInputs.abilityRequested,
        });
        crownInputs.punchRequested = false;
        crownInputs.dashRequested = false;
        crownInputs.jumpRequested = false;
        inputState.jumpRequested = false;
        crownInputs.abilityRequested = false;
      }
      return;
    }

    // Helper: Distance-aware SFX so 5 AI bots across the arena NEVER spam annoying sounds!
    const playCrownSfx = (
      actor: CrownFighter,
      key: 'punch' | 'whoosh' | 'spring' | 'powerup' | 'slam' | 'ability_unlock',
      baseVol: number,
      rate = 1.0
    ) => {
      const loc = nextFighters.find((f) => f.isLocal);
      if (actor.isLocal || !loc) {
        audioManager.playSfx(key, baseVol, rate);
        return;
      }
      const d = Math.hypot(actor.x - loc.x, actor.z - loc.z);
      if (d < 7.0) {
        const atten = Math.max(0.12, 1 - d / 7.5);
        audioManager.playSfx(key, baseVol * atten * 0.45, rate);
      }
    };

    // Helper: DIRECT Crown Steal — hitting the Crown holder immediately awards the Crown to the attacker!
    const stealCrownDirect = (attacker: CrownFighter, holder: CrownFighter) => {
      if (nextCrown.state !== 'held' || nextCrown.holderId !== holder.id) return;
      if (nextCrown.stealGraceUntil > now) return;

      nextCrown.state = 'held';
      nextCrown.holderId = attacker.id;
      nextCrown.x = attacker.x;
      nextCrown.y = attacker.y + 2.28;
      nextCrown.z = attacker.z;
      nextCrown.vx = 0;
      nextCrown.vy = 0;
      nextCrown.vz = 0;
      nextCrown.stealGraceUntil = now + 1200; // 1.2s clean grace so it never ping-pongs instantly!

      holder.currentHoldStreak = 0;
      attacker.steals += 1;
      hitStopUntil = now + 45;
      nextShake = Math.max(nextShake, attacker.isLocal || holder.isLocal ? 0.55 : 0.15);
      emitParticleBurst([attacker.x, attacker.y + 2.0, attacker.z], 'confetti');
      if (attacker.isLocal || holder.isLocal) {
        audioManager.playSfx('punch', 0.65, 0.92);
        audioManager.playSfx('ability_unlock', 0.58, 1.05);
        haptics.sniperShot();
      }
      cs.setBanner(`${attacker.name} TACI KAPTI!`, '#facc15', 1600);
    };

    const doPunch = (attacker: CrownFighter) => {
      attacker.punchUntil = now + 240;
      const fx = Math.sin(attacker.yaw);
      const fz = Math.cos(attacker.yaw);
      if (attacker.hitStunUntil < now) {
        attacker.vx += fx * 3.8;
        attacker.vz += fz * 3.8;
      }
      let landed = false;
      for (const target of nextFighters) {
        if (target.id === attacker.id) continue;
        const dx = target.x - attacker.x;
        const dz = target.z - attacker.z;
        const dy = Math.abs(target.y - attacker.y);
        const dist = Math.hypot(dx, dz);
        if (dist < 1.85 && dy < 1.8) {
          const dirX = dist > 0.05 ? dx / dist : fx;
          const dirZ = dist > 0.05 ? dz / dist : fz;
          if (dirX * fx + dirZ * fz > 0.25 || dist < 0.95) {
            target.vx = target.vx * 0.25 + dirX * 11.4;
            target.vz = target.vz * 0.25 + dirZ * 11.4;
            target.vy = Math.max(target.vy, 4.2);
            target.grounded = false;
            target.hitFlashUntil = now + 200;
            target.hitStunUntil = now + 220;
            target.knockbackUntil = now + 340;
            emitParticleBurst([target.x, target.y + 1.1, target.z], 'punch');
            if (attacker.isLocal || target.isLocal) {
              audioManager.playSfx('punch', 0.58, 0.96 + Math.random() * 0.1);
            }
            stealCrownDirect(attacker, target);
            landed = true;
          }
        }
      }
      // Soft whiff sound ONLY for local player (zero bot whiff spam!)
      if (!landed && attacker.isLocal) {
        audioManager.playSfx('whoosh', 0.22, 1.12);
      }
    };

    const triggerAbility = (caster: CrownFighter, abId: typeof cs.localAbility.id) => {
      if (abId === 'turbo_sprint') {
        caster.turboUntil = now + 3000;
        playCrownSfx(caster, 'powerup', 0.5, 1.08);
        emitParticleBurst([caster.x, caster.y + 0.8, caster.z], 'confetti');
        if (caster.isLocal) cs.setBanner('SÜPER DEPAR! (+%45 HIZ)', '#22c55e', 1400);
      } else if (abId === 'sky_leap') {
        caster.vy = 16.2;
        caster.grounded = false;
        const fx = Math.sin(caster.yaw);
        const fz = Math.cos(caster.yaw);
        caster.vx += fx * 4.8;
        caster.vz += fz * 4.8;
        playCrownSfx(caster, 'whoosh', 0.42, 1.35);
        emitParticleBurst([caster.x, caster.y + 0.2, caster.z], 'dust');
        if (caster.isLocal) cs.setBanner('YÜKSEK SIÇRAMA!', '#38bdf8', 1200);
      } else if (abId === 'shock_push') {
        playCrownSfx(caster, 'slam', 0.62, 1.0);
        emitParticleBurst([caster.x, caster.y + 0.5, caster.z], 'shockwave');
        nextShake = Math.max(nextShake, caster.isLocal ? 0.55 : 0.15);
        for (const t of nextFighters) {
          if (t.id === caster.id) continue;
          const dx = t.x - caster.x;
          const dz = t.z - caster.z;
          const d = Math.hypot(dx, dz);
          if (d < 5.2 && Math.abs(t.y - caster.y) < 2.2) {
            const nx = d > 0.05 ? dx / d : 1;
            const nz = d > 0.05 ? dz / d : 0;
            const f = 15.2 * (1 - d / 6.5);
            t.vx += nx * f;
            t.vz += nz * f;
            t.vy = Math.max(t.vy, 5.5);
            t.grounded = false;
            t.hitFlashUntil = now + 220;
            t.knockbackUntil = now + 420;
            stealCrownDirect(caster, t);
          }
        }
        if (caster.isLocal) cs.setBanner('ŞOK İTME!', '#f97316', 1300);
      } else if (abId === 'crown_magnet') {
        if (nextCrown.state === 'loose') {
          const dist = Math.hypot(nextCrown.x - caster.x, nextCrown.z - caster.z);
          if (dist < 9.5) {
            playCrownSfx(caster, 'whoosh', 0.4, 1.25);
            const dx = caster.x - nextCrown.x;
            const dz = caster.z - nextCrown.z;
            const d = Math.max(0.1, Math.hypot(dx, dz));
            nextCrown.vx = (dx / d) * 16.5;
            nextCrown.vz = (dz / d) * 16.5;
            nextCrown.vy = Math.max(nextCrown.vy, 6.2);
            emitParticleBurst([nextCrown.x, nextCrown.y, nextCrown.z], 'teleport');
            if (caster.isLocal) cs.setBanner('TAÇ MIKNATISI ÇEKTİ!', '#facc15', 1300);
          } else {
            if (caster.isLocal) {
              nextAbCd = 0.8; // Don't waste full 10s CD when out of range!
              cs.setBanner('TAÇ ÇOK UZAKTA!', '#94a3b8', 1100);
            }
          }
        } else if (nextCrown.holderId && nextCrown.holderId !== caster.id) {
          const h = nextFighters.find((f) => f.id === nextCrown.holderId);
          if (h) {
            playCrownSfx(caster, 'whoosh', 0.45, 1.25);
            const dx = h.x - caster.x;
            const dz = h.z - caster.z;
            const d = Math.max(0.1, Math.hypot(dx, dz));
            caster.yaw = Math.atan2(dx / d, dz / d);
            caster.vx = (dx / d) * 18.0;
            caster.vz = (dz / d) * 18.0;
            caster.vy = Math.max(caster.vy, Math.min(12.5, Math.max(4.8, (h.y - caster.y) * 2.2 + 4.4)));
            caster.dashUntil = now + 260;
            caster.dashHitIds = [];
            emitParticleBurst([caster.x, caster.y + 0.9, caster.z], 'teleport');
            if (caster.isLocal) cs.setBanner('TAÇLIYA ATILIM!', '#facc15', 1300);
          }
        } else if (caster.isLocal) {
          nextAbCd = 0.8; // Already holding Crown — refund CD!
        }
      }
    };

    // 2. Local Player Input
    const local = nextFighters.find((f) => f.isLocal);
    if (local) {
      let strafeX = inputState.moveX;
      let forwardY = inputState.moveY;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) strafeX -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) strafeX += 1;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) forwardY += 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) forwardY -= 1;

      const inputLen = Math.hypot(strafeX, forwardY);
      const inKb = local.knockbackUntil > now;
      const isHolder = nextCrown.state === 'held' && nextCrown.holderId === local.id;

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
        const targetYaw = Math.atan2(worldMoveX, worldMoveZ);
        const diff = Math.atan2(Math.sin(targetYaw - local.yaw), Math.cos(targetYaw - local.yaw));
        local.yaw += diff * (1 - Math.exp(-15 * dt));
      }

      const baseSpd = isHolder ? 7.65 : 8.25;
      const maxSpd = local.turboUntil > now ? baseSpd * 1.45 : baseSpd;
      const ctrl = inKb ? 0.25 : !local.grounded ? 0.6 : 1.0;

      if (inputLen > 0.08 && local.dashUntil < now) {
        local.vx += worldMoveX * 54.0 * ctrl * dt;
        local.vz += worldMoveZ * 54.0 * ctrl * dt;
      }

      const curSpd = Math.hypot(local.vx, local.vz);
      const speedCap = local.grounded ? maxSpd : maxSpd * 1.18;
      if (curSpd > speedCap && local.dashUntil < now && !inKb && local.trampolineCdUntil < now) {
        const damp = 1 - Math.exp(-(local.grounded ? 10 : 4) * dt);
        local.vx = THREE.MathUtils.lerp(local.vx, (local.vx / curSpd) * speedCap, damp);
        local.vz = THREE.MathUtils.lerp(local.vz, (local.vz / curSpd) * speedCap, damp);
      }

      if ((game.customization.trail !== 'none' || isHolder) && inputLen > 0.2) {
        trailTimerRef.current += dt;
        if (trailTimerRef.current > 0.07) {
          trailTimerRef.current = 0;
          emitTrailParticle([local.x, local.y, local.z], isHolder ? 'stardust' : game.customization.trail);
        }
      }

      // Jump with 120ms buffer + 130ms coyote time (clears 1.1m garden hedges & 1.25m crate steps effortlessly!)
      if (crownInputs.jumpRequested || inputState.jumpRequested) {
        crownInputs.jumpRequested = false;
        inputState.jumpRequested = false;
        local.jumpBufferUntil = now + 120;
      }
      if (local.jumpBufferUntil > now && (local.grounded || local.coyoteUntil > now)) {
        local.jumpBufferUntil = 0;
        local.coyoteUntil = 0;
        local.grounded = false;
        local.vy = 10.6;
        audioManager.playSfx('whoosh', 0.22, 1.32);
        emitParticleBurst([local.x, local.y + 0.1, local.z], 'dust');
      }

      if (crownInputs.punchRequested) {
        crownInputs.punchRequested = false;
        local.punchBufferUntil = now + 120;
      }
      if (crownInputs.dashRequested) {
        crownInputs.dashRequested = false;
        local.dashBufferUntil = now + 120;
      }

      if (local.punchBufferUntil > now && nextPunchCd <= 0 && local.hitStunUntil < now && local.dashUntil < now) {
        local.punchBufferUntil = 0;
        nextPunchCd = 0.52;
        if (inputLen < 0.1) local.yaw = Math.atan2(camFwdX, camFwdZ);
        doPunch(local);
      }

      if (local.dashBufferUntil > now && nextDashCd <= 0 && local.hitStunUntil < now) {
        local.dashBufferUntil = 0;
        nextDashCd = isHolder ? 2.5 : 2.2;
        const dx = inputLen > 0.1 ? worldMoveX : camFwdX;
        const dz = inputLen > 0.1 ? worldMoveZ : camFwdZ;
        local.yaw = Math.atan2(dx, dz);
        local.vx = dx * 17.5;
        local.vz = dz * 17.5;
        local.dashUntil = now + 190;
        local.dashHitIds = [];
        audioManager.playSfx('whoosh', 0.72, 1.05);
        emitParticleBurst([local.x, local.y + 0.6, local.z], 'dust');
      }

      if (crownInputs.abilityRequested) {
        crownInputs.abilityRequested = false;
        if (nextAbCd <= 0) {
          nextAbCd = cs.localAbility.cooldown;
          triggerAbility(local, cs.localAbility.id);
        }
      }
    }

    // 2b. Host drives Remote Human players from Socket.io party:input!
    if (game.mode === 'multiplayer' && game.isHost) {
      for (const rf of nextFighters) {
        if (!rf.isRemoteHuman) continue;
        rf.aiAbilityCooldown = Math.max(0, rf.aiAbilityCooldown - dt);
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
          const acc = (rf.grounded ? 54 : 24) * (inKb ? 0.35 : 1);
          rf.vx += dirX * acc * dt;
          rf.vz += dirZ * acc * dt;
          const maxSpd = rf.turboUntil > now ? 12.2 : nextCrown.holderId === rf.id ? 8.3 : 9.1;
          const sp = Math.hypot(rf.vx, rf.vz);
          if (rf.grounded && sp > maxSpd && !inKb) {
            rf.vx = (rf.vx / sp) * maxSpd;
            rf.vz = (rf.vz / sp) * maxSpd;
          }
        }
        if (inp.jump && rf.grounded && rf.hitStunUntil < now) {
          rf.grounded = false;
          rf.vy = 10.6;
        }
        if (inp.punch && rf.hitStunUntil < now && rf.punchUntil < now) {
          doPunch(rf);
        }
        if (inp.dash && rf.hitStunUntil < now && rf.dashUntil < now) {
          rf.dashUntil = now + 260;
          rf.dashHitIds = [];
          rf.vx = Math.sin(rf.yaw) * 18.5;
          rf.vz = Math.cos(rf.yaw) * 18.5;
        }
        if (inp.ability && rf.hitStunUntil < now && rf.aiAbilityCooldown <= 0) {
          rf.aiAbilityCooldown = 7.0;
          triggerAbility(rf, 'shock_push');
        }
      }
    }

    // 3. Smart 3-Tier Bot AI (Ramps, 6 Launch Pads, Sky-Bridges, & High-Ground Evasion!)
    const holder = nextCrown.state === 'held' ? nextFighters.find((f) => f.id === nextCrown.holderId) : null;
    for (const bot of nextFighters) {
      if (bot.isLocal || bot.isRemoteHuman) continue;
      bot.aiCooldown -= dt;
      bot.aiAbilityCooldown -= dt;
      const isHolder = holder?.id === bot.id;

      let goalX = nextCrown.x;
      let goalY = nextCrown.y;
      let goalZ = nextCrown.z;

      if (isHolder) {
        // Seek nearest high-ground escape (corner trampoline or perimeter ramparts) while kiting away from chasers!
        let threatX = 0;
        let threatZ = 0;
        let closestD = 99;
        for (const other of nextFighters) {
          if (other.id === bot.id) continue;
          const dx = bot.x - other.x;
          const dz = bot.z - other.z;
          const d = Math.hypot(dx, dz);
          if (d < closestD) closestD = d;
          if (d < 8.5 && d > 0.05) {
            threatX += (dx / d) / (d + 0.6);
            threatZ += (dz / d) / (d + 0.6);
          }
        }
        const kiteAng = Math.atan2(bot.z, bot.x) + 0.7;
        goalX = THREE.MathUtils.clamp(bot.x + threatX * 6.5 + Math.cos(kiteAng) * 6.0, -16.0, 16.0);
        goalZ = THREE.MathUtils.clamp(bot.z + threatZ * 6.5 + Math.sin(kiteAng) * 6.0, -16.0, 16.0);
        goalY = bot.y;

        if (closestD < 3.6 && bot.aiAbilityCooldown <= 0) {
          bot.aiAbilityCooldown = 9.0;
          triggerAbility(bot, Math.random() > 0.5 ? 'turbo_sprint' : 'shock_push');
        }
      } else if (holder) {
        if (bot.aiRole === 'intercept') {
          goalX = THREE.MathUtils.clamp(holder.x + holder.vx * 0.55, -16, 16);
          goalZ = THREE.MathUtils.clamp(holder.z + holder.vz * 0.55, -16, 16);
          goalY = holder.y;
        } else if (bot.aiRole === 'highground' && holder.y >= 4.2 && bot.y < 4.2) {
          // Head to nearest trampoline to rocket up to Tier 3 Sky-Bridges!
          let bestT = TRAMPOLINES[0];
          let bestD = 999;
          for (const tr of TRAMPOLINES) {
            if (Math.abs(tr.baseY - bot.y) > 1.4) continue;
            const d = Math.hypot(tr.x - bot.x, tr.z - bot.z);
            if (d < bestD) {
              bestD = d;
              bestT = tr;
            }
          }
          goalX = bestT.x;
          goalZ = bestT.z;
          goalY = bestT.baseY;
        } else {
          goalX = holder.x;
          goalZ = holder.z;
          goalY = holder.y;
        }
      }

      // Multi-Tier Navigation: if target is higher than bot, route to nearest Ramp Entry or Launch Pad!
      if (goalY - bot.y > 1.6) {
        if (goalY >= 4.5) {
          // Route to nearest Courtyard Super-Trampoline or Rampart Bounce Pad to reach Tier 3!
          let bestT = TRAMPOLINES[0];
          let bestD = 999;
          for (const tr of TRAMPOLINES) {
            if (Math.abs(tr.baseY - bot.y) > 1.5) continue;
            const d = Math.hypot(tr.x - bot.x, tr.z - bot.z);
            if (d < bestD) {
              bestD = d;
              bestT = tr;
            }
          }
          goalX = bestT.x;
          goalZ = bestT.z;
        } else if (bot.y < 1.5) {
          // Route to nearest Throne Ramp or Outer Stair entry!
          let bestE = RAMP_ENTRIES[0];
          let bestD = 999;
          for (const [rx, rz] of RAMP_ENTRIES) {
            const d = Math.hypot(rx - bot.x, rz - bot.z) + Math.hypot(rx - goalX, rz - goalZ) * 0.4;
            if (d < bestD) {
              bestD = d;
              bestE = [rx, rz];
            }
          }
          if (Math.hypot(bestE[0] - bot.x, bestE[1] - bot.z) > 1.8) {
            goalX = bestE[0];
            goalZ = bestE[1];
          }
        }
      }

      const dx = goalX - bot.x;
      const dz = goalZ - bot.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25 && bot.dashUntil < now && bot.knockbackUntil < now) {
        const nx = dx / dist;
        const nz = dz / dist;
        const spd = (isHolder ? 7.35 : 7.9) * (bot.turboUntil > now ? 1.4 : 1.0);
        bot.vx += nx * 38 * dt;
        bot.vz += nz * 38 * dt;
        const curS = Math.hypot(bot.vx, bot.vz);
        if (curS > spd) {
          bot.vx = (bot.vx / curS) * spd;
          bot.vz = (bot.vz / curS) * spd;
        }
        const tYaw = Math.atan2(nx, nz);
        const diff = Math.atan2(Math.sin(tYaw - bot.yaw), Math.cos(tYaw - bot.yaw));
        bot.yaw += diff * (1 - Math.exp(-10 * dt));
      }

      if (!isHolder && holder && bot.aiCooldown <= 0 && bot.hitStunUntil < now) {
        const dH = Math.hypot(holder.x - bot.x, holder.z - bot.z);
        if (dH < 2.25 && Math.abs(holder.y - bot.y) < 1.6) {
          bot.yaw = Math.atan2(holder.x - bot.x, holder.z - bot.z);
          doPunch(bot);
          bot.aiCooldown = 0.72 + Math.random() * 0.45;
        } else if (dH < 5.2 && dH > 2.8 && Math.abs(holder.y - bot.y) < 1.2 && Math.random() < 0.35) {
          const nx = (holder.x - bot.x) / dH;
          const nz = (holder.z - bot.z) / dH;
          bot.yaw = Math.atan2(nx, nz);
          bot.vx = nx * 16.5;
          bot.vz = nz * 16.5;
          bot.dashUntil = now + 190;
          bot.dashHitIds = [];
          bot.aiCooldown = 1.6 + Math.random() * 0.8;
        }
      }
    }

    // 4. Multi-Surface Physics Integration (Floor + Ceiling + 6 Launch Pads!)
    for (const f of nextFighters) {
      if (f.dashUntil > now) {
        for (const t of nextFighters) {
          if (t.id === f.id || f.dashHitIds.includes(t.id)) continue;
          const dx = t.x - f.x;
          const dz = t.z - f.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.45 && Math.abs(t.y - f.y) < 1.6) {
            f.dashHitIds.push(t.id);
            const nx = d > 0.05 ? dx / d : Math.sin(f.yaw);
            const nz = d > 0.05 ? dz / d : Math.cos(f.yaw);
            t.vx += nx * 11.2;
            t.vz += nz * 11.2;
            t.vy = Math.max(t.vy, 4.2);
            t.grounded = false;
            t.hitFlashUntil = now + 200;
            t.hitStunUntil = now + 180;
            t.knockbackUntil = now + 340;
            emitParticleBurst([t.x, t.y + 1.0, t.z], 'punch');
            if (f.isLocal || t.isLocal) {
              audioManager.playSfx('punch', 0.55, 1.04);
            }
            stealCrownDirect(f, t);
          }
        }
      }

      const fric = f.dashUntil > now ? 1.5 : f.knockbackUntil > now ? 2.4 : f.grounded ? 9.2 : 1.3;
      const damp = Math.exp(-fric * dt);
      f.vx *= damp;
      f.vz *= damp;

      f.vy -= CROWN_GRAVITY * dt;

      const slid = resolveElevationSlide(f.x, f.z, f.x + f.vx * dt, f.z + f.vz * dt, f.y);
      // Bots automatically vault over garden hedges / crate stacks if blocked!
      if (!f.isLocal && slid.blocked && f.grounded) {
        f.vy = 10.2;
        f.grounded = false;
      }
      const bounded = resolveArenaBoundsAndPillars(slid.x, slid.z, f.y, 0.5);
      f.x = bounded.x;
      f.z = bounded.z;

      const prevY = f.y;
      f.y += f.vy * dt;

      // Ceiling collision: prevents jumping upward THROUGH overhead Tier 2/3 decks!
      if (f.vy > 0) {
        const ceilY = getCeilingHeightAt(f.x, f.z, prevY);
        if (f.y + PLAYER_HEIGHT > ceilY) {
          f.y = Math.max(prevY, ceilY - PLAYER_HEIGHT);
          f.vy = 0;
        }
      }

      // Multi-Surface Floor Landing!
      const floorY = getFloorHeightAt(f.x, f.z, prevY);
      if (f.y <= floorY) {
        f.y = floorY;
        f.vy = 0;
        f.grounded = true;
        f.coyoteUntil = now + 130;
      } else if (f.y - floorY > 0.16) {
        f.grounded = false;
      }

      // 6 Launch Pads (4 Courtyard Super-Trampolines -> Tier 3 Towers + 2 Rampart Bounce Pads -> Sky-Bridges!)
      if (f.trampolineCdUntil < now) {
        for (const tr of TRAMPOLINES) {
          if (Math.abs(f.y - tr.baseY) < 0.7 && Math.hypot(f.x - tr.x, f.z - tr.z) < tr.radius) {
            f.vy = tr.vy;
            f.vx = tr.vx;
            f.vz = tr.vz;
            f.grounded = false;
            f.trampolineCdUntil = now + 480;
            playCrownSfx(f, 'whoosh', 0.45, tr.tier === 'courtyard' ? 1.25 : 1.45);
            emitParticleBurst([tr.x, tr.baseY + 0.5, tr.z], 'confetti');
            break;
          }
        }
      }
    }

    // 5. Fighter-to-Fighter Body Separation
    for (let i = 0; i < nextFighters.length; i++) {
      for (let j = i + 1; j < nextFighters.length; j++) {
        const a = nextFighters[i];
        const b = nextFighters[j];
        if (Math.abs(a.y - b.y) > 1.5) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const minSep = 0.96;
        if (d > 0.001 && d < minSep) {
          const nx = dx / d;
          const nz = dz / d;
          const push = (minSep - d) * 0.5;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }

    // 6. Golden Crown Physics, Pickup & Win Check
    let matchFinished = false;
    let winnerId: string | null = null;

    if (nextCrown.state === 'held' && nextCrown.holderId) {
      const h = nextFighters.find((f) => f.id === nextCrown.holderId);
      if (h) {
        nextCrown.x = h.x;
        nextCrown.y = h.y + 2.28;
        nextCrown.z = h.z;
        h.crownTime += dt;
        h.currentHoldStreak += dt;
        if (h.currentHoldStreak > h.longestHold) h.longestHold = h.currentHoldStreak;
        if (h.crownTime >= CROWN_WIN_TIME) {
          matchFinished = true;
          winnerId = h.id;
        }
      } else {
        nextCrown.state = 'loose';
        nextCrown.holderId = null;
      }
    } else {
      const prevCY = nextCrown.y;
      nextCrown.vy -= 24.0 * dt;
      nextCrown.x += nextCrown.vx * dt;
      nextCrown.z += nextCrown.vz * dt;
      nextCrown.y += nextCrown.vy * dt;

      const limit = PLAYER_CLAMP - 0.5;
      if (Math.abs(nextCrown.x) > limit) {
        nextCrown.x = Math.sign(nextCrown.x) * limit;
        nextCrown.vx = -nextCrown.vx * 0.6;
      }
      if (Math.abs(nextCrown.z) > limit) {
        nextCrown.z = Math.sign(nextCrown.z) * limit;
        nextCrown.vz = -nextCrown.vz * 0.6;
      }

      const cFloor = getFloorHeightAt(nextCrown.x, nextCrown.z, prevCY) + 0.52;
      if (nextCrown.y <= cFloor) {
        nextCrown.y = cFloor;
        if (Math.abs(nextCrown.vy) > 1.4) {
          nextCrown.vy = -nextCrown.vy * 0.56;
          nextCrown.vx *= 0.76;
          nextCrown.vz *= 0.76;
        } else {
          nextCrown.vy = 0;
          nextCrown.vx *= Math.exp(-6 * dt);
          nextCrown.vz *= Math.exp(-6 * dt);
        }
      }

      if (now - nextCrown.looseSince > 12000) {
        nextCrown.x = 0;
        nextCrown.y = DAIS_Y + 0.72;
        nextCrown.z = 0;
        nextCrown.vx = 0;
        nextCrown.vy = 0;
        nextCrown.vz = 0;
        nextCrown.looseSince = now;
      }

      for (const f of nextFighters) {
        if (f.id === nextCrown.formerHolderId && now < nextCrown.formerLockUntil) continue;
        if (f.id === nextCrown.attackerLockId && now < nextCrown.attackerLockUntil) continue;
        const d = Math.hypot(f.x - nextCrown.x, f.z - nextCrown.z);
        const dy = Math.abs(f.y + 1.0 - nextCrown.y);
        if (d < 1.38 && dy < 1.75) {
          nextCrown.state = 'held';
          nextCrown.holderId = f.id;
          nextCrown.stealGraceUntil = now + 1000;
          nextCrown.x = f.x;
          nextCrown.y = f.y + 2.28;
          nextCrown.z = f.z;
          audioManager.playSfx('ability_unlock', 0.75, 1.05);
          emitParticleBurst([f.x, f.y + 2.1, f.z], 'confetti');
          cs.setBanner(`${f.name} TACI KAPTI!`, '#facc15', 1600);
          break;
        }
      }
    }

    if (!matchFinished && nextTimeLeft <= 0) {
      matchFinished = true;
      const ranked = [...nextFighters].sort((a, b) => {
        if (Math.abs(b.crownTime - a.crownTime) > 0.01) return b.crownTime - a.crownTime;
        if (Math.abs(b.longestHold - a.longestHold) > 0.01) return b.longestHold - a.longestHold;
        return b.steals - a.steals;
      });
      winnerId = ranked[0]?.id || 'local';
    }

    if (matchFinished) {
      useGameStore.setState({ phase: 'ended' });
      audioManager.playVoiceEvent('victory', 'victory');
      emitParticleBurst([0, DAIS_Y + 2.5, 0], 'confetti');
    }

    // 7. Commercial-Grade AAA Spring-Arm + Underpass Ceiling Camera (Zero wall jams, zero exit snaps!)
    if (local) {
      camRig.update(camera, local.x, local.y, local.z, dt, {
        isDashing: local.dashUntil > now,
        shake: nextShake,
        world: CROWN_CAM_WORLD,
      });
    }

    useCrownStore.setState({
      matchTimeLeft: nextTimeLeft,
      fighters: nextFighters,
      crown: nextCrown,
      abilityCooldown: nextAbCd,
      punchCooldown: nextPunchCd,
      dashCooldown: nextDashCd,
      hitStopUntil,
      cameraShake: nextShake,
      matchFinished,
      winnerId,
    });

    if (game.mode === 'multiplayer' && game.isHost) {
      netSyncRef.current += dt;
      if (matchFinished || netSyncRef.current >= 0.05) {
        netSyncRef.current = 0;
        socketClient.sendPartySnapshot('crown', {
          fighters: nextFighters,
          crown: nextCrown,
          matchTimeLeft: nextTimeLeft,
          matchFinished,
          winnerId,
        });
      }
    }
  });

  const leaderId = useMemo(() => {
    let best = fighters[0];
    for (const f of fighters) if (f.crownTime > (best?.crownTime ?? -1)) best = f;
    return best?.id;
  }, [fighters]);

  const shadowSize = quality === 'high' ? 2048 : 1024;

  return (
    <group>
      <RoyalSkyCitadelEnvironment
        stoneTex={stoneTex}
        marbleTex={marbleTex}
        cedarTex={cedarTex}
        shadowSize={shadowSize}
        quality={quality}
      />

      <GoldenCrownMesh x={crown.x} y={crown.y} z={crown.z} isHeld={crown.state === 'held'} />

      {fighters.map((f) => (
        <CrownCharacterMesh
          key={f.id}
          fighter={f}
          isHolder={crown.state === 'held' && crown.holderId === f.id}
          isLeader={f.id === leaderId && f.crownTime > 0.5}
        />
      ))}
    </group>
  );
};
