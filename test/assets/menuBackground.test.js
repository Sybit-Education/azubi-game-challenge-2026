import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { open } from 'node:fs/promises';
import test from 'node:test';

function readWebpSize(header) {
  const chunk = header.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return [header.readUIntLE(24, 3) + 1, header.readUIntLE(27, 3) + 1];
  }
  if (chunk === 'VP8 ') {
    return [header.readUInt16LE(26) & 0x3fff, header.readUInt16LE(28) & 0x3fff];
  }
  if (chunk === 'VP8L') {
    const bits = header.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  throw new Error(`unknown WebP chunk ${chunk}`);
}

test('menu background fits a native 4K texture and the startup transfer budget', async () => {
  const image = await open(
    new URL(
      '../../public/assets/images/homepage/default-homepage/background.webp',
      import.meta.url,
    ),
    'r',
  );
  try {
    const header = Buffer.alloc(30);
    const { bytesRead } = await image.read(header, 0, header.length, 0);
    assert.equal(bytesRead, header.length, 'WebP file is incomplete; run git lfs pull');
    assert.equal(header.toString('ascii', 0, 4), 'RIFF', 'expected a WebP; run git lfs pull');
    assert.equal(header.toString('ascii', 8, 12), 'WEBP', 'expected a WebP; run git lfs pull');
    assert.deepEqual(readWebpSize(header), [3840, 2160]);
    assert.ok((await image.stat()).size < 1_500_000, 'menu background exceeds 1.5 MB');
  } finally {
    await image.close();
  }
});
