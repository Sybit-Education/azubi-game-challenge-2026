import Phaser from 'phaser';

import { playMenuClick, bindMenuFocusSounds } from '../../../audio/sounds.js';

import { positionAccessibleControls } from '../../accessibility/positionControls.js';
import { preserveNativeKeyboard } from '../../accessibility/nativeKeyboard.js';

import InputManager from '../../objects/InputManager.js';
import {
  createSelectionOutline,
  updateSelectionOutline,
} from '../../objects/menuSelectionOutline.js';
import {
  MAIN_MENU_NAVIGATION,
  menuMoveFeedback,
  nextMenuIndex,
} from '../../objects/menuNavigation.js';

// Button sizes (multiplied with scaleFactor to fit the screen).
export const BUTTON_SCALE = 0.3;
export const HOW_TO_PLAY_SCALE = 0.2;
export const LEADERBOARD_SCALE = 0.24;
export const TWO_PLAYER_START_SCALE = 0.275; // while it hides behind the Play button
export const TWO_PLAYER_SCALE = 0.278; // while it is slid out
const SELECTED_EXTRA_SCALE = 0.02; // a selected button is this much bigger

const HIDE_SUBMENU_DELAY_MS = 180;

// Everything the standard main menu (MenuScene) and the Christmas main menu (ChristmasScene)
// have in common. Each of the two scenes still has its own preload() and create():
// there they load their own pictures and decide in which order the steps below run.
//
// A scene that extends this class has to
//   - create the buttons in its createImages(): this.playButton, this.twoPlayerButton,
//     this.settingsButton, this.creditsButton, this.howToPlayButton, this.leaderboardButton
//   - have the methods openSettings(), openCredits() and selectMultiplayerOption()
export default class MainMenuScene extends Phaser.Scene {
  // gameMode is 'standard' or 'christmas': the mode a game started from this menu gets.
  constructor(key, gameMode) {
    super(key);
    this.menuGameMode = gameMode;
    // The standard menu also shrinks the 2-player button while it slides back behind Play.
    this.shrinkTwoPlayerButtonOnHide = false;
  }

  createInput() {
    this.InputManager = new InputManager(this);
    this.InputManager.create();
  }

  // ---------- What the buttons do ----------

  startGame() {
    playMenuClick(this);
    this.registry.set('gameMode', this.menuGameMode);
    this.scene.start('NameInputScene', { isMultiplayer: false });
  }

  startMultiplayer() {
    playMenuClick(this);
    this.registry.set('isMultiplayer', true);
    this.registry.set('gameMode', this.menuGameMode);
    this.scene.start('NameInputScene', { isMultiplayer: true });
  }

  openLeaderboard() {
    playMenuClick(this);
    this.registry.set('gameMode', this.menuGameMode);
    this.scene.start('LeaderboardScene');
  }

  // ---------- HTML buttons (keyboard and screen reader) ----------

  // The invisible HTML buttons lie over the pictures, so the menu also works with the
  // keyboard and with a screen reader. They do the same as a click on the picture.
  connectHtmlButtons(data) {
    const menu = document.getElementById('accessible-ui');
    this.htmlButtons = {
      play: document.getElementById('start-game'),
      multiplayer: document.getElementById('multiplayer-btn'),
      settings: document.getElementById('settings-btn'),
      credits: document.getElementById('credit-btn'),
      leaderboard: document.getElementById('leaderboard-btn'),
    };

    const clickListeners = [
      [this.htmlButtons.play, () => this.startGame()],
      [this.htmlButtons.multiplayer, () => this.startMultiplayer()],
      [this.htmlButtons.settings, () => this.openSettings()],
      [this.htmlButtons.credits, () => this.openCredits()],
      [this.htmlButtons.leaderboard, () => this.openLeaderboard()],
    ];

    for (const [button, listener] of clickListeners) {
      button.addEventListener('click', listener);
      preserveNativeKeyboard(this, button);
    }

    menu.hidden = false;
    const focusTarget = document.getElementById(data?.focusTarget ?? 'start-game');
    focusTarget.focus();

    this.events.once('shutdown', () => {
      for (const [button, listener] of clickListeners) {
        button.removeEventListener('click', listener);
      }
      menu.hidden = true;
    });
  }

  // Puts the HTML buttons exactly over their pictures and plays the focus sound.
  connectHtmlButtonsToPictures() {
    positionAccessibleControls(this, [
      [this.htmlButtons.play, this.playButton],
      [this.htmlButtons.multiplayer, this.twoPlayerButton],
      [this.htmlButtons.settings, this.settingsButton],
      [this.htmlButtons.credits, this.creditsButton],
      [this.htmlButtons.leaderboard, this.leaderboardButton],
    ]);

    bindMenuFocusSounds(this, [
      'start-game',
      'multiplayer-btn',
      'settings-btn',
      'credit-btn',
      'leaderboard-btn',
    ]);
  }

  // ---------- Pictures ----------

  // A picture button in the usual size that reacts to the mouse.
  addMenuButton(x, y, texture, scale = BUTTON_SCALE) {
    return this.add
      .image(x, y, texture)
      .setOrigin(0.5)
      .setScale(scale * this.scaleFactor)
      .setInteractive({ useHandCursor: true });
  }

  // Makes a button a bit bigger (mouse over it, or selected with the controller).
  selectButton(button, scale = BUTTON_SCALE) {
    this.tweens.add({
      targets: button,
      scaleX: (scale + SELECTED_EXTRA_SCALE) * this.scaleFactor,
      scaleY: (scale + SELECTED_EXTRA_SCALE) * this.scaleFactor,
      duration: 50,
    });
  }

  deselectButton(button, scale = BUTTON_SCALE) {
    this.tweens.add({
      targets: button,
      scaleX: scale * this.scaleFactor,
      scaleY: scale * this.scaleFactor,
      duration: 50,
    });
  }

  // ---------- Mouse ----------

  addHoverEffect(button, scale = BUTTON_SCALE) {
    button.on('pointerover', () => {
      this.selectButton(button, scale);
    });

    button.on('pointerout', () => {
      this.deselectButton(button, scale);
    });
  }

  addLeaderboardHoverEffect() {
    const button = this.leaderboardButton;

    button.on('pointerover', () => {
      this.tweens.add({
        targets: button,
        scaleX: 0.26 * this.scaleFactor,
        scaleY: 0.26 * this.scaleFactor,
        duration: 100,
      });
    });

    button.on('pointerout', () => {
      this.tweens.add({
        targets: button,
        scaleX: LEADERBOARD_SCALE * this.scaleFactor,
        scaleY: LEADERBOARD_SCALE * this.scaleFactor,
        duration: 100,
      });
    });
  }

  // The mouse over Play slides out the 2-player button next to it.
  addPlayHoverEffects() {
    const playButton = this.playButton;
    const twoPlayerButton = this.twoPlayerButton;

    playButton.on('pointerover', () => {
      this.isPlayHovered = true;
      this.revealTwoPlayerButton();
      this.selectButton(playButton);
    });

    playButton.on('pointerout', () => {
      this.isPlayHovered = false;
      this.deselectButton(playButton);

      if (twoPlayerButton.visible) {
        this.deselectButton(twoPlayerButton, TWO_PLAYER_SCALE);
      }
      this.scheduleHide();
    });

    twoPlayerButton.on('pointerover', () => {
      this.isTwoPlayerHovered = true;
      twoPlayerButton.setDepth(-1);
      this.cancelScheduledHide();
      if (!this.isPlayHovered && this.isTwoPlayerHovered) {
        this.selectButton(playButton);
      }
    });

    twoPlayerButton.on('pointerout', () => {
      this.isTwoPlayerHovered = false;
      this.isPlayHovered = false;
      twoPlayerButton.setDepth(0);
      if (twoPlayerButton.visible) {
        this.deselectButton(twoPlayerButton, TWO_PLAYER_SCALE);
      }
      this.scheduleHide();
      if (!this.isPlayHovered && !this.isTwoPlayerHovered) {
        this.deselectButton(playButton);
      }
    });
  }

  addClickHandlers() {
    this.playButton.on('pointerdown', this.startGame, this);
    this.twoPlayerButton.on('pointerdown', this.startMultiplayer, this);
    this.settingsButton.on('pointerdown', this.openSettings, this);
    this.creditsButton.on('pointerdown', this.openCredits, this);
    this.leaderboardButton.on('pointerdown', this.openLeaderboard, this);
  }

  // ---------- The 2-player button that slides out of the Play button ----------

  createTwoPlayerSubmenu() {
    this.isPlayHovered = false;
    this.isTwoPlayerHovered = false;
    this.isMultiplayerSelected = false;
    this.hideSubmenuEvent = undefined;

    // Keyboard focus on the HTML 2-player button reveals the picture as well.
    const reveal = () => this.revealTwoPlayerButton();
    const hide = () => this.scheduleHide();
    const multiplayerBtn = this.htmlButtons.multiplayer;
    multiplayerBtn.addEventListener('focus', reveal);
    multiplayerBtn.addEventListener('blur', hide);
    this.events.once('shutdown', () => {
      multiplayerBtn.removeEventListener('focus', reveal);
      multiplayerBtn.removeEventListener('blur', hide);
    });
  }

  revealTwoPlayerButton() {
    this.cancelScheduledHide();
    this.tweens.killTweensOf(this.twoPlayerButton);
    this.tweens.add({
      targets: this.twoPlayerButton,
      x: this.playButton.x + 325 * this.scaleFactor,
      scaleX: (TWO_PLAYER_SCALE + SELECTED_EXTRA_SCALE) * this.scaleFactor,
      scaleY: (TWO_PLAYER_SCALE + SELECTED_EXTRA_SCALE) * this.scaleFactor,
      duration: 220,
      ease: 'Sine.easeOut',
    });
    this.time.delayedCall(100, () => {
      this.twoPlayerButton.setVisible(true);
    });
  }

  cancelScheduledHide() {
    if (this.hideSubmenuEvent) {
      this.time.removeEvent(this.hideSubmenuEvent);
      this.hideSubmenuEvent = undefined;
    }
  }

  // True while the mouse, the keyboard focus or the controller is on Play or 2-player.
  isPlaySubmenuInUse() {
    return (
      this.isPlayHovered ||
      this.isTwoPlayerHovered ||
      this.playSelectedByController ||
      document.activeElement === this.htmlButtons.multiplayer
    );
  }

  // Slides the 2-player button back behind Play a moment later, if nobody uses it by then.
  scheduleHide() {
    this.cancelScheduledHide();

    this.hideSubmenuEvent = this.time.delayedCall(HIDE_SUBMENU_DELAY_MS, () => {
      this.hideSubmenuEvent = undefined;
      if (this.isPlaySubmenuInUse() || this.isMultiplayerSelected) {
        return;
      }

      this.slideTwoPlayerButtonBack();
    });
  }

  slideTwoPlayerButtonBack() {
    const twoPlayerButton = this.twoPlayerButton;
    const slideBack = {
      targets: twoPlayerButton,
      x: this.playButton.x,
      y: this.playButton.y,
      alpha: 0.7,
      duration: 180,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        if (!this.isPlaySubmenuInUse()) {
          twoPlayerButton.setVisible(false);
          twoPlayerButton.setAlpha(1);
        }
      },
    };

    if (this.shrinkTwoPlayerButtonOnHide) {
      slideBack.scaleX = TWO_PLAYER_START_SCALE * this.scaleFactor;
      slideBack.scaleY = TWO_PLAYER_START_SCALE * this.scaleFactor;
    }

    this.tweens.killTweensOf(twoPlayerButton);
    this.tweens.add(slideBack);
  }

  clearMultiplayerOption() {
    this.isMultiplayerSelected = false;
    this.twoPlayerButton.setDepth(0);
    this.deselectButton(this.twoPlayerButton, TWO_PLAYER_SCALE);
    this.scheduleHide();
  }

  // ---------- Controller ----------

  // The buttons in the order the controller walks through them (see MAIN_MENU_NAVIGATION).
  createControllerMenu() {
    this.menuButtons = [
      { button: this.playButton, action: () => this.startGame() },
      { button: this.settingsButton, action: () => this.openSettings() },
      { button: this.howToPlayButton, scale: HOW_TO_PLAY_SCALE },
      {
        button: this.leaderboardButton,
        scale: LEADERBOARD_SCALE,
        action: () => this.openLeaderboard(),
      },
      { button: this.creditsButton, action: () => this.openCredits() },
    ];

    this.selectedIndex = 0;
    this.previousHorizontalInput = { left: false, right: false };
    this.previousVerticalInput = { up: false, down: false };
    this.hasReadHorizontalInput = false;
    this.hasReadVerticalInput = false;

    this.selectButton(this.menuButtons[0].button);

    // Outline showing where the controller is (drawn in update())
    this.playSelectedByController = false;
    this.selectionOutline = createSelectionOutline(this);
  }

  update() {
    this.InputManager.update();
    this.updateOutlineAndParallax();

    // Only Player 1's controller navigates the menu
    const controls = this.InputManager.getControlsP1;
    const pressed = this.readNewDirections(controls);

    this.updateMultiplayerOption(pressed);
    this.moveSelection(pressed);
    this.updatePlaySubmenuForController();
    this.handleConfirmAndBack(controls);
  }

  updateOutlineAndParallax() {
    const outlineTarget = this.isMultiplayerSelected
      ? this.twoPlayerButton
      : this.menuButtons?.[this.selectedIndex]?.button;
    updateSelectionOutline(
      this,
      this.selectionOutline,
      outlineTarget,
      this.InputManager.usingGamepad,
    );
    // Parallax follows the controller's selection like it follows the mouse
    if (this.InputManager.usingGamepad) this.parallax?.focusOn(outlineTarget);
  }

  // Which directions were pushed just now. A direction that is held down counts only once,
  // and nothing counts in the very first frame.
  readNewDirections(controls) {
    const pressed = {
      left: controls.padLeft && this.hasReadHorizontalInput && !this.previousHorizontalInput.left,
      right:
        controls.padRight && this.hasReadHorizontalInput && !this.previousHorizontalInput.right,
      up: controls.padUp && this.hasReadVerticalInput && !this.previousVerticalInput.up,
      down: controls.padDown && this.hasReadVerticalInput && !this.previousVerticalInput.down,
    };

    this.previousHorizontalInput.left = controls.padLeft;
    this.previousHorizontalInput.right = controls.padRight;
    this.previousVerticalInput.up = controls.padUp;
    this.previousVerticalInput.down = controls.padDown;
    this.hasReadHorizontalInput = true;
    this.hasReadVerticalInput = true;

    return pressed;
  }

  // Right on Play selects the 2-player option, left leaves it again.
  updateMultiplayerOption(pressed) {
    if (pressed.right && this.selectedIndex === 0) {
      this.selectMultiplayerOption();
      menuMoveFeedback(this);
    } else if (pressed.left && this.isMultiplayerSelected) {
      this.clearMultiplayerOption();
      menuMoveFeedback(this);
    }
  }

  // Move along the on-screen layout (see MAIN_MENU_NAVIGATION)
  moveSelection(pressed) {
    const direction =
      (pressed.up && 'up') ||
      (pressed.down && 'down') ||
      (pressed.left && 'left') ||
      (pressed.right && 'right') ||
      null;
    const nextIndex = direction
      ? nextMenuIndex(MAIN_MENU_NAVIGATION, this.selectedIndex, direction)
      : this.selectedIndex;

    if (nextIndex === this.selectedIndex) return;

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
  updatePlaySubmenuForController() {
    const playSelected = this.selectedIndex === 0 && this.InputManager.usingGamepad;
    if (playSelected === this.playSelectedByController) return;

    this.playSelectedByController = playSelected;
    if (playSelected) {
      this.revealTwoPlayerButton();
    } else {
      this.scheduleHide();
    }
  }

  handleConfirmAndBack(controls) {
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
