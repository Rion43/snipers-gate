import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RunnerState, useGameStore } from '../store/gameStore';
import { MODEL_PATHS, applyRetroMaterialFilter } from './ModelAsset';
import { AnimName, useMixamoClips } from './mixamoLoader';
import { PlayerNameTag } from './PlayerNameTag';
import { HatAttachment } from './HatAttachment';

interface RunnerAvatarProps {
  runner: RunnerState;
  showThermalSilhouette?: boolean;
}

const _boneWorld = new THREE.Vector3();
const _rootWorld = new THREE.Vector3();

export const RunnerAvatar: React.FC<RunnerAvatarProps> = ({
  runner,
  showThermalSilhouette = false,
}) => {
  // 3 Selectable Realistic Human Characters: Boss (Male), Claire (Female), Big Vegas (Heavy Male)
  const modelUrl =
    runner.characterId === 'claire'
      ? MODEL_PATHS.humanRunner2
      : runner.characterId === 'vegas'
      ? MODEL_PATHS.humanRunner3
      : MODEL_PATHS.humanRunner;

  const { scene } = useGLTF(modelUrl);
  const clips = useMixamoClips();
  const customization = useGameStore((s) => s.customization);

  const rootRef = useRef<THREE.Group>(null);
  const headHitboxRef = useRef<THREE.Mesh>(null);
  const bodyHitboxRef = useRef<THREE.Mesh>(null);
  const starsRef = useRef<THREE.Group>(null);
  const activeClipRef = useRef<AnimName | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const lastProcessedHitRef = useRef<number>(0);
  const hitReactTimerRef = useRef<number>(0);
  const lastGhostRef = useRef<boolean>(false);

  const thermalActive = useGameStore((s) => s.thermalActive);
  const role = useGameStore((s) => s.role);

  // Clone skeleton cleanly, normalize height to 1.80m, apply wet PBR + Subsurface Scattering sheen!
  // IMPORTANT: Visual meshes do NOT carry runnerId — standardized bone-locked hitboxes ensure 100% IDENTICAL fair hitboxes across Boss, Claire, and Big Vegas!
  const { humanModel, modelScale, mixer, actions, headBone, spineBone, bodyMats } = useMemo(() => {
    const cloned = cloneSkeleton(scene);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.1 ? 1.8 / size.y : 1;

    let foundHead: THREE.Bone | null = null;
    let foundSpine: THREE.Bone | null = null;
    const mats: THREE.MeshPhysicalMaterial[] = [];

    cloned.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        if (obj.name === 'mixamorigHead' || obj.name === 'mixamorig:Head') {
          foundHead = obj as THREE.Bone;
        } else if (obj.name === 'mixamorigSpine1' || obj.name === 'mixamorig:Spine1') {
          foundSpine = obj as THREE.Bone;
        }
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
            metalnessMap: old.metalnessMap,
            color: old.color ? old.color.clone() : new THREE.Color('#ffffff'),
            roughness: 0.52,
            metalness: 0.06,
            clearcoat: 0.28,
            clearcoatRoughness: 0.3,
            sheen: 0.5, // Subsurface Scattering warmth on human skin & fabric
            sheenRoughness: 0.5,
            sheenColor: new THREE.Color('#e8b28e'),
            envMapIntensity: 1.0,
          });
          applyRetroMaterialFilter(phys);
          mesh.material = phys;
          mats.push(phys);
        }
      }
    });

    const m = new THREE.AnimationMixer(cloned);
    const actMap = {} as Record<AnimName, THREE.AnimationAction>;
    (Object.keys(clips) as AnimName[]).forEach((name) => {
      const action = m.clipAction(clips[name]);
      if (name === 'death_headshot' || name === 'death_body' || name === 'hit') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      actMap[name] = action;
    });

    return {
      humanModel: cloned,
      modelScale: scale,
      mixer: m,
      actions: actMap,
      headBone: foundHead as THREE.Bone | null,
      spineBone: foundSpine as THREE.Bone | null,
      bodyMats: mats,
    };
  }, [scene, clips, runner.id, modelUrl]);

  // Immediately start real motion-captured Breathing_Idle on mount (ZERO T-pose!)
  useEffect(() => {
    const start = actions.idle;
    if (start) {
      start.reset().play();
      mixer.update(0.016);
      activeClipRef.current = 'idle';
      activeActionRef.current = start;
    }
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, actions]);

  const isThermalVisible =
    showThermalSilhouette &&
    thermalActive &&
    role === 'sniper' &&
    runner.alive &&
    !runner.escaped &&
    runner.stance !== 'prone';

  // Authentic Thermal X-Ray: highlights the ACTUAL animated 3D human character mesh through walls (NO bean/capsule!)
  useEffect(() => {
    for (let i = 0; i < bodyMats.length; i++) {
      const m = bodyMats[i];
      if (isThermalVisible) {
        m.emissive.set('#ff2600');
        m.emissiveIntensity = 3.2;
        m.depthTest = false;
        m.fog = false;
        m.toneMapped = false;
      } else {
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
        m.depthTest = true;
        m.fog = true;
        m.toneMapped = true;
      }
      m.needsUpdate = true;
    }
    humanModel.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.renderOrder = isThermalVisible ? 999 : 0;
      }
    });
  }, [isThermalVisible, bodyMats, humanModel]);

  const isWounded = runner.hp === 1 && runner.alive;

  const now = performance.now();
  const isMini = Boolean(runner.miniUntil && runner.miniUntil > now);
  const isBubble = Boolean(runner.bubbleUntil && runner.bubbleUntil > now);
  const isGhost = Boolean(runner.ghostUntil && runner.ghostUntil > now);
  const isSugar = Boolean(runner.sugarUntil && runner.sugarUntil > now);
  const isPlayDead = Boolean(runner.playDeadUntil && runner.playDeadUntil > now);
  const isFrozen = Boolean(runner.frozenUntil && runner.frozenUntil > now);

  useFrame(({ clock }, rawDelta) => {
    const store = useGameStore.getState();
    const dt = Math.min(rawDelta, 0.05) * store.timeScale;
    const frameNow = performance.now();
    const frameMini = Boolean(runner.miniUntil && runner.miniUntil > frameNow);
    const frameGhost = Boolean(runner.ghostUntil && runner.ghostUntil > frameNow);
    const framePlayDead = Boolean(runner.playDeadUntil && runner.playDeadUntil > frameNow);
    const frameFrozen = Boolean(runner.frozenUntil && runner.frozenUntil > frameNow);

    // Ant Mode (45% size + hitbox!) & Ghost Mode (92% transparent — zero per-frame traverse!)
    if (rootRef.current) {
      const targetScale = frameMini ? 0.45 : 1.0;
      const curS = THREE.MathUtils.lerp(rootRef.current.scale.x, targetScale, Math.min(1, dt * 10));
      rootRef.current.scale.setScalar(curS);
    }
    if (frameGhost !== lastGhostRef.current) {
      lastGhostRef.current = frameGhost;
      for (let i = 0; i < bodyMats.length; i++) {
        const m = bodyMats[i];
        m.transparent = frameGhost;
        m.opacity = frameGhost ? 0.08 : 1.0;
        m.needsUpdate = true;
      }
    }

    if (starsRef.current) {
      starsRef.current.rotation.y = clock.elapsedTime * 3.8;
    }

    if (runner.lastHitAt && runner.lastHitAt !== lastProcessedHitRef.current) {
      lastProcessedHitRef.current = runner.lastHitAt;
      if (runner.alive) {
        hitReactTimerRef.current = 0.65;
      }
    }
    if (hitReactTimerRef.current > 0) {
      hitReactTimerRef.current = Math.max(0, hitReactTimerRef.current - dt);
    }

    let desired: AnimName = 'idle';
    const moving = runner.speed > 0.25;

    if (!runner.alive) {
      desired = runner.deathType === 'headshot' ? 'death_headshot' : 'death_body';
    } else if (framePlayDead) {
      desired = 'death_body';
    } else if (hitReactTimerRef.current > 0) {
      desired = 'hit';
    } else if (runner.stance === 'prone') {
      desired = moving ? 'prone_crawl' : 'prone_idle';
    } else if (runner.stance === 'crouch') {
      desired = moving ? 'crouch_walk' : 'crouch_idle';
    } else if (runner.emoting && !moving) {
      desired = 'wave';
    } else if (moving) {
      desired = runner.speed > 4.4 && !isWounded ? 'run' : 'walk';
    } else {
      desired = 'idle';
    }

    if (desired !== activeClipRef.current && actions[desired]) {
      const next = actions[desired];
      const fadeTime =
        desired === 'hit' || desired === 'death_headshot' || desired === 'death_body' ? 0.08 : 0.22;
      next.reset();
      next.fadeIn(fadeTime);
      next.play();
      activeActionRef.current?.fadeOut(fadeTime);
      activeActionRef.current = next;
      activeClipRef.current = desired;
    }

    const playbackSpeed =
      frameFrozen
        ? 0
        : desired === 'walk' && isWounded
        ? 0.72
        : desired === 'prone_crawl'
        ? Math.max(0.85, runner.speed * 0.55)
        : desired === 'crouch_walk'
        ? Math.max(0.85, runner.speed * 0.28)
        : 1.0;

    mixer.update(dt * playbackSpeed);

    // Sync IDENTICAL standardized Head & Body hitboxes directly to live animated bones in LOCAL space (fixes rotated prone/crouch offset!)
    if (rootRef.current) {
      rootRef.current.updateMatrixWorld(true);

      if (headBone && headHitboxRef.current) {
        headBone.getWorldPosition(_boneWorld);
        rootRef.current.worldToLocal(_boneWorld);
        headHitboxRef.current.position.set(
          _boneWorld.x,
          Math.max(0.16, _boneWorld.y + 0.08),
          _boneWorld.z
        );
      }

      if (spineBone && bodyHitboxRef.current) {
        spineBone.getWorldPosition(_boneWorld);
        rootRef.current.worldToLocal(_boneWorld);
        bodyHitboxRef.current.position.set(
          _boneWorld.x,
          Math.max(0.22, _boneWorld.y - 0.12),
          _boneWorld.z
        );
        bodyHitboxRef.current.rotation.x = runner.stance === 'prone' || framePlayDead ? Math.PI / 2 : 0;
      }
    }
  });

  if (runner.escaped) return null;

  return (
    <group ref={rootRef}>
      <group scale={modelScale}>
        <primitive object={humanModel} />
      </group>

      {/* Customized 3D Hat Attachment for Local Player (hidden during Ghost / Play Dead!) */}
      {runner.isLocal && runner.alive && !isGhost && !isPlayDead && (
        <HatAttachment
          hat={customization.hat}
          yOffset={runner.stance === 'prone' ? 0.42 : runner.stance === 'crouch' ? 1.18 : 1.84}
        />
      )}

      {/* Optimized 60 FPS Billboard Nickname Pill (hidden during Ghost / Play Dead!) */}
      {runner.alive && !isGhost && !isPlayDead && (
        <PlayerNameTag
          name={runner.name}
          isLocal={runner.isLocal}
          yOffset={runner.stance === 'prone' ? 0.95 : runner.stance === 'crouch' ? 1.6 : 2.18}
        />
      )}

      {/* STANDARDIZED FAIR HEAD HITBOX (0.20m / 0.22m prone — hidden on dead corpses so they never eat shots!) */}
      {runner.alive && (
        <mesh
          ref={headHitboxRef}
          position={[0, 1.62, 0]}
          userData={{ runnerId: runner.id, hitZone: 'head' }}
        >
          <sphereGeometry args={[runner.stance === 'prone' ? 0.22 : 0.2, 10, 10]} />
          <meshStandardMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* STANDARDIZED FAIR BODY HITBOX (Identical tight 0.24m radius capsule — disabled on dead corpses!) */}
      {runner.alive && (
        <mesh
          ref={bodyHitboxRef}
          position={[0, 0.92, 0]}
          userData={{ runnerId: runner.id, hitZone: 'body' }}
        >
          <capsuleGeometry args={[0.24, 0.72, 6, 10]} />
          <meshStandardMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Wounded Crimson Blood Trail Indicator */}
      {isWounded && (
        <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.45, 16]} />
          <meshStandardMaterial
            color="#7f1d1d"
            emissive="#dc2626"
            emissiveIntensity={0.75}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Bubble Shield (Iridescent protective sphere absorbing 1 shot!) */}
      {isBubble && (
        <mesh position={[0, 1.0, 0]}>
          <sphereGeometry args={[1.05, 20, 16]} />
          <meshPhysicalMaterial
            color="#a5f3fc"
            emissive="#38bdf8"
            emissiveIntensity={0.4}
            roughness={0.08}
            metalness={0.1}
            iridescence={1}
            transparent
            opacity={0.38}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Sugar Rush Colorful Turbo Ring */}
      {isSugar && !isGhost && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.45, 0.72, 20]} />
          <meshBasicMaterial color="#ec4899" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Play Dead Spinning Cartoon Stars */}
      {isPlayDead && (
        <group ref={starsRef} position={[0, 0.65, 0]}>
          {[0, 1, 2].map((idx) => {
            const ang = (idx * Math.PI * 2) / 3;
            return (
              <mesh key={idx} position={[Math.cos(ang) * 0.42, 0, Math.sin(ang) * 0.42]}>
                <octahedronGeometry args={[0.1, 0]} />
                <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={2.5} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Sniper Freeze Shot Translucent Blue Ice Cube */}
      {isFrozen && (
        <mesh position={[0, 0.95, 0]}>
          <boxGeometry args={[1.15, 1.95, 1.15]} />
          <meshPhysicalMaterial
            color="#7dd3fc"
            emissive="#0284c7"
            emissiveIntensity={0.45}
            roughness={0.12}
            transparent
            opacity={0.62}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Thermal X-Ray is rendered directly on the real animated human meshes above (zero bean capsule!) */}
    </group>
  );
};
