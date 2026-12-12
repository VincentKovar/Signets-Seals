import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Swords,
  Droplets,
  BookOpen,
  RotateCcw,
  Volume2,
  VolumeX,
  Music,
  Layers,
  Users,
  Trophy,
  KeyRound,
} from 'lucide-react';
import {
  CARD_CATALOG,
  DEFAULT_STARTER_DECK,
  HOUSE_META,
  RIVAL_BOT_DECK,
} from '../data/inkboundCatalog';
import { useGameSession } from '../context/GameSessionContext';
import type { BoardGlimmer, CardDefinition, DuelMatchState, DuelPlayerState } from '../types/game';
import { CardVisual } from './CardVisual';
import { soundFx } from '../lib/soundFx';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getCard(id: string): CardDefinition {
  return CARD_CATALOG.find((c) => c.id === id) || CARD_CATALOG[0];
}

function buildInitialPlayer(
  uid: string,
  name: string,
  house: DuelPlayerState['house'],
  deckIds: string[]
): DuelPlayerState {
  const shuffled = shuffle(deckIds.length >= 10 ? deckIds : DEFAULT_STARTER_DECK);
  const hand = shuffled.slice(0, 5);
  const deck = shuffled.slice(5);
  return {
    uid,
    name,
    house,
    lore: 0,
    clueShards: 0,
    inkMax: 1,
    inkAvailable: 1,
    inkedThisTurn: false,
    deck,
    hand,
    board: [],
    relicsInPlay: [],
    discard: [],
  };
}

function createBotMatch(playerUid: string, playerName: string, playerHouse: DuelPlayerState['house'], deckIds: string[]): DuelMatchState {
  return {
    matchId: `bot_${Date.now()}`,
    mode: 'bot',
    turnNumber: 1,
    activeSeat: 'p1',
    winnerSeat: null,
    p1: buildInitialPlayer(playerUid, playerName, playerHouse, deckIds),
    p2: buildInitialPlayer('bot_archivist', 'Rival Archivist', 'crimson', RIVAL_BOT_DECK),
    logs: [{ id: 'init', text: 'Duel begun! First Explorer to 20 Clues unlocks Vault #05.' }],
  };
}

function drawCards(player: DuelPlayerState, count: number): DuelPlayerState {
  let deck = [...player.deck];
  let discard = [...player.discard];
  const hand = [...player.hand];
  for (let i = 0; i < count; i++) {
    if (deck.length === 0 && discard.length > 0) {
      deck = shuffle(discard);
      discard = [];
    }
    if (deck.length > 0) {
      hand.push(deck.shift()!);
    }
  }
  return { ...player, deck, discard, hand };
}

function grantClueShard(
  player: DuelPlayerState,
  amount: number,
  logs: DuelMatchState['logs'],
  actorLabel: string
): DuelPlayerState {
  let shards = player.clueShards + amount;
  let lore = player.lore;
  let updated = { ...player };
  if (shards >= 3) {
    shards -= 3;
    lore += 2;
    updated = drawCards(updated, 1);
    logs.unshift({
      id: `clue_${Date.now()}_${Math.random()}`,
      text: `${actorLabel} completed a 3-Charge Clue-Lock! +2 Clues & Draw 1 card.`,
      house: player.house,
    });
  }
  return { ...updated, clueShards: shards, lore };
}

export const CardArena: React.FC = () => {
  const {
    profile,
    privateAccount,
    duelRooms,
    activeDuelPayload,
    sendWsMessage,
    unlockClue,
    toggleDeckCard,
    notify,
    wsConnected,
  } = useGameSession();

  const [arenaTab, setArenaTab] = useState<'table' | 'deck' | 'lobby'>('table');
  const [match, setMatch] = useState<DuelMatchState>(() =>
    createBotMatch(
      profile?.uid || 'guest',
      profile?.displayName || 'Explorer',
      profile?.house || 'solis',
      privateAccount?.activeDeck || DEFAULT_STARTER_DECK
    )
  );
  const [inkMode, setInkMode] = useState(false);
  const [selectedAttackerId, setSelectedAttackerId] = useState<string | null>(null);
  const [singingCantoIndex, setSingingCantoIndex] = useState<number | null>(null);
  const [soundMuted, setSoundMuted] = useState(false);
  const [activeMpRoomId, setActiveMpRoomId] = useState<string | null>(null);
  const [localSeat, setLocalSeat] = useState<'p1' | 'p2'>('p1');
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clueAwardedRef = useRef(false);

  // Sync multiplayer state from WebSocket
  useEffect(() => {
    if (!activeDuelPayload || !activeDuelPayload.room) return;
    const room = activeDuelPayload.room as {
      roomId: string;
      hostUid: string;
      guestUid: string | null;
      state: DuelMatchState | null;
    };
    if (room.roomId === activeMpRoomId && room.state) {
      setMatch(room.state);
    }
  }, [activeDuelPayload, activeMpRoomId]);

  const myUid = profile?.uid || 'guest';
  const mySeat: 'p1' | 'p2' = match.mode === 'bot' ? 'p1' : localSeat;
  const oppSeat: 'p1' | 'p2' = mySeat === 'p1' ? 'p2' : 'p1';
  const isMyTurn = match.activeSeat === mySeat && !match.winnerSeat;
  const me = match[mySeat];
  const opp = match[oppSeat];

  const commitMatch = useCallback(
    (next: DuelMatchState) => {
      // Check winner
      let finalState = next;
      if (!finalState.winnerSeat) {
        if (finalState.p1.lore >= 20) {
          finalState = { ...finalState, winnerSeat: 'p1' };
        } else if (finalState.p2.lore >= 20) {
          finalState = { ...finalState, winnerSeat: 'p2' };
        }
      }
      setMatch(finalState);
      if (finalState.mode === 'multiplayer' && activeMpRoomId) {
        sendWsMessage({
          type: 'duel:sync',
          roomId: activeMpRoomId,
          state: finalState,
          status: finalState.winnerSeat ? 'finished' : 'active',
        });
      }
    },
    [activeMpRoomId, sendWsMessage]
  );

  // Award Clue #5 on victory
  useEffect(() => {
    if (match.winnerSeat === mySeat && !clueAwardedRef.current) {
      clueAwardedRef.current = true;
      soundFx.playVaultUnlock();
      unlockClue(5);
    }
  }, [match.winnerSeat, mySeat, unlockClue]);

  // Bot turn logic
  useEffect(() => {
    if (match.mode !== 'bot' || match.activeSeat !== 'p2' || match.winnerSeat) return;

    botTimerRef.current = setTimeout(() => {
      let bot = { ...match.p2 };
      let player = { ...match.p1 };
      const logs = [...match.logs];

      // 1. Ready bot board & replenish ink + draw 1
      bot.board = bot.board.map((g) => ({ ...g, exerted: false, dry: true, strengthBonus: 0 }));
      if (bot.inkMax < 10) {
        // Ink an inkable card if possible
        const inkIdx = bot.hand.findIndex((id) => getCard(id).inkable);
        if (inkIdx !== -1 && !bot.inkedThisTurn) {
          bot.hand = bot.hand.filter((_, i) => i !== inkIdx);
          bot.inkMax += 1;
          bot.inkedThisTurn = true;
        }
      }
      bot.inkAvailable = bot.inkMax;
      bot = drawCards(bot, 1);

      // 2. Play affordable cards from hand
      for (let pass = 0; pass < 2; pass++) {
        const playableIdx = bot.hand.findIndex((id) => {
          const c = getCard(id);
          return c.cost <= bot.inkAvailable && c.archetype !== 'canto';
        });
        if (playableIdx === -1) break;
        const cardId = bot.hand[playableIdx];
        const card = getCard(cardId);
        bot.hand = bot.hand.filter((_, i) => i !== playableIdx);
        bot.inkAvailable -= card.cost;

        if (card.archetype === 'glimmer') {
          bot.board = [
            ...bot.board,
            {
              instanceId: `bot_g_${Date.now()}_${Math.random()}`,
              cardId,
              exerted: false,
              dry: card.keywords.includes('Rush'),
              damage: 0,
              strengthBonus: 0,
              warded: card.keywords.includes('Ward'),
            },
          ];
          logs.unshift({ id: `bl_${Date.now()}_${Math.random()}`, text: `Rival Archivist summoned ${card.name}.`, house: bot.house });
        } else if (card.archetype === 'relic') {
          bot.relicsInPlay = [...bot.relicsInPlay, cardId];
          bot = grantClueShard(bot, 1, logs, 'Rival Archivist');
          logs.unshift({ id: `br_${Date.now()}_${Math.random()}`, text: `Rival Archivist placed relic ${card.name}.`, house: bot.house });
        }
      }

      // 3. Quest or challenge with dry glimmers
      const sentinels = player.board.filter((g) => g.exerted && getCard(g.cardId).keywords.includes('Sentinel'));
      const exertedTargets = sentinels.length > 0 ? sentinels : player.board.filter((g) => g.exerted);

      const nextBotBoard: BoardGlimmer[] = [];
      for (const g of bot.board) {
        if (!g.dry || g.exerted) {
          nextBotBoard.push(g);
          continue;
        }
        const card = getCard(g.cardId);
        const target = exertedTargets.find((t) => {
          const tc = getCard(t.cardId);
          const evasiveOk = !tc.keywords.includes('Evasive') || card.keywords.includes('Evasive');
          return evasiveOk && card.strength >= tc.willpower - t.damage;
        });

        if (target && card.strength >= 2) {
          // Challenge!
          const tc = getCard(target.cardId);
          target.damage += card.strength;
          const survivingDamage = g.damage + tc.strength;
          logs.unshift({
            id: `bc_${Date.now()}_${Math.random()}`,
            text: `Rival's ${card.name} challenged ${tc.name}!`,
            house: bot.house,
          });
          if (survivingDamage < card.willpower) {
            nextBotBoard.push({ ...g, exerted: true, damage: survivingDamage });
          } else {
            bot.discard = [...bot.discard, g.cardId];
          }
        } else {
          // Quest!
          bot.lore += card.loreValue;
          if (card.keywords.includes('Clue-Lock')) {
            bot = grantClueShard(bot, 1, logs, 'Rival Archivist');
          }
          logs.unshift({
            id: `bq_${Date.now()}_${Math.random()}`,
            text: `Rival's ${card.name} quested for +${card.loreValue} Clues.`,
            house: bot.house,
          });
          nextBotBoard.push({ ...g, exerted: true });
        }
      }
      bot.board = nextBotBoard;
      // Remove banished player glimmers
      const survivingPlayerBoard: BoardGlimmer[] = [];
      for (const pg of player.board) {
        const pc = getCard(pg.cardId);
        if (pg.damage >= pc.willpower) {
          player.discard = [...player.discard, pg.cardId];
        } else {
          survivingPlayerBoard.push(pg);
        }
      }
      player.board = survivingPlayerBoard;

      // 4. Pass turn back to p1: ready player's board, ink, draw 1
      player.board = player.board.map((g) => ({ ...g, exerted: false, dry: true, strengthBonus: 0 }));
      player.inkAvailable = player.inkMax;
      player.inkedThisTurn = false;
      player = drawCards(player, 1);

      bot.inkedThisTurn = false;

      const winnerSeat = bot.lore >= 20 ? 'p2' : player.lore >= 20 ? 'p1' : null;
      soundFx.playCardSnap();
      setMatch({
        ...match,
        turnNumber: match.turnNumber + 1,
        activeSeat: 'p1',
        winnerSeat,
        p1: player,
        p2: bot,
        logs: logs.slice(0, 14),
      });
    }, 850);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [match]);

  const handleRestartBot = () => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    clueAwardedRef.current = false;
    setActiveMpRoomId(null);
    setLocalSeat('p1');
    setInkMode(false);
    setSelectedAttackerId(null);
    setSingingCantoIndex(null);
    setMatch(
      createBotMatch(
        myUid,
        profile?.displayName || 'Explorer',
        profile?.house || 'solis',
        privateAccount?.activeDeck || DEFAULT_STARTER_DECK
      )
    );
    soundFx.playCardSnap();
  };

  const handleHandCardClick = (handIndex: number) => {
    if (!isMyTurn) return;
    const cardId = me.hand[handIndex];
    const card = getCard(cardId);
    const logs = [...match.logs];

    // Inkwell action
    if (inkMode) {
      if (!card.inkable) {
        notify('That card is not Meltable (no golden ring around cost).');
        return;
      }
      if (me.inkedThisTurn) {
        notify('You already melted 1 card into Signet Wax this turn.');
        return;
      }
      const nextMe: DuelPlayerState = {
        ...me,
        hand: me.hand.filter((_, i) => i !== handIndex),
        inkMax: Math.min(12, me.inkMax + 1),
        inkAvailable: me.inkAvailable + 1,
        inkedThisTurn: true,
      };
      logs.unshift({ id: `ink_${Date.now()}`, text: `${me.name} melted ${card.name} (+1 Max Wax).`, house: me.house });
      setInkMode(false);
      soundFx.playInkDrop();
      commitMatch({ ...match, [mySeat]: nextMe, logs: logs.slice(0, 14) });
      return;
    }

    // Invoke Writ mode check
    if (card.archetype === 'canto') {
      const eligibleSingers = me.board.filter((g) => {
        if (!g.dry || g.exerted) return false;
        const gc = getCard(g.cardId);
        const effectiveCost = gc.keywords.includes('Resonance') ? Math.max(gc.cost, 4) : gc.cost;
        return effectiveCost >= card.cost;
      });
      if (eligibleSingers.length > 0 && singingCantoIndex !== handIndex) {
        setSingingCantoIndex(handIndex);
        notify(`Select a glowing Imprint to Invoke "${card.name}" for FREE, or click again to pay ${card.cost} Wax.`);
        return;
      }
    }

    // Check Cipher-Shift option
    const shiftBase = card.keywords.includes('Cipher-Shift')
      ? me.board.find((g) => getCard(g.cardId).house === card.house)
      : undefined;
    const effectiveCost = shiftBase && card.shiftCost !== undefined ? card.shiftCost : card.cost;

    if (me.inkAvailable < effectiveCost) {
      notify(`Need ${effectiveCost} Wax (${me.inkAvailable} available). Melt a card or end turn!`);
      return;
    }

    setSingingCantoIndex(null);
    let nextMe: DuelPlayerState = {
      ...me,
      hand: me.hand.filter((_, i) => i !== handIndex),
      inkAvailable: me.inkAvailable - effectiveCost,
    };
    let nextOpp = { ...opp };

    if (card.archetype === 'glimmer') {
      const newGlimmer: BoardGlimmer = {
        instanceId: `g_${Date.now()}_${Math.random()}`,
        cardId,
        exerted: false,
        dry: card.keywords.includes('Rush') || Boolean(shiftBase),
        damage: 0,
        strengthBonus: 0,
        warded: card.keywords.includes('Ward'),
      };
      if (shiftBase) {
        nextMe.board = nextMe.board.map((g) => (g.instanceId === shiftBase.instanceId ? newGlimmer : g));
        logs.unshift({
          id: `shift_${Date.now()}`,
          text: `${me.name} Cipher-Shifted ${card.name} onto ${getCard(shiftBase.cardId).name}!`,
          house: me.house,
        });
      } else {
        nextMe.board = [...nextMe.board, newGlimmer];
        logs.unshift({ id: `sum_${Date.now()}`, text: `${me.name} played ${card.name}.`, house: me.house });
      }

      // On-play triggers
      if (card.id === 'verdant_sprout') {
        nextMe.inkMax = Math.min(12, nextMe.inkMax + 1);
      } else if (card.id === 'lumen_tinkerer' && nextMe.relicsInPlay.length > 0) {
        nextMe = drawCards(nextMe, 1);
      } else if (card.id === 'verdant_dryad') {
        nextMe.board = nextMe.board.map((g) => ({ ...g, strengthBonus: g.strengthBonus + 1 }));
      } else if (card.id === 'crimson_captain' && nextOpp.board.length > 0) {
        const target = nextOpp.board[0];
        target.damage += 2;
        if (target.damage >= getCard(target.cardId).willpower) {
          nextOpp.discard = [...nextOpp.discard, target.cardId];
          nextOpp.board = nextOpp.board.slice(1);
        }
      } else if (card.id === 'umbra_oracle') {
        nextMe.lore += 2;
        if (nextOpp.board.length > 0) nextOpp.board[0].exerted = true;
      } else if (card.id === 'lumen_admiral' && nextOpp.board.length > 0) {
        nextOpp.board[0].exerted = true;
      }
    } else if (card.archetype === 'relic') {
      nextMe.relicsInPlay = [...nextMe.relicsInPlay, cardId];
      nextMe = grantClueShard(nextMe, 1, logs, me.name);
      if (card.id === 'solis_relic_compass') nextMe.inkAvailable += 1;
      if (card.id === 'lumen_relic_orrery') nextMe = drawCards(nextMe, 1);
      if (card.id === 'verdant_relic_seed') nextMe.inkMax = Math.min(12, nextMe.inkMax + 1);
      if (card.id === 'crimson_relic_grapple') {
        nextMe.board = nextMe.board.map((g) => ({ ...g, strengthBonus: g.strengthBonus + 1 }));
      }
      if (card.id === 'umbra_relic_prism') nextMe.lore += 1;
      logs.unshift({ id: `rel_${Date.now()}`, text: `${me.name} activated relic ${card.name}.`, house: me.house });
    } else if (card.archetype === 'canto') {
      nextMe.discard = [...nextMe.discard, cardId];
      const result = resolveCanto(card, nextMe, nextOpp, logs);
      nextMe = result.caster;
      nextOpp = result.opponent;
    }

    soundFx.playCardSnap();
    commitMatch({ ...match, [mySeat]: nextMe, [oppSeat]: nextOpp, logs: logs.slice(0, 14) });
  };

  function resolveCanto(
    card: CardDefinition,
    caster: DuelPlayerState,
    opponent: DuelPlayerState,
    logs: DuelMatchState['logs']
  ) {
    let nextCaster = { ...caster };
    let nextOpp = { ...opponent };

    if (card.cantoEffect === 'draw_2') {
      nextCaster = drawCards(nextCaster, 2);
    } else if (card.cantoEffect === 'lore_surge_2') {
      nextCaster.lore += 2;
      nextCaster = grantClueShard(nextCaster, 1, logs, nextCaster.name);
    } else if (card.cantoEffect === 'heal_3_draw_1') {
      nextCaster.board = nextCaster.board.map((g) => ({ ...g, damage: Math.max(0, g.damage - 3) }));
      nextCaster = drawCards(nextCaster, 1);
    } else if (card.cantoEffect === 'damage_3') {
      const targetIdx = nextOpp.board.findIndex((g) => !g.warded);
      if (targetIdx !== -1) {
        const tgt = { ...nextOpp.board[targetIdx], damage: nextOpp.board[targetIdx].damage + 3 };
        if (tgt.damage >= getCard(tgt.cardId).willpower) {
          nextOpp.discard = [...nextOpp.discard, tgt.cardId];
          nextOpp.board = nextOpp.board.filter((_, i) => i !== targetIdx);
        } else {
          nextOpp.board = nextOpp.board.map((g, i) => (i === targetIdx ? tgt : g));
        }
      }
    } else if (card.cantoEffect === 'exert_enemy') {
      const targetIdx = nextOpp.board.findIndex((g) => !g.warded && !g.exerted);
      if (targetIdx !== -1) {
        nextOpp.board = nextOpp.board.map((g, i) => (i === targetIdx ? { ...g, exerted: true } : g));
      }
      nextCaster.lore += 1;
    }

    logs.unshift({ id: `canto_${Date.now()}`, text: `${nextCaster.name} invoked "${card.name}"!`, house: nextCaster.house });
    return { caster: nextCaster, opponent: nextOpp };
  }

  const handleBoardGlimmerClick = (g: BoardGlimmer) => {
    if (!isMyTurn) return;

    // If invoking a Writ free
    if (singingCantoIndex !== null) {
      const cantoId = me.hand[singingCantoIndex];
      const canto = getCard(cantoId);
      const singer = getCard(g.cardId);
      const effectiveCost = singer.keywords.includes('Resonance') ? Math.max(singer.cost, 4) : singer.cost;
      if (!g.dry || g.exerted || effectiveCost < canto.cost) {
        notify('Select a ready Imprint with high enough cost to invoke this Writ.');
        return;
      }
      const logs = [...match.logs];
      let nextMe: DuelPlayerState = {
        ...me,
        hand: me.hand.filter((_, i) => i !== singingCantoIndex),
        discard: [...me.discard, cantoId],
        board: me.board.map((b) => (b.instanceId === g.instanceId ? { ...b, exerted: true } : b)),
      };
      const res = resolveCanto(canto, nextMe, opp, logs);
      nextMe = res.caster;
      setSingingCantoIndex(null);
      soundFx.playQuestLore();
      commitMatch({ ...match, [mySeat]: nextMe, [oppSeat]: res.opponent, logs: logs.slice(0, 14) });
      return;
    }

    if (!g.dry || g.exerted) {
      notify(g.exerted ? 'This Imprint is already exerted.' : 'This Imprint’s wax is still setting until next turn.');
      return;
    }

    // Toggle attacker selection if there are exerted opposing glimmers, else direct Quest!
    const hasExertedOpponents = opp.board.some((o) => o.exerted);
    if (selectedAttackerId === g.instanceId) {
      setSelectedAttackerId(null);
      return;
    }
    if (hasExertedOpponents) {
      setSelectedAttackerId(g.instanceId);
    } else {
      handleQuestWithGlimmer(g.instanceId);
    }
  };

  const handleQuestWithGlimmer = (instanceId: string) => {
    if (!isMyTurn) return;
    const g = me.board.find((b) => b.instanceId === instanceId);
    if (!g || !g.dry || g.exerted) return;
    const card = getCard(g.cardId);
    const logs = [...match.logs];
    const bonusLore = card.id === 'solis_paladin' && me.clueShards >= 2 ? 1 : 0;
    const totalLore = card.loreValue + bonusLore;

    let nextMe: DuelPlayerState = {
      ...me,
      lore: me.lore + totalLore,
      board: me.board.map((b) => (b.instanceId === instanceId ? { ...b, exerted: true } : b)),
    };
    logs.unshift({
      id: `q_${Date.now()}`,
      text: `${me.name}'s ${card.name} quested for +${totalLore} Clues.`,
      house: me.house,
    });
    if (card.keywords.includes('Clue-Lock')) {
      nextMe = grantClueShard(nextMe, 1, logs, me.name);
    }
    setSelectedAttackerId(null);
    soundFx.playQuestLore();
    commitMatch({ ...match, [mySeat]: nextMe, logs: logs.slice(0, 14) });
  };

  const handleChallengeTarget = (target: BoardGlimmer) => {
    if (!isMyTurn || !selectedAttackerId) return;
    const attacker = me.board.find((g) => g.instanceId === selectedAttackerId);
    if (!attacker) return;
    const aCard = getCard(attacker.cardId);
    const tCard = getCard(target.cardId);

    if (!target.exerted) {
      notify('You may only Challenge exerted opposing Imprints.');
      return;
    }
    const oppSentinels = opp.board.filter((o) => o.exerted && getCard(o.cardId).keywords.includes('Sentinel'));
    if (oppSentinels.length > 0 && !tCard.keywords.includes('Sentinel')) {
      notify('An opposing Sentinel must be challenged first!');
      return;
    }
    if (tCard.keywords.includes('Evasive') && !aCard.keywords.includes('Evasive')) {
      notify('Only Evasive Imprints can challenge an Evasive Imprint!');
      return;
    }

    const logs = [...match.logs];
    const aTotalDmg = attacker.damage + tCard.strength;
    const tTotalDmg = target.damage + aCard.strength + attacker.strengthBonus;

    let nextMe: DuelPlayerState = { ...me };
    let nextOpp: DuelPlayerState = { ...opp };

    if (aTotalDmg >= aCard.willpower) {
      nextMe.board = nextMe.board.filter((g) => g.instanceId !== attacker.instanceId);
      nextMe.discard = [...nextMe.discard, attacker.cardId];
    } else {
      nextMe.board = nextMe.board.map((g) =>
        g.instanceId === attacker.instanceId ? { ...g, exerted: true, damage: aTotalDmg } : g
      );
    }

    if (tTotalDmg >= tCard.willpower) {
      nextOpp.board = nextOpp.board.filter((g) => g.instanceId !== target.instanceId);
      nextOpp.discard = [...nextOpp.discard, target.cardId];
      logs.unshift({
        id: `ch_${Date.now()}`,
        text: `${aCard.name} banished ${tCard.name} in a challenge!`,
        house: me.house,
      });
    } else {
      nextOpp.board = nextOpp.board.map((g) =>
        g.instanceId === target.instanceId ? { ...g, damage: tTotalDmg } : g
      );
      logs.unshift({
        id: `ch_${Date.now()}`,
        text: `${aCard.name} challenged ${tCard.name} for ${aCard.strength + attacker.strengthBonus} damage.`,
        house: me.house,
      });
    }

    if (aCard.keywords.includes('Clue-Lock')) {
      nextMe = grantClueShard(nextMe, 1, logs, me.name);
    }

    setSelectedAttackerId(null);
    soundFx.playChallengeClash();
    commitMatch({ ...match, [mySeat]: nextMe, [oppSeat]: nextOpp, logs: logs.slice(0, 14) });
  };

  const handleEndTurn = () => {
    if (!isMyTurn) return;
    setInkMode(false);
    setSelectedAttackerId(null);
    setSingingCantoIndex(null);

    if (match.mode === 'bot') {
      commitMatch({
        ...match,
        activeSeat: 'p2',
      });
    } else {
      // Multiplayer turn pass: ready opponent, draw 1
      let nextOpp = {
        ...opp,
        board: opp.board.map((g) => ({ ...g, exerted: false, dry: true, strengthBonus: 0 })),
        inkAvailable: opp.inkMax,
        inkedThisTurn: false,
      };
      nextOpp = drawCards(nextOpp, 1);
      commitMatch({
        ...match,
        turnNumber: match.turnNumber + 1,
        activeSeat: oppSeat,
        [oppSeat]: nextOpp,
      });
    }
  };

  const handleCreateMpTable = () => {
    if (!wsConnected) {
      notify('Connecting to multiplayer server...');
      return;
    }
    const fresh = createBotMatch(
      myUid,
      profile?.displayName || 'Explorer',
      profile?.house || 'solis',
      privateAccount?.activeDeck || DEFAULT_STARTER_DECK
    );
    fresh.mode = 'multiplayer';
    fresh.p2 = buildInitialPlayer('waiting', 'Waiting for Challenger', 'lumen', RIVAL_BOT_DECK);
    fresh.logs = [{ id: 'mp_init', text: 'Multiplayer Arena table opened! Waiting for challenger.' }];
    setLocalSeat('p1');
    clueAwardedRef.current = false;
    sendWsMessage({
      type: 'duel:create',
      hostName: profile?.displayName || 'Explorer',
      hostHouse: profile?.house || 'solis',
      initialState: fresh,
    });
    setArenaTab('table');
    notify('Multiplayer duel table created!');
  };

  // Capture roomId when duel:joined arrives
  useEffect(() => {
    if (activeDuelPayload?.roomId) {
      setActiveMpRoomId(activeDuelPayload.roomId);
    }
  }, [activeDuelPayload]);

  const handleJoinMpTable = (roomId: string) => {
    setLocalSeat('p2');
    setActiveMpRoomId(roomId);
    clueAwardedRef.current = false;
    sendWsMessage({
      type: 'duel:join',
      roomId,
      guestName: profile?.displayName || 'Challenger',
      guestHouse: profile?.house || 'lumen',
    });
    setArenaTab('table');
    notify('Joined multiplayer duel table!');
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
            Race to 20 Clues · Melt cards into Signet Wax once per turn · Trigger Cipher-Shift, Resonance Writs &amp; Clue-Lock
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
                Click any owned card below to add or remove copies (target 20–24 cards, max 3 of a kind).
              </p>
            </div>
            <div className="font-mono-nums text-sm font-semibold text-stone-800">
              Active Deck: {deckIds.length} cards
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 items-stretch">
            {CARD_CATALOG.map((card) => {
              const owned = privateAccount ? privateAccount.cardCounts[card.id] || 0 : 1;
              const inDeck = deckIds.filter((id) => id === card.id).length;
              return (
                <div key={card.id} className={`flex flex-col h-full ${owned === 0 ? 'opacity-45' : ''}`}>
                  <div className="flex-1 flex">
                    <CardVisual
                      card={card}
                      countBadge={owned}
                      selected={inDeck > 0}
                      onClick={
                        privateAccount && owned > 0
                          ? () => toggleDeckCard(card.id)
                          : () => notify('Sign in and collect cards in the Vault Atlas to customize your deck!')
                      }
                    />
                  </div>
                  <div className="mt-1.5 text-center text-xs font-mono-nums text-stone-600 shrink-0">
                    In Deck: {inDeck} / {Math.min(3, owned)}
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
                <div className="text-xs text-emerald-100">{opp.name}</div>
                <div className="flex items-center gap-3 font-mono-nums text-sm font-bold mt-0.5">
                  <span className="flex items-center gap-1 text-amber-300">
                    <Sparkles className="w-4 h-4" />
                    {opp.lore} / 20 Clues
                  </span>
                  <span className="text-emerald-200">Wax: {opp.inkAvailable}/{opp.inkMax}</span>
                  <span className="text-sky-200">Hand: {opp.hand.length}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-xs font-mono-nums bg-emerald-950/60 border border-emerald-600/60 px-3 py-1.5 rounded-lg">
                Turn {match.turnNumber} · {isMyTurn ? 'Your Turn' : `${opp.name} Acting`}
              </div>
              <button
                type="button"
                onClick={handleRestartBot}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#D1357A] hover:bg-[#B82867] text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New Solo Match
              </button>
            </div>
          </div>

          {/* Opponent Board Zone */}
          <div className="py-4 min-h-[168px] border-b border-emerald-800/50">
            <div className="text-[11px] font-mono-nums text-emerald-200/80 mb-2 flex items-center justify-between">
              <span>{opp.name}’s Expedition Board ({opp.board.length} Imprints · {opp.relicsInPlay.length} Relics)</span>
              {selectedAttackerId && (
                <span className="text-amber-300 font-semibold">
                  Click an exerted opposing Imprint to Challenge!
                </span>
              )}
            </div>

            {opp.board.length === 0 ? (
              <div className="h-32 border border-dashed border-emerald-700/60 rounded-xl flex items-center justify-center text-xs text-emerald-200/60">
                No opposing Imprints in play
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {opp.board.map((g) => {
                  const card = getCard(g.cardId);
                  return (
                    <CardVisual
                      key={g.instanceId}
                      card={card}
                      compact
                      exerted={g.exerted}
                      damage={g.damage}
                      playable={Boolean(selectedAttackerId && g.exerted)}
                      onClick={() => handleChallengeTarget(g)}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Center Duel Log & Clue-Lock Strip */}
          <div className="py-3 grid grid-cols-1 lg:grid-cols-3 gap-4 items-center border-b border-emerald-800/50">
            <div className="lg:col-span-2 bg-emerald-950/50 border border-emerald-800/70 rounded-xl px-4 py-2.5 text-xs text-emerald-100 max-h-20 overflow-y-auto space-y-1">
              {match.logs.slice(0, 4).map((entry) => (
                <div key={entry.id} className="truncate">
                  {entry.text}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 bg-emerald-950/60 border border-emerald-700/60 rounded-xl px-4 py-2.5">
              <div>
                <div className="text-[11px] text-emerald-200">Your Clue-Lock Charges</div>
                <div className="flex items-center gap-1.5 mt-1">
                  {[0, 1, 2].map((idx) => (
                    <KeyRound
                      key={idx}
                      className={`w-4 h-4 ${idx < me.clueShards ? 'text-amber-300' : 'text-emerald-800'}`}
                    />
                  ))}
                  <span className="text-xs font-mono-nums ml-1 text-amber-200">{me.clueShards}/3</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-emerald-200">Deck</div>
                <div className="text-sm font-mono-nums font-bold">{me.deck.length}</div>
              </div>
            </div>
          </div>

          {/* Player Board Zone */}
          <div className="py-4 min-h-[176px] border-b border-emerald-800/50">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-mono-nums text-emerald-200/80">
                Your Board ({me.board.length} Imprints · {me.relicsInPlay.length} Relics)
              </span>
              {selectedAttackerId && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuestWithGlimmer(selectedAttackerId)}
                    className="px-3 py-1 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-bold rounded-md flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Quest for Clues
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
              {singingCantoIndex !== null && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-pink-200 flex items-center gap-1">
                    <Music className="w-3.5 h-3.5" />
                    Select a ready Imprint to Invoke Writ free!
                  </span>
                  <button
                    type="button"
                    onClick={() => setSingingCantoIndex(null)}
                    className="px-2 py-1 bg-emerald-900 hover:bg-emerald-800 text-xs rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {me.board.length === 0 ? (
              <div className="h-32 border border-dashed border-emerald-700/60 rounded-xl flex items-center justify-center text-xs text-emerald-200/60">
                Play Imprints from your hand below!
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {me.board.map((g) => {
                  const card = getCard(g.cardId);
                  const canAct = isMyTurn && g.dry && !g.exerted;
                  return (
                    <div key={g.instanceId} className="relative">
                      <CardVisual
                        card={card}
                        compact
                        exerted={g.exerted}
                        damage={g.damage}
                        strengthBonus={g.strengthBonus}
                        playable={canAct}
                        selected={selectedAttackerId === g.instanceId}
                        onClick={() => handleBoardGlimmerClick(g)}
                      />
                      <div className="mt-1 h-4 text-center text-[10px] font-mono-nums text-emerald-200">
                        {!g.dry ? 'Wax Setting' : ''}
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
                  Your Clues: {me.lore} / 20
                </span>
                <span className="flex items-center gap-1.5 text-sky-200">
                  <Droplets className="w-4 h-4" />
                  Signet Wax: {me.inkAvailable} / {me.inkMax}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!isMyTurn || me.inkedThisTurn}
                  onClick={() => setInkMode((v) => !v)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    inkMode
                      ? 'bg-sky-500 text-white border-sky-300'
                      : 'bg-pink-50/15 text-pink-100 border-pink-300/60 hover:bg-pink-50/25 disabled:opacity-40'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" />
                  {me.inkedThisTurn ? 'Melted This Turn' : inkMode ? 'Click Meltable Card' : 'Melt a Card'}
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={handleEndTurn}
                  className="px-4 py-2 bg-[#D1357A] hover:bg-[#B82867] disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                >
                  End Turn
                </button>
              </div>
            </div>

            {/* Hand Cards */}
            <div className="flex flex-wrap gap-3 pt-1">
              {me.hand.map((cardId, idx) => {
                const card = getCard(cardId);
                const canInk = inkMode && card.inkable && !me.inkedThisTurn;
                const shiftAvail =
                  card.keywords.includes('Cipher-Shift') &&
                  me.board.some((b) => getCard(b.cardId).house === card.house);
                const costNeeded = shiftAvail && card.shiftCost !== undefined ? card.shiftCost : card.cost;
                const canPlay = !inkMode && isMyTurn && me.inkAvailable >= costNeeded;
                return (
                  <CardVisual
                    key={`${cardId}_${idx}`}
                    card={card}
                    compact
                    playable={canInk || canPlay}
                    selected={singingCantoIndex === idx}
                    onClick={() => handleHandCardClick(idx)}
                  />
                );
              })}
            </div>
          </div>

          {/* Victory / Defeat Overlay */}
          <AnimatePresence>
            {match.winnerSeat && (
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
                    {match.winnerSeat === mySeat ? 'Vault Clue Victory!' : 'Rival Claimed the Vault'}
                  </h3>
                  <p className="text-sm text-stone-600 mt-2">
                    Final Clues: {me.lore} – {opp.lore}.{' '}
                    {match.winnerSeat === mySeat
                      ? 'Clue #05 & +50 Wax credited to your Vault Ledger!'
                      : 'Refine your deck and challenge again!'}
                  </p>
                  <button
                    type="button"
                    onClick={handleRestartBot}
                    className="mt-5 px-5 py-2.5 bg-[#D1357A] hover:bg-[#B82867] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Play Again
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
};
