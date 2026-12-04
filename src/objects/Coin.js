import Collectable from './Collectable.js';
import { getHeightFactor } from '../settings/roadConstants.js';

export default class Coin extends Collectable {
  constructor(scene, x, y, lane) {
    super(scene, x, y, 'coin', lane, 50);

    this.setScale(2 * getHeightFactor(scene));
    this.body.setOffset(0, 5); //scale fix
  }
}
