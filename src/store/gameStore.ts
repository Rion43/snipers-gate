import { create } from 'zustand';
import { AbilityId, ALL_ABILITIES, pickRandomAbility } from '../game/abilities';
import { getMapBounds, MapId } from '../game/mapData';

export type GameMode = 'menu' | 'runner_solo' | 'sniper_solo' | 'multiplayer';
export type PartyMode = 'sniper' | 'sumo' | 'colorDrop' | 'crown';
export type PlayerRole = 'runner' | 'sniper';
export type Stance = 'stand' | 'crouch' | 'prone';
export type QualityLevel = 'low' | 'medium' | 'high';
export type MatchPhase = 'menu' | 'lobby' | 'intro' | 'playing' | 'slowmo' | 'ended';
export type ItemType = 'none' | 'smoke' | 'decoy';
export type CharacterId = 'boss' | 'claire' | 'vegas';
export type HatType = 'none' | 'crown' | 'cap' | 'party' | 'sunglasses';
export type TrailType = 'none' | 'rainbow' | 'stardust' | 'bubbles' | 'confetti' | 'neon_flame';

export interface CustomizationState {
  color: string;
  hat: HatType;
  trail: TrailType;
}

const FUN_NICKNAMES = [
  'ROKET-KEDİ',
  'TURBO-KAPLAN',
  'PANDA-PRO',
  'ŞİMŞEK-KOŞUCU',
  'KÖFTE-NINJA',
  'LAZER-TİLKİ',
  'MEGAMUZ',
  'KÜP-USTASI',
];

function loadSavedNickname(): string {
  try {
    const saved = localStorage.getItem('sg_nickname');
    if (saved && saved.trim().length > 0) return saved.trim().slice(0, 16);
  } catch {
    // ignore storage errors
  }
  return FUN_NICKNAMES[Math.floor(Math.random() * FUN_NICKNAMES.length)];
}

function loadSavedCustomization(): CustomizationState {
  try {
    const raw = localStorage.getItem('sg_custom');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CustomizationState>;
      return {
        color: parsed.color || '#ffffff',
        hat: parsed.hat || 'none',
        trail: parsed.trail || 'none',
      };
    }
  } catch {
    // ignore
  }
  return { color: '#ffffff', hat: 'none', trail: 'none' };
}

export interface CloneEntity {
  id: string;
  characterId: CharacterId;
  position: [number, number, number];
  rotationY: number;
  createdAt: number;
  expiresAt: number;
  alive: boolean;
}

export interface PopupBoxEntity {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  hp: number;
  broken: boolean;
  expiresAt: number;
  color: string;
}

export interface ShockwaveRing {
  id: string;
  position: [number, number, number];
  createdAt: number;
}

export interface KillfeedEntry {
  id: string;
  killer: string;
  victim: string;
  headshot: boolean;
  escaped?: boolean;
  timestamp: number;
}

export interface SmokeCloud {
  id: string;
  position: [number, number, number];
  radius: number;
  createdAt: number;
  duration: number;
  confetti?: boolean;
}

export interface DecoyPing {
  id: string;
  position: [number, number, number];
  createdAt: number;
  duration: number;
}

export interface BulletTracer {
  id: string;
  from: [number, number, number];
  to: [number, number, number];
  createdAt: number;
  isHeadshot?: boolean;
}

export interface ImpactSpark {
  id: string;
  position: [number, number, number];
  color: string;
  createdAt: number;
}

export interface RunnerState {
  id: string;
  name: string;
  isLocal: boolean;
  isBot: boolean;
  characterId: CharacterId;
  position: [number, number, number];
  rotationY: number;
  stance: Stance;
  hp: number; // 2 = full, 1 = wounded/limping, 0 = dead
  alive: boolean;
  escaped: boolean;
  emoting: boolean;
  speed: number;
  lastHitAt?: number;
  deathType?: 'headshot' | 'body';
  miniUntil?: number;
  bubbleUntil?: number;
  ghostUntil?: number;
  sugarUntil?: number;
  playDeadUntil?: number;
  frozenUntil?: number;
}

export interface CrateState {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  hp: number; // 2 hits to shatter
  broken: boolean;
}

export interface PickupItem {
  id: string;
  type: 'smoke' | 'decoy';
  position: [number, number, number];
  available: boolean;
}

export interface SettingsState {
  quality: QualityLevel;
  sensitivity: number; // 0.3 to 2.0
  releaseToFire: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  announcerEnabled: boolean;
}

interface GameStore {
  mode: GameMode;
  partyMode: PartyMode;
  phase: MatchPhase;
  introTimer: number; // 5.0 -> 0 cinematic intro camera sequence
  totalRounds: number;
  activeModal: 'none' | 'customize' | 'voiceStudio';
  customization: CustomizationState;
  role: PlayerRole;
  winner: 'runners' | 'sniper' | null;
  endReason: string;
  timeScale: number;

  // Match timers & gate
  selectedMap: MapId;
  chaosMode: boolean;
  freezeTimer: number; // 5.0 -> 0 during Chaos Mode CS:GO Roulette freeze
  assignedAbilityId: AbilityId | null;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  abilityReadyFlash: number;
  sniperBlindedUntil: number;
  sniperFreezeShotArmed: boolean;
  sniperRapidBoltUntil: number;
  sniperShockwaveArmed: boolean;
  clones: CloneEntity[];
  popupBoxes: PopupBoxEntity[];
  shockwaves: ShockwaveRing[];
  chaosToast: { text: string; color: string; timestamp: number } | null;

  timeLeft: number;
  gateOpenRatio: number; // 1 = fully open, 0 = shut
  alarmActive: boolean;

  // Local Runner state
  selectedCharacter: CharacterId;
  stance: Stance;
  hp: number;
  inventory: ItemType;
  emoting: boolean;
  medkitProgress: number; // 0 to 1 (3s channel)
  medkitAvailable: boolean;
  runnerDistanceToGate: number;

  // Local Sniper state
  matchId: number;
  ammoInMag: number;
  ammoReserve: number;
  isReloading: boolean;
  reloadStartedAt: number;
  isBolting: boolean;
  scoped: boolean;
  zoomLevel: number; // 2, 4, or 6 (continuous 2..6)
  breathActive: boolean;
  breathCooldown: number;
  thermalActive: boolean;
  thermalCooldown: number;
  hitmarker: { type: 'body' | 'headshot' | 'crate'; label: string; timestamp: number } | null;
  sniperLaserStart: [number, number, number];
  sniperLaserEnd: [number, number, number];
  sniperLaserVisible: boolean;
  inputMode: 'desktop' | 'touch';

  // World entities
  runners: Record<string, RunnerState>;
  crates: CrateState[];
  pickups: PickupItem[];
  smokes: SmokeCloud[];
  decoys: DecoyPing[];
  tracers: BulletTracer[];
  impacts: ImpactSpark[];
  killfeed: KillfeedEntry[];

  // Multiplayer
  roomCode: string;
  isHost: boolean;
  connected: boolean;
  lobbyPlayers: { id: string; name: string; role: PlayerRole; characterId?: CharacterId }[];
  playerName: string;

  // Settings
  settings: SettingsState;

  // Actions
  startSoloMatch: (mode: 'runner_solo' | 'sniper_solo') => void;
  startPartyMode: (partyMode: 'sumo' | 'colorDrop' | 'crown') => void;
  startMultiplayerPartyMode: (partyMode: 'sumo' | 'colorDrop' | 'crown') => void;
  setPartyMode: (partyMode: PartyMode) => void;
  setTotalRounds: (rounds: number) => void;
  setCustomization: (patch: Partial<CustomizationState>) => void;
  setActiveModal: (modal: 'none' | 'customize' | 'voiceStudio') => void;
  finishIntro: () => void;
  tickIntro: (dt: number) => void;
  enterLobby: (roomCode: string, isHost: boolean, role: PlayerRole) => void;
  setLobbyPlayers: (players: { id: string; name: string; role: PlayerRole; characterId?: CharacterId }[]) => void;
  setConnected: (connected: boolean) => void;
  setPlayerName: (name: string) => void;
  setSelectedCharacter: (char: CharacterId) => void;
  setSelectedMap: (map: MapId) => void;
  setChaosMode: (enabled: boolean) => void;
  triggerChaosAbility: () => boolean;
  showChaosToast: (text: string, color?: string) => void;
  damageClone: (id: string) => void;
  damagePopupBox: (id: string) => boolean;
  triggerShockwaveAt: (pos: [number, number, number]) => void;
  freezeRunner: (id: string, durationMs?: number) => void;
  startMultiplayerMatch: (role: PlayerRole, initialRunners: RunnerState[]) => void;
  returnToMenu: () => void;

  setStance: (stance: Stance) => void;
  toggleCrouch: () => void;
  toggleProne: () => void;
  setInventory: (item: ItemType) => void;
  triggerEmote: () => void;
  setMedkitProgress: (p: number) => void;
  consumeMedkit: () => void;
  setRunnerDistanceToGate: (d: number) => void;

  setScoped: (scoped: boolean) => void;
  setZoomLevel: (zoom: number) => void;
  consumeShot: () => boolean;
  finishBolt: () => void;
  startReload: () => void;
  finishReload: () => void;
  triggerBreathHold: () => void;
  triggerThermalScan: () => void;
  triggerHitmarker: (type: 'body' | 'headshot' | 'crate', label: string) => void;
  setSniperLaser: (
    start: [number, number, number],
    end: [number, number, number],
    visible: boolean
  ) => void;

  updateRunner: (id: string, patch: Partial<RunnerState>) => void;
  damageRunner: (id: string, hitZone: 'head' | 'body', killerName: string) => void;
  escapeRunner: (id: string) => void;
  damageCrate: (id: string) => boolean;
  collectPickup: (id: string) => void;

  spawnSmoke: (position: [number, number, number], confetti?: boolean, duration?: number) => void;
  spawnDecoy: (position: [number, number, number]) => void;
  spawnTracer: (from: [number, number, number], to: [number, number, number], isHeadshot?: boolean) => void;
  spawnImpact: (position: [number, number, number], color?: string) => void;
  addKillfeed: (entry: Omit<KillfeedEntry, 'id' | 'timestamp'>) => void;

  tickMatch: (dt: number) => void;
  triggerSlowMoEnd: (winner: 'runners' | 'sniper', reason: string) => void;
  updateSettings: (patch: Partial<SettingsState>) => void;
  setInputMode: (mode: 'desktop' | 'touch') => void;
}

const MATCH_DURATION = 120; // 2 minutes

// Centralized match timer registry — cleared cleanly on every restart/exit so ZERO stale timeouts leak!
const activeMatchTimers = new Set<ReturnType<typeof setTimeout>>();
function scheduleMatchTimer(fn: () => void, ms: number) {
  const id = setTimeout(() => {
    activeMatchTimers.delete(id);
    fn();
  }, ms);
  activeMatchTimers.add(id);
  return id;
}
function clearMatchTimers() {
  activeMatchTimers.forEach((id) => clearTimeout(id));
  activeMatchTimers.clear();
}

// Identity-preserving array pruner — returns original array reference when nothing expired (ZERO 60Hz churn!)
function pruneIfExpired<T>(arr: T[], keep: (item: T) => boolean): T[] {
  if (arr.length === 0) return arr;
  let needsPrune = false;
  for (let i = 0; i < arr.length; i++) {
    if (!keep(arr[i])) {
      needsPrune = true;
      break;
    }
  }
  return needsPrune ? arr.filter(keep) : arr;
}

function createInitialCrates(mapId: MapId): CrateState[] {
  if (mapId === 'toyroom') {
    return [
      { id: 'crate-1', position: [-3.5, 0.9, 22], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
      { id: 'crate-2', position: [3.2, 0.9, 15], size: [1.7, 1.8, 1.7], hp: 2, broken: false },
      { id: 'crate-3', position: [-3.0, 0.9, 6], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
      { id: 'crate-4', position: [3.4, 0.9, -6], size: [1.7, 1.8, 1.7], hp: 2, broken: false },
    ];
  }
  if (mapId === 'kitchen' || mapId === 'pool' || mapId === 'candy') {
    return [
      { id: 'crate-1', position: [-3.6, 0.9, 23], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
      { id: 'crate-2', position: [3.5, 0.9, 13], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
      { id: 'crate-3', position: [-3.8, 0.9, -1], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
      { id: 'crate-4', position: [6.8, 0.9, -18], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
    ];
  }
  return [
    { id: 'crate-1', position: [14, 0.9, 26], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
    { id: 'crate-2', position: [16.2, 0.9, 24.5], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
    { id: 'crate-3', position: [13.5, 0.9, 8], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
    { id: 'crate-4', position: [17, 0.9, -4], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
    { id: 'crate-5', position: [12.5, 0.9, -18], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
    { id: 'crate-6', position: [15.5, 0.9, -26], size: [1.8, 1.8, 1.8], hp: 2, broken: false },
  ];
}

function createInitialPickups(mapId: MapId): PickupItem[] {
  if (mapId === 'toyroom' || mapId === 'kitchen' || mapId === 'pool' || mapId === 'candy') {
    return [
      { id: 'pick-smoke-1', type: 'smoke', position: [-8, 0.5, 38], available: true },
      { id: 'pick-decoy-1', type: 'decoy', position: [8, 0.5, 38], available: true },
      { id: 'pick-smoke-2', type: 'smoke', position: [-5, 0.5, 8], available: true },
      { id: 'pick-decoy-2', type: 'decoy', position: [-2.8, 0.5, -16], available: true },
      { id: 'pick-smoke-3', type: 'smoke', position: [0, 0.5, -26], available: true },
    ];
  }
  return [
    { id: 'pick-smoke-1', type: 'smoke', position: [-14, 0.5, 34], available: true },
    { id: 'pick-decoy-1', type: 'decoy', position: [12, 0.5, 34], available: true },
    { id: 'pick-smoke-2', type: 'smoke', position: [-10, 0.5, 6], available: true },
    { id: 'pick-decoy-2', type: 'decoy', position: [14, 0.5, -10], available: true },
    { id: 'pick-smoke-3', type: 'smoke', position: [0, 0.5, -20], available: true },
  ];
}

function createBotRunners(count: number, mapId: MapId): Record<string, RunnerState> {
  const names = ['KÖFTE-ALP', 'TURBO-KAYA', 'ROKET-MERT', 'NİNJA-DENİZ', 'PANDA-EMİR', 'FIRTINA-CAN', 'LAZER-EFE', 'ŞİMŞEK-ARDA'];
  const chars: CharacterId[] = ['boss', 'claire', 'vegas'];
  const bounds = getMapBounds(mapId);
  // Ordered single-line formation strictly BEHIND the compact center spawn wall (zero Frame-1 spawn-kills!)
  const maxSpan = mapId === 'classic' ? 12.0 : 6.2;
  const spread = count > 1 ? Math.min(1.6, maxSpan / (count - 1)) : 0;
  const spawnZ = bounds.runnerSpawnZ + 0.6;
  const map: Record<string, RunnerState> = {};
  for (let i = 0; i < count; i++) {
    const id = `bot-${i + 1}`;
    const xOffset = (i - (count - 1) / 2) * spread;
    map[id] = {
      id,
      name: names[i % names.length],
      isLocal: false,
      isBot: true,
      characterId: chars[i % chars.length],
      position: [xOffset, 0, spawnZ],
      rotationY: Math.PI,
      stance: 'stand',
      hp: 2,
      alive: true,
      escaped: false,
      emoting: false,
      speed: 0,
    };
  }
  return map;
}

export const useGameStore = create<GameStore>((set, get) => ({
  mode: 'menu',
  partyMode: 'sniper',
  phase: 'menu',
  introTimer: 0,
  totalRounds: 3,
  activeModal: 'none',
  customization: loadSavedCustomization(),
  role: 'runner',
  winner: null,
  endReason: '',
  timeScale: 1,

  selectedMap: 'toyroom',
  chaosMode: false,
  freezeTimer: 0,
  assignedAbilityId: null,
  abilityCooldown: 0,
  abilityMaxCooldown: 20,
  abilityReadyFlash: 0,
  sniperBlindedUntil: 0,
  sniperFreezeShotArmed: false,
  sniperRapidBoltUntil: 0,
  sniperShockwaveArmed: false,
  clones: [],
  popupBoxes: [],
  shockwaves: [],
  chaosToast: null,

  timeLeft: MATCH_DURATION,
  gateOpenRatio: 1,
  alarmActive: false,

  selectedCharacter: (() => {
    try {
      const saved = localStorage.getItem('sg_character');
      if (saved === 'boss' || saved === 'claire' || saved === 'vegas') return saved;
    } catch {
      // ignore
    }
    return 'boss';
  })(),
  stance: 'stand',
  hp: 2,
  inventory: 'smoke',
  emoting: false,
  medkitProgress: 0,
  medkitAvailable: true,
  runnerDistanceToGate: 90,

  matchId: 0,
  ammoInMag: 5,
  ammoReserve: 10,
  isReloading: false,
  reloadStartedAt: 0,
  isBolting: false,
  scoped: false,
  zoomLevel: 2,
  breathActive: false,
  breathCooldown: 0,
  thermalActive: false,
  thermalCooldown: 0,
  hitmarker: null,
  sniperLaserStart: [0, 14.4, -50.5],
  sniperLaserEnd: [0, 0, 10],
  sniperLaserVisible: false,
  inputMode:
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches &&
    !window.matchMedia?.('(pointer: fine)').matches &&
    window.innerWidth <= 1024
      ? 'touch'
      : 'desktop',

  runners: {},
  crates: createInitialCrates('toyroom'),
  pickups: createInitialPickups('toyroom'),
  smokes: [],
  decoys: [],
  tracers: [],
  impacts: [],
  killfeed: [],

  roomCode: '',
  isHost: false,
  connected: false,
  lobbyPlayers: [],
  playerName: loadSavedNickname(),

  settings: {
    quality: 'medium',
    sensitivity: 1.0,
    releaseToFire: false,
    soundEnabled: true,
    hapticsEnabled: true,
    announcerEnabled: false,
  },

  startSoloMatch: (mode) => {
    clearMatchTimers();
    const isRunner = mode === 'runner_solo';
    const mapId = get().selectedMap;
    const chaos = get().chaosMode;
    const bounds = getMapBounds(mapId);
    const role: PlayerRole = isRunner ? 'runner' : 'sniper';
    const rolledAbility = chaos ? pickRandomAbility(role) : null;

    const runners: Record<string, RunnerState> = isRunner
      ? {
          local: {
            id: 'local',
            name: get().playerName,
            isLocal: true,
            isBot: false,
            characterId: get().selectedCharacter,
            position: [0, 1.2, bounds.runnerSpawnZ],
            rotationY: Math.PI,
            stance: 'stand',
            hp: 2,
            alive: true,
            escaped: false,
            emoting: false,
            speed: 0,
          },
          ...createBotRunners(3, mapId),
        }
      : createBotRunners(7, mapId);

    const runnerCount = Math.max(1, Object.keys(runners).length);
    const totalAmmo = Math.max(6, Math.min(45, runnerCount * 3 + 3));

    set({
      matchId: get().matchId + 1,
      partyMode: 'sniper',
      mode,
      phase: 'intro',
      introTimer: 5.0,
      role,
      winner: null,
      endReason: '',
      timeScale: 1,
      freezeTimer: chaos ? 5.0 : 0,
      assignedAbilityId: rolledAbility ? rolledAbility.id : null,
      abilityCooldown: 0,
      abilityMaxCooldown: rolledAbility ? rolledAbility.cooldown : 20,
      abilityReadyFlash: 0,
      sniperBlindedUntil: 0,
      sniperFreezeShotArmed: false,
      sniperRapidBoltUntil: 0,
      sniperShockwaveArmed: false,
      clones: [],
      popupBoxes: [],
      shockwaves: [],
      chaosToast: null,
      timeLeft: MATCH_DURATION,
      gateOpenRatio: 1,
      alarmActive: false,
      stance: 'stand',
      hp: 2,
      inventory: 'smoke',
      emoting: false,
      medkitProgress: 0,
      medkitAvailable: true,
      runnerDistanceToGate: Math.round(bounds.runnerSpawnZ - bounds.safeGateZ),
      ammoInMag: 5,
      ammoReserve: Math.max(0, totalAmmo - 5),
      isReloading: false,
      reloadStartedAt: 0,
      isBolting: false,
      scoped: false,
      zoomLevel: 2,
      breathActive: false,
      breathCooldown: 0,
      thermalActive: false,
      thermalCooldown: 0,
      hitmarker: null,
      sniperLaserVisible: !isRunner,
      runners,
      crates: createInitialCrates(mapId),
      pickups: createInitialPickups(mapId),
      smokes: [],
      decoys: [],
      tracers: [],
      impacts: [],
      killfeed: [],
    });
  },

  enterLobby: (roomCode, isHost, role) =>
    set({
      mode: 'multiplayer',
      phase: 'lobby',
      roomCode,
      isHost,
      role,
    }),

  setLobbyPlayers: (lobbyPlayers) => set({ lobbyPlayers }),
  setConnected: (connected) => set({ connected }),
  setPlayerName: (playerName) => {
    const clean = playerName.slice(0, 16);
    try {
      localStorage.setItem('sg_nickname', clean);
    } catch {
      // ignore
    }
    set({ playerName: clean });
  },
  setPartyMode: (partyMode) => set({ partyMode }),
  setTotalRounds: (totalRounds) => set({ totalRounds: Math.max(1, Math.min(7, totalRounds)) }),
  setActiveModal: (activeModal) => set({ activeModal }),
  setCustomization: (patch) =>
    set((s) => {
      const next = { ...s.customization, ...patch };
      try {
        localStorage.setItem('sg_custom', JSON.stringify(next));
      } catch {
        // ignore
      }
      return { customization: next };
    }),
  startPartyMode: (partyMode) => {
    clearMatchTimers();
    set({
      matchId: get().matchId + 1,
      partyMode,
      mode: 'runner_solo',
      role: 'runner',
      phase: 'intro',
      introTimer: 5.0,
      winner: null,
      endReason: '',
      timeScale: 1,
      scoped: false,
      isReloading: false,
      isBolting: false,
      activeModal: 'none',
    });
  },
  startMultiplayerPartyMode: (partyMode) => {
    clearMatchTimers();
    set({
      matchId: get().matchId + 1,
      partyMode,
      mode: 'multiplayer',
      role: 'runner',
      phase: 'intro',
      introTimer: 5.0,
      winner: null,
      endReason: '',
      timeScale: 1,
      scoped: false,
      isReloading: false,
      isBolting: false,
      activeModal: 'none',
    });
  },
  finishIntro: () => set({ phase: 'playing', introTimer: 0 }),
  tickIntro: (dt) =>
    set((s) => {
      if (s.phase !== 'intro') return s;
      const next = Math.max(0, s.introTimer - dt);
      if (next <= 0) {
        return { introTimer: 0, phase: 'playing' };
      }
      return { introTimer: next };
    }),
  setSelectedCharacter: (selectedCharacter) => {
    try {
      localStorage.setItem('sg_character', selectedCharacter);
    } catch {
      // ignore
    }
    set({ selectedCharacter });
  },
  setSelectedMap: (selectedMap) => set({ selectedMap }),
  setChaosMode: (chaosMode) => set({ chaosMode }),
  showChaosToast: (text, color = '#d9a441') =>
    set({ chaosToast: { text, color, timestamp: performance.now() } }),

  damageClone: (id) =>
    set((s) => ({
      clones: s.clones.map((c) => (c.id === id ? { ...c, alive: false } : c)),
    })),

  damagePopupBox: (id) => {
    let shattered = false;
    set((s) => ({
      popupBoxes: s.popupBoxes.map((b) => {
        if (b.id !== id || b.broken) return b;
        const nextHp = b.hp - 1;
        if (nextHp <= 0) {
          shattered = true;
          return { ...b, hp: 0, broken: true };
        }
        return { ...b, hp: nextHp };
      }),
    }));
    return shattered;
  },

  triggerShockwaveAt: (pos) => {
    const now = performance.now();
    set((s) => ({
      shockwaves: [...s.shockwaves.slice(-4), { id: `sw-${now}`, position: pos, createdAt: now }],
    }));
  },

  freezeRunner: (id, durationMs = 2500) => {
    const until = performance.now() + durationMs;
    set((s) => {
      const target = s.runners[id];
      if (!target || !target.alive) return s;
      return {
        runners: {
          ...s.runners,
          [id]: { ...target, frozenUntil: until, speed: 0 },
        },
      };
    });
  },

  triggerChaosAbility: () => {
    const s = get();
    if (!s.chaosMode || s.phase !== 'playing' || s.freezeTimer > 0) return false;
    if (!s.assignedAbilityId || s.abilityCooldown > 0) return false;
    const def = ALL_ABILITIES[s.assignedAbilityId];
    if (!def) return false;

    const now = performance.now();
    const local = s.runners.local;

    if (def.role === 'sniper') {
      if (def.id === 'freeze_shot') {
        set({
          sniperFreezeShotArmed: true,
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: 'BUZ MERMİSİ HAZIR — SONRAKİ İSABET DONDURUR', color: '#38bdf8', timestamp: now },
        });
      } else if (def.id === 'thermal_pulse') {
        set({
          thermalActive: true,
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: 'TERMAL BAKIŞ AKTİF (3 SN)', color: '#a855f7', timestamp: now },
        });
        scheduleMatchTimer(() => set({ thermalActive: false }), 3000);
      } else if (def.id === 'rapid_bolt') {
        set({
          sniperRapidBoltUntil: now + 5000,
          isBolting: false,
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: 'HIZLI SÜRGÜ AKTİF (5 SN SERİ ATIŞ)', color: '#f59e0b', timestamp: now },
        });
      } else if (def.id === 'shockwave') {
        set({
          sniperShockwaveArmed: true,
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: 'ŞOK DALGASI MERMİSİ HAZIR', color: '#ec4899', timestamp: now },
        });
      }
      return true;
    }

    if (!local || !local.alive || local.escaped || (local.frozenUntil && local.frozenUntil > now)) return false;

    const patchLocal = (p: Partial<RunnerState>, toast: string, extra?: Partial<GameStore>) => {
      set((st) => ({
        ...extra,
        abilityCooldown: def.cooldown,
        abilityMaxCooldown: def.cooldown,
        chaosToast: { text: toast, color: def.accent, timestamp: now },
        runners: {
          ...st.runners,
          local: { ...st.runners.local, ...p },
        },
      }));
    };

    switch (def.id) {
      case 'ant':
        patchLocal({ miniUntil: now + 5000 }, 'KARINCA MODU — %45 BOYUT (5 SN)');
        break;
      case 'bubble':
        patchLocal({ bubbleUntil: now + 5000 }, 'SABUN KÖPÜĞÜ KALKANI AKTİF (5 SN)');
        break;
      case 'ghost':
        patchLocal({ ghostUntil: now + 4000 }, 'HAYALET MODU — %92 GÖRÜNMEZ (4 SN)');
        break;
      case 'sugar':
        patchLocal({ sugarUntil: now + 3500 }, 'ŞEKER KRİZİ — +%75 TURBO HIZ (3.5 SN)');
        break;
      case 'playdead':
        patchLocal({ playDeadUntil: now + 4000 }, 'SAHTE ÖLÜM AKTİF (4 SN)');
        break;
      case 'flashbang':
        set({
          sniperBlindedUntil: now + 2800,
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: 'SNIPER KÖR EDİLDİ (2.5 SN)', color: '#f59e0b', timestamp: now },
        });
        break;
      case 'bandage':
        if (s.hp < 2) {
          patchLocal({ hp: 2 }, 'ACİL BANDAJ — TAM SAĞLIK!', { hp: 2 });
        } else {
          patchLocal({ sugarUntil: now + 3000 }, 'ACİL BANDAJ — +HIZ BONUSU (3 SN)');
        }
        break;
      case 'confetti': {
        const pos: [number, number, number] = [local.position[0], Math.max(0.8, local.position[1]), local.position[2]];
        s.spawnSmoke(pos, true, 6000);
        set({
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: 'KONFETİ SİS BOMBASI BIRAKILDI (6 SN)', color: '#38bdf8', timestamp: now },
        });
        break;
      }
      case 'clones': {
        const basePos = local.position;
        const c1: CloneEntity = {
          id: `clone-${now}-1`,
          characterId: local.characterId,
          position: [basePos[0] - 1.3, 0, basePos[2] - 0.6],
          rotationY: Math.PI,
          createdAt: now,
          expiresAt: now + 6000,
          alive: true,
        };
        const c2: CloneEntity = {
          id: `clone-${now}-2`,
          characterId: local.characterId,
          position: [basePos[0] + 1.3, 0, basePos[2] - 0.6],
          rotationY: Math.PI,
          createdAt: now,
          expiresAt: now + 6000,
          alive: true,
        };
        set((st) => ({
          clones: [...st.clones, c1, c2],
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: '2 GÖLGE KLON SAHAYA ÇIKTI (6 SN)', color: '#ec4899', timestamp: now },
        }));
        break;
      }
      case 'popupbox': {
        const yaw = local.rotationY;
        const fx = Math.sin(yaw);
        const fz = Math.cos(yaw);
        const bx: PopupBoxEntity = {
          id: `popbox-${now}`,
          position: [local.position[0] + fx * 2.2, 1.0, local.position[2] + fz * 2.2],
          size: [2.8, 2.0, 1.0],
          hp: 2,
          broken: false,
          expiresAt: now + 8000,
          color: s.selectedMap === 'toyroom' ? '#ef4444' : '#f59e0b',
        };
        set((st) => ({
          popupBoxes: [...st.popupBoxes, bx],
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: { text: 'TAŞINABİLİR SİPER KURULDU (8 SN)', color: '#ec4899', timestamp: now },
        }));
        break;
      }
      case 'swap':
      case 'spring':
        set({
          abilityCooldown: def.cooldown,
          abilityMaxCooldown: def.cooldown,
          chaosToast: {
            text: def.id === 'swap' ? 'RASTGELE YER DEĞİŞTİRİLDİ!' : 'SÜPER YAY — MEGA ZIPLAMA!',
            color: def.accent,
            timestamp: now,
          },
        });
        break;
    }

    return true;
  },

  startMultiplayerMatch: (role, initialRunners) => {
    clearMatchTimers();
    const runnersMap: Record<string, RunnerState> = {};
    for (const r of initialRunners) {
      runnersMap[r.id] = r;
    }
    const mapId = get().selectedMap;
    const chaos = get().chaosMode;
    const rolled = chaos ? pickRandomAbility(role) : null;
    const runnerCount = Math.max(1, Object.keys(runnersMap).length);
    const totalAmmo = Math.max(6, Math.min(45, runnerCount * 3 + 3));
    set({
      matchId: get().matchId + 1,
      partyMode: 'sniper',
      mode: 'multiplayer',
      phase: 'playing',
      role,
      winner: null,
      endReason: '',
      timeScale: 1,
      freezeTimer: chaos ? 5.0 : 0,
      assignedAbilityId: rolled ? rolled.id : null,
      abilityCooldown: 0,
      abilityMaxCooldown: rolled ? rolled.cooldown : 20,
      abilityReadyFlash: 0,
      sniperBlindedUntil: 0,
      sniperFreezeShotArmed: false,
      sniperRapidBoltUntil: 0,
      sniperShockwaveArmed: false,
      clones: [],
      popupBoxes: [],
      shockwaves: [],
      chaosToast: null,
      hitmarker: null,
      timeLeft: MATCH_DURATION,
      gateOpenRatio: 1,
      alarmActive: false,
      stance: 'stand',
      hp: 2,
      inventory: 'smoke',
      emoting: false,
      medkitProgress: 0,
      medkitAvailable: true,
      ammoInMag: 5,
      ammoReserve: Math.max(0, totalAmmo - 5),
      isReloading: false,
      reloadStartedAt: 0,
      isBolting: false,
      scoped: false,
      zoomLevel: 2,
      breathActive: false,
      breathCooldown: 0,
      thermalActive: false,
      thermalCooldown: 0,
      sniperLaserVisible: role === 'sniper',
      runners: runnersMap,
      crates: createInitialCrates(mapId),
      pickups: createInitialPickups(mapId),
      smokes: [],
      decoys: [],
      tracers: [],
      impacts: [],
      killfeed: [],
    });
  },

  returnToMenu: () => {
    clearMatchTimers();
    set({
      mode: 'menu',
      phase: 'menu',
      roomCode: '',
      isHost: false,
      lobbyPlayers: [],
      runners: {},
      sniperLaserVisible: false,
      timeScale: 1,
      freezeTimer: 0,
      alarmActive: false,
      gateOpenRatio: 1,
      scoped: false,
      isReloading: false,
      reloadStartedAt: 0,
      isBolting: false,
      thermalActive: false,
      breathActive: false,
      hitmarker: null,
      winner: null,
      endReason: '',
    });
  },

  setStance: (stance) =>
    set((s) => {
      const local = s.runners.local;
      return {
        stance,
        runners: local ? { ...s.runners, local: { ...local, stance } } : s.runners,
      };
    }),

  toggleCrouch: () => {
    const cur = get().stance;
    get().setStance(cur === 'crouch' ? 'stand' : 'crouch');
  },

  toggleProne: () => {
    const cur = get().stance;
    get().setStance(cur === 'prone' ? 'stand' : 'prone');
  },

  setInventory: (inventory) => set({ inventory }),

  triggerEmote: () => {
    set((s) => {
      const local = s.runners.local;
      return {
        emoting: true,
        runners: local ? { ...s.runners, local: { ...local, emoting: true } } : s.runners,
      };
    });
    scheduleMatchTimer(() => {
      set((s) => {
        const local = s.runners.local;
        return {
          emoting: false,
          runners: local ? { ...s.runners, local: { ...local, emoting: false } } : s.runners,
        };
      });
    }, 1800);
  },

  setMedkitProgress: (medkitProgress) => set({ medkitProgress }),

  consumeMedkit: () =>
    set((s) => {
      const local = s.runners.local;
      return {
        medkitAvailable: false,
        medkitProgress: 0,
        hp: 2,
        runners: local ? { ...s.runners, local: { ...local, hp: 2 } } : s.runners,
      };
    }),

  setRunnerDistanceToGate: (runnerDistanceToGate) => set({ runnerDistanceToGate }),

  setScoped: (scoped) => set({ scoped }),
  setZoomLevel: (zoomLevel) => set({ zoomLevel: Math.max(2, Math.min(6, zoomLevel)) }),

  consumeShot: () => {
    const s = get();
    if (s.ammoInMag <= 0 || s.isReloading || s.isBolting || s.phase !== 'playing') {
      return false;
    }
    set({ ammoInMag: s.ammoInMag - 1, isBolting: true });
    return true;
  },

  finishBolt: () => set({ isBolting: false }),

  startReload: () => {
    const s = get();
    if (s.isReloading || s.ammoInMag >= 5 || s.ammoReserve <= 0) return;
    set({ isReloading: true, reloadStartedAt: performance.now(), scoped: false });
  },

  finishReload: () => {
    const s = get();
    if (!s.isReloading) return;
    const needed = 5 - s.ammoInMag;
    const take = Math.min(needed, s.ammoReserve);
    set({
      ammoInMag: s.ammoInMag + take,
      ammoReserve: s.ammoReserve - take,
      isReloading: false,
      reloadStartedAt: 0,
    });
  },

  triggerBreathHold: () => {
    const s = get();
    if (s.breathActive || s.breathCooldown > 0) return;
    set({ breathActive: true, breathCooldown: 8 });
    scheduleMatchTimer(() => {
      set({ breathActive: false });
    }, 3000);
  },

  triggerThermalScan: () => {
    const s = get();
    if (s.thermalActive || s.thermalCooldown > 0) return;
    set({ thermalActive: true, thermalCooldown: 25 });
    scheduleMatchTimer(() => {
      set({ thermalActive: false });
    }, 3000);
  },

  triggerHitmarker: (type, label) =>
    set({ hitmarker: { type, label, timestamp: performance.now() } }),

  setSniperLaser: (sniperLaserStart, sniperLaserEnd, sniperLaserVisible) =>
    set({ sniperLaserStart, sniperLaserEnd, sniperLaserVisible }),

  updateRunner: (id, patch) =>
    set((s) => {
      const existing = s.runners[id];
      if (!existing) return s;
      return {
        runners: {
          ...s.runners,
          [id]: { ...existing, ...patch },
        },
      };
    }),

  damageRunner: (id, hitZone, killerName) => {
    const s = get();
    const target = s.runners[id];
    if (!target || !target.alive || target.escaped) return;

    const now = performance.now();
    if (target.bubbleUntil && target.bubbleUntil > now) {
      set({
        runners: {
          ...s.runners,
          [id]: { ...target, bubbleUntil: 0 },
        },
        chaosToast: { text: 'SABUN KÖPÜĞÜ KALKANI MERMİYİ EMDİ!', color: '#f59e0b', timestamp: now },
      });
      return;
    }

    const isHeadshot = hitZone === 'head';
    const nextHp = isHeadshot ? 0 : Math.max(0, target.hp - 1);
    const died = nextHp <= 0;

    const updatedRunners = {
      ...s.runners,
      [id]: {
        ...target,
        hp: nextHp,
        alive: !died,
        lastHitAt: performance.now(),
        deathType: died ? (isHeadshot ? 'headshot' : 'body') : target.deathType,
      },
    };

    const patch: Partial<GameStore> = {
      runners: updatedRunners,
    };

    if (target.isLocal) {
      patch.hp = nextHp;
    }

    set(patch);

    if (died) {
      get().addKillfeed({
        killer: killerName,
        victim: target.name,
        headshot: isHeadshot,
      });

      // Check end conditions
      const allRunners = Object.values(updatedRunners);
      const anyAlive = allRunners.some((r) => r.alive && !r.escaped);
      const localDiedInSolo = s.mode === 'runner_solo' && target.isLocal;

      if (localDiedInSolo) {
        get().triggerSlowMoEnd('sniper', isHeadshot ? 'HEADSHOT İLE ELENDİN!' : 'SNIPER SENİ VURDU!');
      } else if (!anyAlive) {
        const anyEscaped = allRunners.some((r) => r.escaped);
        get().triggerSlowMoEnd(
          anyEscaped ? 'runners' : 'sniper',
          anyEscaped ? 'KAÇANLAR KAPIYA ULAŞTI!' : 'TÜM KAÇANLAR ETKİSİZ HALE GETİRİLDİ!'
        );
      }
    }
  },

  escapeRunner: (id) => {
    const s = get();
    const target = s.runners[id];
    if (!target || !target.alive || target.escaped) return;
    if (s.gateOpenRatio <= 0.08) return;

    const updatedRunners = {
      ...s.runners,
      [id]: { ...target, escaped: true },
    };

    set({ runners: updatedRunners });
    get().addKillfeed({
      killer: 'SAFE GATE',
      victim: target.name,
      headshot: false,
      escaped: true,
    });

    // Local runner escaping wins immediately in runner_solo, or if last runner escapes
    const allRunners = Object.values(updatedRunners);
    const anyStillRunning = allRunners.some((r) => r.alive && !r.escaped);
    if ((s.mode === 'runner_solo' && target.isLocal) || !anyStillRunning) {
      get().triggerSlowMoEnd('runners', `${target.name} GÜVENLİ KAPIDAN GEÇTİ!`);
    }
  },

  damageCrate: (id) => {
    let shattered = false;
    set((s) => ({
      crates: s.crates.map((c) => {
        if (c.id !== id || c.broken) return c;
        const nextHp = c.hp - 1;
        if (nextHp <= 0) {
          shattered = true;
          return { ...c, hp: 0, broken: true };
        }
        return { ...c, hp: nextHp };
      }),
    }));
    return shattered;
  },

  collectPickup: (id) => {
    const p = get().pickups.find((x) => x.id === id && x.available);
    if (!p) return;
    set((s) => ({
      inventory: p.type,
      pickups: s.pickups.map((x) => (x.id === id ? { ...x, available: false } : x)),
    }));
  },

  spawnSmoke: (position, confetti = false, duration = 8000) =>
    set((s) => ({
      smokes: [
        ...s.smokes,
        {
          id: `smoke-${Date.now()}-${Math.random()}`,
          position,
          radius: confetti ? 4.8 : 4.5,
          createdAt: performance.now(),
          duration,
          confetti,
        },
      ],
    })),

  spawnDecoy: (position) =>
    set((s) => ({
      decoys: [
        ...s.decoys,
        {
          id: `decoy-${Date.now()}-${Math.random()}`,
          position,
          createdAt: performance.now(),
          duration: 4500,
        },
      ],
    })),

  spawnTracer: (from, to, isHeadshot) =>
    set((s) => ({
      tracers: [
        ...s.tracers.slice(-6),
        {
          id: `tr-${Date.now()}-${Math.random()}`,
          from,
          to,
          createdAt: performance.now(),
          isHeadshot,
        },
      ],
    })),

  spawnImpact: (position, color = '#ffaa44') =>
    set((s) => ({
      impacts: [
        ...s.impacts.slice(-10),
        {
          id: `imp-${Date.now()}-${Math.random()}`,
          position,
          color,
          createdAt: performance.now(),
        },
      ],
    })),

  addKillfeed: (entry) =>
    set((s) => ({
      killfeed: [
        { ...entry, id: `kf-${Date.now()}-${Math.random()}`, timestamp: performance.now() },
        ...s.killfeed,
      ].slice(0, 5),
    })),

  tickMatch: (dt) => {
    const s = get();
    if (s.phase !== 'playing') return;

    const now = performance.now();

    if (s.freezeTimer > 0) {
      const nextFreeze = Math.max(0, s.freezeTimer - dt);
      set({ freezeTimer: nextFreeze });
      return;
    }

    const nextTime = Math.max(0, s.timeLeft - dt);
    const alarmActive = nextTime <= 30 && nextTime > 0;
    const gateOpenRatio = nextTime <= 30 ? Math.max(0, nextTime / 30) : 1;

    const breathCooldown = Math.max(0, s.breathCooldown - dt);
    const thermalCooldown = Math.max(0, s.thermalCooldown - dt);
    const prevAbilityCd = s.abilityCooldown;
    const abilityCooldown = Math.max(0, prevAbilityCd - dt);
    const abilityReadyFlash = prevAbilityCd > 0 && abilityCooldown === 0 ? now : s.abilityReadyFlash;

    const smokes = pruneIfExpired(s.smokes, (sm) => now - sm.createdAt < sm.duration);
    const decoys = pruneIfExpired(s.decoys, (dc) => now - dc.createdAt < dc.duration);
    const tracers = pruneIfExpired(s.tracers, (tr) => now - tr.createdAt < 450);
    const impacts = pruneIfExpired(s.impacts, (im) => now - im.createdAt < 550);
    const killfeed = pruneIfExpired(s.killfeed, (k) => now - k.timestamp < 7000);
    const hitmarker = s.hitmarker && now - s.hitmarker.timestamp < 420 ? s.hitmarker : null;
    const clones = pruneIfExpired(s.clones, (c) => c.alive && now < c.expiresAt);
    const popupBoxes = pruneIfExpired(s.popupBoxes, (b) => !b.broken && now < b.expiresAt);
    const shockwaves = pruneIfExpired(s.shockwaves, (sw) => now - sw.createdAt < 700);
    const chaosToast = s.chaosToast && now - s.chaosToast.timestamp < 2400 ? s.chaosToast : null;

    set({
      timeLeft: nextTime,
      alarmActive,
      gateOpenRatio,
      breathCooldown,
      thermalCooldown,
      abilityCooldown,
      abilityReadyFlash,
      smokes,
      decoys,
      tracers,
      impacts,
      killfeed,
      hitmarker,
      clones,
      popupBoxes,
      shockwaves,
      chaosToast,
    });

    if (nextTime <= 0) {
      const anyEscaped = Object.values(s.runners).some((r) => r.escaped);
      get().triggerSlowMoEnd(
        anyEscaped ? 'runners' : 'sniper',
        anyEscaped ? 'SÜRE DOLDU — KAÇANLAR BAŞARDI!' : 'SÜRE DOLDU — KAPI KAPANDI!'
      );
    }
  },

  triggerSlowMoEnd: (winner, endReason) => {
    if (get().phase !== 'playing') return;
    set({
      phase: 'slowmo',
      timeScale: 0.25,
      winner,
      endReason,
    });
    scheduleMatchTimer(() => {
      if (get().phase === 'slowmo') {
        set({ phase: 'ended', timeScale: 1 });
      }
    }, 2000);
  },

  setInputMode: (inputMode) => set({ inputMode }),

  updateSettings: (patch) =>
    set((s) => ({
      settings: { ...s.settings, ...patch },
    })),
}));
