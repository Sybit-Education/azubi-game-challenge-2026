import { preloadMenuSounds, playMenuClick } from '../../../audio/sounds.js';
import { preloadSceneMusic, playSceneMusic, continueSceneMusic } from '../../../audio/sounds.js';

import { createParallax } from '../../objects/parallax.js';
import MainMenuScene, {
  HOW_TO_PLAY_SCALE,
  LEADERBOARD_SCALE,
  TWO_PLAYER_SCALE,
  TWO_PLAYER_START_SCALE,
} from './MainMenuScene.js';

const HOMEPAGE = 'assets/images/homepage/default-homepage';
const CHRISTMAS_HOMEPAGE = 'assets/images/homepage/weihnachts-homepage';

// The Christmas main menu. What it shares with the standard menu is in MainMenuScene.
export default class ChristmasScene extends MainMenuScene {
  constructor() {
    super('ChristmasScene', 'christmas');
  }

  // Keeps the menu music playing instead of restarting it (see continueSceneMusic)
  init() {
    continueSceneMusic(this, 'christmas-menu-music');
  }

  // Pre load images
  preload() {
    preloadMenuSounds(this);
    preloadSceneMusic(this, 'christmas-menu-music');
    this.load.image('christmas-homepage-2player', 'assets/images/homepage/2-multiplayer.png');
    this.load.image('christmas-homepage-hintergrund', `${HOMEPAGE}/background.png`);
    this.load.image('christmas-homepage-resonanz', `${HOMEPAGE}/resonanz.png`);
    this.load.image(
      'christmas-homepage-title',
      `${CHRISTMAS_HOMEPAGE}/sybit-kart-weihnachtsthema.png`,
    );
    this.load.image('christmas-homepage-lights', `${CHRISTMAS_HOMEPAGE}/die-lichterkette.png`);
    this.load.image('christmas-homepage-play-btn', `${HOMEPAGE}/play-button.png`);
    this.load.image('christmas-homepage-settings', `${HOMEPAGE}/settings-button.png`);
    this.load.image('christmas-homepage-trees', `${CHRISTMAS_HOMEPAGE}/bigger-trees.png`);
    this.load.image('christmas-homepage-car', `${HOMEPAGE}/car.png`);

    this.load.image('christmas-homepage-line', `${HOMEPAGE}/line.png`);
    this.load.image('christmas-homepage-credits', `${HOMEPAGE}/credits-button.png`);
    this.load.image('homepage-how-to-play', `${HOMEPAGE}/how-to-play-button.png`);
    this.load.image('homepage-credits', `${HOMEPAGE}/credits-button.png`);
    this.load.image(
      'homepage-leaderboard-btn',
      'assets/images/gameover-scene-assets/leaderboard-button.png',
    );
  }

  // Create scene
  create(data) {
    playSceneMusic(this, 'christmas-menu-music', 0.7);

    this.createInput();
    this.connectHtmlButtons(data);

    this.scaleFactor = Math.min(this.scale.width / 1920, this.scale.height / 1080);
    this.createImages();

    this.createTwoPlayerSubmenu();
    this.addPlayHoverEffects();
    this.addHoverEffect(this.settingsButton);
    this.addHoverEffect(this.creditsButton);
    this.addHoverEffect(this.howToPlayButton, HOW_TO_PLAY_SCALE);
    this.addLeaderboardHoverEffect();

    // Parallax (background, car, lights, trees at different depths): follows the mouse,
    // and glides to the controller's selection (see update())
    this.parallax = createParallax(this, [
      { object: this.background, base: (w, h) => [w / 2, h / 2], factor: 0.01 },
      { object: this.homepageCar, base: (w, h) => [w, h / 1.45], factor: 0.015 },
      { object: this.lightChain, base: (w, h) => [w / 2, h / 6], factor: 0.03 },
      { object: this.trees, base: (w, h) => [w / 3, h], factor: 0.0225 },
    ]);

    this.connectHtmlButtonsToPictures();
    this.addClickHandlers();
    this.twoPlayerHitbox.on('pointerdown', this.startMultiplayer, this);
    this.createControllerMenu();

    // The lights slowly fade out and in again, forever.
    this.tweens.add({
      targets: this.lightChain,
      alpha: 0.2,
      duration: 2000,
      yoyo: 0.5,
      repeat: -1,
    });
  }

  // The order matters: pictures that are created later are drawn on top.
  createImages() {
    const { width, height } = this.scale;
    const footerY = height / 1.17;

    this.background = this.add
      .image(width / 2, height / 2, 'christmas-homepage-hintergrund')
      .setDisplaySize(width * 1.01, height * 1.01)
      .setDepth(-100);

    this.add
      .image(width / 2, height / 1.12, 'christmas-homepage-line')
      .setDisplaySize(width - 175, 1)
      .setDepth(-2);

    this.add
      .image(width / 2, height / 3, 'christmas-homepage-title')
      .setOrigin(0.5)
      .setScale(0.5 * this.scaleFactor);

    this.lightChain = this.add
      .image(width / 2, height / 6, 'christmas-homepage-lights')
      .setOrigin(0.5)
      .setScale(0.7 * this.scaleFactor);

    this.settingsButton = this.addMenuButton(
      width / 5.7,
      height / 1.55,
      'christmas-homepage-settings',
    );
    this.playButton = this.addMenuButton(width / 5.7, height / 1.9, 'christmas-homepage-play-btn');

    this.twoPlayerButton = this.add
      .image(width / 5.7, height / 1.9, 'christmas-homepage-2player')
      .setOrigin(0.5)
      .setScale(TWO_PLAYER_START_SCALE * this.scaleFactor)
      .setDepth(-1)
      .setInteractive({ useHandCursor: true })
      .setVisible(false);

    this.creditsButton = this.addMenuButton(width / 1.14, footerY, 'homepage-credits');
    this.creditsButton.setDepth(3);

    this.add
      .image(width / 1.3, footerY * 1.1, 'christmas-homepage-resonanz')
      .setOrigin(0.5)
      .setScale(0.4 * this.scaleFactor);

    this.trees = this.add
      .image(width / 3, height, 'christmas-homepage-trees')
      .setOrigin(0.5, 1)
      .setScale(0.3 * this.scaleFactor);

    this.howToPlayButton = this.addMenuButton(
      width / 8,
      footerY,
      'homepage-how-to-play',
      HOW_TO_PLAY_SCALE,
    );

    this.homepageCar = this.add
      .image(width, height / 1.45, 'christmas-homepage-car')
      .setOrigin(0.5)
      .setScale(0.3 * this.scaleFactor);

    this.leaderboardButton = this.addMenuButton(
      width / 2,
      height / 1.17,
      'homepage-leaderboard-btn',
      LEADERBOARD_SCALE,
    );

    // An invisible, slightly bigger click area behind the 2-player button.
    const hitAreaPadding = 12;
    this.twoPlayerHitbox = this.add
      .rectangle(
        this.twoPlayerButton.x,
        this.twoPlayerButton.y,
        this.twoPlayerButton.displayWidth + hitAreaPadding * 2,
        this.twoPlayerButton.displayHeight + hitAreaPadding * 2,
        0xff0000,
        0,
      )
      .setOrigin(0.5)
      .setDepth(-2)
      .setInteractive();
  }

  openSettings() {
    playMenuClick(this);
    this.scene.launch('PopUpScene');
    this.scene.bringToTop('PopUpScene');
  }

  openCredits() {
    playMenuClick(this);
    this.registry.set('gameMode', 'christmas');
    this.scene.start('CreditsScene');
  }

  // The controller moved from Play to the 2-player option.
  selectMultiplayerOption() {
    this.isMultiplayerSelected = true;
    this.revealTwoPlayerButton();
    this.twoPlayerButton.setDepth(1);
    this.selectButton(this.twoPlayerButton, TWO_PLAYER_SCALE);
  }
}
