//hier kein phaser importieren solange es nicht genutzt wird!!! sonst tweaked lint

import RoadObject from './RoadObject.js';
import { getHeightFactor } from '../settings/roadConstants.js';

export default class Obstacle extends RoadObject {
  constructor(scene, x, y, texture, lane) {
    super(scene, x, y, texture, lane);

    this.setScale(0.66 * getHeightFactor(scene)); //scale fix
  }
}
