import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { MAP_BOUNDS, MAP_COVERS, SANDBAG_CLUSTERS } from './mapData';
import { getProceduralTextures } from './textures';
import {
  createMistHaloMaterial,
  createRainStreakMaterial,
  createStormSkyMaterial,
  createVolumetricBeamMaterial,
} from './shaders';
import { CrateState, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, NormalizedModel } from './ModelAsset';
import { SniperTowerAvatar } from './SniperTowerAvatar';

const IS_MOBILE =
  typeof window !== 'undefined' &&
  (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    window.matchMedia?.('(pointer: coarse)').matches);

const RAIN_COUNT = IS_MOBILE ? 220 : 480;
const RIPPLE_COUNT = IS_MOBILE ? 28 : 64;
const RAFTER_COUNT = 64;
const RAZOR_WIRE_PER_SIDE = 54;
const BARREL_POSITIONS: [number, number, number][] = [
  [-15, 0.55, 29.8],
  [-14.2, 0.55, 29.5],
  [-16.2, 0.55, 0.8],
  [17.6, 0.55, 7.4],
  [18.5, 0.55, 7.1],
  [5.8, 0.55, 13.4],
  [-6.8, 0.55, -13.2],
  [12.5, 0.55, -26.5],
];

const WEST_SEARCHLIGHTS: { z: number; color: string; warm: boolean }[] = [
  { z: -34, color: '#e2f0ff', warm: false },
  { z: -16, color: '#ffe09e', warm: true },
  { z: 2, color: '#dceeff', warm: false },
  { z: 20, color: '#ffdf9a', warm: true },
  { z: 38, color: '#e2f0ff', warm: false },
];
const EAST_SEARCHLIGHTS: { z: number; color: string; warm: boolean }[] = [
  { z: -26, color: '#dceeff', warm: false },
  { z: 0, color: '#ffde99', warm: true },
  { z: 26, color: '#dceeff', warm: false },
];
const EAST_PILASTERS_Z = [-44, -36, -28, -20, -12, -4, 4, 12, 20, 28, 36, 44, 52];
const WEST_BAY_DOORS_Z = [-30, -12, 6, 24, 42];

// 1. Camera-faded falling rain streaks catching compound floodlights
function RainSystem() {
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const rainMat = useMemo(() => createRainStreakMaterial(), []);

  useEffect(() => () => rainMat.dispose(), [rainMat]);

  const drops = useMemo(() => {
    const arr: { x: number; y: number; z: number; speed: number }[] = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 50,
        y: Math.random() * 20,
        z: -48 + Math.random() * 98,
        speed: 25 + Math.random() * 7,
      });
    }
    return arr;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, rawDelta) => {
    const mesh = rainRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05) * useGameStore.getState().timeScale;

    for (let i = 0; i < RAIN_COUNT; i++) {
      const d = drops[i];
      d.y -= d.speed * dt;
      if (d.y < 0) d.y += 20;
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0.06, 0, 0.04);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={rainRef}
      args={[undefined, undefined, RAIN_COUNT]}
      material={rainMat}
      frustumCulled={false}
    >
      <planeGeometry args={[0.022, 1.35]} />
    </instancedMesh>
  );
}

// 2. Expanding raindrop splash ripples on the wet courtyard puddles (Reference Photo 2!)
function PuddleRipples() {
  const rippleRef = useRef<THREE.InstancedMesh>(null);
  const ripples = useMemo(() => {
    const arr: { x: number; z: number; phase: number; speed: number; maxScale: number }[] = [];
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 44,
        z: -42 + Math.random() * 88,
        phase: Math.random(),
        speed: 0.75 + Math.random() * 0.6,
        maxScale: 0.45 + Math.random() * 0.55,
      });
    }
    return arr;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, rawDelta) => {
    const mesh = rippleRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05) * useGameStore.getState().timeScale;

    for (let i = 0; i < RIPPLE_COUNT; i++) {
      const r = ripples[i];
      r.phase += r.speed * dt;
      if (r.phase > 1) {
        r.phase -= 1;
        r.x = (Math.random() - 0.5) * 44;
        r.z = -42 + Math.random() * 88;
      }
      const s = 0.08 + r.phase * r.maxScale;
      dummy.position.set(r.x, 0.026, r.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(s, s, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={rippleRef} args={[undefined, undefined, RIPPLE_COUNT]} frustumCulled={false}>
      <ringGeometry args={[0.42, 0.5, 16]} />
      <meshBasicMaterial
        color="#d4ccb8"
        transparent
        opacity={0.22}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
}

// 3. Detailed Realistic Corrugated Shipping Container with Steel Corner Castings, Doors & Locking Bars
function ShippingContainerMesh({
  size,
  variant,
  coverId,
  position,
  rotation,
}: {
  size: [number, number, number];
  variant: 'rust' | 'olive';
  coverId?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const [w, h, d] = size;

  return (
    <group position={position} rotation={rotation}>
      {/* Main Corrugated Steel Hull */}
      <mesh castShadow receiveShadow userData={{ isCover: true, coverId }}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          map={variant === 'rust' ? textures.containerRedMap : textures.containerBlueMap}
          bumpMap={textures.metalBump}
          bumpScale={0.05}
          roughness={0.44}
          metalness={0.54}
        />
      </mesh>
      {/* Heavy Steel Corner Framing Posts & ISO Castings */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`post-${sx}-${sz}`}
            position={[(sx * w) / 2, 0, (sz * d) / 2]}
            castShadow
          >
            <boxGeometry args={[0.18, h + 0.05, 0.18]} />
            <meshStandardMaterial color="#202428" roughness={0.38} metalness={0.86} />
          </mesh>
        ))
      )}
      {/* Top & Bottom Longitudinal Frame Rails */}
      {[-1, 1].map((sy) =>
        [-1, 1].map((sz) => (
          <mesh key={`rail-${sy}-${sz}`} position={[0, (sy * h) / 2, (sz * d) / 2]}>
            <boxGeometry args={[w + 0.16, 0.16, 0.16]} />
            <meshStandardMaterial color="#1e2226" roughness={0.4} metalness={0.84} />
          </mesh>
        ))
      )}
      {/* End-Face Cargo Door Vertical Locking Rods */}
      {[-0.45, -0.15, 0.15, 0.45].map((zOff, i) => (
        <mesh key={`lock-${i}`} position={[w / 2 + 0.04, 0, zOff * (d * 0.65)]}>
          <cylinderGeometry args={[0.025, 0.025, h * 0.88, 6]} />
          <meshStandardMaterial color="#707880" roughness={0.32} metalness={0.88} />
        </mesh>
      ))}
    </group>
  );
}

// 3b. Heavy Military Precast Concrete Blast Wall (T-Wall) with Chamfered Base, Steel Lifting Hooks & Ribbing
function ConcreteBlastWallMesh({
  size,
  coverId,
}: {
  size: [number, number, number];
  coverId: string;
}) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const [w, h, d] = size;

  return (
    <group>
      {/* Main Reinforced Concrete Wall Slab */}
      <mesh castShadow receiveShadow userData={{ isCover: true, coverId }}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          map={textures.concreteMap}
          normalMap={textures.concreteNormal}
          normalScale={new THREE.Vector2(0.55, 0.55)}
          roughness={0.58}
          metalness={0.08}
        />
      </mesh>
      {/* Wider Flared T-Wall Footing Plinth */}
      <mesh position={[0, -h / 2 + 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.12, 0.32, d + 0.34]} />
        <meshStandardMaterial map={textures.concreteMap} roughness={0.68} metalness={0.06} />
      </mesh>
      {/* Top Weathered Steel Coping Cap */}
      <mesh position={[0, h / 2 + 0.04, 0]} castShadow>
        <boxGeometry args={[w + 0.06, 0.08, d + 0.06]} />
        <meshStandardMaterial color="#3c4044" roughness={0.48} metalness={0.72} />
      </mesh>
      {/* Vertical Structural Steel Buttress Ribs on wide walls */}
      {w >= 4.5 &&
        [-w * 0.28, w * 0.28].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0, 0]} castShadow>
            <boxGeometry args={[0.14, h * 0.94, d + 0.14]} />
            <meshStandardMaterial color="#32363a" roughness={0.5} metalness={0.65} />
          </mesh>
        ))}
    </group>
  );
}

// 4. Reusable Chamfered Concrete Jersey Barrier (matches Reference Photo 1!)
function useJerseyBarrierGeometry(width: number, height: number, depth: number) {
  return useMemo(() => {
    const shape = new THREE.Shape();
    const baseHalf = depth / 2;
    const topHalf = Math.min(baseHalf * 0.34, 0.17);
    const midHalf = baseHalf * 0.56;
    const toeH = Math.min(0.2, height * 0.22);
    const slopeH = Math.min(0.48, height * 0.46);

    shape.moveTo(-baseHalf, 0);
    shape.lineTo(baseHalf, 0);
    shape.lineTo(baseHalf, toeH);
    shape.lineTo(midHalf, slopeH);
    shape.lineTo(topHalf, height);
    shape.lineTo(-topHalf, height);
    shape.lineTo(-midHalf, slopeH);
    shape.lineTo(-baseHalf, toeH);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    geo.rotateY(Math.PI / 2);
    geo.translate(-width / 2, -height / 2, 0);
    geo.computeVertexNormals();
    return geo;
  }, [width, height, depth]);
}

function JerseyBarrierMesh({
  size,
  material,
  coverId,
}: {
  size: [number, number, number];
  material: 'concrete' | 'hazard';
  coverId: string;
}) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const geo = useJerseyBarrierGeometry(size[0], size[1], size[2]);

  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh geometry={geo} castShadow receiveShadow userData={{ isCover: true, coverId }}>
      <meshStandardMaterial
        map={material === 'hazard' ? textures.hazardMap : textures.concreteMap}
        bumpMap={textures.concreteBump}
        bumpScale={0.06}
        roughness={0.5}
        metalness={0.08}
      />
    </mesh>
  );
}

// 4b. Industrial Heavy Steel Pipeline Cover with Bolted Collar Flanges & Concrete Cradles
function IndustrialPipeCover({
  size,
  coverId,
}: {
  size: [number, number, number];
  coverId: string;
}) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const [w, h, d] = size;
  const r = Math.min(h, d) * 0.44;

  return (
    <group>
      {/* Main Horizontal Pressure Pipe */}
      <mesh
        rotation={[0, 0, Math.PI / 2]}
        position={[0, 0.04, 0]}
        castShadow
        receiveShadow
        userData={{ isCover: true, coverId }}
      >
        <cylinderGeometry args={[r, r, w, 18]} />
        <meshStandardMaterial
          map={textures.metalMap}
          bumpMap={textures.metalBump}
          bumpScale={0.04}
          color="#788490"
          roughness={0.36}
          metalness={0.78}
        />
      </mesh>
      {/* Steel Bolted Collar Flanges + Concrete Support Cradles */}
      {[-w * 0.36, 0, w * 0.36].map((xPos, idx) => (
        <group key={idx} position={[xPos, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[r * 1.14, r * 1.14, 0.16, 16]} />
            <meshStandardMaterial color="#3c444c" roughness={0.4} metalness={0.85} />
          </mesh>
          <mesh position={[0, -h * 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.38, h * 0.42, d * 0.96]} />
            <meshStandardMaterial map={textures.concreteMap} roughness={0.62} metalness={0.08} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// 5. True GLSL Volumetric Guard Searchlight + Gaussian Halo Sprite
function GuardSearchlight({
  position,
  side,
  color,
  warm,
}: {
  position: [number, number, number];
  side: 'west' | 'east';
  color: string;
  warm: boolean;
}) {
  const beamMat = useMemo(() => createVolumetricBeamMaterial(color, warm ? 0.34 : 0.28), [color, warm]);
  const haloMat = useMemo(() => createMistHaloMaterial(color, 0.72), [color]);

  useEffect(
    () => () => {
      beamMat.dispose();
      haloMat.dispose();
    },
    [beamMat, haloMat]
  );

  useFrame(({ clock }) => {
    beamMat.uniforms.uTime.value = clock.elapsedTime;
  });

  const dirX = side === 'west' ? 1 : -1;
  const rotZ = side === 'west' ? 0.68 : -0.68;

  return (
    <group position={position}>
      {/* Steel Arm Bracket */}
      <mesh position={[-dirX * 0.35, 0.12, 0]}>
        <boxGeometry args={[0.8, 0.14, 0.14]} />
        <meshStandardMaterial color="#1a1e22" roughness={0.45} metalness={0.85} />
      </mesh>
      {/* Hooded Industrial Floodlight Housing */}
      <mesh rotation={[0, 0, rotZ]} castShadow>
        <boxGeometry args={[0.75, 0.48, 0.62]} />
        <meshStandardMaterial color="#1b1f24" roughness={0.4} metalness={0.85} />
      </mesh>
      {/* Blinding Emissive Bulb Lens */}
      <mesh position={[dirX * 0.28, -0.18, 0]} rotation={[0, 0, rotZ]}>
        <boxGeometry args={[0.16, 0.38, 0.46]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive={color}
          emissiveIntensity={6.0}
          toneMapped={false}
        />
      </mesh>
      {/* Soft Gaussian Radial Mist Glow right at the bulb */}
      <mesh position={[dirX * 0.55, -0.35, 0]} rotation={[0, side === 'west' ? Math.PI / 2 : -Math.PI / 2, 0]} material={haloMat}>
        <planeGeometry args={[5.5, 5.5]} />
      </mesh>
      {/* True GLSL Fresnel-Faded Volumetric Light Cone */}
      <group position={[dirX * 0.35, -0.22, 0]} rotation={[0, 0, rotZ]}>
        <mesh position={[0, -7.8, 0]} material={beamMat}>
          <coneGeometry args={[5.8, 15.6, 28, 1, true]} />
        </mesh>
      </group>
      {/* Ground Pool Illumination */}
      <pointLight
        position={[dirX * 5.2, -5.4, 0]}
        color={color}
        intensity={warm ? 16 : 12}
        distance={22}
        decay={1.8}
      />
    </group>
  );
}

// 6. Compound Architecture: Left Detention Block w/ 64 Awning Rafters, Right Wall w/ Y-Posts & Razor Wire, Containers
function CompoundArchitecture() {
  const textures = useMemo(() => getProceduralTextures(), []);
  const sandbagRef = useRef<THREE.InstancedMesh>(null);
  const razorRef = useRef<THREE.InstancedMesh>(null);
  const rafterRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    // Sandbags
    if (sandbagRef.current) {
      SANDBAG_CLUSTERS.forEach(([x, y, z, rotY], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1.08, 0.42, 0.64);
        dummy.updateMatrix();
        sandbagRef.current!.setMatrixAt(i, dummy.matrix);
      });
      sandbagRef.current.instanceMatrix.needsUpdate = true;
    }

    // 64 Protruding Steel Roof Rafters/Teeth along Left Detention Block Awning (Reference Photo 1 & 2!)
    if (rafterRef.current) {
      for (let i = 0; i < RAFTER_COUNT; i++) {
        const z = -46 + i * 1.54;
        dummy.position.set(-21.35, 7.12, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rafterRef.current.setMatrixAt(i, dummy.matrix);
      }
      rafterRef.current.instanceMatrix.needsUpdate = true;
    }

    // Dense Razor-Wire Coils along West & East Wall Tops
    if (razorRef.current) {
      let idx = 0;
      for (let i = 0; i < RAZOR_WIRE_PER_SIDE; i++) {
        const z = -47 + i * 1.85;
        dummy.position.set(-25.0, 11.4, z);
        dummy.rotation.set(0.15, 0.4 + (i % 4) * 0.15, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        razorRef.current.setMatrixAt(idx++, dummy.matrix);

        dummy.position.set(25.0, 11.4, z);
        dummy.rotation.set(-0.15, -0.4 - (i % 4) * 0.15, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        razorRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      razorRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  return (
    <group>
      {/* Instanced Sandbags */}
      <instancedMesh
        ref={sandbagRef}
        args={[undefined, undefined, SANDBAG_CLUSTERS.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
        userData={{ isCover: true }}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={textures.sandbagMap} roughness={0.65} metalness={0.05} />
      </instancedMesh>

      {/* 64 Individual Protruding Steel Roof Rafters along West Overhang */}
      <instancedMesh ref={rafterRef} args={[undefined, undefined, RAFTER_COUNT]} frustumCulled={false} castShadow>
        <boxGeometry args={[0.95, 0.48, 0.22]} />
        <meshStandardMaterial color="#3c3c3a" roughness={0.48} metalness={0.78} />
      </instancedMesh>

      {/* Instanced Metallic Razor-Wire Coils */}
      <instancedMesh ref={razorRef} args={[undefined, undefined, RAZOR_WIRE_PER_SIDE * 2]} frustumCulled={false}>
        <torusGeometry args={[0.42, 0.024, 6, 14]} />
        <meshStandardMaterial color="#96a0a8" roughness={0.3} metalness={0.88} />
      </instancedMesh>

      {/* Oil Barrels (Real GLB with exact 1:1 mesh colliders!) */}
      {BARREL_POSITIONS.map(([x, _y, z], idx) => (
        <RigidBody key={`barrel-${idx}`} type="fixed" colliders="trimesh">
          <NormalizedModel
            url={MODEL_PATHS.barrel}
            uniformHeight={1.15}
            position={[x, 0, z]}
            rotation={[0, idx * 1.1, 0]}
            userData={{ isCover: true }}
          />
        </RigidBody>
      ))}

      {/* Physics colliders for sandbag rows */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.7, 0.45, 0.45]} position={[13.1, 0.45, 31]} />
        <CuboidCollider args={[1.7, 0.45, 0.45]} position={[18.6, 0.45, 12.2]} />
        <CuboidCollider args={[1.7, 0.45, 0.45]} position={[12.1, 0.45, -2.1]} />
        <CuboidCollider args={[1.7, 0.45, 0.45]} position={[16.6, 0.45, -16]} />
        <CuboidCollider args={[1.2, 0.45, 0.45]} position={[-7.0, 0.45, 18.1]} />
        <CuboidCollider args={[1.2, 0.45, 0.45]} position={[7.0, 0.45, -6.1]} />
      </RigidBody>

      {/* === LEFT DETENTION BLOCK WING (Loading Dock, Recessed Roll-Up Bay Doors, Heavy Awning) === */}
      <group>
        {/* Continuous Cantilevered Concrete/Steel Roof Canopy */}
        <mesh position={[-23.2, 7.65, 2]} castShadow receiveShadow>
          <boxGeometry args={[4.6, 0.8, 102]} />
          <meshStandardMaterial map={textures.concreteMap} roughness={0.55} metalness={0.2} />
        </mesh>
        {/* Concrete Loading Dock Ledge */}
        <mesh position={[-24.2, 0.52, 2]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 1.04, 98]} />
          <meshStandardMaterial map={textures.concreteMap} roughness={0.62} metalness={0.08} />
        </mesh>
        {/* Recessed Steel Cargo Bay Shutter Doors + Pilaster Frames */}
        {WEST_BAY_DOORS_Z.map((z) => (
          <group key={`bay-${z}`} position={[-24.9, 3.6, z]}>
            <mesh receiveShadow>
              <boxGeometry args={[0.25, 5.2, 7.6]} />
              <meshStandardMaterial map={textures.shutterDoorMap} roughness={0.42} metalness={0.72} />
            </mesh>
            {/* Concrete Divider Column */}
            <mesh position={[0.45, 0.2, 5.4]} castShadow receiveShadow>
              <boxGeometry args={[1.1, 7.2, 1.3]} />
              <meshStandardMaterial map={textures.concreteMap} roughness={0.6} metalness={0.08} />
            </mesh>
          </group>
        ))}
      </group>

      {/* === RIGHT PRISON PERIMETER WALL (Precast Buttresses, Wall Cap, Y-Bracket Wire Posts) === */}
      <group>
        {/* Top Sloped Concrete Wall Coping */}
        <mesh position={[25.1, 10.95, 2]}>
          <boxGeometry args={[1.2, 0.4, 106]} />
          <meshStandardMaterial map={textures.concreteMap} roughness={0.55} metalness={0.1} />
        </mesh>
        {EAST_PILASTERS_Z.map((z) => (
          <group key={`pilaster-e-${z}`} position={[24.8, 0, z]}>
            {/* Heavy Concrete Buttress Column */}
            <mesh position={[0, 5.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.95, 11, 1.15]} />
              <meshStandardMaterial map={textures.concreteMap} roughness={0.58} metalness={0.08} />
            </mesh>
            {/* Tilted Steel Razor-Wire Fence Post */}
            <mesh position={[0.1, 11.6, 0]} rotation={[0, 0, 0.35]}>
              <cylinderGeometry args={[0.045, 0.045, 1.4, 6]} />
              <meshStandardMaterial color="#586068" roughness={0.4} metalness={0.85} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Wall-Mounted Volumetric Guard Searchlights */}
      {WEST_SEARCHLIGHTS.map((sl) => (
        <GuardSearchlight
          key={`wsl-${sl.z}`}
          position={[-22.2, 6.75, sl.z]}
          side="west"
          color={sl.color}
          warm={sl.warm}
        />
      ))}
      {EAST_SEARCHLIGHTS.map((sl) => (
        <GuardSearchlight
          key={`esl-${sl.z}`}
          position={[24.1, 8.9, sl.z]}
          side="east"
          color={sl.color}
          warm={sl.warm}
        />
      ))}

      {/* Top Perimeter Galvanized Security Wire Rails along East Wall Coping */}
      <group>
        {[11.65, 12.15].map((yPos) => (
          <mesh key={`wire-rail-${yPos}`} position={[24.95, yPos, 2]}>
            <boxGeometry args={[0.05, 0.05, 102]} />
            <meshStandardMaterial color="#8c96a0" roughness={0.35} metalness={0.86} />
          </mesh>
        ))}
      </group>

      {/* Surrounding Urban Detention Complex Skyline (Real 3D Multi-Story Buildings behind perimeter walls!) */}
      <group>
        <NormalizedModel url={MODEL_PATHS.building1} uniformHeight={26} position={[-39, 0, -28]} rotation={[0, Math.PI / 2, 0]} tint="#464d56" receiveShadow={false} />
        <NormalizedModel url={MODEL_PATHS.building2} uniformHeight={34} position={[-42, 0, 14]} rotation={[0, Math.PI / 2, 0]} tint="#3e454e" receiveShadow={false} />
        <NormalizedModel url={MODEL_PATHS.building3} uniformHeight={19} position={[39, 0, -24]} rotation={[0, -Math.PI / 2, 0]} tint="#484e54" receiveShadow={false} />
        <NormalizedModel url={MODEL_PATHS.building1} uniformHeight={28} position={[41, 0, 20]} rotation={[0, -Math.PI / 2, 0]} tint="#424850" receiveShadow={false} />
        <NormalizedModel url={MODEL_PATHS.building2} uniformHeight={36} position={[-26, 0, -64]} rotation={[0, 0, 0]} tint="#3c424a" receiveShadow={false} />
        <NormalizedModel url={MODEL_PATHS.building1} uniformHeight={30} position={[26, 0, -64]} rotation={[0, 0, 0]} tint="#40464e" receiveShadow={false} />
      </group>

      {/* Upper Stacked Corrugated Shipping Containers (matches Reference Photos 1 & 2!) */}
      <ShippingContainerMesh size={[6.2, 2.9, 2.6]} variant="olive" position={[-17.5, 4.35, 27.5]} />
      <ShippingContainerMesh size={[6.0, 2.9, 2.6]} variant="rust" position={[20.6, 4.35, 4.0]} rotation={[0, 0.04, 0]} />
      <ShippingContainerMesh size={[6.2, 2.9, 2.6]} variant="olive" position={[20.8, 4.35, -34.0]} rotation={[0, -0.05, 0]} />

      {/* Mid-Yard Medkit Checkpoint Overhead Steel Shelter Frame & Caged Beacon */}
      <group position={[0, 0, 2.0]}>
        {[-2.2, 2.2].map((px) => (
          <mesh key={`ck-post-${px}`} position={[px, 1.5, -1.6]} castShadow>
            <boxGeometry args={[0.14, 3.0, 0.14]} />
            <meshStandardMaterial color="#383e45" roughness={0.42} metalness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 3.02, -1.6]} castShadow>
          <boxGeometry args={[4.8, 0.16, 0.42]} />
          <meshStandardMaterial color="#2b3036" roughness={0.45} metalness={0.82} />
        </mesh>
        <mesh position={[0, 2.86, -1.6]}>
          <boxGeometry args={[1.2, 0.08, 0.18]} />
          <meshStandardMaterial
            color="#d8fff0"
            emissive="#10b981"
            emissiveIntensity={3.5}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Raised Concrete Sidewalk Curbs along Left & Right Wings + Wet Drainage Grates & Tactical Road Markings */}
      <mesh position={[-22.6, 0.08, 2]} receiveShadow>
        <boxGeometry args={[2.6, 0.16, 98]} />
        <meshStandardMaterial map={textures.concreteMap} roughness={0.62} metalness={0.08} />
      </mesh>
      <mesh position={[23.4, 0.08, 2]} receiveShadow>
        <boxGeometry args={[2.2, 0.16, 98]} />
        <meshStandardMaterial map={textures.concreteMap} roughness={0.62} metalness={0.08} />
      </mesh>
      {[-34, -22, -10, 4, 16, 28, 38].map((z) => (
        <mesh key={`drain-${z}`} position={[0, 0.024, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.4, 2.6]} />
          <meshStandardMaterial color="#181c20" roughness={0.35} metalness={0.85} />
        </mesh>
      ))}
      {[-9.5, 9.5].map((x) => (
        <mesh key={`lane-${x}`} position={[x, 0.02, 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.24, 84]} />
          <meshStandardMaterial color="#b49646" roughness={0.46} transparent opacity={0.48} />
        </mesh>
      ))}
      {/* Painted Crosswalk Warning Stripes approaching Final 15m Safe Gate Killzone */}
      {[-6, -4, -2, 0, 2, 4, 6].map((x) => (
        <mesh key={`stripe-${x}`} position={[x, 0.022, -31.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.9, 2.4]} />
          <meshStandardMaterial color="#c9b46c" roughness={0.5} transparent opacity={0.42} />
        </mesh>
      ))}
    </group>
  );
}

function DestructibleCrate({ crate }: { crate: CrateState }) {
  const textures = useMemo(() => getProceduralTextures(), []);

  if (crate.broken) {
    const offsets: [number, number, number][] = [
      [-0.4, 0.4, -0.4],
      [0.4, 0.5, -0.3],
      [-0.3, 0.7, 0.4],
      [0.4, 0.3, 0.4],
      [0, 0.9, 0],
      [-0.2, 0.2, 0.1],
    ];
    return (
      <group>
        {offsets.map((off, idx) => (
          <RigidBody
            key={`${crate.id}-deb-${idx}`}
            position={[
              crate.position[0] + off[0],
              crate.position[1] + off[1],
              crate.position[2] + off[2],
            ]}
            linearVelocity={[off[0] * 7, 3 + idx * 0.4, off[2] * 7]}
            angularVelocity={[idx * 2, -idx * 1.5, idx]}
            colliders="cuboid"
            mass={0.35}
          >
            <mesh castShadow>
              <boxGeometry args={[0.55, 0.16, 0.22]} />
              <meshStandardMaterial map={textures.woodMap} roughness={0.6} metalness={0.08} />
            </mesh>
          </RigidBody>
        ))}
      </group>
    );
  }

  return (
    <RigidBody type="fixed" position={crate.position} colliders={false}>
      <CuboidCollider args={[crate.size[0] / 2, crate.size[1] / 2, crate.size[2] / 2]} />
      <NormalizedModel
        url={MODEL_PATHS.crate}
        targetSize={crate.size}
        tint={crate.hp === 1 ? '#b86844' : '#c8b8a4'}
        userData={{ isCover: true, crateId: crate.id }}
      />
    </RigidBody>
  );
}

function SafeGateStructure() {
  const textures = useMemo(() => getProceduralTextures(), []);
  const gateOpenRatio = useGameStore((s) => s.gateOpenRatio);
  const alarmActive = useGameStore((s) => s.alarmActive);
  const alarmLightRef = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    if (alarmLightRef.current) {
      alarmLightRef.current.intensity = alarmActive
        ? 10 + Math.sin(clock.elapsedTime * 14) * 8
        : 0;
    }
  });

  const doorOffset = 2.45 + gateOpenRatio * 2.55;

  return (
    <group position={[0, 0, -48.2]}>
      {/* Overhead Steel Gate Frame */}
      <mesh position={[0, 6.2, 1.35]}>
        <boxGeometry args={[7.6, 1.9, 0.32]} />
        <meshStandardMaterial
          map={textures.safeGateSign}
          emissive="#10b981"
          emissiveMap={textures.safeGateSign}
          emissiveIntensity={1.65}
          roughness={0.28}
          metalness={0.25}
          toneMapped={false}
        />
      </mesh>

      {/* Left & Right Heavy Blast Doors with SOLID colliders */}
      <RigidBody type="fixed" position={[-doorOffset, 3.0, 0]} colliders={false}>
        <CuboidCollider args={[2.45, 3.0, 0.425]} />
        <mesh castShadow receiveShadow userData={{ isCover: true }}>
          <boxGeometry args={[4.9, 6.0, 0.85]} />
          <meshStandardMaterial
            map={textures.metalMap}
            bumpMap={textures.metalBump}
            bumpScale={0.05}
            roughness={0.35}
            metalness={0.82}
          />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" position={[doorOffset, 3.0, 0]} colliders={false}>
        <CuboidCollider args={[2.45, 3.0, 0.425]} />
        <mesh castShadow receiveShadow userData={{ isCover: true }}>
          <boxGeometry args={[4.9, 6.0, 0.85]} />
          <meshStandardMaterial
            map={textures.metalMap}
            bumpMap={textures.metalBump}
            bumpScale={0.05}
            roughness={0.35}
            metalness={0.82}
          />
        </mesh>
      </RigidBody>

      {/* Green Escape Zone Floor Pad */}
      <mesh position={[0, 0.03, 2.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9.4, 4.0]} />
        <meshStandardMaterial
          color="#10b981"
          emissive="#10b981"
          emissiveIntensity={gateOpenRatio > 0.08 ? 1.25 : 0.12}
          roughness={0.24}
          metalness={0.35}
          toneMapped={false}
        />
      </mesh>

      <pointLight
        ref={alarmLightRef}
        position={[0, 7.6, 2.2]}
        color="#ff2424"
        distance={34}
        intensity={0}
      />
      <pointLight position={[0, 4.5, 3.0]} color="#34d399" distance={26} intensity={4.5} />
    </group>
  );
}

// 7. Blinding Master Compound Floodlight Towers (Iconic Golden + Ice-White Glare from Reference Photos!)
function MasterFloodlightArray() {
  const goldHaloMat = useMemo(() => createMistHaloMaterial('#ffd88a', 0.85), []);
  const coolHaloMat = useMemo(() => createMistHaloMaterial('#d4ebff', 0.68), []);
  const masterBeamMat = useMemo(() => createVolumetricBeamMaterial('#ffdf9c', 0.24), []);

  useEffect(
    () => () => {
      goldHaloMat.dispose();
      coolHaloMat.dispose();
      masterBeamMat.dispose();
    },
    [goldHaloMat, coolHaloMat, masterBeamMat]
  );

  useFrame(({ clock }) => {
    masterBeamMat.uniforms.uTime.value = clock.elapsedTime;
  });

  return (
    <group>
      {/* Left Tall Golden-Amber Master Floodlight Mast */}
      <group position={[-11, 0, -48.5]}>
        <mesh position={[0, 9.5, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.34, 19, 8]} />
          <meshStandardMaterial color="#23282e" roughness={0.45} metalness={0.85} />
        </mesh>
        <mesh position={[0, 18.8, 0.6]}>
          <boxGeometry args={[2.8, 1.2, 0.5]} />
          <meshStandardMaterial
            color="#fffcf0"
            emissive="#ffd98a"
            emissiveIntensity={6.5}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 18.8, 1.5]} material={goldHaloMat}>
          <planeGeometry args={[26, 26]} />
        </mesh>
        {/* Sweeping Volumetric Master Light Shaft */}
        <group position={[0, 18.2, 1.0]} rotation={[1.05, 0, -0.18]}>
          <mesh position={[0, -16, 0]} material={masterBeamMat}>
            <coneGeometry args={[12, 32, 28, 1, true]} />
          </mesh>
        </group>
      </group>

      {/* Right Tall Cool-White Security Floodlight Mast */}
      <group position={[11, 0, -48.5]}>
        <mesh position={[0, 8.5, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.3, 17, 8]} />
          <meshStandardMaterial color="#23282e" roughness={0.45} metalness={0.85} />
        </mesh>
        <mesh position={[0, 16.8, 0.6]}>
          <boxGeometry args={[2.4, 1.0, 0.45]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#d6ecff"
            emissiveIntensity={6.0}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 16.8, 1.5]} material={coolHaloMat}>
          <planeGeometry args={[18, 18]} />
        </mesh>
      </group>

      {/* Low Backlight Security Spot at Ground Level near Safe Gate (casts crisp white puddle ribbon!) */}
      <group position={[4.5, 3.8, -46.2]}>
        <mesh>
          <sphereGeometry args={[0.35, 12, 12]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#e0f2ff"
            emissiveIntensity={6.0}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0, 0.5]} material={coolHaloMat}>
          <planeGeometry args={[9, 9]} />
        </mesh>
        <pointLight color="#d8edff" intensity={22} distance={48} decay={1.6} />
      </group>
    </group>
  );
}

export const MapScene: React.FC = () => {
  const textures = useMemo(() => getProceduralTextures(), []);
  const skyMat = useMemo(() => createStormSkyMaterial(), []);
  const crates = useGameStore((s) => s.crates);
  const quality = useGameStore((s) => s.settings.quality);
  const role = useGameStore((s) => s.role);

  // Tessellated + vertex-displaced wet courtyard concrete geometry (64x128 subdivisions for subtle puddle basins & ruts!)
  const tessellatedGroundGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(MAP_BOUNDS.width + 8, MAP_BOUNDS.length + 14, 64, 128);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // Subtle worn asphalt undulations & drainage dips (±2.5cm)
      const h =
        Math.sin(x * 0.28) * Math.cos(z * 0.22) * 0.018 +
        Math.sin((x + z) * 0.55) * 0.008;
      pos.setY(i, h);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Clean, readable wet rain-slick concrete courtyard material (ZERO pitch-black floor, ZERO shimmering!)
  const groundMat = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: '#98a3ae',
      map: textures.groundMap,
      normalMap: textures.groundNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.64,
      roughnessMap: textures.wetRoughnessMap,
      metalness: 0.12,
      clearcoat: 0.56,
      clearcoatRoughness: 0.26,
      clearcoatRoughnessMap: textures.wetRoughnessMap,
      envMapIntensity: 1.25,
    });
  }, [textures]);

  useEffect(
    () => () => {
      skyMat.dispose();
      tessellatedGroundGeo.dispose();
      groundMat.dispose();
    },
    [skyMat, tessellatedGroundGeo, groundMat]
  );

  const shadowMapSize =
    quality === 'high' ? (IS_MOBILE ? 1024 : 2048) : quality === 'medium' ? (IS_MOBILE ? 512 : 1024) : 512;

  return (
    <group>
      {/* Stormy Night Sky Dome + Warm-Slate Atmospheric Rain Mist */}
      <mesh material={skyMat}>
        <sphereGeometry args={[195, 24, 16]} />
      </mesh>
      <fogExp2 attach="fog" args={['#2b2926', 0.0086]} />

      {/* Rich Balanced Rain-Night IBL Environment (Realistic shimmering puddles — ZERO white blowout!) */}
      <Environment resolution={256} frames={1}>
        {/* Warm Golden Master Floodlight Reflection Source (North Horizon) */}
        <Lightformer
          form="circle"
          intensity={3.0}
          color="#ffd888"
          scale={14}
          position={[-10, 16, -46]}
          target={[0, 0, 10]}
        />
        {/* Crisp Cool-White Secondary Security Floodlight Reflection Source */}
        <Lightformer
          form="circle"
          intensity={2.4}
          color="#cfe8ff"
          scale={10}
          position={[11, 14, -44]}
          target={[0, 0, 12]}
        />
        {/* Soft Warm Side Wall Searchlight Strips */}
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#ffd48a"
          scale={[4, 42, 1]}
          position={[-28, 10, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color="#c4dcf4"
          scale={[4, 42, 1]}
          position={[28, 10, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        {/* Moody Overcast Slate-Blue Rain Cloud Dome Overhead */}
        <Lightformer
          form="rect"
          intensity={0.95}
          color="#465260"
          scale={[80, 80, 1]}
          position={[0, 34, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Balanced Bright-Readable Night Rain Lighting (Never pitch-black, crisp shadows!) */}
      <ambientLight intensity={0.72} color="#a9bdd2" />
      <hemisphereLight args={['#bcd0e6', '#58524a', 0.96]} />

      {/* Master Golden Floodlight Directional Key with Crisp PCFSoftShadowMap Shadow Mapping */}
      <directionalLight
        position={[-12, 22, -44]}
        intensity={3.5}
        color="#ffda96"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={54}
        shadow-camera-bottom={-52}
        shadow-camera-near={4}
        shadow-camera-far={145}
        shadow-bias={-0.00025}
        shadow-normalBias={0.04}
      />

      {/* Secondary Watchtower Shadow-Casting Searchlight SpotLight (Desktop only — keeps mobile at 1 shadow pass for 60 FPS!) */}
      {quality !== 'low' && !IS_MOBILE && (
        <spotLight
          position={[0, 18.5, -45]}
          angle={0.78}
          penumbra={0.55}
          intensity={140}
          distance={125}
          decay={1.4}
          color="#ffe2a8"
          castShadow
          shadow-mapSize={[quality === 'high' ? 1024 : 512, quality === 'high' ? 1024 : 512]}
          shadow-bias={-0.0004}
        />
      )}

      {/* Global Illumination Warm Wet-Ground Indirect Bounce + Cool Rainy Fill */}
      <directionalLight position={[26, 18, 36]} intensity={1.15} color="#9cc0e4" />
      <directionalLight position={[0, -10, 0]} intensity={0.45} color="#8c7456" />
      <pointLight position={[0, 14, 18]} color="#c4d6e8" intensity={24} distance={65} decay={1.5} />
      <pointLight position={[0, 14, -18]} color="#ffe0ad" intensity={24} distance={65} decay={1.5} />

      {/* Blinding Master Floodlight Masts + Sweeping Shafts */}
      <MasterFloodlightArray />

      {/* Camera-Faded Falling Rain + Expanding Puddle Ripple Rings */}
      <RainSystem />
      <PuddleRipples />

      {/* Tessellated Displaced Wet Courtyard Ground (Physics floor lives in GameScene so only ONE floor collider exists!) */}
      <mesh
        geometry={tessellatedGroundGeo}
        material={groundMat}
        position={[0, 0.01, 0]}
        receiveShadow
        userData={{ isCover: true, isGround: true }}
      />

      {/* Static Map Covers: Corrugated Shipping Containers, Precast T-Walls, Industrial Pipelines, Jersey Barriers & Fortress Walls */}
      {MAP_COVERS.map((block) => {
        const isJersey =
          block.corridor === 'mid' &&
          (block.material === 'concrete' || block.material === 'hazard') &&
          block.size[1] <= 1.6;
        const isPipe = block.id.startsWith('right-pipe-');
        const isBlastWall =
          block.material === 'concrete' &&
          block.corridor !== 'perimeter' &&
          !isJersey;

        return (
          <RigidBody key={block.id} type="fixed" position={block.position} colliders="trimesh">
            {isPipe ? (
              <IndustrialPipeCover size={block.size} coverId={block.id} />
            ) : isJersey ? (
              <JerseyBarrierMesh
                size={block.size}
                material={block.material === 'hazard' ? 'hazard' : 'concrete'}
                coverId={block.id}
              />
            ) : block.material === 'containerRed' || block.material === 'containerBlue' ? (
              <ShippingContainerMesh
                size={block.size}
                variant={block.material === 'containerRed' ? 'rust' : 'olive'}
                coverId={block.id}
              />
            ) : isBlastWall ? (
              <ConcreteBlastWallMesh size={block.size} coverId={block.id} />
            ) : (
              <mesh
                castShadow
                receiveShadow
                userData={{ isCover: true, coverId: block.id }}
              >
                <boxGeometry args={block.size} />
                {block.material === 'metal' ? (
                  <meshStandardMaterial
                    map={textures.metalMap}
                    bumpMap={textures.metalBump}
                    bumpScale={0.04}
                    roughness={0.34}
                    metalness={0.82}
                  />
                ) : block.material === 'canyon' ? (
                  <meshStandardMaterial
                    map={textures.cliffMap}
                    normalMap={textures.cliffNormal}
                    normalScale={new THREE.Vector2(0.5, 0.5)}
                    roughness={0.62}
                    metalness={0.08}
                  />
                ) : block.material === 'hazard' ? (
                  <meshStandardMaterial
                    map={textures.hazardMap}
                    roughness={0.52}
                    metalness={0.22}
                  />
                ) : (
                  <meshStandardMaterial
                    map={textures.concreteMap}
                    normalMap={textures.concreteNormal}
                    normalScale={new THREE.Vector2(0.5, 0.5)}
                    roughness={0.6}
                    metalness={0.08}
                  />
                )}
              </mesh>
            )}
          </RigidBody>
        );
      })}

      {/* Left Detention Wing, Right Perimeter Wall, Volumetric Searchlights, Razor Wire & Barrels */}
      <CompoundArchitecture />

      {/* Breakable Wooden Crates (Right Corridor) */}
      {crates.map((crate) => (
        <DestructibleCrate key={crate.id} crate={crate} />
      ))}

      {/* Safe Gate & Closing Blast Doors */}
      <SafeGateStructure />

      {/* Visible Armed Animated Human SWAT Sniper + AWP.glb on Balcony (ZERO T-pose!) */}
      {role === 'runner' && <SniperTowerAvatar position={[0, 14.4, -46.3]} />}
    </group>
  );
};
