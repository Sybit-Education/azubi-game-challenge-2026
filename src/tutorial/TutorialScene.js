import Phaser from 'phaser';
import HUD from '../objects/HUD.js';
import Nametag from '../objects/Nametag.js';
import Track from '../objects/Track.js';
import Border from '../objects/Wall.js';
import { addShopPrompts, preloadButtonPrompts } from '../objects/buttonPrompts.js';
import { preloadGameplaySounds } from '../../audio/sounds.js';
import { safePlay } from '../../audio/safePlay.js';

// Practice track for the How To Play dialog: the real track, car, HUD and hotbar, but
// no physics, no spawning and no game over. Tutorial.js drives it via setStep / move / buy
// and gets feedback through `onPracticeEvent(type, data)`.

const LANE_COUNT = 4;
const SCROLL_FACTOR = 0.35; // road scrolls at 35 % of the starting race speed
const OBJECT_SPEED = 360; // px/s at 1200 px height
const LANE_CHANGE_MS = 300;
const WALL_LOCK_MS = 400;
const SLIDE_LOCK_MS = 1500;
const DUCK_SOUND_DURATION = 0.8;
const SHOP = [
  { slot: 1, name: 'Schild', cost: 35 },
  { slot: 2, name: 'Schrumpfen', cost: 25 },
  { slot: 3, name: 'Extraleben', cost: 40 },
];
const ITEM_EFFECTS = ['shield', 'shrink', 'grow', 'magnet', 'nausea'];

const IMAGES = {
  car: 'entities/player-skins/player-sprites/sybit-kart-player-1.png',
  car2: 'entities/player-skins/player-sprites/sybit-kart-player-2.png',
  'winter-car': 'entities/player-skins/player-sprites/winter-car-P1.png',
  'winter-car2': 'entities/player-skins/player-sprites/winter-car-P2.png',
  carShield: 'entities/player-skins/player-states/sybit-kart-player-1-shield.png',
  carShield2: 'entities/player-skins/player-states/sybit-player-2-shield.png',
  carShieldChristmas: 'entities/player-skins/player-states/winter-car-P1-shield.png',
  carShieldChristmas2: 'entities/player-skins/player-states/winter-car-P2-shield.png',
  blinkLeft: 'entities/player-skins/player-states/sybit-kart-player-1-blink-left.png',
  blinkRight: 'entities/player-skins/player-states/sybit-kart-player-1-blink-right.png',
  blinkLeft2: 'entities/player-skins/player-states/sybit-player-2-blink-left.png',
  blinkRight2: 'entities/player-skins/player-states/sybit-player-2-blink-right.png',
  brakeLights: 'entities/player-skins/player-states/sybit-player-1-brakelights.png',
  brakeLights2: 'entities/player-skins/player-states/sybit-player-2-brakelights.png',
  winterBlinkLeft: 'entities/player-skins/player-states/winter-car-P1-blink-left.png',
  winterBlinkRight: 'entities/player-skins/player-states/winter-car-P1-blink-right.png',
  winterBrakeLights: 'entities/player-skins/player-states/winter-car-P1-brakelights.png',
  winterBlinkLeft2: 'entities/player-skins/player-states/winter-car-P2-blink-left.png',
  winterBlinkRight2: 'entities/player-skins/player-states/winter-car-P2-blink-right.png',
  winterBrakeLights2: 'entities/player-skins/player-states/winter-car-P2-brakelights.png',
  'p1-nametag-arrow': 'entities/player-nametags/p1-nametag-arrow.png',
  'p2-nametag-arrow': 'entities/player-nametags/p2-nametag-arrow.png',
  background: 'map-skins/background-sybit-city.png',
  'background-winter': 'map-skins/background-winter-map.png',
  track: 'race-track-assets/road.png',
  border: 'race-track-assets/border.png',
  hotbar: 'race-track-assets/hotbar.png',
  'hotbar-coin': 'race-track-assets/hotbar-coin.png',
  'enemy-car1': 'entities/obstacles/enemy-car-1.png',
  coin: 'entities/coin.png',
  coinMultiplier: 'entities/coin-multiplier.webp',
  item: 'entities/mystery-box.webp',
  extraLife: 'entities/extra-life.webp',
  'oil-obstacle': 'entities/obstacles/oil-obstacle.png',
  'ice-obstacle': 'entities/obstacles/ice-obstacle.png',
  'random-object2': 'entities/obstacles/random-object-2.png',
  'random-object6': 'entities/obstacles/random-object-6.png',
  shield: 'hud-icons/shield.webp',
  shrink: 'hud-icons/shrink.png',
  grow: 'hud-icons/grow.webp',
  magnet: 'hud-icons/magnet.png',
  'stats-background': 'hud-icons/stats-background.png',
  speedometer: 'hud-icons/speedometer.png',
  'speedometer-pointer': 'hud-icons/speedometer-pointer.png',
};

const POWERUP_SCALES = { shield: 0.16, shrink: 0.1, grow: 0.16, magnet: 0.2, coinMultiplier: 0.12 };

export default class TutorialScene extends Phaser.Scene {
  constructor() {
    super('TutorialScene');
  }

  init(data) {
    this.onPracticeEvent = data?.onPracticeEvent ?? (() => {});
    this.christmas = this.registry.get('gameMode') === 'christmas';
  }

  preload() {
    // GameScene uses the same keys; textures stay cached after the first load.
    for (const [key, path] of Object.entries(IMAGES)) {
      if (!this.textures.exists(key)) this.load.image(key, `assets/images/${path}`);
    }
    preloadButtonPrompts(this);
    preloadGameplaySounds(this);
  }

  create() {
    const { width, height } = this.scale;
    this.scaleFactor = Math.min(width / 1920, height / 1080);
    this.heightFactor = height / 1200;
    this.objects = [];
    this.coins = 0;
    this.stepId = null;

    this.add
      .image(0, 0, this.christmas ? 'background-winter' : 'background')
      .setOrigin(0, 0)
      .setDisplaySize(width, height)
      .setDepth(-10);
    this.track1 = new Track(this, width / 2, 0);
    this.track2 = new Track(this, width / 2, -height);
    // HUD's speedometer reads the race speed; 700 is the starting speed.
    this.track1.speed = 700;
    this.track2.speed = 700;
    this.walls = [0, -height].flatMap((y) => {
      const left = new Border(this, 0, y);
      const right = new Border(this, 0, y).setFlipX(true);
      const half = this.track1.displayWidth / 2 + left.displayWidth / 2;
      left.x = width / 2 - half;
      right.x = width / 2 + half;
      left.speed = right.speed = 700;
      return [left, right];
    });
    this.roadLeft = width / 2 - this.track1.displayWidth / 2;
    this.laneWidth = this.track1.displayWidth / LANE_COUNT;

    this.car = this.createCar(1, 1);
    this.car2 = this.createCar(2, 2).setVisible(false).setActive(false);
    this.nametags = [new Nametag(this, this.car, 1), new Nametag(this, this.car2, 2)];

    this.hud = new HUD(this, this.car);
    this.hotbar = this.add
      .image(
        this.hud.statsBackground.x * this.scaleFactor,
        this.hud.statsBackground.displayHeight + 30 * this.scaleFactor,
        'hotbar',
      )
      .setOrigin(0, 0)
      .setDepth(1000)
      .setScale(0.5 * this.scaleFactor);
    this.shopPrompts = addShopPrompts(this, this.hotbar);
    this.hotbarCoin = this.add
      .image(this.hotbar.displayWidth * 1.1, this.hotbar.y * 1.1, 'hotbar-coin')
      .setScale(0.7 * this.scaleFactor)
      .setOrigin(0, 0)
      .setDepth(1000);
    this.coinText = this.add
      .text(this.hotbarCoin.x * 1.33, this.hotbarCoin.y, '0', {
        fontSize: `${50 * this.scaleFactor}px`,
        color: '#ffffff',
        fontFamily: 'Silkscreen',
        stroke: '#000000',
        strokeThickness: 2,
      })
      .setOrigin(0, 0)
      .setDepth(1000);
    this.hudArea = this.add
      .zone(0, 0, this.hud.statsBackground.displayWidth, this.hotbar.y + this.hotbar.displayHeight)
      .setOrigin(0, 0);

    this.game.events.emit('tutorial-ready', this);
  }

  createCar(player, lane) {
    const suffix = player === 2 ? '2' : '';
    const texture = `${this.christmas ? 'winter-car' : 'car'}${suffix}`;
    const car = this.add
      .image(this.laneX(lane), this.scale.height / 1.25, texture)
      .setScale(0.66 * this.heightFactor)
      .setDepth(10);
    Object.assign(car, {
      player,
      lane,
      baseTexture: texture,
      normalScale: car.scale,
      score: 0,
      km: 0,
      dead: false,
      lockedUntil: 0,
      shieldUntil: 0,
      extraLife: false,
      calculate_km() {
        return this.km;
      },
    });
    return car;
  }

  laneX(lane) {
    return this.roadLeft + (lane + 0.5) * this.laneWidth;
  }

  textureKey(car, state) {
    const suffix = car.player === 2 ? '2' : '';
    if (state === 'shield')
      return `${this.christmas ? 'carShieldChristmas' : 'carShield'}${suffix}`;
    const name = { left: 'BlinkLeft', right: 'BlinkRight', brake: 'BrakeLights' }[state];
    return this.christmas
      ? `winter${name}${suffix}`
      : `${name[0].toLowerCase()}${name.slice(1)}${suffix}`;
  }

  setCarState(car, state, duration) {
    const key = this.textureKey(car, state);
    if (!this.textures.exists(key) || this.time.now < car.shieldUntil) return;
    car.setTexture(key);
    car.stateTimer?.remove();
    car.stateTimer = this.time.delayedCall(duration, () => this.restoreTexture(car));
  }

  restoreTexture(car) {
    if (this.time.now < car.shieldUntil) car.setTexture(this.textureKey(car, 'shield'));
    else car.setTexture(car.baseTexture);
  }

  get tutorialTargets() {
    const first = (kind) => this.objects.find((object) => object.kind === kind)?.sprite;
    return {
      car: this.car,
      car2: this.car2,
      coin: first('coin'),
      enemy: first('enemy'),
      item: first('item'),
      hotbar: this.hotbar,
      hud: this.hudArea,
    };
  }

  setStep(step) {
    this.stepId = step.id;
    for (const object of this.objects) object.sprite.destroy();
    this.objects = [];
    const freeLane = () => (this.car.lane >= 2 ? this.car.lane - 1 : this.car.lane + 1);
    if (step.practice === 'coin') this.spawn('coin', freeLane(), 0.25);
    if (step.practice === 'obstacle') this.spawn('enemy', this.car.lane, 0.1);
    if (step.practice === 'item') this.spawn('item', freeLane(), 0.25);
    if (step.practice === 'shop') this.setCoins(Math.max(this.coins, 100));
    if (step.id === 'extras') {
      this.spawn('extraLife', 0, 0.15);
      this.spawn('coinMultiplier', 1, 0.3);
      this.spawn(this.christmas ? 'ice' : 'oil', 2, 0.05);
      this.spawn('critter', 3, 0.2);
    }
    const multiplayer = step.id === 'multiplayer';
    this.car2.setVisible(multiplayer).setActive(multiplayer);
    if (multiplayer && this.car2.lane === this.car.lane) {
      this.car2.lane = this.car.lane >= 2 ? this.car.lane - 1 : this.car.lane + 1;
      this.car2.x = this.laneX(this.car2.lane);
    }
  }

  spawn(kind, lane, yShare) {
    // Same scales as GameSceneRoadObjects / the road object classes
    const textures = {
      coin: ['coin', 2 * this.heightFactor],
      enemy: ['enemy-car1', 0.66 * this.heightFactor],
      item: ['item', 0.4],
      extraLife: ['extraLife', 0.32],
      coinMultiplier: ['coinMultiplier', 0.3],
      oil: ['oil-obstacle', 0.27],
      ice: ['ice-obstacle', 0.4],
      critter: this.christmas
        ? ['random-object6', 2.2 * this.scaleFactor]
        : ['random-object2', this.scale.height / 10000],
    };
    const [texture, scale] = textures[kind];
    const sprite = this.add
      .image(this.laneX(lane), this.scale.height * yShare, texture)
      .setScale(scale)
      .setDepth(kind === 'oil' || kind === 'ice' ? 5 : 9);
    const object = { kind, lane, sprite, startY: sprite.y };
    this.objects.push(object);
    return object;
  }

  setCoins(coins) {
    this.coins = coins;
    this.coinText.setText(String(coins));
  }

  move(direction, player = 1) {
    const car = player === 2 ? this.car2 : this.car;
    if (!car.active || this.time.now < car.lockedUntil) return;
    if (direction === 'left' || direction === 'right') {
      const step = direction === 'left' ? -1 : 1;
      const lane = car.lane + step;
      if (lane < 0 || lane >= LANE_COUNT) {
        this.bumpWall(car, step);
        return;
      }
      car.lane = lane;
      car.lockedUntil = this.time.now + LANE_CHANGE_MS;
      this.setCarState(car, direction, LANE_CHANGE_MS);
      this.tweens.add({ targets: car, x: this.laneX(lane), duration: LANE_CHANGE_MS });
    } else {
      const { height } = this.scale;
      const dy = (direction === 'up' ? -0.12 : 0.12) * height;
      const y = Phaser.Math.Clamp(car.y + dy, height * 0.45, height / 1.25);
      if (direction === 'down') this.setCarState(car, 'brake', 400);
      this.tweens.add({ targets: car, y, duration: 250, ease: 'Sine.easeOut' });
    }
    this.onPracticeEvent('move', { direction, player });
  }

  bumpWall(car, step) {
    car.lockedUntil = this.time.now + WALL_LOCK_MS;
    safePlay(this, 'road-edge-hit', { volume: 0.4 });
    this.tweens.add({
      targets: car,
      x: car.x + step * this.laneWidth * 0.12,
      duration: 80,
      yoyo: true,
    });
    this.onPracticeEvent('wall', { player: car.player });
  }

  buy(slot) {
    const item = SHOP.find((entry) => entry.slot === slot);
    if (!item) return;
    if (slot === 3 && this.car.extraLife) {
      this.onPracticeEvent('buy-denied', { item, reason: 'extra-life' });
      return;
    }
    if (this.coins < item.cost) {
      this.onPracticeEvent('buy-denied', { item, reason: 'coins' });
      return;
    }
    this.setCoins(this.coins - item.cost);
    if (slot === 1) this.applyEffect(this.car, 'shield');
    if (slot === 2) this.applyEffect(this.car, 'shrink');
    if (slot === 3) this.giveExtraLife(this.car);
    this.onPracticeEvent('buy', { item, coins: this.coins });
  }

  giveExtraLife(car) {
    car.extraLife = true;
    safePlay(this, 'collect-extra-life', { volume: 0.5 });
    this.hud.displayExtraLife(1);
  }

  applyEffect(car, effect) {
    if (effect === 'shield') {
      car.shieldUntil = this.time.now + 8000;
      car.setTexture(this.textureKey(car, 'shield'));
      safePlay(this, 'shield-collected', { volume: 0.5 });
      this.time.delayedCall(8000, () => this.restoreTexture(car));
      this.hud.showPowerupTimer('shield', 8000, POWERUP_SCALES.shield);
    } else if (effect === 'shrink' || effect === 'grow') {
      const factor = effect === 'shrink' ? 0.6 : 1.4;
      safePlay(this, 'change-size', { volume: 0.5 });
      this.tweens.add({ targets: car, scale: car.normalScale * factor, duration: 300 });
      this.time.delayedCall(10000, () => {
        this.tweens.add({ targets: car, scale: car.normalScale, duration: 300 });
      });
      this.hud.showPowerupTimer(effect, 10000, POWERUP_SCALES[effect]);
    } else if (effect === 'magnet') {
      safePlay(this, 'collect-magnet', { volume: 0.5 });
      this.hud.showPowerupTimer('magnet', 10000, POWERUP_SCALES.magnet);
    } else if (effect === 'nausea') {
      const camera = this.cameras.main;
      this.tweens.add({
        targets: camera,
        rotation: 0.05,
        zoom: 1.1,
        duration: 500,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.easeInOut',
        onComplete: () => camera.setRotation(0).setZoom(1),
      });
    }
  }

  overlaps(a, b) {
    const boundsA = a.getBounds();
    const boundsB = b.getBounds();
    Phaser.Geom.Rectangle.Inflate(boundsA, -boundsA.width * 0.15, -boundsA.height * 0.15);
    return Phaser.Geom.Intersects.RectangleToRectangle(boundsA, boundsB);
  }

  update(_, delta) {
    const scrollDelta = delta * SCROLL_FACTOR;
    for (const image of [this.track1, this.track2, ...this.walls]) image.move(scrollDelta);
    for (const car of [this.car, this.car2]) {
      if (car.active) car.km += (delta / 1000) * 0.02;
    }
    this.hud.update();

    const speed = (OBJECT_SPEED * this.heightFactor * delta) / 1000;
    for (const object of [...this.objects]) {
      object.sprite.y += speed;
      const car = [this.car, this.car2].find(
        (candidate) => candidate.active && !object.done && this.overlaps(candidate, object.sprite),
      );
      if (car) this.hit(object, car);
      if (object.kind === 'enemy' && !object.hit && !object.passed) {
        if (object.sprite.y - object.sprite.displayHeight / 2 > this.car.y) {
          object.passed = true;
          this.onPracticeEvent('avoided');
        }
      }
      if (object.sprite.y - object.sprite.displayHeight > this.scale.height) {
        this.respawn(object);
      }
    }
  }

  respawn(object) {
    if (object.kind === 'enemy') object.lane = this.car.lane;
    object.sprite.setPosition(this.laneX(object.lane), -object.sprite.displayHeight);
    object.sprite.setVisible(true).setAlpha(1).setAngle(0);
    object.done = object.hit = object.passed = false;
  }

  hit(object, car) {
    object.done = true;
    const { sprite } = object;
    switch (object.kind) {
      case 'coin':
      case 'coinMultiplier': {
        const isCoin = object.kind === 'coin';
        sprite.setVisible(false);
        if (isCoin) {
          car.score += 50;
          if (car.player === 1) this.setCoins(this.coins + 1);
          safePlay(this, 'collect-coin', { volume: 0.4 });
          this.onPracticeEvent('coin', { score: car.score });
        } else {
          safePlay(this, 'coin-multiplier-picked-up', { volume: 0.5 });
          this.hud.showPowerupTimer('coinMultiplier', 10000, POWERUP_SCALES.coinMultiplier);
          this.onPracticeEvent('pickup', { kind: object.kind });
        }
        break;
      }
      case 'item': {
        sprite.setVisible(false);
        const effect = Phaser.Utils.Array.GetRandom(ITEM_EFFECTS);
        this.applyEffect(car, effect);
        this.onPracticeEvent('item', { effect });
        break;
      }
      case 'extraLife':
        sprite.setVisible(false);
        this.giveExtraLife(car);
        this.onPracticeEvent('pickup', { kind: object.kind });
        break;
      case 'oil':
      case 'ice': {
        const step = car.lane === LANE_COUNT - 1 ? -1 : 1;
        car.lane += step;
        car.lockedUntil = this.time.now + SLIDE_LOCK_MS;
        this.tweens.add({
          targets: car,
          x: this.laneX(car.lane),
          angle: { from: 0, to: 360 * step },
          duration: 700,
          ease: 'Sine.easeOut',
          onComplete: () => car.setAngle(0),
        });
        this.onPracticeEvent('pickup', { kind: object.kind });
        break;
      }
      case 'critter':
        if (!this.christmas) {
          this.sound.play('duck-quack-1', {
            name: 'short-quack',
            start: 0,
            duration: DUCK_SOUND_DURATION,
            config: { volume: 0.5, loop: false },
          });
        } else safePlay(this, 'gnomescream', { volume: 0.4, loop: false });
        this.tweens.add({
          targets: sprite,
          x: sprite.x + (sprite.x < this.scale.width / 2 ? -1 : 1) * this.laneWidth * 3,
          y: sprite.y - this.scale.height * 0.3,
          angle: 720,
          alpha: 0,
          duration: 800,
        });
        this.onPracticeEvent('pickup', { kind: object.kind });
        break;
      case 'enemy': {
        object.hit = true;
        const protectedBy =
          this.time.now < car.shieldUntil ? 'shield' : car.extraLife ? 'extra-life' : null;
        if (protectedBy === 'extra-life') {
          car.extraLife = false;
          this.hud.deactivateExtraLife(1);
        }
        safePlay(this, 'collision-hit', { volume: 0.4 });
        this.cameras.main.shake(150, 0.005);
        this.tweens.add({ targets: car, alpha: 0.3, duration: 100, yoyo: true, repeat: 3 });
        this.onPracticeEvent('crash', { protectedBy });
        break;
      }
    }
  }
}
