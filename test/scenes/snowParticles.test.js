import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const phaser = `
  export default {
    Scene: class {},
    GameObjects: { Image: class {} },
    Physics: { Arcade: { Image: class {} } },
    Geom: { Rectangle: class {} },
    Input: { Keyboard: {} }
  };
`;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return { url: `data:text/javascript,${encodeURIComponent(phaser)}`, shortCircuit: true };
    }
    if (specifier.endsWith('InputManager.js')) {
      return { url: 'data:text/javascript,export default class {}', shortCircuit: true };
    }
    if (specifier.endsWith('?url')) {
      return { url: 'data:text/javascript,export default "audio"', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: GameScene } = await import('../../src/scenes/GameScene.js');
hooks.deregister();

test('snow emission keeps the estimated worst-case live particle count at most 200', () => {
  let config;
  const scene = {
    scale: { width: 1920 },
    add: {
      particles(_x, _y, _texture, options) {
        config = options;
        return { setDepth: () => ({}) };
      },
    },
  };

  GameScene.prototype.spawnSnow.call(scene);

  assert.ok(config.frequency > 0);
  assert.ok(Math.ceil(config.lifespan.max / config.frequency) <= 200);
});
