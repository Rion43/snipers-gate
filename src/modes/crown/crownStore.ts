import { create } from 'zustand';
import { CharacterId, useGameStore } from '../../store/gameStore';
import { socketClient } from '../../net/socketClient';
import { DAIS_Y } from './crownArena';

export type CrownAbilityId = 'turbo_sprint' | 'crown_magnet' | 'shock_push' | 'sky_leap';

export interface CrownAbilityDef {
  id: CrownAbilityId;
  name: string;
  shortLabel: string;
  description: string;
  cooldown: number;
  accent: string;
}

export const CROWN_ABILITIES: CrownAbilityDef[] = [
  {
    id: 'turbo_sprint',
    name: 'Süper Depar',
    shortLabel: 'DEPAR',
    description: '3 sn %45 ekstra hız — taçla kaç veya taçlıyı yakala!',
    cooldown: 9.0,
    accent: '#22c55e',
  },
  {
    id: 'crown_magnet',
    name: 'Taç Mıknatısı',
    shortLabel: 'MIKNATIS',
    description: 'Yerdeki tacı 7m uzaktan çek veya taçlıya atıl!',
    cooldown: 10.0,
    accent: '#facc15',
  },
  {
    id: 'shock_push',
    name: 'Şok İtme',
    shortLabel: 'ŞOK İTME',
    description: '5m çevredeki tüm rakipleri savur ve tacı düşür!',
    cooldown: 8.5,
    accent: '#f97316',
  },
  {
    id: 'sky_leap',
    name: 'Yüksek Sıçrama',
    shortLabel: 'SIÇRAMA',
    description: 'Trambolinsiz doğrudan 2. kat taht platformuna fırla!',
    cooldown: 7.5,
    accent: '#38bdf8',
  },
];

export const CROWN_WIN_TIME = 25.0;
export const CROWN_MATCH_DURATION = 90.0;

export interface CrownFighter {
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
  crownTime: number;
  currentHoldStreak: number;
  longestHold: number;
  steals: number;
  punchUntil: number;
  dashUntil: number;
  dashHitIds: string[];
  turboUntil: number;
  hitFlashUntil: number;
  hitStunUntil: number;
  knockbackUntil: number;
  punchBufferUntil: number;
  dashBufferUntil: number;
  trampolineCdUntil: number;
  aiRole: 'direct' | 'intercept' | 'highground';
  aiCooldown: number;
  aiAbilityCooldown: number;
}

export interface CrownObjectState {
  state: 'held' | 'loose';
  holderId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  formerHolderId: string | null;
  formerLockUntil: number;
  attackerLockId: string | null;
  attackerLockUntil: number;
  stealGraceUntil: number;
  looseSince: number;
}

interface CrownStore {
  matchTimeLeft: number;
  fighters: CrownFighter[];
  crown: CrownObjectState;
  localAbility: CrownAbilityDef;
  abilityCooldown: number;
  punchCooldown: number;
  dashCooldown: number;
  hitStopUntil: number;
  cameraShake: number;
  banner: { text: string; color: string; until: number } | null;
  matchFinished: boolean;
  winnerId: string | null;

  initMatch: (localName: string, localColor: string) => void;
  setBanner: (text: string, color?: string, durationMs?: number) => void;
}

const BOT_PROFILES: { name: string; color: string; characterId: CharacterId; role: 'direct' | 'intercept' | 'highground' }[] = [
  { name: 'TAÇ-AVCI', color: '#ffeedd', characterId: 'vegas', role: 'direct' },
  { name: 'KRAL-KAYA', color: '#e0f2fe', characterId: 'boss', role: 'direct' },
  { name: 'GÖLGE-ELİF', color: '#fce7f3', characterId: 'claire', role: 'intercept' },
  { name: 'ROKET-ALP', color: '#ede9fe', characterId: 'vegas', role: 'intercept' },
  { name: 'YAYLI-EFE', color: '#fef3c7', characterId: 'boss', role: 'highground' },
];

function createCrownFighters(localName: string, localColor: string): CrownFighter[] {
  const gs = useGameStore.getState();
  const localChar = gs.selectedCharacter;
  const isMp = gs.mode === 'multiplayer' && gs.lobbyPlayers.length > 0;
  const myId = socketClient.getSocketId() || 'local';
  const mpColors = ['#ffffff', '#38bdf8', '#f472b6', '#4ade80', '#facc15', '#c084fc'];
  // Spawn all 6 players on 100% open courtyard floor (ZERO overlap with hedges, crates, pillars, or ramps!)
  const spawns: [number, number][] = [
    [0, 10.2],    // Slot 0 facing -Z straight up South Ramp to the Throne
    [0, -10.2],   // Slot 1 North carpet
    [10.2, 0],    // Slot 2 East carpet
    [-10.2, 0],   // Slot 3 West carpet
    [5.2, -11.4], // Slot 4 Open NE plaza
    [-5.2, -11.4], // Slot 5 Open NW plaza
  ];

  return spawns.map(([sx, sz], idx) => {
    const mpPlayer = isMp && idx < gs.lobbyPlayers.length ? gs.lobbyPlayers[idx] : null;
    const isLocal = mpPlayer ? mpPlayer.id === myId : !isMp && idx === 0;
    const isRemoteHuman = Boolean(mpPlayer && mpPlayer.id !== myId);
    const bot = BOT_PROFILES[(idx - 1 + BOT_PROFILES.length) % BOT_PROFILES.length];
    return {
      id: mpPlayer ? mpPlayer.id : isLocal ? 'local' : `crown-bot-${idx}`,
      name: mpPlayer ? mpPlayer.name : isLocal ? localName : bot.name,
      characterId: mpPlayer ? mpPlayer.characterId || (['boss', 'claire', 'vegas'] as const)[idx % 3] : isLocal ? localChar : bot.characterId,
      isLocal,
      isRemoteHuman,
      color: isLocal ? localColor : mpPlayer ? mpColors[idx % mpColors.length] : bot.color,
      x: sx,
      y: 0,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(-sx, -sz),
      grounded: true,
      coyoteUntil: 0,
      jumpBufferUntil: 0,
      crownTime: 0,
      currentHoldStreak: 0,
      longestHold: 0,
      steals: 0,
      punchUntil: 0,
      dashUntil: 0,
      dashHitIds: [],
      turboUntil: 0,
      hitFlashUntil: 0,
      hitStunUntil: 0,
      knockbackUntil: 0,
      punchBufferUntil: 0,
      dashBufferUntil: 0,
      trampolineCdUntil: 0,
      aiRole: isLocal ? 'direct' : bot.role,
      aiCooldown: 0.4 + Math.random() * 0.6,
      aiAbilityCooldown: 3.0 + Math.random() * 4.0,
    };
  });
}

export const useCrownStore = create<CrownStore>((set) => ({
  matchTimeLeft: CROWN_MATCH_DURATION,
  fighters: [],
  crown: {
    state: 'loose',
    holderId: null,
    x: 0,
    y: DAIS_Y + 0.7,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    formerHolderId: null,
    formerLockUntil: 0,
    attackerLockId: null,
    attackerLockUntil: 0,
    stealGraceUntil: 0,
    looseSince: 0,
  },
  localAbility: CROWN_ABILITIES[0],
  abilityCooldown: 0,
  punchCooldown: 0,
  dashCooldown: 0,
  hitStopUntil: 0,
  cameraShake: 0,
  banner: null,
  matchFinished: false,
  winnerId: null,

  initMatch: (localName, localColor) => {
    const ab = CROWN_ABILITIES[Math.floor(Math.random() * CROWN_ABILITIES.length)];
    const now = performance.now();
    set({
      matchTimeLeft: CROWN_MATCH_DURATION,
      fighters: createCrownFighters(localName, localColor),
      crown: {
        state: 'loose',
        holderId: null,
        x: 0,
        y: DAIS_Y + 0.72,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        formerHolderId: null,
        formerLockUntil: 0,
        attackerLockId: null,
        attackerLockUntil: 0,
        stealGraceUntil: 0,
        looseSince: now,
      },
      localAbility: ab,
      abilityCooldown: 0,
      punchCooldown: 0,
      dashCooldown: 0,
      hitStopUntil: 0,
      cameraShake: 0,
      banner: { text: `TAÇ MERKEZDE! · YETENEK: ${ab.shortLabel}`, color: '#facc15', until: now + 2600 },
      matchFinished: false,
      winnerId: null,
    });
  },

  setBanner: (text, color = '#facc15', durationMs = 2000) =>
    set({ banner: { text, color, until: performance.now() + durationMs } }),
}));
