import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const phaser = `
  const KeyCodes = new Proxy({}, { get: (_, key) => key });
  export default {
    Scene: class {},
    GameObjects: { Image: class {} },
    Physics: { Arcade: { Image: class {} } },
    Input: { Keyboard: {
      KeyCodes,
      JustDown: (key) => { const pressed = !!key.pressed; key.pressed = false; return pressed; }
    } },
    Math: { Between: () => 1, Distance: { Between: () => 0 } }
  };
`;
const inputManager = `
  export default class {
    constructor(scene) { this.scene = scene; this.keys = { escape: { isDown: false } }; }
    create() {}
    get getControlsP1() { return this.scene.controls[0]; }
    get getControlsP2() { return this.scene.controls[1]; }
    rumbleItem() {}
    rumbleEffect() {}
    rumbleCrash() {}
  }
`;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return { url: `data:text/javascript,${encodeURIComponent(phaser)}`, shortCircuit: true };
    }
    if (specifier.endsWith('InputManager.js')) {
      return {
        url: `data:text/javascript,${encodeURIComponent(inputManager)}`,
        shortCircuit: true,
      };
    }
    if (specifier.endsWith('?url')) {
      return { url: 'data:text/javascript,export default "audio"', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: ItemManager } = await import('../../src/objects/ItemManager.js');
const { default: GameScene } = await import('../../src/scenes/GameScene.js');
const { default: Car } = await import('../../src/objects/Car.js');
const { default: HUD } = await import('../../src/objects/HUD.js');
hooks.deregister();

for (const eliminated of [1, 2]) {
  test(`player ${eliminated} cannot buy items after elimination; the survivor can`, () => {
    const scene = createScene();
    const manager = scene.ItemManager;
    manager.coinBudgetPlayer1 = 50;
    manager.coinBudgetPlayer2 = 50;
    scene.controls[0].button1 = true;
    scene.controls[1].button1 = true;

    scene.gameOver(eliminated === 1 ? scene.car : scene.secondCar);

    assert.doesNotThrow(() => manager.itemShop());
    assert.equal(manager[`coinBudgetPlayer${eliminated}`], 50);
    const survivor = eliminated === 1 ? 2 : 1;
    assert.equal(manager[`coinBudgetPlayer${survivor}`], 25);
    assert.equal(manager[`schildAktivCar${survivor}`], true);
  });
}

test('eliminating one player cancels their effects without stopping the other player', () => {
  const scene = createScene();
  const manager = scene.ItemManager;
  manager.itemShrink(1);
  manager.itemShield(1);
  manager.activateMagnet(scene.car, 1);
  manager.itemShrink(2);
  manager.activateMagnet(scene.secondCar, 2);

  scene.gameOver(scene.car);

  assert.doesNotThrow(() => scene.time.fireAll());
  assert.equal(scene.car.magnetActive, false);
  assert.equal(scene.secondCar.magnetActive, false);
  assert.equal(manager.carshrinkP2, false);
  assert.equal(scene.secondCar.active, true);
});

test('a pending wall recovery cannot restart a destroyed car', () => {
  const scene = createScene();
  const car = scene.car;
  Car.prototype.bumpWall.call(car, 'left');
  scene.tweens.items[0].config.onComplete();

  scene.gameOver(car);

  assert.doesNotThrow(() => scene.time.fireAll());
});

test('eliminating a player removes only their power-up indicators', () => {
  const scene = createScene();
  scene.add = {
    image: () => new FakeDisplayObject(),
    graphics: () => new FakeDisplayObject(),
  };
  scene.hud = Object.assign(Object.create(HUD.prototype), {
    scene,
    scaleFactor: 1,
    activePowerupsP1: [],
    activePowerupsP2: [],
    greyOut: () => {},
    layoutPowerups: () => {},
  });
  scene.hud.showPowerupTimer('shrink', 10000, 0.1, 1);
  scene.hud.showPowerupTimer('shrink', 10000, 0.1, 2);
  const player1 = scene.hud.activePowerupsP1[0];
  const player2 = scene.hud.activePowerupsP2[0];

  scene.gameOver(scene.car);

  assert.equal(scene.hud.activePowerupsP1.length, 0);
  assert.equal(scene.hud.activePowerupsP2.length, 1);
  assert.equal(player1.icon.destroyed, true);
  assert.equal(player1.overlay.destroyed, true);
  assert.equal(player2.icon.destroyed, false);
  assert.equal(scene.tweens.items[0].stopped, true);
  assert.equal(scene.tweens.items[1].stopped, false);
});

test('refreshing a power-up stops the old indicator animation', () => {
  const scene = createScene();
  scene.add = {
    image: () => new FakeDisplayObject(),
    graphics: () => new FakeDisplayObject(),
  };
  scene.hud = Object.assign(Object.create(HUD.prototype), {
    scene,
    scaleFactor: 1,
    activePowerupsP1: [],
    activePowerupsP2: [],
    layoutPowerups: () => {},
  });
  scene.ItemManager.itemShrink(1);
  const oldIndicator = scene.hud.activePowerupsP1[0];
  const oldAnimation = scene.tweens.items[0];

  scene.ItemManager.itemShrink(1);

  assert.equal(scene.hud.activePowerupsP1.length, 1);
  assert.equal(oldIndicator.icon.destroyed, true);
  assert.equal(oldAnimation.stopped, true);
});

function createScene() {
  const scene = new GameScene();
  scene.isMultiplayer = true;
  scene.controls = [{}, {}];
  scene.car = createCar(scene);
  scene.secondCar = createCar(scene);
  scene.input = { keyboard: { addKey: () => ({}) } };
  scene.registry = { get: () => undefined };
  scene.sound = { play: () => {} };
  scene.roadObjects = [];
  scene.time = new FakeClock();
  scene.tweens = new FakeTweens();
  scene.hud = {
    activePowerupsP1: [],
    activePowerupsP2: [],
    showPowerupTimer: () => {},
    layoutPowerups: () => {},
    clearPowerups: () => {},
    greyOut: () => {},
  };
  scene.ItemManager = new ItemManager(scene);
  return scene;
}

function createCar(scene) {
  return {
    scene,
    active: true,
    dead: false,
    scale: 1,
    displayWidth: 100,
    displayHeight: 100,
    currentLane: 0,
    lanes: [100, 200, 300, 400],
    leftLimit: 50,
    rightLimit: 450,
    boundaryParticles: { emitting: false },
    setTexture() {
      assert.equal(this.active, true, 'cannot change the texture of a destroyed car');
      return this;
    },
    setDisplaySize() {
      return this;
    },
    setAngle() {
      assert.equal(this.active, true, 'cannot move a destroyed car');
      return this;
    },
    destroy() {
      this.active = false;
      this.scene = null;
    },
  };
}

class FakeClock {
  constructor() {
    this.items = [];
  }

  delayedCall(_delay, callback) {
    return this.addEvent({ callback });
  }

  addEvent({ callback }) {
    const event = {
      callback,
      removed: false,
      remove() {
        this.removed = true;
      },
    };
    this.items.push(event);
    return event;
  }

  fireAll() {
    for (const event of this.items) {
      if (!event.removed) event.callback();
    }
  }
}

class FakeTweens {
  constructor() {
    this.items = [];
  }

  add(config) {
    if (config.targets?.active === false) throw new Error('Tween targets a destroyed car');
    const tween = {
      config,
      stopped: false,
      stop() {
        this.stopped = true;
      },
    };
    this.items.push(tween);
    return tween;
  }

  getTweensOf(target) {
    return this.items.filter((tween) => tween.config.targets === target && !tween.stopped);
  }

  killTweensOf(target) {
    this.getTweensOf(target).forEach((tween) => tween.stop());
  }
}

class FakeDisplayObject {
  constructor() {
    this.destroyed = false;
  }
  setScale() {
    return this;
  }
  setDepth() {
    return this;
  }
  destroy() {
    this.destroyed = true;
  }
}
