import Phaser from 'phaser';

import Car from '../objects/Car.js';
import EnemyCar from '../objects/EnemyCar.js';
import HUD from '../objects/HUD.js';
import { addShopPrompts } from '../objects/buttonPrompts.js';
import { preloadGameplaySounds, playSceneMusic } from '../../audio/sounds.js';
import CarSensor, { nearestCar } from '../../audio/CarSensor.js';
import CarPassBy from '../../audio/CarPassBy.js';
import ItemManager from '../objects/ItemManager.js';
import { preloadGameplayImages, preloadGameplayMusic } from './GameSceneAssets.js';
import { updateGameScene } from './GameSceneFrame.js';
import { createRoadObject } from './GameSceneRoadObjects.js';
import { isHazard } from './GameSceneWarnings.js';
import CoinAnnouncements from '../accessibility/CoinAnnouncements.js';
import LaneAnnouncements from '../../audio/LaneAnnouncements.js';
import ItemAnnouncements from '../accessibility/ItemAnnouncements.js';
import DangerAnnouncements from '../accessibility/DangerAnnouncements.js';
import GameSpeech from '../../audio/GameSpeech.js';
import Flickereffect from '../scenes/FlickerEffect.js';
import { LANE_COUNT } from '../settings/roadConstants.js';
import { createNametags, createRoad, createRoadWalls } from './roadSetup.js';

const HOTBAR_DEPTH = 1000;

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.isMultiplayer = data?.isMultiplayer ?? false;
    this.blind = this.registry.get('accessibility enabled') === true;
  }

  // The LoadingScene has normally loaded all of this already (see GameSceneAssets.js).
  // Phaser skips everything that is loaded, so the race then starts without a pause.
  preload() {
    preloadGameplaySounds(this);
    preloadGameplayMusic(this);
    preloadGameplayImages(this);
  }

  // BootScene loads the font; initialize synchronously before Phaser starts update().
  create() {
    this.startMusic();

    this.secondCar = null;

    this.elapsedTime = 0;
    this.roadObjects = [];
    this.currentLaneDanger = null;
    this.createPlayer();
    this.ItemManager = new ItemManager(this);
    this.createSpeech();
    this.coinAnnouncements = new CoinAnnouncements(this);
    this.laneAnnouncements = new LaneAnnouncements(this);
    this.itemAnnouncements = new ItemAnnouncements(this);
    this.dangerAnnouncements = new DangerAnnouncements(this);
    createRoad(this);
    this.resetRoadEdgeStatus();
    createNametags(this);
    createRoadWalls(this);
    this.createWarningSounds();

    // Accessibility cues belong to player 1; player 2 uses the visual game.
    this.carSensors = [new CarSensor(this, this.car)];
    this.carPassBy = new CarPassBy(this, [this.car, this.secondCar].filter(Boolean));

    this.startRoadObjectSpawns();
    this.createHud();
    this.createBackground();

    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.separateOverlappingCars, this);

    this.createHotbars();
    this.prepareCanvas();
    this.cleanUpOnShutdown();
  }

  isChristmasMode() {
    return this.registry.get('gameMode') === 'christmas';
  }

  // The HUD was drawn for a 1920x1080 screen; this factor fits it to the real screen.
  getUiScale() {
    return Math.min(this.scale.width / 1920, this.scale.height / 1080);
  }

  // 1 for the first car, 2 for the second car.
  getPlayerNumber(car) {
    return car === this.secondCar ? 2 : 1;
  }

  startMusic() {
    const accessibilityEnabled = this.registry.get('accessibility enabled');

    // With accessibility on, the music stays quiet so the announcements are easy to hear.
    if (this.isChristmasMode()) {
      const musicVolume = accessibilityEnabled ? 0.04 : 0.09;
      playSceneMusic(this, 'christmas-gameplay-music', musicVolume);
    } else {
      const musicVolume = accessibilityEnabled ? 0.15 : 0.33;
      playSceneMusic(
        this,
        'normal-gameplay-beginning',
        musicVolume,
        'normal-gameplay-infinite-loop',
      );
    }
  }

  createSpeech() {
    this.speech = new GameSpeech();
    const silenceSpeech = () => this.speech.silence();
    this.events.on('pause', silenceSpeech);
    this.events.on('sleep', silenceSpeech);
    this.events.once('shutdown', () => {
      this.events.off('pause', silenceSpeech);
      this.events.off('sleep', silenceSpeech);
      this.speech.destroy();
    });
  }

  createWarningSounds() {
    this.roadEdgeScrape = this.sound.add('road-edge-scrape', {
      volume: 0.2,
      loop: true,
    });
    this.iceWarning = this.sound.add('ice-warning', { volume: 0.3 });
    this.warnedIce = new WeakMap();
  }

  // Every type keeps spawning on its own timer (see createRoadObject).
  // The snow starts in between, exactly where it was created before the refactoring.
  startRoadObjectSpawns() {
    createRoadObject(this, 'enemy-car');
    createRoadObject(this, 'coin');
    createRoadObject(this, 'coinMultiplier');
    createRoadObject(this, 'item');
    if (this.isChristmasMode()) {
      createRoadObject(this, 'ice');
    } else {
      createRoadObject(this, 'oil');
    }
    createRoadObject(this, 'extraLife');

    if (this.isChristmasMode()) {
      this.spawnSnow();
    }

    createRoadObject(this, 'random-obstacle');
  }

  createBackground() {
    const backgroundKey = this.isChristmasMode() ? 'background-winter' : 'background';
    this.backgroundNormal = this.setBackground(backgroundKey);

    // Only the city background has a second picture to flicker with.
    if (backgroundKey === 'background') {
      this.backgroundFlash = this.add.image(0, 0, 'background-flash').setOrigin(0, 0);
      this.backgroundFlash.setDisplaySize(this.scale.width, this.scale.height);
      this.backgroundFlash.setDepth(-9);
      this.backgroundFlash.setTint(0xe6e6e6);
      this.backgroundFlash.setVisible(false);
      this.flickerEffect = new Flickereffect(this, this.backgroundNormal, this.backgroundFlash);
      this.flickerEffect.start();
    }
  }

  // The shop bar, coin icon and coin number of each player.
  createHotbars() {
    const uiScale = this.getUiScale();

    this.hotbar = this.addHotbar(
      this.hud.statsBackground.x * uiScale,
      this.hud.statsBackground.displayHeight + 30 * uiScale,
      this.isMultiplayer ? 'hotbarMultiplayer' : 'hotbar',
    );

    // A / B / Y icons over the slot numbers while a gamepad is in use (updateShopPrompts)
    this.shopPromptsP1 = addShopPrompts(this, this.hotbar);

    this.hotbarCoin = this.addHotbarCoin(this.hotbar.displayWidth * 1.1, this.hotbar.y * 1.1);
    this.coinText1 = this.addCoinText(
      this.hotbarCoin.x * 1.33,
      this.hotbarCoin.y,
      this.ItemManager.coinBudgetPlayer1,
    );

    if (this.isMultiplayer) {
      this.hotbar2 = this.addHotbar(
        this.scale.width - this.hotbar.displayWidth,
        this.hotbar.y,
        'hotbarMultiplayer',
      );
      this.shopPromptsP2 = addShopPrompts(this, this.hotbar2);

      this.hotbarCoin2 = this.addHotbarCoin(
        this.scale.width - this.hotbar2.displayWidth * 1.2 - this.hotbarCoin.displayWidth,
        this.hotbar.y * 1.1,
      );
      this.coinText2 = this.addCoinText(
        this.hotbarCoin2.x + this.hotbarCoin2.displayWidth,
        this.hotbarCoin2.y,
        this.ItemManager.coinBudgetPlayer2,
      );
    }
  }

  addHotbar(x, y, texture) {
    return this.add
      .image(x, y, texture)
      .setOrigin(0, 0)
      .setDepth(HOTBAR_DEPTH)
      .setScrollFactor(0)
      .setScale(0.5 * this.getUiScale());
  }

  addHotbarCoin(x, y) {
    return this.add
      .image(x, y, 'hotbar-coin')
      .setScale(0.7 * this.getUiScale())
      .setOrigin(0, 0)
      .setDepth(HOTBAR_DEPTH)
      .setScrollFactor(0);
  }

  addCoinText(x, y, coins) {
    return this.add
      .text(x, y, coins, {
        fontSize: `${50 * this.getUiScale()}px`,
        color: '#ffffff',
        fontFamily: 'Silkscreen',
        stroke: '#000000',
        strokeThickness: 2,
      })
      .setOrigin(0, 0)
      .setDepth(HOTBAR_DEPTH)
      .setScrollFactor(0);
  }

  // The canvas needs the keyboard focus; screen readers must treat it as an application.
  prepareCanvas() {
    const canvas = this.game.canvas;
    canvas.setAttribute('tabindex', '0');

    if (this.registry.get('accessibility enabled')) {
      canvas.setAttribute('role', 'application');
    }
    canvas.focus();
  }

  cleanUpOnShutdown() {
    const canvas = this.game.canvas;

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
    const startY = this.scale.height / 1.25;

    this.car = new Car(this, this.scale.width / 2 - 130, startY, 'car');
    this.shrinkHitbox(this.car);

    if (this.isMultiplayer) {
      this.secondCar = new Car(this, this.scale.width / 2 + 140, startY, 'car2', 2);
      this.shrinkHitbox(this.secondCar);
    }
  }

  // The hitbox is slightly smaller than the picture to be more forgiving, else the game is too hard.
  shrinkHitbox(car) {
    car.body.setSize(car.width * 0.8, car.height * 0.9);
  }

  // The hidden status text tells screen readers which road edge the car touches.
  resetRoadEdgeStatus() {
    this.gameStatus = document.getElementById('game-status');
    this.gameStatus.textContent = '';
    this.lastPlayerRoadEdge = null;
  }

  createHud() {
    this.hud = new HUD(this, this.car, this.secondCar);
  }

  collectCoin(car, coin) {
    if (!coin.active) return;

    const player = this.getPlayerNumber(car);
    const value = coin.value * car.coinMultiplier;
    this.sound.play('collect-coin', { volume: 0.3 });
    this.InputManager.rumbleCoin(player);
    coin.destroy();
    car.increase_score(value);
    this.ItemManager.coinBudgetPlus(player, car.coinMultiplier);
  }

  collectExtraLife(car, item) {
    if (!item.active) return;

    const player = this.getPlayerNumber(car);
    item.destroy();
    this.InputManager.rumbleEffect(player, 'heart');
    this.ItemManager.itemExtraLife(player);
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
        frequency: 20,
      })
      .setDepth(9999);
  }

  collectItem(car, item) {
    if (!item.active) return;

    item.destroy();
    this.ItemManager.itemRandom(this.getPlayerNumber(car));
  }

  // Handle game over when the player collides with an enemy car
  gameOver(car) {
    if (car.dead) return; //already dead, do not run again

    //only the car that got hit dies
    car.dead = true;
    const player = this.getPlayerNumber(car);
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
    const roadWidth = this.track1.displayWidth;
    const roadLeft = this.track1.x - roadWidth / 2;
    const laneWidth = roadWidth / LANE_COUNT;
    const positionOnRoad = car.x - roadLeft;
    const laneIndex = Math.floor(positionOnRoad / laneWidth);

    return Phaser.Math.Clamp(laneIndex, 0, LANE_COUNT - 1);
  }

  update(_, delta) {
    updateGameScene(this, delta);
  }
}
