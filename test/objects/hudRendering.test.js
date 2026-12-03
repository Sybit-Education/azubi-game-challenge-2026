import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const phaser = `
  export default {
    Math: { Linear: (from, to, amount) => from + (to - from) * amount },
    Physics: { Arcade: { Image: class {} } },
    TintModes: { FILL: 1 }
  };
`;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return { url: `data:text/javascript,${encodeURIComponent(phaser)}`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: HUD } = await import('../../src/objects/HUD.js');
const { default: Car } = await import('../../src/objects/Car.js');
hooks.deregister();

for (const multiplayer of [false, true]) {
  test(`static HUD frames are reused during ${multiplayer ? 'two-player' : 'single-player'} updates`, () => {
    const scene = createScene();
    const player1 = createCar(1230, 50);
    const player2 = multiplayer ? createCar(450, 25) : null;
    const hud = new HUD(scene, player1, player2);

    hud.update();
    const clears = [hud.statsFrame.clears, hud.statsFrame2.clears];
    const fontSizes = [hud.distanceText, hud.scoreText, hud.distanceText2, hud.scoreText2]
      .filter(Boolean)
      .map((text) => text.fontSizeUpdates);

    player1.meters = 1240;
    player1.score = 100;
    if (player2) player2.score = 75;
    hud.update();

    assert.deepEqual([hud.statsFrame.clears, hud.statsFrame2.clears], clears);
    assert.deepEqual(
      [hud.distanceText, hud.scoreText, hud.distanceText2, hud.scoreText2]
        .filter(Boolean)
        .map((text) => text.fontSizeUpdates),
      fontSizes,
    );
    assert.deepEqual(hud.statsFrame.rectangles, [
      ['fill', 0, 0, 200, 50],
      ['stroke', 0, 0, 200, 50],
    ]);
    assert.equal(hud.distanceText.text, `${multiplayer ? 'P1 ' : ''}Distance: 1.24 km`);
    assert.equal(hud.scoreText.text, `${multiplayer ? 'P1 ' : ''}Score: 100`);
    assert.deepEqual([hud.death.x, hud.death.y], [100, 25]);

    if (player2) {
      assert.deepEqual(hud.statsFrame2.rectangles, [
        ['fill', 1720, 0, 200, 50],
        ['stroke', 1720, 0, 200, 50],
      ]);
      assert.equal(hud.scoreText2.text, 'P2 Score: 75');
      assert.deepEqual([hud.death2.x, hud.death2.y], [1820, 25]);
    }
  });
}

test('player 2 death indicator follows viewport width without redrawing the frames', () => {
  const scene = createScene();
  const hud = new HUD(scene, createCar(1230, 50), createCar(450, 25));
  const clears = [hud.statsFrame.clears, hud.statsFrame2.clears];

  scene.scale.width = 1280;
  hud.update();

  assert.deepEqual([hud.death2.x, hud.death2.y], [1180, 25]);
  assert.deepEqual([hud.statsFrame.clears, hud.statsFrame2.clears], clears);
});

function createCar(meters, score) {
  return {
    meters,
    score,
    dead: false,
    body: { velocity: { y: 0 } },
    calculate_km: Car.prototype.calculate_km,
  };
}

function createScene() {
  return {
    scale: { width: 1920, height: 1080 },
    track1: { speed: 700 },
    add: {
      graphics: () => new FakeGraphics(),
      text: (x, y, text) => new FakeObject(x, y, text),
      image: (x, y, texture) => new FakeObject(x, y, '', texture),
    },
  };
}

class FakeObject {
  constructor(x, y, text = '', texture = '') {
    this.x = x;
    this.y = y;
    this.text = text;
    this.width = texture === 'stats-background' ? 400 : 160;
    this.height = texture === 'stats-background' ? 100 : 80;
    this.displayWidth = this.width;
    this.displayHeight = this.height;
    this.fontSizeUpdates = 0;
  }

  setOrigin() {
    return this;
  }
  setDepth() {
    return this;
  }
  setText(text) {
    this.text = text;
    return this;
  }
  setColor() {
    return this;
  }
  setStroke() {
    return this;
  }
  setRotation() {
    return this;
  }
  setAlpha() {
    return this;
  }
  setVisible() {
    return this;
  }
  setFlipX() {
    return this;
  }
  setTint() {
    return this;
  }
  setTintMode() {
    return this;
  }
  setAngle() {
    return this;
  }
  setScale(scale) {
    this.displayWidth = this.width * scale;
    this.displayHeight = this.height * scale;
    return this;
  }
  setPosition(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }
  setFontSize() {
    this.fontSizeUpdates++;
    return this;
  }
}

class FakeGraphics {
  constructor() {
    this.clears = 0;
    this.rectangles = [];
  }

  clear() {
    this.clears++;
    this.rectangles = [];
    return this;
  }
  setDepth() {
    return this;
  }
  fillStyle() {
    return this;
  }
  lineStyle() {
    return this;
  }
  fillRect(...values) {
    this.rectangles.push(['fill', ...values]);
    return this;
  }
  strokeRect(...values) {
    this.rectangles.push(['stroke', ...values]);
    return this;
  }
}
