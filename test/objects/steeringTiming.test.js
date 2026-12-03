import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const phaser = `
  export default {
    Physics: { Arcade: { Image: class {} } },
    Math: { Clamp: (value, min, max) => Math.min(max, Math.max(min, value)) }
  };
`;
const stubs = {
  'GameSceneWarnings.js':
    'export const updateIceWarning = () => {}; export const updateLaneDanger = () => {};',
  'safePlay.js': 'export const safePlay = () => {};',
  'buttonPrompts.js': 'export const updateButtonPromptPressed = () => {};',
  'EnemyCar.js': 'export default class EnemyCar {}',
};
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return { url: `data:text/javascript,${encodeURIComponent(phaser)}`, shortCircuit: true };
    }
    for (const [file, contents] of Object.entries(stubs)) {
      if (specifier.endsWith(file)) {
        return { url: `data:text/javascript,${encodeURIComponent(contents)}`, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});
const { default: Car } = await import('../../src/objects/Car.js');
const { updateGameScene } = await import('../../src/scenes/GameSceneFrame.js');
hooks.deregister();

const expectedCooldownMs = 300;
const roundingToleranceMs = 0.001;

for (const fps of [30, 60, 120]) {
  test(`held keyboard steering repeats after about ${expectedCooldownMs} ms at ${fps} FPS`, () => {
    const car = createCar();
    const delta = 1000 / fps;
    car.move({ right: true }, 0);
    assert.equal(car.currentLane, 2);

    let elapsed = 0;
    while (car.currentLane === 2 && elapsed < expectedCooldownMs + delta) {
      car.move({ right: true }, delta);
      elapsed += delta;
    }
    assert.equal(car.currentLane, 3);
    assert.ok(
      elapsed >= expectedCooldownMs - roundingToleranceMs &&
        elapsed <= expectedCooldownMs + delta + roundingToleranceMs,
    );
  });
}

test('a Joy-Con press during the cooldown waits, then moves once until released', () => {
  const car = createCar();
  car.move({ padSteerRight: true }, 0);
  assert.equal(car.currentLane, 2);
  car.move({}, 10);
  car.move({ padSteerRight: true }, 100);
  assert.equal(car.currentLane, 2);
  car.move({ padSteerRight: true }, 189);
  assert.equal(car.currentLane, 2);
  car.move({ padSteerRight: true }, 1);
  assert.equal(car.currentLane, 3);
  car.move({ padSteerRight: true }, 500);
  assert.equal(car.currentLane, 3);
});

test('the game loop passes elapsed time to both player cars', () => {
  const deltas = [];
  const car = () => ({
    dead: false,
    x: 50,
    leftLimit: 0,
    rightLimit: 100,
    body: { velocity: { x: 0 } },
    boundaryParticles: { emitting: false },
    move: (_controls, delta) => deltas.push(delta),
    update_boundary_particles: () => {},
    update_meters: () => {},
  });
  const scene = {
    car: car(),
    secondCar: car(),
    registry: { get: () => false },
    speech: { silence: () => {} },
    InputManager: { update: () => {}, getControlsP1: {}, getControlsP2: {} },
    ItemManager: { itemShop: () => {}, coinBudgetPlayer1: 0, coinBudgetPlayer2: 0 },
    getPlayerLane: () => 0,
    getCarsForAudio: () => [],
    getObstaclesForAudio: () => [],
    roadEdgeScrape: { stop: () => {} },
    physics: { overlap: () => false },
    roadObjects: [],
    carSensors: [],
    laneAnnouncements: { update: () => {} },
    itemAnnouncements: { update: () => {} },
    carPassBy: { update: () => {} },
    coinAnnouncements: { update: () => {} },
    track1: { move: () => {} },
    track2: { move: () => {} },
    walls: [],
    hud: { update: () => {} },
    coinText1: { setText: () => {} },
    coinText2: { setText: () => {} },
    elapsedTime: 0,
    isMultiplayer: true,
  };

  updateGameScene(scene, 25);
  assert.deepEqual(deltas, [25, 25]);
});

function createCar() {
  return Object.assign(Object.create(Car.prototype), {
    active: true,
    x: 500,
    y: 500,
    displayWidth: 100,
    displayHeight: 100,
    currentLane: 1,
    laneCooldown: 0,
    body: { velocity: { x: 0, y: 0 } },
    scene: {
      scale: { width: 1000, height: 1000 },
      track1: { displayWidth: 800 },
      time: { delayedCall: () => {} },
      tweens: { add: () => {} },
    },
    setVelocityX: () => {},
    setVelocityY: () => {},
    setLight: () => {},
    clearLight: () => {},
    setAngle: () => {},
  });
}
