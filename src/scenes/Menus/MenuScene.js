import { preloadMenuSounds, playMenuClick } from '../../../audio/sounds.js';
import { preloadSceneMusic, playSceneMusic, continueSceneMusic } from '../../../audio/sounds.js';

import { createParallax } from '../../objects/parallax.js';
import MainMenuScene, {
  HOW_TO_PLAY_SCALE,
  LEADERBOARD_SCALE,
  TWO_PLAYER_START_SCALE,
} from './MainMenuScene.js';

const HOMEPAGE = 'assets/images/homepage/default-homepage';
const GAMEOVER = 'assets/images/gameover-scene-assets';

// The standard main menu. What it shares with the Christmas menu is in MainMenuScene.
export default class MenuScene extends MainMenuScene {
  constructor() {
    super('MenuScene', 'standard');
    this.shrinkTwoPlayerButtonOnHide = true;
  }

  // Keeps the menu music playing instead of restarting it (see continueSceneMusic)
  init() {
    continueSceneMusic(this, 'normal-menu-music');
  }

  // Pre load images
  preload() {
    preloadMenuSounds(this);
    preloadSceneMusic(this, 'normal-menu-music');
    this.load.image('homepage-2player', 'assets/images/homepage/2-multiplayer.png');
    this.load.image('homepage-hintergrund', `${HOMEPAGE}/background.png`);
    this.load.image('WeCreateCXChampions', `${HOMEPAGE}/we-create-cx-champions.png`);
    this.load.image('homepage-title', `${HOMEPAGE}/sybit-kart.png`);
    this.load.image('homepage-play-btn', `${HOMEPAGE}/play-button.png`);
    this.load.image('homepage-settings', `${HOMEPAGE}/settings-button.png`);
    this.load.image('homepage-car', `${HOMEPAGE}/car.png`);
    this.load.image('homepage-credits', `${HOMEPAGE}/credits-button.png`);
    this.load.image('homepage-how-to-play', `${HOMEPAGE}/how-to-play-button.png`);
    this.load.image('homepage-leaderboard-btn', `${GAMEOVER}/leaderboard-button.png`);
    this.load.image('leaderboard-homepage-btn', `${GAMEOVER}/back-to-menu-button.png`);
    this.load.image('homepage-line', `${HOMEPAGE}/line.png`);
  }

  // Create scene
  create(data) {
    playSceneMusic(this, 'normal-menu-music', 1.3);

    this.createInput();
    this.connectHtmlButtons(data);

    // Interface for our lovely Sybit Kart Game
    this.scaleFactor = Math.min(this.scale.width / 1920, this.scale.height / 1080);
    this.createImages();
    this.addLeaderboardHoverEffect();

    // Parallax (background + car): follows the mouse, and glides to the controller's
    // selection (see update())
    this.parallax = createParallax(this, [
      { object: this.background, base: (w, h) => [w / 2, h / 2], factor: 0.01 },
      { object: this.homepageCar, base: (w, h) => [w, h / 1.45], factor: 0.015 },
    ]);

    this.createTwoPlayerSubmenu();
    this.addPlayHoverEffects();
    this.addHoverEffect(this.settingsButton);
    this.addHoverEffect(this.creditsButton);
    this.addHoverEffect(this.howToPlayButton, HOW_TO_PLAY_SCALE);

    this.connectHtmlButtonsToPictures();
    this.addClickHandlers();
    this.createControllerMenu();
  }

  // The order matters: pictures that are created later are drawn on top.
  createImages() {
    const { width, height } = this.scale;
    const footerY = height / 1.17;

    this.background = this.add
      .image(width / 2, height / 2, 'homepage-hintergrund')
      .setDisplaySize(width * 1.01, height * 1.01)
      .setDepth(-2);

    this.add
      .image(width / 2, height / 1.12, 'homepage-line')
      .setDisplaySize(width - 175, 1)
      .setDepth(-2);

    this.add
      .image(width / 2, height / 1.08, 'WeCreateCXChampions')
      .setOrigin(0.5)
      .setScale(0.3 * this.scaleFactor)
      .setDepth(-1);

    this.title = this.add
      .image(width / 2, height / 4, 'homepage-title')
      .setOrigin(0.5)
      .setScale(0.5 * this.scaleFactor)
      .setDepth(-1);

    this.playButton = this.addMenuButton(width / 5.7, height / 1.9, 'homepage-play-btn');

    this.twoPlayerButton = this.add
      .image(width / 5.7, height / 1.9, 'homepage-2player')
      .setOrigin(0.5)
      .setScale(TWO_PLAYER_START_SCALE * this.scaleFactor)
      .setVisible(false)
      .setInteractive({ useHandCursor: true })
      .setDepth(-1);

    this.settingsButton = this.addMenuButton(width / 5.7, height / 1.55, 'homepage-settings');
    this.creditsButton = this.addMenuButton(width / 1.14, footerY, 'homepage-credits');
    this.howToPlayButton = this.addMenuButton(
      width / 8,
      footerY,
      'homepage-how-to-play',
      HOW_TO_PLAY_SCALE,
    );

    this.homepageCar = this.add
      .image(width, height / 1.45, 'homepage-car')
      .setOrigin(0.5)
      .setScale(0.3 * this.scaleFactor);

    this.leaderboardButton = this.addMenuButton(
      width / 2,
      height / 1.17,
      'homepage-leaderboard-btn',
      LEADERBOARD_SCALE,
    );
  }

  openSettings() {
    playMenuClick(this);
    this.scene.launch('PopUpScene');
  }

  openCredits() {
    playMenuClick(this);
    this.scene.start('CreditsScene');
  }

  // The controller moved from Play to the 2-player option.
  selectMultiplayerOption() {
    this.isMultiplayerSelected = true;
    this.revealTwoPlayerButton();
  }
}
