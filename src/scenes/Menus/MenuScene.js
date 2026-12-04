import Phaser from 'phaser';

import { preloadMenuSounds, playMenuClick, bindMenuFocusSounds } from '../../../audio/sounds.js';
import { preloadSceneMusic, playSceneMusic, continueSceneMusic } from '../../../audio/sounds.js';

import { positionAccessibleControls } from '../../accessibility/positionControls.js';
import { preserveNativeKeyboard } from '../../accessibility/nativeKeyboard.js';

import InputManager from '../../objects/InputManager.js';
import { tutorial } from '../../tutorial/Tutorial.js';
import {
  createSelectionOutline,
  updateSelectionOutline,
} from '../../objects/menuSelectionOutline.js';
import { createParallax } from '../../objects/parallax.js';
import {
  MAIN_MENU_NAVIGATION,
  menuMoveFeedback,
  nextMenuIndex,
} from '../../objects/menuNavigation.js';

export default class MenuScene extends Phaser.Scene {
  // Constructor
  constructor() {
    super('MenuScene');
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
    this.load.image(
      'homepage-hintergrund',
      'assets/images/homepage/default-homepage/background.webp',
    );
    this.load.image(
      'WeCreateCXChampions',
      'assets/images/homepage/default-homepage/we-create-cx-champions.png',
    );
    this.load.image('homepage-title', 'assets/images/homepage/default-homepage/sybit-kart.webp');
    this.load.image('homepage-play-btn', 'assets/images/homepage/default-homepage/play-button.png');
    this.load.image(
      'homepage-settings',
      'assets/images/homepage/default-homepage/settings-button.png',
    );
    this.load.image('homepage-car', 'assets/images/homepage/default-homepage/car.webp');
    this.load.image(
      'homepage-credits',
      'assets/images/homepage/default-homepage/credits-button.png',
    );
    this.load.image(
      'homepage-how-to-play',
      'assets/images/homepage/default-homepage/how-to-play-button.png',
    );
    this.load.image(
      'homepage-leaderboard-btn',
      'assets/images/gameover-scene-assets/leaderboard-button.png',
    );
    this.load.image(
      'leaderboard-homepage-btn',
      'assets/images/gameover-scene-assets/back-to-menu-button.png',
    );
    this.load.image('homepage-line', 'assets/images/homepage/default-homepage/line.png');
  }

  // Create scene
  create(data) {
    playSceneMusic(this, 'normal-menu-music', 1.3);
    console.log('PHASER.VERSION: ' + Phaser.VERSION);

    // Create InputManager instance and initialize it
    this.InputManager = new InputManager(this);
    this.InputManager.create();

    const playBtn = document.getElementById('start-game');
    const multiplayerBtn = document.getElementById('multiplayer-btn');
    const settingsBtn = document.getElementById('settings-btn');
    const creditBtn = document.getElementById('credit-btn');
    const leaderboardBtn = document.getElementById('leaderboard-btn');
    const tutorialBtn = document.getElementById('tutorial-btn');
    const menu = document.getElementById('accessible-ui');
    menu.hidden = false;

    const startGame = () => {
      playMenuClick(this);
      this.registry.set('gameMode', 'standard');
      this.scene.start('NameInputScene', { isMultiplayer: false });
    };

    const startMultiplayer = () => {
      playMenuClick(this);
      this.registry.set('isMultiplayer', true);
      this.registry.set('gameMode', 'standard');
      console.log('StartScene gameMode:', this.registry.get('gameMode'));
      this.scene.start('NameInputScene', { isMultiplayer: true });
    };

    this.startMultiplayer = startMultiplayer;
    const openSettings = () => {
      playMenuClick(this);
      this.scene.launch('PopUpScene');
    };

    const openLeaderboard = () => {
      playMenuClick(this);
      this.registry.set('gameMode', 'standard');
      this.scene.start('LeaderboardScene');
    };
    leaderboardBtn.addEventListener('click', openLeaderboard);
    [playBtn, multiplayerBtn, settingsBtn, creditBtn, leaderboardBtn, tutorialBtn].forEach(
      (button) => preserveNativeKeyboard(this, button),
    );

    const openCredits = () => {
      playMenuClick(this);
      this.scene.start('CreditsScene');
    };

    playBtn.addEventListener('click', startGame);
    const focusTarget = document.getElementById(data?.focusTarget ?? 'start-game');
    focusTarget.focus();

    multiplayerBtn.addEventListener('click', startMultiplayer);

    settingsBtn.addEventListener('click', openSettings);
    creditBtn.addEventListener('click', openCredits);

    this.events.once('shutdown', () => {
      playBtn.removeEventListener('click', startGame);
      multiplayerBtn.removeEventListener('click', startMultiplayer);
      settingsBtn.removeEventListener('click', openSettings);
      creditBtn.removeEventListener('click', openCredits);
      leaderboardBtn.removeEventListener('click', openLeaderboard);
      tutorialBtn.removeEventListener('click', openTutorial);
      menu.hidden = true;
    });

    // Interface for our lovely Sybit Kart Game

    const footer_btn_y = this.scale.height / 1.17;
    this.scaleFactor = Math.min(this.scale.width / 1920, this.scale.height / 1080);

    const background = this.add
      .image(this.scale.width / 2, this.scale.height / 2, 'homepage-hintergrund')
      .setDisplaySize(this.scale.width * 1.01, this.scale.height * 1.01)
      .setDepth(-2);

    this.add
      .image(this.scale.width / 2, this.scale.height / 1.12, 'homepage-line')
      .setDisplaySize(this.scale.width - 175, 1)
      .setDepth(-2);

    this.add
      .image(this.scale.width / 2, this.scale.height / 1.08, 'WeCreateCXChampions')
      .setOrigin(0.5)
      .setScale(0.3 * this.scaleFactor)
      .setDepth(-1);

    this.title = this.add
      .image(this.scale.width / 2, this.scale.height / 4, 'homepage-title')
      .setOrigin(0.5)
      .setScale(0.5 * this.scaleFactor)
      .setDepth(-1);

    this.play_button = this.add
      .image(this.scale.width / 5.7, this.scale.height / 1.9, 'homepage-play-btn')
      .setOrigin(0.5)
      .setScale(0.3 * this.scaleFactor)
      .setInteractive({ useHandCursor: true });

    const twoPlayerButton = this.add
      .image(this.scale.width / 5.7, this.scale.height / 1.9, 'homepage-2player')
      .setOrigin(0.5)
      .setScale(0.275 * this.scaleFactor)
      .setVisible(false)
      .setInteractive({ useHandCursor: true })
      .setDepth(-1);

    const settings_button = this.add
      .image(this.scale.width / 5.7, this.scale.height / 1.55, 'homepage-settings')
      .setOrigin(0.5)
      .setScale(0.3 * this.scaleFactor)
      .setInteractive({ useHandCursor: true });

    const creditsButton = this.add
      .image(this.scale.width / 1.14, footer_btn_y, 'homepage-credits')
      .setOrigin(0.5)
      .setScale(0.3 * this.scaleFactor)
      .setInteractive({ useHandCursor: true });

    const howToPlayScale = 0.2;
    const howToPlayButton = this.add
      .image(this.scale.width / 8, footer_btn_y, 'homepage-how-to-play')
      .setOrigin(0.5)
      .setScale(howToPlayScale * this.scaleFactor)
      .setInteractive({ useHandCursor: true });

    const homepageCar = this.add
      .image(this.scale.width, this.scale.height / 1.45, 'homepage-car')
      .setOrigin(0.5)
      .setScale(0.6 * this.scaleFactor);

    // Leaderboard button
    const leaderboardButton = this.add
      .image(this.scale.width / 2, this.scale.height / 1.17, 'homepage-leaderboard-btn')
      .setScale(0.24 * this.scaleFactor)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    // Leaderboard click listener
    leaderboardButton.on('pointerdown', openLeaderboard);

    leaderboardButton.on('pointerover', () => {
      this.tweens.add({
        targets: leaderboardButton,
        scaleX: 0.26 * this.scaleFactor,
        scaleY: 0.26 * this.scaleFactor,
        duration: 100,
      });
    });

    leaderboardButton.on('pointerout', () => {
      this.tweens.add({
        targets: leaderboardButton,
        scaleX: 0.24 * this.scaleFactor,
        scaleY: 0.24 * this.scaleFactor,
        duration: 100,
      });
    });

    // Parallax (background + car): follows the mouse, and glides to the controller's
    // selection (see update())
    this.parallax = createParallax(this, [
      { object: background, base: (w, h) => [w / 2, h / 2], factor: 0.01 },
      { object: homepageCar, base: (w, h) => [w, h / 1.45], factor: 0.015 },
    ]);

    // Some variables to keep track of the button states
    let isPlayHovered = false;
    let isTwoPlayerHovered = false;
    this.isMultiplayerSelected = false;
    let hideSubmenuEvent;
    const playOriginalY = this.play_button.y;
    const settingsOriginalY = settings_button.y;
    const creditsOriginalY = creditsButton.y;
    const howToPlayOriginalY = howToPlayButton.y;

    // Functions

    const cancelScheduledHide = () => {
      if (hideSubmenuEvent) {
        this.time.removeEvent(hideSubmenuEvent);
        hideSubmenuEvent = undefined;
      }
    };

    const scheduleHide = () => {
      cancelScheduledHide();

      hideSubmenuEvent = this.time.delayedCall(180, () => {
        hideSubmenuEvent = undefined;
        if (
          isPlayHovered ||
          isTwoPlayerHovered ||
          this.isMultiplayerSelected ||
          this.playSelectedByController ||
          document.activeElement === multiplayerBtn
        ) {
          return;
        }

        this.tweens.killTweensOf(twoPlayerButton);

        this.tweens.add({
          targets: twoPlayerButton,
          x: this.play_button.x,
          y: this.play_button.y,
          scaleX: 0.275 * this.scaleFactor,
          scaleY: 0.275 * this.scaleFactor,
          alpha: 0.7,
          duration: 180,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            if (
              !isPlayHovered &&
              !isTwoPlayerHovered &&
              document.activeElement !== multiplayerBtn &&
              !this.playSelectedByController
            ) {
              twoPlayerButton.setVisible(false);
              twoPlayerButton.setAlpha(1);
            }
          },
        });
      });
    };

    const revealTwoPlayerButton = () => {
      cancelScheduledHide();
      this.tweens.killTweensOf(twoPlayerButton);
      this.tweens.add({
        targets: twoPlayerButton,
        x: this.play_button.x + 325 * this.scaleFactor,
        scaleX: (0.278 + 0.02) * this.scaleFactor,
        scaleY: (0.278 + 0.02) * this.scaleFactor,
        duration: 220,
        ease: 'Sine.easeOut',
      });
      this.time.delayedCall(100, () => {
        twoPlayerButton.setVisible(true);
      });
    };

    this.selectMultiplayerOption = () => {
      this.isMultiplayerSelected = true;
      revealTwoPlayerButton();
    };

    this.clearMultiplayerOption = () => {
      this.isMultiplayerSelected = false;
      twoPlayerButton.setDepth(0);
      this.deselectButton(twoPlayerButton, 0.278);
      scheduleHide();
    };
    multiplayerBtn.addEventListener('focus', revealTwoPlayerButton);
    multiplayerBtn.addEventListener('blur', scheduleHide);
    this.events.once('shutdown', () => {
      multiplayerBtn.removeEventListener('focus', revealTwoPlayerButton);
      multiplayerBtn.removeEventListener('blur', scheduleHide);
    });

    this.play_button.on('pointerover', () => {
      isPlayHovered = true;
      revealTwoPlayerButton();
      this.selectButton(this.play_button);
    });

    this.play_button.on('pointerout', () => {
      isPlayHovered = false;
      this.deselectButton(this.play_button);

      if (twoPlayerButton.visible) {
        this.deselectButton(twoPlayerButton, 0.278);
      }
      scheduleHide();
    });

    twoPlayerButton.on('pointerover', () => {
      isTwoPlayerHovered = true;
      twoPlayerButton.setDepth(-1);
      cancelScheduledHide();
      if (!isPlayHovered && isTwoPlayerHovered) {
        this.selectButton(this.play_button);
      }
    });

    twoPlayerButton.on('pointerout', () => {
      isTwoPlayerHovered = false;
      isPlayHovered = false;
      twoPlayerButton.setDepth(0);
      if (twoPlayerButton.visible) {
        this.deselectButton(twoPlayerButton, 0.278);
      }
      scheduleHide();
      if (!isPlayHovered && !isTwoPlayerHovered) {
        this.deselectButton(this.play_button);
      }
    });

    settings_button.on('pointerover', () => {
      this.selectButton(settings_button);
    });

    settings_button.on('pointerout', () => {
      this.deselectButton(settings_button);
    });

    creditsButton.on('pointerover', () => {
      this.selectButton(creditsButton);
    });

    creditsButton.on('pointerout', () => {
      this.deselectButton(creditsButton);
    });

    settings_button.on('pointerout', () => {
      this.deselectButton(settings_button);
    });

    creditsButton.on('pointerout', () => {
      this.deselectButton(creditsButton);
    });

    howToPlayButton.on('pointerover', () => {
      this.selectButton(howToPlayButton, howToPlayScale);
    });

    howToPlayButton.on('pointerout', () => {
      this.deselectButton(howToPlayButton, howToPlayScale);
    });

    // Helper functions for button animations
    this.selectButton = (button, scale = 0.3) => {
      this.tweens.add({
        targets: button,
        scaleX: (scale + 0.02) * this.scaleFactor,
        scaleY: (scale + 0.02) * this.scaleFactor,
        duration: 50,
      });
    };

    this.deselectButton = (button, scale = 0.3) => {
      this.tweens.add({
        targets: button,
        scaleX: scale * this.scaleFactor,
        scaleY: scale * this.scaleFactor,
        duration: 50,
      });
    };

    // Click events
    const openTutorial = () => {
      playMenuClick(this);
      tutorial.open(this, {
        targets: { play: this.play_button, settings: settings_button, tutorial: howToPlayButton },
        startGame,
        returnFocus: tutorialBtn,
      });
    };
    tutorialBtn.addEventListener('click', openTutorial);
    howToPlayButton.on('pointerdown', openTutorial);

    positionAccessibleControls(this, [
      [playBtn, this.play_button],
      [multiplayerBtn, twoPlayerButton],
      [settingsBtn, settings_button],
      [creditBtn, creditsButton],
      [leaderboardBtn, leaderboardButton],
      [tutorialBtn, howToPlayButton],
    ]);

    this.play_button.on('pointerdown', startGame);

    twoPlayerButton.on('pointerdown', () => {
      startMultiplayer();
    });

    settings_button.on('pointerdown', openSettings);

    creditsButton.on('pointerdown', openCredits);
    bindMenuFocusSounds(this, [
      'start-game',
      'multiplayer-btn',
      'settings-btn',
      'credit-btn',
      'leaderboard-btn',
      'tutorial-btn',
    ]);

    // Menu button array and selected index
    this.menuButtons = [
      { button: this.play_button, y: playOriginalY, action: startGame },
      { button: settings_button, y: settingsOriginalY, action: openSettings },
      {
        button: howToPlayButton,
        y: howToPlayOriginalY,
        scale: howToPlayScale,
        action: openTutorial,
      },
      {
        button: leaderboardButton,
        y: footer_btn_y,
        scale: 0.24,
        action: openLeaderboard,
      },
      {
        button: creditsButton,
        y: creditsOriginalY,
        action: openCredits,
      },
    ];

    this.selectedIndex = 0;
    this.hasControllerSelection = false;
    this.previousHorizontalInput = { left: false, right: false };
    this.previousVerticalInput = { up: false, down: false };
    this.hasReadHorizontalInput = false;
    this.hasReadVerticalInput = false;

    // Outline showing where the controller is (drawn in update())
    this.twoPlayerButton = twoPlayerButton;
    this.revealTwoPlayerButton = revealTwoPlayerButton;
    this.hideTwoPlayerButton = scheduleHide;
    this.playSelectedByController = false;
    this.selectionOutline = createSelectionOutline(this);
  }

  update() {
    this.InputManager.update();
    const controls = this.InputManager.getControlsP1;
    const controllerInput =
      controls.padLeft ||
      controls.padRight ||
      controls.padUp ||
      controls.padDown ||
      controls.button3 ||
      controls.button4;
    if (this.InputManager.usingGamepad && controllerInput) {
      this.hasControllerSelection = true;
    }

    const outlineTarget = this.isMultiplayerSelected
      ? this.twoPlayerButton
      : this.menuButtons?.[this.selectedIndex]?.button;
    updateSelectionOutline(
      this,
      this.selectionOutline,
      outlineTarget,
      this.InputManager.usingGamepad && this.hasControllerSelection,
    );
    // Parallax follows the controller's selection like it follows the mouse
    if (this.InputManager.usingGamepad && this.hasControllerSelection) {
      this.parallax?.focusOn(outlineTarget);
    }
    // Only Player 1's controller navigates the menu
    const menuLeft = controls.padLeft;
    const menuRight = controls.padRight;
    const menuUp = controls.padUp;
    const menuDown = controls.padDown;
    const rightPressed =
      menuRight && this.hasReadHorizontalInput && !this.previousHorizontalInput.right;
    const leftPressed =
      menuLeft && this.hasReadHorizontalInput && !this.previousHorizontalInput.left;
    const downPressed = menuDown && this.hasReadVerticalInput && !this.previousVerticalInput.down;
    const upPressed = menuUp && this.hasReadVerticalInput && !this.previousVerticalInput.up;
    this.previousHorizontalInput.left = menuLeft;
    this.previousHorizontalInput.right = menuRight;
    this.previousVerticalInput.up = menuUp;
    this.previousVerticalInput.down = menuDown;
    this.hasReadHorizontalInput = true;
    this.hasReadVerticalInput = true;

    if (rightPressed && this.selectedIndex === 0) {
      this.selectMultiplayerOption();
      menuMoveFeedback(this);
    } else if (leftPressed && this.isMultiplayerSelected) {
      this.clearMultiplayerOption();
      menuMoveFeedback(this);
    }

    // Move along the on-screen layout (see MAIN_MENU_NAVIGATION)
    const direction =
      (upPressed && 'up') ||
      (downPressed && 'down') ||
      (leftPressed && 'left') ||
      (rightPressed && 'right') ||
      null;
    const nextIndex = direction
      ? nextMenuIndex(MAIN_MENU_NAVIGATION, this.selectedIndex, direction)
      : this.selectedIndex;
    if (nextIndex !== this.selectedIndex) {
      this.clearMultiplayerOption();
      menuMoveFeedback(this);
      this.deselectButton(
        this.menuButtons[this.selectedIndex].button,
        this.menuButtons[this.selectedIndex].scale,
      );
      this.selectedIndex = nextIndex;
      this.selectButton(
        this.menuButtons[this.selectedIndex].button,
        this.menuButtons[this.selectedIndex].scale,
      );
    }

    // While the controller is on Play, slide out the 2-player button like a mouse hover does
    const playSelected =
      this.selectedIndex === 0 && this.InputManager.usingGamepad && this.hasControllerSelection;
    if (playSelected !== this.playSelectedByController) {
      this.playSelectedByController = playSelected;
      if (playSelected) this.revealTwoPlayerButton();
      else this.hideTwoPlayerButton();
    }

    if (controls.button3 && !this.InputManager.keys.select.isDown) {
      if (this.selectedIndex === 0 && this.isMultiplayerSelected) {
        this.startMultiplayer();
      } else {
        this.menuButtons[this.selectedIndex].action?.();
      }
    } else if (controls.button4 && this.isMultiplayerSelected) {
      this.clearMultiplayerOption();
    }
  }
}
