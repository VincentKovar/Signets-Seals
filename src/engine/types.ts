// --- Houses & Zones ---
export type SignetHouse = 'SOLIS' | 'LANTERN' | 'VERDANT' | 'CAIRN' | 'ANVIL';
export type CardType = 'AGENT' | 'IMPRINT' | 'SEAL';
export type ZoneName = 'deck' | 'hand' | 'play' | 'discard' | 'waxPool';

// --- Layer 1: Pure, Serializable Card Definition (JSON-driven) ---
export type EffectTrigger = 'ON_PLAY' | 'ON_CRACK' | 'ON_INTERCEPT' | 'ON_TURN_START';
export type TargetScope = 'SELF' | 'OPPONENT' | 'CHOSEN_AGENT' | 'ALL_AGENTS';

export interface CardEffect {
  trigger: EffectTrigger;
  action: 'GAIN_CLUES' | 'GAIN_WAX' | 'DRAW_CARDS' | 'DEAL_DAMAGE' | 'EXERT' | 'SEAL_SHUT';
  target: TargetScope;
  value: number;
}

export interface CardDefinition {
  id: string;
  name: string;
  house: SignetHouse;
  type: CardType;
  cost: number;
  basePower?: number;      // For Agents/Imprints
  baseWillpower?: number;  // Immutable base stat
  cluesValue?: number;     // Clues gained when Cracking/Sealing
  effects: CardEffect[];
}

// --- Runtime Card Instance in a Match ---
export interface CardInstance {
  instanceId: string;
  definitionId: string;
  ownerId: string;
  zone: ZoneName;
  damage: number;
  exerted: boolean;
  sealedShut: boolean;
  modifiers: Array<{ sourceId: string; stat: 'POWER' | 'WILLPOWER'; amount: number }>;
}

// --- Player State ---
export interface PlayerState {
  id: string;
  clues: number;           // First to 20 wins
  wax: number;             // Current available Wax
  maxWax: number;          // Increased by Sealing once per turn
  sealedThisTurn: boolean;
  zones: Record<ZoneName, string[]>; // Arrays of CardInstance.instanceId
}

// --- Layer 2: Turn Finite State Machine (FSM) ---
export type TurnPhase =
  | 'READY_AND_DRAW'
  | 'MAIN'
  | 'RESOLVING_QUEUE'
  | 'WAITING_FOR_TARGET'
  | 'END'
  | 'GAME_OVER';

// --- Layer 3: Command Queue ---
export type GameCommand =
  | { type: 'PLAY_CARD'; playerId: string; instanceId: string; targetId?: string }
  | { type: 'SEAL_CARD'; playerId: string; instanceId: string }
  | { type: 'CRACK_SEAL'; playerId: string; instanceId: string }
  | { type: 'INTERCEPT'; playerId: string; attackerId: string; defenderId: string }
  | { type: 'APPLY_EFFECT'; sourceId: string; playerId: string; effect: CardEffect; targetId?: string }
  | { type: 'END_TURN'; playerId: string };

// --- Single Source of Truth ---
export interface GameState {
  turnNumber: number;
  activePlayerId: string;
  phase: TurnPhase;
  winnerId: string | null;
  seed: number; // For deterministic shuffling
  players: Record<string, PlayerState>;
  cards: Record<string, CardInstance>;
  commandQueue: GameCommand[];
  pendingTarget?: {
    sourceCommand: GameCommand;
    validTargetIds: string[];
  };
}
