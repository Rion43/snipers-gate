import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

export type AnimName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crouch_idle'
  | 'crouch_walk'
  | 'prone_idle'
  | 'prone_crawl'
  | 'hit'
  | 'death_headshot'
  | 'death_body'
  | 'wave';

const ANIM_URLS: Record<AnimName, string> = {
  idle: '/anims/idle.fbx',
  walk: '/anims/walk.fbx',
  run: '/anims/run.fbx',
  crouch_idle: '/anims/crouch_idle.fbx',
  crouch_walk: '/anims/crouch_walk.fbx',
  prone_idle: '/anims/prone_idle.fbx',
  prone_crawl: '/anims/prone_crawl.fbx',
  hit: '/anims/hit.fbx',
  death_headshot: '/anims/death_headshot.fbx',
  death_body: '/anims/death_body.fbx',
  wave: '/anims/wave.fbx',
};

// Exact Armature->Hips rotation offset in Blender-exported Mixamo GLBs (Armature is Rx(+90°), so Hips space is Rx(-90°))
const Q_FIX_HIPS = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

function normalizeBoneName(raw: string): string {
  // Three.js GLTFLoader sanitizes node names by stripping colons (mixamorig:Hips -> mixamorigHips).
  // Match Three.js PropertyBinding.sanitizeNodeName exactly so EVERY Mixamo FBX track binds 1:1!
  return raw.replace(/:/g, '');
}

/**
 * Retarget a raw Mixamo FBX AnimationClip cleanly onto our Mixamo GLB Armature:
 * - Normalizes bone names to mixamorig:<Bone>
 * - Drops child bone position/scale tracks (prevents skeleton stretching across different human proportions)
 * - Pre-multiplies mixamorig:Hips.quaternion by Rx(-90°) to match GLB Armature orientation
 * - Converts mixamorig:Hips.position from Y-up cm to Armature Z-down cm and removes horizontal root-motion drift
 *   so locomotion loops stay centered inside the physics collider while preserving real vertical crouch/prone/death drops!
 */
function retargetMixamoClip(src: THREE.AnimationClip, name: AnimName): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  const tmpQ = new THREE.Quaternion();
  const outQ = new THREE.Quaternion();

  for (const track of src.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx < 0) continue;

    const rawBone = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);
    const bone = normalizeBoneName(rawBone);

    if (prop === 'scale') continue;

    if (prop === 'position') {
      if (bone !== 'mixamorigHips') continue;

      // Convert FBX Y-up (x, y, z) -> GLB Armature space (0, 0, -y) stripping horizontal root-motion drift
      const vals = new Float32Array(track.values.length);
      for (let i = 0; i < track.values.length; i += 3) {
        const yUp = track.values[i + 1];
        vals[i] = 0;
        vals[i + 1] = 0;
        vals[i + 2] = -Math.max(12, yUp);
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${bone}.position`, track.times.slice(), vals));
      continue;
    }

    if (prop === 'quaternion') {
      if (bone === 'mixamorigHips') {
        const vals = new Float32Array(track.values.length);
        for (let i = 0; i < track.values.length; i += 4) {
          tmpQ.set(track.values[i], track.values[i + 1], track.values[i + 2], track.values[i + 3]);
          outQ.copy(Q_FIX_HIPS).multiply(tmpQ);
          vals[i] = outQ.x;
          vals[i + 1] = outQ.y;
          vals[i + 2] = outQ.z;
          vals[i + 3] = outQ.w;
        }
        tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, track.times.slice(), vals));
      } else {
        tracks.push(
          new THREE.QuaternionKeyframeTrack(
            `${bone}.quaternion`,
            track.times.slice(),
            track.values.slice()
          )
        );
      }
    }
  }

  return new THREE.AnimationClip(name, src.duration, tracks);
}

let cachedClips: Record<AnimName, THREE.AnimationClip> | null = null;
let loadPromise: Promise<Record<AnimName, THREE.AnimationClip>> | null = null;

export function preloadMixamoClips(): Promise<Record<AnimName, THREE.AnimationClip>> {
  if (cachedClips) return Promise.resolve(cachedClips);
  if (loadPromise) return loadPromise;

  const loader = new FBXLoader();
  const entries = Object.entries(ANIM_URLS) as [AnimName, string][];

  loadPromise = Promise.all(
    entries.map(
      ([name, url]) =>
        new Promise<[AnimName, THREE.AnimationClip]>((resolve, reject) => {
          loader.load(
            url,
            (fbx) => {
              const rawClip = fbx.animations[0];
              if (!rawClip) {
                resolve([name, new THREE.AnimationClip(name, 1, [])]);
                return;
              }
              resolve([name, retargetMixamoClip(rawClip, name)]);
            },
            undefined,
            (err) => reject(err)
          );
        })
    )
  ).then((pairs) => {
    const map = {} as Record<AnimName, THREE.AnimationClip>;
    for (const [k, v] of pairs) {
      map[k] = v;
    }
    cachedClips = map;
    return map;
  });

  return loadPromise;
}

// React Suspense-compatible hook for consuming preloaded Mixamo mocap clips
export function useMixamoClips(): Record<AnimName, THREE.AnimationClip> {
  if (cachedClips) return cachedClips;
  throw preloadMixamoClips();
}

// Kick off background download immediately at module import
preloadMixamoClips().catch(() => {});
