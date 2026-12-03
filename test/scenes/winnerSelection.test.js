import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { registerHooks } from 'node:module';
import test from 'node:test';

const phaser = `
  export default {
    Scene: class {},
    Physics: { Arcade: { Image: class {} } },
    Input: { Keyboard: {} }
  };
`;
const input = `
  export default class {
    create() {}
  }
`;
const leaderboard = `
  export const loadLeaderboard = async () => ({ entries: [], isTampered: false });
  export const saveLeaderboard = async () => {};
  export const signEntry = async (entry) => ({ ...entry, sig: 'signed' });
  export const createSessionToken = () => 'session';
`;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return { url: `data:text/javascript,${encodeURIComponent(phaser)}`, shortCircuit: true };
    }
    if (specifier.endsWith('InputManager.js')) {
      return { url: `data:text/javascript,${encodeURIComponent(input)}`, shortCircuit: true };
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
const { default: Car } = await import('../../src/objects/Car.js');
const { default: HUD } = await import('../../src/objects/HUD.js');
hooks.deregister();

for (const { first, second, winner } of [
  { first: ['10.00', 0], second: ['9.99', 100], winner: 1 },
  { first: ['9.99', 100], second: ['10.00', 0], winner: 2 },
  { first: ['1.20', 100], second: ['1.20', 50], winner: 1 },
  { first: ['1.20', 50], second: ['1.20', 100], winner: 2 },
  { first: [1.234, 50], second: [1.233, 100], winner: 2 },
]) {
  test(`distance ${first[0]}/${second[0]} and score ${first[1]}/${second[1]} select player ${winner}`, async () => {
    const { scene, elements } = createScene();
    scene.init({
      distance: first[0],
      score: first[1],
      distance2: second[0],
      score2: second[1],
      isMultiplayer: true,
    });
    await scene.create();

    assert.equal(scene.title.key, `p${winner}-won-logo`);
    assert.match(elements['game-over-title'].textContent, new RegExp(`player ${winner} wins`, 'i'));
    scene.events.emit('shutdown');
  });
}

test('equal displayed distances and scores show an accessible draw instead of a winner', async () => {
  const { scene, elements } = createScene();
  scene.init({ distance: 1.234, score: 0, distance2: 1.233, score2: 0, isMultiplayer: true });
  await scene.create();

  assert.equal(scene.title.text, 'DRAW');
  assert.match(elements['game-over-title'].textContent, /draw/i);
  assert.equal(elements['final-distance'].textContent, 'player 1: 1.23, player 2: 1.23');
  scene.events.emit('shutdown');
});

test('invalid results are rejected instead of being announced as a draw', () => {
  const { scene } = createScene();
  for (const result of [
    { distance: 'invalid', score: 0 },
    { distance: '', score: 0 },
    { distance: 0, score: false },
    { distance: -1, score: 0 },
    { distance: 0, score: 0, distance2: 0, score2: -1, isMultiplayer: true },
  ]) {
    assert.throws(() => scene.init(result), /invalid game-over result/i);
  }
});

test('distances are numeric but remain displayed with two decimal places', async () => {
  assert.equal(Car.prototype.calculate_km.call({ meters: 10000 }), 10);
  assert.equal(Car.prototype.calculate_km.call({ meters: 12340 }), 12.34);
  const { scene, elements } = createScene();
  scene.init({ distance: 10, score: 0, isMultiplayer: false });
  await scene.create();

  assert.equal(scene.distanceText.text.trim(), '10.00 Km');
  assert.equal(elements['final-distance'].textContent, '10.00');
  assert.match(elements['game-over-title'].textContent, /game over/i);
  scene.events.emit('shutdown');

  const text = new FakeObject();
  const hud = Object.assign(Object.create(HUD.prototype), {
    car: { calculate_km: () => 10, score: 0 },
    secondCar: null,
    updateSpeedometer: () => 0,
    statsBackground: { x: 0, y: 0, displayWidth: 100, displayHeight: 100 },
    distanceText: text,
    scoreText: new FakeObject(),
    statsFrame: new FakeObject(),
    death: new FakeObject(),
  });
  hud.update();
  assert.equal(text.text, 'Distance: 10.00 km');
});

function createScene() {
  const scene = new GameoverScene();
  const elements = Object.fromEntries(
    [
      'game-over-ui',
      'game-over-title',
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
  scene.input.keyboard = new EventEmitter();
  scene.registry = { get: () => undefined };
  scene.add = {
    image: (_x, _y, key) => new FakeObject(key),
    text: (_x, _y, text) => new FakeObject(undefined, text),
    graphics: () => new FakeObject(),
  };
  scene.children = { list: [] };
  scene.tweens = { add: () => {} };
  scene.sound = {
    locked: false,
    add: () => Object.assign(new EventEmitter(), { play() {}, destroy() {} }),
  };
  scene.cache = { audio: { exists: () => false } };
  scene.cameras = { main: { x: 0, y: 0, worldView: { x: 0, y: 0 }, zoom: 1 } };
  scene.game = {
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }) },
    events: new EventEmitter(),
  };
  return { scene, elements };
}

class FakeElement extends EventTarget {
  constructor() {
    super();
    this.style = {};
    this.hidden = true;
    this.textContent = '';
  }
  focus() {}
}

class FakeObject extends EventEmitter {
  constructor(key, text) {
    super();
    this.key = key;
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
  setText(text) {
    this.text = text;
    return this;
  }
  clear() {
    return this;
  }
  fillStyle() {
    return this;
  }
  fillRect() {
    return this;
  }
  lineStyle() {
    return this;
  }
  strokeRect() {
    return this;
  }
}
