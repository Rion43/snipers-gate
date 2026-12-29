import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ARENA_BANDS, BandSpec, CORE_RADIUS, crumblingArena } from './crumblingArena';

function makeDohyoCoreTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Clean warm traditional Japanese Dohyo oak wood
  ctx.fillStyle = '#cfa06b';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 26) {
    ctx.fillStyle = y % 52 === 0 ? 'rgba(92,52,20,0.13)' : 'rgba(255,240,215,0.08)';
    ctx.fillRect(0, y, 512, 13);
  }
  // Subtle wood grain streaks
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = 'rgba(72,40,14,0.06)';
    ctx.fillRect(0, (i * 17) % 512, 512, 2);
  }
  // Single crisp classic white Dohyo center ring + 2 clean shikiri starting bars
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillRect(216, 214, 80, 10);
  ctx.fillRect(216, 288, 80, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function makeStoneSlabTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle speckled stone grain so every individual tile catches spotlight specular crisply
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = i % 3 === 0 ? 205 : i % 2 === 0 ? 235 : 182;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 3, 3);
  }
  // Subtle weathered stone seam border
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a single beveled polar-wedge stone slab centered at its own local centroid (rMid, 0)
 * so rotation around local X/Y/Z tumbles naturally around the slab's center of mass!
 */
function buildWedgeSlabGeometry(spec: BandSpec): THREE.BufferGeometry {
  const gapRad = 0.011; // crisp visible mortar gap between neighboring slabs
  const gapR = 0.055;
  const halfAng = Math.PI / spec.count - gapRad;
  const rIn = spec.rMin + gapR;
  const rOut = spec.rMax - gapR;
  const rMid = (spec.rMin + spec.rMax) * 0.5;

  // Shape in XY plane (later rotated so +X = radial outward, +Y = up, +Z = tangent)
  const shape = new THREE.Shape();
  const segs = 4;
  // Inner arc (-halfAng -> +halfAng)
  for (let i = 0; i <= segs; i++) {
    const a = -halfAng + (i / segs) * (halfAng * 2);
    const px = Math.cos(a) * rIn - rMid;
    const py = Math.sin(a) * rIn;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  // Outer arc (+halfAng -> -halfAng)
  for (let i = segs; i >= 0; i--) {
    const a = -halfAng + (i / segs) * (halfAng * 2);
    const px = Math.cos(a) * rOut - rMid;
    const py = Math.sin(a) * rOut;
    shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: spec.thickness - 0.1,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.035,
    bevelSegments: 2,
  });

  // Orient so top flat face sits flush at y = 0.0 and slab extends downward to y = -thickness!
  geo.rotateX(Math.PI / 2);
  geo.translate(0, -0.05, 0);
  geo.computeVertexNormals();
  return geo;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _warnColor = new THREE.Color('#ef4444');
const _hotColor = new THREE.Color('#ff6b2b');
const _baseEuler = new THREE.Euler();
const _tumbleEuler = new THREE.Euler();
const _qBase = new THREE.Quaternion();
const _qTumble = new THREE.Quaternion();

interface BandInstancedProps {
  spec: BandSpec;
  stoneTex: THREE.CanvasTexture;
}

const CrumblingBandInstanced: React.FC<BandInstancedProps> = ({ spec, stoneTex }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => buildWedgeSlabGeometry(spec), [spec]);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const tiles = crumblingArena.bandTiles[spec.band];
    const tNow = clock.elapsedTime;

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      if (tile.state === 'gone') {
        _dummy.position.set(0, -60, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      _dummy.position.set(tile.midX + tile.dx, tile.dy, tile.midZ + tile.dz);
      // Base orientation aligns local +X with radial angle `tile.angMid` (note: Three.js Y-rotation maps +X to (cos(ry), -sin(ry)))
      _baseEuler.set(0, -tile.angMid, 0);
      _qBase.setFromEuler(_baseEuler);
      _tumbleEuler.set(tile.rx, tile.ry, tile.rz);
      _qTumble.setFromEuler(_tumbleEuler);
      _dummy.quaternion.copy(_qTumble).multiply(_qBase);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      // Dynamic fracture-heat color shift while shaking / snapping off
      if (tile.state === 'shaking') {
        const pulse = 0.5 + 0.5 * Math.sin(tNow * (12 + tile.shakeProgress * 22) + tile.seed);
        const mix = THREE.MathUtils.clamp(0.28 + tile.shakeProgress * 0.68, 0, 1);
        _tmpColor.copy(tile.baseColor).lerp(pulse > 0.5 ? _hotColor : _warnColor, mix);
        mesh.setColorAt(i, _tmpColor);
      } else if (tile.state === 'falling') {
        _tmpColor.copy(tile.baseColor).multiplyScalar(0.75);
        mesh.setColorAt(i, _tmpColor);
      } else {
        mesh.setColorAt(i, tile.baseColor);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geo, undefined, spec.count]}
      castShadow
      receiveShadow
      frustumCulled={false}
    >
      <meshStandardMaterial
        map={stoneTex}
        roughness={spec.band >= 2 ? 0.56 : 0.48}
        metalness={spec.band >= 2 ? 0.14 : 0.06}
      />
    </instancedMesh>
  );
};

export const CrumblingSumoArena: React.FC = () => {
  const woodTex = useMemo(() => makeDohyoCoreTexture(), []);
  const stoneTex = useMemo(() => makeStoneSlabTexture(), []);

  useEffect(
    () => () => {
      woodTex.dispose();
      stoneTex.dispose();
    },
    [woodTex, stoneTex]
  );

  return (
    <group>
      {/* Permanent Safe Center Dohyo Core (R = 4.48m) */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, -0.5, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[CORE_RADIUS, CORE_RADIUS + 0.1, 1.0, 44]} />
          <meshStandardMaterial map={woodTex} roughness={0.44} metalness={0.05} />
        </mesh>
        {/* Crisp Dark-Timber Rim around Permanent Core */}
        <mesh position={[0, 0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[CORE_RADIUS - 0.02, 0.055, 8, 48]} />
          <meshStandardMaterial color="#3b2614" roughness={0.55} />
        </mesh>
        {/* Heavy Architectural Central Pedestal Column */}
        <mesh position={[0, -7.5, 0]} receiveShadow>
          <cylinderGeometry args={[2.5, 3.6, 13, 24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.52} metalness={0.45} />
        </mesh>
        <mesh position={[0, -1.25, 0]}>
          <cylinderGeometry args={[3.9, 2.7, 0.7, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.55} />
        </mesh>
      </group>

      {/* 4 Concentric Bands = 88 Individual Beveled Physical Crumbling Stone/Wood Slabs (Only 4 InstancedMesh Draw Calls!) */}
      {ARENA_BANDS.map((spec) => (
        <CrumblingBandInstanced key={spec.band} spec={spec} stoneTex={stoneTex} />
      ))}
    </group>
  );
};
