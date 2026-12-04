import Phaser from 'phaser';

export default class RoadObject extends Phaser.GameObjects.Image {
  constructor(scene, x, y, texture, lane) {
    super(scene, x, y, texture);

    this.gameScene = scene;
    this.lane = lane;
    this.generation = 0;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5);
  }

  move(time, delta) {
    this.speed = Math.min(1600, 700 + time * 0.005);

    const heightFactor = this.gameScene.scale.height / 1200; // speeds are tuned for 1200px height
    this.y += (this.speed * heightFactor * delta) / 1000;

    const buffer = 100;

    const bottomLimit = this.gameScene.scale.height + this.displayHeight / 2 + buffer;

    if (this.y >= bottomLimit) {
      this.release();
    }
  }

  release() {
    this.generation++;
    this.gameScene.tweens.killTweensOf(this);
    this.flightTween?.stop();
    this.flightTween = null;
    this.gameScene.warnedIce?.get(this.gameScene.car)?.delete(this);
    this.gameScene.dangerAnnouncements?.advice.delete(this);
    const announcements = this.gameScene.itemAnnouncements;
    announcements?.announcedBoxes.delete(this);
    if (announcements?.currentBox === this) {
      this.gameScene.speech.cancel('item');
      announcements.currentBox = null;
    }
    this.body.enable = false;
    this.setActive(false);
    this.setVisible(false);
  }
}
