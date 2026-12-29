import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { RigidBody, CuboidCollider, RapierRigidBody } from '@react-three/rapier';
import { TOYROOM_COVERS } from './mapData';
import { getDaytimeTextures } from './daytimeTextures';
import { createVolumetricBeamMaterial } from './shaders';
import { CrateState, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, NormalizedModel } from './ModelAsset';
import { SniperTowerAvatar } from './SniperTowerAvatar';

// Arched Wooden Mouse-Hole Tunnel Portal built into the side walls!
function MouseHoleTunnel({ position, rotationY }: { position: [number, number, number]; rotationY: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Dark interior tunnel recess */}
      <mesh position={[0, 1.45, 0.08]}>
        <boxGeometry args={[2.9, 2.9, 0.45]} />
        <meshStandardMaterial color="#0b0d12" roughness={0.95} />
      </mesh>
      {/* Wooden Arch Frame Pillars & Header */}
      <mesh position={[-1.65, 1.55, 0.25]} castShadow>
        <boxGeometry args={[0.45, 3.1, 0.55]} />
        <meshStandardMaterial color="#8c5828" roughness={0.62} />
      </mesh>
      <mesh position={[1.65, 1.55, 0.25]} castShadow>
        <boxGeometry args={[0.45, 3.1, 0.55]} />
        <meshStandardMaterial color="#8c5828" roughness={0.62} />
      </mesh>
      <mesh position={[0, 3.15, 0.25]} castShadow>
        <boxGeometry args={[3.9, 0.55, 0.65]} />
        <meshStandardMaterial color="#a16632" roughness={0.6} />
      </mesh>
      {/* Yellow/Black Crossing Warning Stripes above tunnel */}
      <mesh position={[0, 3.55, 0.3]}>
        <boxGeometry args={[3.2, 0.22, 0.16]} />
        <meshStandardMaterial color="#facc15" roughness={0.4} />
      </mesh>
    </group>
  );
}

// Continuous Loop Real 3D Steam Train entering & exiting Mouse-Hole Wall Tunnels
// Uses Rapier kinematicPosition RigidBody so Runners can JUMP ON TOP and RIDE the train!
function LoopTunnelTrain() {
  const rbRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const cycleLen = 14.0; // 7s crossing West on Track 1 (z=-12), 7s returning East on Track 2 (z=-24)
    const t = clock.elapsedTime % cycleLen;
    let x = 0;
    let z = -12;
    let rotY = -Math.PI / 2;

    if (t < 7.0) {
      // Track 1 (z = -12): Emerges from East tunnel (+17) -> enters West tunnel (-17)
      const u = t / 7.0;
      x = 18.5 - u * 37.0;
      z = -12.0;
      rotY = -Math.PI / 2;
    } else {
      // Track 2 (z = -24): Emerges from West tunnel (-17) -> enters East tunnel (+17)
      const u = (t - 7.0) / 7.0;
      x = -18.5 + u * 37.0;
      z = -24.0;
      rotY = Math.PI / 2;
    }

    if (rbRef.current) {
      rbRef.current.setNextKinematicTranslation({ x, y: 0, z });
    }
    if (visualRef.current) {
      visualRef.current.rotation.y = rotY;
    }
  });

  return (
    <group>
      {/* Track 1 (z = -12) & Track 2 (z = -24) Wooden Railroad Ties & Steel Rails */}
      {[-12, -24].map((tz) => (
        <group key={`track-${tz}`} position={[0, 0, tz]}>
          <mesh position={[0, 0.04, -0.58]} receiveShadow>
            <boxGeometry args={[28.4, 0.08, 0.12]} />
            <meshStandardMaterial color="#64748b" roughness={0.35} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0.04, 0.58]} receiveShadow>
            <boxGeometry args={[28.4, 0.08, 0.12]} />
            <meshStandardMaterial color="#64748b" roughness={0.35} metalness={0.8} />
          </mesh>
          {/* Mouse-Hole Tunnels on BOTH West & East Walls */}
          <MouseHoleTunnel position={[-13.9, 0, 0]} rotationY={Math.PI / 2} />
          <MouseHoleTunnel position={[13.9, 0, 0]} rotationY={-Math.PI / 2} />
        </group>
      ))}

      {/* Kinematic Rideable 3-Car Real 3D Steam Train */}
      <RigidBody ref={rbRef} type="kinematicPosition" colliders={false} position={[0, 0, -12]}>
        {/* Solid climbable/jumpable roof platform collider (height = 1.75m, Runners can jump onto & ride!) */}
        <CuboidCollider args={[5.2, 0.88, 0.95]} position={[0, 0.88, 0]} friction={1.5} />
        <group ref={visualRef}>
          {/* Real 3D Steam Locomotive (Front) */}
          <NormalizedModel
            url={MODEL_PATHS.toyTrainEngine}
            uniformHeight={2.15}
            position={[0, 0.06, 3.25]}
            rotation={[0, 0, 0]}
            userData={{ isCover: true }}
          />
          {/* Real 3D Coal Tender Wagon (Middle) */}
          <NormalizedModel
            url={MODEL_PATHS.toyTrainCar1}
            uniformHeight={1.75}
            position={[0, 0.06, 0]}
            rotation={[0, 0, 0]}
            userData={{ isCover: true }}
          />
          {/* Real 3D Gondola Cargo Car (Rear) */}
          <NormalizedModel
            url={MODEL_PATHS.toyTrainCar2}
            uniformHeight={1.75}
            position={[0, 0.06, -3.2]}
            rotation={[0, 0, 0]}
            userData={{ isCover: true }}
          />
        </group>
      </RigidBody>
    </group>
  );
}

// Volumetric Diagonal Sunlight God-Ray pouring through Bedroom Windows + Floating Dust Motes!
function WindowSunlightShaft({ position }: { position: [number, number, number] }) {
  const beamMat = useMemo(() => createVolumetricBeamMaterial('#fff3bf', 0.14), []);
  useEffect(() => () => beamMat.dispose(), [beamMat]);
  useFrame(({ clock }) => {
    beamMat.uniforms.uTime.value = clock.elapsedTime * 0.45;
  });

  return (
    <group position={position} rotation={[0, 0, 0.62]}>
      <mesh position={[0, -9.5, 0]} material={beamMat}>
        <coneGeometry args={[6.2, 19.5, 22, 1, true]} />
      </mesh>
    </group>
  );
}

// Sunlit Floating Dust Motes drifting lazily across the bedroom air (InstancedMesh — 60 FPS!)
function SunlitDustMotes() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const motes = useMemo(() => {
    const arr: { x: number; y: number; z: number; sp: number; ph: number }[] = [];
    for (let i = 0; i < 72; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 22,
        y: 1.5 + Math.random() * 14,
        z: -38 + Math.random() * 78,
        sp: 0.25 + Math.random() * 0.45,
        ph: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < motes.length; i++) {
      const p = motes[i];
      dummy.position.set(
        p.x + Math.sin(t * p.sp + p.ph) * 0.65,
        p.y + Math.cos(t * p.sp * 0.7 + p.ph) * 0.45,
        p.z + Math.sin(t * p.sp * 0.5 + p.ph) * 0.5
      );
      dummy.scale.setScalar(0.055);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 72]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#fff8d6" transparent opacity={0.48} depthWrite={false} />
    </instancedMesh>
  );
}

// Instanced Dominoes, Lego Bricks, Crayons & Fairy Light Bulbs (Mobile 60 FPS!)
function InstancedToyProps() {
  const dominoRef = useRef<THREE.InstancedMesh>(null);
  const legoRef = useRef<THREE.InstancedMesh>(null);
  const crayonRef = useRef<THREE.InstancedMesh>(null);
  const fairyRef = useRef<THREE.InstancedMesh>(null);

  const legos = useMemo(() => {
    const arr: { x: number; z: number; rotY: number }[] = [];
    for (let i = 0; i < 32; i++) {
      const z = -28 + (i % 8) * 9.5;
      const x = i < 16 ? -11.4 + (i % 3) * 1.1 : 9.4 + (i % 3) * 1.1;
      arr.push({ x, z, rotY: (i * 0.3) % 1.5 });
    }
    return arr;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#f97316', '#a855f7'];

    if (dominoRef.current) {
      for (let i = 0; i < 18; i++) {
        dummy.position.set(-10 + (i % 6) * 4.1, 0.14, 2 + Math.floor(i / 6) * 5.2);
        dummy.rotation.set(Math.PI / 2, (i * 0.4) % Math.PI, 0);
        dummy.scale.set(0.65, 1.35, 0.24);
        dummy.updateMatrix();
        dominoRef.current.setMatrixAt(i, dummy.matrix);
      }
      dominoRef.current.instanceMatrix.needsUpdate = true;
    }

    if (legoRef.current) {
      legos.forEach((l, i) => {
        dummy.position.set(l.x, 0.35, l.z);
        dummy.rotation.set(0, l.rotY, 0);
        dummy.scale.set(1.1, 0.65, 0.7);
        dummy.updateMatrix();
        legoRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(palette[i % palette.length]);
        legoRef.current!.setColorAt(i, color);
      });
      legoRef.current.instanceMatrix.needsUpdate = true;
      if (legoRef.current.instanceColor) legoRef.current.instanceColor.needsUpdate = true;
    }

    if (crayonRef.current) {
      for (let i = 0; i < 12; i++) {
        dummy.position.set(-8.5 + i * 1.55, 0.24, 3.6 + (i % 2) * 0.7);
        dummy.rotation.set(0, (i % 3) * 0.2, Math.PI / 2);
        dummy.scale.set(0.24, 2.2, 0.24);
        dummy.updateMatrix();
        crayonRef.current.setMatrixAt(i, dummy.matrix);
        color.set(palette[i % palette.length]);
        crayonRef.current.setColorAt(i, color);
      }
      crayonRef.current.instanceMatrix.needsUpdate = true;
      if (crayonRef.current.instanceColor) crayonRef.current.instanceColor.needsUpdate = true;
    }

    if (fairyRef.current) {
      for (let i = 0; i < 22; i++) {
        const u = i / 21;
        const x = -5.5 + u * 11;
        const y = 5.4 + Math.sin(u * Math.PI) * 1.8;
        dummy.position.set(x, y, -47.0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.18);
        dummy.updateMatrix();
        fairyRef.current.setMatrixAt(i, dummy.matrix);
        color.set(palette[i % palette.length]);
        fairyRef.current.setColorAt(i, color);
      }
      fairyRef.current.instanceMatrix.needsUpdate = true;
      if (fairyRef.current.instanceColor) fairyRef.current.instanceColor.needsUpdate = true;
    }
  }, []);

  return (
    <group>
      <instancedMesh ref={dominoRef} args={[undefined, undefined, 18]} frustumCulled={false} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={legoRef} args={[undefined, undefined, 32]} frustumCulled={false} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.25} metalness={0.05} />
      </instancedMesh>
      {/* Solid volumetric colliders for all 32 Giant Lego Bricks (zero walk-through!) */}
      <RigidBody type="fixed" colliders={false}>
        {legos.map((l, i) => (
          <CuboidCollider key={`lego-col-${i}`} args={[0.55, 0.325, 0.35]} position={[l.x, 0.35, l.z]} rotation={[0, l.rotY, 0]} />
        ))}
      </RigidBody>
      <instancedMesh ref={crayonRef} args={[undefined, undefined, 12]} frustumCulled={false} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial roughness={0.48} />
      </instancedMesh>
      <instancedMesh ref={fairyRef} args={[undefined, undefined, 22]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial emissive="#fef08a" emissiveIntensity={3.2} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

// Breakable Cardboard Tower (shatters in 2 sniper hits!)
function BreakableToyTower({ crate }: { crate: CrateState }) {
  const textures = useMemo(() => getDaytimeTextures(), []);

  if (crate.broken) {
    return (
      <group position={crate.position}>
        {[-0.45, 0, 0.45].map((ox, i) => (
          <mesh key={i} position={[ox, -0.75, (i - 1) * 0.35]} rotation={[0.4, i * 1.2, 0.9]}>
            <boxGeometry args={[0.75, 0.1, 0.65]} />
            <meshStandardMaterial map={textures.cardboardMap} roughness={0.75} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <RigidBody type="fixed" position={crate.position} colliders={false}>
      <CuboidCollider args={[crate.size[0] / 2, crate.size[1] / 2, crate.size[2] / 2]} />
      <mesh castShadow receiveShadow userData={{ isCover: true, crateId: crate.id }}>
        <boxGeometry args={crate.size} />
        <meshStandardMaterial
          map={textures.cardboardMap}
          color={crate.hp === 1 ? '#f59e0b' : '#ffffff'}
          roughness={0.72}
        />
      </mesh>
    </RigidBody>
  );
}

export const ToyRoomMap: React.FC = () => {
  const textures = useMemo(() => getDaytimeTextures(), []);
  const crates = useGameStore((s) => s.crates);
  const quality = useGameStore((s) => s.settings.quality);
  const role = useGameStore((s) => s.role);
  const gateOpenRatio = useGameStore((s) => s.gateOpenRatio);

  const shadowSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
  const doorOffset = 2.4 + gateOpenRatio * 2.5;

  return (
    <group>
      {/* Balanced Daylight IBL Reflections (rich specular depth & deep shadows — ZERO whiteout bloom!) */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.15} color="#fff7db" scale={[8, 24, 1]} position={[-18, 12, 6]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={0.65} color="#bfe6ff" scale={[30, 80, 1]} position={[0, 22, 0]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={0.4} color="#e8be8a" scale={[30, 80, 1]} position={[0, -5, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      </Environment>

      <fog attach="fog" args={['#dbeaf5', 85, 185]} />

      {/* Crisp High-Contrast Sunny Bedroom Lighting + Colored Global Illumination (GI) Bounce Lights */}
      <ambientLight intensity={0.28} color="#fff7ea" />
      <hemisphereLight args={['#a9dcff', '#c99b68', 0.48]} />
      <directionalLight
        position={[-28, 26, 14]}
        intensity={1.65}
        color="#fff2cf"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={58}
        shadow-camera-bottom={-58}
        shadow-camera-near={4}
        shadow-camera-far={120}
        shadow-bias={-0.00025}
        shadow-normalBias={0.04}
      />
      {/* Colored GI Bounce (Trimmed dynamic pointLights from 6 -> 1 central lamp for locked mobile 60 FPS!) */}
      <directionalLight position={[0, -12, 0]} intensity={0.42} color="#e8a962" />

      <SunlitDustMotes />

      {/* Warm Oak Parquet Floor with True RGB Normal Map + Satin Varnish Roughness Map + Playmat */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ isCover: true, isGround: true }}>
        <planeGeometry args={[30, 108]} />
        <meshPhysicalMaterial
          map={textures.parquetMap}
          normalMap={textures.parquetNormal}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          roughness={0.62}
          roughnessMap={textures.parquetRoughness}
          metalness={0.04}
          clearcoat={0.32}
          clearcoatRoughness={0.28}
        />
      </mesh>
      <mesh position={[0, 0.028, 4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12.5, 58]} />
        <meshStandardMaterial map={textures.playmatMap} roughness={0.82} />
      </mesh>

      {/* Baked Ambient Occlusion (AO) Floor-Wall Contact Shadow Strips along Baseboards */}
      {[-13.5, 13.5].map((x) => (
        <mesh key={`ao-fl-${x}`} position={[x, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.4, 106]} />
          <meshBasicMaterial color="#1a120a" transparent opacity={0.24} depthWrite={false} />
        </mesh>
      ))}

      {/* === FULL ENCLOSED BEDROOM CEILING WITH WOODEN CROWN MOLDING & PENDANT LAMPS === */}
      <group position={[0, 19.6, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[32, 110]} />
          <meshStandardMaterial color="#fbf6ec" roughness={0.88} />
        </mesh>
        {/* Warm Painted Wooden Ceiling Beams */}
        {[-36, -18, 0, 18, 36].map((bz) => (
          <mesh key={`beam-${bz}`} position={[0, -0.35, bz]} castShadow>
            <boxGeometry args={[29.5, 0.7, 0.75]} />
            <meshStandardMaterial color="#e5c79e" roughness={0.62} />
          </mesh>
        ))}
        {/* Ceiling Warm Glowing Lamps */}
        {[-26, 4, 30].map((lz) => (
          <group key={`cl-${lz}`} position={[0, -0.45, lz]}>
            <mesh>
              <cylinderGeometry args={[1.3, 1.6, 0.35, 16]} />
              <meshStandardMaterial color="#fffbeb" emissive="#ffe9a8" emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
            {lz === 4 && <pointLight position={[0, -1.5, 0]} color="#fff1c9" intensity={9.5} distance={56} decay={1.5} />}
          </group>
        ))}
      </group>

      {/* === LEFT WALL: Nursery Wallpaper (PBR Plaster Normal) + Wood Wainscoting + Baseboard + Curtained Windows === */}
      <RigidBody type="fixed" position={[-15.2, 9.8, 0]} colliders={false}>
        <CuboidCollider args={[1.2, 10, 56]} />
        <mesh receiveShadow>
          <boxGeometry args={[2.4, 20, 110]} />
          <meshStandardMaterial
            map={textures.wallpaperMap}
            normalMap={textures.plasterNormal}
            normalScale={new THREE.Vector2(0.35, 0.35)}
            roughness={0.85}
          />
        </mesh>
        {/* Lower 4.2m Classic Wooden Beadboard Wainscoting + Chair Rail */}
        <mesh position={[1.28, -7.6, 0]} receiveShadow>
          <boxGeometry args={[0.18, 4.4, 110]} />
          <meshStandardMaterial
            map={textures.wainscotMap}
            normalMap={textures.wainscotNormal}
            normalScale={new THREE.Vector2(0.6, 0.6)}
            roughness={0.62}
          />
        </mesh>
        <mesh position={[1.38, -5.35, 0]} castShadow>
          <boxGeometry args={[0.32, 0.34, 110]} />
          <meshStandardMaterial color="#f8f4ee" roughness={0.45} />
        </mesh>
        <mesh position={[1.34, -9.2, 0]}>
          <boxGeometry args={[0.35, 1.2, 110]} />
          <meshStandardMaterial color="#f8f4ee" roughness={0.45} />
        </mesh>
        <mesh position={[1.34, 9.4, 0]}>
          <boxGeometry args={[0.45, 0.9, 110]} />
          <meshStandardMaterial color="#f8f4ee" roughness={0.45} />
        </mesh>
      </RigidBody>

      {/* Sunny Framed Bedroom Windows with Cloth Curtains, Rod & Diagonal Volumetric Sunbeams! */}
      {[-18, 14].map((wz) => (
        <group key={`win-${wz}`} position={[-13.9, 11.2, wz]}>
          <mesh>
            <boxGeometry args={[0.25, 8.2, 10.5]} />
            <meshStandardMaterial color="#d8f3ff" emissive="#fff8db" emissiveIntensity={1.35} toneMapped={false} />
          </mesh>
          <mesh position={[0.25, -4.2, 0]} castShadow>
            <boxGeometry args={[0.75, 0.55, 11.4]} />
            <meshStandardMaterial color="#f8f5f0" roughness={0.4} />
          </mesh>
          <mesh position={[0.2, 4.2, 0]}>
            <boxGeometry args={[0.55, 0.5, 11.2]} />
            <meshStandardMaterial color="#f8f5f0" roughness={0.4} />
          </mesh>
          <mesh position={[0.18, 0, 0]}>
            <boxGeometry args={[0.22, 8.2, 0.42]} />
            <meshStandardMaterial color="#f8f5f0" roughness={0.4} />
          </mesh>
          <mesh position={[0.18, 0, 0]}>
            <boxGeometry args={[0.22, 0.42, 10.6]} />
            <meshStandardMaterial color="#f8f5f0" roughness={0.4} />
          </mesh>
          {/* Curtain Rod + Flanking Soft Blue-Teal Cloth Drapes */}
          <mesh position={[0.52, 4.75, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 13.6, 10]} />
            <meshStandardMaterial color="#785230" roughness={0.45} metalness={0.3} />
          </mesh>
          {[-5.9, 5.9].map((cz) => (
            <mesh key={cz} position={[0.55, -0.4, cz]} castShadow receiveShadow>
              <boxGeometry args={[0.38, 10.2, 1.9]} />
              <meshStandardMaterial color="#4f7fa3" roughness={0.92} />
            </mesh>
          ))}
          <WindowSunlightShaft position={[0.6, 0.2, 0]} />
        </group>
      ))}

      {/* === RIGHT WALL: Nursery Wallpaper + Wainscoting + Framed Posters + Floating Shelves + Bunk Bed === */}
      <RigidBody type="fixed" position={[15.2, 9.8, 0]} colliders={false}>
        <CuboidCollider args={[1.2, 10, 56]} />
        <mesh receiveShadow>
          <boxGeometry args={[2.4, 20, 110]} />
          <meshStandardMaterial
            map={textures.wallpaperMap}
            normalMap={textures.plasterNormal}
            normalScale={new THREE.Vector2(0.35, 0.35)}
            roughness={0.85}
          />
        </mesh>
        <mesh position={[-1.28, -7.6, 0]} receiveShadow>
          <boxGeometry args={[0.18, 4.4, 110]} />
          <meshStandardMaterial
            map={textures.wainscotMap}
            normalMap={textures.wainscotNormal}
            normalScale={new THREE.Vector2(0.6, 0.6)}
            roughness={0.62}
          />
        </mesh>
        <mesh position={[-1.38, -5.35, 0]} castShadow>
          <boxGeometry args={[0.32, 0.34, 110]} />
          <meshStandardMaterial color="#f8f4ee" roughness={0.45} />
        </mesh>
        <mesh position={[-1.34, -9.2, 0]}>
          <boxGeometry args={[0.35, 1.2, 110]} />
          <meshStandardMaterial color="#f8f4ee" roughness={0.45} />
        </mesh>
        <mesh position={[-1.34, 9.4, 0]}>
          <boxGeometry args={[0.45, 0.9, 110]} />
          <meshStandardMaterial color="#f8f4ee" roughness={0.45} />
        </mesh>
      </RigidBody>

      {/* Framed Bedroom Posters & Floating Wooden Wall Shelves on East Wall */}
      {[
        { z: -32, map: textures.posterSpaceMap },
        { z: -4, map: textures.posterDinoMap },
      ].map((p, idx) => (
        <group key={`poster-${idx}`} position={[13.9, 10.8, p.z]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[5.4, 6.8, 0.28]} />
            <meshStandardMaterial color="#6b4423" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0, 0.16]}>
            <planeGeometry args={[4.7, 6.1]} />
            <meshStandardMaterial map={p.map} roughness={0.45} />
          </mesh>
        </group>
      ))}
      {[-18, 12].map((sz) => (
        <group key={`shelf-${sz}`} position={[13.3, 8.2, sz]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.4, 0.32, 7.2]} />
            <meshStandardMaterial color="#a67240" roughness={0.55} />
          </mesh>
          <NormalizedModel url={MODEL_PATHS.toyBooks} uniformHeight={1.6} position={[0, 0.16, -1.6]} />
          <NormalizedModel url={MODEL_PATHS.toyPanda} uniformHeight={1.5} position={[0, 0.16, 1.8]} rotation={[0, -Math.PI / 2, 0]} />
        </group>
      ))}

      {/* Real 3D Giant Kid's Bunk Bed & Floor Lamp with SOLID volumetric CuboidColliders (ZERO wall clipping or walk-through!) */}
      <RigidBody type="fixed" position={[12.0, 0, 31.5]} rotation={[0, -Math.PI / 2, 0]} colliders={false}>
        <CuboidCollider args={[3.4, 2.6, 1.8]} position={[0, 2.6, 0]} />
        <NormalizedModel
          url={MODEL_PATHS.toyBedBunk}
          fitBox={[6.8, 5.2, 3.6]}
          groundAligned
          userData={{ isCover: true }}
        />
      </RigidBody>
      <RigidBody type="fixed" position={[12.4, 0, 2]} colliders={false}>
        <CuboidCollider args={[0.9, 4.1, 0.9]} position={[0, 4.1, 0]} />
        <NormalizedModel
          url={MODEL_PATHS.toyLamp}
          fitBox={[1.8, 8.2, 1.8]}
          groundAligned
          userData={{ isCover: true }}
        />
      </RigidBody>

      {/* South Spawn Back Wall */}
      <RigidBody type="fixed" position={[0, 9.8, 52]} colliders={false}>
        <CuboidCollider args={[17, 10, 1.5]} />
        <mesh receiveShadow userData={{ isCover: true }}>
          <boxGeometry args={[34, 20, 3]} />
          <meshStandardMaterial map={textures.wallpaperMap} roughness={0.82} />
        </mesh>
      </RigidBody>

      {/* === ZONE 1–4 COVERS — 100% SOLID VOLUMETRIC CUBOID COLLIDERS (ZERO HOLLOW TRIMESH PASS-THROUGH!) === */}
      {TOYROOM_COVERS.map((block) => (
        <RigidBody key={block.id} type="fixed" position={block.position} colliders={false}>
          <CuboidCollider args={[block.size[0] / 2, block.size[1] / 2, block.size[2] / 2]} />
          {block.id === 'toy-teddy-m' ? (
            <NormalizedModel
              url={MODEL_PATHS.toyBear}
              fitBox={[3.4, 2.8, 2.6]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, 0.25, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'toy-firetruck' ? (
            <NormalizedModel
              url={MODEL_PATHS.toyFiretruck}
              fitBox={[2.6, 2.3, 6.4]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, Math.PI / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'toy-books' ? (
            <NormalizedModel
              url={MODEL_PATHS.toyBooks}
              fitBox={[4.6, 1.5, 3.2]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, 0.2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'toy-drum' ? (
            <NormalizedModel
              url={MODEL_PATHS.toyPanda}
              fitBox={[3.0, 1.9, 3.0]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, -0.4, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'toy-pillow' ? (
            <NormalizedModel
              url={MODEL_PATHS.toyRacecar}
              fitBox={[3.4, 1.3, 4.8]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, -Math.PI / 2 + 0.15, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'toy-ball-l' ? (
            <NormalizedModel
              url={MODEL_PATHS.toyBunny}
              uniformHeight={2.05}
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, 0.6, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'toy-ball-r' ? (
            <mesh castShadow receiveShadow userData={{ isCover: true }}>
              <boxGeometry args={block.size} />
              <meshStandardMaterial map={textures.abcBlockMap} roughness={0.45} />
            </mesh>
          ) : (
            <mesh castShadow receiveShadow userData={{ isCover: true }}>
              <boxGeometry args={block.size} />
              {block.id === 'toy-spawn-box' ? (
                /* Solid Painted Nursery Toy Chest (cardboardMap reserved exclusively for breakable towers!) */
                <meshStandardMaterial map={textures.parquetMap} color="#e09f5a" roughness={0.52} />
              ) : block.id === 'toy-abc-l' || block.id === 'toy-blocks-mid' ? (
                <meshStandardMaterial map={textures.abcBlockMap} roughness={0.45} />
              ) : block.id === 'toy-rubik-r' ? (
                <meshPhysicalMaterial map={textures.rubikMap} roughness={0.22} clearcoat={0.6} />
              ) : (
                <meshPhysicalMaterial
                  color={
                    block.material === 'containerRed'
                      ? '#ef4444'
                      : block.material === 'containerBlue'
                      ? '#3b82f6'
                      : '#facc15'
                  }
                  roughness={0.24}
                  clearcoat={0.5}
                />
              )}
            </mesh>
          )}
        </RigidBody>
      ))}

      {/* Inclined Yellow Wooden Ruler Ramps in Zone 3 (solid collider + grounded south end) */}
      {[-11.8, 11.8].map((rx, idx) => (
        <RigidBody
          key={`ruler-${idx}`}
          type="fixed"
          position={[rx, 0.78, -18]}
          rotation={[0.24, 0, 0]}
          colliders={false}
        >
          <CuboidCollider args={[1.1, 0.14, 3.0]} />
          <mesh castShadow receiveShadow userData={{ isCover: true }}>
            <boxGeometry args={[2.2, 0.18, 6.0]} />
            <meshStandardMaterial color="#facc15" roughness={0.42} />
          </mesh>
        </RigidBody>
      ))}

      {/* Continuous Loop Real 3D Steam Train with Mouse-Hole Wall Tunnels & Rideable Roof! */}
      <LoopTunnelTrain />

      {/* Instanced Dominoes, Lego Bricks, Crayons & Gate Fairy Lights */}
      <InstancedToyProps />

      {/* Breakable Cardboard Towers */}
      {crates.map((crate) => (
        <BreakableToyTower key={crate.id} crate={crate} />
      ))}

      {/* === ZONE 4: GIANT REAL 3D BOOKCASES + SNIPER SHELF + "SAFE / OYUNCAK KALESİ" === */}
      <group position={[0, 0, -48.5]}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[17, 10, 1]} position={[0, 9.8, -1.8]} />
          <CuboidCollider args={[3.2, 8.75, 1.3]} position={[-10.4, 8.75, 0.2]} />
          <CuboidCollider args={[3.2, 8.75, 1.3]} position={[10.4, 8.75, 0.2]} />
          {/* North Wall Closing the Room Completely */}
          <mesh position={[0, 9.8, -1.8]} receiveShadow userData={{ isCover: true }}>
            <boxGeometry args={[34, 20, 2]} />
            <meshStandardMaterial map={textures.wallpaperMap} roughness={0.82} />
          </mesh>
          {/* Left & Right Giant Real 3D Open Bookcases */}
          <NormalizedModel url={MODEL_PATHS.toyBookcase} fitBox={[6.4, 17.5, 2.6]} groundAligned position={[-10.4, 0, 0.2]} userData={{ isCover: true }} />
          <NormalizedModel url={MODEL_PATHS.toyBookcase} fitBox={[6.4, 17.5, 2.6]} groundAligned position={[10.4, 0, 0.2]} userData={{ isCover: true }} />
        </RigidBody>
        {/* Elevated Wooden Sniper Shelf at y = 13.6 */}
        <mesh position={[0, 13.6, 1.0]} castShadow receiveShadow userData={{ isCover: true }}>
          <boxGeometry args={[14.5, 0.75, 4.8]} />
          <meshStandardMaterial color="#b4783e" roughness={0.55} />
        </mesh>

        {/* Safe Castle Gate Sign */}
        <mesh position={[0, 6.2, 1.5]}>
          <boxGeometry args={[8.4, 1.85, 0.3]} />
          <meshStandardMaterial
            map={textures.toyGateSign}
            emissive="#fde047"
            emissiveMap={textures.toyGateSign}
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>

        {/* Toy Castle Closing Doors with SOLID colliders so closed doors physically block runners! */}
        <RigidBody type="fixed" position={[-doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#6366f1" roughness={0.42} />
          </mesh>
        </RigidBody>
        <RigidBody type="fixed" position={[doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#6366f1" roughness={0.42} />
          </mesh>
        </RigidBody>

        <mesh position={[0, 0.04, 2.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.4, 3.8]} />
          <meshStandardMaterial
            color="#22c55e"
            emissive="#22c55e"
            emissiveIntensity={gateOpenRatio > 0.08 ? 0.9 : 0.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {role === 'runner' && <SniperTowerAvatar position={[0, 13.98, -45.25]} />}
    </group>
  );
};
