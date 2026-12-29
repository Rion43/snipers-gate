import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { RigidBody, CuboidCollider, RapierRigidBody } from '@react-three/rapier';
import { KITCHEN_COVERS } from './mapData';
import { getDaytimeTextures } from './daytimeTextures';
import { createVolumetricBeamMaterial } from './shaders';
import { CrateState, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, NormalizedModel } from './ModelAsset';
import { SniperTowerAvatar } from './SniperTowerAvatar';

// Real 3D Simmering Stew Pot on Countertop Stove erupting a dense 3s white steam cloud every 6s!
function SteamingStoveStation({ position }: { position: [number, number, number] }) {
  const [steaming, setSteaming] = useState(false);
  const steamGroupRef = useRef<THREE.Group>(null);
  const lastStateRef = useRef(false);

  useFrame(({ clock }) => {
    const cycle = clock.elapsedTime % 9.0; // 6s calm -> 3s thick steam eruption
    const active = cycle >= 6.0;
    if (active !== lastStateRef.current) {
      lastStateRef.current = active;
      setSteaming(active);
    }
    if (steamGroupRef.current && active) {
      const p = (cycle - 6.0) / 3.0;
      const scale = 0.72 + Math.sin(p * Math.PI) * 0.68;
      steamGroupRef.current.scale.setScalar(scale);
      steamGroupRef.current.rotation.y = clock.elapsedTime * 0.65;
    }
  });

  return (
    <group position={[position[0], 0, position[2]]}>
      <NormalizedModel
        url={MODEL_PATHS.kkPotStew}
        fitBox={[4.2, 2.8, 3.6]}
        groundAligned
        rotation={[0, Math.PI / 3, 0]}
        userData={{ isCover: true }}
      />
      {steaming && (
        <group ref={steamGroupRef} position={[1.2, 3.2, 0]}>
          <mesh userData={{ isSmoke: true }}>
            <sphereGeometry args={[4.0, 14, 12]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.9} roughness={1} depthWrite={false} />
          </mesh>
          <mesh position={[1.5, 1.5, 0.7]} userData={{ isSmoke: true }}>
            <sphereGeometry args={[2.9, 12, 10]} />
            <meshStandardMaterial color="#f8fafc" transparent opacity={0.84} roughness={1} depthWrite={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// Realistic Slowly Rotating Wooden Lazy Susan Spice & Jar Carousel (replaces nonsensical sliding cake!)
function RotatingLazySusan() {
  const rbRef = useRef<RapierRigidBody>(null);
  const qRef = useRef(new THREE.Quaternion());
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame(({ clock }) => {
    if (!rbRef.current) return;
    qRef.current.setFromAxisAngle(yAxis, clock.elapsedTime * 0.42);
    rbRef.current.setNextKinematicRotation({
      x: qRef.current.x,
      y: qRef.current.y,
      z: qRef.current.z,
      w: qRef.current.w,
    });
  });

  return (
    <RigidBody ref={rbRef} type="kinematicPosition" colliders={false} position={[0, 0, -22]}>
      {/* Solid wooden rotating platter collider */}
      <CuboidCollider args={[3.4, 0.22, 3.4]} position={[0, 0.22, 0]} friction={1.5} />
      {/* Center paper-towel + spice jar cover blockers rotating with the Lazy Susan */}
      <CuboidCollider args={[1.0, 1.4, 1.0]} position={[0, 1.6, 0]} />
      <CuboidCollider args={[0.8, 1.0, 0.8]} position={[2.2, 1.2, 0]} />
      <CuboidCollider args={[0.8, 1.0, 0.8]} position={[-2.2, 1.2, 0]} />

      {/* Warm Oak Turntable Platter with Brass Rim */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow userData={{ isCover: true }}>
        <cylinderGeometry args={[3.6, 3.75, 0.4, 32]} />
        <meshStandardMaterial color="#9c6b3b" roughness={0.52} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <torusGeometry args={[3.55, 0.08, 10, 32]} />
        <meshStandardMaterial color="#d4a353" roughness={0.3} metalness={0.78} />
      </mesh>

      {/* Center Paper Towel Roll + Textured KayKit Glass Spice Jars & Condiments */}
      <NormalizedModel url={MODEL_PATHS.kkPaperTowel} uniformHeight={2.6} position={[0, 0.4, 0]} userData={{ isCover: true }} />
      <NormalizedModel url={MODEL_PATHS.kkJarA} uniformHeight={2.05} position={[2.2, 0.4, 0.4]} userData={{ isCover: true }} />
      <NormalizedModel url={MODEL_PATHS.kkJarB} uniformHeight={1.95} position={[-2.1, 0.4, -0.5]} userData={{ isCover: true }} />
      <NormalizedModel url={MODEL_PATHS.kkJarC} uniformHeight={1.85} position={[0.4, 0.4, 2.25]} userData={{ isCover: true }} />
      <NormalizedModel url={MODEL_PATHS.kkKetchup} uniformHeight={1.8} position={[-0.7, 0.4, -2.2]} userData={{ isCover: true }} />
      <NormalizedModel url={MODEL_PATHS.kkMustard} uniformHeight={1.75} position={[1.5, 0.4, -1.7]} userData={{ isCover: true }} />
    </RigidBody>
  );
}

// Morning Kitchen Window Sunlight Shaft
function KitchenSunShaft({ position }: { position: [number, number, number] }) {
  const beamMat = useMemo(() => createVolumetricBeamMaterial('#fff8dc', 0.11), []);
  useEffect(() => () => beamMat.dispose(), [beamMat]);
  useFrame(({ clock }) => {
    beamMat.uniforms.uTime.value = clock.elapsedTime * 0.4;
  });

  return (
    <group position={position} rotation={[0, 0, 0.6]}>
      <mesh position={[0, -9.5, 0]} material={beamMat}>
        <coneGeometry args={[6.2, 19.5, 22, 1, true]} />
      </mesh>
    </group>
  );
}

// Instanced Sugar Cubes in Final Sprint (Mobile 60 FPS!)
function InstancedSugarCubes() {
  const sugarRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (sugarRef.current) {
      const coords = [
        [-4.8, -39],
        [-3.4, -39.2],
        [-4.1, -38.8],
        [5.2, -40.5],
        [6.3, -40.1],
        [0.4, -36.5],
        [-1.2, -42.0],
        [2.6, -43.5],
      ];
      coords.forEach(([x, z], i) => {
        dummy.position.set(x, 0.45 + (i % 2) * 0.08, z);
        dummy.rotation.set(0, i * 0.4, 0);
        dummy.scale.set(0.95, 0.9, 0.95);
        dummy.updateMatrix();
        sugarRef.current!.setMatrixAt(i, dummy.matrix);
      });
      sugarRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  return (
    <instancedMesh ref={sugarRef} args={[undefined, undefined, 8]} frustumCulled={false} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#fffdf8" roughness={0.82} />
    </instancedMesh>
  );
}

// Breakable Giant Real 3D Chocolate-Chip Cookie Tower (shatters in 2 sniper hits!)
function BreakableCookieTower({ crate }: { crate: CrateState }) {
  const textures = useMemo(() => getDaytimeTextures(), []);

  if (crate.broken) {
    return (
      <group position={crate.position}>
        {[-0.5, 0.1, 0.55].map((ox, i) => (
          <mesh key={i} position={[ox, -0.78, (i - 1) * 0.4]} rotation={[0.2, i, 0.1]}>
            <cylinderGeometry args={[0.45, 0.45, 0.14, 10]} />
            <meshStandardMaterial map={textures.cookieMap} roughness={0.85} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <RigidBody type="fixed" position={crate.position} colliders="trimesh">
      <group position={[0, -crate.size[1] / 2, 0]}>
        {[0, 0.42, 0.84, 1.26].map((oy, idx) => (
          <NormalizedModel
            key={idx}
            url={MODEL_PATHS.kitCookie}
            uniformHeight={0.44}
            position={[0, oy, 0]}
            rotation={[0, idx * 0.8, 0]}
            tint={crate.hp === 1 ? '#f59e0b' : '#c98842'}
            userData={{ isCover: true, crateId: crate.id }}
          />
        ))}
      </group>
    </RigidBody>
  );
}

export const KitchenMap: React.FC = () => {
  const textures = useMemo(() => getDaytimeTextures(), []);
  const crates = useGameStore((s) => s.crates);
  const quality = useGameStore((s) => s.settings.quality);
  const role = useGameStore((s) => s.role);
  const gateOpenRatio = useGameStore((s) => s.gateOpenRatio);

  const shadowSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
  const doorOffset = 2.4 + gateOpenRatio * 2.5;

  return (
    <group>
      {/* Balanced Morning Kitchen IBL Reflections (glossy marble & chrome with ZERO whiteout!) */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.1} color="#fffcf0" scale={[10, 28, 1]} position={[-18, 13, 8]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={0.6} color="#dff3ff" scale={[32, 90, 1]} position={[0, 22, 0]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={0.35} color="#e8d6c0" scale={[32, 90, 1]} position={[0, -5, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      </Environment>

      <fog attach="fog" args={['#e5eef5', 88, 190]} />

      {/* Crisp Daylight Shadows + Colored Global Illumination (GI) Bounce Lights */}
      <ambientLight intensity={0.28} color="#fffdf7" />
      <hemisphereLight args={['#c4e8ff', '#d6c2ac', 0.46]} />
      <directionalLight
        position={[-26, 28, 16]}
        intensity={1.65}
        color="#fff8e8"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-camera-near={4}
        shadow-camera-far={125}
        shadow-bias={-0.00025}
        shadow-normalBias={0.04}
      />
      {/* Colored GI Bounce (Trimmed dynamic pointLights to 1 central light for locked mobile 60 FPS!) */}
      <directionalLight position={[0, -12, 0]} intensity={0.38} color="#f5b0a8" />

      {/* Glossy White-Veined Marble Countertop with True Normal + Roughness PBR Maps */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ isCover: true, isGround: true }}>
        <planeGeometry args={[30, 112]} />
        <meshPhysicalMaterial
          color="#d8dce0"
          map={textures.marbleMap}
          normalMap={textures.marbleNormal}
          normalScale={new THREE.Vector2(0.32, 0.32)}
          roughness={0.48}
          roughnessMap={textures.marbleRoughness}
          metalness={0.06}
          clearcoat={0.48}
          clearcoatRoughness={0.2}
        />
      </mesh>
      <mesh position={[0, 0.028, 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10.5, 84]} />
        <meshStandardMaterial map={textures.ginghamMap} roughness={0.85} />
      </mesh>

      {/* Baked Ambient Occlusion (AO) Contact Shadow Strips along Counter-Wall Seams */}
      {[-13.5, 13.5].map((x) => (
        <mesh key={`kao-${x}`} position={[x, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.4, 110]} />
          <meshBasicMaterial color="#1f2428" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      ))}

      {/* === FULL ENCLOSED KITCHEN CEILING WITH WARM PENDANT LAMPS === */}
      <group position={[0, 20.0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[32, 114]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.85} />
        </mesh>
        {[-30, 0, 30].map((lz) => (
          <group key={`kl-${lz}`} position={[0, -0.5, lz]}>
            <mesh>
              <cylinderGeometry args={[1.4, 1.8, 0.4, 16]} />
              <meshStandardMaterial color="#fffef5" emissive="#fff3cc" emissiveIntensity={1.5} toneMapped={false} />
            </mesh>
            {lz === 0 && <pointLight position={[0, -1.6, 0]} color="#fff7df" intensity={9} distance={58} decay={1.5} />}
          </group>
        ))}
      </group>

      {/* === LEFT WALL: Beveled Subway Ceramic Tile Backsplash + KayKit Cabinets + Window === */}
      <RigidBody type="fixed" position={[-15.2, 10, 0]} colliders={false}>
        <CuboidCollider args={[1.2, 10, 58]} />
        <mesh receiveShadow>
          <boxGeometry args={[2.4, 20, 114]} />
          <meshStandardMaterial
            map={textures.tileMap}
            normalMap={textures.tileNormal}
            normalScale={new THREE.Vector2(0.75, 0.75)}
            roughness={0.62}
            roughnessMap={textures.tileRoughness}
          />
        </mesh>
        {/* Stainless Steel Counter Backsplash Rail */}
        <mesh position={[1.28, -9.4, 0]}>
          <boxGeometry args={[0.25, 0.9, 114]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.85} />
        </mesh>
      </RigidBody>

      {/* Real Textured KayKit Hanging Kitchen Wall Cabinets + Warm Under-Cabinet LED Task Light Bars */}
      {[-34, -22, 22, 34].map((cz) => (
        <group key={`cab-${cz}`}>
          <NormalizedModel
            url={MODEL_PATHS.kkCabinet}
            uniformHeight={7.8}
            position={[-12.1, 10.6, cz]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <mesh position={[-12.6, 10.35, cz]}>
            <boxGeometry args={[0.35, 0.14, 7.2]} />
            <meshStandardMaterial color="#fffbeb" emissive="#fde68a" emissiveIntensity={2.0} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Large Sunny Kitchen Window with Morning Sunlight Shaft! */}
      <group position={[-13.9, 11.4, 0]}>
        <mesh>
          <boxGeometry args={[0.25, 8.2, 14.0]} />
          <meshStandardMaterial color="#e0f7ff" emissive="#fffbeb" emissiveIntensity={1.35} toneMapped={false} />
        </mesh>
        <mesh position={[0.22, -4.2, 0]} castShadow>
          <boxGeometry args={[0.7, 0.5, 14.8]} />
          <meshStandardMaterial color="#ffffff" roughness={0.35} />
        </mesh>
        <mesh position={[0.18, 0, 0]}>
          <boxGeometry args={[0.22, 8.2, 0.45]} />
          <meshStandardMaterial color="#ffffff" roughness={0.35} />
        </mesh>
        <KitchenSunShaft position={[0.6, 0.2, 0]} />
      </group>

      {/* === RIGHT WALL: Warm Kitchen Wall w/ Wooden Wainscoting, Chalkboard Menu & Decorated Shelves === */}
      <RigidBody type="fixed" position={[15.2, 10, 0]} colliders={false}>
        <CuboidCollider args={[1.2, 10, 58]} />
        <mesh receiveShadow>
          <boxGeometry args={[2.4, 20, 114]} />
          <meshStandardMaterial
            color="#cbbda8"
            normalMap={textures.plasterNormal}
            normalScale={new THREE.Vector2(0.4, 0.4)}
            roughness={0.85}
          />
        </mesh>
        {/* Lower 4.4m Classic Kitchen Wood Wainscoting + Chair Rail */}
        <mesh position={[-1.28, -7.8, 0]} receiveShadow>
          <boxGeometry args={[0.18, 4.4, 114]} />
          <meshStandardMaterial
            map={textures.wainscotMap}
            normalMap={textures.wainscotNormal}
            normalScale={new THREE.Vector2(0.6, 0.6)}
            roughness={0.58}
          />
        </mesh>
        <mesh position={[-1.38, -5.55, 0]} castShadow>
          <boxGeometry args={[0.32, 0.36, 114]} />
          <meshStandardMaterial color="#f5efe6" roughness={0.45} />
        </mesh>
        <mesh position={[-1.34, 9.5, 0]}>
          <boxGeometry args={[0.45, 0.9, 114]} />
          <meshStandardMaterial color="#f5efe6" roughness={0.45} />
        </mesh>
      </RigidBody>

      {/* Framed Kitchen Chalkboard Menu & KayKit Decorated Wall Shelves on East Wall */}
      {[-24, 16].map((cz) => (
        <group key={`chalk-${cz}`} position={[13.9, 10.6, cz]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[6.4, 4.8, 0.28]} />
            <meshStandardMaterial color="#784f2b" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0, 0.16]}>
            <planeGeometry args={[5.8, 4.2]} />
            <meshStandardMaterial map={textures.chalkboardMap} roughness={0.82} />
          </mesh>
        </group>
      ))}
      {[-6, 32].map((sz) => (
        <NormalizedModel
          key={`kshelf-${sz}`}
          url={MODEL_PATHS.kkShelfDecorated}
          uniformHeight={3.6}
          position={[13.2, 8.2, sz]}
          rotation={[0, -Math.PI / 2, 0]}
        />
      ))}

      {/* Real Textured KayKit Glass Spice Jars, Ketchup, Mustard & Paper Towels lining Right Counter Edge */}
      {[-36, -24, -12, 0, 12, 24, 36].map((sz, i) => (
        <NormalizedModel
          key={`cond-${sz}`}
          url={
            i % 5 === 0
              ? MODEL_PATHS.kkKetchup
              : i % 5 === 1
              ? MODEL_PATHS.kkMustard
              : i % 5 === 2
              ? MODEL_PATHS.kkJarA
              : i % 5 === 3
              ? MODEL_PATHS.kkJarB
              : MODEL_PATHS.kkPaperTowel
          }
          uniformHeight={2.5}
          position={[12.4, 0, sz]}
          rotation={[0, -Math.PI / 2 + i * 0.2, 0]}
        />
      ))}

      {/* South Spawn Back Wall */}
      <RigidBody type="fixed" position={[0, 10, 54]} colliders={false}>
        <CuboidCollider args={[17, 10, 1.5]} />
        <mesh receiveShadow>
          <boxGeometry args={[34, 20, 3]} />
          <meshStandardMaterial map={textures.tileMap} roughness={0.32} />
        </mesh>
      </RigidBody>

      {/* === ZONE 1–4 COVERS — 100% SOLID VOLUMETRIC CUBOID COLLIDERS (ZERO TRIMESH PASS-THROUGH!) === */}
      {KITCHEN_COVERS.map((block) => (
        <RigidBody key={block.id} type="fixed" position={block.position} colliders={false}>
          <CuboidCollider args={[block.size[0] / 2, block.size[1] / 2, block.size[2] / 2]} />
          {block.id === 'kit-bread-basket' ? (
            /* Solid Themed Kitchen Island Spawn Wall (100% blocks spawn-kill, clean & readable!) */
            <group>
              <mesh castShadow receiveShadow userData={{ isCover: true }}>
                <boxGeometry args={block.size} />
                <meshStandardMaterial map={textures.tileMap} color="#f8fafc" roughness={0.35} />
              </mesh>
              <mesh position={[0, block.size[1] / 2 + 0.08, 0]} castShadow receiveShadow userData={{ isCover: true }}>
                <boxGeometry args={[block.size[0] + 0.2, 0.16, block.size[2] + 0.2]} />
                <meshStandardMaterial color="#b45309" roughness={0.45} />
              </mesh>
            </group>
          ) : block.id === 'kit-spawn-flank-l' || block.id === 'kit-spawn-flank-r' ? (
            <NormalizedModel
              url={block.id === 'kit-spawn-flank-l' ? MODEL_PATHS.kkCrateTomatoes : MODEL_PATHS.kkCrateBuns}
              fitBox={[4.6, 2.9, 2.2]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-mid-1' || block.id === 'kit-mid-2' ? (
            <NormalizedModel
              url={block.id === 'kit-mid-1' ? MODEL_PATHS.kkCrateCarrots : MODEL_PATHS.kkPotLarge}
              fitBox={[3.8, block.size[1], 1.8]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-sugar-l' || block.id === 'kit-sugar-r' ? (
            <NormalizedModel
              url={block.id === 'kit-sugar-l' ? MODEL_PATHS.kkCrateCheese : MODEL_PATHS.kkPotLarge}
              fitBox={[2.5, 2.0, 2.1]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-kettle-l' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <SteamingStoveStation position={[0, 0, 0]} />
            </group>
          ) : block.id === 'kit-milk-r' ? (
            <NormalizedModel
              url={MODEL_PATHS.kkCrateCheese}
              fitBox={[3.6, 3.2, 3.0]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-juice-l' ? (
            <NormalizedModel
              url={MODEL_PATHS.kitCarton}
              fitBox={[3.0, 3.6, 3.0]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint="#f97316"
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-mug-m' ? (
            <NormalizedModel
              url={MODEL_PATHS.kkPotLarge}
              fitBox={[3.6, 2.8, 3.4]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-mug-r' ? (
            <NormalizedModel
              url={MODEL_PATHS.kitMug}
              fitBox={[3.0, 2.4, 3.0]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint="#2563eb"
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-toaster-l' ? (
            <NormalizedModel
              url={MODEL_PATHS.kkDishrack}
              fitBox={[4.8, 2.5, 3.4]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-butter-r' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.kkCuttingBoard} fitBox={[4.6, 0.6, 3.0]} groundAligned userData={{ isCover: true }} />
              <NormalizedModel url={MODEL_PATHS.kkBurger} uniformHeight={1.25} position={[-0.8, 0.35, 0]} userData={{ isCover: true }} />
              <NormalizedModel url={MODEL_PATHS.kkKnife} fitBox={[2.6, 0.4, 0.8]} position={[1.1, 0.42, 0.2]} rotation={[0, 0.5, 0]} userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-fruit-m' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.kkCrateCarrots} fitBox={[4.4, 1.85, 3.0]} groundAligned userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-plates-l' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.kkDinner} fitBox={[3.6, 1.4, 3.6]} groundAligned userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-choco-m' ? (
            <NormalizedModel
              url={MODEL_PATHS.kkPan}
              fitBox={[5.8, 1.0, 2.8]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, 0.25, 0]}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-rollpin-r' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.kkKnife} fitBox={[6.2, 0.85, 1.6]} groundAligned rotation={[0, Math.PI / 2, 0]} userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-spice-r' ? (
            <NormalizedModel
              url={MODEL_PATHS.kkStoveDecorated}
              fitBox={[4.6, 2.5, 3.6]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              userData={{ isCover: true }}
            />
          ) : (
            <mesh castShadow receiveShadow userData={{ isCover: true }}>
              <boxGeometry args={block.size} />
              {block.id === 'kit-cereal-l' ? (
                <meshStandardMaterial map={textures.cerealMap} roughness={0.42} />
              ) : (
                <meshStandardMaterial color="#fffdf8" roughness={0.65} />
              )}
            </mesh>
          )}
        </RigidBody>
      ))}

      {/* Decorative Real Textured KayKit & Food Props along Counter Edges (1:1 exact mesh colliders!) */}
      <RigidBody type="fixed" colliders="trimesh">
        <NormalizedModel url={MODEL_PATHS.kkBurger} uniformHeight={1.2} position={[-8.6, 0, 22]} rotation={[0, 0.6, 0]} />
        <NormalizedModel url={MODEL_PATHS.kitCroissant} uniformHeight={1.25} tint="#d9923b" position={[8.5, 0, 26]} rotation={[0, 0.5, 0]} />
        <NormalizedModel url={MODEL_PATHS.kkJarC} uniformHeight={2.1} position={[-11.8, 0, -4]} />
        <NormalizedModel url={MODEL_PATHS.kitCoffeeMachine} uniformHeight={3.6} tint="#334155" position={[-11.5, 0, 12]} rotation={[0, Math.PI / 2, 0]} />
      </RigidBody>

      {/* Realistic Slowly Rotating Wooden Lazy Susan Spice & Jar Carousel (replaces sliding cake!) */}
      <RotatingLazySusan />

      {/* Instanced Sugar Cubes */}
      <InstancedSugarCubes />

      {/* Breakable Giant Real 3D Cookie Towers */}
      {crates.map((crate) => (
        <BreakableCookieTower key={crate.id} crate={crate} />
      ))}

      {/* === ZONE 4: GIANT DECORATED KAYKIT FRIDGES + OVEN + EXTRACTOR HOOD + SNIPER SHELF + "SAFE / KİLER KAPISI" === */}
      <group position={[0, 0, -50.5]}>
        <RigidBody type="fixed" colliders="trimesh">
          {/* North Wall Closing the Kitchen Completely */}
          <mesh position={[0, 10, -1.8]} receiveShadow>
            <boxGeometry args={[34, 20, 2]} />
            <meshStandardMaterial map={textures.tileMap} roughness={0.3} />
          </mesh>
          {/* Left & Right Giant Decorated KayKit Refrigerators (1:1 exact mesh colliders!) */}
          <NormalizedModel url={MODEL_PATHS.kkFridgeDecorated} uniformHeight={18.5} position={[-10.4, 0, 0.4]} />
          <NormalizedModel url={MODEL_PATHS.kkFridgeDecorated} uniformHeight={18.5} position={[10.4, 0, 0.4]} />
        </RigidBody>
        {/* Giant Range Extractor Hood mounted high above Sniper Perch */}
        <NormalizedModel url={MODEL_PATHS.kkExtractorHood} uniformHeight={5.2} position={[0, 17.4, -0.2]} />
        {/* Elevated Sniper Shelf at y = 13.8 */}
        <mesh position={[0, 13.8, 1.0]} castShadow receiveShadow>
          <boxGeometry args={[14.5, 0.75, 4.8]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.55} />
        </mesh>
        <NormalizedModel url={MODEL_PATHS.kitMicrowave} uniformHeight={3.2} position={[-5.4, 14.2, -0.4]} />
        <NormalizedModel url={MODEL_PATHS.kkOven} uniformHeight={3.2} position={[5.4, 14.2, -0.4]} />

        {/* Safe Pantry Gate Sign */}
        <mesh position={[0, 6.2, 1.5]}>
          <boxGeometry args={[8.0, 1.85, 0.3]} />
          <meshStandardMaterial
            map={textures.kitchenGateSign}
            emissive="#10b981"
            emissiveMap={textures.kitchenGateSign}
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>

        {/* Wooden Pantry / Mouse Door Panels with SOLID colliders */}
        <RigidBody type="fixed" position={[-doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#92400e" roughness={0.7} />
          </mesh>
        </RigidBody>
        <RigidBody type="fixed" position={[doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#92400e" roughness={0.7} />
          </mesh>
        </RigidBody>

        <mesh position={[0, 0.04, 2.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.4, 3.8]} />
          <meshStandardMaterial
            color="#10b981"
            emissive="#10b981"
            emissiveIntensity={gateOpenRatio > 0.08 ? 1.0 : 0.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Animated SWAT Sniper on Microwave Shelf (ZERO T-pose!) */}
      {role === 'runner' && <SniperTowerAvatar position={[0, 14.18, -47.25]} />}
    </group>
  );
};
