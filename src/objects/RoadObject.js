import Phaser from 'phaser';

import { ROAD_BASE_SPEED, getHeightFactor, getRoadSpeed } from '../settings/roadConstants.js';

// How far below the screen an object drives before it is removed.
const DESPAWN_BUFFER = 100;

export default class RoadObject extends Phaser.GameObjects.Image {
  constructor(scene, x, y, texture, lane) {
    super(scene, x, y, texture);

    this.gameScene = scene;
    this.lane = lane;
    this.baseSpeed = ROAD_BASE_SPEED;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5);
  }

  move(time, delta) {
    this.speed = getRoadSpeed(this.baseSpeed, time);

    const heightFactor = getHeightFactor(this.gameScene);
    this.y += (this.speed * heightFactor * delta) / 1000;

    const bottomLimit = this.gameScene.scale.height + this.displayHeight / 2 + DESPAWN_BUFFER;

    if (this.y >= bottomLimit) {
      this.destroy();
    }
  }
}
