import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { registerHooks } from 'node:module';
import test from 'node:test';

const phaser = `
  import { EventEmitter } from 'node:events';
  class Image extends EventEmitter {
    constructor(scene, x, y, texture) {
      super();
      Object.assign(this, { scene, x, y, texture: { key: texture }, active: true, width: 100, height: 100 });
    }
    setOrigin() { return this; }
    setScale() { return this; }
    setTexture(key) { this.texture.key = key; return this; }
    setDepth() { return this; }
    destroy() { this.active = false; this.emit('destroy', this); this.removeAllListeners(); }
  }
  export default {
    GameObjects: { Image, Events: { DESTROY: 'destroy' } },
    Math: { Between: (min) => min }
  };
`;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return { url: `data:text/javascript,${encodeURIComponent(phaser)}`, shortCircuit: true };
    }
    if (specifier.endsWith('?url')) {
      return { url: 'data:text/javascript,export default "audio"', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { createRoadObject } = await import('../../src/scenes/GameSceneRoadObjects.js');
hooks.deregister();

const types = [
  'coin',
  'coinMultiplier',
  'item',
  'extraLife',
  'enemy-car',
  'ice',
  'oil',
  'random-obstacle',
];

for (const playerCount of [1, 2]) {
  test(`destroyed road objects release all colliders with ${playerCount} player(s)`, () => {
    const scene = createScene(playerCount);
    for (const type of types) {
      createRoadObject(scene, type);
      const object = scene.roadObjects.pop();
      const colliders = scene.colliders.filter((collider) => collider.active);
      assert.equal(colliders.length, playerCount, type);

      object.destroy();
      assert.equal(scene.colliders.filter((collider) => collider.active).length, 0, type);
      assert.equal(scene.car.listenerCount('destroy'), 0, type);
      if (scene.secondCar) assert.equal(scene.secondCar.listenerCount('destroy'), 0, type);
    }
  });
}

test('eliminating one player removes only their colliders and avoids registering new ones', () => {
  const scene = createScene(2);
  createRoadObject(scene, 'coin');
  const firstObject = scene.roadObjects.pop();
  scene.car.dead = true;
  scene.car.active = false;
  scene.car.emit('destroy', scene.car);

  assert.deepEqual(
    scene.colliders.filter((collider) => collider.active).map((c) => c.car),
    [scene.secondCar],
  );
  createRoadObject(scene, 'item');
  assert.deepEqual(
    scene.colliders.filter((collider) => collider.active).map((c) => c.car),
    [scene.secondCar, scene.secondCar],
  );
  firstObject.destroy();
  scene.roadObjects.pop().destroy();
  assert.equal(scene.colliders.filter((collider) => collider.active).length, 0);
  assert.equal(scene.secondCar.listenerCount('destroy'), 0);
});

test('collider kinds and callbacks remain correct for each road object', () => {
  const scene = createScene(1);
  const cases = [
    ['coin', 'overlap', scene.collectCoin, scene],
    ['coinMultiplier', 'overlap', scene.ItemManager.multiplyCoins, scene.ItemManager],
    ['item', 'overlap', scene.collectItem, scene],
    ['extraLife', 'overlap', scene.collectExtraLife, scene],
    ['enemy-car', 'collider', scene.ItemManager.lebenCheck, scene.ItemManager],
    ['ice', 'overlap', scene.ItemManager.iceEffect, scene.ItemManager],
    ['oil', 'overlap', scene.ItemManager.oilEffect, scene.ItemManager],
  ];
  for (const [type, kind, callback, context] of cases) {
    createRoadObject(scene, type);
    const object = scene.roadObjects.pop();
    const collider = scene.colliders.at(-1);
    assert.equal(collider.kind, kind, type);
    assert.equal(collider.callback, callback, type);
    assert.equal(collider.context, context, type);
    object.destroy();
  }
});

function createScene(playerCount) {
  const makeCar = () => Object.assign(new EventEmitter(), { active: true, dead: false });
  const scene = {
    car: makeCar(),
    secondCar: playerCount === 2 ? makeCar() : null,
    scale: { width: 1920, height: 1080 },
    track1: { displayWidth: 1000 },
    registry: { get: () => false },
    roadObjects: [],
    colliders: [],
    time: { delayedCall: () => {} },
    add: { existing: () => {} },
    collectCoin: () => {},
    collectItem: () => {},
    collectExtraLife: () => {},
    ItemManager: {
      multiplyCoins: () => {},
      lebenCheck: () => {},
      iceEffect: () => {},
      oilEffect: () => {},
    },
  };
  const addCollider = (kind) => (car, object, callback, _process, context) => {
    const collider = {
      kind,
      car,
      object,
      callback,
      context,
      active: true,
      destroy() {
        assert.equal(this.active, true, 'collider must not be destroyed twice');
        this.active = false;
      },
    };
    scene.colliders.push(collider);
    return collider;
  };
  scene.physics = {
    add: {
      existing: (object) => {
        object.body = { offset: { x: 0, y: 0 }, setSize() {}, setOffset() {}, setImmovable() {} };
      },
      collider: addCollider('collider'),
      overlap: addCollider('overlap'),
    },
  };
  return scene;
}
