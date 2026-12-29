import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGameStore } from '../store/gameStore';
import { getMapBounds } from './mapData';
import { audioManager } from '../audio/AudioManager';

const _posPt = new THREE.Vector3();
const _lookPt = new THREE.Vector3();

// Silky sine ease-in-out — zero sudden acceleration spikes or dizzying whip-pans
function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

/**
 * Cinema-Grade Unidirectional 5-Second Establishing Camera Glide:
 * - Uses arc-length parameterized getPointAt(u) on gentle, single-direction crane arcs
 *   (max ~35-45 deg sweep — ZERO 360° spinning, ZERO whip-pan, ZERO fight with gameplay controllers!)
 * - Lands smoothly on the EXACT gameplay camera position & look target of every mode so the
 *   handoff at t = 0 is completely seamless.
 */
export const IntroCameraDirector: React.FC = () => {
  const { camera } = useThree();
  const phase = useGameStore((s) => s.phase);
  const partyMode = useGameStore((s) => s.partyMode);
  const selectedMap = useGameStore((s) => s.selectedMap);
  const role = useGameStore((s) => s.role);

  const whooshPlayedRef = useRef(false);
  const riserPlayedRef = useRef(false);
  const lastCountRef = useRef(4);
  const initializedRef = useRef(false);
  const smoothPosRef = useRef(new THREE.Vector3());
  const smoothLookRef = useRef(new THREE.Vector3());

  useEffect(() => {
    if (phase === 'intro') {
      whooshPlayedRef.current = false;
      riserPlayedRef.current = false;
      lastCountRef.current = 4;
      initializedRef.current = false;
    }
  }, [phase]);

  const { posCurve, lookCurve } = useMemo(() => {
    if (partyMode === 'sumo') {
      // Local fighter spawns at (0, 0, 5.4) facing center (0, 0, 0) along -Z.
      // New Sumo TPS gameplay camera starts right behind fighter at (0, 3.65, 11.45) looking at (0, 1.55, 4.4).
      // Gentle unidirectional crane descent from elevated left-front stadium view -> smoothly behind fighter!
      return {
        posCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-6.8, 8.6, 15.8),
            new THREE.Vector3(-4.2, 6.8, 14.4),
            new THREE.Vector3(-1.6, 4.9, 12.8),
            new THREE.Vector3(0.0, 3.65, 11.45),
          ],
          false,
          'centripetal'
        ),
        lookCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(0, 1.4, -1.0),
            new THREE.Vector3(0, 1.45, 0.8),
            new THREE.Vector3(0, 1.5, 2.8),
            new THREE.Vector3(0, 1.55, 4.4),
          ],
          false,
          'centripetal'
        ),
      };
    }

    if (partyMode === 'colorDrop') {
      // Single calm crane pull-back from bright studio establishing shot -> exact broadcast view [0, 12.6, 14.4]
      return {
        posCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(4.5, 7.2, 11.8),
            new THREE.Vector3(2.8, 9.6, 13.0),
            new THREE.Vector3(1.1, 11.4, 13.9),
            new THREE.Vector3(0.0, 12.6, 14.4),
          ],
          false,
          'centripetal'
        ),
        lookCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(0, 2.0, -4.0),
            new THREE.Vector3(0, 1.3, -2.5),
            new THREE.Vector3(0, 0.7, -1.4),
            new THREE.Vector3(0, 0.35, -0.8),
          ],
          false,
          'centripetal'
        ),
      };
    }

    if (partyMode === 'crown') {
      // Sweeping sunlit 3-tier Citadel crane descent showcasing Sky-Bridges, Watchtowers, & Throne -> behind player at (0, 3.85, 16.0)!
      return {
        posCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-9.0, 12.2, 16.5),
            new THREE.Vector3(-5.5, 9.2, 16.4),
            new THREE.Vector3(-2.2, 6.0, 16.2),
            new THREE.Vector3(0.0, 3.85, 16.0),
          ],
          false,
          'centripetal'
        ),
        lookCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(0, 3.6, -2.0),
            new THREE.Vector3(0, 2.8, 2.0),
            new THREE.Vector3(0, 2.0, 6.2),
            new THREE.Vector3(0, 1.6, 9.4),
          ],
          false,
          'centripetal'
        ),
      };
    }

    // Sniper Mode (all 5 maps): calm single-direction crane glide straight into Runner TPS shoulder or Sniper perch!
    const b = getMapBounds(selectedMap);
    const sz = b.runnerSpawnZ;
    const isSniper = role === 'sniper';

    if (isSniper) {
      const tx = b.sniperTowerPos[0];
      const ty = b.sniperTowerPos[1];
      const tz = b.sniperTowerPos[2] + 0.65;
      // Forward gaze matching SniperController's default (yaw=0, pitch=-0.26, looking along +Z)
      const endLook = new THREE.Vector3(tx, ty - 26 * Math.sin(0.26), tz + 26 * Math.cos(0.26));
      return {
        posCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(tx + 6.5, ty + 2.8, tz + 18),
            new THREE.Vector3(tx + 3.8, ty + 1.8, tz + 10),
            new THREE.Vector3(tx + 1.2, ty + 0.6, tz + 3.5),
            new THREE.Vector3(tx, ty, tz),
          ],
          false,
          'centripetal'
        ),
        lookCurve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(0, 2.0, tz + 42),
            new THREE.Vector3(0, 2.0, tz + 34),
            new THREE.Vector3(tx, endLook.y + 0.5, endLook.z),
            endLook,
          ],
          false,
          'centripetal'
        ),
      };
    }

    // Runner Mode: gentle elevated establishing view of the corridor ahead -> glides smoothly behind Runner's shoulder!
    // Matches Ecctrl's camInitDis=-4.6, camInitDir={x:0.18, y:Math.PI}, camTargetPos.y=1.25 at (0, 1.15, sz)
    const endPos = new THREE.Vector3(0, 2.95, sz + 4.5);
    const endLook = new THREE.Vector3(0, 1.55, sz - 6.0);
    return {
      posCurve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(5.2, 6.2, sz - 6.0),
          new THREE.Vector3(3.6, 4.9, sz - 1.5),
          new THREE.Vector3(1.4, 3.7, sz + 2.2),
          endPos,
        ],
        false,
        'centripetal'
      ),
      lookCurve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 2.2, sz - 28),
          new THREE.Vector3(0, 1.9, sz - 20),
          new THREE.Vector3(0, 1.7, sz - 12),
          endLook,
        ],
        false,
        'centripetal'
      ),
    };
  }, [partyMode, selectedMap, role]);

  useFrame((_, rawDelta) => {
    const store = useGameStore.getState();
    if (store.phase !== 'intro') return;

    const dt = Math.min(rawDelta, 0.05);
    const elapsed = Math.max(0, 5.0 - store.introTimer);

    store.tickIntro(dt);

    // Choreographed Cinematic Intro Audio
    if (elapsed >= 0.08 && !whooshPlayedRef.current) {
      whooshPlayedRef.current = true;
      audioManager.playSfx('whoosh', 0.45, 0.88);
    }
    if (elapsed >= 1.55 && !riserPlayedRef.current) {
      riserPlayedRef.current = true;
      audioManager.playSfx('intro_riser', 0.48, 1.0, 0);
      audioManager.playVoiceEvent('intro');
    }
    if (elapsed >= 3.8) {
      const rem = Math.max(0, 5.0 - elapsed);
      const step = Math.ceil(rem * 2.5); // 3, 2, 1
      if (step < lastCountRef.current && step >= 1) {
        lastCountRef.current = step;
        audioManager.playSfx('countdown_tick', 0.65, 0.95 + (3 - step) * 0.12, 0);
      }
    }
    if (store.introTimer - dt <= 0) {
      audioManager.playVoiceEvent('countdown', 'countdown_go');
    }

    // Arc-length parameterized evaluation for 100% uniform, silky-smooth cinematic speed
    const u = easeInOutSine(Math.min(1, elapsed / 5.0));
    posCurve.getPointAt(u, _posPt);
    lookCurve.getPointAt(u, _lookPt);

    if (!initializedRef.current) {
      initializedRef.current = true;
      smoothPosRef.current.copy(_posPt);
      smoothLookRef.current.copy(_lookPt);
      const persp = camera as THREE.PerspectiveCamera;
      if (persp.fov && Math.abs(persp.fov - 62) > 0.5) {
        persp.fov = 62;
        persp.updateProjectionMatrix();
      }
    } else {
      const damp = 1 - Math.exp(-7.5 * dt);
      smoothPosRef.current.lerp(_posPt, damp);
      smoothLookRef.current.lerp(_lookPt, damp);
    }

    camera.position.copy(smoothPosRef.current);
    camera.lookAt(smoothLookRef.current);
  });

  return null;
};
