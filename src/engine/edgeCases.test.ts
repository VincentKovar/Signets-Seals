import {
  RulesEngine,
  ENGINE_CARD_CATALOG,
  MAX_WAX_CAP,
  createInitialGameState,
  MatchRecorder,
  replayMatch,
} from './index';
import type { CardDefinition, GameState } from './types';

function assertOk(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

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

type TestCase = {
  name: string;
  run: () => void;
};

const TEST_CATALOG: Record<string, CardDefinition> = {
  ...ENGINE_CARD_CATALOG,
  duelist_3_3: {
    id: 'duelist_3_3',
    name: 'Test Duelist',
    house: 'ANVIL',
    type: 'AGENT',
    cost: 2,
    basePower: 3,
    baseWillpower: 3,
    cluesValue: 1,
    effects: [],
  },
  test_seal: {
    id: 'test_seal',
    name: 'Test Seal',
    house: 'CAIRN',
    type: 'SEAL',
    cost: 1,
    cluesValue: 0,
    effects: [],
  },
};

function placeCardInPlay(state: GameState, playerId: string, instanceId: string): void {
  const player = state.players[playerId];
  const card = state.cards[instanceId];
  player.zones[card.zone] = player.zones[card.zone].filter((id) => id !== instanceId);
  card.zone = 'play';
  player.zones.play.push(instanceId);
}

const tests: TestCase[] = [
  {
    name: '1. Double-Seal rejection',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      let state = createInitialGameState(
        'p1',
        Array(6).fill('solis_sun_warden'),
        'p2',
        Array(6).fill('solis_sun_warden'),
        1,
        3
      );
      const [first, second] = state.players.p1.zones.hand;
      state = engine.dispatch(state, { type: 'SEAL_CARD', playerId: 'p1', instanceId: first });
      const afterSecond = engine.dispatch(state, {
        type: 'SEAL_CARD',
        playerId: 'p1',
        instanceId: second,
      });

      assertEqual(afterSecond.cards[first].zone, 'waxPool', 'First card should be in waxPool');
      assertEqual(afterSecond.cards[second].zone, 'hand', 'Second card should stay in hand');
      assertEqual(afterSecond.players.p1.maxWax, 2, 'maxWax should only increment once');
      assertEqual(afterSecond.players.p1.wax, 2, 'wax should only increment once');
    },
  },
  {
    name: '2. Insufficient Wax rollback (and reference immutability)',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      const state = createInitialGameState(
        'p1',
        Array(6).fill('solis_sun_warden'),
        'p2',
        Array(6).fill('solis_sun_warden'),
        2,
        3
      );
      const cardId = state.players.p1.zones.hand[0];
      state.players.p1.wax = 2; // cost is 3
      const next = engine.dispatch(state, { type: 'PLAY_CARD', playerId: 'p1', instanceId: cardId });

      assertEqual(next.players.p1.wax, 2, 'wax must stay 2');
      assertEqual(next.cards[cardId].zone, 'hand', 'card must stay in hand');
      assertEqual(next.players.p1.clues, 0, 'no ON_PLAY clues awarded');
      assertEqual(next.commandQueue.length, 0, 'commandQueue must stay empty');
      assertEqual(next, state, 'rejected dispatch should return original state reference');
    },
  },
  {
    name: '3. sealedShut lockout + expiry on owner turn end',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      let state = createInitialGameState(
        'p1',
        ['lantern_watch_imprint', 'solis_sun_warden', 'solis_sun_warden', 'solis_sun_warden'],
        'p2',
        Array(4).fill('solis_sun_warden'),
        3,
        4
      );
      const p1Agent = state.players.p1.zones.hand.find(
        (id) => state.cards[id].definitionId === 'solis_sun_warden'
      )!;
      const p2Agent = state.players.p2.zones.hand[0];
      placeCardInPlay(state, 'p1', p1Agent);
      placeCardInPlay(state, 'p2', p2Agent);
      state.cards[p2Agent].sealedShut = true;

      // P1 ends turn -> P2's sealedShut must NOT clear yet
      state = engine.dispatch(state, { type: 'END_TURN', playerId: 'p1' });
      assertEqual(state.cards[p2Agent].sealedShut, true, 'P2 sealedShut persists during P2 turn');

      // P2 cannot crack or intercept while sealedShut
      const afterCrack = engine.dispatch(state, {
        type: 'CRACK_SEAL',
        playerId: 'p2',
        instanceId: p2Agent,
      });
      assertEqual(afterCrack.players.p2.clues, 0, 'sealedShut Agent cannot crack');

      state.cards[p1Agent].exerted = true;
      const afterIntercept = engine.dispatch(state, {
        type: 'INTERCEPT',
        playerId: 'p2',
        attackerId: p2Agent,
        defenderId: p1Agent,
      });
      assertEqual(afterIntercept.cards[p2Agent].exerted, false, 'sealedShut Agent cannot intercept');

      // P2 ends turn -> P2's sealedShut clears
      state = engine.dispatch(state, { type: 'END_TURN', playerId: 'p2' });
      assertEqual(state.cards[p2Agent].sealedShut, false, 'P2 sealedShut clears at end of P2 turn');
    },
  },
  {
    name: '4. Intercept legality guards (ready defender, exerted attacker, self target, wrong zone, non-Agent)',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      const state = createInitialGameState(
        'p1',
        ['solis_sun_warden', 'solis_sun_warden', 'test_seal', 'solis_sun_warden'],
        'p2',
        ['solis_sun_warden', 'test_seal', 'solis_sun_warden', 'solis_sun_warden'],
        4,
        4
      );
      const p1Agent1 = state.players.p1.zones.hand.find(
        (id) => state.cards[id].definitionId === 'solis_sun_warden'
      )!;
      const p1Agent2 = state.players.p1.zones.hand.find(
        (id) => state.cards[id].definitionId === 'solis_sun_warden' && id !== p1Agent1
      )!;
      const p1Seal = state.players.p1.zones.hand.find(
        (id) => state.cards[id].definitionId === 'test_seal'
      )!;
      const p2Agent = state.players.p2.zones.hand.find(
        (id) => state.cards[id].definitionId === 'solis_sun_warden'
      )!;
      const p2HandCard = state.players.p2.zones.hand.find((id) => id !== p2Agent)!;

      placeCardInPlay(state, 'p1', p1Agent1);
      placeCardInPlay(state, 'p1', p1Agent2);
      placeCardInPlay(state, 'p1', p1Seal);
      placeCardInPlay(state, 'p2', p2Agent);

      // Ready defender
      const sReady = engine.dispatch(state, {
        type: 'INTERCEPT',
        playerId: 'p1',
        attackerId: p1Agent1,
        defenderId: p2Agent,
      });
      assertEqual(sReady.cards[p1Agent1].exerted, false, 'Cannot intercept ready defender');

      // Exerted attacker
      const exertedState: GameState = JSON.parse(JSON.stringify(state));
      exertedState.cards[p1Agent1].exerted = true;
      exertedState.cards[p2Agent].exerted = true;
      const sExerted = engine.dispatch(exertedState, {
        type: 'INTERCEPT',
        playerId: 'p1',
        attackerId: p1Agent1,
        defenderId: p2Agent,
      });
      assertEqual(sExerted.cards[p2Agent].damage, 0, 'Exerted attacker cannot intercept');

      // Self-owned defender
      const selfState: GameState = JSON.parse(JSON.stringify(state));
      selfState.cards[p1Agent2].exerted = true;
      const sSelf = engine.dispatch(selfState, {
        type: 'INTERCEPT',
        playerId: 'p1',
        attackerId: p1Agent1,
        defenderId: p1Agent2,
      });
      assertEqual(sSelf.cards[p1Agent1].exerted, false, 'Cannot intercept self-owned defender');

      // Defender not in play
      const sZone = engine.dispatch(state, {
        type: 'INTERCEPT',
        playerId: 'p1',
        attackerId: p1Agent1,
        defenderId: p2HandCard,
      });
      assertEqual(sZone.cards[p1Agent1].exerted, false, 'Cannot intercept card outside play');

      // Non-Agent (SEAL) attacker should be blocked
      const sealState: GameState = JSON.parse(JSON.stringify(state));
      sealState.cards[p2Agent].exerted = true;
      const sNonAgent = engine.dispatch(sealState, {
        type: 'INTERCEPT',
        playerId: 'p1',
        attackerId: p1Seal,
        defenderId: p2Agent,
      });
      assertEqual(
        sNonAgent.cards[p1Seal].exerted,
        false,
        'Non-Agent SEAL card should not be allowed to INTERCEPT'
      );
    },
  },
  {
    name: '5. Simultaneous lethal damage exchange discards and resets both Agents',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      let state = createInitialGameState(
        'p1',
        Array(4).fill('duelist_3_3'),
        'p2',
        Array(4).fill('duelist_3_3'),
        5,
        2
      );
      const p1Id = state.players.p1.zones.hand[0];
      const p2Id = state.players.p2.zones.hand[0];
      placeCardInPlay(state, 'p1', p1Id);
      placeCardInPlay(state, 'p2', p2Id);
      state.cards[p2Id].exerted = true;
      state.cards[p1Id].modifiers.push({ sourceId: 'buff', stat: 'POWER', amount: 1 });
      state.cards[p2Id].sealedShut = true;

      state = engine.dispatch(state, {
        type: 'INTERCEPT',
        playerId: 'p1',
        attackerId: p1Id,
        defenderId: p2Id,
      });

      for (const id of [p1Id, p2Id]) {
        assertEqual(state.cards[id].zone, 'discard', `${id} should move to discard`);
        assertEqual(state.cards[id].damage, 0, `${id} damage should reset`);
        assertEqual(state.cards[id].exerted, false, `${id} exerted should reset`);
        assertEqual(state.cards[id].sealedShut, false, `${id} sealedShut should reset`);
        assertEqual(state.cards[id].modifiers.length, 0, `${id} modifiers should reset`);
      }
    },
  },
  {
    name: '6. Negative Willpower modifier defeat triggers state-based discard',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      let state = createInitialGameState(
        'p1',
        Array(4).fill('solis_sun_warden'),
        'p2',
        Array(4).fill('solis_sun_warden'),
        6,
        2
      );
      const agentId = state.players.p1.zones.hand[0];
      placeCardInPlay(state, 'p1', agentId);
      state.cards[agentId].damage = 2;
      state.cards[agentId].modifiers.push({ sourceId: 'curse', stat: 'WILLPOWER', amount: -2 });
      assertEqual(engine.getEffectiveWillpower(state.cards[agentId]), 2, 'Effective willpower is 2');

      // Any atomic command triggers runStateBasedChecks
      state = engine.dispatch(state, {
        type: 'APPLY_EFFECT',
        sourceId: agentId,
        playerId: 'p1',
        effect: { trigger: 'ON_PLAY', action: 'GAIN_WAX', target: 'SELF', value: 0 },
      });
      assertEqual(state.cards[agentId].zone, 'discard', 'Agent should be discarded by SBA');
      assertEqual(state.cards[agentId].damage, 0, 'damage reset');
      assertEqual(state.cards[agentId].modifiers.length, 0, 'modifiers reset');
    },
  },
  {
    name: '7. 20-Clue win short-circuits remaining queued commands and locks GAME_OVER',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      let state = createInitialGameState(
        'p1',
        Array(4).fill('solis_sun_warden'),
        'p2',
        Array(4).fill('solis_sun_warden'),
        7,
        2
      );
      state.players.p1.clues = 19;
      state.commandQueue.push(
        {
          type: 'APPLY_EFFECT',
          sourceId: 'sys',
          playerId: 'p1',
          effect: { trigger: 'ON_PLAY', action: 'GAIN_CLUES', target: 'SELF', value: 1 },
        },
        {
          type: 'APPLY_EFFECT',
          sourceId: 'sys',
          playerId: 'p2',
          effect: { trigger: 'ON_PLAY', action: 'GAIN_CLUES', target: 'SELF', value: 5 },
        }
      );

      state = engine.processQueue(state);
      assertEqual(state.phase, 'GAME_OVER', 'phase must become GAME_OVER');
      assertEqual(state.winnerId, 'p1', 'winnerId must be p1');
      assertEqual(state.players.p2.clues, 0, 'remaining queued command must not resolve');

      const afterMore = engine.dispatch(state, {
        type: 'APPLY_EFFECT',
        sourceId: 'sys',
        playerId: 'p2',
        effect: { trigger: 'ON_PLAY', action: 'GAIN_CLUES', target: 'SELF', value: 25 },
      });
      assertEqual(afterMore, state, 'dispatch after GAME_OVER must be a no-op');
    },
  },
  {
    name: '8. CHOSEN_AGENT target pause & empty target pool skip',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      const base = createInitialGameState(
        'p1',
        Array(4).fill('solis_sun_warden'),
        'p2',
        Array(4).fill('solis_sun_warden'),
        8,
        2
      );

      // Empty board -> skips cleanly without hanging
      const skipped = engine.dispatch(base, {
        type: 'APPLY_EFFECT',
        sourceId: 'src',
        playerId: 'p1',
        effect: { trigger: 'ON_PLAY', action: 'SEAL_SHUT', target: 'CHOSEN_AGENT', value: 1 },
      });
      assertEqual(skipped.phase, 'MAIN', 'Empty target pool must stay in MAIN');

      // Agent present -> pauses in WAITING_FOR_TARGET and resumes via provideTarget
      const withAgent: GameState = JSON.parse(JSON.stringify(base));
      const targetId = withAgent.players.p2.zones.hand[0];
      placeCardInPlay(withAgent, 'p2', targetId);
      const paused = engine.dispatch(withAgent, {
        type: 'APPLY_EFFECT',
        sourceId: 'src',
        playerId: 'p1',
        effect: { trigger: 'ON_PLAY', action: 'SEAL_SHUT', target: 'CHOSEN_AGENT', value: 1 },
      });
      assertEqual(paused.phase, 'WAITING_FOR_TARGET', 'Should pause when Agents exist');
      const resumed = engine.provideTarget(paused, targetId);
      assertEqual(resumed.phase, 'MAIN', 'Should resume to MAIN');
      assertEqual(resumed.cards[targetId].sealedShut, true, 'Selected target should be sealedShut');
    },
  },
  {
    name: '9. Empty deck draw safety on END_TURN and DRAW_CARDS',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      let state = createInitialGameState(
        'p1',
        ['solis_sun_warden'],
        'p2',
        ['solis_sun_warden'],
        9,
        1
      );
      assertEqual(state.players.p1.zones.deck.length, 0, 'p1 deck empty');
      assertEqual(state.players.p2.zones.deck.length, 0, 'p2 deck empty');

      state = engine.dispatch(state, {
        type: 'APPLY_EFFECT',
        sourceId: 'src',
        playerId: 'p1',
        effect: { trigger: 'ON_PLAY', action: 'DRAW_CARDS', target: 'SELF', value: 3 },
      });
      assertEqual(state.players.p1.zones.hand.length, 1, 'p1 hand unchanged on empty draw');
      assertOk(!state.players.p1.zones.hand.includes(undefined as unknown as string), 'no undefined IDs');

      state = engine.dispatch(state, { type: 'END_TURN', playerId: 'p1' });
      assertEqual(state.players.p2.zones.hand.length, 1, 'p2 hand unchanged on empty END_TURN draw');
    },
  },
  {
    name: '10. Replay determinism, immutability & extra engine bug probes',
    run: () => {
      const setup = {
        p1Id: 'p1',
        p1Deck: ['solis_sun_warden', 'lantern_watch_imprint', 'solis_sun_warden', 'solis_sun_warden'],
        p2Id: 'p2',
        p2Deck: ['solis_sun_warden', 'solis_sun_warden', 'solis_sun_warden', 'solis_sun_warden'],
        seed: 101,
        startingHandSize: 2,
      };
      const recorder = new MatchRecorder(setup, TEST_CATALOG);
      const snapshotBefore = JSON.stringify(recorder.getState());
      const c1 = recorder.getState().players.p1.zones.hand[0];
      const beforeRef = recorder.getState();

      recorder.dispatch({ type: 'SEAL_CARD', playerId: 'p1', instanceId: c1 });
      assertEqual(JSON.stringify(beforeRef), snapshotBefore, 'previous snapshot must not mutate');

      recorder.dispatch({ type: 'END_TURN', playerId: 'p1' });
      const replay = recorder.exportReplay();
      assertEqual('actionHistory' in recorder.getState(), false, 'actionHistory outside GameState');
      assertDeepEqual(
        replayMatch(replay, TEST_CATALOG),
        recorder.getState(),
        'replay matches live state identically'
      );
    },
  },
  // --- Additional Bug Probes ---
  {
    name: 'Probe A. Out-of-turn player actions should be rejected',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      const state = createInitialGameState(
        'p1',
        Array(4).fill('solis_sun_warden'),
        'p2',
        Array(4).fill('solis_sun_warden'),
        11,
        2
      );
      assertEqual(state.activePlayerId, 'p1', 'p1 is active');
      const p2Card = state.players.p2.zones.hand[0];
      const afterOutOfTurnSeal = engine.dispatch(state, {
        type: 'SEAL_CARD',
        playerId: 'p2',
        instanceId: p2Card,
      });
      assertEqual(
        afterOutOfTurnSeal.cards[p2Card].zone,
        'hand',
        'Out-of-turn player should not be allowed to SEAL_CARD'
      );
    },
  },
  {
    name: 'Probe B. SEAL_CARD should respect MAX_WAX_CAP',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      const state = createInitialGameState(
        'p1',
        Array(4).fill('solis_sun_warden'),
        'p2',
        Array(4).fill('solis_sun_warden'),
        12,
        2
      );
      state.players.p1.maxWax = MAX_WAX_CAP;
      state.players.p1.wax = MAX_WAX_CAP;
      const cardId = state.players.p1.zones.hand[0];
      const next = engine.dispatch(state, { type: 'SEAL_CARD', playerId: 'p1', instanceId: cardId });
      assertEqual(
        next.players.p1.maxWax,
        MAX_WAX_CAP,
        `maxWax should not exceed MAX_WAX_CAP (${MAX_WAX_CAP})`
      );
    },
  },
  {
    name: 'Probe C. PLAY_CARD targetId should require an AGENT card in play',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      const state = createInitialGameState(
        'p1',
        ['lantern_watch_imprint', 'solis_sun_warden', 'solis_sun_warden', 'solis_sun_warden'],
        'p2',
        ['test_seal', 'solis_sun_warden', 'solis_sun_warden', 'solis_sun_warden'],
        13,
        3
      );
      const p1All = [...state.players.p1.zones.hand, ...state.players.p1.zones.deck];
      const imprintId = p1All.find(
        (id) => state.cards[id].definitionId === 'lantern_watch_imprint'
      )!;
      if (state.cards[imprintId].zone === 'deck') {
        state.players.p1.zones.deck = state.players.p1.zones.deck.filter((id) => id !== imprintId);
        state.cards[imprintId].zone = 'hand';
        state.players.p1.zones.hand.push(imprintId);
      }
      const p2All = [...state.players.p2.zones.hand, ...state.players.p2.zones.deck];
      const p2Seal = p2All.find((id) => state.cards[id].definitionId === 'test_seal')!;
      placeCardInPlay(state, 'p2', p2Seal);
      state.players.p1.wax = 2;

      const next = engine.dispatch(state, {
        type: 'PLAY_CARD',
        playerId: 'p1',
        instanceId: imprintId,
        targetId: p2Seal,
      });
      assertEqual(
        next.cards[p2Seal].sealedShut,
        false,
        'CHOSEN_AGENT effect should not apply sealedShut to a non-Agent SEAL card'
      );
    },
  },
  {
    name: 'Probe D. Unknown definitionId in play should not crash runStateBasedChecks',
    run: () => {
      const engine = new RulesEngine(TEST_CATALOG);
      const state = createInitialGameState(
        'p1',
        ['solis_sun_warden', 'solis_sun_warden'],
        'p2',
        ['solis_sun_warden', 'solis_sun_warden'],
        14,
        2
      );
      const ghostId = 'p1_ghost';
      state.cards[ghostId] = {
        instanceId: ghostId,
        definitionId: 'does_not_exist',
        ownerId: 'p1',
        zone: 'play',
        damage: 0,
        exerted: false,
        sealedShut: false,
        modifiers: [],
      };
      state.players.p1.zones.play.push(ghostId);

      // Should not throw TypeError
      const next = engine.dispatch(state, {
        type: 'APPLY_EFFECT',
        sourceId: 'sys',
        playerId: 'p1',
        effect: { trigger: 'ON_PLAY', action: 'GAIN_WAX', target: 'SELF', value: 0 },
      });
      assertEqual(next.phase, 'MAIN', 'Should remain in MAIN without crashing');
    },
  },
];

let passed = 0;
let failed = 0;

for (const tc of tests) {
  try {
    tc.run();
    passed += 1;
    console.log(`PASS: ${tc.name}`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL: ${tc.name} -> ${(err as Error).message}`);
  }
}

console.log(`\nSummary: ${passed} passed, ${failed} failed (out of ${tests.length}).`);
if (failed > 0) {
  throw new Error(`${failed} test(s) failed.`);
}
