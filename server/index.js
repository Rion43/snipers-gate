import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';

const app = express();
app.use(cors());

app.get('/', (_req, res) => {
  res.json({ ok: true, service: 'snipers-gate-socket', rooms: rooms.size });
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'snipers-gate-socket', rooms: rooms.size });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingInterval: 10000,
  pingTimeout: 20000,
  perMessageDeflate: false,
});

const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function broadcastRoom(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;
  io.to(roomCode).emit('room:update', {
    roomCode,
    hostId: room.hostId,
    partyMode: room.partyMode || 'sniper',
    mapId: room.mapId || 'toyroom',
    chaosMode: Boolean(room.chaosMode),
    players: Array.from(room.players.values()),
  });
}

io.on('connection', (socket) => {
  let currentRoom = null;

  const leaveCurrentRoom = () => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (room) {
      room.players.delete(socket.id);
      socket.leave(currentRoom);
      if (room.players.size === 0) {
        rooms.delete(currentRoom);
      } else {
        if (room.hostId === socket.id) {
          room.hostId = Array.from(room.players.keys())[0];
        }
        io.to(currentRoom).emit('player:left', { id: socket.id });
        broadcastRoom(currentRoom);
      }
    }
    currentRoom = null;
  };

  socket.on('room:create', (payload, cb) => {
    const { name, characterId, mapId, chaosMode, partyMode } = payload || {};
    leaveCurrentRoom();
    const code = generateRoomCode();
    const players = new Map();
    players.set(socket.id, {
      id: socket.id,
      name: (name || 'OYUNCU').slice(0, 14),
      role: 'sniper',
      characterId: characterId || 'boss',
    });
    rooms.set(code, {
      hostId: socket.id,
      players,
      started: false,
      partyMode: partyMode || 'sniper',
      mapId: mapId || 'toyroom',
      chaosMode: Boolean(chaosMode),
    });
    currentRoom = code;
    socket.join(code);
    cb?.({ ok: true, roomCode: code, role: 'sniper' });
    broadcastRoom(code);
  });

  socket.on('room:setMode', (payload) => {
    const { partyMode, mapId, chaosMode } = payload || {};
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room || room.hostId !== socket.id) return;
    if (partyMode) room.partyMode = partyMode;
    if (mapId) room.mapId = mapId;
    if (typeof chaosMode === 'boolean') room.chaosMode = chaosMode;
    broadcastRoom(currentRoom);
  });

  socket.on('room:join', (payload, cb) => {
    const { roomCode, name, characterId } = payload || {};
    const code = String(roomCode || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      cb?.({ ok: false, error: 'Oda bulunamadı!' });
      return;
    }
    if (room.players.size >= 8) {
      cb?.({ ok: false, error: 'Oda dolu (maks. 8 oyuncu)!' });
      return;
    }
    leaveCurrentRoom();
    const hasSniper = Array.from(room.players.values()).some((p) => p.role === 'sniper');
    const role = hasSniper ? 'runner' : 'sniper';
    room.players.set(socket.id, {
      id: socket.id,
      name: (name || 'RUNNER').slice(0, 14),
      role,
      characterId: characterId || 'boss',
    });
    currentRoom = code;
    socket.join(code);
    cb?.({ ok: true, roomCode: code, role, mapId: room.mapId, chaosMode: room.chaosMode, partyMode: room.partyMode || 'sniper' });
    if (room.voicePack && Object.keys(room.voicePack).length > 0) {
      socket.emit('voice:pack', room.voicePack);
    }
    broadcastRoom(code);
  });

  socket.on('room:toggleRole', () => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;
    const player = room.players.get(socket.id);
    if (!player) return;

    if (player.role === 'runner') {
      // Swap sniper role if another player currently holds it
      for (const p of room.players.values()) {
        if (p.role === 'sniper') p.role = 'runner';
      }
      player.role = 'sniper';
    } else {
      player.role = 'runner';
    }
    broadcastRoom(currentRoom);
  });

  socket.on('match:start', (opts) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room || room.hostId !== socket.id) return;
    if (opts?.partyMode) room.partyMode = opts.partyMode;
    if (opts?.mapId) room.mapId = opts.mapId;
    if (typeof opts?.chaosMode === 'boolean') room.chaosMode = opts.chaosMode;
    const mode = room.partyMode || 'sniper';
    // Ensure valid Sniper vs Runner roles when starting Sniper mode with 2+ players
    if (mode === 'sniper' && room.players.size >= 2) {
      const list = Array.from(room.players.values());
      const snipers = list.filter((p) => p.role === 'sniper');
      const runners = list.filter((p) => p.role === 'runner');
      if (snipers.length === 0) {
        list[0].role = 'sniper';
      } else if (runners.length === 0) {
        list[list.length - 1].role = 'runner';
      }
    }
    room.started = true;
    io.to(currentRoom).emit('match:started', {
      players: Array.from(room.players.values()),
      partyMode: mode,
      mapId: room.mapId,
      chaosMode: room.chaosMode,
      hostId: room.hostId,
    });
  });

  // Party modes (Sumo, Color Drop, Crown): Client -> Host input relay & Host -> Clients snapshot relay
  socket.on('party:input', (input) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room || !room.hostId || room.hostId === socket.id) return;
    io.to(room.hostId).emit('party:input', { id: socket.id, ...input });
  });

  socket.on('party:snapshot', (snapshot) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room || room.hostId !== socket.id) return;
    socket.to(currentRoom).emit('party:snapshot', snapshot);
  });

  socket.on('player:state', (state) => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit('player:state', { id: socket.id, ...state });
  });

  socket.on('sniper:laser', (payload) => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit('sniper:laser', payload);
  });

  socket.on('item:smoke', (payload) => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit('item:smoke', payload);
  });

  socket.on('item:decoy', (payload) => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit('item:decoy', payload);
  });

  // Sync custom Voice Studio recordings to everyone in the multiplayer room!
  socket.on('voice:pack', (pack) => {
    if (!currentRoom || !pack || typeof pack !== 'object') return;
    const room = rooms.get(currentRoom);
    if (!room) return;
    if (!room.voicePack) room.voicePack = {};
    for (const [k, v] of Object.entries(pack)) {
      if (typeof v === 'string' && v.startsWith('data:audio/') && v.length < 2_200_000) {
        room.voicePack[k] = v;
      }
    }
    socket.to(currentRoom).emit('voice:pack', room.voicePack);
  });

  socket.on('combat:hit', (payload) => {
    const { targetId, hitZone } = payload || {};
    if (!currentRoom || !targetId) return;
    const room = rooms.get(currentRoom);
    const killer = room?.players.get(socket.id);
    if (!killer || killer.role !== 'sniper') return;
    socket.to(currentRoom).emit('combat:hit', {
      targetId,
      hitZone,
      killerName: killer.name || 'SNIPER',
    });
  });

  socket.on('runner:escaped', () => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit('runner:escaped', { id: socket.id });
  });

  socket.on('room:leave', leaveCurrentRoom);
  socket.on('disconnect', leaveCurrentRoom);
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`[SNIPER'S GATE] Socket.io server listening on port ${PORT}`);
});
