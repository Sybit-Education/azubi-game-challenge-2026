import assert from 'node:assert/strict';
import test from 'node:test';
import { beepDirection } from '../../audio/CarSensor.js';

// A car with a 100 × 200 body centred on (x, y); y grows downward like in Phaser
function car(x, y) {
  return { body: { left: x - 50, right: x + 50, top: y - 100, bottom: y + 100 } };
}

const player = car(500, 800);

test('a car straight ahead beeps in both ears', () => {
  assert.deepEqual(beepDirection(player, car(500, 300)), { pan: 0, behind: false });
});

test('a car ahead that only partly overlaps your lane still beeps in both ears', () => {
  assert.equal(beepDirection(player, car(560, 300)).pan, 0);
  assert.equal(beepDirection(player, car(440, 300)).pan, 0);
});

test('a car on the left beeps only in the left ear', () => {
  assert.equal(beepDirection(player, car(300, 300)).pan, -1);
  assert.equal(beepDirection(player, car(300, 800)).pan, -1);
});

test('a car on the right beeps only in the right ear', () => {
  assert.equal(beepDirection(player, car(700, 300)).pan, 1);
  assert.equal(beepDirection(player, car(700, 800)).pan, 1);
});

test('a car below the player counts as behind', () => {
  assert.deepEqual(beepDirection(player, car(500, 1100)), { pan: 0, behind: true });
  assert.equal(beepDirection(player, car(700, 1100)).behind, true);
  // Side by side is not behind
  assert.equal(beepDirection(player, car(700, 850)).behind, false);
});
