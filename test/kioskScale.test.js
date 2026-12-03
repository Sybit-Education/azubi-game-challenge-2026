import assert from 'node:assert/strict';
import test from 'node:test';
import { getScaleConfig } from '../src/kioskScale.js';

const scaleModes = { FIT: 'fit', RESIZE: 'resize', CENTER_BOTH: 'center' };

test('kiosk mode keeps a centered 16:9 game area when the display changes', () => {
  assert.deepEqual(getScaleConfig(scaleModes, '?kiosk=1'), {
    mode: 'fit',
    width: 1920,
    height: 1080,
    autoCenter: 'center',
  });
});

test('normal browsing and an explicitly disabled kiosk use the existing resize mode', () => {
  for (const search of ['', '?kiosk=0', '?other=1']) {
    assert.deepEqual(getScaleConfig(scaleModes, search), { mode: 'resize' });
  }
});
