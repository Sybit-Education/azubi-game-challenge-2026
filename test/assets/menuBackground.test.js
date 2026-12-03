import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { open } from 'node:fs/promises';
import test from 'node:test';

test('menu background fits a native 4K texture and the startup transfer budget', async () => {
  const image = await open(
    new URL('../../public/assets/images/homepage/default-homepage/background.png', import.meta.url),
    'r',
  );
  try {
    const header = Buffer.alloc(24);
    const { bytesRead } = await image.read(header, 0, header.length, 0);
    assert.equal(bytesRead, header.length, 'PNG file is incomplete; run git lfs pull');
    assert.deepEqual(
      header.subarray(0, 8),
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      'expected a PNG; run git lfs pull',
    );
    assert.deepEqual([header.readUInt32BE(16), header.readUInt32BE(20)], [3840, 2160]);
    assert.ok((await image.stat()).size < 11_250_000, 'menu background exceeds 11.25 MB');
  } finally {
    await image.close();
  }
});
