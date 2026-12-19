import { ENGINE_CARD_CATALOG } from './catalogAdapter';
import { createInitialGameState, STARTING_HAND_SIZE } from './engine';
import { RulesEngine } from './RulesEngine';
import type { CardDefinition, GameCommand, GameState } from './types';

export interface MatchSetup {
  p1Id: string;
  p1Deck: string[];
  p2Id: string;
  p2Deck: string[];
  seed: number;
  startingHandSize?: number;
}

/**
 * Serializable replay bundle kept strictly outside GameState.
 */
export interface MatchReplay {
  setup: MatchSetup;
  actionHistory: GameCommand[];
  targetSelections: string[];
}

export interface ReplayStep {
  step: number;
  command: GameCommand | null;
  targetIdsApplied: string[];
  state: GameState;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildStateFromSetup(setup: MatchSetup): GameState {
  return createInitialGameState(
    setup.p1Id,
    setup.p1Deck,
    setup.p2Id,
    setup.p2Deck,
    setup.seed,
    setup.startingHandSize ?? STARTING_HAND_SIZE
  );
}

/**
 * Replays an actionHistory: GameCommand[] against a captured initial GameState.
 * Consumes targetSelections in order whenever the engine pauses in WAITING_FOR_TARGET.
 */
export function replayActions(
  initialState: GameState,
  actionHistory: GameCommand[],
  catalog: Record<string, CardDefinition> = ENGINE_CARD_CATALOG,
  targetSelections: string[] = []
): GameState {
  const engine = new RulesEngine(catalog);
  let state = clone(initialState);
  let targetIdx = 0;

  for (const command of actionHistory) {
    state = engine.dispatch(state, clone(command));
    while (state.phase === 'WAITING_FOR_TARGET' && targetIdx < targetSelections.length) {
      const nextTarget = targetSelections[targetIdx++];
      state = engine.provideTarget(state, nextTarget);
    }
  }

  return state;
}

/**
 * One-click replay from a MatchReplay bundle (seed + starting decks + actionHistory).
 */
export function replayMatch(
  replay: MatchReplay,
  catalog: Record<string, CardDefinition> = ENGINE_CARD_CATALOG
): GameState {
  return replayActions(
    buildStateFromSetup(replay.setup),
    replay.actionHistory,
    catalog,
    replay.targetSelections
  );
}

/**
 * Produces every intermediate GameState snapshot for step-by-step debugging.
 */
export function replayStepByStep(
  replay: MatchReplay,
  catalog: Record<string, CardDefinition> = ENGINE_CARD_CATALOG
): ReplayStep[] {
  const engine = new RulesEngine(catalog);
  let state = buildStateFromSetup(replay.setup);
  let targetIdx = 0;

  const steps: ReplayStep[] = [
    {
      step: 0,
      command: null,
      targetIdsApplied: [],
      state: clone(state),
    },
  ];

  replay.actionHistory.forEach((command, idx) => {
    const targetIdsApplied: string[] = [];
    state = engine.dispatch(state, clone(command));
    while (state.phase === 'WAITING_FOR_TARGET' && targetIdx < replay.targetSelections.length) {
      const nextTarget = replay.targetSelections[targetIdx++];
      const prev = state;
      state = engine.provideTarget(prev, nextTarget);
      if (state !== prev) {
        targetIdsApplied.push(nextTarget);
      }
    }

    steps.push({
      step: idx + 1,
      command: clone(command),
      targetIdsApplied,
      state: clone(state),
    });
  });

  return steps;
}

export function serializeReplay(replay: MatchReplay): string {
  return JSON.stringify(replay);
}

export function deserializeReplay(json: string): MatchReplay {
  return JSON.parse(json) as MatchReplay;
}

/**
 * Stateful recorder wrapper that keeps actionHistory outside GameState
 * and provides one-click deterministic replay.
 */
export class MatchRecorder {
  private readonly catalog: Record<string, CardDefinition>;
  private readonly engine: RulesEngine;
  private readonly setup: MatchSetup;
  private state: GameState;
  private actionHistory: GameCommand[] = [];
  private targetSelections: string[] = [];

  constructor(
    setup: MatchSetup,
    catalog: Record<string, CardDefinition> = ENGINE_CARD_CATALOG
  ) {
    this.catalog = catalog;
    this.setup = clone(setup);
    this.engine = new RulesEngine(this.catalog);
    this.state = buildStateFromSetup(this.setup);
  }

  public getState(): GameState {
    return this.state;
  }

  public getActionHistory(): GameCommand[] {
    return clone(this.actionHistory);
  }

  public getTargetSelections(): string[] {
    return [...this.targetSelections];
  }

  public dispatch(command: GameCommand): GameState {
    const prev = this.state;
    const next = this.engine.dispatch(prev, command);
    if (next !== prev) {
      this.actionHistory.push(clone(command));
      this.state = next;
    }
    return this.state;
  }

  public provideTarget(targetId: string): GameState {
    const prev = this.state;
    const next = this.engine.provideTarget(prev, targetId);
    if (next !== prev) {
      this.targetSelections.push(targetId);
      this.state = next;
    }
    return this.state;
  }

  public exportReplay(): MatchReplay {
    return {
      setup: clone(this.setup),
      actionHistory: this.getActionHistory(),
      targetSelections: this.getTargetSelections(),
    };
  }

  public serializeReplay(): string {
    return serializeReplay(this.exportReplay());
  }

  /**
   * One-click replay of the recorded match from turn 1 using the original seed.
   */
  public replay(): GameState {
    return replayMatch(this.exportReplay(), this.catalog);
  }

  public reset(): GameState {
    this.actionHistory = [];
    this.targetSelections = [];
    this.state = buildStateFromSetup(this.setup);
    return this.state;
  }
}
