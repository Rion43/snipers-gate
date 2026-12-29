import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { KITCHEN_COVERS } from './mapData';
import { CrateState, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, NormalizedModel } from './ModelAsset';
import { SniperTowerAvatar } from './SniperTowerAvatar';
import { emitParticleBurst } from './ParticleSystem';
import { audioManager } from '../audio/AudioManager';

function makePoolTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const tone = ((x + y) / 64) % 2 === 0 ? '#f1efe8' : '#e7e2d5';
      ctx.fillStyle = tone;
      ctx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 20);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function makeResortWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5ede0';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 212, 512, 44);
  for (let x = 64; x < 512; x += 128) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, 110, 32, Math.PI, 0);
    ctx.lineTo(x + 32, 185);
    ctx.lineTo(x - 32, 185);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 1);
  t.needsUpdate = true;
  return t;
}

function makePoolGateSign(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 44px "Rubik", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAFE // HAVUZ KAPISI', 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

// Dynamic Spraying Sculpted Water Fountain (5.5s telegraphed cycle: 3.0s active push, 2.5s calm window!)
function WaterFountain({ position }: { position: [number, number, number] }) {
  const jetRef = useRef<THREE.Mesh>(null);
  const splashTimerRef = useRef(0);

  useFrame(({ clock }, dt) => {
    const cycleT = clock.elapsedTime % 5.5;
    const active = cycleT < 3.0;
    const warning = cycleT >= 4.9;
    if (jetRef.current) {
      const targetScaleY = active
        ? 0.95 + Math.sin(clock.elapsedTime * 7.5) * 0.22
        : warning
        ? 0.45 + Math.sin(clock.elapsedTime * 18) * 0.1
        : 0.14;
      jetRef.current.scale.y = THREE.MathUtils.lerp(jetRef.current.scale.y, targetScaleY, 1 - Math.exp(-10 * dt));
    }
    if (active) {
      splashTimerRef.current += dt;
      if (splashTimerRef.current > 0.32) {
        splashTimerRef.current = 0;
        emitParticleBurst([position[0], 2.5, position[2]], 'splash');
      }
    }
  });

  return (
    <group position={position}>
      <RigidBody type="fixed" colliders="trimesh">
        <NormalizedModel url={MODEL_PATHS.poolFountain} uniformHeight={2.3} tint="#e2e8f0" userData={{ isCover: true }} />
      </RigidBody>
      <mesh ref={jetRef} position={[0, 2.3, 0]}>
        <cylinderGeometry args={[0.24, 0.65, 2.8, 12]} />
        <meshPhysicalMaterial color="#7dd3fc" transparent opacity={0.78} roughness={0.08} clearcoat={1} />
      </mesh>
    </group>
  );
}

// Breakable REAL 3D CC0 Sandcastle Fortress (Exclusive to breakables! Tilts & cracks visibly at 1 HP!)
function BreakableSandcastle({ crate }: { crate: CrateState }) {
  if (crate.broken) {
    return (
      <group position={[crate.position[0], 0, crate.position[2]]}>
        <NormalizedModel url={MODEL_PATHS.poolSandBucket} uniformHeight={0.65} tint="#ef4444" position={[0.4, 0, 0.2]} rotation={[1.2, 0.4, 0.3]} />
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <cylinderGeometry args={[1.1, 1.4, 0.2, 14]} />
          <meshStandardMaterial color="#e6be74" roughness={0.92} />
        </mesh>
      </group>
    );
  }
  const cracked = crate.hp === 1;
  return (
    <RigidBody type="fixed" position={crate.position} colliders="trimesh">
      <group
        position={[0, -crate.size[1] / 2 - (cracked ? 0.12 : 0), 0]}
        rotation={cracked ? [0.08, 0.06, -0.14] : [0, 0, 0]}
      >
        <NormalizedModel
          url={MODEL_PATHS.poolSandcastleGate}
          fitBox={[crate.size[0] * 1.15, crate.size[1] * 1.2, crate.size[2] * 1.15]}
          groundAligned
          tint={cracked ? '#c2691e' : '#e6be74'}
          userData={{ isCover: true, crateId: crate.id }}
        />
        <NormalizedModel
          url={MODEL_PATHS.poolSandBucket}
          uniformHeight={0.55}
          tint={cracked ? '#ef4444' : '#38bdf8'}
          position={[0.85, 0, 0.65]}
          rotation={cracked ? [0.6, 0.3, 0.4] : [0, 0, 0]}
        />
      </group>
    </RigidBody>
  );
}

function FloatingPoolBoat({ url, position, rotY, tint }: { url: string; position: [number, number, number]; rotY: number; tint: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = position[1] + Math.sin(clock.elapsedTime * 1.4 + position[2]) * 0.12;
      ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.1 + position[0]) * 0.04;
    }
  });
  return (
    <group ref={ref} position={position} rotation={[0, rotY, 0]}>
      <NormalizedModel url={url} uniformHeight={3.2} tint={tint} />
    </group>
  );
}

export const PoolPartyMap: React.FC = () => {
  const poolTex = useMemo(() => makePoolTileTexture(), []);
  const wallTex = useMemo(() => makeResortWallTexture(), []);
  const signTex = useMemo(() => makePoolGateSign(), []);
  useEffect(() => () => {
    poolTex.dispose();
    wallTex.dispose();
    signTex.dispose();
  }, [poolTex, wallTex, signTex]);

  const crates = useGameStore((s) => s.crates);
  const quality = useGameStore((s) => s.settings.quality);
  const role = useGameStore((s) => s.role);
  const gateOpenRatio = useGameStore((s) => s.gateOpenRatio);
  const shadowSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
  const doorOffset = 2.4 + gateOpenRatio * 2.5;

  const lastSplashSecRef = useRef(-10);
  useFrame(({ clock }) => {
    const sec = Math.floor(clock.elapsedTime);
    if (sec > 0 && sec % 9 === 0 && sec !== lastSplashSecRef.current) {
      lastSplashSecRef.current = sec;
      audioManager.playSfx('splash', 0.12);
    }
  });

  return (
    <group>
      <Environment resolution={128} frames={1}>
        <Lightformer form="circle" intensity={1.45} color="#fffbeb" scale={16} position={[-20, 26, 12]} />
        <Lightformer form="rect" intensity={0.8} color="#38bdf8" scale={[34, 95, 1]} position={[0, 24, 0]} rotation={[Math.PI / 2, 0, 0]} />
      </Environment>

      <fog attach="fog" args={['#bae6fd', 92, 210]} />
      <ambientLight intensity={0.36} color="#fffdf5" />
      <hemisphereLight args={['#7dd3fc', '#fde68a', 0.58]} />
      <directionalLight
        position={[-22, 34, 18]}
        intensity={1.75}
        color="#fff9e6"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={62}
        shadow-camera-bottom={-62}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      {/* Sunlit Limestone Resort Deck + Turquoise Pool Channels */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ isCover: true, isGround: true }}>
        <planeGeometry args={[28, 114]} />
        <meshStandardMaterial map={poolTex} roughness={0.42} metalness={0.04} />
      </mesh>
      {[-14.1, 14.1].map((cx) => (
        <mesh key={`curb-${cx}`} position={[cx, 0.12, 0]} receiveShadow>
          <boxGeometry args={[0.7, 0.24, 114]} />
          <meshStandardMaterial color="#0284c7" roughness={0.28} />
        </mesh>
      ))}
      {[-20.5, 20.5].map((wx) => (
        <mesh key={wx} position={[wx, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[13, 120]} />
          <meshPhysicalMaterial color="#06b6d4" roughness={0.1} metalness={0.12} clearcoat={1} />
        </mesh>
      ))}

      {/* Enclosed Mediterranean Resort Walls & Villas */}
      <mesh position={[-27.5, 6.5, 0]} receiveShadow>
        <boxGeometry args={[1.6, 13, 120]} />
        <meshStandardMaterial map={wallTex} roughness={0.68} />
      </mesh>
      <mesh position={[27.5, 6.5, 0]} receiveShadow>
        <boxGeometry args={[1.6, 13, 120]} />
        <meshStandardMaterial map={wallTex} roughness={0.68} />
      </mesh>
      <RigidBody type="fixed" position={[0, 6.5, 55]} colliders={false}>
        <CuboidCollider args={[28, 7, 1.5]} />
        <mesh receiveShadow>
          <boxGeometry args={[56, 13, 2]} />
          <meshStandardMaterial map={wallTex} roughness={0.68} />
        </mesh>
      </RigidBody>
      <mesh position={[0, 7.5, -54.5]} receiveShadow>
        <boxGeometry args={[58, 15, 2]} />
        <meshStandardMaterial map={wallTex} roughness={0.68} />
      </mesh>

      {/* Mediterranean Resort Villas Rising Behind Both Pools */}
      {[-32, 0, 32].map((vz, i) => (
        <React.Fragment key={`villa-${vz}`}>
          <NormalizedModel
            url={i === 0 ? MODEL_PATHS.poolVillaA : i === 1 ? MODEL_PATHS.poolVillaD : MODEL_PATHS.poolVillaG}
            uniformHeight={16}
            tint={i % 2 === 0 ? '#fde68a' : '#fed7aa'}
            position={[-24.5, 0, vz]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <NormalizedModel
            url={i === 1 ? MODEL_PATHS.poolVillaA : i === 2 ? MODEL_PATHS.poolVillaD : MODEL_PATHS.poolVillaG}
            uniformHeight={16}
            tint={i % 2 === 1 ? '#bae6fd' : '#fecdd3'}
            position={[24.5, 0, vz]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        </React.Fragment>
      ))}

      {/* Bobbing Boats & Buoys Floating in Side Pools */}
      <FloatingPoolBoat url={MODEL_PATHS.poolBoatSpeed} position={[-19.2, -0.1, 22]} rotY={0.25} tint="#ef4444" />
      <FloatingPoolBoat url={MODEL_PATHS.poolBoatSail} position={[19.5, -0.1, -12]} rotY={-0.35} tint="#facc15" />
      <FloatingPoolBoat url={MODEL_PATHS.poolBoatSpeed} position={[19.2, -0.1, 30]} rotY={-2.8} tint="#38bdf8" />
      {[-28, -4, 14, 38].map((bz) => (
        <React.Fragment key={`buoy-${bz}`}>
          <NormalizedModel url={MODEL_PATHS.poolBuoyFlag} uniformHeight={2.0} tint="#f97316" position={[-16.4, -0.1, bz]} />
          <NormalizedModel url={MODEL_PATHS.poolBuoyFlag} uniformHeight={2.0} tint="#ec4899" position={[16.4, -0.1, bz]} />
        </React.Fragment>
      ))}

      {/* Overhead Summer Party String Lights (High above Sniper sightline!) */}
      {[-32, -12, 8, 28].map((sz) => (
        <group key={`slight-${sz}`} position={[0, 16.8, sz]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 30, 6]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {[-11, -7, -3, 1, 5, 9, 13].map((lx, bi) => (
            <mesh key={lx} position={[lx, -0.25, 0]}>
              <sphereGeometry args={[0.24, 8, 8]} />
              <meshStandardMaterial
                color={bi % 3 === 0 ? '#fef08a' : bi % 3 === 1 ? '#38bdf8' : '#f472b6'}
                emissive={bi % 3 === 0 ? '#facc15' : bi % 3 === 1 ? '#0284c7' : '#ec4899'}
                emissiveIntensity={2.0}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Invisible deck guardrails */}
      <RigidBody type="fixed" position={[-14.6, 5, 0]} colliders={false}>
        <CuboidCollider args={[0.8, 6, 56]} />
      </RigidBody>
      <RigidBody type="fixed" position={[14.6, 5, 0]} colliders={false}>
        <CuboidCollider args={[0.8, 6, 56]} />
      </RigidBody>

      {/* Lush Palms, Plants & DJ Speakers along Deck Edges (1:1 exact trimesh colliders!) */}
      {[-38, -20, -2, 16, 34].map((pz, i) => (
        <RigidBody key={pz} type="fixed" colliders="trimesh">
          <NormalizedModel
            url={i % 2 === 0 ? MODEL_PATHS.poolPalmStraight : MODEL_PATHS.poolPalmBend}
            uniformHeight={12.8}
            tint="#16a34a"
            position={[-15.0, 0, pz]}
            rotation={[0, i * 1.1, 0]}
          />
          <NormalizedModel
            url={i % 2 === 1 ? MODEL_PATHS.poolPalmStraight : MODEL_PATHS.poolPalmBend}
            uniformHeight={12.8}
            tint="#15803d"
            position={[15.0, 0, pz]}
            rotation={[0, -i * 1.1, 0]}
          />
          <NormalizedModel url={MODEL_PATHS.poolPlant} uniformHeight={2.1} tint="#22c55e" position={[-12.6, 0, pz + 6]} />
          <NormalizedModel url={MODEL_PATHS.poolPlant} uniformHeight={2.1} tint="#22c55e" position={[12.6, 0, pz + 6]} />
        </RigidBody>
      ))}
      <RigidBody type="fixed" colliders="trimesh">
        <NormalizedModel url={MODEL_PATHS.poolSpeaker} uniformHeight={3.4} tint="#1e293b" position={[-12.2, 0, 40]} rotation={[0, 0.5, 0]} />
        <NormalizedModel url={MODEL_PATHS.poolSpeaker} uniformHeight={3.4} tint="#1e293b" position={[12.2, 0, 40]} rotation={[0, -0.5, 0]} />
      </RigidBody>

      {/* === BALANCED 4-ZONE TACTICAL COVERS — 100% SOLID VOLUMETRIC CUBOID COLLIDERS! === */}
      {KITCHEN_COVERS.map((block) => (
        <RigidBody key={block.id} type="fixed" position={block.position} colliders={false}>
          <CuboidCollider args={[block.size[0] / 2, block.size[1] / 2, block.size[2] / 2]} />
          {block.id === 'kit-bread-basket' ? (
            /* Solid Themed Poolside Resort Mosaic Spawn Wall (100% blocks spawn-kill!) */
            <group>
              <mesh castShadow receiveShadow userData={{ isCover: true }}>
                <boxGeometry args={block.size} />
                <meshStandardMaterial color="#0284c7" roughness={0.28} metalness={0.08} />
              </mesh>
              <mesh position={[0, block.size[1] / 2 + 0.09, 0]} castShadow receiveShadow userData={{ isCover: true }}>
                <boxGeometry args={[block.size[0] + 0.25, 0.18, block.size[2] + 0.25]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.32} />
              </mesh>
            </group>
          ) : block.id === 'kit-spawn-flank-l' || block.id === 'kit-spawn-flank-r' ? (
            /* Flank Spawn Bunkers sealing open 8m spawn-kill sightlines! */
            <NormalizedModel
              url={MODEL_PATHS.poolCabanaTent}
              fitBox={[4.8, 2.9, 2.6]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint={block.id === 'kit-spawn-flank-l' ? '#14b8a6' : '#ec4899'}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-cereal-l' ? (
            <NormalizedModel url={MODEL_PATHS.poolFruitStand} fitBox={[4.2, 3.4, 2.6]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#f59e0b" userData={{ isCover: true }} />
          ) : block.id === 'kit-milk-r' ? (
            <NormalizedModel url={MODEL_PATHS.poolIceFreezer} fitBox={[3.2, 2.8, 2.8]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#38bdf8" userData={{ isCover: true }} />
          ) : block.id === 'kit-mug-m' ? (
            /* Solid Mid Cover (Sandcastle models reserved exclusively for breakable fortresses!) */
            <NormalizedModel url={MODEL_PATHS.poolCabanaCanopy} fitBox={[3.4, 2.6, 3.0]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#fb7185" userData={{ isCover: true }} />
          ) : block.id === 'kit-toaster-l' ? (
            <NormalizedModel url={MODEL_PATHS.poolCabanaTent} fitBox={[4.8, 2.4, 3.0]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#14b8a6" userData={{ isCover: true }} />
          ) : block.id === 'kit-butter-r' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.poolIceFreezer} fitBox={[4.4, 1.45, 2.6]} groundAligned tint="#e0f2fe" userData={{ isCover: true }} />
              <NormalizedModel url={MODEL_PATHS.poolDrinkCrate} uniformHeight={1.0} tint="#f97316" position={[1.4, 0, 1.0]} userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-fruit-m' ? (
            <NormalizedModel url={MODEL_PATHS.poolBeachChest} fitBox={[4.0, 1.55, 3.2]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#b45309" userData={{ isCover: true }} />
          ) : block.id === 'kit-plates-l' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.poolHedge} fitBox={[4.0, 2.35, 3.2]} groundAligned tint="#16a34a" userData={{ isCover: true }} />
              <NormalizedModel url={MODEL_PATHS.poolLounger} fitBox={[3.2, 1.1, 1.8]} groundAligned tint="#fef3c7" position={[0, 0, 1.4]} userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-rollpin-r' || block.id === 'kit-choco-m' ? (
            /* Overturned Wooden Beach Canoe (Prone & Crouch Cover!) */
            <NormalizedModel
              url={MODEL_PATHS.poolCanoe}
              fitBox={[5.6, 1.05, 1.8]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              rotation={[0, Math.PI / 2, 0]}
              tint={block.id === 'kit-choco-m' ? '#dc2626' : '#f59e0b'}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-mid-1' || block.id === 'kit-mid-2' ? (
            /* Mid-Lane Staging Covers closing the 44.7m dead zone! */
            <NormalizedModel
              url={block.id === 'kit-mid-1' ? MODEL_PATHS.poolIceFreezer : MODEL_PATHS.poolBeachChest}
              fitBox={[3.8, block.size[1], 1.8]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint={block.id === 'kit-mid-1' ? '#38bdf8' : '#d97706'}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-kettle-l' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.poolCabanaCanopy} fitBox={[4.2, 3.0, 3.8]} groundAligned tint="#38bdf8" userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-spice-r' ? (
            <NormalizedModel url={MODEL_PATHS.poolIceFreezer} fitBox={[4.2, 1.5, 1.8]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#f43f5e" userData={{ isCover: true }} />
          ) : block.id === 'kit-juice-l' ? (
            <NormalizedModel url={MODEL_PATHS.poolCabanaCanopy} fitBox={[3.2, 2.8, 2.8]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#0ea5e9" userData={{ isCover: true }} />
          ) : block.id === 'kit-mug-r' ? (
            <NormalizedModel url={MODEL_PATHS.poolBeachChest} fitBox={[3.0, 1.55, 2.6]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#22c55e" userData={{ isCover: true }} />
          ) : (
            /* Zone 4 Final Sprint 2.0m Staging Forts */
            <NormalizedModel
              url={block.id === 'kit-sugar-l' ? MODEL_PATHS.poolBeachChest : MODEL_PATHS.poolDrinkCrate}
              fitBox={[2.5, 2.0, 2.1]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint={block.id === 'kit-sugar-l' ? '#b45309' : '#0ea5e9'}
              userData={{ isCover: true }}
            />
          )}
        </RigidBody>
      ))}

      {/* Zone 3 Sculpted CC0 Water Fountains (push nearby runners sideways!) */}
      <WaterFountain position={[-5.5, 0, -20]} />
      <WaterFountain position={[5.5, 0, -24]} />

      {/* Breakable REAL 3D Sandcastle Fortresses */}
      {crates.map((c) => (
        <BreakableSandcastle key={c.id} crate={c} />
      ))}

      {/* Zone 4: 2-Story Baywatch Lifeguard Sniper Tower + Safe Pool Gate (solid 1:1 colliders!) */}
      <group position={[0, 0, -50.5]}>
        <RigidBody type="fixed" colliders="trimesh">
          {[-7.8, 7.8].map((px) => (
            <mesh key={px} position={[px, 7.2, 0]} castShadow>
              <boxGeometry args={[1.6, 14.4, 1.6]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
          ))}
        </RigidBody>
        <RigidBody type="fixed" position={[0, 7, -3.5]} colliders={false}>
          <CuboidCollider args={[28, 8, 1.2]} />
        </RigidBody>
        <mesh position={[0, 13.8, 0.8]} castShadow receiveShadow>
          <boxGeometry args={[17.6, 0.9, 5.2]} />
          <meshStandardMaterial color="#ef4444" roughness={0.35} />
        </mesh>
        <mesh position={[0, 19.6, 0.6]} castShadow>
          <coneGeometry args={[11.2, 3.2, 4]} />
          <meshStandardMaterial color="#dc2626" roughness={0.45} />
        </mesh>
        <mesh position={[0, 6.2, 1.5]}>
          <boxGeometry args={[8.0, 1.85, 0.3]} />
          <meshStandardMaterial map={signTex} emissive="#22d3ee" emissiveMap={signTex} emissiveIntensity={1.25} toneMapped={false} />
        </mesh>
        <RigidBody type="fixed" position={[-doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#0284c7" roughness={0.4} />
          </mesh>
        </RigidBody>
        <RigidBody type="fixed" position={[doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#0284c7" roughness={0.4} />
          </mesh>
        </RigidBody>
      </group>

      {/* Emissive Safe Zone Floor Pad (Green when Open, Red when Closing!) */}
      <mesh position={[0, 0.04, -48.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9.5, 4.2]} />
        <meshStandardMaterial
          color={gateOpenRatio > 0.08 ? '#22c55e' : '#ef4444'}
          emissive={gateOpenRatio > 0.08 ? '#16a34a' : '#dc2626'}
          emissiveIntensity={1.45}
          transparent
          opacity={0.78}
          toneMapped={false}
        />
      </mesh>

      {role === 'runner' && <SniperTowerAvatar position={[0, 14.25, -47.25]} />}
    </group>
  );
};
