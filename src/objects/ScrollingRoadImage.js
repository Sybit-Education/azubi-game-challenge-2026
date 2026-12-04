import Phaser from 'phaser';

import { getHeightFactor } from '../settings/roadConstants.js';

// An image as high as the screen that scrolls down and then jumps back to the top.
// Two of them stacked on top of each other look like an endless road (see Track and Border).
export default class ScrollingRoadImage extends Phaser.GameObjects.Image {
  constructor(scene, x, y, texture) {
    super(scene, x, y, texture);

    scene.add.existing(this);
    this.speed = 5;
    this.setScale(scene.scale.height / this.height);
    this.setDepth(-1);
    this.setOrigin(0.5, 0);
  }

  move(delta) {
    if (!this.scene?.scale) {
      return;
    }

    const heightFactor = getHeightFactor(this.scene);
    this.y += (this.speed * heightFactor * delta) / 1000;

    if (this.y >= this.scene.scale.height) {
      this.y -= this.displayHeight * 2;
    }
  }
}
