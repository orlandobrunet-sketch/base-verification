const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');

const source = readFileSync(resolve(__dirname, '../../js/game.js'), 'utf8');
const begin = source.indexOf('    function _maxNumero(');
const end = source.indexOf('    window._mergeCloudProgress = _mergeCloudProgress;', begin);
assert.ok(begin >= 0 && end > begin, 'the real cloud merge source must be loaded');
const hardcoreStart = source.indexOf('    const _hardcoreCorrect =');
const hardcoreEnd = source.indexOf('    function getEntitlementQuestionsAnswered(', hardcoreStart);
assert.ok(hardcoreStart >= 0 && hardcoreEnd > hardcoreStart, 'the real Hardcore record helpers must be loaded');
const mergeSource = source.slice(hardcoreStart, hardcoreEnd) + source.slice(begin, end);
const canonicalKey = 'nefroquest-save-v7';
const mirrorKey = 'nefroquest-save';
const localSave = {
  schemaVersion: 7, saveOwner: 'owner-A', saveRevision: 'local-revision',
  character: 'nephros', xp: 177, correctTotal: 5, timestamp: 2000,
  forjaPending: { id: 'paid-local-choice', custo: 300, slot: 'weapon' },
};

function fixture({ failKey = null, save = localSave } = {}) {
  const values = new Map();
  if (save) {
    values.set(canonicalKey, JSON.stringify(save));
    values.set(mirrorKey, JSON.stringify(save));
  }
  const before = Object.fromEntries(values);
  const context = {
    window: { NQCloudAuthority: require('../../js/cloud-authority.js') },
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => {
        if (key === failKey) throw new Error('synthetic storage failure');
        values.set(key, value);
      },
    },
    CANONICAL_SAVE_KEY: canonicalKey, SAVE_KEY: mirrorKey,
    STATS_KEY: 'nefroquest-stats', MASTERED_KEY: 'nefroquest-mastered',
    DETAILED_STATS_SCHEMA_VERSION: 1,
    state: { gameStarted: true }, characters: { nephros: {} },
    _saveCleanupBlocked: false, _characterCloudConflict: false, _cloudSyncTimer: null,
    _saveBaseline: JSON.stringify(save), _saveOwner: 'owner-A',
    stops: 0, scheduled: 0, messages: [],
    isCharacterPilot: () => false,
    _currentSaveOwner: () => 'owner-A',
    _canonicalSaveRecord: () => JSON.parse(values.get(canonicalKey) || 'null'),
    _isSaveTombstone: value => value === null || value?.save === null,
    _readQuestionSaveExtras: value => value.invalidPresentation ? null : { legacy: true },
    _requiresQuestionRevisionCatalog: () => false,
    _questionRevisionVerifier: () => null,
    _normalCharacterSaveValid: value => value.classBenefits?.valid === true,
    _normalBenefitsValid: () => true,
    _isDetailedStatsRecord: value => !!value && typeof value === 'object' && !Array.isArray(value),
    _invalidateStatsCache() {},
    getGameStats: () => JSON.parse(values.get('nefroquest-stats') || '{}'),
    // Migration/presentation modules have their own suites. This fixture
    // exercises whether the real merge accepts, persists or rejects a snapshot.
    _migrateSave: value => value,
    _mirrorLegacySave: raw => values.set(mirrorKey, raw),
    _stopLocalJourney() { context.state.gameStarted = false; context.stops++; },
    _scheduleCloudSync() { context.scheduled++; },
    _warnStorageFull() {},
    _toast(message) { context.messages.push(message); },
    crypto: { randomUUID: () => 'imported-revision' },
    clearTimeout() {},
    console: { error() {} },
  };
  vm.createContext(context);
  vm.runInContext(mergeSource, context);
  return { context, values, before,
    merge: (payload, options) => context._mergeCloudProgress(payload, options),
    saved: () => JSON.parse(values.get(canonicalKey) || 'null') };
}

test('keeping the local journey still rejects foreign-owner and pilot cloud histories before merging', () => {
  for (const save of [
    { character: 'nephros', saveOwner: 'owner-B' },
    { character: 'nephros', saveOwner: 'owner-A', journeyDomain: 'pilot' },
  ]) {
    const f = fixture();
    assert.equal(f.merge({ save, achievements: ['foreign-medal'], stats: { bestScore: 999 } }, { keepSave: true }), false);
    assert.deepEqual(Object.fromEntries(f.values), f.before);
    assert.equal(f.context._characterCloudConflict.owner, 'owner-A');
  }
});

test('keeping the local journey cannot accept an invalid ledger or question presentation', () => {
  for (const save of [
    { character: 'nephros', saveOwner: 'owner-A', classBenefits: { valid: false } },
    { character: 'nephros', saveOwner: 'owner-A', invalidPresentation: true },
  ]) {
    const f = fixture();
    assert.equal(f.merge({ save, achievements: ['remote-medal'] }, { keepSave: true }), false);
    assert.deepEqual(Object.fromEntries(f.values), f.before);
  }
});

test('reler a Câmara ainda vazia não cria progresso nem exige outra gravação', () => {
  const key = 'nq-acidbase-progress';
  for (const initial of [null, '{}']) {
    const f = fixture({ failKey: key });
    if (initial) f.values.set(key, initial);
    for (let i = 0; i < 2; i++) {
      assert.equal(f.merge({ acidBaseProgress: {} }, { keepSave: true }), true);
      assert.equal(f.values.get(key) ?? null, initial);
    }
  }
});

test('a Câmara conserva casos e usa o maior total por caso sem somar a cada leitura', () => {
  const f = fixture(), key = 'nq-acidbase-progress';
  const local = { completed: ['a', 'b'], grimoireUses: { a: 1, b: 3 } };
  f.values.set(key, JSON.stringify(local));
  assert.equal(f.merge({ acidBaseProgress: {} }, { keepSave: true }), true);
  assert.deepEqual(JSON.parse(f.values.get(key)), local);
  const remote = { completed: ['a', 'c'], grimoireUses: { a: 4, b: 1, c: 0 } };
  for (let i = 0; i < 2; i++) {
    assert.equal(f.merge({ acidBaseProgress: remote }, { keepSave: true }), true);
    assert.deepEqual(JSON.parse(f.values.get(key)), {
      completed: ['a', 'b', 'c'], grimoireUses: { a: 4, b: 3, c: 0 },
    });
  }
});

test('a Câmara já inicializada na nuvem é reproduzida mesmo sem casos concluídos', () => {
  const f = fixture(), empty = { completed: [], grimoireUses: {} };
  assert.equal(f.merge({ acidBaseProgress: empty }, { keepSave: true }), true);
  assert.deepEqual(JSON.parse(f.values.get('nq-acidbase-progress')), empty);
});

const srKey = 'nefroquest-sr-data';
const day = 86400000;
const morning = 1704067200000;
const card = { reps: 3, last: morning, due: morning + 2 * day, lapses: 0, interval: 2, S: 2.4, D: 4.93 };

function mergeCards(local, remote, expected) {
  const f = fixture();
  f.values.set(srKey, JSON.stringify({ both: local, here: card }));
  const srData = { both: remote, there: { reps: 1 } };
  const before = JSON.stringify(srData);
  for (let i = 0; i < 2; i++) {
    assert.equal(f.merge({ srData }, { keepSave: true }), true);
    assert.deepEqual(JSON.parse(f.values.get(srKey)), { both: JSON.parse(JSON.stringify(expected)), here: card, there: { reps: 1 } });
    assert.equal(JSON.stringify(srData), before);
    assert.equal(f.values.get(canonicalKey), f.before[canonicalKey]);
  }
  return f;
}

function bothWays(winner, other) {
  mergeCards(winner, other, winner);
  return mergeCards(other, winner, winner);
}

test('SR mantém o cartão inteiro de maior reps e desempata por última revisão, prazo e falhas', () => {
  const recent = { ...card, last: morning + day, due: morning + 3 * day };
  const early = { ...card, due: morning + day, S: 1, interval: 1 };
  bothWays(card, { ...recent, reps: 2 });
  bothWays(recent, early);
  bothWays(early, { ...card, lapses: 1 });
  bothWays({ ...card, lapses: 2, D: 6 }, { ...card, lapses: 1 });
  bothWays({ ...recent, last: String(recent.last) }, card);
  bothWays({ ...early, due: String(early.due) }, card);
  const legacy = { reps: 3, interval: 1, ef: 2.5, due: morning + day };
  bothWays(card, legacy);
  bothWays(legacy, { ...legacy, interval: 4, due: morning + 4 * day });
});

test('SR em empate não troca uma agenda válida por data inválida nem coage valores corrompidos', () => {
  for (const bad of [undefined, null, true, false, '', '  ', [], {}, { toString: null }, 'Infinity', -1, 9e15]) {
    bothWays(card, { ...card, last: bad, due: morning + day });
    bothWays(card, { ...card, last: morning + day, due: bad });
    bothWays(card, { ...card, lapses: bad });
  }
  bothWays(card, { ...card, lapses: 1.5 });
  bothWays(card, { ...card, lapses: card.reps + 1 });
});

test('SR limita o desempate a contagens válidas e mantém o cartão local nos legados sem reps', () => {
  for (const reps of [undefined, null, '', '3', false, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    const here = { ...card, reps }, there = { ...card, reps, last: morning + day };
    mergeCards(here, there, here);
    mergeCards(there, here, there);
  }
});

test('SR desempata campos restantes de forma canônica, inclusive após reordenar as chaves da nuvem', () => {
  const a = { ...card, extra: { x: 1, y: 9 } };
  const b = { ...card, extra: { x: 2, y: 8 } };
  bothWays(a, b);
  bothWays(a, { extra: { y: 8, x: 2 }, ...card });
  bothWays(card, { ...card, S: 3 });
});

test('SR isola as respostas do piloto mesmo quando a revisão da nuvem é mais recente', () => {
  const f = fixture();
  f.context.isCharacterPilot = () => true;
  f.values.set(srKey, JSON.stringify({ q: card }));
  assert.equal(f.merge({ srData: { q: { ...card, last: morning + day } } }), false);
  assert.deepEqual(JSON.parse(f.values.get(srKey)), { q: card });
});

test('SR de acerto e erro no mesmo dia converge e a fila real oferece uma única revisão no dia seguinte', () => {
  const utils = readFileSync(resolve(__dirname, '../../js/utils.js'), 'utf8');
  const scheduler = utils.slice(utils.indexOf('    const SR_KEY ='), utils.indexOf('    const READING_MODE_KEY ='));
  function load(f, date) {
    f.context.Date = class extends Date { constructor() { super(date); } };
    f.context._nqUtilsProgressStorage = () => f.context.localStorage;
    vm.runInContext(scheduler, f.context);
  }
  function first(correct) {
    const f = fixture();
    load(f, new Date(2026, 0, 5, 12).getTime());
    f.context.updateSRData('both', correct);
    return JSON.parse(f.values.get(srKey)).both;
  }
  const good = first(true), again = first(false);
  assert.equal(good.reps, again.reps);
  assert.equal(good.last, again.last);
  assert.equal(good.due - again.due, day);
  const f = bothWays(again, good);
  load(f, again.due);
  assert.equal(f.context.getSRScheduledDueQuestions([{qid:'both'}, {qid:'unseen'}]).length, 1);
  f.context.updateSRData('both', true);
  const reviewed = JSON.parse(f.values.get(srKey)).both;
  assert.equal(reviewed.reps, 2);
  assert.equal(reviewed.lapses, 1);
  assert.equal(f.context.getSRScheduledDueQuestions([{qid:'both'}]).length, 0);
});

test('every failed remote-history write prevents acknowledging the cloud merge', () => {
  const payload = {
    stats: { bestScore: 123, questionsAnsweredAllTime: 9 },
    achievements: ['remote-medal'], mastered: ['q1'],
    unlockedArticles: ['article1'], unlockedRefs: ['reference1'],
    arquiDefeated: true, hardcoreCompleted: true,
    detailedStats: { totalQuestions: 9 },
    acidBaseProgress: { completed: ['case1'], grimoireUses: { case1: 1 } },
    srData: { q1: { reps: 1 } },
  };
  for (const failKey of [
    'nefroquest-stats', 'nefroquest-achievements', 'nefroquest-mastered',
    'unlockedArticles', 'nq-unlocked-refs', 'nefroquest-arqui-defeated',
    'nefroquest-hardcore-completed', 'nefroquest-detailed-stats',
    'nq-acidbase-progress', 'nefroquest-sr-data',
  ]) {
    const f = fixture({ failKey });
    assert.equal(f.merge(payload, { keepSave: true }), false, failKey);
    assert.equal(f.values.has(failKey), false, failKey);
    assert.equal(f.values.get(canonicalKey), f.before[canonicalKey]);
  }
});

test('choosing the remote journey replaces a local paid Forge choice with the selected complete snapshot', () => {
  const f = fixture();
  const remote = { schemaVersion: 6, saveOwner: 'owner-A', character: 'aquaria',
    xp: 42, gold: 80, correctTotal: 2, timestamp: 1000 };
  assert.equal(f.merge({ save: remote }, { replaceSave: true }), true);
  assert.deepEqual(f.saved(), { ...remote, saveRevision: 'imported-revision' });
  assert.equal(f.values.get(mirrorKey), f.values.get(canonicalKey));
  assert.equal(f.context._saveBaseline, f.values.get(canonicalKey));
  assert.equal(f.context.stops, 1);
  assert.equal(f.context.scheduled, 0);
});

test('a failed selected-journey write preserves the durable local snapshot and reports failure', () => {
  const f = fixture({ failKey: canonicalKey });
  const remote = { schemaVersion: 6, saveOwner: 'owner-A', character: 'aquaria', xp: 42 };
  assert.equal(f.merge({ save: remote }, { replaceSave: true }), false);
  assert.deepEqual(Object.fromEntries(f.values), f.before);
  assert.equal(f.context.stops, 0);
});

test('a valid history merge can preserve the local journey and combine remote achievements', () => {
  const f = fixture();
  f.values.set('nefroquest-achievements', JSON.stringify(['local-medal']));
  const remote = { schemaVersion: 6, saveOwner: 'owner-A', character: 'nephros', xp: 1 };
  assert.equal(f.merge({ save: remote, achievements: ['remote-medal'] }, { keepSave: true }), true);
  assert.deepEqual(JSON.parse(f.values.get('nefroquest-achievements')), ['local-medal', 'remote-medal']);
  assert.equal(f.values.get(canonicalKey), f.before[canonicalKey]);
  assert.equal(f.context.stops, 0);
});
