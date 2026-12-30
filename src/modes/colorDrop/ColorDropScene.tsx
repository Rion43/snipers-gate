import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { useGameStore } from '../../store/gameStore';
import {
  COLOR_IDS,
  DropPlayer,
  GRID_SIZE,
  GridTile,
  SYMBOL_IDS,
  TILE_COLORS,
  TILE_SPACING,
  TileColorId,
  TileSymbolId,
  useColorDropStore,
  WaveTarget,
} from './colorDropStore';
import { inputState } from '../../controls/inputState';
import { audioManager } from '../../audio/AudioManager';
import { emitParticleBurst, emitTrailParticle } from '../../game/ParticleSystem';
import { PartyHumanAvatar } from '../PartyHumanAvatar';
import { socketClient } from '../../net/socketClient';
import { MODEL_PATHS, NormalizedModel } from '../../game/ModelAsset';
import { haptics } from '../../controls/haptics';

export const colorDropInputs = {
  punchRequested: false,
  abilityRequested: false,
};

function drawSymbolPath(ctx: CanvasRenderingContext2D, sym: TileSymbolId, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(4, r * 0.12);

  if (sym === 'square') {
    ctx.beginPath();
    ctx.rect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
    ctx.fill();
    ctx.stroke();
  } else if (sym === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (sym === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(r * 0.85, r * 0.72);
    ctx.lineTo(-r * 0.85, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sym === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.88 : r * 0.4;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sym === 'banana') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0.25 * Math.PI, 1.18 * Math.PI);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.15, Math.cos(0.25 * Math.PI) * r * 0.82, Math.sin(0.25 * Math.PI) * r * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // orange_fruit
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(r * 0.22, -r * 0.66, r * 0.28, r * 0.14, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Pre-cached 36 Color x Symbol tile textures (zero runtime canvas allocations!)
function buildTileTextureAtlas(): Map<string, THREE.CanvasTexture> {
  const map = new Map<string, THREE.CanvasTexture>();
  for (const col of COLOR_IDS) {
    for (const sym of SYMBOL_IDS) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = TILE_COLORS[col].hex;
      ctx.fillRect(0, 0, 256, 256);
      // Beveled studio tile border
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 242, 242);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, 220, 220);

      drawSymbolPath(ctx, sym, 128, 128, 72);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      map.set(`${col}_${sym}`, tex);
    }
  }
  return map;
}

// Giant Back-Wall LED Jumbotron Screen (reuses ONE persistent 1024x512 canvas — ZERO per-frame GPU texture allocations!)
function JumbotronScreen({ target, timeLeft, duration }: { target: WaveTarget; timeLeft: number; duration: number }) {
  const tenth = Math.floor(timeLeft * 10);

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 512);

    // Glowing border
    ctx.strokeStyle = target.accent;
    ctx.lineWidth = 18;
    ctx.strokeRect(10, 10, 1004, 492);

    // Header
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 40px "Rubik", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(target.kind === 'color' ? 'HEDEF RENK' : 'HEDEF SEMBOL', 512, 74);

    // Big Target Swatch or Crisp Symbol Icon
    if (target.kind === 'color' && target.colorId) {
      ctx.fillStyle = TILE_COLORS[target.colorId].hex;
      ctx.fillRect(352, 102, 320, 165);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.strokeRect(352, 102, 320, 165);
    } else if (target.symbolId) {
      drawSymbolPath(ctx, target.symbolId, 512, 186, 86);
    }

    // Target Name
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 90px "Rubik", "Impact", sans-serif';
    ctx.fillText(target.label, 512, 366);

    // Countdown Progress Bar
    const ratio = Math.max(0, Math.min(1, (tenth / 10) / Math.max(0.1, duration)));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(92, 412, 840, 46);
    ctx.fillStyle = ratio < 0.3 ? '#ef4444' : target.accent;
    ctx.fillRect(92, 412, 840 * ratio, 46);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Rubik", sans-serif';
    ctx.fillText(`${Math.max(0, tenth / 10).toFixed(1)}s`, 512, 446);

    texture.needsUpdate = true;
  }, [canvas, texture, target, tenth, duration]);

  // Prevent GPU VRAM leak on unmount
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={[0, 4.8, -10.8]} rotation={[-0.36, 0, 0]}>
      {/* Metallic LED Display Housing tilted cleanly toward Broadcast Camera */}
      <mesh castShadow>
        <boxGeometry args={[14.8, 6.2, 0.7]} />
        <meshStandardMaterial color="#111827" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.42]}>
        <planeGeometry args={[14.0, 5.6]} />
        <meshStandardMaterial
          color="#ffffff"
          map={texture}
          emissive="#ffffff"
          emissiveMap={texture}
          emissiveIntensity={1.15}
          roughness={0.2}
          fog={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

const _cdCamPos = new THREE.Vector3(0, 12.6, 14.4);

const DropCharacterMesh: React.FC<{ player: DropPlayer; isLeader: boolean }> = ({ player, isLeader }) => {
  const now = performance.now();
  return (
    <PartyHumanAvatar
      characterId={player.characterId}
      name={player.name}
      isLocal={player.isLocal}
      isLeader={isLeader}
      score={player.score}
      x={player.x}
      y={player.y}
      z={player.z}
      yaw={player.yaw}
      speed={Math.hypot(player.vx, player.vz)}
      alive={player.alive}
      tintColor={player.color}
      punchUntil={player.punchUntil}
      isAntiPush={player.antiPushUntil > now}
      isGlitched={player.glitchedUntil > now}
      isPowerGlove={player.powerShoveArmed}
      showBoxingGloves={false}
      showOverheadPointer={true}
    />
  );
};

export const ColorDropScene: React.FC = () => {
  const { camera, gl } = useThree();
  const phase = useGameStore((s) => s.phase);
  const totalRounds = useGameStore((s) => s.totalRounds);
  const playerName = useGameStore((s) => s.playerName);
  const customization = useGameStore((s) => s.customization);
  const quality = useGameStore((s) => s.settings.quality);
  const matchId = useGameStore((s) => s.matchId);

  const tiles = useColorDropStore((s) => s.tiles);
  const players = useColorDropStore((s) => s.players);
  const target = useColorDropStore((s) => s.target);
  const waveTimeLeft = useColorDropStore((s) => s.waveTimeLeft);
  const waveDuration = useColorDropStore((s) => s.waveDuration);

  const atlas = useMemo(() => buildTileTextureAtlas(), []);
  useEffect(() => () => atlas.forEach((t) => t.dispose()), [atlas]);

  const keysRef = useRef<Record<string, boolean>>({});
  const trailTimerRef = useRef(0);
  const lastRiseBandRef = useRef(-1);
  const lastRoundCountSecRef = useRef(0);
  const netSyncRef = useRef(0);

  // Multiplayer Guest: receive Host-authoritative 20Hz Color Drop snapshots
  useEffect(() => {
    return socketClient.onPartySnapshot((payload) => {
      if (payload.mode !== 'colorDrop') return;
      const g = useGameStore.getState();
      if (g.mode !== 'multiplayer' || g.isHost) return;
      const myId = socketClient.getSocketId();
      const d = payload.data as {
        tiles?: GridTile[];
        players?: DropPlayer[];
        target?: WaveTarget;
        wave?: number;
        wavePhase?: ReturnType<typeof useColorDropStore.getState>['wavePhase'];
        waveTimeLeft?: number;
        waveDuration?: number;
        round?: number;
        roundPauseUntil?: number;
        roundCountdownUntil?: number;
        matchFinished?: boolean;
      };
      if (!d.players) return;
      const mapped = d.players.map((p) => ({
        ...p,
        isLocal: p.id === myId,
        isRemoteHuman: p.id !== myId && !p.id.startsWith('cd-bot-'),
      }));
      useColorDropStore.setState({
        tiles: d.tiles ?? useColorDropStore.getState().tiles,
        players: mapped,
        target: d.target ?? useColorDropStore.getState().target,
        wave: d.wave ?? useColorDropStore.getState().wave,
        wavePhase: d.wavePhase ?? useColorDropStore.getState().wavePhase,
        waveTimeLeft: d.waveTimeLeft ?? useColorDropStore.getState().waveTimeLeft,
        waveDuration: d.waveDuration ?? useColorDropStore.getState().waveDuration,
        round: d.round ?? useColorDropStore.getState().round,
        roundPauseUntil: d.roundPauseUntil ?? 0,
        roundCountdownUntil: d.roundCountdownUntil ?? 0,
        matchFinished: Boolean(d.matchFinished),
      });
      if (d.matchFinished && useGameStore.getState().phase === 'playing') {
        useGameStore.setState({ phase: 'ended' });
      }
    });
  }, []);

  useEffect(() => {
    useColorDropStore.getState().initMatch(playerName, customization.color, totalRounds);
    lastRiseBandRef.current = -1;
    lastRoundCountSecRef.current = 0;
    if (useGameStore.getState().phase === 'playing') {
      camera.position.copy(_cdCamPos);
      camera.lookAt(0, 0.35, -0.8);
    }
  }, [matchId, playerName, customization.color, totalRounds, camera]);

  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (useGameStore.getState().phase !== 'playing') return;
      if (e.code === 'Space') e.preventDefault();
      if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyJ') colorDropInputs.punchRequested = true;
      if (e.code === 'KeyE' || e.code === 'KeyV' || e.code === 'KeyQ') colorDropInputs.abilityRequested = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && useGameStore.getState().phase === 'playing') {
        colorDropInputs.punchRequested = true;
      }
    };
    const onBlur = () => {
      keysRef.current = {};
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('mousedown', onMouseDown);
    };
  }, [gl.domElement]);

  const isTileSafe = (t: GridTile, tgt: WaveTarget) =>
    t.locked || (tgt.kind === 'color' ? t.colorId === tgt.colorId : t.symbolId === tgt.symbolId);

  const findTileUnder = (x: number, z: number, list: GridTile[]): GridTile | null => {
    const halfSpan = (GRID_SIZE * TILE_SPACING) / 2;
    if (Math.abs(x) > halfSpan || Math.abs(z) > halfSpan) return null;
    const col = Math.floor((x + halfSpan) / TILE_SPACING);
    const row = Math.floor((z + halfSpan) / TILE_SPACING);
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) return null;
    return list[row * GRID_SIZE + col] || null;
  };

  useFrame((_, rawDelta) => {
    const game = useGameStore.getState();
    const cd = useColorDropStore.getState();
    const dt = Math.min(rawDelta, 0.05);
    const now = performance.now();

    // Tight, punchy close-up mobile follow camera so your character & surrounding tiles are HUGE & crystal-clear!
    if (game.phase === 'playing') {
      const localCamP = cd.players.find((p) => p.isLocal && p.alive);
      const damp = 1 - Math.exp(-7.5 * dt);
      if (localCamP) {
        _cdCamPos.set(localCamP.x * 0.68, 6.2, localCamP.z + 6.9);
        camera.position.lerp(_cdCamPos, damp);
        camera.lookAt(localCamP.x * 0.85, 0.5, localCamP.z - 1.35);
      } else {
        _cdCamPos.set(0, 10.2, 11.8);
        camera.position.lerp(_cdCamPos, damp * 0.6);
        camera.lookAt(0, 0.35, -0.6);
      }
    }

    if (game.phase !== 'playing' || cd.matchFinished) {
      colorDropInputs.punchRequested = false;
      colorDropInputs.abilityRequested = false;
      return;
    }

    // Multiplayer Guest Path: send local joystick/WASD + shove/ability inputs at 20Hz!
    if (game.mode === 'multiplayer' && !game.isHost) {
      let mx = inputState.moveX;
      let my = inputState.moveY;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) mx -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) mx += 1;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) my += 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) my -= 1;
      const hasAction = colorDropInputs.punchRequested || colorDropInputs.abilityRequested;
      netSyncRef.current += dt;
      if (hasAction || netSyncRef.current >= 0.05) {
        netSyncRef.current = 0;
        socketClient.sendPartyInput({
          moveX: mx,
          moveY: my,
          camYaw: 0,
          punch: colorDropInputs.punchRequested,
          dash: false,
          jump: false,
          ability: colorDropInputs.abilityRequested,
        });
        colorDropInputs.punchRequested = false;
        colorDropInputs.abilityRequested = false;
      }
      return;
    }

    // Between-round pause
    if (cd.roundPauseUntil > 0) {
      colorDropInputs.punchRequested = false;
      colorDropInputs.abilityRequested = false;
      if (now >= cd.roundPauseUntil) {
        if (cd.round >= cd.totalRounds) {
          useColorDropStore.setState({ matchFinished: true, roundPauseUntil: 0 });
          useGameStore.setState({ phase: 'ended' });
          if (game.mode === 'multiplayer' && game.isHost) {
            socketClient.sendPartySnapshot('colorDrop', {
              players: cd.players,
              tiles: cd.tiles,
              target: cd.target,
              wave: cd.wave,
              wavePhase: cd.wavePhase,
              waveTimeLeft: cd.waveTimeLeft,
              round: cd.round,
              totalRounds: cd.totalRounds,
              roundPauseUntil: 0,
              roundCountdownUntil: 0,
              matchFinished: true,
            });
          }
          audioManager.playVoiceEvent('victory', 'victory');
          emitParticleBurst([0, 3, 0], 'confetti');
        } else {
          cd.startNextRound();
          lastRiseBandRef.current = -1;
          lastRoundCountSecRef.current = 4;
          audioManager.playSfx('intro_riser', 0.55);
        }
      }
      return;
    }

    // Helper: Spring easeOutBack for juicy tile rise!
    const easeOutBack = (u: number) => {
      const c1 = 1.45;
      const c3 = c1 + 1;
      const x = u - 1;
      return 1 + c3 * x * x * x + c1 * x * x;
    };

    const stepCascadingRise = (tilesList: GridTile[], elapsed: number) => {
      const bandNow = Math.min(10, Math.floor(elapsed / 0.055));
      if (bandNow > lastRiseBandRef.current && bandNow >= 0) {
        lastRiseBandRef.current = bandNow;
        // Ascending musical pop arpeggio across the 11 diagonal bands!
        audioManager.playSfx('pop', 0.44 + bandNow * 0.012, 0.78 + bandNow * 0.075, 0);
      }
      for (const t of tilesList) {
        const band = t.row + t.col;
        const localT = (elapsed - band * 0.055) / 0.36;
        if (localT <= 0) {
          t.fallY = t.wasFallen ? -4.2 : 0;
        } else if (localT >= 1) {
          t.fallY = 0;
          t.state = 'solid';
        } else if (t.wasFallen) {
          t.fallY = -4.2 * (1 - easeOutBack(localT));
        } else {
          // Gentle wave ripple on tiles that were already solid!
          t.fallY = Math.sin(localT * Math.PI) * 0.22;
        }
      }
    };

    // 3-Second New Round Countdown Phase (Round 2 / Round 3 — tiles cascade up while 3-2-1 counts!)
    if (cd.roundCountdownUntil > 0) {
      const remMs = cd.roundCountdownUntil - now;
      colorDropInputs.punchRequested = false;
      colorDropInputs.abilityRequested = false;

      const nextTilesRise = cd.tiles.map((t) => ({ ...t }));
      const nextRiseElapsed = cd.riseElapsed + dt;
      if (cd.wavePhase === 'rising') {
        stepCascadingRise(nextTilesRise, nextRiseElapsed);
      }

      if (remMs > 0) {
        const sec = Math.ceil(remMs / 1000);
        if (sec !== lastRoundCountSecRef.current) {
          lastRoundCountSecRef.current = sec;
          audioManager.playSfx('countdown_tick', 0.68, 0.94 + (3 - sec) * 0.1);
        }
        useColorDropStore.setState({
          tiles: nextTilesRise,
          riseElapsed: nextRiseElapsed,
          wavePhase: nextRiseElapsed >= 0.98 ? 'running' : cd.wavePhase,
        });
        return;
      } else {
        lastRoundCountSecRef.current = 0;
        for (const t of nextTilesRise) {
          t.fallY = 0;
          t.state = 'solid';
        }
        audioManager.playSfx('countdown_go', 0.84);
        useColorDropStore.setState({
          tiles: nextTilesRise,
          wavePhase: 'running',
          roundCountdownUntil: 0,
          riseElapsed: 0,
        });
        return;
      }
    }

    const nextTiles = cd.tiles.map((t) => ({ ...t }));
    const nextPlayers = cd.players.map((p) => ({ ...p }));
    let nextWavePhase = cd.wavePhase;
    let nextWaveTime = cd.waveTimeLeft;
    let nextPhaseTimer = cd.phaseTimer;
    let nextRiseElapsed = cd.riseElapsed;
    let nextAbCd = Math.max(0, cd.abilityCooldown - dt);
    let nextPunchCd = Math.max(0, cd.punchCooldown - dt);

    // Wave State Machine: rising (0.98s diagonal cascade!) -> running -> shaking (0.55s) -> dropped (2.2s) -> next wave
    if (nextWavePhase === 'rising') {
      nextRiseElapsed += dt;
      stepCascadingRise(nextTiles, nextRiseElapsed);
      if (nextRiseElapsed >= 0.98) {
        nextWavePhase = 'running';
        nextRiseElapsed = 0;
        lastRiseBandRef.current = -1;
        for (const t of nextTiles) {
          t.fallY = 0;
          t.state = 'solid';
        }
        audioManager.playSfx('ability_ready', 0.52, 1.15);
      }
    } else if (nextWavePhase === 'running') {
      nextWaveTime = Math.max(0, nextWaveTime - dt);
      if (nextWaveTime <= 0) {
        nextWavePhase = 'shaking';
        nextPhaseTimer = 0.55;
        for (const t of nextTiles) {
          if (!isTileSafe(t, cd.target)) t.state = 'shaking';
        }
      }
    } else if (nextWavePhase === 'shaking') {
      nextPhaseTimer -= dt;
      if (nextPhaseTimer <= 0) {
        nextWavePhase = 'dropped';
        nextPhaseTimer = 2.15;
        audioManager.playVoiceEvent('color_drop', 'tile_drop');
        for (const t of nextTiles) {
          if (!isTileSafe(t, cd.target)) {
            t.state = 'falling';
            t.fallVy = -1.8 - Math.random() * 1.4;
            t.tiltVx = (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.5);
            t.tiltVz = (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.5);
          }
        }
        emitParticleBurst([0, 0.2, 0], 'drop');
      }
    } else if (nextWavePhase === 'dropped') {
      for (const t of nextTiles) {
        if (t.state === 'falling' && t.fallY > -10.5) {
          // Realistic gravity acceleration (38 m/s²) + smooth tumble!
          t.fallVy -= 38.0 * dt;
          t.fallY += t.fallVy * dt;
          t.tiltX = THREE.MathUtils.clamp(t.tiltX + t.tiltVx * dt, -1.35, 1.35);
          t.tiltZ = THREE.MathUtils.clamp(t.tiltZ + t.tiltVz * dt, -1.35, 1.35);
        }
      }
      nextPhaseTimer -= dt;
      if (nextPhaseTimer <= 0) {
        const aliveNow = nextPlayers.filter((p) => p.alive);
        for (const p of aliveNow) p.score += 50;
        if (aliveNow.length <= 1) {
          if (aliveNow.length === 1) {
            aliveNow[0].score += 150;
            aliveNow[0].wins += 1;
            cd.setBanner(`RAUND KAZANANI: ${aliveNow[0].name}! (+150)`, '#22c55e', 2500);
            emitParticleBurst([aliveNow[0].x, 1.5, aliveNow[0].z], 'confetti');
            audioManager.playSfx('confetti', 0.8);
          } else {
            cd.setBanner('HERKES DÜŞTÜ!', '#ef4444', 2200);
          }
          useColorDropStore.setState({
            players: nextPlayers,
            tiles: nextTiles,
            roundPauseUntil: now + 2500,
          });
          return;
        }
        const eliminated = Math.max(0, cd.aliveAtWaveStart - aliveNow.length);
        lastRiseBandRef.current = -1;
        useColorDropStore.setState({ players: nextPlayers, tiles: nextTiles });
        cd.beginNextWave(eliminated);
        return;
      }
    }

    // Controlled Short-Range Shove (~1.0-1.5 tiles, with Anti-Push recoil bounce!)
    const doShove = (attacker: DropPlayer) => {
      attacker.punchUntil = now + 220;
      const isPower = attacker.powerShoveArmed;
      const shoveForce = isPower ? 15.0 : 9.8;
      let hit = false;
      for (const targetP of nextPlayers) {
        if (targetP.id === attacker.id || !targetP.alive) continue;
        const dx = targetP.x - attacker.x;
        const dz = targetP.z - attacker.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.65 && d > 0.01) {
          const nx = dx / d;
          const nz = dz / d;
          if (targetP.antiPushUntil > now) {
            // Anti-Push counterplay: recoil-bounce the shover back!
            attacker.vx = -nx * 7.5;
            attacker.vz = -nz * 7.5;
            attacker.shovedUntil = now + 260;
            attacker.hitFlashUntil = now + 180;
            emitParticleBurst([targetP.x, targetP.y + 1.0, targetP.z], 'shockwave');
            audioManager.playSfx('slam', 0.65, 1.35);
            continue;
          }
          targetP.vx = nx * shoveForce;
          targetP.vz = nz * shoveForce;
          targetP.vy = Math.max(targetP.vy, isPower ? 3.2 : 1.8);
          targetP.shovedUntil = now + (isPower ? 420 : 320);
          targetP.hitFlashUntil = now + 220;
          hit = true;
          emitParticleBurst([targetP.x, targetP.y + 0.9, targetP.z], 'punch');
        }
      }
      if (hit && isPower) attacker.powerShoveArmed = false;
      if (hit) {
        audioManager.playSfx('punch', 0.78, isPower ? 0.85 : 1.12);
        if (attacker.isLocal) haptics.sniperShot();
      } else {
        audioManager.playSfx('whoosh', 0.35, 1.2);
      }
    };

    // Local Player Controls (locked 1:1 to Broadcast Camera!)
    const local = nextPlayers.find((p) => p.isLocal);
    if (local && local.alive) {
      let mx = inputState.moveX;
      let mz = -inputState.moveY;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) mx -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) mx += 1;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) mz -= 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) mz += 1;
      const len = Math.hypot(mx, mz);
      const speed = local.glitchedUntil > now ? 4.6 : 7.8;
      if (len > 0.08) {
        mx /= len;
        mz /= len;
        const accel = local.glitchedUntil > now ? 52 : 88;
        local.vx += mx * accel * dt;
        local.vz += mz * accel * dt;
        const ty = Math.atan2(mx, mz);
        const diff = Math.atan2(Math.sin(ty - local.yaw), Math.cos(ty - local.yaw));
        local.yaw += diff * (1 - Math.exp(-15 * dt));

        if (game.customization.trail !== 'none') {
          trailTimerRef.current += dt;
          if (trailTimerRef.current > 0.065) {
            trailTimerRef.current = 0;
            emitTrailParticle([local.x, local.y, local.z], game.customization.trail);
          }
        }
      }
      const curSpd = Math.hypot(local.vx, local.vz);
      // Exempt shoved / hop-dash players from walk speed clamping so impulses actually travel!
      if (curSpd > speed && local.shovedUntil < now && local.hopUntil < now) {
        const dmp = 1 - Math.exp(-9 * dt);
        local.vx = THREE.MathUtils.lerp(local.vx, (local.vx / curSpd) * speed, dmp);
        local.vz = THREE.MathUtils.lerp(local.vz, (local.vz / curSpd) * speed, dmp);
      }

      if (colorDropInputs.punchRequested && nextPunchCd <= 0) {
        colorDropInputs.punchRequested = false;
        nextPunchCd = 0.65;
        doShove(local);
      }
      if (colorDropInputs.abilityRequested && nextAbCd <= 0) {
        colorDropInputs.abilityRequested = false;
        const ab = cd.localAbility;
        nextAbCd = ab.cooldown;
        audioManager.playSfx('powerup', 0.8);
        if (ab.id === 'tile_lock') {
          const under = findTileUnder(local.x, local.z, nextTiles);
          if (under) {
            under.locked = true;
            under.state = 'solid';
            under.fallY = 0;
            cd.setBanner('ALTIN KİLİT! BU KARE DÜŞMEZ!', '#facc15', 1800);
          }
        } else if (ab.id === 'anti_push') {
          local.antiPushUntil = now + 4000;
          cd.setBanner('SARSILMAZ DURUŞ AKTİF! (4s)', '#38bdf8', 1800);
        } else if (ab.id === 'hop_dash') {
          local.vx = Math.sin(local.yaw) * 16.5;
          local.vz = Math.cos(local.yaw) * 16.5;
          local.vy = 5.4;
          local.hopUntil = now + 340;
          audioManager.playSfx('spring', 0.75);
          cd.setBanner('KISA SIÇRAMA!', '#22c55e', 1400);
        } else if (ab.id === 'power_shove') {
          local.powerShoveArmed = true;
          cd.setBanner('SÜPER İTME HAZIR!', '#ef4444', 1600);
        } else if (ab.id === 'glitch_pulse') {
          for (const p of nextPlayers) {
            if (!p.isLocal && p.alive) p.glitchedUntil = now + 1800;
          }
          cd.setBanner('RAKİPLER ŞAŞIRTILDI!', '#a855f7', 1600);
        }
      }
      colorDropInputs.punchRequested = false;
      colorDropInputs.abilityRequested = false;
    }

    // Host drives Remote Human players from Socket.io party:input!
    if (game.mode === 'multiplayer' && game.isHost) {
      for (const rp of nextPlayers) {
        if (!rp.isRemoteHuman || !rp.alive) continue;
        rp.aiPunchCd = Math.max(0, rp.aiPunchCd - dt);
        const inp = socketClient.consumeRemotePartyInput(rp.id);
        if (!inp) continue;
        const mx = inp.moveX;
        const mz = -inp.moveY;
        const len = Math.hypot(mx, mz);
        if (len > 0.08) {
          const nx = mx / len;
          const nz = mz / len;
          rp.yaw = Math.atan2(nx, nz);
          rp.vx += nx * 38 * dt;
          rp.vz += nz * 38 * dt;
          const sp = Math.hypot(rp.vx, rp.vz);
          if (sp > 7.8 && rp.shovedUntil < now) {
            rp.vx = (rp.vx / sp) * 7.8;
            rp.vz = (rp.vz / sp) * 7.8;
          }
        }
        if (inp.punch && rp.punchUntil < now) {
          doShove(rp);
        }
        if (inp.ability && rp.aiPunchCd <= 0 && rp.hopUntil < now && rp.y >= -0.2) {
          rp.aiPunchCd = 6.5;
          rp.hopUntil = now + 260;
          rp.vx = Math.sin(rp.yaw) * 14.5;
          rp.vz = Math.cos(rp.yaw) * 14.5;
          rp.vy = 5.2;
          audioManager.playSfx('spring', 0.55, 1.05);
        }
      }
    }

    // Smart AI Bots read Jumbotron target & race to nearest safe tile!
    const safeTiles = nextTiles.filter((t) => isTileSafe(t, cd.target));
    for (const bot of nextPlayers) {
      if (bot.isLocal || bot.isRemoteHuman || !bot.alive) continue;
      bot.aiPunchCd = Math.max(0, bot.aiPunchCd - dt);
      let bestTile = safeTiles[0];
      let bestDist = 999;
      for (const st of safeTiles) {
        const d = Math.hypot(st.x - bot.x, st.z - bot.z);
        if (d < bestDist) {
          bestDist = d;
          bestTile = st;
        }
      }
      if (bestTile) {
        const dx = bestTile.x - bot.x;
        const dz = bestTile.z - bot.z;
        const d = Math.hypot(dx, dz);
        const spd = bot.glitchedUntil > now ? 3.5 : 6.4;
        if (d > 0.35) {
          const ctrl = bot.shovedUntil > now ? 0.2 : 1.0;
          bot.vx += (dx / d) * 26 * ctrl * dt;
          bot.vz += (dz / d) * 26 * ctrl * dt;
          const s = Math.hypot(bot.vx, bot.vz);
          if (s > spd && bot.shovedUntil < now) {
            bot.vx = (bot.vx / s) * spd;
            bot.vz = (bot.vz / s) * spd;
          }
          bot.yaw = Math.atan2(dx, dz);
        } else if (bot.aiPunchCd <= 0 && nextWaveTime < 2.2) {
          bot.aiPunchCd = 1.6;
          doShove(bot);
        }
      }
    }

    // Integrate positions, check falling tiles, and eliminate fallen players
    const halfBound = (GRID_SIZE * TILE_SPACING) / 2 - 0.35;
    for (const p of nextPlayers) {
      if (!p.alive) continue;
      // State-aware drag: lower drag while shoved/hopping so shoves travel ~1.0-1.5 tiles cleanly!
      const dragRate = p.shovedUntil > now || p.hopUntil > now ? 4.2 : 10.2;
      const damp = Math.exp(-dragRate * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -halfBound, halfBound);
      p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, -halfBound, halfBound);

      const tile = findTileUnder(p.x, p.z, nextTiles);
      // During 'rising' wave transition, all tiles support players so nobody falls through rising slabs!
      const hasFloor =
        tile &&
        (nextWavePhase === 'rising' || (tile.state !== 'falling' && tile.fallY > -0.5));
      if (hasFloor && p.y >= -0.25) {
        p.vy -= 18 * dt;
        p.y += p.vy * dt;
        if (p.y < 0) {
          p.y = 0;
          p.vy = 0;
        }
      } else {
        p.vy -= 26 * dt;
        p.y += p.vy * dt;
        if (p.y < -6.0) {
          p.alive = false;
          audioManager.playSfx('fall_whistle', 0.7);
          cd.setBanner(`${p.name} AŞAĞI DÜŞTÜ!`, '#ef4444', 1400);
        }
      }
    }

    useColorDropStore.setState({
      tiles: nextTiles,
      players: nextPlayers,
      wavePhase: nextWavePhase,
      waveTimeLeft: nextWaveTime,
      phaseTimer: nextPhaseTimer,
      riseElapsed: nextRiseElapsed,
      abilityCooldown: nextAbCd,
      punchCooldown: nextPunchCd,
    });

    if (game.mode === 'multiplayer' && game.isHost) {
      netSyncRef.current += dt;
      if (netSyncRef.current >= 0.05) {
        netSyncRef.current = 0;
        const stNow = useColorDropStore.getState();
        socketClient.sendPartySnapshot('colorDrop', {
          tiles: stNow.tiles,
          players: stNow.players,
          target: stNow.target,
          wave: stNow.wave,
          wavePhase: stNow.wavePhase,
          waveTimeLeft: stNow.waveTimeLeft,
          waveDuration: stNow.waveDuration,
          round: stNow.round,
          roundPauseUntil: stNow.roundPauseUntil,
          roundCountdownUntil: stNow.roundCountdownUntil,
          matchFinished: stNow.matchFinished,
        });
      }
    }
  });

  const leaderId = useMemo(() => {
    let best: DropPlayer | null = null;
    for (const p of players) {
      if (!best || p.score > best.score) best = p;
    }
    return best && best.score > 0 ? best.id : null;
  }, [players]);

  const shadowSize = quality === 'high' ? 2048 : 1024;

  return (
    <group>
      <color attach="background" args={['#182234']} />
      <fog attach="fog" args={['#182234', 52, 130]} />

      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.6} color="#ffffff" scale={[20, 20, 1]} position={[0, 20, 0]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={0.9} color="#a855f7" scale={[12, 6, 1]} position={[-15, 8, 0]} />
        <Lightformer form="rect" intensity={0.9} color="#38bdf8" scale={[12, 6, 1]} position={[15, 8, 0]} />
      </Environment>

      <ambientLight intensity={0.42} color="#f8fafc" />
      <hemisphereLight args={['#dbeafe', '#1e293b', 0.55]} />
      <directionalLight
        position={[10, 24, 14]}
        intensity={1.55}
        color="#fffbeb"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      {/* Vibrant TV Game-Show Studio Walls, Neon Light Arches & Real CC0 Studio Props */}
      <mesh position={[0, 5.5, -12.4]} receiveShadow>
        <boxGeometry args={[28, 16, 1]} />
        <meshStandardMaterial color="#25324a" roughness={0.55} metalness={0.22} />
      </mesh>
      <mesh position={[-13.5, 5.5, 0]} receiveShadow>
        <boxGeometry args={[1, 16, 26]} />
        <meshStandardMaterial color="#1f2b40" roughness={0.6} metalness={0.18} />
      </mesh>
      <mesh position={[13.5, 5.5, 0]} receiveShadow>
        <boxGeometry args={[1, 16, 26]} />
        <meshStandardMaterial color="#1f2b40" roughness={0.6} metalness={0.18} />
      </mesh>

      {/* Glowing Studio Neon Frame Bars & Overhead Studio Light Arches */}
      {[-9, -3, 3, 9].map((zPos, i) => (
        <mesh key={`arch-${zPos}`} position={[0, 9.5, zPos]}>
          <torusGeometry args={[12.8, 0.16, 10, 40, Math.PI]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#38bdf8' : '#ec4899'}
            emissive={i % 2 === 0 ? '#0284c7' : '#db2777'}
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* Glowing Perimeter Frame around the 6x6 Grid Pit */}
      <mesh position={[0, -0.25, -8.5]}>
        <boxGeometry args={[17.4, 0.5, 0.5]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.25, 8.5]}>
        <boxGeometry args={[17.4, 0.5, 0.5]} />
        <meshStandardMaterial color="#ec4899" emissive="#db2777" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      {/* Real CC0 Studio Pillars, PA Speakers & Prize Trophy Flanking the Jumbotron */}
      <NormalizedModel url={MODEL_PATHS.arenaColumn} uniformHeight={11.5} tint="#475569" position={[-10.8, -1, -10.5]} />
      <NormalizedModel url={MODEL_PATHS.arenaColumn} uniformHeight={11.5} tint="#475569" position={[10.8, -1, -10.5]} />
      <NormalizedModel url={MODEL_PATHS.poolSpeaker} uniformHeight={4.2} tint="#1e293b" position={[-9.5, -0.5, -8.8]} rotation={[0, 0.4, 0]} />
      <NormalizedModel url={MODEL_PATHS.poolSpeaker} uniformHeight={4.2} tint="#1e293b" position={[9.5, -0.5, -8.8]} rotation={[0, -0.4, 0]} />
      <NormalizedModel url={MODEL_PATHS.arenaBanner} uniformHeight={5.0} tint="#a855f7" position={[-12.4, 5.2, -3]} rotation={[0, Math.PI / 2, 0]} />
      <NormalizedModel url={MODEL_PATHS.arenaBanner} uniformHeight={5.0} tint="#38bdf8" position={[12.4, 5.2, -3]} rotation={[0, -Math.PI / 2, 0]} />

      {/* Giant Back-Wall LED Jumbotron */}
      <JumbotronScreen target={target} timeLeft={waveTimeLeft} duration={waveDuration} />

      {/* 6x6 Interactive Color & Symbol Tiles (Vanish cleanly below y=-8.5, Cascade Rise with spring overshoot!) */}
      {tiles.map((t) => {
        // Hide fallen tiles completely once they drop past vanish threshold (zero bottom clutter!)
        if (t.state === 'falling' && t.fallY <= -8.5) return null;
        // Hide rising tiles until their diagonal wave band starts lifting them
        if (t.state === 'rising' && t.wasFallen && t.fallY <= -4.15) return null;

        const tex = atlas.get(`${t.colorId}_${t.symbolId}`);
        const shakeX = t.state === 'shaking' ? Math.sin(performance.now() * 0.08 + t.index) * 0.09 : 0;
        const shakeZ = t.state === 'shaking' ? Math.cos(performance.now() * 0.09 + t.index) * 0.09 : 0;

        // Smooth shrink & opacity fade during fall, juicy pop-in scale during rise!
        let scale = 1;
        let opacity = 1;
        if (t.state === 'falling' && t.fallY < -2.0) {
          const u = Math.min(1, (-2.0 - t.fallY) / 6.5);
          scale = Math.max(0.15, 1 - 0.85 * u * u);
          opacity = Math.max(0, 1 - u * u * u);
        } else if (t.state === 'rising' && t.wasFallen) {
          const u = Math.max(0, Math.min(1, (t.fallY + 4.2) / 4.2));
          scale = 0.65 + 0.35 * u;
          opacity = Math.min(1, u * 1.4);
        }

        return (
          <group
            key={t.index}
            position={[t.x + shakeX, t.fallY - 0.3, t.z + shakeZ]}
            rotation={[t.state === 'falling' ? t.tiltX : 0, 0, t.state === 'falling' ? t.tiltZ : 0]}
            scale={[scale, scale, scale]}
          >
            <mesh castShadow={opacity > 0.5} receiveShadow>
              <boxGeometry args={[TILE_SPACING - 0.14, 0.6, TILE_SPACING - 0.14]} />
              <meshStandardMaterial
                map={tex}
                roughness={0.34}
                metalness={0.12}
                transparent={opacity < 0.99}
                opacity={opacity}
                emissive={t.locked ? '#facc15' : t.state === 'shaking' ? '#ef4444' : '#000000'}
                emissiveIntensity={t.locked ? 0.55 : t.state === 'shaking' ? 0.35 : 0}
              />
            </mesh>
            {t.locked && (
              <mesh position={[0, 0.34, 0]}>
                <boxGeometry args={[TILE_SPACING - 0.06, 0.09, TILE_SPACING - 0.06]} />
                <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.6} toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Players (eliminated players vanish completely until the next round!) */}
      {(phase === 'intro' || phase === 'playing') &&
        players.filter((p) => p.alive).map((p) => <DropCharacterMesh key={p.id} player={p} isLeader={p.id === leaderId} />)}
    </group>
  );
};
