import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const app = express();
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface OnlineExplorer {
  clientId: string;
  uid: string;
  displayName: string;
  house: string;
  guildId: string;
  location: string;
  ws: WebSocket;
}

interface CoopPuzzleRoom {
  roomId: string;
  puzzleKey: 'cipher-dial' | 'alchemy-grid' | 'chronicle-cryptogram';
  rings: number[]; // for cipher-dial (4 rings, 0-7)
  gridAngles: number[]; // for alchemy-grid (16 tiles, 0/90/180/270)
  cryptogramSlots: Record<string, string>; // symbol -> letter
  solved: boolean;
  lastActor: string;
  participants: Array<{ uid: string; displayName: string; house: string }>;
}

interface DuelRoom {
  roomId: string;
  hostUid: string;
  hostName: string;
  hostHouse: string;
  guestUid: string | null;
  guestName: string | null;
  guestHouse: string | null;
  status: 'waiting' | 'active' | 'finished';
  state: unknown;
  updatedAt: number;
}

const clients = new Map<string, OnlineExplorer>();
const duelRooms = new Map<string, DuelRoom>();

const INITIAL_ALCHEMY_ANGLES = [
  90, 180, 90, 0,
  0, 90, 180, 90,
  90, 0, 270, 90,
  180, 90, 0, 90,
];

const puzzleRooms = new Map<string, CoopPuzzleRoom>([
  [
    'cipher-dial',
    {
      roomId: 'cipher-dial',
      puzzleKey: 'cipher-dial',
      rings: [2, 5, 1, 6],
      gridAngles: [...INITIAL_ALCHEMY_ANGLES],
      cryptogramSlots: {},
      solved: false,
      lastActor: '',
      participants: [],
    },
  ],
  [
    'alchemy-grid',
    {
      roomId: 'alchemy-grid',
      puzzleKey: 'alchemy-grid',
      rings: [0, 0, 0, 0],
      gridAngles: [...INITIAL_ALCHEMY_ANGLES],
      cryptogramSlots: {},
      solved: false,
      lastActor: '',
      participants: [],
    },
  ],
  [
    'chronicle-cryptogram',
    {
      roomId: 'chronicle-cryptogram',
      puzzleKey: 'chronicle-cryptogram',
      rings: [0, 0, 0, 0],
      gridAngles: [...INITIAL_ALCHEMY_ANGLES],
      cryptogramSlots: { '☉': 'S', '☽': '?', '✦': '?', '❖': '?', '⚑': '?' },
      solved: false,
      lastActor: '',
      participants: [],
    },
  ],
]);

const CIPHER_TARGET = [0, 4, 2, 6];

// 4x4 grid pipe shapes: 'S' = straight (0deg: W-E, 90deg: N-S), 'C' = corner (0deg: N-E, 90deg: E-S, 180deg: S-W, 270deg: W-N)
const ALCHEMY_SHAPES: Array<'S' | 'C'> = [
  'S', 'S', 'C', 'C',
  'C', 'S', 'S', 'C',
  'C', 'S', 'C', 'C',
  'S', 'C', 'S', 'C',
];

type Dir = 'N' | 'E' | 'S' | 'W';
const OPPOSITE: Record<Dir, Dir> = { N: 'S', S: 'N', E: 'W', W: 'E' };

function getOpenPorts(shape: 'S' | 'C', angle: number): Dir[] {
  const norm = ((angle % 360) + 360) % 360;
  if (shape === 'S') {
    return norm === 0 || norm === 180 ? ['W', 'E'] : ['N', 'S'];
  }
  if (norm === 0) return ['N', 'E'];
  if (norm === 90) return ['E', 'S'];
  if (norm === 180) return ['S', 'W'];
  return ['W', 'N'];
}

function checkAlchemySolved(angles: number[]): boolean {
  // Must enter tile 0 from W, and exit tile 15 to E
  if (!getOpenPorts(ALCHEMY_SHAPES[0], angles[0]).includes('W')) return false;
  const visited = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const ports = getOpenPorts(ALCHEMY_SHAPES[curr], angles[curr]);
    if (curr === 15 && ports.includes('E')) {
      return true;
    }
    const r = Math.floor(curr / 4);
    const c = curr % 4;
    for (const dir of ports) {
      let nr = r;
      let nc = c;
      if (dir === 'N') nr -= 1;
      if (dir === 'S') nr += 1;
      if (dir === 'W') nc -= 1;
      if (dir === 'E') nc += 1;
      if (nr < 0 || nr >= 4 || nc < 0 || nc >= 4) continue;
      const nextIdx = nr * 4 + nc;
      if (visited.has(nextIdx)) continue;
      const nextPorts = getOpenPorts(ALCHEMY_SHAPES[nextIdx], angles[nextIdx]);
      if (nextPorts.includes(OPPOSITE[dir])) {
        visited.add(nextIdx);
        queue.push(nextIdx);
      }
    }
  }
  return false;
}

const CRYPTOGRAM_TARGET: Record<string, string> = {
  '☉': 'S',
  '☽': 'O',
  '✦': 'L',
  '❖': 'I',
  '⚑': 'S',
};

function broadcastAll(payload: unknown) {
  const msg = JSON.stringify(payload);
  for (const client of clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msg);
    }
  }
}

function getPresenceList() {
  const seen = new Map<string, { uid: string; displayName: string; house: string; guildId: string; location: string }>();
  for (const c of clients.values()) {
    if (c.uid) {
      seen.set(c.uid, {
        uid: c.uid,
        displayName: c.displayName,
        house: c.house,
        guildId: c.guildId,
        location: c.location,
      });
    }
  }
  return Array.from(seen.values());
}

function getOpenDuelsList() {
  return Array.from(duelRooms.values()).map((r) => ({
    roomId: r.roomId,
    hostUid: r.hostUid,
    hostName: r.hostName,
    hostHouse: r.hostHouse,
    guestUid: r.guestUid,
    guestName: r.guestName,
    status: r.status,
    updatedAt: r.updatedAt,
  }));
}

function serializePuzzleRooms() {
  const obj: Record<string, CoopPuzzleRoom> = {};
  for (const [k, v] of puzzleRooms.entries()) {
    obj[k] = v;
  }
  return obj;
}

wss.on('connection', (ws) => {
  const clientId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  clients.set(clientId, {
    clientId,
    uid: '',
    displayName: 'Guest Explorer',
    house: 'solis',
    guildId: '',
    location: 'Lobby',
    ws,
  });

  ws.send(
    JSON.stringify({
      type: 'sync:init',
      presence: getPresenceList(),
      puzzles: serializePuzzleRooms(),
      duelRooms: getOpenDuelsList(),
    })
  );

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { type: string; [key: string]: unknown };
      const client = clients.get(clientId);
      if (!client) return;

      if (msg.type === 'presence:identify') {
        client.uid = String(msg.uid || '');
        client.displayName = String(msg.displayName || 'Explorer').slice(0, 40);
        client.house = String(msg.house || 'solis');
        client.guildId = String(msg.guildId || '');
        client.location = String(msg.location || 'Vault Atlas');
        broadcastAll({ type: 'presence:update', presence: getPresenceList() });
        return;
      }

      if (msg.type === 'chat:send') {
        broadcastAll({
          type: 'chat:message',
          message: msg.message,
        });
        return;
      }

      if (msg.type === 'trade:notify') {
        broadcastAll({
          type: 'trade:ping',
          summary: String(msg.summary || 'New marketplace activity'),
          actorUid: client.uid,
        });
        return;
      }

      if (msg.type === 'puzzle:join') {
        const roomId = String(msg.roomId || 'cipher-dial');
        const room = puzzleRooms.get(roomId);
        if (!room || !client.uid) return;
        if (!room.participants.some((p) => p.uid === client.uid)) {
          room.participants.push({
            uid: client.uid,
            displayName: client.displayName,
            house: client.house,
          });
        }
        broadcastAll({ type: 'puzzle:update', room });
        return;
      }

      if (msg.type === 'puzzle:action') {
        const roomId = String(msg.roomId || '');
        const room = puzzleRooms.get(roomId);
        if (!room) return;
        const actor = String(msg.actorName || client.displayName || 'Explorer');
        room.lastActor = actor;

        if (roomId === 'cipher-dial' && typeof msg.ringIndex === 'number') {
          const idx = msg.ringIndex;
          const delta = Number(msg.delta || 1);
          if (idx >= 0 && idx < 4) {
            room.rings[idx] = (room.rings[idx] + delta + 8) % 8;
            room.solved = room.rings.every((val, i) => val === CIPHER_TARGET[i]);
          }
        } else if (roomId === 'alchemy-grid' && typeof msg.tileIndex === 'number') {
          const idx = msg.tileIndex;
          if (idx >= 0 && idx < 16) {
            room.gridAngles[idx] = (room.gridAngles[idx] + 90) % 360;
            room.solved = checkAlchemySolved(room.gridAngles);
          }
        } else if (roomId === 'chronicle-cryptogram' && typeof msg.symbol === 'string' && typeof msg.letter === 'string') {
          const sym = msg.symbol;
          const letter = msg.letter.toUpperCase().slice(0, 1);
          if (sym in CRYPTOGRAM_TARGET) {
            room.cryptogramSlots[sym] = letter;
            room.solved = Object.entries(CRYPTOGRAM_TARGET).every(
              ([k, target]) => room.cryptogramSlots[k] === target
            );
          }
        } else if (msg.reset === true) {
          if (roomId === 'cipher-dial') {
            room.rings = [2, 5, 1, 6];
          } else if (roomId === 'alchemy-grid') {
            room.gridAngles = [...INITIAL_ALCHEMY_ANGLES];
          } else if (roomId === 'chronicle-cryptogram') {
            room.cryptogramSlots = { '☉': 'S', '☽': '?', '✦': '?', '❖': '?', '⚑': '?' };
          }
          room.solved = false;
        }

        broadcastAll({ type: 'puzzle:update', room });
        return;
      }

      if (msg.type === 'duel:create') {
        const roomId = `duel_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
        const room: DuelRoom = {
          roomId,
          hostUid: client.uid || clientId,
          hostName: String(msg.hostName || client.displayName || 'Archivist'),
          hostHouse: String(msg.hostHouse || client.house || 'solis'),
          guestUid: null,
          guestName: null,
          guestHouse: null,
          status: 'waiting',
          state: msg.initialState || null,
          updatedAt: Date.now(),
        };
        duelRooms.set(roomId, room);
        broadcastAll({ type: 'duel:rooms', duelRooms: getOpenDuelsList() });
        ws.send(JSON.stringify({ type: 'duel:joined', room }));
        return;
      }

      if (msg.type === 'duel:join') {
        const roomId = String(msg.roomId || '');
        const room = duelRooms.get(roomId);
        if (!room) return;
        if (!room.guestUid && room.hostUid !== (client.uid || clientId)) {
          room.guestUid = client.uid || clientId;
          room.guestName = String(msg.guestName || client.displayName || 'Challenger');
          room.guestHouse = String(msg.guestHouse || client.house || 'lumen');
          room.status = 'active';
          room.updatedAt = Date.now();
        }
        broadcastAll({ type: 'duel:rooms', duelRooms: getOpenDuelsList() });
        broadcastAll({ type: 'duel:state', roomId: room.roomId, room });
        return;
      }

      if (msg.type === 'duel:sync') {
        const roomId = String(msg.roomId || '');
        const room = duelRooms.get(roomId);
        if (!room) return;
        room.state = msg.state;
        if (msg.status === 'finished' || msg.status === 'active') {
          room.status = msg.status;
        }
        room.updatedAt = Date.now();
        broadcastAll({ type: 'duel:state', roomId: room.roomId, room });
        return;
      }
    } catch (err) {
      console.error('WebSocket message error:', err);
    }
  });

  ws.on('close', () => {
    const leaving = clients.get(clientId);
    clients.delete(clientId);
    if (leaving?.uid) {
      for (const room of puzzleRooms.values()) {
        room.participants = room.participants.filter((p) => p.uid !== leaving.uid);
      }
      broadcastAll({ type: 'presence:update', presence: getPresenceList() });
    }
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, onlineExplorers: getPresenceList().length });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Inkbound server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
