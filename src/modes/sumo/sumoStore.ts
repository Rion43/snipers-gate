import { create } from 'zustand';
import { CharacterId, useGameStore } from '../../store/gameStore';
import { socketClient } from '../../net/socketClient';
import { crumblingArena } from './crumblingArena';

export type SumoAbilityId =
  | 'iron_body'
  | 'gold_belt'
  | 'sumo_shockwave'
  | 'giant_glove'
  | 'ice_trap';

export interface SumoAbilityDef {
  id: SumoAbilityId;
  name: string;
  shortLabel: string;
  description: string;
  cooldown: number;
  accent: string;
}

export const SUMO_ABILITIES: SumoAbilityDef[] = [
  {
    id: 'iron_body',
    name: 'Ağır Siklet',
    shortLabel: 'DEMİR MOD',
    description: '4 sn 3x ağırlık: kimse itemez, vurduğunu uçurursun!',
    cooldown: 16,
    accent: '#94a3b8',
  },
  {
    id: 'gold_belt',
    name: 'Altın Kemer',
    shortLabel: '2X PUAN',
    description: '8 sn %30 ekstra savurma gücü ve her düşürmede 2x puan!',
    cooldown: 20,
    accent: '#facc15',
  },
  {
    id: 'sumo_shockwave',
    name: 'Sumo Şok Dalgası',
    shortLabel: 'ŞOK DALGA',
    description: 'Yere vurarak 6m çevredeki tüm rakipleri dışarı savur!',
    cooldown: 18,
    accent: '#f97316',
  },
  {
    id: 'giant_glove',
    name: 'Dev Eldiven',
    shortLabel: 'DEV ELDİVEN',
    description: 'Sonraki yumruk rakibi 2x uzağa fırlatır!',
    cooldown: 15,
    accent: '#ef4444',
  },
  {
    id: 'ice_trap',
    name: 'Kaygan Buz Tuzağı',
    shortLabel: 'BUZ TUZAĞI',
    description: '6 sn kalan buz tabakası bırak: basan kayıp düşer!',
    cooldown: 18,
    accent: '#38bdf8',
  },
];

export interface SumoFighter {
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
  grounded: boolean;
  coyoteUntil: number;
  jumpBufferUntil: number;
  alive: boolean;
  score: number;
  knockouts: number;
  lastHitBy: string | null;
  lastHitAt: number;
  ironUntil: number;
  goldBeltUntil: number;
  giantGloveArmed: boolean;
  punchUntil: number;
  dashUntil: number;
  dashHitIds: string[];
  hitFlashUntil: number;
  hitStunUntil: number;
  knockbackUntil: number;
  stagger: number;
  punchBufferUntil: number;
  dashBufferUntil: number;
  kbDirX: number;
  kbDirZ: number;
  aiCooldown: number;
  aiJumpCooldown: number;
}

export interface SumoIcePatch {
  id: string;
  ownerId: string;
  x: number;
  z: number;
  radius: number;
  expiresAt: number;
}

interface SumoStore {
  round: number;
  totalRounds: number;
  roundElapsed: number;
  intactTiles: number;
  totalTiles: number;
  shakingTiles: number;
  fighters: SumoFighter[];
  icePatches: SumoIcePatch[];
  localAbility: SumoAbilityDef;
  abilityCooldown: number;
  punchCooldown: number;
  dashCooldown: number;
  hitStopUntil: number;
  cameraShake: number;
  banner: { text: string; color: string; until: number } | null;
  roundPauseUntil: number;
  roundCountdownUntil: number;
  matchFinished: boolean;

  initMatch: (localName: string, localColor: string, totalRounds: number) => void;
  startNextRound: () => void;
  setBanner: (text: string, color?: string, durationMs?: number) => void;
  triggerShake: (amount: number) => void;
}

const BOT_PROFILES: { name: string; color: string; characterId: CharacterId }[] = [
  { name: 'KÖFTE-SUMO', color: '#ffeedd', characterId: 'vegas' },
  { name: 'TURBO-AYI', color: '#e0f2fe', characterId: 'boss' },
  { name: 'PANDA-DEV', color: '#fce7f3', characterId: 'claire' },
  { name: 'ROKET-KAYA', color: '#ede9fe', characterId: 'vegas' },
  { name: 'ŞİMŞEK-EFE', color: '#fef3c7', characterId: 'boss' },
];

function createRoundFighters(
  localName: string,
  localColor: string,
  prevScores?: Map<string, { score: number; knockouts: number }>
): SumoFighter[] {
  const count = 6;
  const radius = 5.4;
  const gs = useGameStore.getState();
  const localChar = gs.selectedCharacter;
  const isMp = gs.mode === 'multiplayer' && gs.lobbyPlayers.length > 0;
  const myId = socketClient.getSocketId() || 'local';
  const mpColors = ['#ffffff', '#38bdf8', '#f472b6', '#4ade80', '#facc15', '#c084fc'];
  const list: SumoFighter[] = [];
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.PI / 2;
    const mpPlayer = isMp && i < gs.lobbyPlayers.length ? gs.lobbyPlayers[i] : null;
    const isLocal = mpPlayer ? mpPlayer.id === myId : !isMp && i === 0;
    const isRemoteHuman = Boolean(mpPlayer && mpPlayer.id !== myId);
    const id = mpPlayer ? mpPlayer.id : isLocal ? 'local' : `sumo-bot-${i}`;
    const prev = prevScores?.get(id);
    const bot = BOT_PROFILES[(i - 1 + BOT_PROFILES.length) % BOT_PROFILES.length];
    list.push({
      id,
      name: mpPlayer ? mpPlayer.name : isLocal ? localName : bot.name,
      characterId: mpPlayer ? mpPlayer.characterId || (['boss', 'claire', 'vegas'] as const)[i % 3] : isLocal ? localChar : bot.characterId,
      isLocal,
      isRemoteHuman,
      color: isLocal ? localColor : mpPlayer ? mpColors[i % mpColors.length] : bot.color,
      x: Math.cos(ang) * radius,
      y: 0,
      z: Math.sin(ang) * radius,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(-Math.cos(ang), -Math.sin(ang)),
      grounded: true,
      coyoteUntil: 0,
      jumpBufferUntil: 0,
      alive: true,
      score: prev?.score || 0,
      knockouts: prev?.knockouts || 0,
      lastHitBy: null,
      lastHitAt: 0,
      ironUntil: 0,
      goldBeltUntil: 0,
      giantGloveArmed: false,
      punchUntil: 0,
      dashUntil: 0,
      dashHitIds: [],
      hitFlashUntil: 0,
      hitStunUntil: 0,
      knockbackUntil: 0,
      stagger: 0,
      punchBufferUntil: 0,
      dashBufferUntil: 0,
      kbDirX: 0,
      kbDirZ: 0,
      aiCooldown: 0.75 + Math.random() * 0.8,
      aiJumpCooldown: 1.0 + Math.random() * 1.5,
    });
  }
  return list;
}

export const useSumoStore = create<SumoStore>((set, get) => ({
  round: 1,
  totalRounds: 3,
  roundElapsed: 0,
  intactTiles: 88,
  totalTiles: 88,
  shakingTiles: 0,
  fighters: [],
  icePatches: [],
  localAbility: SUMO_ABILITIES[0],
  abilityCooldown: 0,
  punchCooldown: 0,
  dashCooldown: 0,
  hitStopUntil: 0,
  cameraShake: 0,
  banner: null,
  roundPauseUntil: 0,
  roundCountdownUntil: 0,
  matchFinished: false,

  initMatch: (localName, localColor, totalRounds) => {
    crumblingArena.reset();
    const totalTiles = crumblingArena.tiles.length;
    const ab = SUMO_ABILITIES[Math.floor(Math.random() * SUMO_ABILITIES.length)];
    set({
      round: 1,
      totalRounds,
      roundElapsed: 0,
      intactTiles: totalTiles,
      totalTiles,
      shakingTiles: 0,
      fighters: createRoundFighters(localName, localColor),
      icePatches: [],
      localAbility: ab,
      abilityCooldown: 0,
      punchCooldown: 0,
      dashCooldown: 0,
      hitStopUntil: 0,
      cameraShake: 0,
      banner: { text: `RAUND 1 / ${totalRounds} · ${ab.shortLabel}`, color: ab.accent, until: performance.now() + 2600 },
      roundPauseUntil: 0,
      roundCountdownUntil: 0,
      matchFinished: false,
    });
  },

  startNextRound: () => {
    crumblingArena.reset();
    const totalTiles = crumblingArena.tiles.length;
    const s = get();
    const scoreMap = new Map(s.fighters.map((f) => [f.id, { score: f.score, knockouts: f.knockouts }]));
    const local = s.fighters.find((f) => f.isLocal);
    const nextRound = s.round + 1;
    const ab = SUMO_ABILITIES[Math.floor(Math.random() * SUMO_ABILITIES.length)];
    const now = performance.now();
    set({
      round: nextRound,
      roundElapsed: 0,
      intactTiles: totalTiles,
      totalTiles,
      shakingTiles: 0,
      fighters: createRoundFighters(local?.name || 'OYUNCU', local?.color || '#38bdf8', scoreMap),
      icePatches: [],
      localAbility: ab,
      abilityCooldown: 0,
      punchCooldown: 0,
      dashCooldown: 0,
      roundPauseUntil: 0,
      roundCountdownUntil: now + 3000,
      banner: { text: `RAUND ${nextRound} / ${s.totalRounds} · ${ab.shortLabel}`, color: ab.accent, until: now + 3000 },
    });
  },

  setBanner: (text, color = '#f97316', durationMs = 2000) =>
    set({ banner: { text, color, until: performance.now() + durationMs } }),

  triggerShake: (amount) => set((s) => ({ cameraShake: Math.min(1.5, Math.max(s.cameraShake, amount)) })),
}));
