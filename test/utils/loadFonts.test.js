import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGameFonts } from '../../src/utils/loadFonts.js';

test('rejects when a required local font has no matching face', async () => {
  for (const missing of ['Tiny5', 'Silkscreen']) {
    const fonts = fontSetWithout(missing);
    await assert.rejects(loadGameFonts(fonts), new RegExp(missing));
  }
});

test('propagates a font loading failure', async () => {
  const failure = new Error('font file unavailable');
  const fonts = { load: async () => Promise.reject(failure) };
  await assert.rejects(loadGameFonts(fonts), failure);
});

test('accepts both available local fonts', async () => {
  await assert.doesNotReject(loadGameFonts(fontSetWithout()));
});

function fontSetWithout(missing) {
  return {
    async load(specification) {
      const family = specification.slice('1em '.length);
      return family === missing ? [] : [{ family, status: 'loaded' }];
    },
  };
}
