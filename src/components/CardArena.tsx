import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Swords,
  Shield,
  Droplets,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  KeyRound,
  ScrollText,
  X,
  Crosshair,
  Bug,
  Copy,
  Download,
  Check,
} from 'lucide-react';
import {
  CARD_CATALOG,
  DEFAULT_STARTER_DECK,
  HOUSE_META,
  RIVAL_BOT_DECK,
  getCardArtImage,
} from '../data/inkboundCatalog';
import { useGameSession } from '../context/GameSessionContext';
import type { CardDefinition as VisualCardDefinition, HouseId } from '../types/game';
import { CardVisual } from './CardVisual';
import { HouseSymbol } from './HouseSymbol';
import { soundFx } from '../lib/soundFx';
import {
  CLUES_TO_WIN,
  ENGINE_CARD_CATALOG,
  MAX_WAX_CAP,
  MatchRecorder,
  RulesEngine,
  STARTING_HAND_SIZE,
  type CardDefinition as EngineCardDefinition,
  type CardInstance,
  type GameCommand,
  type GameState,
} from '../engine';

const rulesEngine = new RulesEngine(ENGINE_CARD_CATALOG);

const HOUSE_RIVAL_DECKS: Record<HouseId, string[]> = {
  crimson: RIVAL_BOT_DECK,
  solis: [
    'solis_falconer', 'solis_sentinel', 'solis_sentinel', 'solis_apprentice', 'solis_apprentice',
    'solis_paladin', 'solis_canto_dawn', 'solis_canto_dawn', 'solis_relic_compass',
    'lumen_courier', 'lumen_tinkerer', 'lumen_canto_chart',
    'verdant_sprout', 'verdant_sprout', 'verdant_stag',
    'crimson_scout', 'crimson_relic_grapple', 'umbra_scribe', 'umbra_moth', 'solis_relic_compass',
  ],
  lumen: [
    'lumen_owl', 'lumen_courier', 'lumen_courier', 'lumen_tinkerer', 'lumen_tinkerer',
    'lumen_admiral', 'lumen_canto_chart', 'lumen_canto_chart', 'lumen_relic_orrery',
    'solis_apprentice', 'solis_sentinel', 'solis_relic_compass',
    'verdant_sprout', 'verdant_badger', 'crimson_scout',
    'umbra_scribe', 'umbra_moth', 'umbra_moth', 'umbra_canto_constellation', 'lumen_relic_orrery',
  ],
  verdant: [
    'verdant_stag', 'verdant_sprout', 'verdant_sprout', 'verdant_badger', 'verdant_badger',
    'verdant_dryad', 'verdant_canto_bloom', 'verdant_canto_bloom', 'verdant_relic_seed',
    'solis_sentinel', 'solis_apprentice', 'solis_canto_dawn',
    'lumen_courier', 'lumen_tinkerer', 'lumen_relic_orrery',
    'crimson_acrobat', 'umbra_scribe', 'umbra_moth', 'verdant_relic_seed', 'solis_falconer',
  ],
  umbra: [
    'umbra_fox', 'umbra_scribe', 'umbra_scribe', 'umbra_moth', 'umbra_moth',
    'umbra_oracle', 'umbra_canto_constellation', 'umbra_canto_constellation', 'umbra_relic_prism',
    'lumen_courier', 'lumen_tinkerer', 'lumen_canto_chart',
    'solis_sentinel', 'solis_apprentice', 'verdant_sprout',
    'crimson_scout', 'crimson_canto_strike', 'umbra_relic_prism', 'lumen_owl', 'solis_canto_dawn',
  ],
};

interface SeatMeta {
  uid: string;
  name: string;
  house: HouseId;
}

interface MatchLogEntry {
  id: string;
  text: string;
  house?: HouseId;
}

interface ArenaMeta {
  matchId: string;
  mode: 'bot' | 'multiplayer';
  p1: SeatMeta;
  p2: SeatMeta;
  logs: MatchLogEntry[];
}

interface WireDuelState extends ArenaMeta {
  activeSeat: 'p1' | 'p2';
  winnerSeat: 'p1' | 'p2' | null;
  turnNumber: number;
  engineState: GameState;
}

function getEngineDef(defId: string): EngineCardDefinition | undefined {
  return ENGINE_CARD_CATALOG[defId];
}

function getVisualCard(defId: string): VisualCardDefinition {
  const base = CARD_CATALOG.find((c) => c.id === defId) || CARD_CATALOG[0];
  const engineDef = getEngineDef(defId);
  if (!engineDef) return base;
  return {
    ...base,
    name: engineDef.name,
    cost: engineDef.cost,
    strength: engineDef.basePower ?? base.strength,
    willpower: engineDef.baseWillpower ?? base.willpower,
    loreValue: engineDef.cluesValue ?? base.loreValue,
  };
}

function normalizeDeck(deckIds: string[]): string[] {
  const filtered = deckIds.filter((id) => Boolean(getEngineDef(id)));
  return filtered.length >= 20 ? filtered : DEFAULT_STARTER_DECK.filter((id) => Boolean(getEngineDef(id)));
}

function makeSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

function createArenaSession(
  playerUid: string,
  playerName: string,
  playerHouse: HouseId,
  deckIds: string[],
  rivalHouse: HouseId = 'crimson',
  mode: 'bot' | 'multiplayer' = 'bot'
): { recorder: MatchRecorder; gameState: GameState; meta: ArenaMeta } {
  const rivalMeta = HOUSE_META[rivalHouse];
  const p1Deck = normalizeDeck(deckIds);
  const p2Deck = normalizeDeck(HOUSE_RIVAL_DECKS[rivalHouse]);
  const recorder = new MatchRecorder(
    {
      p1Id: 'p1',
      p1Deck,
      p2Id: 'p2',
      p2Deck,
      seed: makeSeed(),
      startingHandSize: STARTING_HAND_SIZE,
    },
    ENGINE_CARD_CATALOG
  );
  const gameState = recorder.getState();
  const meta: ArenaMeta = {
    matchId: `${mode}_${Date.now()}`,
    mode,
    p1: { uid: playerUid, name: playerName, house: playerHouse },
    p2:
      mode === 'bot'
        ? { uid: 'bot_archivist', name: `Rival ${rivalMeta.name}`, house: rivalHouse }
        : { uid: 'waiting', name: 'Waiting for Challenger', house: 'lumen' },
    logs: [
      {
        id: 'init',
        text:
          mode === 'bot'
            ? `Duel begun vs Rival ${rivalMeta.name}! First to ${CLUES_TO_WIN} Clues wins the match (win 2 of 3 to unlock the next even Vault).`
            : 'Multiplayer Arena table opened! Waiting for challenger.',
      },
    ],
  };
  return { recorder, gameState, meta };
}

function formatSignetHouse(house: string): string {
  return house.charAt(0).toUpperCase() + house.slice(1).toLowerCase();
}

function derivePostGameSummary(state: GameState) {
  if (state.phase !== 'GAME_OVER' || !state.winnerId) return null;
  const winner = state.players[state.winnerId];
  if (!winner) return null;

  const allCardIds = [
    ...winner.zones.deck,
    ...winner.zones.hand,
    ...winner.zones.play,
    ...winner.zones.discard,
    ...winner.zones.waxPool,
  ];
  const houseCounts = new Map<string, number>();
  for (const id of allCardIds) {
    const inst = state.cards[id];
    const def = inst ? getEngineDef(inst.definitionId) : undefined;
    if (!def) continue;
    houseCounts.set(def.house, (houseCounts.get(def.house) ?? 0) + 1);
  }

  const houses = [...houseCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([house]) => formatSignetHouse(house));

  const winningHousePair = houses.length > 0 ? houses.join(' / ') : 'Unknown';
  const goingFirst = state.winnerId === 'p1' ? 'Yes' : 'No';
  const finalTurn = state.turnNumber;
  const cardsLeftInDeck = winner.zones.deck.length;
  const markdownRow = `|  | ${winningHousePair} | ${goingFirst} | ${finalTurn} | ${cardsLeftInDeck} |  |`;

  return {
    winningHousePair,
    goingFirst,
    finalTurn,
    cardsLeftInDeck,
    markdownRow,
  };
}

function explainRejection(state: GameState, cmd: GameCommand): string {
  if (state.phase === 'GAME_OVER') return 'Match is already over. Start a new match to play again.';
  if (state.phase === 'WAITING_FOR_TARGET') return 'Choose a highlighted Agent target first.';
  if (cmd.type !== 'APPLY_EFFECT' && state.activePlayerId !== cmd.playerId) {
    return 'Wait for your turn before acting.';
  }

  switch (cmd.type) {
    case 'SEAL_CARD': {
      const player = state.players[cmd.playerId];
      if (!player) return 'Unable to seal card.';
      if (player.sealedThisTurn) return 'You already sealed 1 card into Signet Wax this turn.';
      const card = state.cards[cmd.instanceId];
      if (!card || card.ownerId !== cmd.playerId || card.zone !== 'hand') {
        return 'Only cards in your hand can be sealed into Wax.';
      }
      return 'Unable to seal this card right now.';
    }
    case 'PLAY_CARD': {
      const player = state.players[cmd.playerId];
      const card = state.cards[cmd.instanceId];
      if (!player || !card || card.ownerId !== cmd.playerId || card.zone !== 'hand') {
        return 'Only cards in your hand can be played.';
      }
      const def = getEngineDef(card.definitionId);
      if (!def) return 'Card definition missing.';
      if (player.wax < def.cost) {
        return `Not enough Wax (need ${def.cost}, have ${player.wax}). Seal a card or end turn!`;
      }
      return 'Unable to play this card right now.';
    }
    case 'CRACK_SEAL': {
      const card = state.cards[cmd.instanceId];
      if (!card || card.ownerId !== cmd.playerId || card.zone !== 'play') {
        return 'Only your cards in play can be cracked for Clues.';
      }
      if (card.sealedShut) return 'This card is Sealed Shut and cannot act this turn.';
      if (card.exerted) return 'This card is already exerted.';
      return 'Unable to crack this seal right now.';
    }
    case 'INTERCEPT': {
      const attacker = state.cards[cmd.attackerId];
      const defender = state.cards[cmd.defenderId];
      if (!attacker || !defender) return 'Select two Agents in play to intercept.';
      if (attacker.zone !== 'play' || defender.zone !== 'play') {
        return 'Both Agents must be in play to intercept.';
      }
      if (attacker.sealedShut) return 'Your Agent is Sealed Shut and cannot intercept.';
      if (attacker.exerted) return 'Your Agent is already exerted.';
      if (!defender.exerted) return 'You may only Intercept exerted opposing Agents.';
      const aDef = getEngineDef(attacker.definitionId);
      const dDef = getEngineDef(defender.definitionId);
      if (aDef?.type !== 'AGENT' || dDef?.type !== 'AGENT') {
        return 'Only Agents can perform or be targeted by an Intercept.';
      }
      return 'Unable to intercept right now.';
    }
    case 'END_TURN':
      return 'Cannot end turn right now.';
    default:
      return 'Action blocked by rules engine.';
  }
}

export const CardArena: React.FC = () => {
  const {
    profile,
    privateAccount,
    duelRooms,
    activeDuelPayload,
    arenaSeries,
    nextEvenVault,
    sendWsMessage,
    recordArenaMatchResult,
    toggleDeckCard,
    resetStarterDeck,
    notify,
    wsConnected,
  } = useGameSession();

  const [arenaTab, setArenaTab] = useState<'table' | 'deck' | 'lobby'>('table');
  const [rivalHouse, setRivalHouse] = useState<HouseId>('crimson');
  const [inspectedCard, setInspectedCard] = useState<VisualCardDefinition | null>(null);
  const [inspectorImgError, setInspectorImgError] = useState(false);

  useEffect(() => {
    setInspectorImgError(false);
  }, [inspectedCard?.id]);

  const initialSession = useMemo(
    () =>
      createArenaSession(
        profile?.uid || 'guest',
        profile?.displayName || 'Explorer',
        profile?.house || 'solis',
        privateAccount?.activeDeck || DEFAULT_STARTER_DECK,
        'crimson',
        'bot'
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Single source of truth for rules state (GameState)
  const [gameState, setGameState] = useState<GameState>(initialSession.gameState);
  // Display-only metadata kept outside GameState
  const [meta, setMeta] = useState<ArenaMeta>(initialSession.meta);

  // Transient UI-only interaction state
  const [inkMode, setInkMode] = useState(false);
  const [selectedAttackerId, setSelectedAttackerId] = useState<string | null>(null);
  const [shakingKey, setShakingKey] = useState<string | null>(null);
  const [soundMuted, setSoundMuted] = useState(false);
  const [replayModalJson, setReplayModalJson] = useState<string | null>(null);
  const [replayModalFilename, setReplayModalFilename] = useState('');
  const [replayCopied, setReplayCopied] = useState(false);
  const [logRowCopied, setLogRowCopied] = useState(false);
  const [logRowFallback, setLogRowFallback] = useState(false);
  const [activeMpRoomId, setActiveMpRoomId] = useState<string | null>(null);
  const [localSeat, setLocalSeat] = useState<'p1' | 'p2'>('p1');
  const [seriesOutcome, setSeriesOutcome] = useState<{
    wonMatch: boolean;
    seriesEnded: boolean;
    seriesWon: boolean;
    unlockedVault: number | null;
    winsAfter: number;
    lossesAfter: number;
  } | null>(null);

  const recorderRef = useRef<MatchRecorder>(initialSession.recorder);
  const gameStateRef = useRef<GameState>(gameState);
  const metaRef = useRef<ArenaMeta>(meta);
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clueAwardedRef = useRef(false);
  const leftRoomIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback((key: string) => {
    setShakingKey(key);
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = setTimeout(() => {
      setShakingKey((curr) => (curr === key ? null : curr));
    }, 340);
  }, []);

  const appendLog = useCallback((entry: { text: string; house?: HouseId }): ArenaMeta => {
    const nextMeta: ArenaMeta = {
      ...metaRef.current,
      logs: [
        { id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ...entry },
        ...metaRef.current.logs,
      ].slice(0, 14),
    };
    metaRef.current = nextMeta;
    setMeta(nextMeta);
    return nextMeta;
  }, []);

  const syncMultiplayer = useCallback(
    (nextState: GameState, nextMeta: ArenaMeta) => {
      if (nextMeta.mode !== 'multiplayer' || !activeMpRoomId) return;
      const wire: WireDuelState = {
        ...nextMeta,
        activeSeat: nextState.activePlayerId === 'p2' ? 'p2' : 'p1',
        winnerSeat:
          nextState.winnerId === 'p1' ? 'p1' : nextState.winnerId === 'p2' ? 'p2' : null,
        turnNumber: nextState.turnNumber,
        engineState: nextState,
      };
      sendWsMessage({
        type: 'duel:sync',
        roomId: activeMpRoomId,
        state: wire,
        status: nextState.phase === 'GAME_OVER' ? 'finished' : 'active',
      });
    },
    [activeMpRoomId, sendWsMessage]
  );

  /**
   * Single dispatch path: every game action calls engine.dispatch(prev, command)
   * and only updates React state, logs, history, and animations if next !== prev.
   */
  const dispatchAction = useCallback(
    (
      command: GameCommand,
      options?: {
        buildLog?: (prev: GameState, next: GameState) => { text: string; house?: HouseId } | null;
        onAccepted?: (next: GameState) => void;
        shakeKey?: string;
        silentReject?: boolean;
      }
    ): boolean => {
      const prev = gameStateRef.current;
      const next =
        metaRef.current.mode === 'bot'
          ? recorderRef.current.dispatch(command)
          : rulesEngine.dispatch(prev, command);

      if (next === prev) {
        if (!options?.silentReject) {
          notify(explainRejection(prev, command));
        }
        if (options?.shakeKey) {
          triggerShake(options.shakeKey);
        }
        return false;
      }

      gameStateRef.current = next;
      setGameState(next);
      options?.onAccepted?.(next);

      const logItem = options?.buildLog?.(prev, next);
      const latestMeta = logItem ? appendLog(logItem) : metaRef.current;
      syncMultiplayer(next, latestMeta);
      return true;
    },
    [appendLog, notify, syncMultiplayer, triggerShake]
  );

  /**
   * Target selection path for WAITING_FOR_TARGET using engine.provideTarget().
   */
  const selectPendingTarget = useCallback(
    (
      targetId: string,
      options?: {
        buildLog?: (next: GameState) => { text: string; house?: HouseId } | null;
        onAccepted?: (next: GameState) => void;
        shakeKey?: string;
      }
    ): boolean => {
      const prev = gameStateRef.current;
      const next =
        metaRef.current.mode === 'bot'
          ? recorderRef.current.provideTarget(targetId)
          : rulesEngine.provideTarget(prev, targetId);

      if (next === prev) {
        notify('Select one of the highlighted Agents in play.');
        if (options?.shakeKey) triggerShake(options.shakeKey);
        return false;
      }

      gameStateRef.current = next;
      setGameState(next);
      options?.onAccepted?.(next);

      const logItem = options?.buildLog?.(next);
      const latestMeta = logItem ? appendLog(logItem) : metaRef.current;
      syncMultiplayer(next, latestMeta);
      return true;
    },
    [appendLog, notify, syncMultiplayer, triggerShake]
  );

  // Sync multiplayer state from WebSocket
  useEffect(() => {
    if (!activeDuelPayload || !activeDuelPayload.room) return;
    const room = activeDuelPayload.room as {
      roomId: string;
      state: Partial<WireDuelState> | null;
    };
    if (room.roomId === activeMpRoomId && room.state && room.state.engineState) {
      const nextState = room.state.engineState;
      gameStateRef.current = nextState;
      setGameState(nextState);
      const nextMeta: ArenaMeta = {
        matchId: room.state.matchId || metaRef.current.matchId,
        mode: 'multiplayer',
        p1: room.state.p1 || metaRef.current.p1,
        p2: room.state.p2 || metaRef.current.p2,
        logs: Array.isArray(room.state.logs) ? room.state.logs : metaRef.current.logs,
      };
      metaRef.current = nextMeta;
      setMeta(nextMeta);
    }
  }, [activeDuelPayload, activeMpRoomId]);

  // Capture roomId only from rooms created/joined by this client and not already left
  useEffect(() => {
    if (!activeDuelPayload?.roomId) return;
    if (leftRoomIdsRef.current.has(activeDuelPayload.roomId)) return;
    setActiveMpRoomId(activeDuelPayload.roomId);
  }, [activeDuelPayload]);

  // Read-only selectors derived strictly from GameState + RulesEngine
  const myUid = profile?.uid || 'guest';
  const mySeat: 'p1' | 'p2' = meta.mode === 'bot' ? 'p1' : localSeat;
  const oppSeat: 'p1' | 'p2' = mySeat === 'p1' ? 'p2' : 'p1';
  const me = gameState.players[mySeat];
  const opp = gameState.players[oppSeat];
  const meMeta = meta[mySeat];
  const oppMeta = meta[oppSeat];

  const isGameOver = gameState.phase === 'GAME_OVER' || gameState.winnerId !== null;
  const isWaitingForTarget =
    gameState.phase === 'WAITING_FOR_TARGET' && Boolean(gameState.pendingTarget);
  const validTargetIds = gameState.pendingTarget?.validTargetIds ?? [];
  const isMyTurn = gameState.activePlayerId === mySeat && !isGameOver;

  const getZoneInstances = (playerZones: string[]): CardInstance[] =>
    playerZones.map((id) => gameState.cards[id]).filter((c): c is CardInstance => Boolean(c));

  const meHand = getZoneInstances(me.zones.hand);
  const mePlay = getZoneInstances(me.zones.play);
  const oppPlay = getZoneInstances(opp.zones.play);

  const meAgents = mePlay.filter((c) => getEngineDef(c.definitionId)?.type === 'AGENT');
  const meSeals = mePlay.filter((c) => getEngineDef(c.definitionId)?.type === 'SEAL');
  const oppAgents = oppPlay.filter((c) => getEngineDef(c.definitionId)?.type === 'AGENT');
  const oppSeals = oppPlay.filter((c) => getEngineDef(c.definitionId)?.type === 'SEAL');

  const hasExertedOpponents = oppAgents.some((c) => c.exerted);
  const postGameSummary = useMemo(() => derivePostGameSummary(gameState), [gameState]);

  // Record Best-of-3 Arena series progress & unlock next sequential even Vault on 2 series wins
  useEffect(() => {
    if (!gameState.winnerId || clueAwardedRef.current) return;
    clueAwardedRef.current = true;
    const wonMatch = gameState.winnerId === mySeat;
    const winsAfter = wonMatch ? arenaSeries.wins + 1 : arenaSeries.wins;
    const lossesAfter = wonMatch ? arenaSeries.losses : arenaSeries.losses + 1;
    if (wonMatch) {
      soundFx.playVaultUnlock();
    }
    void recordArenaMatchResult(wonMatch).then((res) => {
      setSeriesOutcome({
        wonMatch,
        seriesEnded: res.seriesEnded,
        seriesWon: res.seriesWon,
        unlockedVault: res.unlockedVault,
        winsAfter,
        lossesAfter,
      });
    });
  }, [gameState.winnerId, mySeat, arenaSeries.wins, arenaSeries.losses, recordArenaMatchResult]);

  // Bot turn logic routed strictly through RulesEngine.dispatch / provideTarget
  useEffect(() => {
    if (meta.mode !== 'bot' || gameState.activePlayerId !== 'p2' || gameState.phase === 'GAME_OVER') {
      return;
    }

    botTimerRef.current = setTimeout(() => {
      const botMeta = metaRef.current.p2;

      // Resolve any pending target left from a previous step first
      const resolvePendingForBot = () => {
        let guard = 0;
        while (
          gameStateRef.current.phase === 'WAITING_FOR_TARGET' &&
          gameStateRef.current.pendingTarget &&
          guard < 8
        ) {
          guard += 1;
          const ids = gameStateRef.current.pendingTarget.validTargetIds;
          const oppTarget = ids.find((id) => gameStateRef.current.cards[id]?.ownerId === 'p1');
          const chosen = oppTarget || ids[0];
          if (!chosen) break;
          selectPendingTarget(chosen, {
            buildLog: (next) => {
              const tgt = next.cards[chosen];
              const tgtDef = tgt ? getEngineDef(tgt.definitionId) : undefined;
              return {
                text: `${botMeta.name} targeted ${tgtDef?.name || 'an Agent'}.`,
                house: botMeta.house,
              };
            },
          });
        }
      };

      resolvePendingForBot();

      // 1. Seal 1 card into Signet Wax if not sealed yet and below MAX_WAX_CAP
      const botBeforeSeal = gameStateRef.current.players.p2;
      if (!botBeforeSeal.sealedThisTurn && botBeforeSeal.maxWax < MAX_WAX_CAP && botBeforeSeal.zones.hand.length > 0) {
        const sealCandidate = botBeforeSeal.zones.hand[0];
        const sealDef = getEngineDef(gameStateRef.current.cards[sealCandidate].definitionId);
        dispatchAction(
          { type: 'SEAL_CARD', playerId: 'p2', instanceId: sealCandidate },
          {
            silentReject: true,
            buildLog: () => ({
              text: `${botMeta.name} sealed ${sealDef?.name || 'a card'} (+1 Max Wax).`,
              house: botMeta.house,
            }),
          }
        );
      }

      // 2. Play affordable cards from hand
      for (let pass = 0; pass < 4; pass++) {
        if (gameStateRef.current.phase === 'GAME_OVER') return;
        const botPlayer = gameStateRef.current.players.p2;
        const playableId = botPlayer.zones.hand.find((id) => {
          const inst = gameStateRef.current.cards[id];
          const def = inst ? getEngineDef(inst.definitionId) : undefined;
          return Boolean(def && botPlayer.wax >= def.cost);
        });
        if (!playableId) break;
        const def = getEngineDef(gameStateRef.current.cards[playableId].definitionId);
        const ok = dispatchAction(
          { type: 'PLAY_CARD', playerId: 'p2', instanceId: playableId },
          {
            silentReject: true,
            buildLog: () => ({
              text: `${botMeta.name} played ${def?.name || 'a card'}.`,
              house: botMeta.house,
            }),
          }
        );
        if (!ok) break;
        resolvePendingForBot();
      }

      const isBotMatchOver = () =>
        gameStateRef.current.phase === 'GAME_OVER' || gameStateRef.current.winnerId !== null;

      if (isBotMatchOver()) return;

      // 3. Intercept exerted opposing Agents or Crack Seal for Clues
      const readyBotAgentIds = gameStateRef.current.players.p2.zones.play.filter((id) => {
        const inst = gameStateRef.current.cards[id];
        const def = inst ? getEngineDef(inst.definitionId) : undefined;
        return Boolean(inst && def?.type === 'AGENT' && !inst.exerted && !inst.sealedShut);
      });

      for (const agentId of readyBotAgentIds) {
        if (isBotMatchOver()) return;
        const attacker = gameStateRef.current.cards[agentId];
        if (!attacker || attacker.exerted || attacker.sealedShut) continue;
        const aDef = getEngineDef(attacker.definitionId);
        const aPower = rulesEngine.getEffectivePower(attacker);

        const exertedPlayerAgents = gameStateRef.current.players.p1.zones.play
          .map((id) => gameStateRef.current.cards[id])
          .filter((c) => c && c.exerted && getEngineDef(c.definitionId)?.type === 'AGENT');

        const lethalTarget = exertedPlayerAgents.find(
          (t) => aPower >= rulesEngine.getEffectiveWillpower(t) - t.damage
        );

        if (lethalTarget && aPower >= 2) {
          const tDef = getEngineDef(lethalTarget.definitionId);
          dispatchAction(
            {
              type: 'INTERCEPT',
              playerId: 'p2',
              attackerId: agentId,
              defenderId: lethalTarget.instanceId,
            },
            {
              silentReject: true,
              buildLog: () => ({
                text: `${botMeta.name}'s ${aDef?.name || 'Agent'} intercepted ${tDef?.name || 'an Agent'}!`,
                house: botMeta.house,
              }),
            }
          );
          resolvePendingForBot();
        } else {
          dispatchAction(
            { type: 'CRACK_SEAL', playerId: 'p2', instanceId: agentId },
            {
              silentReject: true,
              buildLog: () => ({
                text: `${botMeta.name}'s ${aDef?.name || 'Agent'} cracked a seal for +${aDef?.cluesValue ?? 0} Clues.`,
                house: botMeta.house,
              }),
            }
          );
          resolvePendingForBot();
        }
      }

      if (isBotMatchOver()) return;

      // 4. End turn through RulesEngine
      dispatchAction(
        { type: 'END_TURN', playerId: 'p2' },
        {
          silentReject: true,
          onAccepted: () => soundFx.playCardSnap(),
        }
      );
    }, 850);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [gameState.activePlayerId, gameState.phase, meta.mode, dispatchAction, selectPendingTarget]);

  const startSoloMatch = (targetRivalHouse: HouseId = rivalHouse) => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    if (activeMpRoomId) {
      leftRoomIdsRef.current.add(activeMpRoomId);
      sendWsMessage({ type: 'duel:leave', roomId: activeMpRoomId });
    }
    const fresh = createArenaSession(
      myUid,
      profile?.displayName || 'Explorer',
      profile?.house || 'solis',
      privateAccount?.activeDeck || DEFAULT_STARTER_DECK,
      targetRivalHouse,
      'bot'
    );
    clueAwardedRef.current = false;
    recorderRef.current = fresh.recorder;
    setSeriesOutcome(null);
    setReplayModalJson(null);
    setLogRowCopied(false);
    setLogRowFallback(false);
    setActiveMpRoomId(null);
    setLocalSeat('p1');
    setInkMode(false);
    setSelectedAttackerId(null);
    gameStateRef.current = fresh.gameState;
    metaRef.current = fresh.meta;
    setGameState(fresh.gameState);
    setMeta(fresh.meta);
    soundFx.playCardSnap();
  };

  const handleRestartBot = () => startSoloMatch(rivalHouse);

  const handleHandCardClick = (inst: CardInstance) => {
    const def = getEngineDef(inst.definitionId);
    const visual = getVisualCard(inst.definitionId);

    if (inkMode) {
      dispatchAction(
        { type: 'SEAL_CARD', playerId: mySeat, instanceId: inst.instanceId },
        {
          shakeKey: inst.instanceId,
          onAccepted: () => {
            setInkMode(false);
            soundFx.playInkDrop();
          },
          buildLog: () => ({
            text: `${meMeta.name} sealed ${visual.name} (+1 Max Wax).`,
            house: meMeta.house,
          }),
        }
      );
      return;
    }

    dispatchAction(
      { type: 'PLAY_CARD', playerId: mySeat, instanceId: inst.instanceId },
      {
        shakeKey: inst.instanceId,
        onAccepted: (next) => {
          soundFx.playCardSnap();
          if (next.phase === 'WAITING_FOR_TARGET') {
            notify(`Choose a highlighted Agent in play to resolve ${visual.name}.`);
          }
        },
        buildLog: () => ({
          text: `${meMeta.name} played ${def?.name || visual.name}.`,
          house: meMeta.house,
        }),
      }
    );
  };

  const handleOwnBoardCardClick = (inst: CardInstance) => {
    const visual = getVisualCard(inst.definitionId);

    if (isWaitingForTarget) {
      selectPendingTarget(inst.instanceId, {
        shakeKey: inst.instanceId,
        onAccepted: () => soundFx.playQuestLore(),
        buildLog: () => ({
          text: `${meMeta.name} targeted ${visual.name}.`,
          house: meMeta.house,
        }),
      });
      return;
    }

    if (!isMyTurn) {
      dispatchAction(
        { type: 'CRACK_SEAL', playerId: mySeat, instanceId: inst.instanceId },
        { shakeKey: inst.instanceId }
      );
      return;
    }

    // Toggle attacker selection when opposing Agents are exerted so player can Intercept or Crack Seal
    if (selectedAttackerId === inst.instanceId) {
      setSelectedAttackerId(null);
      return;
    }

    const def = getEngineDef(inst.definitionId);
    if (def?.type === 'AGENT' && !inst.exerted && !inst.sealedShut && hasExertedOpponents) {
      setSelectedAttackerId(inst.instanceId);
      return;
    }

    // Dispatch CRACK_SEAL directly (if exerted or sealedShut, engine rejects & UI shakes + toasts)
    dispatchAction(
      { type: 'CRACK_SEAL', playerId: mySeat, instanceId: inst.instanceId },
      {
        shakeKey: inst.instanceId,
        onAccepted: () => {
          setSelectedAttackerId(null);
          soundFx.playQuestLore();
        },
        buildLog: () => ({
          text: `${meMeta.name}'s ${visual.name} cracked a seal for +${def?.cluesValue ?? 0} Clues.`,
          house: meMeta.house,
        }),
      }
    );
  };

  const handleCrackSeal = (instanceId: string) => {
    const inst = gameState.cards[instanceId];
    const def = inst ? getEngineDef(inst.definitionId) : undefined;
    const visual = inst ? getVisualCard(inst.definitionId) : undefined;

    dispatchAction(
      { type: 'CRACK_SEAL', playerId: mySeat, instanceId },
      {
        shakeKey: instanceId,
        onAccepted: () => {
          setSelectedAttackerId(null);
          soundFx.playQuestLore();
        },
        buildLog: () => ({
          text: `${meMeta.name}'s ${visual?.name || 'Agent'} cracked a seal for +${def?.cluesValue ?? 0} Clues.`,
          house: meMeta.house,
        }),
      }
    );
  };

  const handleOppBoardCardClick = (target: CardInstance) => {
    const targetVisual = getVisualCard(target.definitionId);

    if (isWaitingForTarget) {
      selectPendingTarget(target.instanceId, {
        shakeKey: target.instanceId,
        onAccepted: () => soundFx.playChallengeClash(),
        buildLog: () => ({
          text: `${meMeta.name} targeted ${targetVisual.name}.`,
          house: meMeta.house,
        }),
      });
      return;
    }

    if (!selectedAttackerId) return;

    const attacker = gameState.cards[selectedAttackerId];
    const attackerVisual = attacker ? getVisualCard(attacker.definitionId) : undefined;
    const attackerPower = attacker ? rulesEngine.getEffectivePower(attacker) : 0;

    dispatchAction(
      {
        type: 'INTERCEPT',
        playerId: mySeat,
        attackerId: selectedAttackerId,
        defenderId: target.instanceId,
      },
      {
        shakeKey: target.instanceId,
        onAccepted: () => {
          setSelectedAttackerId(null);
          soundFx.playChallengeClash();
        },
        buildLog: (prev, next) => {
          const defStillInPlay = next.cards[target.instanceId]?.zone === 'play';
          const prevName = attackerVisual?.name || 'Agent';
          const tgtName = targetVisual.name || prev.cards[target.instanceId]?.definitionId || 'Agent';
          return {
            text: !defStillInPlay
              ? `${meMeta.name}'s ${prevName} defeated ${tgtName} in an Intercept!`
              : `${meMeta.name}'s ${prevName} intercepted ${tgtName} for ${attackerPower} damage.`,
            house: meMeta.house,
          };
        },
      }
    );
  };

  const handleEndTurn = () => {
    dispatchAction(
      { type: 'END_TURN', playerId: mySeat },
      {
        shakeKey: 'end_turn',
        onAccepted: () => {
          setInkMode(false);
          setSelectedAttackerId(null);
          soundFx.playCardSnap();
        },
      }
    );
  };

  const handleCreateMpTable = () => {
    if (!wsConnected) {
      notify('Connecting to multiplayer server...');
      return;
    }
    if (activeMpRoomId) {
      sendWsMessage({ type: 'duel:leave', roomId: activeMpRoomId });
    }
    const hostName = profile?.displayName || 'Explorer';
    const hostHouse = profile?.house || 'solis';
    const fresh = createArenaSession(
      myUid,
      hostName,
      hostHouse,
      privateAccount?.activeDeck || DEFAULT_STARTER_DECK,
      'lumen',
      'multiplayer'
    );
    setLocalSeat('p1');
    clueAwardedRef.current = false;
    recorderRef.current = fresh.recorder;
    setSeriesOutcome(null);
    setReplayModalJson(null);
    setLogRowCopied(false);
    setLogRowFallback(false);
    gameStateRef.current = fresh.gameState;
    metaRef.current = fresh.meta;
    setGameState(fresh.gameState);
    setMeta(fresh.meta);

    const wire: WireDuelState = {
      ...fresh.meta,
      activeSeat: 'p1',
      winnerSeat: null,
      turnNumber: fresh.gameState.turnNumber,
      engineState: fresh.gameState,
    };
    sendWsMessage({
      type: 'duel:create',
      hostName,
      hostHouse,
      initialState: wire,
    });
    setArenaTab('table');
    notify('Multiplayer duel table created!');
  };

  const handleJoinMpTable = (roomId: string) => {
    if (!wsConnected) {
      notify('Connecting to multiplayer server...');
      return;
    }
    if (activeMpRoomId && activeMpRoomId !== roomId) {
      leftRoomIdsRef.current.add(activeMpRoomId);
      sendWsMessage({ type: 'duel:leave', roomId: activeMpRoomId });
    }
    leftRoomIdsRef.current.delete(roomId);
    const guestName = profile?.displayName || 'Challenger';
    const guestHouse = profile?.house || 'lumen';
    setLocalSeat('p2');
    setActiveMpRoomId(roomId);
    clueAwardedRef.current = false;
    setSeriesOutcome(null);
    setReplayModalJson(null);
    setLogRowCopied(false);
    setLogRowFallback(false);
    sendWsMessage({
      type: 'duel:join',
      roomId,
      guestName,
      guestHouse,
    });
    setArenaTab('table');
    notify('Joined multiplayer duel table!');
  };

  const triggerReplayDownload = (json: string, filename: string) => {
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Download fallback handled via modal copy
    }
  };

  const handleExportReplay = async () => {
    const replay = recorderRef.current.exportReplay();
    const json = JSON.stringify(replay, null, 2);
    const filename = `seals-and-signets-replay-turn-${gameStateRef.current.turnNumber}.json`;

    triggerReplayDownload(json, filename);

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(json);
        notify(`Replay JSON copied (${replay.actionHistory.length} actions)`);
        return;
      } catch {
        // Clipboard blocked in iframe/preview; fall through to copy modal
      }
    }

    setReplayCopied(false);
    setReplayModalFilename(filename);
    setReplayModalJson(json);
    notify('Replay downloaded — copy JSON from the panel.');
  };

  const handleCopyModalReplay = async () => {
    if (!replayModalJson) return;
    try {
      await navigator.clipboard.writeText(replayModalJson);
      setReplayCopied(true);
      notify('Replay JSON copied');
    } catch {
      notify('Select the text below and press Ctrl/Cmd+C to copy.');
    }
  };

  const toggleMute = () => {
    soundFx.muted = !soundMuted;
    setSoundMuted(!soundMuted);
  };

  const deckIds = privateAccount?.activeDeck || DEFAULT_STARTER_DECK;

  return (
    <section className="space-y-6">
      {/* Arena Sub-Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white/95 border border-emerald-900/15 rounded-2xl px-5 py-3.5 shadow-md shadow-emerald-950/10">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Signet Card Arena</h2>
          <p className="text-xs text-stone-600">
            Win 2 of 3 matches (each to {CLUES_TO_WIN} Clues) to unlock the next even Vault · Seal cards into Signet Wax once per turn
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-emerald-50 border border-emerald-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setArenaTab('table')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                arenaTab === 'table' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              Play Table
            </button>
            <button
              type="button"
              onClick={() => setArenaTab('lobby')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                arenaTab === 'lobby' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              Multiplayer Tables ({duelRooms.length})
            </button>
            <button
              type="button"
              onClick={() => setArenaTab('deck')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                arenaTab === 'deck' ? 'bg-[#D1357A] text-white shadow-xs' : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              Deck Builder ({deckIds.length}/20)
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleExportReplay()}
            className="px-2.5 py-2 rounded-lg border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 hover:text-stone-900 cursor-pointer flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
            title="Export MatchRecorder Replay JSON"
            aria-label="Export Replay JSON"
          >
            <Bug className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export Replay</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="p-2 rounded-lg border border-pink-200 bg-pink-50 text-[#9D1D58] hover:bg-pink-100 cursor-pointer"
            title={soundMuted ? 'Unmute Sound FX' : 'Mute Sound FX'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {arenaTab === 'lobby' && (
        <div className="bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-5 shadow-md shadow-emerald-950/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-stone-900">Live Multiplayer Duel Tables</h3>
              <p className="text-sm text-stone-600">
                Open a live WebSocket table to duel another connected Explorer, or join an open table below.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreateMpTable}
              className="px-4 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
            >
              Host Live Duel Table
            </button>
          </div>

          {duelRooms.length === 0 ? (
            <div className="border border-dashed border-emerald-300 bg-emerald-50/50 rounded-xl p-8 text-center text-sm text-stone-600">
              No live tables open right now. Host a table or play Solo vs the Rival Archivist!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {duelRooms.map((r) => (
                <div key={r.roomId} className="border border-stone-200 rounded-xl p-4 flex flex-col justify-between gap-3 bg-white">
                  <div>
                    <div className="text-xs text-stone-500 font-mono-nums">
                      {r.status.toUpperCase()} · {HOUSE_META[r.hostHouse as keyof typeof HOUSE_META]?.name || 'House'}
                    </div>
                    <div className="text-base font-bold text-stone-900 mt-1">{r.hostName}’s Table</div>
                    <div className="text-xs text-stone-600 mt-0.5">
                      {r.guestName ? `Vs ${r.guestName}` : 'Open for challenger'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={r.status !== 'waiting' || r.hostUid === myUid}
                    onClick={() => handleJoinMpTable(r.roomId)}
                    className="w-full py-2 text-xs font-semibold rounded-lg bg-[#D1357A] text-white hover:bg-[#B82867] disabled:opacity-40 cursor-pointer"
                  >
                    {r.hostUid === myUid ? 'Your Hosted Table' : r.status === 'waiting' ? 'Join & Duel' : 'Match Active'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {arenaTab === 'deck' && (
        <div className="bg-white/95 border border-emerald-900/15 rounded-2xl p-6 space-y-5 shadow-md shadow-emerald-950/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-stone-900">Customize Your Chronicle Deck</h3>
              <p className="text-sm text-stone-600">
                Use the card or +/- controls to build a 20–24 card deck (max 3 of a kind).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-right">
                <div className="font-mono-nums text-sm font-semibold text-stone-800">
                  Active Deck: {deckIds.length} / 24 cards
                </div>
                <div
                  className={`text-xs font-medium ${
                    deckIds.length >= 20 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {deckIds.length >= 20
                    ? 'Ready for Arena & Multiplayer'
                    : `Need ${20 - deckIds.length} more card${20 - deckIds.length === 1 ? '' : 's'} (Starter Deck used below 20)`}
                </div>
              </div>
              {privateAccount && (
                <button
                  type="button"
                  onClick={resetStarterDeck}
                  className="px-3 py-1.5 text-xs font-semibold bg-pink-50 border border-pink-200 text-[#9D1D58] rounded-lg hover:bg-pink-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Starter Deck
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 items-stretch">
            {CARD_CATALOG.map((card) => {
              const owned = privateAccount ? privateAccount.cardCounts[card.id] || 0 : 1;
              const inDeck = deckIds.filter((id) => id === card.id).length;
              const maxAllowed = Math.min(3, owned);
              return (
                <div key={card.id} className={`flex flex-col h-full ${owned === 0 ? 'opacity-45' : ''}`}>
                  <div className="flex-1 flex">
                    <CardVisual
                      card={card}
                      countBadge={owned}
                      selected={inDeck > 0}
                      onInspect={() => setInspectedCard(card)}
                      onClick={
                        privateAccount && owned > 0
                          ? () => toggleDeckCard(card.id)
                          : () => notify('Sign in and collect cards in the Vault Atlas to customize your deck!')
                      }
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-center gap-2 text-xs font-mono-nums text-stone-700 shrink-0">
                    {privateAccount && owned > 0 && (
                      <button
                        type="button"
                        disabled={inDeck === 0}
                        onClick={() => toggleDeckCard(card.id, 'remove')}
                        aria-label={`Remove one ${card.name}`}
                        className="w-6 h-6 rounded border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-35 font-bold cursor-pointer"
                      >
                        -
                      </button>
                    )}
                    <span>
                      In Deck: {inDeck} / {maxAllowed}
                    </span>
                    {privateAccount && owned > 0 && (
                      <button
                        type="button"
                        disabled={inDeck >= maxAllowed || deckIds.length >= 24}
                        onClick={() => toggleDeckCard(card.id, 'add')}
                        aria-label={`Add one ${card.name}`}
                        className="w-6 h-6 rounded border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-35 font-bold cursor-pointer"
                      >
                        +
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {arenaTab === 'table' && (
        <div className="relative rounded-2xl border-4 border-[#A56936] bg-gradient-to-b from-[#17644E] via-[#125341] to-[#0D4133] text-white p-4 sm:p-6 shadow-xl overflow-hidden">
          {/* Top HUD: Opponent Clues, Turn, & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-emerald-700/70">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-xs text-emerald-100">{oppMeta.name}</div>
                <div className="flex items-center gap-3 font-mono-nums text-sm font-bold mt-0.5">
                  <span className="flex items-center gap-1 text-amber-300">
                    <Sparkles className="w-4 h-4" />
                    {opp.clues} / {CLUES_TO_WIN} Clues
                  </span>
                  <span className="text-emerald-200">
                    Wax: {opp.wax}/{opp.maxWax}
                  </span>
                  <span className="text-sky-200">Hand: {opp.zones.hand.length}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {meta.mode === 'bot' && (
                <select
                  aria-label="Rival Archivist House"
                  value={rivalHouse}
                  onChange={(e) => {
                    const nextHouse = e.target.value as HouseId;
                    setRivalHouse(nextHouse);
                    startSoloMatch(nextHouse);
                  }}
                  className="text-xs bg-emerald-950/75 border border-emerald-600/60 text-emerald-100 px-2.5 py-1.5 rounded-lg cursor-pointer"
                >
                  {(Object.keys(HOUSE_META) as HouseId[]).map((hId) => (
                    <option key={hId} value={hId} className="bg-stone-900 text-white">
                      Vs {HOUSE_META[hId].name}
                    </option>
                  ))}
                </select>
              )}
              <div className="text-xs font-mono-nums bg-amber-950/60 border border-amber-400/50 text-amber-100 px-3 py-1.5 rounded-lg">
                Series {Math.min(3, arenaSeries.wins + arenaSeries.losses + 1)}/3 · {arenaSeries.wins}–{arenaSeries.losses}
                {nextEvenVault !== null
                  ? ` · Target: Vault #${String(nextEvenVault).padStart(2, '0')}`
                  : ' · All Even Vaults Open'}
              </div>
              <div className="text-xs font-mono-nums bg-emerald-950/60 border border-emerald-600/60 px-3 py-1.5 rounded-lg">
                Turn {gameState.turnNumber} ·{' '}
                {isWaitingForTarget
                  ? 'Choose Target'
                  : isMyTurn
                  ? 'Your Turn'
                  : `${oppMeta.name} Acting`}
              </div>
              <button
                type="button"
                onClick={handleRestartBot}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#D1357A] hover:bg-[#B82867] text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {meta.mode === 'multiplayer' ? 'Leave to Solo' : 'New Solo Match'}
              </button>
            </div>
          </div>

          {/* Opponent Board Zone */}
          <div className="py-4 min-h-[168px] border-b border-emerald-800/50">
            <div className="text-[11px] font-mono-nums text-emerald-200/80 mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  {oppMeta.name}’s Expedition Board ({oppAgents.length} Imprints · {oppSeals.length} Relics)
                </span>
                {oppSeals.map((sealInst) => {
                  const rCard = getVisualCard(sealInst.definitionId);
                  return (
                    <button
                      key={sealInst.instanceId}
                      type="button"
                      onClick={() => setInspectedCard(rCard)}
                      className="px-2 py-0.5 rounded bg-emerald-950/75 hover:bg-emerald-900 border border-amber-400/40 text-amber-200 text-[10px] font-medium cursor-pointer"
                    >
                      {rCard.name}
                    </button>
                  );
                })}
              </div>
              {isWaitingForTarget ? (
                <span className="text-amber-300 font-semibold flex items-center gap-1">
                  <Crosshair className="w-3.5 h-3.5" />
                  Select a highlighted Agent to target!
                </span>
              ) : selectedAttackerId ? (
                <span className="text-amber-300 font-semibold">
                  Click an exerted opposing Imprint to Intercept!
                </span>
              ) : null}
            </div>

            {oppAgents.length === 0 ? (
              <div className="h-32 border border-dashed border-emerald-700/60 rounded-xl flex items-center justify-center text-xs text-emerald-200/60">
                No opposing Imprints in play
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {oppAgents.map((inst) => {
                  const card = getVisualCard(inst.definitionId);
                  const isTargetable = isWaitingForTarget && validTargetIds.includes(inst.instanceId);
                  const canIntercept = Boolean(selectedAttackerId && inst.exerted && !isWaitingForTarget);
                  return (
                    <CardVisual
                      key={inst.instanceId}
                      card={card}
                      compact
                      exerted={inst.exerted}
                      sealedShut={inst.sealedShut}
                      shake={shakingKey === inst.instanceId}
                      damage={inst.damage}
                      effectivePower={rulesEngine.getEffectivePower(inst)}
                      effectiveWillpower={rulesEngine.getEffectiveWillpower(inst)}
                      playable={isTargetable || canIntercept}
                      onInspect={() => setInspectedCard(card)}
                      onClick={() => handleOppBoardCardClick(inst)}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Center Duel Log & Wax Pool Strip */}
          <div className="py-3 grid grid-cols-1 lg:grid-cols-3 gap-4 items-center border-b border-emerald-800/50">
            <div className="lg:col-span-2 bg-emerald-950/50 border border-emerald-800/70 rounded-xl px-4 py-2.5 text-xs text-emerald-100 max-h-20 overflow-y-auto space-y-1">
              {meta.logs.slice(0, 4).map((entry) => (
                <div key={entry.id} className="truncate">
                  {entry.text}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 bg-emerald-950/60 border border-emerald-700/60 rounded-xl px-4 py-2.5">
              <div>
                <div className="text-[11px] text-emerald-200">Wax Pool Sealed</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <Droplets className="w-4 h-4 text-sky-300" />
                  <span className="text-xs font-mono-nums text-amber-200">
                    {me.zones.waxPool.length} Sealed · {me.maxWax}/{MAX_WAX_CAP} Max
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-emerald-200">Deck</div>
                <div className="text-sm font-mono-nums font-bold">{me.zones.deck.length}</div>
              </div>
            </div>
          </div>

          {/* Player Board Zone */}
          <div className="py-4 min-h-[176px] border-b border-emerald-800/50">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-nums text-emerald-200/80">
                <span>
                  Your Board ({meAgents.length} Imprints · {meSeals.length} Relics)
                </span>
                {meSeals.map((sealInst) => {
                  const rCard = getVisualCard(sealInst.definitionId);
                  return (
                    <button
                      key={sealInst.instanceId}
                      type="button"
                      onClick={() => setInspectedCard(rCard)}
                      className="px-2 py-0.5 rounded bg-emerald-950/75 hover:bg-emerald-900 border border-amber-400/40 text-amber-200 text-[10px] font-medium cursor-pointer"
                    >
                      {rCard.name}
                    </button>
                  );
                })}
              </div>
              {selectedAttackerId && !isWaitingForTarget && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCrackSeal(selectedAttackerId)}
                    className="px-3 py-1 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-bold rounded-md flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Crack Seal for Clues
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAttackerId(null)}
                    className="px-2.5 py-1 bg-emerald-900 hover:bg-emerald-800 text-xs rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {isWaitingForTarget && (
                <div className="text-xs text-amber-200 flex items-center gap-1.5 font-semibold">
                  <Crosshair className="w-3.5 h-3.5" />
                  Select any highlighted Agent on either board to finish resolving.
                </div>
              )}
            </div>

            {meAgents.length === 0 ? (
              <div className="h-32 border border-dashed border-emerald-700/60 rounded-xl flex items-center justify-center text-xs text-emerald-200/60">
                Play Imprints from your hand below!
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {meAgents.map((inst) => {
                  const card = getVisualCard(inst.definitionId);
                  const isTargetable = isWaitingForTarget && validTargetIds.includes(inst.instanceId);
                  const canAct = isMyTurn && !isWaitingForTarget && !inst.exerted && !inst.sealedShut;
                  return (
                    <div key={inst.instanceId} className="relative">
                      <CardVisual
                        card={card}
                        compact
                        exerted={inst.exerted}
                        sealedShut={inst.sealedShut}
                        shake={shakingKey === inst.instanceId}
                        damage={inst.damage}
                        effectivePower={rulesEngine.getEffectivePower(inst)}
                        effectiveWillpower={rulesEngine.getEffectiveWillpower(inst)}
                        playable={isTargetable || canAct}
                        selected={selectedAttackerId === inst.instanceId}
                        onInspect={() => setInspectedCard(card)}
                        onClick={() => handleOwnBoardCardClick(inst)}
                      />
                      <div className="mt-1 h-4 text-center text-[10px] font-mono-nums text-rose-200">
                        {inst.sealedShut ? 'Sealed Shut' : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Player HUD & Hand */}
          <div className="pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 font-mono-nums text-sm font-bold">
                <span className="flex items-center gap-1.5 text-amber-300">
                  <Sparkles className="w-4 h-4" />
                  Your Clues: {me.clues} / {CLUES_TO_WIN}
                </span>
                <span className="flex items-center gap-1.5 text-sky-200">
                  <Droplets className="w-4 h-4" />
                  Signet Wax: {me.wax} / {me.maxWax}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!isMyTurn || isWaitingForTarget || me.sealedThisTurn}
                  onClick={() => setInkMode((v) => !v)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    inkMode
                      ? 'bg-sky-500 text-white border-sky-300'
                      : 'bg-pink-50/15 text-pink-100 border-pink-300/60 hover:bg-pink-50/25 disabled:opacity-40'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" />
                  {me.sealedThisTurn ? 'Sealed This Turn' : inkMode ? 'Click Card to Seal' : 'Seal a Card'}
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn || isWaitingForTarget}
                  onClick={handleEndTurn}
                  className={`px-4 py-2 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer ${
                    shakingKey === 'end_turn' ? 'animate-[card-shake_0.32s_ease-in-out]' : ''
                  }`}
                >
                  End Turn
                </button>
              </div>
            </div>

            {/* Hand Cards */}
            <div className="flex flex-wrap gap-3 pt-1">
              {meHand.map((inst) => {
                const def = getEngineDef(inst.definitionId);
                const card = getVisualCard(inst.definitionId);
                const canSeal = inkMode && isMyTurn && !isWaitingForTarget && !me.sealedThisTurn;
                const canPlay =
                  !inkMode && isMyTurn && !isWaitingForTarget && Boolean(def && me.wax >= def.cost);
                return (
                  <CardVisual
                    key={inst.instanceId}
                    card={card}
                    compact
                    shake={shakingKey === inst.instanceId}
                    playable={canSeal || canPlay}
                    onInspect={() => setInspectedCard(card)}
                    onClick={() => handleHandCardClick(inst)}
                  />
                );
              })}
            </div>
          </div>

          {/* Victory / Defeat Overlay */}
          <AnimatePresence>
            {isGameOver && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-6 z-20"
              >
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="max-w-md w-full bg-white text-stone-900 rounded-2xl p-7 text-center shadow-xl border border-stone-200"
                >
                  <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <h3 className="text-2xl font-bold">
                    {seriesOutcome?.seriesWon
                      ? seriesOutcome.unlockedVault !== null
                        ? `Series Victory! Vault #${String(seriesOutcome.unlockedVault).padStart(2, '0')} Unlocked`
                        : 'Best-of-3 Series Victory!'
                      : gameState.winnerId === mySeat
                      ? 'Match Victory!'
                      : seriesOutcome?.seriesEnded
                      ? 'Series Defeat — Series Reset'
                      : 'Rival Claimed This Match'}
                  </h3>
                  <p className="text-sm text-stone-600 mt-2 font-mono-nums">
                    Final Clues: {me.clues} – {opp.clues}
                    {seriesOutcome ? ` · Series Record: ${seriesOutcome.winsAfter}–${seriesOutcome.lossesAfter}` : ''}
                  </p>
                  <p className="text-sm text-stone-600 mt-1.5">
                    {seriesOutcome?.seriesWon
                      ? seriesOutcome.unlockedVault !== null
                        ? `You won 2 of 3 matches and unlocked Vault #${String(seriesOutcome.unlockedVault).padStart(2, '0')}!`
                        : 'You swept the Best-of-3 series—all 12 even Vaults are now unlocked!'
                      : gameState.winnerId === mySeat
                      ? 'Win 1 more match in this Best-of-3 series to unlock the next even Vault.'
                      : seriesOutcome?.seriesEnded
                      ? 'Your opponent took 2 matches first. Start a fresh Best-of-3 series whenever ready!'
                      : 'Tighten your deck and take the next match to even the series.'}
                  </p>
                  {postGameSummary && (
                    <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-3 text-left space-y-2.5">
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                        <div>
                          <div className="text-stone-500">Winning House Pair</div>
                          <div className="font-semibold text-stone-900 truncate" title={postGameSummary.winningHousePair}>
                            {postGameSummary.winningHousePair}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-500">Going First?</div>
                          <div className="font-semibold text-stone-900 font-mono-nums">
                            {postGameSummary.goingFirst}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-500">Final Turn #</div>
                          <div className="font-semibold text-stone-900 font-mono-nums">
                            {postGameSummary.finalTurn}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-500">Cards Left in Deck</div>
                          <div className="font-semibold text-stone-900 font-mono-nums">
                            {postGameSummary.cardsLeftInDeck}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/80">
                        <span className="text-[11px] text-stone-500">Playtest checklist row</span>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                                await navigator.clipboard.writeText(postGameSummary.markdownRow);
                                setLogRowCopied(true);
                                setLogRowFallback(false);
                                notify('Match log row copied');
                                return;
                              }
                            } catch {
                              // Clipboard blocked in iframe/preview; show inline copy fallback
                            }
                            setLogRowCopied(false);
                            setLogRowFallback(true);
                            notify('Clipboard blocked — copy the row below.');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold rounded-md border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {logRowCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          {logRowCopied ? 'Copied' : 'Copy Log Row'}
                        </button>
                      </div>
                      {logRowFallback && (
                        <input
                          type="text"
                          readOnly
                          value={postGameSummary.markdownRow}
                          onFocus={(e) => e.currentTarget.select()}
                          aria-label="Playtest match log markdown row"
                          className="w-full px-2.5 py-1.5 rounded-md border border-stone-300 bg-white font-mono-nums text-[11px] text-stone-800 focus:outline-2 focus:outline-[#D1357A]"
                        />
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleRestartBot}
                    className="mt-5 px-5 py-2.5 bg-[#D1357A] hover:bg-[#B82867] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {seriesOutcome?.seriesEnded ? 'Start Next Series' : 'Play Next Match'}
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Card Detail Inspector Modal */}
      <AnimatePresence>
        {inspectedCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInspectedCard(null)}
            className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className={`max-w-md w-full bg-white rounded-2xl border-2 shadow-2xl overflow-hidden text-stone-900 ${
                inspectedCard.rarity === 'Vault Epic' ? 'border-amber-400' : 'border-stone-200'
              }`}
            >
              <div
                className="px-5 py-4 flex items-center justify-between gap-3 text-white"
                style={{ backgroundColor: HOUSE_META[inspectedCard.house].accentHex }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-black/25 ring-2 ring-amber-300/80 flex items-center justify-center font-mono-nums text-sm font-bold shrink-0">
                    {inspectedCard.cost}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-base font-bold truncate">{inspectedCard.name}</h4>
                    <div className="text-xs text-white/85 truncate">{inspectedCard.subtitle}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedCard(null)}
                  aria-label="Close card inspector"
                  className="p-1.5 rounded-lg bg-black/20 hover:bg-black/35 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {inspectedCard.rarity === 'Vault Epic' && (
                <div className="h-1 w-full bg-gradient-to-r from-amber-400 via-yellow-100 to-amber-500" />
              )}

              <div className="relative w-full aspect-[4/3] max-h-52 bg-stone-100 overflow-hidden border-b border-stone-200">
                {!inspectorImgError ? (
                  <img
                    src={getCardArtImage(inspectedCard)}
                    alt={inspectedCard.name}
                    referrerPolicy="no-referrer"
                    onError={() => setInspectorImgError(true)}
                    className={`w-full h-full object-cover ${inspectedCard.artImage ? 'object-top' : 'object-center'}`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-stone-100">
                    <HouseSymbol
                      house={inspectedCard.house}
                      className="w-12 h-12"
                      color={HOUSE_META[inspectedCard.house].accentHex}
                    />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
                {!inspectedCard.artImage && !inspectorImgError && inspectedCard.archetype === 'canto' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="absolute inset-2 rounded-lg border border-amber-200/75" />
                    <div
                      className="w-12 h-12 rounded-full bg-white/90 border shadow-sm flex items-center justify-center"
                      style={{ borderColor: HOUSE_META[inspectedCard.house].accentHex }}
                    >
                      <ScrollText
                        className="w-6 h-6"
                        style={{ color: HOUSE_META[inspectedCard.house].accentHex }}
                      />
                    </div>
                  </div>
                )}
                {!inspectedCard.artImage && !inspectorImgError && inspectedCard.archetype === 'relic' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="absolute inset-2 rounded-lg border border-amber-300/80 ring-1 ring-inset ring-black/15" />
                    <div
                      className="w-12 h-12 rounded-full bg-white/90 border shadow-sm flex items-center justify-center"
                      style={{ borderColor: HOUSE_META[inspectedCard.house].accentHex }}
                    >
                      <KeyRound
                        className="w-6 h-6"
                        style={{ color: HOUSE_META[inspectedCard.house].accentHex }}
                      />
                    </div>
                  </div>
                )}
                {inspectedCard.rarity === 'Vault Epic' && (
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_48%,rgba(245,158,11,0.34)_100%)] ring-1 ring-inset ring-amber-300/75 pointer-events-none" />
                )}
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-stone-600">
                  <span className="flex items-center gap-1.5 font-semibold" style={{ color: HOUSE_META[inspectedCard.house].accentHex }}>
                    <HouseSymbol house={inspectedCard.house} className="w-3.5 h-3.5" color={HOUSE_META[inspectedCard.house].accentHex} />
                    {HOUSE_META[inspectedCard.house].name}
                  </span>
                  <span>
                    {inspectedCard.archetype === 'glimmer' ? 'Imprint' : inspectedCard.archetype === 'canto' ? 'Writ' : 'Relic'} · {inspectedCard.rarity}
                  </span>
                </div>

                {inspectedCard.archetype === 'glimmer' && (
                  <div className="flex items-center gap-4 text-sm font-mono-nums font-bold bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5">
                    <span className="flex items-center gap-1 text-rose-700">
                      <Swords className="w-4 h-4" /> {inspectedCard.strength} Strength
                    </span>
                    <span className="flex items-center gap-1 text-sky-700">
                      <Shield className="w-4 h-4" /> {inspectedCard.willpower} Willpower
                    </span>
                    <span className="flex items-center gap-1 text-amber-700">
                      <Sparkles className="w-4 h-4" /> {inspectedCard.loreValue} Clues
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-stone-500">
                    {inspectedCard.keywords.length > 0 ? inspectedCard.keywords.join(' · ') : 'Card Rules'} · Sealable into Wax
                  </div>
                  <p className="text-sm text-stone-800 leading-relaxed bg-amber-50/60 border border-amber-200/80 rounded-xl p-3.5">
                    {inspectedCard.abilityText}
                  </p>
                  <p className="text-xs text-stone-600 italic leading-relaxed">
                    “{inspectedCard.loreSnippet}”
                  </p>
                </div>

                <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                  <span>{inspectedCard.clueTag}</span>
                  <button
                    type="button"
                    onClick={() => setInspectedCard(null)}
                    className="px-3.5 py-1.5 bg-[#D1357A] hover:bg-[#B82867] text-white font-semibold rounded-lg cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Replay Export Fallback Modal (shown when clipboard API is blocked) */}
      <AnimatePresence>
        {replayModalJson !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReplayModalJson(null)}
            className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-lg w-full bg-white rounded-2xl border border-stone-200 shadow-2xl overflow-hidden text-stone-900"
            >
              <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Bug className="w-4 h-4 text-[#9D1D58] shrink-0" />
                  <h4 className="text-sm font-bold truncate">Export Replay JSON</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setReplayModalJson(null)}
                  aria-label="Close replay export modal"
                  className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <p className="text-xs text-stone-600">
                  Clipboard access was blocked by the preview frame. Copy the JSON below or download{' '}
                  <span className="font-mono-nums font-medium text-stone-800">{replayModalFilename}</span>.
                </p>
                <textarea
                  readOnly
                  value={replayModalJson}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Match replay JSON"
                  className="w-full h-64 p-3 rounded-xl border border-stone-200 bg-stone-50 font-mono-nums text-[11px] leading-relaxed text-stone-800 resize-none focus:outline-2 focus:outline-[#D1357A]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => triggerReplayDownload(replayModalJson, replayModalFilename)}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyModalReplay()}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#D1357A] hover:bg-[#B82867] text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    {replayCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {replayCopied ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
