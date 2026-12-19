import {
  RulesEngine,
  ENGINE_CARD_CATALOG,
  createInitialGameState,
  MatchRecorder,
  replayMatch,
} from './src/engine';

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }
}

function assertDeepEqual<T>(actual: T, expected: T, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}\nExpected: ${JSON.stringify(expected)}\nActual:   ${JSON.stringify(actual)}`
    );
  }
}

const engine = new RulesEngine(ENGINE_CARD_CATALOG);

// Deterministic deck setup (solis_sun_warden: cost 3, P2/W4, clues 2, ON_PLAY +1 clue, ON_CRACK +1 wax)
const p1Deck = Array(6).fill('solis_sun_warden');
const p2Deck = Array(6).fill('solis_sun_warden');
p1Deck[0] = 'lantern_watch_imprint'; // cost 2, ON_PLAY draw 1 + SEAL_SHUT CHOSEN_AGENT

let state = createInitialGameState('p1', p1Deck, 'p2', p2Deck, 42, 3);
const p1Hand = [...state.players.p1.zones.hand];
const p2Hand = [...state.players.p2.zones.hand];

// Pick a known Agent in P1's hand for deterministic assertions
const wardenId = p1Hand.find((id) => state.cards[id].definitionId === 'solis_sun_warden')!;
const sealId = p1Hand.find((id) => id !== wardenId)!;

// 1. SEAL_CARD (+1 Wax, +1 maxWax, once per turn)
state = engine.dispatch(state, { type: 'SEAL_CARD', playerId: 'p1', instanceId: sealId });
assertEqual(state.cards[sealId].zone, 'waxPool', 'SEAL_CARD moves card to waxPool');
assertEqual(state.players.p1.maxWax, 2, 'SEAL_CARD raises maxWax from 1 to 2');

// 2. PLAY_CARD (rejected if Wax < cost)
const rejected = engine.dispatch(state, { type: 'PLAY_CARD', playerId: 'p1', instanceId: wardenId });
assertEqual(rejected.cards[wardenId].zone, 'hand', 'PLAY_CARD rejected when Wax < cost');

// Top up Wax and play the Agent
state.players.p1.wax = 3;
state = engine.dispatch(state, { type: 'PLAY_CARD', playerId: 'p1', instanceId: wardenId });
assertEqual(state.cards[wardenId].zone, 'play', 'PLAY_CARD moves Agent to play');
assertEqual(state.players.p1.clues, 1, 'ON_PLAY awards +1 Clue');

// 3. CRACK_SEAL (exerts, awards cluesValue 2, triggers ON_CRACK +1 Wax)
state = engine.dispatch(state, { type: 'CRACK_SEAL', playerId: 'p1', instanceId: wardenId });
assertEqual(state.cards[wardenId].exerted, true, 'CRACK_SEAL exerts Agent');
assertEqual(state.players.p1.clues, 3, 'CRACK_SEAL awards cluesValue (2)');
assertEqual(state.players.p1.wax, 1, 'ON_CRACK awards +1 Wax');

// 4. END_TURN -> P2 seals, plays, and cracks so their Agent is exerted
state = engine.dispatch(state, { type: 'END_TURN', playerId: 'p1' });
assertEqual(state.activePlayerId, 'p2', 'END_TURN switches activePlayerId to p2');
state.players.p2.wax = 3;
const p2Warden = p2Hand[0];
state = engine.dispatch(state, { type: 'PLAY_CARD', playerId: 'p2', instanceId: p2Warden });
state = engine.dispatch(state, { type: 'CRACK_SEAL', playerId: 'p2', instanceId: p2Warden });
assertEqual(state.cards[p2Warden].exerted, true, 'P2 Agent is exerted');

// 5. Return to P1 (Agent readies) and INTERCEPT exerted P2 Agent
state = engine.dispatch(state, { type: 'END_TURN', playerId: 'p2' });
assertEqual(state.cards[wardenId].exerted, false, 'P1 Agent readies on P1 turn start');
state = engine.dispatch(state, {
  type: 'INTERCEPT',
  playerId: 'p1',
  attackerId: wardenId,
  defenderId: p2Warden,
});
assertEqual(state.cards[wardenId].exerted, true, 'Attacker is exerted after INTERCEPT');
assertEqual(state.cards[wardenId].damage, 2, 'Attacker takes defender power (2)');
assertEqual(state.cards[p2Warden].damage, 2, 'Defender takes attacker power (2)');

// 6. Verify deterministic replay keeps actionHistory outside GameState
const recorder = new MatchRecorder(
  { p1Id: 'p1', p1Deck, p2Id: 'p2', p2Deck, seed: 42, startingHandSize: 3 },
  ENGINE_CARD_CATALOG
);
recorder.dispatch({
  type: 'SEAL_CARD',
  playerId: 'p1',
  instanceId: recorder.getState().players.p1.zones.hand[0],
});
recorder.dispatch({ type: 'END_TURN', playerId: 'p1' });
assertEqual('actionHistory' in recorder.getState(), false, 'actionHistory must remain outside GameState');
assertDeepEqual(
  replayMatch(recorder.exportReplay(), ENGINE_CARD_CATALOG),
  recorder.getState(),
  'Replay state matches recorded live state'
);

console.log('Full turn & replay simulation passed.');
