import Item from '../objects/Item.js';
import { getPickupWarningSeconds } from './warningTiming.js';
import { getTimeUntilObstacle } from '../scenes/GameSceneWarnings.js';

export default class ItemAnnouncements {
  constructor(scene) {
    this.scene = scene;
    this.announcedBoxes = new WeakSet();
    this.currentBox = null;
  }

  isBoxAhead(box) {
    const car = this.scene.car;
    if (car.dead || !car.body) return false;

    return Boolean(
      box instanceof Item &&
      box.active &&
      box.body?.enable &&
      box.body.bottom <= car.body.top &&
      this.scene.roadObjects.includes(box),
    );
  }

  getMysteryBoxesAhead() {
    return this.scene.roadObjects.filter((object) => this.isBoxAhead(object));
  }

  // Seconds until the box reaches the car. Not a finite number if it never does.
  getTimeUntilBox(box) {
    return getTimeUntilObstacle(this.scene, this.scene.car, box);
  }

  getNextMysteryBox() {
    const boxes = this.getMysteryBoxesAhead();
    let next = null;

    for (const box of boxes) {
      if (this.announcedBoxes.has(box)) continue;
      const seconds = this.getTimeUntilBox(box);

      if (!Number.isFinite(seconds)) continue;

      if (next === null || seconds < next.seconds) {
        next = { box, seconds };
      }
    }

    return next;
  }

  update() {
    const scene = this.scene;

    if (
      !scene.registry.get('accessibility enabled') ||
      scene.car.dead ||
      !scene.car.body ||
      scene.sound.locked ||
      !scene.speech.available
    ) {
      scene.speech.cancel('item');
      this.currentBox = null;
      return;
    }

    // Check the player first: destroying a car also removes its physics body.
    if (this.currentBox && !this.isBoxAhead(this.currentBox)) {
      scene.speech.cancel('item');
      this.currentBox = null;
    }

    const next = this.getNextMysteryBox();

    if (!next || next.seconds > getPickupWarningSeconds(next.box.speed)) return;

    if (scene.currentLaneDanger || scene.iceWarning.isPlaying || scene.speech.current) {
      return;
    }

    const laneNumber = next.box.lane + 1;

    this.currentBox = next.box;
    scene.speech.speak(`Mystery box, lane ${laneNumber}`, {
      key: 'item',
      // GameSpeech rechecks this before resuming an interrupted announcement.
      isValid: () =>
        scene.registry.get('accessibility enabled') && !scene.car.dead && this.isBoxAhead(next.box),
    });

    this.announcedBoxes.add(next.box);
  }
}
