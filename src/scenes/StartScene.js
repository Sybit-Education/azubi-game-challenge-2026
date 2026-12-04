import Phaser from 'phaser';

import InputManager from '../objects/InputManager.js';
import { preloadMenuSounds, playMenuClick, bindMenuFocusSounds } from '../../audio/sounds.js';
import { safePlay } from '../../audio/safePlay.js';

import { positionAccessibleControls } from '../accessibility/positionControls.js';

import Car from '../objects/Car.js';
import StartingBanner from '../objects/StartingBanner.js';
import StartingLine from '../objects/StartingLine.js';
import { createNametags, createRoad, createRoadWalls } from './roadSetup.js';

const COUNTDOWN_STEP_MS = 900; // time between "3", "2", "1" and "Go"
const COUNTDOWN_VOLUME = 0.8;

/** Displays the starting grid and coordinates the countdown before gameplay. */
export default class StartScene extends Phaser.Scene {
  constructor() {
    super('StartScene');
  }

  /**
   * Receives the game-mode flags for this scene run.
   *
   * @param {{ isMultiplayer?: boolean, isChristmas?: boolean }} [data] - Flags forwarded to gameplay.
   * @returns {void}
   */
  init(data) {
    this.isMultiplayer = data?.isMultiplayer ?? false;
    this.isChristmas = data?.isChristmas ?? false;
  }

  /**
   * Queues intro sounds, vehicles, scenery and countdown images for loading.
   *
   * @returns {void}
   */
  preload() {
    preloadMenuSounds(this);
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

    this.load.image('track', 'assets/images/race-track-assets/road.png');
    this.load.image('border', 'assets/images/race-track-assets/border.png');
    this.load.image('background', 'assets/images/map-skins/background-sybit-city.png');
    this.load.image('background-winter', 'assets/images/map-skins/background-winter-map.png');
    this.load.image('starting_Banner', 'assets/images/race-track-assets/starting-banner.png');
    this.load.image('startingLine', 'assets/images/race-track-assets/starting-and-finish-line.png');
    this.load.image('start-count-3', 'assets/images/race-track-assets/countdown-3.png');
    this.load.image('start-count-2', 'assets/images/race-track-assets/countdown-2.png');
    this.load.image('start-count-1', 'assets/images/race-track-assets/countdown-1.png');
    this.load.image('start-go', 'assets/images/race-track-assets/go-label.png');

    this.load.image(
      'p1-nametag-arrow',
      'assets/images/entities/player-nametags/p1-nametag-arrow.png',
    );
    this.load.image(
      'p2-nametag-arrow',
      'assets/images/entities/player-nametags/p2-nametag-arrow.png',
    );
  }

  /**
   * Builds the starting grid, binds skip controls and requests the countdown.
   *
   * @returns {void}
   */
  create() {
    this.InputManager = new InputManager(this);
    this.InputManager.create();

    this.leaving = false;
    this.secondCar = null;
    this.number = null;

    this.createSkipButton();
    this.createPlayer();
    createRoad(this);
    createNametags(this);
    createRoadWalls(this);
    this.setBackground(
      this.registry.get('gameMode') === 'christmas' ? 'background-winter' : 'background',
    );
    this.spawnStartingBanner();
    this.countdown();
  }

  /**
   * Creates the "Skip Intro!" text and connects it and its hidden HTML button
   * (keyboard and screen reader) to goToGame.
   *
   * @returns {void}
   */
  createSkipButton() {
    const startUi = document.getElementById('start-ui');
    const skipIntroBtn = document.getElementById('skip-intro');
    startUi.hidden = false;

    const skipIntro = () => {
      playMenuClick(this);
      this.goToGame();
    };

    skipIntroBtn.addEventListener('click', skipIntro);
    skipIntroBtn.focus();

    this.events.once('shutdown', () => {
      skipIntroBtn.removeEventListener('click', skipIntro);
      startUi.hidden = true;
    });

    const skipButton = this.add
      .text(this.scale.width * 0.95, this.scale.height * 0.95, 'Skip Intro!', {
        fontSize: '32px',
        backgroundColor: '#000000',
        padding: {
          x: 30,
          y: 5,
        },
      })
      .setOrigin(1)
      .setDepth(30)
      .setInteractive();

    positionAccessibleControls(this, [[skipIntroBtn, skipButton]]);

    skipButton.on('pointerdown', skipIntro);
  }

  /**
   * Schedules the countdown once without waiting for browser audio readiness.
   * Missing or blocked sounds are skipped while the visual countdown continues.
   *
   * @returns {void}
   */
  countdown() {
    const countdownDelay = this.time.delayedCall(1500, () => {
      this.events.off('shutdown', cancelCountdown);
      if (!this.leaving) this.playCountdown();
    });
    const cancelCountdown = () => countdownDelay.remove();
    this.events.once('shutdown', cancelCountdown);
  }

  /**
   * Starts the first sound and image, then schedules the remaining countdown.
   * Cars accelerate at Go. Sound playback is best-effort and never blocks visuals.
   *
   * @returns {void}
   */
  playCountdown() {
    this.showCountdownStep(3, 'start-count-3');
    this.engineIdling = true; // idle vibration until Go (see update())

    this.time.delayedCall(COUNTDOWN_STEP_MS, () => {
      this.showCountdownStep(2, 'start-count-2');
    });

    this.time.delayedCall(COUNTDOWN_STEP_MS * 2, () => {
      this.showCountdownStep(1, 'start-count-1');
    });

    this.time.delayedCall(COUNTDOWN_STEP_MS * 3, () => {
      safePlay(this, 'countdown-go', { volume: COUNTDOWN_VOLUME });
      this.showNumber('start-go');
      this.engineIdling = false;
      this.rumbleCountdown('go');

      this.car.startAnim();
      if (this.secondCar) {
        this.secondCar.startAnim();
      }
    });

    this.time.delayedCall(4000, () => this.number.destroy());
    bindMenuFocusSounds(this, ['skip-intro']);
  }

  /**
   * Plays the sound, shows the picture and vibrates for the countdown number 3, 2 or 1.
   *
   * @param {3|2|1} number - The number that is counted.
   * @param {string} imageKey - Key of the loaded picture of that number.
   * @returns {void}
   */
  showCountdownStep(number, imageKey) {
    safePlay(this, `countdown-${number}`, { volume: COUNTDOWN_VOLUME });
    this.showNumber(imageKey);
    this.rumbleCountdown(number);
  }

  /**
   * Fits the chosen background texture behind the starting grid.
   *
   * @param {string} img - Key of the loaded background texture.
   * @returns {void}
   */
  setBackground(img) {
    const background = this.add.image(0, 0, img).setOrigin(0, 0);
    background.setDisplaySize(this.scale.width, this.scale.height);
    background.setDepth(-10); // Set depth to -10 to ensure it is behind other objects
  }

  /**
   * Creates one or two cars according to the multiplayer flag.
   *
   * @returns {void}
   */
  createPlayer() {
    const startY = this.scale.height / 1.2;

    if (this.isMultiplayer) {
      this.car = this.createCar(this.scale.width / 2 - 90, startY, 'car', 1);
      this.secondCar = this.createCar(this.scale.width / 2 + 90, startY, 'car2', 2);
    } else {
      this.car = this.createCar(this.scale.width / 2, startY, 'car', 1);
    }
  }

  /**
   * Creates one car with the hitbox used on the starting grid.
   *
   * @param {number} x
   * @param {number} y
   * @param {string} texture - Key of the car picture.
   * @param {number} lane - Lane the car starts in.
   * @returns {Car}
   */
  createCar(x, y, texture, lane) {
    const car = new Car(this, x, y, texture, lane);
    car.body.setSize(car.displayWidth * 1.25, car.displayHeight * 1.25);
    return car;
  }

  /**
   * Scales and positions the starting banner and line relative to the road.
   *
   * @returns {void}
   */
  spawnStartingBanner() {
    const s = this.scale.height / 900; // 900 = höhe, auf der die werte gepasst haben
    const roadWidth = this.track1.displayWidth;

    //banner so breit wie die straße (im bild sind die pfosten 1404px auseinander)
    const bannerScale = roadWidth / 1404;
    const bannerY = this.track1.y + this.track1.displayHeight / 2 - 20 * s;

    const startingLine = new StartingBanner(this, this.track1.x, bannerY);
    startingLine.setScale(bannerScale);
    startingLine.setDepth(21);

    //checkerboard auf dem boden, unter dem auto (depth 10) aber über der straße (depth -1)
    //der streifen im bild ist 264px breit, liegt bei den füßen vom banner
    const lineScale = roadWidth / 264;
    const checkerboard = new StartingLine(this, this.track1.x, bannerY + 248 * bannerScale);
    checkerboard.setScale(lineScale, lineScale * 0.4); // breite, höhe
    checkerboard.setDepth(5);
  }

  /**
   * Replaces the previous countdown image with the selected texture.
   *
   * @param {string} key - Key of a loaded countdown image.
   * @returns {void}
   */
  showNumber(key) {
    if (this.number) {
      this.number.destroy();
    }
    this.number = this.add.image(this.scale.width / 2, this.scale.height * 0.2, key);
    this.number.setScale(0.8);
    this.number.setDepth(22);
  }

  /**
   * Vibrates every racing player's controller for one countdown step (3, 2, 1 or 'go').
   *
   * @param {3|2|1|'go'} step
   * @returns {void}
   */
  rumbleCountdown(step) {
    // Vibration is optional and must never hold up the countdown
    for (const player of this.racingPlayers()) {
      this.InputManager?.rumbleCountdown(player, step);
    }
  }

  /** @returns {number[]} Player numbers taking part in this race. */
  racingPlayers() {
    return this.secondCar ? [1, 2] : [1];
  }

  /**
   * Stops countdown sounds and requests gameplay once, preserving mode flags.
   *
   * @returns {void}
   */
  goToGame() {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    this.sound.stopByKey('countdown-3');
    this.sound.stopByKey('countdown-2');
    this.sound.stopByKey('countdown-1');
    this.sound.stopByKey('countdown-go');
    this.scene.start('GameScene', {
      isMultiplayer: this.isMultiplayer,
      isChristmas: this.isChristmas,
    });
  }

  /**
   * Checks for a completed start animation or a player request to skip the intro.
   *
   * @returns {void}
   */
  update() {
    if (this.car.y <= -300) {
      this.goToGame();
    }
    this.InputManager.update();
    if (this.engineIdling && !this.leaving) {
      for (const player of this.racingPlayers()) this.InputManager.rumbleHold(player, 'idle');
    }
    // Only Player 1 controls menus and skips
    if (this.InputManager.getControlsP1.button4 || this.InputManager.getControlsP1.button3) {
      this.goToGame();
    }
  }
}
