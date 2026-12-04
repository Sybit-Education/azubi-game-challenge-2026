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

const WARNING_SECONDS_BY_TYPE = {
  ice: ICE_WARNING_SECONDS,
  item: MAX_PICKUP_WARNING_SECONDS,
  'enemy-car': HAZARD_WARNING_SECONDS,
  'random-obstacle': HAZARD_WARNING_SECONDS,
};

function getSpawnY(scene, type) {
  if (!scene.registry.get('accessibility enabled')) return -200;

  const warningSeconds = WARNING_SECONDS_BY_TYPE[type] ?? 0;
  if (warningSeconds === 0) return -200;

  // Extra lead time belongs to player 1; player 2 continues with normal spawns.
  const car = scene.car;
  if (!car || car.dead || !car.body) return -200;

  // Start farther ahead so the warning has time to finish before the object arrives.
  // Include the acceleration expected during the warning window, plus a size buffer.
  // Enemy cars drive with the traffic, so they close in slower (see EnemyCar.move).
  const baseSpeed = type === 'enemy-car' ? 400 : 700;
  const speed = Math.min(1600, baseSpeed + (scene.elapsedTime + warningSeconds * 1000) * 0.005);
  const pixelsPerSecond = speed * (scene.scale.height / 1200);
  return Math.min(-200, car.body.top - pixelsPerSecond * warningSeconds - 200);
}

function addPlayerCollider(scene, group, kind, callback, context = scene) {
  for (const car of [scene.car, scene.secondCar]) {
    if (!car || !car.active || car.dead) continue;

    const collider = scene.physics.add[kind](car, group, callback, undefined, context);
    const removeCollider = () => collider.destroy();
    car.once(Phaser.GameObjects.Events.DESTROY, removeCollider);
  }
}

function positionFree(scene, lane, spawnY) {
  const minimumDistance = 500;

  return scene.roadObjects.every((roadObject) => {
    if (!roadObject.active || roadObject.lane !== lane) return true;
    return Math.abs(roadObject.y - spawnY) >= minimumDistance;
  });
}

function getGroup(scene, type) {
  if (scene.roadObjectGroups[type]) return scene.roadObjectGroups[type];

  const definitions = {
    coin: [Coin, 'overlap', scene.collectCoin, scene],
    coinMultiplier: [CoinMultiplier, 'overlap', scene.ItemManager.multiplyCoins, scene.ItemManager],
    item: [Item, 'overlap', scene.collectItem, scene],
    extraLife: [ExtraLife, 'overlap', scene.collectExtraLife, scene],
    'enemy-car': [EnemyCar, 'collider', scene.ItemManager.lebenCheck, scene.ItemManager],
    ice: [Ice, 'overlap', scene.ItemManager.iceEffect, scene.ItemManager],
    oil: [Oil, 'overlap', scene.ItemManager.oilEffect, scene.ItemManager],
    'random-obstacle': [
      RandomObstacle,
      'collider',
      (car, obstacle) => hitRandomObstacle(scene, car, obstacle),
      scene,
    ],
  };
  const [classType, kind, callback, context] = definitions[type];
  const group = scene.physics.add.group({ classType });
  addPlayerCollider(scene, group, kind, callback, context);
  scene.roadObjectGroups[type] = group;
  return group;
}

export function createRoadObject(scene, type) {
  const laneCount = 4;
  const laneWidth = scene.track1.displayWidth / laneCount;
  const roadLeftEdge = scene.scale.width / 2 - scene.track1.displayWidth / 2;
  const lane = Phaser.Math.Between(0, laneCount - 1);
  const roadObjectX = roadLeftEdge + lane * laneWidth + laneWidth / 2;
  const spawnY = getSpawnY(scene, type);

  if (positionFree(scene, lane, spawnY)) {
    scene.roadObjects = scene.roadObjects.filter((object) => object.active);
    const roadObject = getGroup(scene, type).get(roadObjectX, spawnY);
    const reused = !roadObject.active;
    if (reused && (type === 'enemy-car' || type === 'random-obstacle')) {
      roadObject.randomizeTexture();
    }
    roadObject.lane = lane;
    roadObject.speed = undefined;
    roadObject.setActive(true);
    roadObject.setVisible(true);
    roadObject.body.enable = true;
    roadObject.body.reset(roadObjectX, spawnY);

    if (type === 'item') {
      roadObject.setScale(0.1);
    } else if (type === 'extraLife') {
      roadObject.setTexture('extraLife');
      roadObject.setScale(0.08);
    } else if (type === 'enemy-car') {
      roadObject.body.setSize(roadObject.width, roadObject.height);
      roadObject.body.setImmovable(true);
      roadObject.setDepth(9);
    } else if (type === 'random-obstacle') {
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

    scene.roadObjects.push(roadObject);
  }

  let delay;
  if (type === 'coin') {
    delay = Phaser.Math.Between(500, 2000);
  } else if (type === 'item') {
    delay = Phaser.Math.Between(5000, 10000);
  } else if (type === 'enemy-car') {
    delay = Phaser.Math.Between(1000, 2000);
  } else if (type === 'ice') {
    delay = Phaser.Math.Between(6000, 12000);
  } else if (type === 'oil') {
    delay = Phaser.Math.Between(6000, 12000);
  } else if (type === 'coinMultiplier') {
    delay = Phaser.Math.Between(10000, 20000);
  } else if (type === 'extraLife') {
    delay = Phaser.Math.Between(15000, 30000);
  } else if (type === 'random-obstacle') {
    delay = Phaser.Math.Between(1500, 9000);
  }

  scene.time.delayedCall(delay, () => createRoadObject(scene, type));
}
