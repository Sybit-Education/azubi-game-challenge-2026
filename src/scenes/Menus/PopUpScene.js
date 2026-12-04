import Phaser from 'phaser';

import InputManager from '../../objects/InputManager.js';
import {
  preloadMenuSounds,
  playMenuClick,
  bindMenuFocusSounds,
  setMusicVolume,
} from '../../../audio/sounds.js';
import { menuMoveFeedback } from '../../objects/menuNavigation.js';
import {
  addButtonPrompt,
  BUTTON_PROMPT_SIZE,
  buttonPromptWidth,
  preloadButtonPrompts,
  updateButtonPromptPressed,
} from '../../objects/buttonPrompts.js';
import { positionAccessibleControls } from '../../accessibility/positionControls.js';
import {
  DEFAULT_SETTINGS,
  JOYCON_CONTROLS,
  setSetting,
  VIBRATION_LEVELS,
} from '../../settings/gameSettings.js';
import { rumble } from '../../objects/rumble.js';
import { createSettingsTextures } from '../../objects/settingsTextures.js';

const MUSIC_VOLUME_STEP = 5;

// What screen readers say for each Joy-Con controls choice
const JOYCON_SPOKEN = {
  joystick: 'full joystick: stick steers, up gives gas, down brakes',
  pedals: 'stick steers, SL brakes, SR gives gas',
};

// Phaser listens on window, so these events must not bubble out of the HTML dialog
const NATIVE_INPUT_EVENTS = ['mousedown', 'mouseup', 'touchstart', 'touchend', 'keydown', 'keyup'];

const byId = (id) => document.getElementById(id);

export default class PopUpScene extends Phaser.Scene {
  constructor() {
    super('PopUpScene');
  }

  preload() {
    preloadMenuSounds(this);
    preloadButtonPrompts(this);
    this.load.image('settingsBackground', 'assets/images/homepage/settings-menu/background.webp');
    this.load.image('xButton', 'assets/images/homepage/settings-menu/x.png');
    this.load.image('switchCircle', 'assets/images/homepage/settings-menu/switch-circle.png');
    this.load.image('closeLabel', 'assets/images/homepage/settings-menu/close-label.png');
  }

  create() {
    this.InputManager = new InputManager(this);
    this.InputManager.create();

    // Pause the menu behind the settings
    this.parentScenes = ['MenuScene', 'ChristmasScene'].filter((key) => this.scene.isActive(key));
    this.parentScenes.forEach((key) => this.scene.pause(key));
    this.scene.bringToTop();
    createSettingsTextures(this);

    const { width, height } = this.scale;
    const s = Phaser.Math.Clamp(Math.min(width / 1920, height / 1080), 0.6, 1);
    const padding = Math.max(24, Math.min(width, height) * 0.06);
    const rowY = (row) => height * 0.2 + 120 * s * row;
    this.scaleFactor = s;
    this.buttonScale = 0.3 * s;
    this.panelObjects = [];
    this.htmlListeners = [];
    this.selectedIndex = 0;
    this.closing = false;

    const background = this.add.image(width * 0.8, 0, 'settingsBackground').setOrigin(0.5);
    background.displayWidth = width / 2.5;
    this.left = background.x - background.displayWidth / 2 + padding;
    this.right = background.x + background.displayWidth / 2 - padding;

    // Dim the game behind the settings panel
    this.dim = this.add
      .rectangle(0, 0, width, height, 0x000000, 0.48)
      .setOrigin(0)
      .setInteractive()
      .setAlpha(0);
    this.dim.on('pointerdown', () => this.close());

    this.closeButton = this.add
      .image(background.x * 1.225, height * 0.05, 'xButton')
      .setScale(0.4 * s)
      .setOrigin(1, 0)
      .setDepth(9999)
      .setInteractive({ useHandCursor: true });
    this.closeButton.on('pointerdown', () => this.close());

    const title = this.add
      .image(background.x, padding, 'settingsLabel')
      .setScale(0.3 * s)
      .setOrigin(0.5);
    const closeLabel = this.add
      .image(background.x, rowY(3) * 2, 'closeLabel')
      .setScale(0.66 * s)
      .setOrigin(0.5);
    this.closePrompt = addButtonPrompt(this, 'y', BUTTON_PROMPT_SIZE * s);
    this.selectPrompt = addButtonPrompt(this, 'x', BUTTON_PROMPT_SIZE * s);
    this.panelObjects.push(background, this.closeButton, this.selectPrompt, title, closeLabel);

    this.createAccessibilityRow(rowY(0));
    this.createGameModeRow(rowY(1));
    this.createJoyConRow(rowY(2));
    this.createMusicVolumeRow(rowY(3));
    // Haptic feedback comes last, so its dropdown opens into the free space below
    this.createVibrationRow(rowY(4));
    this.setupDialog();
    this.input.keyboard.once('keydown-M', () => this.close());

    this.hasControllerSelection = true;
    this.lastUp = false;
    this.lastDown = false;
    this.readInput = false;
    this.slideIn();
    this.dialog.showModal();
  }

  update() {
    this.InputManager.update();
    this.updateButtonPrompts();
    const controls = this.InputManager.getControlsP1;
    const controllerInput =
      controls.padUp || controls.padDown || controls.button3 || controls.button4;
    if (this.InputManager.usingGamepad && controllerInput) {
      this.hasControllerSelection = true;
    }

    // Only react to the moment up / down is pressed, and not on the first frame
    const upPressed = controls.up && this.readInput && !this.lastUp;
    const downPressed = controls.down && this.readInput && !this.lastDown;
    this.lastUp = controls.up;
    this.lastDown = controls.down;
    this.readInput = true;

    if (upPressed || downPressed) {
      this.selectedIndex += upPressed ? -1 : 1;
      this.updateSelection();
      menuMoveFeedback(this);
    } else if (controls.button3) {
      const { button, press } = this.navigationItems()[this.selectedIndex];
      press();
      this.updateSelection();
      if (button !== this.accessibilitySwitch) this.pressEffect(button);
    } else if (controls.button4) {
      this.close();
    }
  }

  addLabel(y, texture) {
    const label = this.add
      .image(this.left, y, texture)
      .setScale(0.35 * this.scaleFactor)
      .setOrigin(0);
    this.panelObjects.push(label);
    return label;
  }

  // A button anchored at its top-right corner
  addButton(y, texture, x = this.right) {
    const button = this.add
      .image(x, y, texture)
      .setScale(this.buttonScale)
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    this.panelObjects.push(button);
    return button;
  }

  // HTML elements outlive the scene, so every listener is removed again on shutdown
  listen(element, event, handler) {
    element.addEventListener(event, handler);
    this.htmlListeners.push(() => element.removeEventListener(event, handler));
  }

  // Grows a Phaser button while the mouse is over the HTML button on top of it
  hoverHtml(element, button, scale = this.buttonScale, hoverScale = 1.06) {
    const grow = (hovered) => {
      const factor = hovered ? hoverScale : button === this.selectedButton ? 1.06 : 1;
      this.tweens.add({ targets: button, scale: scale * factor, duration: 100 });
    };
    this.listen(element, 'mouseenter', () => grow(true));
    this.listen(element, 'mouseleave', () => grow(false));
    this.listen(element, 'mousedown', () => this.pressEffect(button));
  }

  // Click effect: the button goes down and back up
  pressEffect(button) {
    this.tweens.add({ targets: button, scale: button.scale * 0.97, duration: 50, yoyo: true });
  }

  // Accessibility mode

  createAccessibilityRow(y) {
    const scale = 0.37 * this.scaleFactor;
    this.addLabel(y, 'accessibilityModeLabel');
    this.accessibilityEnabled = this.registry.get('accessibility enabled') ?? false;
    this.switchHovered = false;

    this.accessibilitySwitch = this.add
      .image(this.right, y, this.accessibilityEnabled ? 'switchOn' : 'switchOff')
      .setScale(scale)
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    this.switchWidth = this.accessibilitySwitch.displayWidth;
    this.switchHeight = this.accessibilitySwitch.displayHeight;
    this.accessibilityKnob = this.add
      .image(this.knobX(1), y + this.switchHeight / 2, 'switchCircle')
      .setScale(scale)
      .setInteractive({ useHandCursor: true });
    this.panelObjects.push(this.accessibilitySwitch, this.accessibilityKnob);
    this.accessibilitySwitch.on('pointerdown', () => this.toggleAccessibility());
    this.accessibilityKnob.on('pointerdown', () => this.toggleAccessibility());

    this.accessibilityToggle = byId('accessible-toggle');
    this.accessibilityToggle.checked = this.accessibilityEnabled;
    this.listen(this.accessibilityToggle, 'change', () => {
      playMenuClick(this);
      this.setAccessibility(this.accessibilityToggle.checked);
    });
    this.listen(this.accessibilityToggle, 'keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) this.accessibilityToggle.click();
      }
    });
    this.listen(this.accessibilityToggle, 'mouseenter', () => {
      this.switchHovered = true;
      this.updateSwitch();
    });
    this.listen(this.accessibilityToggle, 'mouseleave', () => {
      this.switchHovered = false;
      this.updateSwitch();
    });
    positionAccessibleControls(this, [[this.accessibilityToggle, this.accessibilitySwitch]]);
  }

  toggleAccessibility() {
    playMenuClick(this);
    this.setAccessibility(!this.accessibilityEnabled);
  }

  setAccessibility(enabled) {
    this.accessibilityEnabled = enabled;
    this.registry.set('accessibility enabled', enabled);
    setSetting('accessibilityMode', enabled);
    this.accessibilityToggle.checked = enabled;
    this.accessibilitySwitch.setTexture(enabled ? 'switchOn' : 'switchOff');
    this.updateSwitch();
  }

  // Grows the switch while hovered or selected and moves the knob to on / off
  updateSwitch() {
    const selected =
      this.hasControllerSelection && this.selectedButton === this.accessibilitySwitch;
    const grow = this.switchHovered || selected ? 1.06 : 1;
    const scale = 0.37 * this.scaleFactor * grow;
    const sw = this.accessibilitySwitch;
    this.tweens.killTweensOf([sw, this.accessibilityKnob]);
    this.tweens.add({ targets: sw, scale, duration: 100 });
    this.tweens.add({
      targets: this.accessibilityKnob,
      x: this.knobX(grow),
      y: sw.y + (this.switchHeight * grow) / 2,
      scale,
      duration: 100,
    });
  }

  knobX(grow) {
    const sw = this.accessibilitySwitch;
    const height = this.switchHeight * grow;
    return this.accessibilityEnabled
      ? sw.x - height / 2
      : sw.x - this.switchWidth * grow + height / 2;
  }

  // Game mode: the current mode shows in the row, the other one opens below it

  createGameModeRow(y) {
    this.addLabel(y, 'gameModeLabel');
    this.isChristmasMode = this.registry.get('gameMode') === 'christmas';
    this.modeDropdownOpen = false;

    this.standardModeButton = this.addButton(y, this.modeTexture(this.isChristmasMode));
    this.christmasModeButton = this.addButton(y, this.modeTexture(!this.isChristmasMode));
    this.christmasModeButton.setAlpha(0);
    this.christmasModeButton.input.enabled = false;
    this.modeY = y;
    this.modeDropdownY = y + this.standardModeButton.displayHeight + 10;
    this.standardModeButton.on('pointerdown', () => this.toggleModeDropdown());
    this.christmasModeButton.on('pointerdown', () => this.switchGameMode());

    this.modeHtml = byId('game-mode-menu');
    this.otherModeHtml = byId('christmas-mode-choice');
    this.listen(this.modeHtml, 'click', () => this.toggleModeDropdown());
    this.listen(this.otherModeHtml, 'click', () => this.switchGameMode());
    this.hoverHtml(this.modeHtml, this.standardModeButton);
    this.hoverHtml(this.otherModeHtml, this.christmasModeButton);
    positionAccessibleControls(this, [
      [this.modeHtml, this.standardModeButton],
      [this.otherModeHtml, this.christmasModeButton],
    ]);
    this.updateGameModeHtml();
  }

  modeTexture(christmas) {
    return christmas ? 'christmasModeButton' : 'standardModeButton';
  }

  toggleModeDropdown() {
    playMenuClick(this);
    this.modeDropdownOpen = !this.modeDropdownOpen;
    this.christmasModeButton.input.enabled = this.modeDropdownOpen;
    this.tweens.killTweensOf(this.christmasModeButton);
    this.tweens.add({
      targets: this.christmasModeButton,
      y: this.modeDropdownOpen ? this.modeDropdownY : this.modeY,
      alpha: this.modeDropdownOpen ? 1 : 0,
      duration: 150,
      ease: 'Power2',
    });
    this.updateGameModeHtml();
  }

  // Saves the other mode and swaps the menu behind the settings, which stay open
  switchGameMode() {
    const oldScene = this.isChristmasMode ? 'ChristmasScene' : 'MenuScene';
    const newScene = this.isChristmasMode ? 'MenuScene' : 'ChristmasScene';
    this.isChristmasMode = !this.isChristmasMode;
    const mode = this.isChristmasMode ? 'christmas' : 'standard';

    playMenuClick(this);
    this.registry.set('gameMode', mode);
    setSetting('gameMode', mode);
    this.sound.play('christmas-whoosh', { volume: 0.2 });
    this.sound.play('winter-wind', { volume: 0.1 });

    this.scene.stop(oldScene);
    this.scene.launch(newScene);
    // Pause the new menu once it's created, so it ignores input behind the settings
    this.scene.get(newScene).events.once('create', () => {
      if (this.scene.isActive(newScene)) this.scene.pause(newScene);
    });
    this.parentScenes = [newScene];

    // Close the dropdown with the new mode shown in the row
    this.standardModeButton.setTexture(this.modeTexture(this.isChristmasMode));
    this.christmasModeButton.setTexture(this.modeTexture(!this.isChristmasMode));
    this.modeDropdownOpen = false;
    this.tweens.killTweensOf(this.christmasModeButton);
    this.christmasModeButton.setAlpha(0).setY(this.modeY).setScale(this.buttonScale);
    this.christmasModeButton.input.enabled = false;
    this.updateGameModeHtml();
    this.select(this.standardModeButton);
  }

  updateGameModeHtml() {
    const current = this.isChristmasMode ? 'Christmas' : 'standard';
    const other = this.isChristmasMode ? 'Standard' : 'Christmas';
    this.modeHtml.setAttribute('aria-label', `Game mode: ${current}`);
    this.modeHtml.setAttribute('aria-expanded', String(this.modeDropdownOpen));
    this.otherModeHtml.setAttribute('aria-label', `${other} mode`);
    this.otherModeHtml.hidden = !this.modeDropdownOpen;
    this.otherModeHtml.disabled = !this.modeDropdownOpen;
  }

  // Joy-Con controls: one button that switches to the other choice

  createJoyConRow(y) {
    const label = this.addLabel(y, 'joyConControlsLabel');
    this.joyConControls = this.registry.get('joyConControls') ?? DEFAULT_SETTINGS.joyConControls;
    this.joyConInfo = this.addLabel(
      y + label.displayHeight + 10 * this.scaleFactor,
      `joyConControlsInfo-${this.joyConControls}`,
    );
    this.joyConButton = this.addButton(y, `joyConControlsButton-${this.joyConControls}`);
    this.joyConButton.on('pointerdown', () => this.toggleJoyConControls());

    this.joyConHtml = byId('joycon-controls-setting');
    this.hoverHtml(this.joyConHtml, this.joyConButton);
    this.listen(this.joyConHtml, 'click', () => this.toggleJoyConControls());
    positionAccessibleControls(this, [[this.joyConHtml, this.joyConButton]]);
    this.updateJoyConControls();
  }

  toggleJoyConControls() {
    const index = JOYCON_CONTROLS.indexOf(this.joyConControls);
    this.joyConControls = JOYCON_CONTROLS[(index + 1) % JOYCON_CONTROLS.length];
    this.registry.set('joyConControls', this.joyConControls);
    setSetting('joyConControls', this.joyConControls);
    this.updateJoyConControls();
    playMenuClick(this);
  }

  updateJoyConControls() {
    this.joyConInfo.setTexture(`joyConControlsInfo-${this.joyConControls}`);
    this.joyConButton.setTexture(`joyConControlsButton-${this.joyConControls}`);
    const spoken = JOYCON_SPOKEN[this.joyConControls];
    this.joyConHtml.setAttribute('aria-label', `Joy-Con controls: ${spoken}`);
  }

  // Music volume: [-] 50% [+], with room for the Joy-Con icon left of each button

  createMusicVolumeRow(y) {
    this.addLabel(y, 'musicVolumeLabel');
    this.volumePlus = this.addButton(y, 'musicVolumeButtonPlus');
    const buttonSize = this.volumePlus.displayWidth;
    const spacing = 110 * this.scaleFactor;
    const textX = this.right - buttonSize - spacing;
    this.volumeText = this.add
      .text(textX, y + buttonSize / 2, `${this.registry.get('musicVolume')}%`, {
        fontFamily: 'Tiny5',
        fontSize: `${40 * this.scaleFactor}px`,
      })
      .setOrigin(0.5);
    this.volumeMinus = this.addButton(y, 'musicVolumeButtonMinus', textX - spacing);
    this.panelObjects.push(this.volumeText);
    this.volumeMinus.on('pointerdown', () => this.changeMusicVolume(-MUSIC_VOLUME_STEP));
    this.volumePlus.on('pointerdown', () => this.changeMusicVolume(MUSIC_VOLUME_STEP));

    const minusHtml = byId('music-volume-down');
    const plusHtml = byId('music-volume-up');
    this.volumeStatus = byId('music-volume-status');
    this.listen(minusHtml, 'click', () => this.changeMusicVolume(-MUSIC_VOLUME_STEP));
    this.listen(plusHtml, 'click', () => this.changeMusicVolume(MUSIC_VOLUME_STEP));
    this.hoverHtml(minusHtml, this.volumeMinus);
    this.hoverHtml(plusHtml, this.volumePlus);
    positionAccessibleControls(this, [
      [minusHtml, this.volumeMinus],
      [plusHtml, this.volumePlus],
    ]);
  }

  changeMusicVolume(change) {
    const volume = Phaser.Math.Clamp(this.registry.get('musicVolume') + change, 0, 100);
    playMenuClick(this);
    this.registry.set('musicVolume', volume);
    setSetting('musicVolume', volume);
    setMusicVolume(volume);
    this.volumeText.setText(`${volume}%`);
    this.volumeStatus.textContent = `Music volume ${volume} percent`;
  }

  // Haptic feedback: a dropdown with one button per slot. The top slot shows the
  // current level, the slots below show the other levels while the dropdown is open.

  createVibrationRow(y) {
    const label = this.addLabel(y, 'hapticFeedbackLabel');
    this.addLabel(y + label.displayHeight + 10 * this.scaleFactor, 'hapticFeedbackInfo');
    this.vibration = this.registry.get('vibration') ?? DEFAULT_SETTINGS.vibration;
    this.vibrationOpen = false;
    this.vibrationY = y;

    const htmlIds = ['vibration-setting', 'vibration-choice-1', 'vibration-choice-2'];
    this.vibrationButtons = [];
    this.vibrationHtml = [];
    htmlIds.forEach((id, slot) => {
      const button = this.addButton(y, 'hapticButton-full');
      const html = byId(id);
      button.on('pointerdown', () => this.pressVibration(slot));
      this.listen(html, 'click', () => this.pressVibration(slot));
      this.hoverHtml(html, button);
      positionAccessibleControls(this, [[html, button]]);
      this.vibrationButtons.push(button);
      this.vibrationHtml.push(html);
    });
    this.updateVibration(false);
  }

  // The current level first, then the others
  vibrationLevels() {
    return [this.vibration, ...VIBRATION_LEVELS.filter((level) => level !== this.vibration)];
  }

  pressVibration(slot) {
    if (slot === 0) {
      playMenuClick(this);
      this.vibrationOpen = !this.vibrationOpen;
      this.updateVibration();
      return;
    }

    this.vibration = this.vibrationLevels()[slot];
    this.registry.set('vibration', this.vibration);
    setSetting('vibration', this.vibration);
    // Applied right away, so the click below can already be felt
    rumble.setLevel(this.vibration);
    this.vibrationOpen = false;
    this.updateVibration();
    this.select(this.vibrationButtons[0]);
    playMenuClick(this);
  }

  updateVibration(animate = true) {
    const levels = this.vibrationLevels();
    const step = 147 * this.buttonScale + 10;

    this.vibrationButtons.forEach((button, slot) => {
      const level = levels[slot];
      const shown = slot === 0 || this.vibrationOpen;
      const y = this.vibrationY + (this.vibrationOpen ? slot * step : 0);
      const html = this.vibrationHtml[slot];

      // The current level gets a small arrow
      button.setTexture(slot === 0 ? `hapticButton-${level}-current` : `hapticButton-${level}`);
      button.input.enabled = shown;
      if (!shown) button.setScale(this.buttonScale);
      this.tweens.killTweensOf(button);
      if (animate) {
        this.tweens.add({
          targets: button,
          y,
          alpha: shown ? 1 : 0,
          duration: 150,
          ease: 'Power2',
        });
      } else {
        button.setY(y).setAlpha(shown ? 1 : 0);
      }

      if (slot === 0) {
        html.setAttribute('aria-label', `Haptic feedback: ${level}`);
        html.setAttribute('aria-expanded', String(this.vibrationOpen));
      } else {
        html.textContent = level;
        html.setAttribute('aria-label', `Haptic feedback ${level}`);
        html.hidden = !shown;
        html.disabled = !shown;
      }
    });
  }

  // Dialog: closing, and keeping key presses on the HTML buttons away from Phaser

  setupDialog() {
    this.dialog = byId('settings-dialog');
    const closeHtml = byId('close-settings');

    const stopPhaserInput = (event) => {
      if (event.target.closest('button, input, select')) event.stopPropagation();
    };
    NATIVE_INPUT_EVENTS.forEach((name) => this.listen(this.dialog, name, stopPhaserInput));
    this.listen(this.dialog, 'keydown', (event) => {
      if (event.key.toLowerCase() === 'm') this.close();
    });
    this.listen(this.dialog, 'cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.listen(closeHtml, 'click', () => this.close());
    this.hoverHtml(closeHtml, this.closeButton, 0.4 * this.scaleFactor, 1.2);
    positionAccessibleControls(this, [[closeHtml, this.closeButton]]);

    bindMenuFocusSounds(this, [
      'close-settings',
      'accessible-toggle',
      'game-mode-menu',
      'joycon-controls-setting',
      'music-volume-down',
      'music-volume-up',
      'vibration-setting',
    ]);

    this.events.once('shutdown', () => {
      this.htmlListeners.forEach((remove) => remove());
      this.volumeStatus.textContent = '';
      this.dialog.close();
      byId('settings-btn').focus();
    });
  }

  // Controller / keyboard navigation

  // The buttons up / down move through, top to bottom as on screen
  navigationItems() {
    const items = [
      { button: this.accessibilitySwitch, press: () => this.toggleAccessibility() },
      { button: this.standardModeButton, press: () => this.toggleModeDropdown() },
    ];
    if (this.modeDropdownOpen) {
      items.push({ button: this.christmasModeButton, press: () => this.switchGameMode() });
    }
    items.push(
      { button: this.joyConButton, press: () => this.toggleJoyConControls() },
      { button: this.volumeMinus, press: () => this.changeMusicVolume(-MUSIC_VOLUME_STEP) },
      { button: this.volumePlus, press: () => this.changeMusicVolume(MUSIC_VOLUME_STEP) },
    );
    this.vibrationButtons.forEach((button, slot) => {
      if (slot === 0 || this.vibrationOpen) {
        items.push({ button, press: () => this.pressVibration(slot) });
      }
    });
    return items;
  }

  select(button) {
    this.selectedIndex = this.navigationItems().findIndex((item) => item.button === button);
    this.updateSelection();
  }

  // Grows the selected button and shrinks the others back
  updateSelection() {
    const items = this.navigationItems();
    this.selectedIndex = Phaser.Math.Wrap(this.selectedIndex, 0, items.length);
    this.selectedButton = items[this.selectedIndex].button;

    for (const { button } of items) {
      if (button === this.accessibilitySwitch) {
        this.updateSwitch();
      } else {
        const selected = this.hasControllerSelection && button === this.selectedButton;
        const grow = selected ? 1.06 : 1;
        this.tweens.add({ targets: button, scale: this.buttonScale * grow, duration: 100 });
      }
    }
  }

  // Joy-Con icons: Y left of the close button, X left of the selected button
  updateButtonPrompts() {
    const show = Boolean(this.InputManager.showJoyConPrompts);
    this.placePrompt(this.closePrompt, this.closeButton, show);
    const selected = this.navigationItems()[this.selectedIndex]?.button;
    this.placePrompt(
      this.selectPrompt,
      selected,
      show && this.hasControllerSelection && Boolean(selected),
    );
  }

  placePrompt(prompt, button, visible) {
    updateButtonPromptPressed(prompt, this.InputManager.getControlsP1);
    prompt.setVisible(visible);
    if (!visible) return;
    const bounds = button.getBounds();
    const gap = 12 * this.scaleFactor;
    prompt.setPosition(bounds.left - gap - buttonPromptWidth(prompt) / 2, bounds.centerY);
  }

  // Slide in / out

  slideIn() {
    const width = this.scale.width;
    this.tweens.add({ targets: this.dim, alpha: 1, duration: 200 });
    this.panelObjects.forEach((object) => (object.x += width));
    this.tweens.add({
      targets: this.panelObjects,
      x: `-=${width}`,
      duration: 200,
      ease: 'Cubic.easeOut',
    });
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    playMenuClick(this);
    this.InputManager.rumbleBack();
    this.tweens.add({
      targets: this.panelObjects,
      x: `+=${this.scale.width}`,
      duration: 200,
      ease: 'Cubic.easeIn',
    });
    this.tweens.add({
      targets: this.dim,
      alpha: 0,
      duration: 200,
      onComplete: () => {
        this.scene.stop();
        this.parentScenes.forEach((key) => {
          this.scene.get(key).InputManager?.resetButtonStates();
          this.scene.resume(key);
        });
      },
    });
  }
}
