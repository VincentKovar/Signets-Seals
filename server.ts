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
  puzzleScope: string;
  ws: WebSocket;
}

type PuzzleKey = 'cipher-dial' | 'alchemy-grid' | 'chronicle-cryptogram';

interface CoopPuzzleRoom {
  roomId: string;
  scope: string;
  puzzleKey: PuzzleKey;
  rings: number[]; // for cipher-dial (4 rings, 0-7)
  gridAngles: number[]; // for alchemy-grid (16 tiles, 0/90/180/270)
  cryptogramSlots: Record<string, string>; // symbol -> letter
  solved: boolean;
  lastActor: string;
  participants: Array<{ uid: string; displayName: string; house: string }>;
  updatedAt: number;
}

interface DuelRoom {
  roomId: string;
  hostClientId: string;
  hostUid: string;
  hostName: string;
  hostHouse: string;
  guestClientId: string | null;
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

const PUZZLE_KEYS: PuzzleKey[] = ['cipher-dial', 'alchemy-grid', 'chronicle-cryptogram'];
const puzzleRooms = new Map<string, CoopPuzzleRoom>();

function normalizePuzzleScope(rawScope: unknown, clientGuildId: string): string {
  const raw = String(rawScope || 'public').trim();
  if (!raw || raw === 'public') return 'public';
  if (raw.startsWith('guild:')) {
    const requestedGuild = raw.slice(6).trim();
    if (requestedGuild && clientGuildId && requestedGuild === clientGuildId) {
      return `guild:${requestedGuild}`;
    }
    return 'public';
  }
  if (raw.startsWith('room:')) {
    const code = raw
      .slice(5)
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 16);
    return code ? `room:${code}` : 'public';
  }
  return 'public';
}

function createDefaultPuzzleRoom(scope: string, puzzleKey: PuzzleKey): CoopPuzzleRoom {
  if (puzzleKey === 'cipher-dial') {
    return {
      roomId: 'cipher-dial',
      scope,
      puzzleKey: 'cipher-dial',
      rings: [2, 5, 1, 6],
      gridAngles: [...INITIAL_ALCHEMY_ANGLES],
      cryptogramSlots: {},
      solved: false,
      lastActor: '',
      participants: [],
      updatedAt: Date.now(),
    };
  }
  if (puzzleKey === 'alchemy-grid') {
    return {
      roomId: 'alchemy-grid',
      scope,
      puzzleKey: 'alchemy-grid',
      rings: [0, 0, 0, 0],
      gridAngles: [...INITIAL_ALCHEMY_ANGLES],
      cryptogramSlots: {},
      solved: false,
      lastActor: '',
      participants: [],
      updatedAt: Date.now(),
    };
  }
  return {
    roomId: 'chronicle-cryptogram',
    scope,
    puzzleKey: 'chronicle-cryptogram',
    rings: [0, 0, 0, 0],
    gridAngles: [...INITIAL_ALCHEMY_ANGLES],
    cryptogramSlots: { '☉': 'S', '☽': '?', '✦': '?', '❖': '?', '⚑': '?' },
    solved: false,
    lastActor: '',
    participants: [],
    updatedAt: Date.now(),
  };
}

function getOrCreatePuzzleRoom(scope: string, puzzleKey: PuzzleKey): CoopPuzzleRoom {
  const key = `${scope}::${puzzleKey}`;
  let room = puzzleRooms.get(key);
  if (!room) {
    room = createDefaultPuzzleRoom(scope, puzzleKey);
    puzzleRooms.set(key, room);
  }
  return room;
}

for (const pk of PUZZLE_KEYS) {
  getOrCreatePuzzleRoom('public', pk);
}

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

function sendToDuelRoom(room: DuelRoom, payload: unknown) {
  const msg = JSON.stringify(payload);
  const targets = new Set<WebSocket>();
  const hostConn = clients.get(room.hostClientId);
  if (hostConn && hostConn.ws.readyState === WebSocket.OPEN) targets.add(hostConn.ws);
  if (room.guestClientId) {
    const guestConn = clients.get(room.guestClientId);
    if (guestConn && guestConn.ws.readyState === WebSocket.OPEN) targets.add(guestConn.ws);
  }
  for (const c of clients.values()) {
    if (c.ws.readyState === WebSocket.OPEN && c.uid && (c.uid === room.hostUid || c.uid === room.guestUid)) {
      targets.add(c.ws);
    }
  }
  for (const sock of targets) {
    sock.send(msg);
  }
}

function pruneStaleDuels() {
  const now = Date.now();
  for (const [id, r] of duelRooms.entries()) {
    const ttl = r.status === 'finished' ? 2 * 60 * 1000 : 15 * 60 * 1000;
    if (now - r.updatedAt > ttl) {
      duelRooms.delete(id);
    }
  }
}

function getOpenDuelsList() {
  pruneStaleDuels();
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

function serializePuzzleRoomsForScope(scope: string) {
  const obj: Record<string, CoopPuzzleRoom> = {};
  for (const pk of PUZZLE_KEYS) {
    obj[pk] = getOrCreatePuzzleRoom(scope, pk);
  }
  return obj;
}

function sendToPuzzleScope(scope: string, payload: unknown) {
  const msg = JSON.stringify(payload);
  for (const client of clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN && client.puzzleScope === scope) {
      client.ws.send(msg);
    }
  }
}

function pruneStalePuzzleRooms() {
  const now = Date.now();
  for (const [key, room] of puzzleRooms.entries()) {
    if (room.scope !== 'public' && room.participants.length === 0 && now - room.updatedAt > 20 * 60 * 1000) {
      puzzleRooms.delete(key);
    }
  }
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
    puzzleScope: 'public',
    ws,
  });

  ws.send(
    JSON.stringify({
      type: 'sync:init',
      presence: getPresenceList(),
      puzzles: serializePuzzleRoomsForScope('public'),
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
        const rawMsg = msg.message && typeof msg.message === 'object' ? (msg.message as Record<string, unknown>) : null;
        if (!rawMsg) return;
        const targetGuildId = String(rawMsg.guildId || '').trim();
        const text = String(rawMsg.text || '').trim().slice(0, 280);
        if (!text) return;
        const now = Date.now();
        const safeMessage = {
          id: String(rawMsg.id || `msg_${now}_${Math.random().toString(36).slice(2, 6)}`),
          channel: targetGuildId ? `guild_${targetGuildId}` : String(rawMsg.channel || 'global'),
          guildId: targetGuildId,
          senderId: client.uid || String(rawMsg.senderId || clientId),
          senderName: (client.uid ? client.displayName : String(rawMsg.senderName || 'Explorer')).slice(0, 40),
          senderHouse: client.uid ? client.house : String(rawMsg.senderHouse || 'solis'),
          text,
          createdAt: now,
          localTimestamp: now,
        };

        if (targetGuildId) {
          if (!client.guildId || client.guildId !== targetGuildId) return;
          const serialized = JSON.stringify({ type: 'chat:message', message: safeMessage });
          for (const c of clients.values()) {
            if (c.ws.readyState === WebSocket.OPEN && c.guildId === targetGuildId) {
              c.ws.send(serialized);
            }
          }
        } else {
          broadcastAll({
            type: 'chat:message',
            message: safeMessage,
          });
        }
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
        const puzzleKey = String(msg.roomId || 'cipher-dial') as PuzzleKey;
        if (!PUZZLE_KEYS.includes(puzzleKey)) return;
        const nextScope = normalizePuzzleScope(msg.scope, client.guildId);
        const prevScope = client.puzzleScope;
        const participantId = client.uid || clientId;
        const participantName = client.uid ? client.displayName : String(msg.actorName || 'Guest Explorer').slice(0, 40);

        if (prevScope !== nextScope) {
          for (const pk of PUZZLE_KEYS) {
            const oldRoom = puzzleRooms.get(`${prevScope}::${pk}`);
            if (oldRoom) {
              const beforeLen = oldRoom.participants.length;
              oldRoom.participants = oldRoom.participants.filter((p) => p.uid !== participantId);
              if (oldRoom.participants.length !== beforeLen) {
                sendToPuzzleScope(prevScope, { type: 'puzzle:update', scope: prevScope, room: oldRoom });
              }
            }
          }
        }

        client.puzzleScope = nextScope;
        pruneStalePuzzleRooms();
        const room = getOrCreatePuzzleRoom(nextScope, puzzleKey);
        room.updatedAt = Date.now();
        if (!room.participants.some((p) => p.uid === participantId)) {
          room.participants.push({
            uid: participantId,
            displayName: participantName,
            house: client.house,
          });
        }

        ws.send(
          JSON.stringify({
            type: 'puzzle:scope_sync',
            scope: nextScope,
            puzzles: serializePuzzleRoomsForScope(nextScope),
          })
        );
        sendToPuzzleScope(nextScope, { type: 'puzzle:update', scope: nextScope, room });
        return;
      }

      if (msg.type === 'puzzle:action') {
        const puzzleKey = String(msg.roomId || '') as PuzzleKey;
        if (!PUZZLE_KEYS.includes(puzzleKey)) return;
        const scope = normalizePuzzleScope(msg.scope ?? client.puzzleScope, client.guildId);
        const room = getOrCreatePuzzleRoom(scope, puzzleKey);
        const actor = String(msg.actorName || client.displayName || 'Explorer').slice(0, 40);
        room.lastActor = actor;
        room.updatedAt = Date.now();

        if (puzzleKey === 'cipher-dial' && typeof msg.ringIndex === 'number') {
          const idx = msg.ringIndex;
          const delta = Number(msg.delta || 1);
          if (idx >= 0 && idx < 4) {
            room.rings[idx] = (room.rings[idx] + delta + 8) % 8;
            room.solved = room.rings.every((val, i) => val === CIPHER_TARGET[i]);
          }
        } else if (puzzleKey === 'alchemy-grid' && typeof msg.tileIndex === 'number') {
          const idx = msg.tileIndex;
          if (idx >= 0 && idx < 16) {
            room.gridAngles[idx] = (room.gridAngles[idx] + 90) % 360;
            room.solved = checkAlchemySolved(room.gridAngles);
          }
        } else if (puzzleKey === 'chronicle-cryptogram' && typeof msg.symbol === 'string' && typeof msg.letter === 'string') {
          const sym = msg.symbol;
          const letter = msg.letter.toUpperCase().slice(0, 1);
          if (sym in CRYPTOGRAM_TARGET) {
            room.cryptogramSlots[sym] = letter;
            room.solved = Object.entries(CRYPTOGRAM_TARGET).every(
              ([k, target]) => room.cryptogramSlots[k] === target
            );
          }
        } else if (msg.reset === true) {
          if (puzzleKey === 'cipher-dial') {
            room.rings = [2, 5, 1, 6];
          } else if (puzzleKey === 'alchemy-grid') {
            room.gridAngles = [...INITIAL_ALCHEMY_ANGLES];
          } else if (puzzleKey === 'chronicle-cryptogram') {
            room.cryptogramSlots = { '☉': 'S', '☽': '?', '✦': '?', '❖': '?', '⚑': '?' };
          }
          room.solved = false;
        }

        sendToPuzzleScope(scope, { type: 'puzzle:update', scope, room });
        return;
      }

      if (msg.type === 'duel:create') {
        const senderUid = client.uid || clientId;
        // Clean up any older waiting rooms hosted by this player
        for (const [id, existing] of duelRooms.entries()) {
          if (existing.status === 'waiting' && (existing.hostClientId === clientId || existing.hostUid === senderUid)) {
            duelRooms.delete(id);
          }
        }
        const roomId = `duel_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
        const initialState = (msg.initialState && typeof msg.initialState === 'object' ? { ...msg.initialState } : null) as Record<string, unknown> | null;
        if (initialState && initialState.p1 && typeof initialState.p1 === 'object') {
          (initialState.p1 as Record<string, unknown>).uid = senderUid;
        }
        const room: DuelRoom = {
          roomId,
          hostClientId: clientId,
          hostUid: senderUid,
          hostName: String(msg.hostName || client.displayName || 'Archivist'),
          hostHouse: String(msg.hostHouse || client.house || 'solis'),
          guestClientId: null,
          guestUid: null,
          guestName: null,
          guestHouse: null,
          status: 'waiting',
          state: initialState,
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
        const senderUid = client.uid || clientId;
        if (!room || room.status !== 'waiting') return;
        if (!room.guestUid && room.hostUid !== senderUid && room.hostClientId !== clientId) {
          room.guestClientId = clientId;
          room.guestUid = senderUid;
          room.guestName = String(msg.guestName || client.displayName || 'Challenger').slice(0, 40);
          room.guestHouse = String(msg.guestHouse || client.house || 'lumen');
          room.status = 'active';
          room.updatedAt = Date.now();

          if (room.state && typeof room.state === 'object') {
            const st = room.state as Record<string, unknown>;
            const gp = msg.guestPlayer && typeof msg.guestPlayer === 'object' ? (msg.guestPlayer as Record<string, unknown>) : null;
            if (gp) {
              st.p2 = {
                ...gp,
                uid: room.guestUid,
                name: room.guestName,
                house: room.guestHouse,
                lore: 0,
                clueShards: 0,
                inkMax: 1,
                inkAvailable: 1,
                inkedThisTurn: false,
                board: [],
                relicsInPlay: [],
                discard: [],
              };
            } else if (st.p2 && typeof st.p2 === 'object') {
              (st.p2 as Record<string, unknown>).uid = room.guestUid;
              (st.p2 as Record<string, unknown>).name = room.guestName;
              (st.p2 as Record<string, unknown>).house = room.guestHouse;
            }
            const existingLogs = Array.isArray(st.logs) ? st.logs : [];
            st.logs = [
              { id: `join_${Date.now()}`, text: `${room.guestName} joined the Arena! ${room.hostName} acts first.`, house: room.guestHouse },
              ...existingLogs,
            ].slice(0, 14);
          }
        }
        ws.send(JSON.stringify({ type: 'duel:joined', room }));
        broadcastAll({ type: 'duel:rooms', duelRooms: getOpenDuelsList() });
        sendToDuelRoom(room, { type: 'duel:state', roomId: room.roomId, room });
        return;
      }

      if (msg.type === 'duel:sync') {
        const roomId = String(msg.roomId || '');
        const room = duelRooms.get(roomId);
        if (!room) return;
        const senderUid = client.uid || clientId;
        const isHost = clientId === room.hostClientId || senderUid === room.hostUid;
        const isGuest = clientId === room.guestClientId || (Boolean(room.guestUid) && senderUid === room.guestUid);
        if (!isHost && !isGuest) return;

        // Enforce active-turn seat authorization
        const prevState = room.state && typeof room.state === 'object' ? (room.state as { activeSeat?: string }) : null;
        const prevSeat = prevState?.activeSeat || 'p1';
        if ((prevSeat === 'p1' && !isHost) || (prevSeat === 'p2' && !isGuest)) {
          return;
        }

        const prevStatus = room.status;
        room.state = msg.state;
        if (msg.status === 'finished' || msg.status === 'active') {
          room.status = msg.status;
        }
        room.updatedAt = Date.now();
        sendToDuelRoom(room, { type: 'duel:state', roomId: room.roomId, room });
        if (room.status !== prevStatus) {
          broadcastAll({ type: 'duel:rooms', duelRooms: getOpenDuelsList() });
        }
        return;
      }

      if (msg.type === 'duel:leave') {
        const roomId = String(msg.roomId || '');
        const room = duelRooms.get(roomId);
        if (!room) return;
        const senderUid = client.uid || clientId;
        const isHost = clientId === room.hostClientId || senderUid === room.hostUid;
        const isGuest = clientId === room.guestClientId || (Boolean(room.guestUid) && senderUid === room.guestUid);
        if (!isHost && !isGuest) return;

        if (room.status === 'waiting' && isHost) {
          duelRooms.delete(roomId);
        } else if (room.status === 'active') {
          room.status = 'finished';
          room.updatedAt = Date.now();
          if (room.state && typeof room.state === 'object') {
            const st = room.state as Record<string, unknown>;
            const logs = Array.isArray(st.logs) ? st.logs : [];
            const leaver = isHost ? room.hostName : room.guestName || 'Opponent';
            st.logs = [{ id: `leave_${Date.now()}`, text: `${leaver} left the duel table.` }, ...logs].slice(0, 14);
          }
          sendToDuelRoom(room, { type: 'duel:state', roomId: room.roomId, room });
        }
        broadcastAll({ type: 'duel:rooms', duelRooms: getOpenDuelsList() });
        return;
      }
    } catch (err) {
      console.error('WebSocket message error:', err);
    }
  });

  ws.on('close', () => {
    const leaving = clients.get(clientId);
    clients.delete(clientId);
    let duelsChanged = false;
    for (const [roomId, room] of duelRooms.entries()) {
      const wasHost = room.hostClientId === clientId || (Boolean(leaving?.uid) && room.hostUid === leaving?.uid);
      const wasGuest = room.guestClientId === clientId || (Boolean(leaving?.uid) && room.guestUid === leaving?.uid);
      if (wasHost && room.status === 'waiting') {
        duelRooms.delete(roomId);
        duelsChanged = true;
      } else if ((wasHost || wasGuest) && room.status === 'active') {
        room.status = 'finished';
        room.updatedAt = Date.now();
        if (room.state && typeof room.state === 'object') {
          const st = room.state as Record<string, unknown>;
          const logs = Array.isArray(st.logs) ? st.logs : [];
          const leaver = wasHost ? room.hostName : room.guestName || 'Opponent';
          st.logs = [{ id: `dc_${Date.now()}`, text: `${leaver} disconnected from the duel table.` }, ...logs].slice(0, 14);
        }
        sendToDuelRoom(room, { type: 'duel:state', roomId: room.roomId, room });
        duelsChanged = true;
      }
    }
    if (duelsChanged) {
      broadcastAll({ type: 'duel:rooms', duelRooms: getOpenDuelsList() });
    }
    const leavingId = leaving?.uid || clientId;
    for (const room of puzzleRooms.values()) {
      const before = room.participants.length;
      room.participants = room.participants.filter((p) => p.uid !== leavingId);
      if (room.participants.length !== before) {
        sendToPuzzleScope(room.scope, { type: 'puzzle:update', scope: room.scope, room });
      }
    }
    pruneStalePuzzleRooms();
    if (leaving?.uid) {
      broadcastAll({ type: 'presence:update', presence: getPresenceList() });
    }
  });
});

const CLUE_CIPHER_ANSWERS: Record<number, string[]> = {
  1: ['SOLIS'],
  2: ['ORBIT'],
  3: ['BLOOM'],
  4: ['SOLIS'],
  5: ['GRAPPLE'],
  6: ['FERN'],
  7: ['TARIQ'],
  8: ['KAEL'],
  9: ['MIRA'],
  10: ['BRAMBLE'],
  11: ['SOLAIRE'],
  12: ['ZARA'],
  13: ['NYX'],
  14: ['VESPERA'],
  15: ['DAWNLIGHT'],
  16: ['WILLOW'],
  17: ['GARRICK'],
  18: ['SKIES'],
  19: ['COMPASS'],
  20: ['WILDWOOD'],
  21: ['DUNBAR'],
  22: ['ORRERY'],
  23: ['LYRA'],
  24: ['ASTRID'],
  25: ['WAX'],
};

app.post('/api/clues/verify', (req, res) => {
  const clueNumber = Number(req.body?.clueNumber);
  const answer = String(req.body?.answer || '')
    .trim()
    .toUpperCase();
  if (!Number.isInteger(clueNumber) || clueNumber < 1 || clueNumber > 25 || !answer) {
    res.status(400).json({ valid: false });
    return;
  }
  const accepted = CLUE_CIPHER_ANSWERS[clueNumber] || [];
  res.json({ valid: accepted.includes(answer) });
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
