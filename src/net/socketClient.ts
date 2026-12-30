import { io, Socket } from 'socket.io-client';
import { CharacterId, PartyMode, PlayerRole, RunnerState, Stance, useGameStore } from '../store/gameStore';
import { getMapBounds, MapId } from '../game/mapData';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/AudioManager';
import { exportVoicePack, VoiceEventId } from '../audio/voiceStudioDB';

export interface RemotePartyInput {
  moveX: number;
  moveY: number;
  camYaw: number;
  punch: boolean;
  dash: boolean;
  jump: boolean;
  ability: boolean;
  updatedAt: number;
}

export interface PartySnapshotPayload {
  mode: 'sumo' | 'colorDrop' | 'crown';
  data: Record<string, unknown>;
}

type SnapshotListener = (payload: PartySnapshotPayload) => void;

class SocketClient {
  private socket: Socket | null = null;
  public remotePartyInputs = new Map<string, RemotePartyInput>();
  private snapshotListeners = new Set<SnapshotListener>();

  public getSocketId(): string | null {
    return this.socket?.id ?? null;
  }

  public onPartySnapshot(cb: SnapshotListener): () => void {
    this.snapshotListeners.add(cb);
    return () => {
      this.snapshotListeners.delete(cb);
    };
  }

  public consumeRemotePartyInput(id: string): RemotePartyInput | null {
    const cur = this.remotePartyInputs.get(id);
    if (!cur) return null;
    const out: RemotePartyInput = { ...cur };
    // Edge-triggered actions are consumed once per tick on host
    cur.punch = false;
    cur.dash = false;
    cur.jump = false;
    cur.ability = false;
    return out;
  }

  public clearRemotePartyInputs() {
    this.remotePartyInputs.clear();
  }

  public getServerUrl(): string {
    const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SOCKET_URL;
    if (envUrl && envUrl.trim()) {
      return envUrl.trim().replace(/\/+$/, '');
    }
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    return `http://${host}:3001`;
  }

  public warmupServer() {
    const url = this.getServerUrl();
    if (!url.startsWith('https://')) return;
    // Silently wake up Render free-tier server while player is in the Main Menu!
    fetch(`${url}/health`, { mode: 'cors' }).catch(() => {});
  }

  public connect(): Socket {
    if (this.socket) {
      if (!this.socket.connected) this.socket.connect();
      return this.socket;
    }

    const url = this.getServerUrl();
    this.socket = io(url, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1200,
      timeout: 25000,
    });

    this.socket.on('connect', () => {
      useGameStore.getState().setConnected(true);
    });

    this.socket.on('disconnect', () => {
      useGameStore.getState().setConnected(false);
    });

    this.socket.on(
      'room:update',
      (payload: {
        roomCode?: string;
        hostId?: string;
        partyMode?: PartyMode;
        mapId?: MapId;
        chaosMode?: boolean;
        players: { id: string; name: string; role: PlayerRole; characterId?: CharacterId }[];
      }) => {
        const store = useGameStore.getState();
        store.setLobbyPlayers(payload.players);
        const myId = this.socket?.id;
        const me = payload.players.find((p) => p.id === myId);
        const patch: Partial<ReturnType<typeof useGameStore.getState>> = {};
        if (me) patch.role = me.role;
        if (payload.hostId) patch.isHost = payload.hostId === myId;
        if (payload.partyMode && store.phase === 'lobby') patch.partyMode = payload.partyMode;
        if (payload.mapId && store.phase === 'lobby') patch.selectedMap = payload.mapId;
        if (typeof payload.chaosMode === 'boolean' && store.phase === 'lobby') patch.chaosMode = payload.chaosMode;
        if (Object.keys(patch).length > 0) {
          useGameStore.setState(patch);
        }
      }
    );

    this.socket.on('player:left', (payload: { id: string }) => {
      this.remotePartyInputs.delete(payload.id);
      const st = useGameStore.getState();
      if (st.mode === 'multiplayer' && st.partyMode === 'sniper' && st.runners[payload.id]) {
        st.updateRunner(payload.id, { alive: false, hp: 0 });
      }
    });

    this.socket.on(
      'match:started',
      (payload: {
        players: { id: string; name: string; role: PlayerRole; characterId?: CharacterId }[];
        partyMode?: PartyMode;
        mapId?: MapId;
        chaosMode?: boolean;
        hostId?: string;
      }) => {
        const store = useGameStore.getState();
        if (store.mode !== 'multiplayer' || !store.roomCode) return;
        const syncedPartyMode: PartyMode = payload.partyMode || store.partyMode || 'sniper';
        const syncedMap: MapId = payload.mapId || store.selectedMap;
        const syncedChaos = typeof payload.chaosMode === 'boolean' ? payload.chaosMode : store.chaosMode;
        const myId = this.socket?.id || 'local';
        const isHostNow = payload.hostId ? payload.hostId === myId : store.isHost;

        store.setSelectedMap(syncedMap);
        store.setChaosMode(syncedChaos);
        useGameStore.setState({ isHost: isHostNow, lobbyPlayers: payload.players });
        this.clearRemotePartyInputs();

        if (syncedPartyMode !== 'sniper') {
          useGameStore.getState().startMultiplayerPartyMode(syncedPartyMode);
          return;
        }

        const bounds = getMapBounds(syncedMap);
        const me = payload.players.find((p) => p.id === myId);
        const myRole: PlayerRole = me?.role ?? 'runner';

        const runners: RunnerState[] = payload.players
          .filter((p) => p.role === 'runner')
          .map((p, idx) => ({
            id: p.id === myId ? 'local' : p.id,
            name: p.name,
            isLocal: p.id === myId,
            isBot: false,
            characterId: p.characterId || (['boss', 'claire', 'vegas'] as const)[idx % 3],
            position: [(idx - 1) * 2.2, 0, bounds.runnerSpawnZ],
            rotationY: Math.PI,
            stance: 'stand',
            hp: 2,
            alive: true,
            escaped: false,
            emoting: false,
            speed: 0,
          }));

        useGameStore.getState().startMultiplayerMatch(myRole, runners);
      }
    );

    this.socket.on(
      'player:state',
      (payload: {
        id: string;
        position: [number, number, number];
        rotationY: number;
        stance: Stance;
        speed: number;
        emoting: boolean;
      }) => {
        if (useGameStore.getState().mode !== 'multiplayer') return;
        useGameStore.getState().updateRunner(payload.id, {
          position: payload.position,
          rotationY: payload.rotationY,
          stance: payload.stance,
          speed: payload.speed,
          emoting: payload.emoting,
        });
      }
    );

    this.socket.on(
      'sniper:laser',
      (payload: { start: [number, number, number]; end: [number, number, number] }) => {
        const st = useGameStore.getState();
        if (st.mode !== 'multiplayer' || st.role === 'sniper') return;
        st.setSniperLaser(payload.start, payload.end, true);
      }
    );

    this.socket.on('item:smoke', (payload: { position: [number, number, number] }) => {
      if (useGameStore.getState().mode !== 'multiplayer') return;
      useGameStore.getState().spawnSmoke(payload.position);
      soundEngine.playSmokeHiss();
    });

    this.socket.on('item:decoy', (payload: { position: [number, number, number] }) => {
      if (useGameStore.getState().mode !== 'multiplayer') return;
      useGameStore.getState().spawnDecoy(payload.position);
      soundEngine.playDecoyClatter();
    });

    this.socket.on(
      'combat:hit',
      (payload: { targetId: string; hitZone: 'head' | 'body'; killerName: string }) => {
        if (useGameStore.getState().mode !== 'multiplayer') return;
        const myId = this.socket?.id;
        const resolvedId = payload.targetId === myId ? 'local' : payload.targetId;
        useGameStore.getState().damageRunner(resolvedId, payload.hitZone, payload.killerName);
        if (payload.hitZone === 'head') soundEngine.playHeadshotDing();
        else soundEngine.playBodyHit();
      }
    );

    this.socket.on('runner:escaped', (payload: { id: string }) => {
      if (useGameStore.getState().mode !== 'multiplayer') return;
      const myId = this.socket?.id;
      const resolvedId = payload.id === myId ? 'local' : payload.id;
      useGameStore.getState().escapeRunner(resolvedId);
      soundEngine.playGateSuccess();
    });

    this.socket.on('voice:pack', (pack: Partial<Record<VoiceEventId, string>>) => {
      audioManager.setSharedVoicePack(pack);
    });

    this.socket.on('party:input', (payload: { id: string } & Partial<RemotePartyInput>) => {
      if (useGameStore.getState().mode !== 'multiplayer') return;
      const prev = this.remotePartyInputs.get(payload.id) ?? {
        moveX: 0,
        moveY: 0,
        camYaw: 0,
        punch: false,
        dash: false,
        jump: false,
        ability: false,
        updatedAt: 0,
      };
      this.remotePartyInputs.set(payload.id, {
        moveX: payload.moveX ?? prev.moveX,
        moveY: payload.moveY ?? prev.moveY,
        camYaw: payload.camYaw ?? prev.camYaw,
        punch: prev.punch || Boolean(payload.punch),
        dash: prev.dash || Boolean(payload.dash),
        jump: prev.jump || Boolean(payload.jump),
        ability: prev.ability || Boolean(payload.ability),
        updatedAt: performance.now(),
      });
    });

    this.socket.on('party:snapshot', (payload: PartySnapshotPayload) => {
      if (useGameStore.getState().mode !== 'multiplayer') return;
      this.snapshotListeners.forEach((cb) => cb(payload));
    });

    return this.socket;
  }

  public async broadcastVoicePack() {
    if (!this.socket || !this.socket.connected) return;
    const pack = await exportVoicePack();
    if (Object.keys(pack).length > 0) {
      this.socket.emit('voice:pack', pack);
    }
  }

  public createRoom(playerName: string, onResult: (res: { ok: boolean; roomCode?: string; error?: string }) => void) {
    const s = this.connect();
    const st = useGameStore.getState();
    s.emit(
      'room:create',
      {
        name: playerName,
        characterId: st.selectedCharacter,
        mapId: st.selectedMap,
        chaosMode: st.chaosMode,
        partyMode: st.partyMode,
      },
      (res: { ok: boolean; roomCode?: string; error?: string }) => {
        if (res.ok) void this.broadcastVoicePack();
        onResult(res);
      }
    );
  }

  public joinRoom(
    roomCode: string,
    playerName: string,
    onResult: (res: { ok: boolean; roomCode?: string; role?: PlayerRole; partyMode?: PartyMode; error?: string }) => void
  ) {
    const s = this.connect();
    const st = useGameStore.getState();
    s.emit(
      'room:join',
      { roomCode: roomCode.toUpperCase(), name: playerName, characterId: st.selectedCharacter },
      onResult
    );
  }

  public setRoomMode(partyMode: PartyMode, mapId?: MapId, chaosMode?: boolean) {
    this.socket?.emit('room:setMode', { partyMode, mapId, chaosMode });
  }

  public toggleRole() {
    this.socket?.emit('room:toggleRole');
  }

  public startMatch() {
    const st = useGameStore.getState();
    this.socket?.emit('match:start', {
      partyMode: st.partyMode,
      mapId: st.selectedMap,
      chaosMode: st.chaosMode,
    });
  }

  public leaveRoom() {
    this.clearRemotePartyInputs();
    this.socket?.emit('room:leave');
  }

  public sendPlayerState(state: {
    position: [number, number, number];
    rotationY: number;
    stance: Stance;
    speed: number;
    emoting: boolean;
  }) {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('player:state', state);
  }

  public sendLaser(start: [number, number, number], end: [number, number, number]) {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('sniper:laser', { start, end });
  }

  public sendSmoke(position: [number, number, number]) {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('item:smoke', { position });
  }

  public sendDecoy(position: [number, number, number]) {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('item:decoy', { position });
  }

  public sendHit(targetId: string, hitZone: 'head' | 'body') {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('combat:hit', { targetId, hitZone });
  }

  public sendEscape() {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('runner:escaped');
  }

  public sendPartyInput(input: Omit<RemotePartyInput, 'updatedAt'>) {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('party:input', input);
  }

  public sendPartySnapshot(mode: 'sumo' | 'colorDrop' | 'crown', data: Record<string, unknown>) {
    if (useGameStore.getState().mode !== 'multiplayer') return;
    this.socket?.emit('party:snapshot', { mode, data });
  }
}

export const socketClient = new SocketClient();
