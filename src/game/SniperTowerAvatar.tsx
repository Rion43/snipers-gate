import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MODEL_PATHS, NormalizedModel, applyRetroMaterialFilter } from './ModelAsset';
import { useMixamoClips } from './mixamoLoader';
import { useGameStore } from '../store/gameStore';

interface SniperTowerAvatarProps {
  position: [number, number, number];
}

/**
 * Animated SWAT Sniper standing/aiming on the watchtower/bookcase/microwave shelf.
 * Plays Mixamo idle animation (ZERO T-pose!) and smoothly tracks the active sniper laser target.
 */
export const SniperTowerAvatar: React.FC<SniperTowerAvatarProps> = ({ position }) => {
  const { scene } = useGLTF(MODEL_PATHS.swatSniper);
  const clips = useMixamoClips();
  const groupRef = useRef<THREE.Group>(null);
  const yawRef = useRef(0);

  const { model, scale, mixer, idleAction, rightArmBone, leftArmBone, rightForeArmBone, leftForeArmBone } =
    useMemo(() => {
      const cloned = cloneSkeleton(scene);
      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      box.getSize(size);
      const s = size.y > 0.1 ? 1.84 / size.y : 1;

      let rArm: THREE.Bone | null = null;
      let lArm: THREE.Bone | null = null;
      let rFore: THREE.Bone | null = null;
      let lFore: THREE.Bone | null = null;

      cloned.traverse((obj) => {
        if ((obj as THREE.Bone).isBone) {
          const n = obj.name;
          if (n === 'mixamorigRightArm' || n === 'mixamorig:RightArm') rArm = obj as THREE.Bone;
          else if (n === 'mixamorigLeftArm' || n === 'mixamorig:LeftArm') lArm = obj as THREE.Bone;
          else if (n === 'mixamorigRightForeArm' || n === 'mixamorig:RightForeArm') rFore = obj as THREE.Bone;
          else if (n === 'mixamorigLeftForeArm' || n === 'mixamorig:LeftForeArm') lFore = obj as THREE.Bone;
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          if (mesh.material && !Array.isArray(mesh.material)) {
            applyRetroMaterialFilter(mesh.material);
          }
        }
      });

      const m = new THREE.AnimationMixer(cloned);
      const action = m.clipAction(clips.idle);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.reset().play();
      // Immediately advance 1 tick so the very first rendered frame is NEVER T-pose!
      m.update(0.016);

      return {
        model: cloned,
        scale: s,
        mixer: m,
        idleAction: action,
        rightArmBone: rArm as THREE.Bone | null,
        leftArmBone: lArm as THREE.Bone | null,
        rightForeArmBone: rFore as THREE.Bone | null,
        leftForeArmBone: lFore as THREE.Bone | null,
      };
    }, [scene, clips]);

  useEffect(() => {
    idleAction.reset().play();
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, idleAction]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    mixer.update(dt);

    // Subtle upper-arm rifle-holding pose overlay on top of natural Mixamo idle breathing
    if (rightArmBone) {
      rightArmBone.rotation.x += 0.52;
      rightArmBone.rotation.z -= 0.18;
    }
    if (rightForeArmBone) {
      rightForeArmBone.rotation.y -= 0.45;
    }
    if (leftArmBone) {
      leftArmBone.rotation.x += 0.58;
      leftArmBone.rotation.z += 0.34;
    }
    if (leftForeArmBone) {
      leftForeArmBone.rotation.y += 0.55;
    }

    // Smoothly turn sniper body toward the live laser aim point
    if (groupRef.current) {
      const store = useGameStore.getState();
      if (store.sniperLaserVisible) {
        const dx = store.sniperLaserEnd[0] - position[0];
        const dz = store.sniperLaserEnd[2] - position[2];
        const targetYaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.65, 0.65);
        yawRef.current = THREE.MathUtils.lerp(yawRef.current, targetYaw, Math.min(1, dt * 6));
      } else {
        yawRef.current = THREE.MathUtils.lerp(yawRef.current, 0, Math.min(1, dt * 3));
      }
      groupRef.current.rotation.y = yawRef.current;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <primitive object={model} scale={scale} />
      <NormalizedModel
        url={MODEL_PATHS.sniperRifle}
        uniformHeight={0.42}
        position={[0.18, 1.32, 0.56]}
        rotation={[0.24, Math.PI, 0]}
      />
    </group>
  );
};
