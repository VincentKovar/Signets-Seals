import { ENGINE_CARD_CATALOG } from './catalogAdapter';
import type {
  CardDefinition,
  CardEffect,
  CardInstance,
  GameCommand,
  GameState,
  PlayerState,
} from './types';

export const CLUES_TO_WIN = 20;
export const STARTING_HAND_SIZE = 5;
export const MAX_WAX_CAP = 12;

export type CardCatalogMap = Record<string, CardDefinition>;

/**
 * Deterministic seeded PRNG (Mulberry32). Returns [nextFloat, nextSeed].
 */
export function nextRandom(seed: number): [number, number] {
  const nextSeed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(nextSeed ^ (nextSeed >>> 15), 1 | nextSeed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, nextSeed];
}

export function deterministicShuffle<T>(items: T[], seed: number): { shuffled: T[]; seed: number } {
  const copy = [...items];
  let currentSeed = seed | 0;
  for (let i = copy.length - 1; i > 0; i--) {
    const [rand, nextSeed] = nextRandom(currentSeed);
    currentSeed = nextSeed;
    const j = Math.floor(rand * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return { shuffled: copy, seed: currentSeed };
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export class RulesEngine {
  constructor(private cardCatalog: Record<string, CardDefinition> = ENGINE_CARD_CATALOG) {}

  // Helper: Compute effective stats without mutating baseStats
  public getEffectivePower(card: CardInstance): number {
    const def = this.cardCatalog[card.definitionId];
    const base = def?.basePower ?? 0;
    const bonus = card.modifiers
      .filter((m) => m.stat === 'POWER')
      .reduce((sum, m) => sum + m.amount, 0);
    return Math.max(0, base + bonus);
  }

  public getEffectiveWillpower(card: CardInstance): number {
    const def = this.cardCatalog[card.definitionId];
    const base = def?.baseWillpower ?? 0;
    const bonus = card.modifiers
      .filter((m) => m.stat === 'WILLPOWER')
      .reduce((sum, m) => sum + m.amount, 0);
    return Math.max(0, base + bonus);
  }

  // Enqueue a player action and drain the queue until empty or paused for input
  public dispatch(state: GameState, command: GameCommand): GameState {
    if (state.phase === 'GAME_OVER' || state.phase === 'WAITING_FOR_TARGET') return state;
    if (!this.isCommandLegal(state, command)) return state;

    const next = cloneState(state);
    next.commandQueue.push(command);
    return this.drainQueue(next);
  }

  private isCommandLegal(state: GameState, cmd: GameCommand): boolean {
    switch (cmd.type) {
      case 'PLAY_CARD': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const player = state.players[cmd.playerId];
        const card = state.cards[cmd.instanceId];
        if (!player || !card || card.ownerId !== cmd.playerId || card.zone !== 'hand') return false;
        const def = this.cardCatalog[card.definitionId];
        return Boolean(def && player.wax >= def.cost);
      }

      case 'SEAL_CARD': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const player = state.players[cmd.playerId];
        const card = state.cards[cmd.instanceId];
        return Boolean(
          player &&
            card &&
            card.ownerId === cmd.playerId &&
            card.zone === 'hand' &&
            !player.sealedThisTurn
        );
      }

      case 'CRACK_SEAL': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const player = state.players[cmd.playerId];
        const card = state.cards[cmd.instanceId];
        if (!player || !card || card.ownerId !== cmd.playerId || card.zone !== 'play') return false;
        if (card.exerted || card.sealedShut) return false;
        return Boolean(this.cardCatalog[card.definitionId]);
      }

      case 'INTERCEPT': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const attacker = state.cards[cmd.attackerId];
        const defender = state.cards[cmd.defenderId];
        if (!attacker || !defender) return false;
        if (attacker.ownerId !== cmd.playerId || defender.ownerId === cmd.playerId) return false;
        if (attacker.zone !== 'play' || defender.zone !== 'play') return false;
        if (attacker.exerted || attacker.sealedShut || !defender.exerted) return false;
        const attackerDef = this.cardCatalog[attacker.definitionId];
        const defenderDef = this.cardCatalog[defender.definitionId];
        return Boolean(attackerDef?.type === 'AGENT' && defenderDef?.type === 'AGENT');
      }

      case 'APPLY_EFFECT': {
        return Boolean(state.players[cmd.playerId]);
      }

      case 'END_TURN': {
        return Boolean(state.activePlayerId === cmd.playerId && state.players[cmd.playerId]);
      }

      default:
        return false;
    }
  }

  // Drain any commands already queued in FIFO order
  public processQueue(state: GameState): GameState {
    if (state.phase === 'GAME_OVER' || state.phase === 'WAITING_FOR_TARGET') return state;
    return this.drainQueue(cloneState(state));
  }

  // Resume from WAITING_FOR_TARGET once the player selects a valid target instanceId
  public provideTarget(state: GameState, targetId: string): GameState {
    if (state.phase !== 'WAITING_FOR_TARGET' || !state.pendingTarget) return state;
    if (!state.pendingTarget.validTargetIds.includes(targetId)) return state;

    const next = cloneState(state);
    const src = next.pendingTarget!.sourceCommand;
    next.pendingTarget = undefined;

    if (src.type === 'APPLY_EFFECT' || src.type === 'PLAY_CARD') {
      next.commandQueue.unshift({ ...src, targetId });
    }
    return this.drainQueue(next);
  }

  private drainQueue(state: GameState): GameState {
    state.phase = 'RESOLVING_QUEUE';
    let safetyCounter = 0;

    while (state.commandQueue.length > 0 && safetyCounter < 128) {
      safetyCounter += 1;
      const current = state.commandQueue.shift()!;
      const pausedForTarget = this.processCommand(state, current);

      if (pausedForTarget) {
        state.phase = 'WAITING_FOR_TARGET';
        return state;
      }

      // Single cleanup pass after every atomic command resolves
      this.runStateBasedChecks(state);
      if (state.winnerId !== null) {
        state.phase = 'GAME_OVER';
        return state;
      }
    }

    state.phase = 'MAIN';
    return state;
  }

  private processCommand(state: GameState, cmd: GameCommand): boolean {
    switch (cmd.type) {
      case 'PLAY_CARD': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const player = state.players[cmd.playerId];
        const card = state.cards[cmd.instanceId];
        if (!player || !card || card.ownerId !== cmd.playerId || card.zone !== 'hand') return false;

        const def = this.cardCatalog[card.definitionId];
        if (!def) return false;
        // Wax cost validation
        if (player.wax < def.cost) return false;

        player.wax -= def.cost;
        // Agents and Seals stay in play; Imprints move to discard after resolving
        const destZone = def.type === 'IMPRINT' ? 'discard' : 'play';
        this.moveCard(state, cmd.instanceId, cmd.playerId, destZone);

        // Enqueue all ON_PLAY effects
        for (const effect of def.effects) {
          if (effect.trigger === 'ON_PLAY') {
            state.commandQueue.push({
              type: 'APPLY_EFFECT',
              sourceId: cmd.instanceId,
              playerId: cmd.playerId,
              effect,
              targetId: cmd.targetId,
            });
          }
        }
        return false;
      }

      case 'SEAL_CARD': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const player = state.players[cmd.playerId];
        const card = state.cards[cmd.instanceId];
        if (
          !player ||
          !card ||
          card.ownerId !== cmd.playerId ||
          card.zone !== 'hand' ||
          player.sealedThisTurn
        ) {
          return false;
        }

        player.maxWax = Math.min(MAX_WAX_CAP, player.maxWax + 1);
        player.wax = Math.min(MAX_WAX_CAP, player.wax + 1);
        player.sealedThisTurn = true;
        this.moveCard(state, cmd.instanceId, cmd.playerId, 'waxPool');
        return false;
      }

      case 'CRACK_SEAL': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const player = state.players[cmd.playerId];
        const card = state.cards[cmd.instanceId];
        if (!player || !card || card.ownerId !== cmd.playerId || card.zone !== 'play') return false;
        // Cannot crack if already exerted or locked by Sealed Shut
        if (card.exerted || card.sealedShut) return false;

        const def = this.cardCatalog[card.definitionId];
        if (!def) return false;
        card.exerted = true;

        // Award Clues for cracking the seal
        if (def.cluesValue) {
          player.clues += def.cluesValue;
        }

        // Enqueue all ON_CRACK effects
        for (const effect of def.effects) {
          if (effect.trigger === 'ON_CRACK') {
            state.commandQueue.push({
              type: 'APPLY_EFFECT',
              sourceId: cmd.instanceId,
              playerId: cmd.playerId,
              effect,
            });
          }
        }
        return false;
      }

      case 'INTERCEPT': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const attacker = state.cards[cmd.attackerId];
        const defender = state.cards[cmd.defenderId];
        if (!attacker || !defender) return false;
        if (attacker.ownerId !== cmd.playerId || defender.ownerId === cmd.playerId) return false;
        if (attacker.zone !== 'play' || defender.zone !== 'play') return false;
        // Attacker must be ready and not Sealed Shut; defender must be exerted to be intercepted
        if (attacker.exerted || attacker.sealedShut || !defender.exerted) return false;

        const attackerDef = this.cardCatalog[attacker.definitionId];
        const defenderDef = this.cardCatalog[defender.definitionId];
        if (attackerDef?.type !== 'AGENT' || defenderDef?.type !== 'AGENT') return false;

        attacker.exerted = true;

        // Enqueue ON_INTERCEPT effects on the attacker
        for (const effect of attackerDef.effects) {
          if (effect.trigger === 'ON_INTERCEPT') {
            state.commandQueue.push({
              type: 'APPLY_EFFECT',
              sourceId: attacker.instanceId,
              playerId: cmd.playerId,
              effect,
              targetId: defender.instanceId,
            });
          }
        }

        // Simultaneous damage exchange
        const attackerPower = this.getEffectivePower(attacker);
        const defenderPower = this.getEffectivePower(defender);
        defender.damage += attackerPower;
        attacker.damage += defenderPower;
        return false;
      }

      case 'APPLY_EFFECT': {
        const player = state.players[cmd.playerId];
        if (!player) return false;
        const { effect } = cmd;

        if (effect.target === 'CHOSEN_AGENT' && !cmd.targetId) {
          const validTargetIds = this.collectValidAgentTargets(state);
          if (validTargetIds.length === 0) return false;
          state.pendingTarget = {
            sourceCommand: cmd,
            validTargetIds,
          };
          return true;
        }

        if (effect.action === 'GAIN_CLUES') player.clues += effect.value;
        if (effect.action === 'GAIN_WAX') player.wax += effect.value;
        if (effect.action === 'DRAW_CARDS') {
          this.drawCards(state, cmd.playerId, effect.value);
        }
        if (effect.action === 'SEAL_SHUT') {
          for (const tid of this.resolveAgentTargets(state, effect, cmd.targetId)) {
            state.cards[tid].sealedShut = true;
          }
        }
        if (effect.action === 'EXERT') {
          for (const tid of this.resolveAgentTargets(state, effect, cmd.targetId)) {
            state.cards[tid].exerted = true;
          }
        }
        if (effect.action === 'DEAL_DAMAGE') {
          for (const tid of this.resolveAgentTargets(state, effect, cmd.targetId)) {
            state.cards[tid].damage += effect.value;
          }
        }
        return false;
      }

      case 'END_TURN': {
        if (state.activePlayerId !== cmd.playerId) return false;
        const player = state.players[cmd.playerId];
        if (!player) return false;
        player.sealedThisTurn = false;

        // Clear Sealed Shut on the player whose turn just ended
        for (const id of player.zones.play) {
          state.cards[id].sealedShut = false;
        }

        // Switch to the next player
        const playerIds = Object.keys(state.players);
        const nextIdx = (playerIds.indexOf(cmd.playerId) + 1) % playerIds.length;
        const nextPlayerId = playerIds[nextIdx];
        const nextPlayer = state.players[nextPlayerId];

        state.activePlayerId = nextPlayerId;
        state.turnNumber += 1;

        // Ready phase: untap exerted cards, refill Wax, draw 1
        for (const id of nextPlayer.zones.play) {
          state.cards[id].exerted = false;
        }
        nextPlayer.wax = nextPlayer.maxWax;
        this.drawCards(state, nextPlayerId, 1);

        // Enqueue ON_TURN_START effects for the new active player's cards in play
        for (const id of nextPlayer.zones.play) {
          const card = state.cards[id];
          const def = this.cardCatalog[card.definitionId];
          if (!def) continue;
          for (const effect of def.effects) {
            if (effect.trigger === 'ON_TURN_START') {
              state.commandQueue.push({
                type: 'APPLY_EFFECT',
                sourceId: id,
                playerId: nextPlayerId,
                effect,
              });
            }
          }
        }
        return false;
      }

      default:
        return false;
    }
  }

  private collectValidAgentTargets(state: GameState): string[] {
    return Object.values(state.cards)
      .filter((card) => {
        if (card.zone !== 'play') return false;
        const def = this.cardCatalog[card.definitionId];
        return Boolean(def && def.type === 'AGENT');
      })
      .map((card) => card.instanceId);
  }

  private resolveAgentTargets(state: GameState, effect: CardEffect, targetId?: string): string[] {
    if (effect.target === 'ALL_AGENTS') {
      return this.collectValidAgentTargets(state);
    }
    if (!targetId) return [];
    const target = state.cards[targetId];
    if (!target || target.zone !== 'play') return [];
    const def = this.cardCatalog[target.definitionId];
    return def && def.type === 'AGENT' ? [targetId] : [];
  }

  private drawCards(state: GameState, playerId: string, count: number): void {
    const player = state.players[playerId];
    for (let i = 0; i < count; i++) {
      const nextCardId = player.zones.deck.shift();
      if (!nextCardId) break;
      state.cards[nextCardId].zone = 'hand';
      player.zones.hand.push(nextCardId);
    }
  }

  private moveCard(
    state: GameState,
    instanceId: string,
    ownerId: string,
    toZone: keyof GameState['players'][string]['zones']
  ): void {
    const card = state.cards[instanceId];
    const player = state.players[ownerId];
    const fromList = player.zones[card.zone];
    player.zones[card.zone] = fromList.filter((id) => id !== instanceId);
    card.zone = toZone;
    player.zones[toZone].push(instanceId);
  }

  // Layer 3 Guardrail: State-based actions run in one predictable place
  private runStateBasedChecks(state: GameState): void {
    // 1. Check win condition (20 Clues)
    for (const player of Object.values(state.players)) {
      if (player.clues >= 20) {
        state.winnerId = player.id;
        state.phase = 'GAME_OVER';
        return;
      }
    }

    // 2. Discard defeated Agents
    for (const card of Object.values(state.cards)) {
      if (card.zone !== 'play') continue;
      const def = this.cardCatalog[card.definitionId];
      if (!def || def.type !== 'AGENT') continue;
      if (def.baseWillpower !== undefined && card.damage >= this.getEffectiveWillpower(card)) {
        this.moveCard(state, card.instanceId, card.ownerId, 'discard');
        card.damage = 0;
        card.exerted = false;
        card.sealedShut = false;
        card.modifiers = [];
      }
    }
  }
}

export function getEffectivePower(card: CardInstance, def: CardDefinition): number {
  return new RulesEngine({ [def.id]: def }).getEffectivePower(card);
}

export function getEffectiveWillpower(card: CardInstance, def: CardDefinition): number {
  return new RulesEngine({ [def.id]: def }).getEffectiveWillpower(card);
}

export function isAgentDefeated(card: CardInstance, def: CardDefinition): boolean {
  if (def.type !== 'AGENT' || def.baseWillpower === undefined) return false;
  return card.damage >= getEffectiveWillpower(card, def);
}

export function createInitialGameState(
  p1Id: string,
  p1DeckDefIds: string[],
  p2Id: string,
  p2DeckDefIds: string[],
  seed: number = 1337,
  startingHandSize: number = STARTING_HAND_SIZE
): GameState {
  const cards: Record<string, CardInstance> = {};
  const makePlayer = (
    id: string,
    deckIds: string[],
    currentSeed: number
  ): { player: PlayerState; seed: number } => {
    const instanceIds: string[] = deckIds.map((defId, idx) => {
      const instanceId = `${id}_c${idx}`;
      cards[instanceId] = {
        instanceId,
        definitionId: defId,
        ownerId: id,
        zone: 'deck',
        damage: 0,
        exerted: false,
        sealedShut: false,
        modifiers: [],
      };
      return instanceId;
    });

    const { shuffled, seed: nextSeed } = deterministicShuffle(instanceIds, currentSeed);
    return {
      player: {
        id,
        clues: 0,
        wax: 1,
        maxWax: 1,
        sealedThisTurn: false,
        zones: {
          deck: shuffled,
          hand: [],
          play: [],
          discard: [],
          waxPool: [],
        },
      },
      seed: nextSeed,
    };
  };

  const p1Built = makePlayer(p1Id, p1DeckDefIds, seed);
  const p2Built = makePlayer(p2Id, p2DeckDefIds, p1Built.seed);

  const state: GameState = {
    turnNumber: 1,
    activePlayerId: p1Id,
    phase: 'MAIN',
    winnerId: null,
    seed: p2Built.seed,
    players: {
      [p1Id]: p1Built.player,
      [p2Id]: p2Built.player,
    },
    cards,
    commandQueue: [],
  };

  const deal = (playerId: string, count: number) => {
    const player = state.players[playerId];
    for (let i = 0; i < count; i++) {
      const topId = player.zones.deck.shift();
      if (!topId) return;
      state.cards[topId].zone = 'hand';
      player.zones.hand.push(topId);
    }
  };
  deal(p1Id, startingHandSize);
  deal(p2Id, startingHandSize);

  return state;
}

export function enqueueCommand(state: GameState, command: GameCommand): GameState {
  const next = cloneState(state);
  next.commandQueue.push(command);
  return next;
}

export function processCommandQueue(
  state: GameState,
  catalog: CardCatalogMap = ENGINE_CARD_CATALOG
): GameState {
  if (state.commandQueue.length === 0) return state;
  return new RulesEngine(catalog).processQueue(state);
}

export function provideTarget(
  state: GameState,
  targetId: string,
  catalog: CardCatalogMap = ENGINE_CARD_CATALOG
): GameState {
  return new RulesEngine(catalog).provideTarget(state, targetId);
}

export function dispatchCommand(
  state: GameState,
  command: GameCommand,
  catalog: CardCatalogMap = ENGINE_CARD_CATALOG
): GameState {
  return new RulesEngine(catalog).dispatch(state, command);
}

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeGameState(json: string): GameState {
  return JSON.parse(json) as GameState;
}
