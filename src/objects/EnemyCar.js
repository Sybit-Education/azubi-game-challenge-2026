import Phaser from 'phaser';

import Obstacle from './Obstacle.js';
import { ENEMY_CAR_BASE_SPEED } from '../settings/roadConstants.js';

export default class EnemyCar extends Obstacle {
  constructor(scene, x, y, lane) {
    const randomInt = Phaser.Math.Between(1, 3);
    const texture = `enemy-car${randomInt}`;

    super(scene, x, y, texture, lane);

    // RoadObject.move uses this, so enemy cars come closer more slowly than the road.
    this.baseSpeed = ENEMY_CAR_BASE_SPEED;
  }
}
