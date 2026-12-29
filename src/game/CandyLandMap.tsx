import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { KITCHEN_COVERS } from './mapData';
import { CrateState, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, NormalizedModel } from './ModelAsset';
import { SniperTowerAvatar } from './SniperTowerAvatar';

function makeCandyFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Calm warm-cream boardwalk planks (high Sniper -> Runner figure-ground readability!)
  ctx.fillStyle = '#fff6e8';
  ctx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    ctx.fillStyle = (y / plankH) % 2 === 0 ? '#fdf2e2' : '#f7e6cf';
    ctx.fillRect(0, y, 512, plankH - 3);
    ctx.fillStyle = 'rgba(180, 130, 90, 0.22)';
    ctx.fillRect(0, y + plankH - 3, 512, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 18);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function makeCarnivalWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const stripeW = 64;
  for (let x = 0; x < 512; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#f472b6' : '#fef3c7';
    ctx.fillRect(x, 0, stripeW, 256);
  }
  ctx.fillStyle = '#6ee7b7';
  ctx.fillRect(0, 0, 512, 34);
  for (let x = 32; x < 512; x += 64) {
    ctx.beginPath();
    ctx.arc(x, 34, 32, 0, Math.PI);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 1);
  t.needsUpdate = true;
  return t;
}

function makeCandyGateSign(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#831843';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 44px "Rubik", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAFE // ŞEKER KALESİ', 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function RotatingCandyWheel({ position }: { position: [number, number, number] }) {
  const wheelRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (wheelRef.current) wheelRef.current.rotation.z = clock.elapsedTime * 1.15;
  });
  return (
    <group position={position}>
      <group ref={wheelRef} position={[0, 2.4, 0]}>
        <mesh castShadow receiveShadow userData={{ isCover: true }}>
          <torusGeometry args={[2.1, 0.42, 14, 28]} />
          <meshPhysicalMaterial color="#ec4899" roughness={0.2} clearcoat={0.85} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 4]} castShadow>
            <boxGeometry args={[4.1, 0.28, 0.28]} />
            <meshStandardMaterial color="#ffffff" roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function MarshmallowTrampoline({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.85, 0.4, 24]} />
        <meshStandardMaterial color="#a855f7" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.44, 0]}>
        <cylinderGeometry args={[1.38, 1.38, 0.14, 24]} />
        <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.65} roughness={0.25} />
      </mesh>
    </group>
  );
}

// Breakable REAL 3D Stacked Waffle Tower (visibly tilts & shifts at 1 HP for colorblind readability!)
function BreakableWaffleTower({ crate }: { crate: CrateState }) {
  if (crate.broken) {
    return (
      <NormalizedModel url={MODEL_PATHS.candyWaffle} uniformHeight={0.35} tint="#b45309" position={[crate.position[0], 0, crate.position[2]]} />
    );
  }
  const cracked = crate.hp === 1;
  return (
    <RigidBody type="fixed" position={crate.position} colliders="trimesh">
      <group position={[0, -crate.size[1] / 2, 0]} rotation={cracked ? [0.06, 0, -0.14] : [0, 0, 0]}>
        {[0, 0.62, 1.24].map((oy, idx) => (
          <NormalizedModel
            key={idx}
            url={MODEL_PATHS.candyWaffle}
            uniformHeight={0.65}
            position={[cracked ? idx * 0.08 : 0, oy, 0]}
            rotation={[cracked && idx > 0 ? 0.1 : 0, idx * 0.7, cracked && idx > 0 ? -0.12 : 0]}
            tint={cracked ? '#dc6803' : '#d9913b'}
            userData={{ isCover: true, crateId: crate.id }}
          />
        ))}
      </group>
    </RigidBody>
  );
}

export const CandyLandMap: React.FC = () => {
  const floorTex = useMemo(() => makeCandyFloorTexture(), []);
  const wallTex = useMemo(() => makeCarnivalWallTexture(), []);
  const signTex = useMemo(() => makeCandyGateSign(), []);
  useEffect(() => () => {
    floorTex.dispose();
    wallTex.dispose();
    signTex.dispose();
  }, [floorTex, wallTex, signTex]);

  const crates = useGameStore((s) => s.crates);
  const quality = useGameStore((s) => s.settings.quality);
  const role = useGameStore((s) => s.role);
  const gateOpenRatio = useGameStore((s) => s.gateOpenRatio);
  const shadowSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
  const doorOffset = 2.4 + gateOpenRatio * 2.5;

  return (
    <group>
      <Environment resolution={128} frames={1}>
        <Lightformer form="circle" intensity={1.35} color="#fff1f2" scale={16} position={[-18, 24, 12]} />
        <Lightformer form="rect" intensity={0.8} color="#f9a8d4" scale={[34, 95, 1]} position={[0, 24, 0]} rotation={[Math.PI / 2, 0, 0]} />
      </Environment>

      <fog attach="fog" args={['#fce7f3', 68, 165]} />
      <ambientLight intensity={0.32} color="#fff5f9" />
      <hemisphereLight args={['#fbcfe8', '#fde68a', 0.52]} />
      <directionalLight
        position={[-20, 32, 18]}
        intensity={1.7}
        color="#fff8f0"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={62}
        shadow-camera-bottom={-62}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      {/* Pastel Checkerboard Boardwalk + Mint Candy Side Lawns */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ isCover: true, isGround: true }}>
        <planeGeometry args={[28, 114]} />
        <meshStandardMaterial map={floorTex} roughness={0.42} metalness={0.04} />
      </mesh>
      {[-20.5, 20.5].map((lx) => (
        <mesh key={lx} position={[lx, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[14, 120]} />
          <meshStandardMaterial color="#86efac" roughness={0.72} />
        </mesh>
      ))}

      {/* Enclosed Striped Carnival Walls */}
      <mesh position={[-26.5, 7, 0]} receiveShadow>
        <boxGeometry args={[1.6, 14, 120]} />
        <meshStandardMaterial map={wallTex} roughness={0.62} />
      </mesh>
      <mesh position={[26.5, 7, 0]} receiveShadow>
        <boxGeometry args={[1.6, 14, 120]} />
        <meshStandardMaterial map={wallTex} roughness={0.62} />
      </mesh>
      <RigidBody type="fixed" position={[0, 7, 55]} colliders={false}>
        <CuboidCollider args={[27, 7, 1.5]} />
        <mesh receiveShadow>
          <boxGeometry args={[54, 14, 2]} />
          <meshStandardMaterial map={wallTex} roughness={0.62} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" position={[0, 8, -54.5]} colliders={false}>
        <CuboidCollider args={[28, 8, 1.2]} />
        <mesh receiveShadow>
          <boxGeometry args={[56, 16, 2]} />
          <meshStandardMaterial map={wallTex} roughness={0.62} />
        </mesh>
      </RigidBody>

      {/* Theme Park Entrance BEHIND spawn line (z = 52.5) with exact 1:1 mesh collider! */}
      <RigidBody type="fixed" colliders="trimesh">
        <NormalizedModel url={MODEL_PATHS.candyParkEntrance} uniformHeight={11.5} tint="#ec4899" position={[0, 0, 52.5]} castShadow={false} />
      </RigidBody>
      <NormalizedModel url={MODEL_PATHS.candyCoasterLoop} uniformHeight={20} tint="#f43f5e" position={[-20.5, 0, -14]} rotation={[0, Math.PI / 2, 0]} castShadow={false} />
      <NormalizedModel url={MODEL_PATHS.candyCoasterLoop} uniformHeight={20} tint="#38bdf8" position={[20.5, 0, 14]} rotation={[0, -Math.PI / 2, 0]} castShadow={false} />
      <NormalizedModel url={MODEL_PATHS.candyCoasterTrain} uniformHeight={3.2} tint="#facc15" position={[-18.5, 0, 26]} rotation={[0, 0.3, 0]} castShadow={false} />

      {[-32, -8, 18, 36].map((sz, i) => (
        <React.Fragment key={`stall-${sz}`}>
          <NormalizedModel
            url={i % 2 === 0 ? MODEL_PATHS.candyStallFood : MODEL_PATHS.candyStallDrinks}
            uniformHeight={6.2}
            tint={i % 2 === 0 ? '#f472b6' : '#38bdf8'}
            position={[-17.2, 0, sz]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <NormalizedModel
            url={i % 2 === 1 ? MODEL_PATHS.candyStallFood : MODEL_PATHS.candyStallDrinks}
            uniformHeight={6.2}
            tint={i % 2 === 1 ? '#a855f7' : '#facc15'}
            position={[17.2, 0, sz]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <RigidBody type="fixed" colliders="trimesh">
            <NormalizedModel url={MODEL_PATHS.candyBench} uniformHeight={1.6} tint="#fb7185" position={[-12.8, 0, sz + 5]} rotation={[0, Math.PI / 2, 0]} />
            <NormalizedModel url={MODEL_PATHS.candyBench} uniformHeight={1.6} tint="#38bdf8" position={[12.8, 0, sz + 5]} rotation={[0, -Math.PI / 2, 0]} />
          </RigidBody>
        </React.Fragment>
      ))}

      {/* Giant Candy Canes & Lollipops Lining the Carnival Path (1:1 exact trimesh colliders!) */}
      <RigidBody type="fixed" colliders="trimesh">
        {[-38, -22, -6, 10, 26, 40].map((lz, i) => (
          <React.Fragment key={lz}>
            <NormalizedModel
              url={i % 2 === 0 ? MODEL_PATHS.candyCaneRed : MODEL_PATHS.candyLollypop}
              uniformHeight={8.8}
              tint={i % 2 === 0 ? '#ef4444' : '#38bdf8'}
              position={[-14.2, 0, lz]}
            />
            <NormalizedModel
              url={i % 2 === 1 ? MODEL_PATHS.candyCaneGreen : MODEL_PATHS.candyLollypop}
              uniformHeight={8.8}
              tint={i % 2 === 1 ? '#22c55e' : '#a855f7'}
              position={[14.2, 0, lz]}
            />
          </React.Fragment>
        ))}
      </RigidBody>

      {/* Invisible Boardwalk Boundaries */}
      <RigidBody type="fixed" position={[-14.6, 5, 0]} colliders={false}>
        <CuboidCollider args={[0.8, 6, 56]} />
      </RigidBody>
      <RigidBody type="fixed" position={[14.6, 5, 0]} colliders={false}>
        <CuboidCollider args={[0.8, 6, 56]} />
      </RigidBody>

      {/* === BALANCED 4-ZONE TACTICAL COVERS — 100% SOLID VOLUMETRIC CUBOID COLLIDERS! === */}
      {KITCHEN_COVERS.map((block) => (
        <RigidBody key={block.id} type="fixed" position={block.position} colliders={false}>
          <CuboidCollider args={[block.size[0] / 2, block.size[1] / 2, block.size[2] / 2]} />
          {block.id === 'kit-bread-basket' ? (
            /* Solid Themed Candy Wafer & Frosting Spawn Wall (100% blocks spawn-kill!) */
            <group>
              <mesh castShadow receiveShadow userData={{ isCover: true }}>
                <boxGeometry args={block.size} />
                <meshStandardMaterial color="#ec4899" roughness={0.35} />
              </mesh>
              <mesh position={[0, block.size[1] / 2 + 0.1, 0]} castShadow receiveShadow userData={{ isCover: true }}>
                <boxGeometry args={[block.size[0] + 0.25, 0.2, block.size[2] + 0.25]} />
                <meshStandardMaterial color="#fff1f2" roughness={0.3} />
              </mesh>
            </group>
          ) : block.id === 'kit-spawn-flank-l' || block.id === 'kit-spawn-flank-r' ? (
            /* Flank Spawn Bunkers sealing open 8m spawn-kill sightlines! */
            <NormalizedModel
              url={MODEL_PATHS.candyGiftRect}
              fitBox={[4.6, 2.9, 2.2]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint={block.id === 'kit-spawn-flank-l' ? '#a855f7' : '#facc15'}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-cereal-l' ? (
            <NormalizedModel url={MODEL_PATHS.candyShelf} fitBox={[3.8, 3.3, 3.4]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#f472b6" userData={{ isCover: true }} />
          ) : block.id === 'kit-milk-r' ? (
            <NormalizedModel url={MODEL_PATHS.candyGiftCube} fitBox={[3.2, 2.8, 3.2]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#a855f7" userData={{ isCover: true }} />
          ) : block.id === 'kit-mug-m' ? (
            <NormalizedModel url={MODEL_PATHS.candyCake} fitBox={[3.6, 2.6, 3.6]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#fb7185" userData={{ isCover: true }} />
          ) : block.id === 'kit-toaster-l' ? (
            <NormalizedModel url={MODEL_PATHS.candyBakeryDisplay} fitBox={[4.5, 2.4, 3.0]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#facc15" userData={{ isCover: true }} />
          ) : block.id === 'kit-butter-r' ? (
            <NormalizedModel url={MODEL_PATHS.candyGiftRound} fitBox={[4.2, 1.45, 2.8]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#38bdf8" userData={{ isCover: true }} />
          ) : block.id === 'kit-fruit-m' ? (
            <NormalizedModel url={MODEL_PATHS.candyCupcake} fitBox={[3.8, 1.6, 3.6]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#ec4899" userData={{ isCover: true }} />
          ) : block.id === 'kit-plates-l' ? (
            <group position={[0, -block.size[1] / 2, 0]}>
              <NormalizedModel url={MODEL_PATHS.candyGingerMan} uniformHeight={2.5} tint="#b45309" position={[-0.9, 0, 0]} userData={{ isCover: true }} />
              <NormalizedModel url={MODEL_PATHS.candyGingerWoman} uniformHeight={2.5} tint="#d97706" position={[0.9, 0, 0]} userData={{ isCover: true }} />
            </group>
          ) : block.id === 'kit-rollpin-r' ? (
            <NormalizedModel url={MODEL_PATHS.candyBar} fitBox={[5.6, 1.0, 1.6]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#78350f" userData={{ isCover: true }} />
          ) : block.id === 'kit-choco-m' ? (
            <NormalizedModel url={MODEL_PATHS.candyDonutSprinkles} fitBox={[4.8, 1.1, 2.6]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#f472b6" userData={{ isCover: true }} />
          ) : block.id === 'kit-mid-1' || block.id === 'kit-mid-2' ? (
            /* Mid-Lane Staging Covers closing the 44.7m dead zone! */
            <NormalizedModel
              url={block.id === 'kit-mid-1' ? MODEL_PATHS.candyGiftRound : MODEL_PATHS.candyCupcake}
              fitBox={[3.8, block.size[1], 1.8]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint={block.id === 'kit-mid-1' ? '#38bdf8' : '#f43f5e'}
              userData={{ isCover: true }}
            />
          ) : block.id === 'kit-kettle-l' ? (
            <NormalizedModel url={MODEL_PATHS.candyStallFood} fitBox={[4.2, 3.0, 3.6]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#ec4899" userData={{ isCover: true }} />
          ) : block.id === 'kit-spice-r' ? (
            <NormalizedModel url={MODEL_PATHS.candyBakeryDisplay} fitBox={[4.2, 1.5, 2.0]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#a855f7" userData={{ isCover: true }} />
          ) : block.id === 'kit-juice-l' ? (
            <NormalizedModel url={MODEL_PATHS.candyGiftCube} fitBox={[3.0, 2.8, 3.0]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#22c55e" userData={{ isCover: true }} />
          ) : block.id === 'kit-mug-r' ? (
            <NormalizedModel url={MODEL_PATHS.candyCake} fitBox={[2.9, 1.6, 2.8]} groundAligned position={[0, -block.size[1] / 2, 0]} tint="#facc15" userData={{ isCover: true }} />
          ) : (
            /* Zone 4 Final Sprint 2.0m Staging Forts */
            <NormalizedModel
              url={block.id === 'kit-sugar-l' ? MODEL_PATHS.candyGiftCube : MODEL_PATHS.candyDonutChoco}
              fitBox={[2.4, 2.0, 2.2]}
              groundAligned
              position={[0, -block.size[1] / 2, 0]}
              tint={block.id === 'kit-sugar-l' ? '#f43f5e' : '#78350f'}
              userData={{ isCover: true }}
            />
          )}
        </RigidBody>
      ))}

      {/* Zone 2–3 Marshmallow Trampolines (clear of covers!) & Rotating Giant Peppermint Wheels with Solid Colliders */}
      <MarshmallowTrampoline position={[-6.8, 0, 12]} />
      <MarshmallowTrampoline position={[4.0, 0, -14]} />
      <RigidBody type="fixed" position={[-5.2, 2.5, -21]} colliders={false}>
        <CuboidCollider args={[2.5, 2.5, 0.45]} />
      </RigidBody>
      <RigidBody type="fixed" position={[5.2, 2.5, -24]} colliders={false}>
        <CuboidCollider args={[2.5, 2.5, 0.45]} />
      </RigidBody>
      <RotatingCandyWheel position={[-5.2, 0.25, -21]} />
      <RotatingCandyWheel position={[5.2, 0.25, -24]} />

      {/* Breakable Giant Waffle Towers */}
      {crates.map((c) => (
        <BreakableWaffleTower key={c.id} crate={c} />
      ))}

      {/* Zone 4: Real CC0 Multi-Tower Candy Castle Sniper Perch + Safe Gate (exact 1:1 trimesh tower colliders!) */}
      <group position={[0, 0, -50.5]}>
        <RigidBody type="fixed" colliders="trimesh">
          <NormalizedModel url={MODEL_PATHS.candyCastleTower} uniformHeight={18.5} tint="#f472b6" position={[-9.2, 0, 0]} />
          <NormalizedModel url={MODEL_PATHS.candyCastleTower} uniformHeight={18.5} tint="#38bdf8" position={[9.2, 0, 0]} />
        </RigidBody>
        <NormalizedModel url={MODEL_PATHS.candyFlagBanner} uniformHeight={6.0} tint="#facc15" position={[-9.2, 18.2, 0]} />
        <NormalizedModel url={MODEL_PATHS.candyFlagBanner} uniformHeight={6.0} tint="#a855f7" position={[9.2, 18.2, 0]} />
        <mesh position={[0, 13.8, 0.8]} castShadow receiveShadow>
          <boxGeometry args={[17.8, 0.85, 5.0]} />
          <meshStandardMaterial color="#fbcfe8" roughness={0.35} />
        </mesh>
        <mesh position={[0, 6.2, 1.5]}>
          <boxGeometry args={[8.0, 1.85, 0.3]} />
          <meshStandardMaterial map={signTex} emissive="#f472b6" emissiveMap={signTex} emissiveIntensity={1.25} toneMapped={false} />
        </mesh>
        <RigidBody type="fixed" position={[-doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#ec4899" roughness={0.4} />
          </mesh>
        </RigidBody>
        <RigidBody type="fixed" position={[doorOffset, 2.8, 0.2]} colliders={false}>
          <CuboidCollider args={[2.3, 2.8, 0.4]} />
          <mesh castShadow userData={{ isCover: true }}>
            <boxGeometry args={[4.6, 5.6, 0.8]} />
            <meshStandardMaterial color="#ec4899" roughness={0.4} />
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
