import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { registerHooks } from 'node:module';
import test from 'node:test';

const phaser = `
  const KeyCodes = new Proxy({}, { get: (_, key) => key });
  export default {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Input: { Keyboard: { KeyCodes, JustDown: () => false } }
  };
`;
const leaderboard = `
  export const loadLeaderboard = (...args) => globalThis.testLeaderboard.load(...args);
  export const saveLeaderboard = (...args) => globalThis.testLeaderboard.save(...args);
  export const signEntry = async (entry) => ({ ...entry, sig: 'signed' });
  export const createSessionToken = () => 'session';
`;

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return { url: `data:text/javascript,${encodeURIComponent(phaser)}`, shortCircuit: true };
    }
    if (specifier.endsWith('leaderboardSecurity.js')) {
      return { url: `data:text/javascript,${encodeURIComponent(leaderboard)}`, shortCircuit: true };
    }
    if (specifier.endsWith('?url')) {
      return { url: 'data:text/javascript,export default "audio"', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { default: GameoverScene } = await import('../../src/scenes/GameoverScene.js');
const { default: LeaderboardTable } = await import('../../src/utils/LeaderboardTable.js');
const { waitForLeaderboardUpdates } = await import('../../src/utils/leaderboardQueue.js');
hooks.deregister();

test('game-over controls remain usable while leaderboard loading is pending', async () => {
  let resolveBoard;
  const pendingBoard = new Promise((resolve) => (resolveBoard = resolve));
  globalThis.testLeaderboard = {
    load: () => pendingBoard,
    save: async () => {},
  };

  const { scene, elements, starts } = createScene();
  scene.init({ distance: '1.00', score: 0, isMultiplayer: false });
  scene.create();
  await Promise.resolve();

  assert.equal(elements['game-over-title'].focusCount, 1);
  assert.equal(elements.retry.focusCount, 0);
  assert.doesNotThrow(() => scene.update());
  assert.equal(elements['game-over-ui'].hidden, false);
  elements.retry.dispatchEvent(new Event('click'));
  assert.deepEqual(starts, [['GameScene', { isMultiplayer: false }]]);

  resolveBoard({ entries: [], isTampered: false });
  await waitForLeaderboardUpdates();
  scene.events.emit('shutdown');
});

test('multiplayer game-over labels show both player names', async () => {
  globalThis.testLeaderboard = {
    load: async () => ({ entries: [], isTampered: false }),
    save: async () => {},
  };
  const { scene } = createScene();
  globalThis.localStorage = {
    getItem: (key) => ({ Playername: 'Alice', Playername2: 'Bob' })[key] ?? null,
  };
  scene.init({
    distance: '1.00',
    score: 0,
    distance2: '2.00',
    score2: 0,
    isMultiplayer: true,
  });

  scene.create();

  assert.equal(scene.p1Label.text, 'Alice');
  assert.equal(scene.p2Label.text, 'Bob');
  await waitForLeaderboardUpdates();
  scene.events.emit('shutdown');
});

test('successive results are saved in order without losing either player', async () => {
  let releaseFirst;
  const firstLoad = new Promise((resolve) => (releaseFirst = resolve));
  let loadCount = 0;
  let storedEntries = [];
  globalThis.testLeaderboard = {
    load: async () => {
      loadCount++;
      const entries = storedEntries.map((entry) => ({ ...entry }));
      if (loadCount === 1) await firstLoad;
      return { entries, isTampered: false };
    },
    save: async (entries) => {
      storedEntries = entries.map((entry) => ({ ...entry }));
    },
  };
  let player = 'Alice';
  globalThis.localStorage = { getItem: () => player };
  const first = new GameoverScene();
  first.init({ distance: '1.00', score: 0 });
  const firstSave = first.saveResult();
  player = 'Bob';
  const second = new GameoverScene();
  second.init({ distance: '2.00', score: 0 });
  const secondSave = second.saveResult();

  await new Promise((resolve) => setTimeout(resolve, 0));
  const loadsBeforeRelease = loadCount;
  releaseFirst();
  await Promise.all([firstSave, secondSave]);
  assert.equal(loadsBeforeRelease, 1);
  assert.deepEqual(
    storedEntries.map(({ name, distance }) => ({ name, distance })),
    [
      { name: 'Bob', distance: 2 },
      { name: 'Alice', distance: 1 },
    ],
  );
});

test('opening the leaderboard waits for the current result to be saved', async () => {
  let releaseSave;
  const pendingSave = new Promise((resolve) => (releaseSave = resolve));
  let storedEntries = [];
  globalThis.testLeaderboard = {
    load: async () => ({
      entries: storedEntries.map((entry) => ({ ...entry })),
      isTampered: false,
    }),
    save: async (entries) => {
      await pendingSave;
      storedEntries = entries;
    },
  };
  globalThis.localStorage = { getItem: () => 'Alice' };
  const scene = new GameoverScene();
  scene.init({ distance: '1.00', score: 0 });
  const save = scene.saveResult();
  const table = new LeaderboardTable({});
  const read = table.loadEntries();

  await new Promise((resolve) => setTimeout(resolve, 0));
  releaseSave();
  await save;
  const entries = await read;

  assert.deepEqual(
    entries.map(({ name, distance }) => ({ name, distance })),
    [{ name: 'Alice', distance: 1 }],
  );
});

test('a save failure is reported without disabling game-over controls', async (t) => {
  t.mock.method(console, 'error', () => {});
  globalThis.testLeaderboard = {
    load: async () => ({ entries: [], isTampered: false }),
    save: async () => {
      throw new Error('Storage unavailable');
    },
  };
  const { scene, elements, starts } = createScene();
  scene.init({ distance: '1.00', score: 0, isMultiplayer: false });
  scene.create();

  await waitForLeaderboardUpdates();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(elements['game-status'].textContent, /could not save/i);
  assert.doesNotThrow(() => scene.update());
  elements.retry.dispatchEvent(new Event('click'));
  assert.equal(starts[0][0], 'GameScene');
  scene.events.emit('shutdown');
});

test('a failed save does not prevent the next result from being saved', async (t) => {
  t.mock.method(console, 'error', () => {});
  let storedEntries = [];
  globalThis.testLeaderboard = {
    load: async () => ({ entries: [], isTampered: false }),
    save: async () => {
      throw new Error('Storage unavailable');
    },
  };
  globalThis.localStorage = { getItem: () => 'Alice' };
  const first = new GameoverScene();
  first.init({ distance: '1.00', score: 0 });
  await assert.rejects(first.saveResult(), /Storage unavailable/);

  globalThis.testLeaderboard.save = async (entries) => {
    storedEntries = entries;
  };
  const second = new GameoverScene();
  second.init({ distance: '2.00', score: 0 });
  await second.saveResult();
  assert.equal(storedEntries[0].distance, 2);
});

function createScene() {
  const scene = new GameoverScene();
  const elements = Object.fromEntries(
    [
      'game-over-ui',
      'game-over-title',
      'game-status',
      'final-score',
      'final-distance',
      'retry',
      'back-to-home',
    ].map((id) => [id, new FakeElement()]),
  );
  globalThis.document = {
    fonts: { load: async () => [] },
    getElementById: (id) => elements[id],
  };
  globalThis.localStorage = { getItem: () => null };

  scene.events = new EventEmitter();
  scene.scale = Object.assign(new EventEmitter(), { width: 1920, height: 1080 });
  scene.input = new EventEmitter();
  scene.input.keyboard = Object.assign(new EventEmitter(), {
    addKeys: (keys) => Object.fromEntries(Object.keys(keys).map((key) => [key, { isDown: false }])),
  });
  scene.registry = { get: () => undefined, set: () => {} };
  scene.add = {
    image: () => new FakeObject(),
    text: (_x, _y, text) => new FakeObject(text),
    graphics: () => new FakeObject(),
  };
  scene.children = { list: [] };
  scene.tweens = { add: () => {} };
  scene.time = { now: 0 };
  scene.sound = { locked: false };
  scene.cache = { audio: { exists: () => false } };
  scene.cameras = { main: { x: 0, y: 0, worldView: { x: 0, y: 0 }, zoom: 1 } };
  scene.game = {
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }) },
    events: new EventEmitter(),
  };
  const starts = [];
  scene.scene = { start: (...args) => starts.push(args) };
  return { scene, elements, starts };
}

class FakeElement extends EventTarget {
  constructor() {
    super();
    this.style = {};
    this.hidden = true;
    this.textContent = '';
    this.focusCount = 0;
  }

  focus() {
    this.focusCount++;
  }
}

class FakeObject extends EventEmitter {
  constructor(text) {
    super();
    this.visible = true;
    this.text = text;
  }

  getBounds() {
    return { x: 0, y: 0, width: 10, height: 10 };
  }

  setOrigin() {
    return this;
  }
  setScale() {
    return this;
  }
  setDisplaySize() {
    return this;
  }
  setDepth() {
    return this;
  }
  setPosition() {
    return this;
  }
  setFontSize() {
    return this;
  }
  setInteractive() {
    return this;
  }
  clear() {
    return this;
  }
}
