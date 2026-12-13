import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { RotateCw, RotateCcw, CheckCircle2, Users, Sparkles, RefreshCw, Lock, Globe } from 'lucide-react';
import { useGameSession } from '../context/GameSessionContext';
import { HOUSE_META } from '../data/inkboundCatalog';
import { soundFx } from '../lib/soundFx';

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

function computeConnectedTiles(angles: number[]): Set<number> {
  if (!getOpenPorts(ALCHEMY_SHAPES[0], angles[0]).includes('W')) return new Set();
  const visited = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const ports = getOpenPorts(ALCHEMY_SHAPES[curr], angles[curr]);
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
      if (getOpenPorts(ALCHEMY_SHAPES[nextIdx], angles[nextIdx]).includes(OPPOSITE[dir])) {
        visited.add(nextIdx);
        queue.push(nextIdx);
      }
    }
  }
  return visited;
}

const CIPHER_SYMBOLS = ['☉', '☽', '✦', '❖', '⚑', '◈', '⚷', '✧'];
const CIPHER_TARGET = [0, 4, 2, 6];
const RING_NAMES = ['Outer Solar Ring', 'Astrolabe Track', 'Meridian Band', 'Core Dial'];

const CRYPTOGRAM_KEYS = [
  { symbol: '☉', hint: 'First letter of the Sun-Glyph House' },
  { symbol: '☽', hint: 'Second letter of Solis' },
  { symbol: '✦', hint: 'Shared letter of Lantern and Light' },
  { symbol: '❖', hint: 'Vowel between L and S' },
  { symbol: '⚑', hint: 'Final letter matching the first glyph' },
];

export const CoopPuzzles: React.FC = () => {
  const { puzzleRooms, activePuzzleScope, sendWsMessage, profile, currentGuild, unlockClue, wsConnected } = useGameSession();
  const [activeChamber, setActiveChamber] = useState<'cipher-dial' | 'alchemy-grid' | 'chronicle-cryptogram'>(
    'cipher-dial'
  );
  const [desiredScope, setDesiredScope] = useState<string>('public');
  const [customCodeInput, setCustomCodeInput] = useState<string>('');
  const [rewardedMap, setRewardedMap] = useState<Record<string, boolean>>({});
  const eligibleUnlockRef = useRef<Record<string, boolean>>({});

  const room = puzzleRooms[activeChamber];
  const actorName = profile?.displayName || 'Guest Explorer';
  const scopeRoomKey = `${activePuzzleScope}::${activeChamber}`;

  useEffect(() => {
    if (desiredScope.startsWith('guild:') && !currentGuild) {
      setDesiredScope('public');
    }
  }, [currentGuild, desiredScope]);

  useEffect(() => {
    if (wsConnected) {
      sendWsMessage({ type: 'puzzle:join', roomId: activeChamber, scope: desiredScope, actorName });
    }
  }, [activeChamber, desiredScope, wsConnected, actorName, sendWsMessage]);

  useEffect(() => {
    if (!room) return;
    if (!room.solved) {
      eligibleUnlockRef.current[scopeRoomKey] = true;
      return;
    }
    if (eligibleUnlockRef.current[scopeRoomKey] && !rewardedMap[scopeRoomKey]) {
      setRewardedMap((prev) => ({ ...prev, [scopeRoomKey]: true }));
      soundFx.playVaultUnlock();
      if (room.roomId === 'cipher-dial') unlockClue(7);
      if (room.roomId === 'alchemy-grid') unlockClue(15);
      if (room.roomId === 'chronicle-cryptogram') unlockClue(23);
    }
  }, [room, scopeRoomKey, rewardedMap, unlockClue]);

  const rotateRing = (ringIndex: number, delta: number) => {
    soundFx.playGearClick();
    eligibleUnlockRef.current[scopeRoomKey] = true;
    sendWsMessage({
      type: 'puzzle:action',
      roomId: 'cipher-dial',
      scope: activePuzzleScope,
      ringIndex,
      delta,
      actorName,
    });
  };

  const rotatePipeTile = (tileIndex: number) => {
    soundFx.playGearClick();
    eligibleUnlockRef.current[scopeRoomKey] = true;
    sendWsMessage({
      type: 'puzzle:action',
      roomId: 'alchemy-grid',
      scope: activePuzzleScope,
      tileIndex,
      actorName,
    });
  };

  const updateCryptogram = (symbol: string, letter: string) => {
    soundFx.playGearClick();
    eligibleUnlockRef.current[scopeRoomKey] = true;
    sendWsMessage({
      type: 'puzzle:action',
      roomId: 'chronicle-cryptogram',
      scope: activePuzzleScope,
      symbol,
      letter,
      actorName,
    });
  };

  const resetChamber = () => {
    eligibleUnlockRef.current[scopeRoomKey] = true;
    setRewardedMap((prev) => ({ ...prev, [scopeRoomKey]: false }));
    sendWsMessage({
      type: 'puzzle:action',
      roomId: activeChamber,
      scope: activePuzzleScope,
      reset: true,
      actorName,
    });
  };

  const handleJoinCustomRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customCodeInput
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 16);
    if (!cleaned) return;
    setDesiredScope(`room:${cleaned}`);
  };

  const connectedPipeTiles = computeConnectedTiles(puzzleRooms['alchemy-grid']?.gridAngles || []);
  const alreadySolvedBeforeEntry = Boolean(room?.solved && !eligibleUnlockRef.current[scopeRoomKey]);

  return (
    <section className="space-y-6">
      <div className="bg-white/95 border border-emerald-900/15 rounded-2xl px-6 py-4 shadow-md shadow-emerald-950/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-stone-900">Real-Time Co-op Seal Chambers</h2>
            <p className="text-xs text-stone-600">
              Every move syncs live across Explorers in your room. Crack chambers together to unlock Clues #07, #15, and #23.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveChamber('cipher-dial')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeChamber === 'cipher-dial' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              01. Astrolabe Dial (Clue #07)
            </button>
            <button
              type="button"
              onClick={() => setActiveChamber('alchemy-grid')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeChamber === 'alchemy-grid' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              02. Conduit Grid (Clue #15)
            </button>
            <button
              type="button"
              onClick={() => setActiveChamber('chronicle-cryptogram')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeChamber === 'chronicle-cryptogram' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              03. Starlight Cryptogram (Clue #23)
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-stone-700 mr-1">Chamber Instance:</span>
            <button
              type="button"
              onClick={() => setDesiredScope('public')}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 cursor-pointer ${
                activePuzzleScope === 'public'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              <Globe className="w-3.5 h-3.5" /> Public Hall
            </button>
            {currentGuild && (
              <button
                type="button"
                onClick={() => setDesiredScope(`guild:${currentGuild.id}`)}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 cursor-pointer ${
                  activePuzzleScope === `guild:${currentGuild.id}`
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                <Lock className="w-3.5 h-3.5" /> {currentGuild.name}
              </button>
            )}
            {activePuzzleScope.startsWith('room:') && (
              <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-mono-nums font-semibold">
                Private Room: {activePuzzleScope.slice(5)}
              </span>
            )}
          </div>

          <form onSubmit={handleJoinCustomRoom} className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={16}
              value={customCodeInput}
              onChange={(e) => setCustomCodeInput(e.target.value)}
              placeholder="Party code (e.g. VAULT7)"
              className="px-2.5 py-1 text-xs border border-stone-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#D1357A]"
            />
            <button
              type="submit"
              className="px-3 py-1 text-xs font-semibold bg-[#D1357A] hover:bg-[#B82867] text-white rounded-md cursor-pointer"
            >
              Join Code
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Interactive Chamber */}
        <div className="lg:col-span-8 bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-5 shadow-md shadow-emerald-950/10">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-900/10">
            <div>
              <h3 className="text-lg font-bold text-stone-900">
                {activeChamber === 'cipher-dial' && 'The Astrolabe Cipher Dial'}
                {activeChamber === 'alchemy-grid' && 'The Alchemical Wax Conduit'}
                {activeChamber === 'chronicle-cryptogram' && 'The 25th Chronicle Cryptogram'}
              </h3>
              <p className="text-xs text-stone-600">
                {activeChamber === 'cipher-dial' &&
                  'Align all 4 concentric brass rings to their target constellation symbols: ☉ · ⚑ · ✦ · ⚷.'}
                {activeChamber === 'alchemy-grid' &&
                  'Click any stone pipe tile to rotate it 90°. Channel liquid wax from Top-Left Source to Bottom-Right Vault.'}
                {activeChamber === 'chronicle-cryptogram' &&
                  'Work with teammates to assign the 5 House letters that decode the Sun-Glyph Vault.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {room?.solved && (
                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Vault Unlocked!
                </span>
              )}
              <button
                type="button"
                onClick={resetChamber}
                className="px-3 py-1.5 text-xs font-semibold bg-pink-50 border border-pink-200 text-[#9D1D58] rounded-lg hover:bg-pink-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {alreadySolvedBeforeEntry && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-900">
              This room was already solved before you arrived. Click <strong>Reset</strong> to attempt the chamber yourself and earn your Vault Clue!
            </div>
          )}

          {/* Chamber 1: Astrolabe Concentric Rings */}
          {activeChamber === 'cipher-dial' && room && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="flex items-center justify-center py-4">
                <svg viewBox="0 0 260 260" className="w-64 h-64">
                  {[0, 1, 2, 3].map((ringIdx) => {
                    const radius = 112 - ringIdx * 24;
                    const angle = (room.rings[ringIdx] || 0) * 45;
                    const matched = room.rings[ringIdx] === CIPHER_TARGET[ringIdx];
                    const ringFills = ['#FEF3C7', '#E0F2FE', '#D1FAE5', '#FCE7F3'];
                    const ringStrokes = ['#D97706', '#0284C7', '#059669', '#D1357A'];
                    return (
                      <g key={ringIdx} transform={`rotate(${angle} 130 130)`} className="transition-transform duration-200">
                        <circle
                          cx="130"
                          cy="130"
                          r={radius}
                          fill={matched ? '#FDE68A' : ringFills[ringIdx]}
                          fillOpacity="0.8"
                          stroke={matched ? '#D97706' : ringStrokes[ringIdx]}
                          strokeWidth="3"
                        />
                        <circle cx="130" cy={130 - radius} r="10" fill={matched ? '#D97706' : ringStrokes[ringIdx]} />
                        <text
                          x="130"
                          y={134 - radius}
                          textAnchor="middle"
                          fontSize="11"
                          fill="#FFFFFF"
                          fontWeight="bold"
                        >
                          {CIPHER_SYMBOLS[room.rings[ringIdx] || 0]}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="130" cy="130" r="18" fill="#D1357A" />
                  <text x="130" y="135" textAnchor="middle" fontSize="13" fill="#FFFFFF" fontWeight="bold">
                    25
                  </text>
                </svg>
              </div>

              <div className="space-y-3">
                {[0, 1, 2, 3].map((ringIdx) => {
                  const val = room.rings[ringIdx] || 0;
                  const target = CIPHER_TARGET[ringIdx];
                  const matched = val === target;
                  return (
                    <div
                      key={ringIdx}
                      className={`border rounded-xl p-3 flex items-center justify-between gap-3 ${
                        matched ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50/50 border-emerald-200'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-stone-900">{RING_NAMES[ringIdx]}</div>
                        <div className="text-xs font-mono-nums text-stone-600 mt-0.5">
                          Current: {CIPHER_SYMBOLS[val]} ({val}) · Target: {CIPHER_SYMBOLS[target]} ({target})
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => rotateRing(ringIdx, -1)}
                          className="p-2 bg-[#D1357A] hover:bg-[#B82867] text-white rounded-lg cursor-pointer"
                          aria-label={`Rotate ${RING_NAMES[ringIdx]} counter-clockwise`}
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => rotateRing(ringIdx, 1)}
                          className="p-2 bg-[#D1357A] hover:bg-[#B82867] text-white rounded-lg cursor-pointer"
                          aria-label={`Rotate ${RING_NAMES[ringIdx]} clockwise`}
                        >
                          <RotateCw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chamber 2: 4x4 Alchemical Conduit Grid */}
          {activeChamber === 'alchemy-grid' && room && (
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="flex items-center justify-between w-full max-w-md text-xs font-semibold text-stone-600">
                <span className="text-emerald-700">Source In (Top-Left) →</span>
                <span>→ Vault Lock Out (Bottom-Right)</span>
              </div>

              <div className="grid grid-cols-4 gap-2.5 bg-stone-100 p-4 rounded-2xl border border-stone-200">
                {ALCHEMY_SHAPES.map((shape, idx) => {
                  const angle = room.gridAngles[idx] ?? 0;
                  const powered = connectedPipeTiles.has(idx);
                  return (
                    <motion.button
                      key={idx}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => rotatePipeTile(idx)}
                      className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex items-center justify-center transition-colors ${
                        powered
                          ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                          : 'bg-white border-stone-300 hover:border-stone-400'
                      }`}
                    >
                      <svg
                        viewBox="0 0 64 64"
                        className="w-14 h-14 transition-transform duration-150"
                        style={{ transform: `rotate(${angle}deg)` }}
                      >
                        {shape === 'S' ? (
                          <path
                            d="M 0 32 L 64 32"
                            stroke={powered ? '#059669' : '#64748B'}
                            strokeWidth="12"
                            strokeLinecap="round"
                            fill="none"
                          />
                        ) : (
                          <path
                            d="M 32 0 L 32 32 L 64 32"
                            stroke={powered ? '#059669' : '#64748B'}
                            strokeWidth="12"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                          />
                        )}
                        <circle cx="32" cy="32" r="5" fill={powered ? '#D97706' : '#CBD5E1'} />
                      </svg>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chamber 3: Starlight Cryptogram */}
          {activeChamber === 'chronicle-cryptogram' && room && (
            <div className="space-y-5">
              <div className="grid grid-cols-5 gap-3">
                {CRYPTOGRAM_KEYS.map((item, idx) => {
                  const currentVal = room.cryptogramSlots[item.symbol] || '?';
                  const slotTints = [
                    'bg-amber-50 border-amber-200',
                    'bg-sky-50 border-sky-200',
                    'bg-emerald-50 border-emerald-200',
                    'bg-rose-50 border-rose-200',
                    'bg-violet-50 border-violet-200',
                  ];
                  return (
                    <div key={item.symbol} className={`border rounded-xl p-3 text-center ${slotTints[idx % slotTints.length]}`}>
                      <div className="text-2xl mb-2">{item.symbol}</div>
                      <input
                        type="text"
                        maxLength={1}
                        value={currentVal === '?' ? '' : currentVal}
                        onChange={(e) => updateCryptogram(item.symbol, e.target.value || '?')}
                        placeholder="?"
                        className="w-12 h-11 text-center text-lg font-mono-nums font-bold uppercase border border-stone-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#D1357A]"
                      />
                      <p className="text-[11px] text-stone-600 mt-2 leading-snug">{item.hint}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Live Teammates & Sync Panel + Decorative Signet Ring */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-4 shadow-md shadow-emerald-950/10">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-600" />
                Chamber Teammates
              </h3>
              <span className="text-xs font-mono-nums text-stone-500">
                {wsConnected ? 'Live Sync' : 'Offline'}
              </span>
            </div>

            {room?.lastActor && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Last mechanism moved by <strong>{room.lastActor}</strong>
                </span>
              </div>
            )}

            <div className="space-y-2">
              {room && room.participants.length > 0 ? (
                room.participants.map((p) => (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-stone-900">{p.displayName}</span>
                    <span
                      className="text-xs font-medium capitalize"
                      style={{ color: HOUSE_META[p.house]?.accentHex || '#475569' }}
                    >
                      {HOUSE_META[p.house]?.name || p.house}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-stone-500">
                  Sign in and invite guildmates or friends into this chamber to solve mechanisms together in real time.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-emerald-900/15 bg-stone-100 shadow-md shadow-emerald-950/10 aspect-square">
            <img
              src="/assets/aistudio/Gemini_Generated_Image__1__ce0f94fe.jpeg"
              alt="House Cairn stone and clockwork signet ring overlooking misty peaks"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
