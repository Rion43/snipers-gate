import { create } from 'zustand';
import { CharacterId, useGameStore } from '../../store/gameStore';
import { socketClient } from '../../net/socketClient';

export type TileColorId = 'red' | 'blue' | 'yellow' | 'green' | 'purple' | 'orange';
export type TileSymbolId = 'square' | 'circle' | 'triangle' | 'banana' | 'orange_fruit' | 'star';
export type ColorDropAbilityId = 'tile_lock' | 'anti_push' | 'hop_dash' | 'power_shove' | 'glitch_pulse';

export const TILE_COLORS: Record<TileColorId, { hex: string; label: string }> = {
  red: { hex: '#ef4444', label: 'KIRMIZI' },
  blue: { hex: '#3b82f6', label: 'MAVİ' },
  yellow: { hex: '#facc15', label: 'SARI' },
  green: { hex: '#22c55e', label: 'YEŞİL' },
  purple: { hex: '#a855f7', label: 'MOR' },
  orange: { hex: '#f97316', label: 'TURUNCU' },
};

export const TILE_SYMBOLS: Record<TileSymbolId, { label: string }> = {
  square: { label: 'KARE' },
  circle: { label: 'YUVARLAK' },
  triangle: { label: 'ÜÇGEN' },
  banana: { label: 'MUZ' },
  orange_fruit: { label: 'PORTAKAL' },
  star: { label: 'YILDIZ' },
};

export const COLOR_IDS: TileColorId[] = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'];
export const SYMBOL_IDS: TileSymbolId[] = ['square', 'circle', 'triangle', 'banana', 'orange_fruit', 'star'];

export interface ColorDropAbilityDef {
  id: ColorDropAbilityId;
  name: string;
  shortLabel: string;
  description: string;
  cooldown: number;
  accent: string;
}

export const COLOR_DROP_ABILITIES: ColorDropAbilityDef[] = [
  {
    id: 'tile_lock',
    name: 'Altın Kilit',
    shortLabel: 'ALTIN KİLİT',
    description: 'Bastığın kareyi altınla kilitle: yanlış olsa bile bu tur düşmez!',
    cooldown: 20,
    accent: '#facc15',
  },
  {
    id: 'anti_push',
    name: 'Sarsılmaz Duruş',
    shortLabel: 'SARSILMAZ',
    description: '4 sn boyunca yumruk ve itme darbelerinden hiç etkilenme!',
    cooldown: 16,
    accent: '#38bdf8',
  },
  {
    id: 'hop_dash',
    name: 'Kısa Sıçrama',
    shortLabel: 'SIÇRA',
    description: 'Son saniyede 2 kare ileriye hızlıca zıpla ve yetiş!',
    cooldown: 14,
    accent: '#22c55e',
  },
  {
    id: 'power_shove',
    name: 'Süper İtme',
    shortLabel: 'SÜPER İTME',
    description: 'Sonraki yumruğun 1.8x daha güçlü iter!',
    cooldown: 18,
    accent: '#ef4444',
  },
  {
    id: 'glitch_pulse',
    name: 'Ekran Karıştırıcı',
    shortLabel: 'KARŞTIRICI',
    description: 'Rakipleri 1.5 sn yavaşlatıp şaşırt!',
    cooldown: 22,
    accent: '#a855f7',
  },
];

export interface GridTile {
  index: number;
  row: number;
  col: number;
  x: number;
  z: number;
  colorId: TileColorId;
  symbolId: TileSymbolId;
  state: 'solid' | 'shaking' | 'falling' | 'rising';
  fallY: number;
  fallVy: number;
  tiltX: number;
  tiltZ: number;
  tiltVx: number;
  tiltVz: number;
  wasFallen: boolean;
  locked: boolean;
}

export interface DropPlayer {
  id: string;
  name: string;
  characterId: CharacterId;
  isLocal: boolean;
  isRemoteHuman?: boolean;
  color: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  alive: boolean;
  score: number;
  wins: number;
  antiPushUntil: number;
  powerShoveArmed: boolean;
  glitchedUntil: number;
  punchUntil: number;
  shovedUntil: number;
  hopUntil: number;
  hitFlashUntil: number;
  aiTargetTile: number;
  aiPunchCd: number;
}

export type WavePhase = 'rising' | 'running' | 'shaking' | 'dropped' | 'resetting';

export interface WaveTarget {
  kind: 'color' | 'symbol';
  colorId?: TileColorId;
  symbolId?: TileSymbolId;
  label: string;
  accent: string;
}

export const GRID_SIZE = 6;
export const TILE_SPACING = 2.7;

export function tileCoordToWorld(row: number, col: number): [number, number] {
  const half = ((GRID_SIZE - 1) * TILE_SPACING) / 2;
  return [col * TILE_SPACING - half, row * TILE_SPACING - half];
}

function generateTiles(target: WaveTarget, safeQuota: number, startRising = false, prevTiles?: GridTile[]): GridTile[] {
  const tiles: GridTile[] = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const idx = row * GRID_SIZE + col;
      const [x, z] = tileCoordToWorld(row, col);
      const colorId = COLOR_IDS[Math.floor(Math.random() * COLOR_IDS.length)];
      const symbolId = SYMBOL_IDS[Math.floor(Math.random() * SYMBOL_IDS.length)];
      const prevWasFallen = prevTiles ? prevTiles[idx]?.state === 'falling' : true;
      const shouldRiseFromBelow = startRising && prevWasFallen;
      tiles.push({
        index: idx,
        row,
        col,
        x,
        z,
        colorId,
        symbolId,
        state: startRising ? 'rising' : 'solid',
        fallY: shouldRiseFromBelow ? -4.2 : 0,
        fallVy: 0,
        tiltX: 0,
        tiltZ: 0,
        tiltVx: 0,
        tiltVz: 0,
        wasFallen: prevWasFallen,
        locked: false,
      });
    }
  }

  // Guarantee exact reasonable count of matching safe tiles (scales down when speed-up triggers!)
  const matching = tiles.filter((t) =>
    target.kind === 'color' ? t.colorId === target.colorId : t.symbolId === target.symbolId
  );
  if (matching.length < safeQuota) {
    const others = tiles.filter((t) => !matching.includes(t));
    for (let i = 0; i < safeQuota - matching.length && others.length > 0; i++) {
      const pick = others.splice(Math.floor(Math.random() * others.length), 1)[0];
      if (target.kind === 'color' && target.colorId) pick.colorId = target.colorId;
      if (target.kind === 'symbol' && target.symbolId) pick.symbolId = target.symbolId;
    }
  } else if (matching.length > safeQuota + 2) {
    const excess = matching.length - (safeQuota + 2);
    for (let i = 0; i < excess; i++) {
      const t = matching[i];
      if (target.kind === 'color') {
        const alt = COLOR_IDS.filter((c) => c !== target.colorId);
        t.colorId = alt[Math.floor(Math.random() * alt.length)];
      } else {
        const alt = SYMBOL_IDS.filter((s) => s !== target.symbolId);
        t.symbolId = alt[Math.floor(Math.random() * alt.length)];
      }
    }
  }
  return tiles;
}

function pickWaveTarget(waveNum: number): WaveTarget {
  const isSymbol = waveNum % 2 === 0;
  if (!isSymbol) {
    const colorId = COLOR_IDS[Math.floor(Math.random() * COLOR_IDS.length)];
    return {
      kind: 'color',
      colorId,
      label: TILE_COLORS[colorId].label,
      accent: TILE_COLORS[colorId].hex,
    };
  }
  const symbolId = SYMBOL_IDS[Math.floor(Math.random() * SYMBOL_IDS.length)];
  return {
    kind: 'symbol',
    symbolId,
    label: TILE_SYMBOLS[symbolId].label,
    accent: '#facc15',
  };
}

const DROP_BOTS: { name: string; color: string; characterId: CharacterId }[] = [
  { name: 'MUZ-NINJA', color: '#fef9c3', characterId: 'claire' },
  { name: 'KARO-KAYA', color: '#fee2e2', characterId: 'boss' },
  { name: 'YILDIZ-ALP', color: '#dcfce7', characterId: 'vegas' },
  { name: 'BLOK-EFE', color: '#f3e8ff', characterId: 'claire' },
  { name: 'HIZLI-CAN', color: '#ffedd5', characterId: 'boss' },
];

function createPlayers(
  localName: string,
  localColor: string,
  prev?: Map<string, { score: number; wins: number }>
): DropPlayer[] {
  const gs = useGameStore.getState();
  const localChar = gs.selectedCharacter;
  const isMp = gs.mode === 'multiplayer' && gs.lobbyPlayers.length > 0;
  const myId = socketClient.getSocketId() || 'local';
  const mpColors = ['#ffffff', '#38bdf8', '#f472b6', '#4ade80', '#facc15', '#c084fc'];
  // Clean symmetrical exact tile-center spawns (local player ALWAYS clearly front-center!)
  const tileSpawns: [number, number][] = [
    [4, 2], // Slot 0
    [1, 1], // Slot 1
    [1, 4], // Slot 2
    [2, 2], // Slot 3
    [2, 3], // Slot 4
    [4, 3], // Slot 5
  ];
  const list: DropPlayer[] = [];
  for (let i = 0; i < 6; i++) {
    const mpPlayer = isMp && i < gs.lobbyPlayers.length ? gs.lobbyPlayers[i] : null;
    const isLocal = mpPlayer ? mpPlayer.id === myId : !isMp && i === 0;
    const isRemoteHuman = Boolean(mpPlayer && mpPlayer.id !== myId);
    const id = mpPlayer ? mpPlayer.id : isLocal ? 'local' : `cd-bot-${i}`;
    const p = prev?.get(id);
    const bot = DROP_BOTS[(i - 1 + DROP_BOTS.length) % DROP_BOTS.length];
    const [r, c] = tileSpawns[i];
    const [sx, sz] = tileCoordToWorld(r, c);
    list.push({
      id,
      name: mpPlayer ? mpPlayer.name : isLocal ? localName : bot.name,
      characterId: mpPlayer ? mpPlayer.characterId || (['boss', 'claire', 'vegas'] as const)[i % 3] : isLocal ? localChar : bot.characterId,
      isLocal,
      isRemoteHuman,
      color: isLocal ? localColor : mpPlayer ? mpColors[i % mpColors.length] : bot.color,
      x: sx,
      y: 0,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      alive: true,
      score: p?.score || 0,
      wins: p?.wins || 0,
      antiPushUntil: 0,
      powerShoveArmed: false,
      glitchedUntil: 0,
      punchUntil: 0,
      shovedUntil: 0,
      hopUntil: 0,
      hitFlashUntil: 0,
      aiTargetTile: -1,
      aiPunchCd: 1.5,
    });
  }
  return list;
}

interface ColorDropStore {
  round: number;
  totalRounds: number;
  wave: number;
  waveDuration: number;
  waveTimeLeft: number;
  wavePhase: WavePhase;
  phaseTimer: number;
  safeQuota: number;
  target: WaveTarget;
  tiles: GridTile[];
  players: DropPlayer[];
  aliveAtWaveStart: number;
  localAbility: ColorDropAbilityDef;
  abilityCooldown: number;
  punchCooldown: number;
  banner: { text: string; color: string; until: number } | null;
  roundPauseUntil: number;
  roundCountdownUntil: number;
  riseElapsed: number;
  matchFinished: boolean;

  initMatch: (localName: string, localColor: string, totalRounds: number) => void;
  startNextRound: () => void;
  beginNextWave: (eliminatedLastWave: number) => void;
  setBanner: (text: string, color?: string, durationMs?: number) => void;
}

export const useColorDropStore = create<ColorDropStore>((set, get) => ({
  round: 1,
  totalRounds: 3,
  wave: 1,
  waveDuration: 7.0,
  waveTimeLeft: 7.0,
  wavePhase: 'running',
  phaseTimer: 0,
  safeQuota: 8,
  target: { kind: 'color', colorId: 'red', label: 'KIRMIZI', accent: '#ef4444' },
  tiles: [],
  players: [],
  aliveAtWaveStart: 6,
  localAbility: COLOR_DROP_ABILITIES[0],
  abilityCooldown: 0,
  punchCooldown: 0,
  banner: null,
  roundPauseUntil: 0,
  roundCountdownUntil: 0,
  riseElapsed: 0,
  matchFinished: false,

  initMatch: (localName, localColor, totalRounds) => {
    const target = pickWaveTarget(1);
    const ab = COLOR_DROP_ABILITIES[Math.floor(Math.random() * COLOR_DROP_ABILITIES.length)];
    set({
      round: 1,
      totalRounds,
      wave: 1,
      waveDuration: 7.0,
      waveTimeLeft: 7.0,
      wavePhase: 'running',
      phaseTimer: 0,
      safeQuota: 8,
      target,
      tiles: generateTiles(target, 8),
      players: createPlayers(localName, localColor),
      aliveAtWaveStart: 6,
      localAbility: ab,
      abilityCooldown: 0,
      punchCooldown: 0,
      banner: { text: `RAUND 1 / ${totalRounds} · ${ab.shortLabel}`, color: ab.accent, until: performance.now() + 2600 },
      roundPauseUntil: 0,
      roundCountdownUntil: 0,
      riseElapsed: 0,
      matchFinished: false,
    });
  },

  startNextRound: () => {
    const s = get();
    const prev = new Map(s.players.map((p) => [p.id, { score: p.score, wins: p.wins }]));
    const local = s.players.find((p) => p.isLocal);
    const nextRound = s.round + 1;
    const target = pickWaveTarget(1);
    const ab = COLOR_DROP_ABILITIES[Math.floor(Math.random() * COLOR_DROP_ABILITIES.length)];
    const now = performance.now();
    set({
      round: nextRound,
      wave: 1,
      waveDuration: 7.0,
      waveTimeLeft: 7.0,
      wavePhase: 'rising',
      phaseTimer: 0.98,
      riseElapsed: 0,
      safeQuota: 8,
      target,
      // All 36 tiles cascade up diagonally from below as the new round begins!
      tiles: generateTiles(target, 8, true),
      players: createPlayers(local?.name || 'OYUNCU', local?.color || '#38bdf8', prev),
      aliveAtWaveStart: 6,
      localAbility: ab,
      abilityCooldown: 0,
      punchCooldown: 0,
      roundPauseUntil: 0,
      roundCountdownUntil: now + 3000,
      banner: { text: `RAUND ${nextRound} / ${s.totalRounds} · ${ab.shortLabel}`, color: ab.accent, until: now + 3000 },
    });
  },

  beginNextWave: (eliminatedLastWave) => {
    const s = get();
    const nextWave = s.wave + 1;
    const extraSpeed = eliminatedLastWave <= 1 ? 0.6 : 0;
    const nextDuration = Math.max(3.6, s.waveDuration - 0.35 - extraSpeed);
    const nextQuota = Math.max(3, s.safeQuota - (eliminatedLastWave <= 1 ? 1 : 0));
    const target = pickWaveTarget(nextWave);
    const aliveNow = s.players.filter((p) => p.alive).length;
    set({
      wave: nextWave,
      waveDuration: nextDuration,
      waveTimeLeft: nextDuration,
      wavePhase: 'rising',
      phaseTimer: 0.98,
      riseElapsed: 0,
      safeQuota: nextQuota,
      target,
      // Fallen tiles cascade up row-by-row with spring overshoot, solid tiles ripple!
      tiles: generateTiles(target, nextQuota, true, s.tiles),
      aliveAtWaveStart: aliveNow,
      banner:
        eliminatedLastWave <= 1
          ? { text: `HIZLANDIRMA! (${nextDuration.toFixed(1)}s) → ${target.label}`, color: '#facc15', until: performance.now() + 1800 }
          : { text: `YENİ HEDEF: ${target.label}`, color: target.accent, until: performance.now() + 1500 },
    });
  },

  setBanner: (text, color = '#a855f7', durationMs = 1800) =>
    set({ banner: { text, color, until: performance.now() + durationMs } }),
}));
