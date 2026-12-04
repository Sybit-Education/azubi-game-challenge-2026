import Phaser from 'phaser';

import Coin from '../objects/Coin.js';
import CoinMultiplier from '../objects/CoinMultiplier.js';
import EnemyCar from '../objects/EnemyCar.js';
import ExtraLife from '../objects/ExtraLife.js';
import Ice from '../objects/Ice.js';
import Oil from '../objects/Oil.js';
import Item from '../objects/Item.js';
import RandomObstacle from '../objects/RandomObstacle.js';
import { hitRandomObstacle } from './GameSceneCollisions.js';
import {
  HAZARD_WARNING_SECONDS,
  ICE_WARNING_SECONDS,
  MAX_PICKUP_WARNING_SECONDS,
} from '../accessibility/warningTiming.js';
import {
  ENEMY_CAR_BASE_SPEED,
  LANE_COUNT,
  ROAD_BASE_SPEED,
  getHeightFactor,
  getRoadSpeed,
} from '../settings/roadConstants.js';

// Road objects appear this far above the screen.
const DEFAULT_SPAWN_Y = -200;
// Two objects in the same lane keep at least this distance.
const MINIMUM_SPAWN_DISTANCE = 500;

// Shortest and longest wait (milliseconds) until the next object of a type appears.
const SPAWN_DELAY_MS_BY_TYPE = {
  coin: { min: 500, max: 2000 },
  item: { min: 5000, max: 10000 },
  'enemy-car': { min: 1000, max: 2000 },
  ice: { min: 6000, max: 12000 },
  oil: { min: 6000, max: 12000 },
  coinMultiplier: { min: 10000, max: 20000 },
  extraLife: { min: 15000, max: 30000 },
  'random-obstacle': { min: 1500, max: 9000 },
};

const WARNING_SECONDS_BY_TYPE = {
  ice: ICE_WARNING_SECONDS,
  item: MAX_PICKUP_WARNING_SECONDS,
  'enemy-car': HAZARD_WARNING_SECONDS,
  'random-obstacle': HAZARD_WARNING_SECONDS,
};

function getSpawnY(scene, type) {
  if (!scene.registry.get('accessibility enabled')) return DEFAULT_SPAWN_Y;

  const warningSeconds = WARNING_SECONDS_BY_TYPE[type] ?? 0;
  if (warningSeconds === 0) return DEFAULT_SPAWN_Y;

  // Extra lead time belongs to player 1; player 2 continues with normal spawns.
  const car = scene.car;
  if (!car || car.dead || !car.body) return DEFAULT_SPAWN_Y;

  // Start farther ahead so the warning has time to finish before the object arrives.
  // Include the acceleration expected during the warning window, plus a size buffer.
  // Enemy cars drive with the traffic, so they close in slower (see EnemyCar.move).
  const baseSpeed = type === 'enemy-car' ? ENEMY_CAR_BASE_SPEED : ROAD_BASE_SPEED;
  const speed = getRoadSpeed(baseSpeed, scene.elapsedTime + warningSeconds * 1000);
  const pixelsPerSecond = speed * getHeightFactor(scene);
  return Math.min(DEFAULT_SPAWN_Y, car.body.top - pixelsPerSecond * warningSeconds - 200);
}

function addPlayerCollider(scene, roadObject, kind, callback, context = scene) {
  for (const car of [scene.car, scene.secondCar]) {
    if (!car || !car.active || car.dead) continue;

    const collider = scene.physics.add[kind](car, roadObject, callback, undefined, context);
    const removeCollider = () => {
      car.off(Phaser.GameObjects.Events.DESTROY, removeCollider);
      roadObject.off(Phaser.GameObjects.Events.DESTROY, removeCollider);
      collider.destroy();
    };
    car.once(Phaser.GameObjects.Events.DESTROY, removeCollider);
    roadObject.once(Phaser.GameObjects.Events.DESTROY, removeCollider);
  }
}

function positionFree(scene, lane, spawnY) {
  return scene.roadObjects.every((roadObject) => {
    if (roadObject.lane !== lane) return true;
    return Math.abs(roadObject.y - spawnY) >= MINIMUM_SPAWN_DISTANCE;
  });
}

// Random obstacles have their own hitbox size and position per picture (see RandomObstacle).
function setRandomObstacleHitbox(roadObject) {
  const { width: hitboxWidthScale, height: hitboxHeightScale } = roadObject.hitboxScale;
  const { x: hitboxOffsetX, y: hitboxOffsetY } = roadObject.hitboxOffset;
  roadObject.body.setSize(
    roadObject.width * hitboxWidthScale,
    roadObject.height * hitboxHeightScale,
  );
  roadObject.body.setImmovable(true);
  roadObject.body.setOffset(
    roadObject.body.offset.x + hitboxOffsetX,
    roadObject.body.offset.y + hitboxOffsetY,
  );
}

// Creates the object and connects it to the player cars.
function spawnRoadObject(scene, type, x, y, lane) {
  const items = scene.ItemManager;
  let roadObject;

  if (type === 'coin') {
    roadObject = new Coin(scene, x, y, lane);
    addPlayerCollider(scene, roadObject, 'overlap', scene.collectCoin);
  } else if (type === 'coinMultiplier') {
    roadObject = new CoinMultiplier(scene, x, y, lane);
    addPlayerCollider(scene, roadObject, 'overlap', items.multiplyCoins, items);
  } else if (type === 'item') {
    roadObject = new Item(scene, x, y, lane);
    roadObject.setScale(0.1);
    addPlayerCollider(scene, roadObject, 'overlap', scene.collectItem);
  } else if (type === 'extraLife') {
    roadObject = new ExtraLife(scene, x, y, lane);
    roadObject.setTexture('extraLife');
    roadObject.setScale(0.08);
    addPlayerCollider(scene, roadObject, 'overlap', scene.collectExtraLife);
  } else if (type === 'enemy-car') {
    roadObject = new EnemyCar(scene, x, y, lane);
    roadObject.body.setSize(roadObject.width, roadObject.height);
    roadObject.body.setImmovable(true);
    roadObject.setDepth(9);
    addPlayerCollider(scene, roadObject, 'collider', items.lebenCheck, items);
  } else if (type === 'ice') {
    roadObject = new Ice(scene, x, y, lane);
    addPlayerCollider(scene, roadObject, 'overlap', items.iceEffect, items);
  } else if (type === 'oil') {
    roadObject = new Oil(scene, x, y, lane);
    addPlayerCollider(scene, roadObject, 'overlap', items.oilEffect, items);
  } else if (type === 'random-obstacle') {
    roadObject = new RandomObstacle(scene, x, y, lane);
    setRandomObstacleHitbox(roadObject);
    addPlayerCollider(scene, roadObject, 'collider', (car, obstacle) =>
      hitRandomObstacle(scene, car, obstacle),
    );
  }

  return roadObject;
}

// Puts one object of this type on a random lane (if there is room) and plans the next one.
export function createRoadObject(scene, type) {
  const laneWidth = scene.track1.displayWidth / LANE_COUNT;
  const roadLeftEdge = scene.scale.width / 2 - scene.track1.displayWidth / 2;
  const lane = Phaser.Math.Between(0, LANE_COUNT - 1);
  const roadObjectX = roadLeftEdge + lane * laneWidth + laneWidth / 2;
  const spawnY = getSpawnY(scene, type);

  if (positionFree(scene, lane, spawnY)) {
    scene.roadObjects.push(spawnRoadObject(scene, type, roadObjectX, spawnY, lane));
  }

  const { min, max } = SPAWN_DELAY_MS_BY_TYPE[type];
  const delay = Phaser.Math.Between(min, max);

  scene.time.delayedCall(delay, () => createRoadObject(scene, type));
}
