import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Billboard } from '@react-three/drei';

interface PlayerNameTagProps {
  name: string;
  yOffset?: number;
  isLocal?: boolean;
  isLeader?: boolean;
  score?: number;
  accent?: string;
}

/**
 * High-FPS 60fps Mobile-Friendly 3D Billboard Nameplate (zero DOM <Html> reflow overhead).
 * Renders a crisp dark translucent pill with player nickname, optional gold crown, and score badge.
 */
export const PlayerNameTag: React.FC<PlayerNameTagProps> = ({
  name,
  yOffset = 2.15,
  isLocal = false,
  isLeader = false,
  score,
  accent,
}) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 112);

    const displayText = `${isLeader ? '👑 ' : isLocal ? '★ ' : ''}${name}${typeof score === 'number' ? ` · ${score}` : ''}`;
    ctx.font = isLocal ? '900 42px "Barlow Condensed", "Segoe UI", sans-serif' : '800 36px "Barlow Condensed", "Segoe UI", sans-serif';
    const textW = Math.min(468, Math.ceil(ctx.measureText(displayText).width) + 64);
    const pillX = (512 - textW) / 2;
    const pillY = 14;
    const pillH = 82;
    const r = 18;

    // Crisp opaque game nameplate (extra thick highlighted outline for Local Player!)
    ctx.beginPath();
    ctx.moveTo(pillX + r, pillY);
    ctx.lineTo(pillX + textW - r, pillY);
    ctx.quadraticCurveTo(pillX + textW, pillY, pillX + textW, pillY + r);
    ctx.lineTo(pillX + textW, pillY + pillH - r);
    ctx.quadraticCurveTo(pillX + textW, pillY + pillH, pillX + textW - r, pillY + pillH);
    ctx.lineTo(pillX + r, pillY + pillH);
    ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillH - r);
    ctx.lineTo(pillX, pillY + r);
    ctx.quadraticCurveTo(pillX, pillY, pillX + r, pillY);
    ctx.closePath();

    ctx.fillStyle = isLocal ? '#111318' : 'rgba(17, 19, 24, 0.88)';
    ctx.fill();

    ctx.lineWidth = isLocal ? 10 : isLeader ? 6 : 3.5;
    ctx.strokeStyle = isLocal ? '#facc15' : isLeader ? '#f59e0b' : accent || 'rgba(255,255,255,0.42)';
    ctx.stroke();

    // Crisp high-contrast label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isLocal ? '#fef08a' : isLeader ? '#fde047' : '#f8fafc';
    ctx.fillText(displayText, 256, pillY + pillH / 2 + 2, textW - 28);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, [name, isLocal, isLeader, score, accent]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <Billboard follow position={[0, yOffset, 0]}>
      <mesh>
        <planeGeometry args={[1.65, 0.36]} />
        <meshStandardMaterial
          map={texture}
          transparent
          roughness={0.5}
          emissive="#ffffff"
          emissiveMap={texture}
          emissiveIntensity={0.55}
          depthWrite={false}
        />
      </mesh>
    </Billboard>
  );
};
