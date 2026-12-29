import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF, Billboard } from '@react-three/drei';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CharacterId, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, applyRetroMaterialFilter } from '../game/ModelAsset';
import { AnimName, useMixamoClips } from '../game/mixamoLoader';
import { PlayerNameTag } from '../game/PlayerNameTag';
import { HatAttachment } from '../game/HatAttachment';

interface PartyHumanAvatarProps {
  characterId: CharacterId;
  name: string;
  isLocal: boolean;
  isLeader: boolean;
  score: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  alive: boolean;
  tintColor?: string;
  punchUntil: number;
  hitFlashUntil?: number;
  knockbackUntil?: number;
  airborne?: boolean;
  isIron?: boolean;
  isGold?: boolean;
  isAntiPush?: boolean;
  isGlitched?: boolean;
  isPowerGlove?: boolean;
  showBoxingGloves?: boolean;
  hideNameTag?: boolean;
  highlightLocalRing?: boolean;
  showOverheadPointer?: boolean;
}

let cachedPointerTex: THREE.CanvasTexture | null = null;
function getLocalPointerTexture(): THREE.CanvasTexture {
  if (cachedPointerTex) return cachedPointerTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Crisp opaque Arcade "SEN" badge
  ctx.save();
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#111318';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(42, 26, 172, 86, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111318';
  ctx.font = '900 54px "Barlow Condensed", "Rubik", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SEN', 128, 71);

  // Bold downward chevron arrow
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#111318';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(80, 134);
  ctx.lineTo(176, 134);
  ctx.lineTo(128, 212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedPointerTex = tex;
  return tex;
}

const _boneWorld = new THREE.Vector3();
const _rootWorld = new THREE.Vector3();

/**
 * Shared Real Mixamo 3D Human Avatar (Boss, Claire, Big Vegas) for Party Modes (Giant Table Sumo & Color Drop).
 * - Plays authentic Mixamo idle, walk, run, wave (during 5s Intro!), and hit animations
 * - Drives real skeletal right-hook punch animation directly on Spine2 + RightArm + RightForeArm bones!
 * - Locks 3D HatAttachment to Mixamo Head bone and optional Boxing/Power Glove to RightHand bone!
 */
export const PartyHumanAvatar: React.FC<PartyHumanAvatarProps> = ({
  characterId,
  name,
  isLocal,
  isLeader,
  score,
  x,
  y,
  z,
  yaw,
  speed,
  alive,
  tintColor,
  punchUntil,
  hitFlashUntil = 0,
  knockbackUntil = 0,
  airborne = false,
  isIron = false,
  isGold = false,
  isAntiPush = false,
  isGlitched = false,
  isPowerGlove = false,
  showBoxingGloves = false,
  hideNameTag = false,
  highlightLocalRing = false,
  showOverheadPointer = false,
}) => {
  const modelUrl =
    characterId === 'claire'
      ? MODEL_PATHS.humanRunner2
      : characterId === 'vegas'
      ? MODEL_PATHS.humanRunner3
      : MODEL_PATHS.humanRunner;

  const { scene } = useGLTF(modelUrl);
  const clips = useMixamoClips();
  const customization = useGameStore((s) => s.customization);
  const phase = useGameStore((s) => s.phase);

  const rootRef = useRef<THREE.Group>(null);
  const bodyTiltRef = useRef<THREE.Group>(null);
  const hatRef = useRef<THREE.Group>(null);
  const rGloveRef = useRef<THREE.Mesh>(null);
  const lGloveRef = useRef<THREE.Mesh>(null);
  const pointerRef = useRef<THREE.Group>(null);
  const activeAnimRef = useRef<AnimName | null>(null);
  const pointerTex = useMemo(() => (showOverheadPointer && isLocal ? getLocalPointerTexture() : null), [showOverheadPointer, isLocal]);

  const {
    model,
    scale,
    mixer,
    actions,
    headBone,
    spineBone,
    rArmBone,
    rForeBone,
    lArmBone,
    lForeBone,
    rHandBone,
    lHandBone,
    bodyMats,
  } = useMemo(() => {
    const cloned = cloneSkeleton(scene);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = size.y > 0.1 ? 1.82 / size.y : 1;

    let head: THREE.Bone | null = null;
    let spine: THREE.Bone | null = null;
    let rArm: THREE.Bone | null = null;
    let rFore: THREE.Bone | null = null;
    let lArm: THREE.Bone | null = null;
    let lFore: THREE.Bone | null = null;
    let rHand: THREE.Bone | null = null;
    let lHand: THREE.Bone | null = null;
    const mats: THREE.MeshPhysicalMaterial[] = [];

    cloned.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const n = obj.name.replace(/:/g, '');
        if (n === 'mixamorigHead') head = obj as THREE.Bone;
        else if (n === 'mixamorigSpine2') spine = obj as THREE.Bone;
        else if (n === 'mixamorigRightArm') rArm = obj as THREE.Bone;
        else if (n === 'mixamorigRightForeArm') rFore = obj as THREE.Bone;
        else if (n === 'mixamorigLeftArm') lArm = obj as THREE.Bone;
        else if (n === 'mixamorigLeftForeArm') lFore = obj as THREE.Bone;
        else if (n === 'mixamorigRightHand') rHand = obj as THREE.Bone;
        else if (n === 'mixamorigLeftHand') lHand = obj as THREE.Bone;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        if (mesh.material && !Array.isArray(mesh.material)) {
          const old = mesh.material as THREE.MeshStandardMaterial;
          const phys = new THREE.MeshPhysicalMaterial({
            map: old.map,
            normalMap: old.normalMap,
            roughnessMap: old.roughnessMap,
            color: old.color ? old.color.clone() : new THREE.Color('#ffffff'),
            roughness: 0.48,
            metalness: 0.06,
            clearcoat: 0.25,
            sheen: 0.4,
            sheenColor: new THREE.Color('#f0c8a8'),
          });
          applyRetroMaterialFilter(phys);
          mesh.material = phys;
          mats.push(phys);
        }
      }
    });

    const m = new THREE.AnimationMixer(cloned);
    const actMap = {} as Record<AnimName, THREE.AnimationAction>;
    (['idle', 'walk', 'run', 'wave', 'hit'] as AnimName[]).forEach((k) => {
      const a = m.clipAction(clips[k]);
      a.setLoop(THREE.LoopRepeat, Infinity);
      actMap[k] = a;
    });
    actMap.idle.reset().play();
    m.update(0.016);

    return {
      model: cloned,
      scale: s,
      mixer: m,
      actions: actMap,
      headBone: head as THREE.Bone | null,
      spineBone: spine as THREE.Bone | null,
      rArmBone: rArm as THREE.Bone | null,
      rForeBone: rFore as THREE.Bone | null,
      lArmBone: lArm as THREE.Bone | null,
      lForeBone: lFore as THREE.Bone | null,
      rHandBone: rHand as THREE.Bone | null,
      lHandBone: lHand as THREE.Bone | null,
      bodyMats: mats,
    };
  }, [scene, clips]);

  useEffect(() => {
    activeAnimRef.current = 'idle';
    actions.idle.reset().play();
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, actions]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const now = performance.now();

    // 1. Choose real Mixamo base animation (Wave during 5s Cinematic Intro, Hit when struck/knocked back, Run/Walk/Idle during match!)
    const inKnockback = knockbackUntil > now;
    let targetAnim: AnimName = 'idle';
    if (phase === 'intro' && isLocal) {
      targetAnim = 'wave';
    } else if (hitFlashUntil > now || inKnockback) {
      targetAnim = 'hit';
    } else if (speed > 3.6) {
      targetAnim = 'run';
    } else if (speed > 0.55) {
      targetAnim = 'walk';
    }

    // Dynamic physical body pitch/lean: leans backward when launched/knocked back, forward on lunge punch!
    if (bodyTiltRef.current) {
      const targetPitch = inKnockback
        ? -0.34
        : airborne && y < -0.5
        ? -0.45
        : punchUntil > now
        ? 0.16
        : speed > 4.5
        ? 0.08
        : 0;
      const damp = 1 - Math.exp(-14 * dt);
      bodyTiltRef.current.rotation.x = THREE.MathUtils.lerp(bodyTiltRef.current.rotation.x, targetPitch, damp);
    }

    if (activeAnimRef.current !== targetAnim) {
      const prev = activeAnimRef.current ? actions[activeAnimRef.current] : null;
      const next = actions[targetAnim];
      if (next) {
        next.reset().setEffectiveWeight(1).play();
        if (prev && prev !== next) prev.crossFadeTo(next, 0.14, true);
        activeAnimRef.current = targetAnim;
      }
    }

    const cur = activeAnimRef.current ? actions[activeAnimRef.current] : null;
    if (cur) {
      cur.timeScale = targetAnim === 'run' ? Math.min(1.5, Math.max(0.85, speed / 5.5)) : 1.0;
    }

    mixer.update(dt);

    // 2. Skeletal Boxing Guard & Explosive Right-Hook Punch Overlay directly on real Mixamo bones!
    const punchRemaining = Math.max(0, punchUntil - now);
    const isPunching = punchRemaining > 0;
    if (isPunching) {
      // 280ms crisp punch curve: fast windup -> explosive full extension -> snap back
      const t = 1 - Math.min(1, punchRemaining / 280);
      const ext = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      if (spineBone) spineBone.rotation.y += ext * 0.52;
      if (rArmBone) {
        rArmBone.rotation.x += ext * 1.45;
        rArmBone.rotation.z -= ext * 0.65;
      }
      if (rForeBone) {
        rForeBone.rotation.y -= (1 - ext) * 0.8;
      }
      if (lArmBone) {
        lArmBone.rotation.x += 0.6;
        lArmBone.rotation.z += 0.35;
      }
    } else if (showBoxingGloves && phase === 'playing') {
      // Natural ready fighting guard stance in Sumo
      if (rArmBone) {
        rArmBone.rotation.x += 0.52;
        rArmBone.rotation.z -= 0.25;
      }
      if (rForeBone) rForeBone.rotation.y -= 0.65;
      if (lArmBone) {
        lArmBone.rotation.x += 0.52;
        lArmBone.rotation.z += 0.25;
      }
      if (lForeBone) lForeBone.rotation.y += 0.65;
    }

    // 3. Ability visual material states (Iron chrome, Gold belt glow, Anti-Push cyan shield, Hit flash)
    const hitActive = hitFlashUntil > now;
    const baseTint = isLocal && customization.color !== '#ffffff' ? customization.color : tintColor || '#ffffff';
    for (const mat of bodyMats) {
      if (hitActive) {
        mat.emissive.set('#ff3b30');
        mat.emissiveIntensity = 0.75;
      } else if (isGold) {
        mat.color.set('#fde047');
        mat.metalness = 0.72;
        mat.emissive.set('#ca8a04');
        mat.emissiveIntensity = 0.42;
      } else if (isIron) {
        mat.color.set('#cbd5e1');
        mat.metalness = 0.92;
        mat.roughness = 0.16;
        mat.emissive.set('#334155');
        mat.emissiveIntensity = 0.28;
      } else if (isAntiPush) {
        mat.color.set('#7dd3fc');
        mat.emissive.set('#0284c7');
        mat.emissiveIntensity = 0.55;
      } else if (isGlitched) {
        mat.color.set('#c084fc');
        mat.emissive.set('#9333ea');
        mat.emissiveIntensity = 0.45;
      } else {
        mat.color.set(baseTint);
        mat.metalness = 0.08;
        mat.roughness = 0.48;
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    }

    // 4. Lock HatAttachment to Mixamo Head bone & Boxing Gloves to Mixamo Hand bones!
    if (rootRef.current) {
      rootRef.current.updateMatrixWorld(true);
      rootRef.current.getWorldPosition(_rootWorld);
      const invQ = rootRef.current.quaternion.clone().invert();

      if (headBone && hatRef.current) {
        headBone.getWorldPosition(_boneWorld);
        _boneWorld.sub(_rootWorld).applyQuaternion(invQ);
        hatRef.current.position.set(_boneWorld.x, Math.max(1.42, _boneWorld.y + 0.19), _boneWorld.z + 0.02);
      }
      if (rHandBone && rGloveRef.current) {
        rHandBone.getWorldPosition(_boneWorld);
        _boneWorld.sub(_rootWorld).applyQuaternion(invQ);
        rGloveRef.current.position.copy(_boneWorld);
      }
      if (lHandBone && lGloveRef.current) {
        lHandBone.getWorldPosition(_boneWorld);
        _boneWorld.sub(_rootWorld).applyQuaternion(invQ);
        lGloveRef.current.position.copy(_boneWorld);
      }
    }

    // 5. Smooth bobbing animation for overhead "SEN ▼" pointer
    if (pointerRef.current) {
      const t = performance.now() * 0.0042;
      pointerRef.current.position.y = 2.86 + Math.sin(t) * 0.11;
      const pulse = 1 + 0.05 * Math.sin(t - Math.PI / 2);
      pointerRef.current.scale.setScalar(pulse);
    }
  });

  if (!alive && y < -7) return null;

  return (
    <group ref={rootRef} position={[x, y, z]} rotation={[0, yaw, 0]}>
      {/* Thick High-Contrast Local Player Ground Ring (Radius) for instant visibility in crowds! */}
      {isLocal && highlightLocalRing && alive && (
        <group position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
          {/* Outer dark ink outline ring */}
          <mesh>
            <torusGeometry args={[0.88, 0.085, 10, 32]} />
            <meshStandardMaterial color="#111318" roughness={0.6} />
          </mesh>
          {/* Thick glowing golden-cyan inner selection ring */}
          <mesh position={[0, 0, -0.02]}>
            <torusGeometry args={[0.78, 0.115, 12, 32]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#facc15"
              emissiveIntensity={1.55}
              roughness={0.25}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      <group ref={bodyTiltRef}>
        <group scale={scale}>
          <primitive object={model} />
        </group>
      </group>

      {/* Real Bone-Tracked Boxing / Power Gloves */}
      {(showBoxingGloves || isPowerGlove) && (
        <>
          <mesh ref={rGloveRef} scale={isPowerGlove ? 1.85 : 1} castShadow>
            <sphereGeometry args={[0.16, 14, 14]} />
            <meshStandardMaterial
              color={isPowerGlove ? '#facc15' : '#dc2626'}
              emissive={isPowerGlove ? '#f97316' : '#7f1d1d'}
              emissiveIntensity={isPowerGlove ? 0.85 : 0.25}
              roughness={0.26}
              metalness={0.18}
            />
          </mesh>
          {showBoxingGloves && (
            <mesh ref={lGloveRef} castShadow>
              <sphereGeometry args={[0.15, 12, 12]} />
              <meshStandardMaterial color="#dc2626" roughness={0.3} metalness={0.15} />
            </mesh>
          )}
        </>
      )}

      {/* Bone-Tracked Customized 3D Hat/Sunglasses on Local Player */}
      {isLocal && (
        <group ref={hatRef} position={[0, 1.78, 0]}>
          <HatAttachment hat={customization.hat} yOffset={0} />
        </group>
      )}

      {/* Crisp Billboard Nickname + Live Score + Leader Crown */}
      {alive && !hideNameTag && (
        <PlayerNameTag
          name={name}
          isLocal={isLocal}
          isLeader={isLeader}
          score={score}
          yOffset={2.22}
        />
      )}

      {/* Sleek Floating Overhead "SEN ▼" Pointer (Zero clunky ground ring!) */}
      {alive && isLocal && showOverheadPointer && pointerTex && y > -0.5 && (
        <group ref={pointerRef} position={[0, 2.86, 0]}>
          <Billboard follow>
            <mesh>
              <planeGeometry args={[0.92, 0.92]} />
              <meshStandardMaterial
                map={pointerTex}
                transparent
                roughness={0.4}
                emissive="#ffffff"
                emissiveMap={pointerTex}
                emissiveIntensity={0.45}
                depthWrite={false}
              />
            </mesh>
          </Billboard>
        </group>
      )}
    </group>
  );
};
