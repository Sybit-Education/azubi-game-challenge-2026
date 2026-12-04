import Phaser from 'phaser';

import Car from '../objects/Car.js';
import EnemyCar from '../objects/EnemyCar.js';
import Track from '../objects/Track.js';
import Border from '../objects/Wall.js';
import HUD, { HUD_DEPTH } from '../objects/HUD.js';
import { addShopPrompts, preloadButtonPrompts } from '../objects/buttonPrompts.js';
import { preloadGameplaySounds, preloadSceneMusic, playSceneMusic } from '../../audio/sounds.js';
import CarSensor, { nearestCar } from '../../audio/CarSensor.js';
import CarPassBy from '../../audio/CarPassBy.js';
import ItemManager from '../objects/ItemManager.js';
import { updateGameScene } from './GameSceneFrame.js';
import { createRoadObject } from './GameSceneRoadObjects.js';
import { isHazard } from './GameSceneWarnings.js';
import CoinAnnouncements from '../accessibility/CoinAnnouncements.js';
import LaneAnnouncements from '../../audio/LaneAnnouncements.js';
import ItemAnnouncements from '../accessibility/ItemAnnouncements.js';
import DangerAnnouncements from '../accessibility/DangerAnnouncements.js';
import GameSpeech from '../../audio/GameSpeech.js';
import Flickereffect from '../scenes/FlickerEffect.js';
import Nametag from '../objects/Nametag.js';

const SHOP_ART = {
  singleplayer: {
    width: 2064,
    visible: { x: 28, y: 31, width: 2010, height: 458 },
  },
  multiplayer: {
    width: 1536,
    visible: { x: 14, y: 329, width: 1508, height: 355 },
  },
};

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.isMultiplayer = data?.isMultiplayer ?? false;
    this.isChristmas = data?.isChristmas ?? false;
    this.blind = this.registry.get('accessibility enabled') === true;
  }

  //Load images.
  preload() {
    preloadGameplaySounds(this);
    if (this.registry.get('gameMode') === 'christmas') {
      preloadSceneMusic(this, 'christmas-gameplay-music');
    } else {
      preloadSceneMusic(this, 'normal-gameplay-music');
    }
    this.load.image(
      'car',
      'assets/images/entities/player-skins/player-sprites/sybit-kart-player-1.png',
    );
    this.load.image(
      'car2',
      'assets/images/entities/player-skins/player-sprites/sybit-kart-player-2.png',
    );
    this.load.image(
      'winter-car',
      'assets/images/entities/player-skins/player-sprites/winter-car-P1.png',
    );
    this.load.image(
      'winter-car2',
      'assets/images/entities/player-skins/player-sprites/winter-car-P2.png',
    );
    this.load.image(
      'p1-nametag-arrow',
      'assets/images/entities/player-nametags/p1-nametag-arrow.png',
    );
    this.load.image(
      'p2-nametag-arrow',
      'assets/images/entities/player-nametags/p2-nametag-arrow.png',
    );

    this.load.image('track', 'assets/images/race-track-assets/road.png');
    this.load.image('border', 'assets/images/race-track-assets/border.png');

    this.load.image('enemy-car1', 'assets/images/entities/obstacles/enemy-car-1.png');
    this.load.image('enemy-car2', 'assets/images/entities/obstacles/enemy-car-2.png');
    this.load.image('enemy-car3', 'assets/images/entities/obstacles/enemy-car-3.png');

    this.load.image('coin', 'assets/images/entities/coin.png');
    this.load.image('coinMultiplier', 'assets/images/entities/coin-multiplier.webp');
    this.load.image('item', 'assets/images/entities/mystery-box.webp');
    this.load.image('ice-obstacle', 'assets/images/entities/obstacles/ice-obstacle.png');
    this.load.image('oil-obstacle', 'assets/images/entities/obstacles/oil-obstacle.png');
    this.load.image('extraLife', 'assets/images/entities/extra-life.webp');
    this.load.image('random-object1', 'assets/images/entities/obstacles/random-object-1.webp');
    this.load.image('random-object2', 'assets/images/entities/obstacles/random-object-2.png');
    this.load.image('random-object3', 'assets/images/entities/obstacles/random-object-3.webp');
    this.load.image('random-object4', 'assets/images/entities/obstacles/random-object-4.png');
    this.load.image('random-object5', 'assets/images/entities/obstacles/random-object-5.png');
    this.load.image('random-object6', 'assets/images/entities/obstacles/random-object-6.png');
    this.load.image('random-object7', 'assets/images/entities/obstacles/random-object-7.png');

    this.load.image('boundary-particle', 'assets/images/particles/friction-particle2.webp');
    this.load.atlas(
      'snowflakeAtlas',
      'assets/images/particles/snowflake-atlas.png',
      'assets/images/particles/snowflake-atlas.json',
    );

    this.load.image('background', 'assets/images/map-skins/background-sybit-city.png');
    this.load.image('background-flash', 'assets/images/map-skins/background-sybit-city-off.png');
    this.load.image('background-winter', 'assets/images/map-skins/background-winter-map.png');

    this.load.image(
      'carShield',
      'assets/images/entities/player-skins/player-states/sybit-kart-player-1-shield.png',
    );
    this.load.image(
      'carShield2',
      'assets/images/entities/player-skins/player-states/sybit-player-2-shield.png',
    );

    this.load.image(
      'carShieldChristmas',
      'assets/images/entities/player-skins/player-states/winter-car-P1-shield.png',
    );

    this.load.image(
      'carShieldChristmas2',
      'assets/images/entities/player-skins/player-states/winter-car-P2-shield.png',
    );

    this.load.image(
      'blinkLeft',
      'assets/images/entities/player-skins/player-states/sybit-kart-player-1-blink-left.png',
    );
    this.load.image(
      'blinkRight',
      'assets/images/entities/player-skins/player-states/sybit-kart-player-1-blink-right.png',
    );
    this.load.image(
      'blinkLeft2',
      'assets/images/entities/player-skins/player-states/sybit-player-2-blink-left.png',
    );
    this.load.image(
      'blinkRight2',
      'assets/images/entities/player-skins/player-states/sybit-player-2-blink-right.png',
    );
    this.load.image(
      'brakeLights',
      'assets/images/entities/player-skins/player-states/sybit-player-1-brakelights.png',
    );
    this.load.image(
      'brakeLights2',
      'assets/images/entities/player-skins/player-states/sybit-player-2-brakelights.png',
    );
    this.load.image(
      'winterBlinkRight',
      'assets/images/entities/player-skins/player-states/winter-car-P1-blink-right.png',
    );
    this.load.image(
      'winterBlinkLeft',
      'assets/images/entities/player-skins/player-states/winter-car-P1-blink-left.png',
    );
    this.load.image(
      'winterBrakeLights',
      'assets/images/entities/player-skins/player-states/winter-car-P1-brakelights.png',
    );
    this.load.image(
      'winterBlinkLeft2',
      'assets/images/entities/player-skins/player-states/winter-car-P2-blink-left.png',
    );
    this.load.image(
      'winterBlinkRight2',
      'assets/images/entities/player-skins/player-states/winter-car-P2-blink-right.png',
    );
    this.load.image(
      'winterBrakeLights2',
      'assets/images/entities/player-skins/player-states/winter-car-P2-brakelights.png',
    );

    preloadButtonPrompts(this);
    this.load.image('shield', 'assets/images/hud-icons/shield.webp');
    this.load.image('shrink', 'assets/images/hud-icons/shrink.png');
    this.load.image('grow', 'assets/images/hud-icons/grow.webp');
    this.load.image('stats-border', 'assets/images/hud-icons/stats-border.png');
    this.load.image(
      'itemshop-ui-border-singleplayer',
      'assets/images/hud-icons/itemshop-ui-border-singleplayer.png',
    );
    this.load.image(
      'itemshop-ui-border-multiplayer',
      'assets/images/hud-icons/itemshop-ui-border-multiplayer.png',
    );
    this.load.image('itemshop-ui-border1', 'assets/images/hud-icons/itemshop-ui-border1.png');
    this.load.image('speed-ui-border', 'assets/images/hud-icons/speed-ui-border.png');
    this.load.image('speed-ui-border1', 'assets/images/hud-icons/speed-ui-border1.png');
    this.load.image('magnet', 'assets/images/hud-icons/magnet.png');
    this.load.image('speedometer', 'assets/images/hud-icons/speedometer.png');
    this.load.image('speedometer-pointer', 'assets/images/hud-icons/speedometer-pointer.png');
    this.load.image('duck-fly-up', 'assets/images/entities/obstacles/bird-fly-up.png');
    this.load.image('duck-fly-down', 'assets/images/entities/obstacles/bird-fly-down.png');
  }

  // BootScene loads the font; initialize synchronously before Phaser starts update().
  create() {
    // With accessibility on, the music stays quiet so the announcements are easy to hear.
    let musicVolume = this.registry.get('accessibility enabled') ? 0.15 : 0.33;
    if (this.registry.get('gameMode') === 'christmas') {
      musicVolume = this.registry.get('accessibility enabled') ? 0.04 : 0.09;
      playSceneMusic(this, 'christmas-gameplay-music', musicVolume);
    } else {
      playSceneMusic(
        this,
        'normal-gameplay-beginning',
        musicVolume,
        'normal-gameplay-infinite-loop',
      );
    }
    const scaleFactor = Math.min(this.scale.width / 1920, this.scale.height / 1080);

    this.secondCar = null;

    this.elapsedTime = 0;
    this.roadObjects = [];
    this.currentLaneDanger = null;
    this.createPlayer();
    this.ItemManager = new ItemManager(this);
    this.speech = new GameSpeech();
    const silenceSpeech = () => this.speech.silence();
    this.events.on('pause', silenceSpeech);
    this.events.on('sleep', silenceSpeech);
    this.events.once('shutdown', () => {
      this.events.off('pause', silenceSpeech);
      this.events.off('sleep', silenceSpeech);
      this.speech.destroy();
    });
    this.coinAnnouncements = new CoinAnnouncements(this);
    this.laneAnnouncements = new LaneAnnouncements(this);
    this.itemAnnouncements = new ItemAnnouncements(this);
    this.dangerAnnouncements = new DangerAnnouncements(this);
    this.createTrack();
    this.createNametags();
    this.createWalls();
    this.roadEdgeScrape = this.sound.add('road-edge-scrape', {
      volume: 0.2,
      loop: true,
    });
    this.iceWarning = this.sound.add('ice-warning', { volume: 0.3 });
    this.warnedIce = new WeakMap();

    // Accessibility cues belong to player 1; player 2 uses the visual game.
    this.carSensors = [new CarSensor(this, this.car)];
    this.carPassBy = new CarPassBy(this, [this.car, this.secondCar].filter(Boolean));
    createRoadObject(this, 'enemy-car');
    createRoadObject(this, 'coin');
    createRoadObject(this, 'coinMultiplier');
    createRoadObject(this, 'item');
    if (
      this.registry.get('gameMode') === 'christmas'
        ? createRoadObject(this, 'ice')
        : createRoadObject(this, 'oil')
    );
    createRoadObject(this, 'extraLife');

    if (this.registry.get('gameMode') === 'christmas') {
      this.spawnSnow();
    }

    createRoadObject(this, 'random-obstacle');
    this.createHud();

    const backgroundkey =
      this.registry.get('gameMode') === 'christmas' ? 'background-winter' : 'background';
    this.backgroundNormal = this.setBackground(backgroundkey);
    if (backgroundkey === 'background') {
      this.backgroundFlash = this.add.image(0, 0, 'background-flash').setOrigin(0, 0);
      this.backgroundFlash.setDisplaySize(this.scale.width, this.scale.height);
      this.backgroundFlash.setDepth(-9);
      this.backgroundFlash.setTint(0xe6e6e6);
      this.backgroundFlash.setVisible(false);
      this.flickerEffect = new Flickereffect(this, this.backgroundNormal, this.backgroundFlash);
      this.flickerEffect.start();
    }

    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.separateOverlappingCars, this);

    const hotbarTexture = this.isMultiplayer
      ? 'itemshop-ui-border-multiplayer'
      : 'itemshop-ui-border-singleplayer';
    const shopArt = this.isMultiplayer ? SHOP_ART.multiplayer : SHOP_ART.singleplayer;
    const referenceArt = SHOP_ART.singleplayer;
    const referenceScale = 0.25 * scaleFactor;
    const shopScaleX = (referenceArt.visible.width * referenceScale) / shopArt.visible.width;
    const shopScaleY = (referenceArt.visible.height * referenceScale) / shopArt.visible.height;
    const shopLeft =
      this.hud.statsBackground.x * scaleFactor + referenceArt.visible.x * referenceScale;
    const shopTop =
      this.hud.statsBackground.displayHeight + referenceArt.visible.y * referenceScale;
    const shopRight =
      this.scale.width -
      (referenceArt.width - referenceArt.visible.x - referenceArt.visible.width) * referenceScale;
    const hotbarY = shopTop - shopArt.visible.y * shopScaleY;

    this.hotbar = this.add
      .image(shopLeft - shopArt.visible.x * shopScaleX, hotbarY, hotbarTexture)
      .setOrigin(0, 0)
      .setDepth(HUD_DEPTH + 1000)
      .setScrollFactor(0)
      .setScale(shopScaleX, shopScaleY);

    // A / B / Y icons over the slot numbers while a gamepad is in use (updateShopPrompts)
    this.shopPromptsP1 = addShopPrompts(this, this.hotbar);

    this.coinText1 = this.add
      .text(
        this.hotbar.x + this.hotbar.displayWidth * 0.82,
        this.hotbar.y + this.hotbar.displayHeight / 2,
        this.ItemManager.coinBudgetPlayer1,
        {
          fontSize: `${50 * scaleFactor}px`,
          color: '#ffffff',
          fontFamily: 'Silkscreen',
          stroke: '#000000',
          strokeThickness: 2,
        },
      )
      .setOrigin(0.5)
      .setDepth(HUD_DEPTH + 1000)
      .setScrollFactor(0);

    if (this.isMultiplayer) {
      this.hotbar2 = this.add
        .image(
          shopRight - (shopArt.visible.x + shopArt.visible.width) * shopScaleX,
          hotbarY,
          hotbarTexture,
        )
        .setOrigin(0, 0)
        .setDepth(HUD_DEPTH + 1000)
        .setScrollFactor(0)
        .setScale(shopScaleX, shopScaleY);
      this.shopPromptsP2 = addShopPrompts(this, this.hotbar2);

      // Coin Number Player 2
      this.coinText2 = this.add
        .text(
          this.hotbar2.x + this.hotbar2.displayWidth * 0.82,
          this.hotbar2.y + this.hotbar2.displayHeight / 2,
          this.ItemManager.coinBudgetPlayer2,
          {
            fontSize: `${50 * scaleFactor}px`,
            color: '#ffffff',
            fontFamily: 'Silkscreen',
            stroke: '#000000',
            strokeThickness: 2,
          },
        )
        .setOrigin(0.5)
        .setDepth(HUD_DEPTH + 1000)
        .setScrollFactor(0);
    }

    const canvas = this.game.canvas;
    const accessibilityEnabled = this.registry.get('accessibility enabled') ?? false;
    canvas.setAttribute('tabindex', '0');

    if (accessibilityEnabled) {
      canvas.setAttribute('role', 'application');
    }
    canvas.focus();

    this.events.once('shutdown', () => {
      canvas.removeAttribute('role');
      canvas.removeAttribute('aria-label');
      canvas.removeAttribute('tabindex');
      this.roadEdgeScrape.destroy();
      this.iceWarning.destroy();
      this.dangerAnnouncements.destroy();
    });
  }

  setBackground(img) {
    const background = this.add.image(0, 0, img).setOrigin(0, 0);
    background.setDisplaySize(this.scale.width, this.scale.height);
    background.setDepth(-10); // Set depth to -10 to ensure it is behind other objects
    return background;
  }

  //Separate overlapping player cars after the physics update.
  separateOverlappingCars() {
    if (!this.secondCar || this.car.dead || this.secondCar.dead) return;

    const firstBody = this.car.body;
    const secondBody = this.secondCar.body;

    //Calculate the overlap and identify which car is moving into the other.
    const overlapX =
      Math.min(firstBody.right, secondBody.right) - Math.max(firstBody.left, secondBody.left);
    const overlapY =
      Math.min(firstBody.bottom, secondBody.bottom) - Math.max(firstBody.top, secondBody.top);

    if (overlapX <= 0 || overlapY <= 0) return;

    const firstIsLeft = firstBody.center.x < secondBody.center.x;
    const firstMovesIntoSecond = firstIsLeft
      ? this.car.intendedXVelocity > 0
      : this.car.intendedXVelocity < 0;
    const secondMovesIntoFirst = firstIsLeft
      ? this.secondCar.intendedXVelocity < 0
      : this.secondCar.intendedXVelocity > 0;

    if (firstMovesIntoSecond && secondMovesIntoFirst) {
      this.car.x += firstIsLeft ? -overlapX / 2 : overlapX / 2;
      this.secondCar.x += firstIsLeft ? overlapX / 2 : -overlapX / 2;
      this.car.body.updateFromGameObject();
      this.secondCar.body.updateFromGameObject();
    } else {
      const carToMove = firstMovesIntoSecond
        ? this.car
        : secondMovesIntoFirst
          ? this.secondCar
          : null;

      if (!carToMove) return;

      const direction = carToMove === this.car ? (firstIsLeft ? -1 : 1) : firstIsLeft ? 1 : -1;

      carToMove.x += direction * (overlapX + 1);
      carToMove.body.updateFromGameObject();
    }
  }

  createPlayer() {
    if (this.isMultiplayer) {
      this.car = new Car(this, this.scale.width / 2 - 130, this.scale.height / 1.25, 'car');
      this.car.body.setSize(this.car.width * 0.8, this.car.height * 0.9); //scale fix (hitbox slightly smaller to be more forgiving, else, game too hard)

      this.secondCar = new Car(
        this,
        this.scale.width / 2 + 140,
        this.scale.height / 1.25,
        'car2',
        2,
      );
      this.secondCar.body.setSize(this.secondCar.width * 0.8, this.secondCar.height * 0.9); //scale fix
      //this.physics.add.collider(this.car, this.secondCar);
    } else {
      this.car = new Car(this, this.scale.width / 2 - 130, this.scale.height / 1.25, 'car');
      this.car.body.setSize(this.car.width * 0.8, this.car.height * 0.9); //scale fix
    }
  }

  createTrack() {
    this.track1 = new Track(this, this.scale.width / 2, 0);
    this.track2 = new Track(this, this.scale.width / 2, -this.scale.height);
    const laneCount = 4;
    const laneWidth = this.track1.displayWidth / laneCount;
    const roadLeft = this.track1.x - this.track1.displayWidth / 2;

    for (const car of [this.car, this.secondCar]) {
      if (!car) continue;
      car.x = roadLeft + (car.currentLane + 0.5) * laneWidth;
    }

    this.lastPlayerLane = this.getPlayerLane(this.car);
    this.gameStatus = document.getElementById('game-status');
    this.gameStatus.textContent = '';
    this.lastPlayerRoadEdge = null;
  }

  createNametags() {
    this.nametags = [new Nametag(this, this.car, 1)];
    if (this.secondCar) {
      this.nametags.push(new Nametag(this, this.secondCar, 2));
    }
  }

  createWalls() {
    const screenCenterX = this.scale.width / 2;
    const roadHalfWidth = this.track1.displayWidth / 2;

    const wall1 = new Border(this, 0, 0);
    const wall2 = new Border(this, 0, 0);
    const wall3 = new Border(this, 0, -this.scale.height);
    const wall4 = new Border(this, 0, -this.scale.height);
    const wallHalfWidth = wall1.displayWidth / 2;

    wall1.x = screenCenterX - roadHalfWidth - wallHalfWidth;
    wall2.x = screenCenterX + roadHalfWidth + wallHalfWidth;
    wall3.x = screenCenterX - roadHalfWidth - wallHalfWidth;
    wall4.x = screenCenterX + roadHalfWidth + wallHalfWidth;

    wall2.setFlipX(true);
    wall4.setFlipX(true);

    this.walls = [wall1, wall2, wall3, wall4];
  }

  createHud() {
    this.hud = new HUD(this, this.car, this.secondCar);
  }

  collectCoin(car, coin) {
    if (!coin.active) return;

    const value = coin.value * car.coinMultiplier;
    this.sound.play('collect-coin', { volume: 0.3 });
    this.InputManager.rumbleCoin(car === this.secondCar ? 2 : 1);
    coin.destroy();
    car.increase_score(value);

    if (car === this.car) {
      this.ItemManager.coinBudgetPlus(1, car.coinMultiplier);
    } else if (car === this.secondCar) {
      this.ItemManager.coinBudgetPlus(2, car.coinMultiplier);
    }
  }

  collectExtraLife(car, item) {
    if (!item.active) return;

    item.destroy();
    this.InputManager.rumbleEffect(car === this.secondCar ? 2 : 1, 'heart');
    if (car === this.car) {
      this.ItemManager.itemExtraLife(1);
    } else if (car === this.secondCar) {
      this.ItemManager.itemExtraLife(2);
    }
  }

  spawnSnow() {
    this.emitter = this.add
      .particles(0, 0, 'snowflakeAtlas', {
        emitZone: {
          source: new Phaser.Geom.Rectangle(0, -50, this.scale.width, 10),
          type: 'random',
        },
        frame: ['snowflake1', 'snowflake2', 'snowflake3', 'snowflake4'],
        frameQuantity: 1,
        randomFrame: true,
        speedY: { min: 50, max: 100 },
        speedX: { min: -20, max: 20 },
        accelerationY: { random: [10, 15] },
        accelerationX: { random: [10, 15] },
        lifespan: {
          min: 8000,
          max: 10000,
        },
        scale: { min: 0.2, max: 0.4 },
        alpha: 0.4,
        gravityY: 10,
        frequency: 60,
      })
      .setDepth(9999);
  }

  collectItem(car, item) {
    if (!item.active) return;

    item.destroy();
    if (car === this.car) {
      this.ItemManager.itemRandom(1);
    } else if (car === this.secondCar) {
      this.ItemManager.itemRandom(2);
    }
  }

  // Handle game over when the player collides with an enemy car
  gameOver(car) {
    if (car.dead) return; //already dead, do not run again

    //only the car that got hit dies
    car.dead = true;
    const player = car === this.car ? 1 : 2;
    car.wallRecoveryTimer?.remove();
    car.wallRecoveryTimer = null;
    this.tweens.killTweensOf(car);
    this.ItemManager.cancelPlayerEffects(player);
    this.hud.clearPowerups(player);
    this.hud.greyOut(player);
    this.InputManager.rumbleCrash(player, true);

    this.sound.play('collision-hit', { volume: 0.3 });
    this.sound.play('collision-bang', { volume: 0.3 });
    this.sound.play('collision-impact', { volume: 0.3 });
    car.boundaryParticles.emitting = false;
    car.destroy();

    //in multiplayer only game over when both are dead
    if (this.secondCar && !(this.car.dead && this.secondCar.dead)) {
      return;
    }
    this.walls.forEach((wall) => wall.destroy());
    this.walls = [];
    this.scene.start('GameoverScene', {
      distance: this.car.calculate_km(),
      score: this.car.score,
      distance2: this.secondCar ? this.secondCar.calculate_km() : null,
      score2: this.secondCar ? this.secondCar.score : null,
      isMultiplayer: this.isMultiplayer,
      blind: this.blind,
    }); // Change to DeathScene once there is one
  }

  getObstaclesForAudio() {
    // Harmless ducks and gnomes do not make the sensor beep.
    return [...this.roadObjects.filter(isHazard), this.car, this.secondCar];
  }

  getCarsForAudio() {
    // Coins, items and ice patches do not trigger car sounds.
    return [
      ...this.roadObjects.filter((object) => object instanceof EnemyCar),
      this.car,
      this.secondCar,
    ];
  }

  getNearestCarDistance(player) {
    return nearestCar(player, this.getCarsForAudio())?.distance ?? Infinity;
  }

  //a function to get carlocation
  getPlayerLane(car) {
    const laneCount = 4;
    const roadWidth = this.track1.displayWidth;
    const roadLeft = this.track1.x - roadWidth / 2;
    const laneWidth = roadWidth / laneCount;
    const positionOnRoad = car.x - roadLeft;
    const laneIndex = Math.floor(positionOnRoad / laneWidth);

    return Phaser.Math.Clamp(laneIndex, 0, laneCount - 1);
  }
  update(_, delta) {
    updateGameScene(this, delta);
  }
}
