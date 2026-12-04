import Phaser from 'phaser';

import EnemyCar from '../objects/EnemyCar.js';
import Ice from '../objects/Ice.js';
import Oil from '../objects/Oil.js';
import RandomObstacle from '../objects/RandomObstacle.js';
import { LANE_COUNT, getHeightFactor } from '../settings/roadConstants.js';
import { ICE_WARNING_SECONDS } from '../accessibility/warningTiming.js';

// Cars and obstacles that end the race when player 1 touches them.
export function isHazard(object) {
  const isObstacle = object instanceof EnemyCar || object instanceof RandomObstacle;
  // Ducks and gnomes just fly away when they are hit (see ItemManager.lebenCheck).
  const harmless = object.isDuck || object.isGnome;
  return object.active && isObstacle && !harmless && Boolean(object.body?.enable);
}

function getObstaclesAhead(scene, car, lane) {
  return scene.roadObjects.filter(
    (object) => isHazard(object) && object.lane === lane && object.body.bottom <= car.body.top,
  );
}

// Seconds until `obstacle` reaches the car. The result is not a finite number when it
// never does (the car is as fast as the obstacle, or the speed is not known yet).
export function getTimeUntilObstacle(scene, car, obstacle) {
  if (!Number.isFinite(obstacle.speed)) return Infinity;

  const distance = car.body.top - obstacle.body.bottom;
  const heightFactor = getHeightFactor(scene);
  const obstacleSpeed = obstacle.speed * heightFactor;
  const closingSpeed = obstacleSpeed - car.body.velocity.y;

  if (closingSpeed <= 0) return Infinity;
  return Math.max(0, distance) / closingSpeed;
}

function getSoonestObstacleAhead(scene, car, lane) {
  const obstacles = getObstaclesAhead(scene, car, lane);
  let soonest = null;

  for (const obstacle of obstacles) {
    const seconds = getTimeUntilObstacle(scene, car, obstacle);
    if (!Number.isFinite(seconds)) continue;
    if (soonest === null || seconds < soonest.seconds) soonest = { obstacle, seconds };
  }

  return soonest;
}

// For every lane: a list of blocks { obstacle, start, end }.
// start and end are seconds from now (negative: in the past). From `start` to `end` the
// obstacle is beside the car, so the lane is blocked for the car.
// Ice and oil in the other lanes count too, so no advice sends the player onto them.
export function getLaneBlocks(scene, car) {
  const blocks = [];
  for (let lane = 0; lane < LANE_COUNT; lane++) blocks.push([]);

  const heightFactor = getHeightFactor(scene);
  // Braking only lasts until the car is at the bottom of the screen. Counting on it would
  // make everything look further away than it is, so only accelerating is included.
  const carSpeed = Math.min(car.body.velocity.y, 0);

  for (const object of scene.roadObjects) {
    const isSlippery = object instanceof Ice || object instanceof Oil;
    if (isSlippery && object.lane === car.currentLane) continue;
    if (!isSlippery && !isHazard(object)) continue;
    // speed is set with the first move()
    if (!object.active || !object.body?.enable || !Number.isFinite(object.speed)) continue;

    const closingSpeed = object.speed * heightFactor - carSpeed;
    blocks[object.lane].push({
      obstacle: object,
      start: (car.body.top - object.body.bottom) / closingSpeed,
      end: (car.body.bottom - object.body.top) / closingSpeed,
    });
  }

  return blocks;
}

export function updateLaneDanger(scene) {
  scene.currentLaneDanger = null;
  if (scene.car.dead) return;

  const lane = scene.getPlayerLane(scene.car);
  const soonest = getSoonestObstacleAhead(scene, scene.car, lane);
  if (soonest && soonest.seconds <= 4) {
    scene.currentLaneDanger = { ...soonest, lane };
  }
}

export function updateIceWarning(scene) {
  const car = scene.car;
  if (
    !scene.registry.get('accessibility enabled') ||
    !car ||
    !car.active ||
    car.dead ||
    !car.body?.enable
  ) {
    if (scene.iceWarning.isPlaying) scene.iceWarning.stop();
    return;
  }

  // Keep spoken warnings from overlapping; retry pending warnings next frame.
  if (scene.sound.locked || scene.iceWarning.isPlaying) return;

  let nextWarning = null;
  let warned = scene.warnedIce.get(car);
  if (!warned) {
    warned = new WeakSet();
    scene.warnedIce.set(car, warned);
  }

  const lane = scene.getPlayerLane(car);
  for (const ice of scene.roadObjects) {
    if (!(ice instanceof Ice) || !ice.active || !ice.body?.enable) continue;
    if (ice.lane !== lane || warned.has(ice)) continue;
    if (ice.body.bottom > car.body.top) continue;

    const seconds = getTimeUntilObstacle(scene, car, ice);
    if (!Number.isFinite(seconds) || seconds > ICE_WARNING_SECONDS) continue;
    if (nextWarning === null || seconds < nextWarning.seconds) {
      nextWarning = { car, ice, seconds, warned };
    }
  }

  if (nextWarning === null) return;

  const pan = Phaser.Math.Clamp(
    (nextWarning.ice.x - nextWarning.car.x) / (scene.track1.displayWidth / 2),
    -1,
    1,
  );

  if (scene.iceWarning.play({ pan })) {
    // Mark only successful playback, once per ice patch and player.
    nextWarning.warned.add(nextWarning.ice);
  }
}
