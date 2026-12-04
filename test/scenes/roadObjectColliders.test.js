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
    setScale(scale) { this.scale = scale; return this; }
    setTexture(key) { this.texture.key = key; return this; }
    setDepth() { return this; }
    setActive(active) { this.active = active; return this; }
    setVisible(visible) { this.visible = visible; return this; }
    destroy() { this.active = false; this.emit('destroy', this); this.removeAllListeners(); }
  }
  export default {
    GameObjects: { Image, Events: { DESTROY: 'destroy' } },
    Math: { Between: (min) => globalThis.roadObjectRandomValues?.shift() ?? min }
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

test('a released coin is reused without creating another player collider', () => {
  const scene = createScene(1);
  createRoadObject(scene, 'coin');
  const coin = scene.roadObjects[0];
  coin.release();
  createRoadObject(scene, 'coin');
  assert.equal(scene.roadObjects.at(-1), coin);
  assert.equal(scene.colliders.filter((collider) => collider.active).length, 1);
  assert.equal(coin.active, true);
  assert.equal(coin.visible, true);
  assert.equal(coin.body.enable, true);
  assert.equal(scene.roadObjects.length, 1);
});

for (const playerCount of [1, 2]) {
  test(`reusing road objects keeps one collider per type and player with ${playerCount} player(s)`, () => {
    const scene = createScene(playerCount);
    for (const type of types) {
      createRoadObject(scene, type);
      const object = scene.roadObjects.at(-1);
      object.release();
      assert.equal(object.body.enable, false, type);
      createRoadObject(scene, type);
      assert.equal(scene.roadObjects.at(-1), object, type);
      object.release();
    }
    assert.equal(
      scene.colliders.filter((collider) => collider.active).length,
      types.length * playerCount,
    );
  });
}

test('eliminating one player removes only their group colliders', () => {
  const scene = createScene(2);
  createRoadObject(scene, 'coin');
  scene.roadObjects.pop();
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
  scene.secondCar.emit('destroy', scene.secondCar);
  assert.equal(scene.colliders.filter((collider) => collider.active).length, 0);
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
    object.release();
  }
});

test('released ice can trigger its warning again and a flying obstacle stops its tween', () => {
  const scene = createScene(1);
  createRoadObject(scene, 'ice');
  const ice = scene.roadObjects.at(-1);
  const warned = new WeakSet([ice]);
  scene.warnedIce.set(scene.car, warned);
  ice.release();
  assert.equal(warned.has(ice), false);

  createRoadObject(scene, 'random-obstacle');
  const obstacle = scene.roadObjects.at(-1);
  let stopped = false;
  obstacle.flightTween = {
    stop: () => {
      stopped = true;
    },
  };
  obstacle.release();
  assert.equal(stopped, true);
});

test('releasing a reused object clears its pending accessibility announcements', () => {
  const scene = createScene(1);
  createRoadObject(scene, 'item');
  const item = scene.roadObjects[0];
  const cancelled = [];
  scene.speech = { cancel: (key) => cancelled.push(key) };
  scene.itemAnnouncements = { announcedBoxes: new WeakSet([item]), currentBox: item };
  scene.dangerAnnouncements = { advice: new WeakMap([[item, 'Go left']]) };
  item.release();
  assert.equal(scene.itemAnnouncements.announcedBoxes.has(item), false);
  assert.equal(scene.itemAnnouncements.currentBox, null);
  assert.deepEqual(cancelled, ['item']);
  assert.equal(scene.dangerAnnouncements.advice.has(item), false);
});

test('a reused obstacle gets a fresh variant and clears its collision state', () => {
  const scene = createScene(1);
  globalThis.roadObjectRandomValues = [0, 2, 1500, 1, 4, 1500];
  try {
    createRoadObject(scene, 'random-obstacle');
    const obstacle = scene.roadObjects[0];
    assert.equal(obstacle.isDuck, true);
    obstacle.duckSoundPlayed = true;
    obstacle.release();
    createRoadObject(scene, 'random-obstacle');
    assert.equal(scene.roadObjects[0], obstacle);
    assert.equal(obstacle.lane, 1);
    assert.equal(obstacle.texture.key, 'random-object4');
    assert.equal(obstacle.isDuck, false);
    assert.equal(obstacle.isBarrier, true);
    assert.equal(obstacle.duckSoundPlayed, false);
  } finally {
    delete globalThis.roadObjectRandomValues;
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
    roadObjectGroups: {},
    warnedIce: new WeakMap(),
    colliders: [],
    time: { delayedCall: () => {} },
    tweens: { killTweensOf: () => {} },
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
        object.body = {
          enable: true,
          offset: { x: 0, y: 0 },
          reset(x, y) {
            object.x = x;
            object.y = y;
          },
          setSize() {},
          setOffset() {},
          setImmovable() {},
        };
      },
      group: ({ classType }) => {
        const children = [];
        return {
          get(x, y) {
            let object = children.find((child) => !child.active);
            if (!object) {
              object = new classType(scene, x, y);
              children.push(object);
            }
            object.x = x;
            object.y = y;
            return object;
          },
        };
      },
      collider: addCollider('collider'),
      overlap: addCollider('overlap'),
    },
  };
  return scene;
}
