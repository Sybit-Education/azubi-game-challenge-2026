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
import { createSettingsTextures, HAPTIC_LABELS } from '../../objects/settingsTextures.js';

// ---------------------------------------------------------------------------
// UI constants
// ---------------------------------------------------------------------------
const SCALE_CLOSE_BTN = 0.4;
const SCALE_LABEL = 0.3;
const SCALE_LABEL_LARGE = 0.35;
const SCALE_SWITCH = 0.37;
const SCALE_CLOSE_LABEL = 0.66;
const SCALE_MODE_BTN = 0.3;

// Dropdown buttons use generated textures the size of the game mode button PNG
const OPTION_BUTTON = { width: 804, height: 147 };
const INFO_GAP = 10; // between a setting's label and its info line

// Settings with a few fixed choices, shown as pill buttons: either a dropdown, or with
// `toggle: true` one button that switches straight to the next choice when pressed.
// To add another one: add it here, to gameSettings.js, to settingsTextures.js
// (label, info line, buttons) and its hidden HTML buttons to index.html.
const OPTION_SETTINGS = {
  joyConControls: {
    options: JOYCON_CONTROLS,
    toggle: true,
    // Textures from settingsTextures.js; the info line explains the current choice
    labelTexture: 'joyConControlsLabel',
    infoTexture: (option) => `joyConControlsInfo-${option}`,
    buttonTexture: 'joyConControlsButton',
    // What screen readers say
    name: 'Joy-Con controls',
    spoken: {
      joystick: 'full joystick: stick steers, up gives gas, down brakes',
      pedals: 'stick steers, SL brakes, SR gives gas',
    },
    // Hidden HTML button in index.html (a toggle only needs one)
    htmlIds: ['joycon-controls-setting'],
  },
  vibration: {
    options: VIBRATION_LEVELS,
    labelTexture: 'hapticFeedbackLabel',
    infoTexture: 'hapticFeedbackInfo',
    buttonTexture: 'hapticButton',
    name: 'Haptic feedback',
    spoken: Object.fromEntries(
      Object.entries(HAPTIC_LABELS).map(([level, text]) => [level, text.toLowerCase()]),
    ),
    htmlIds: ['vibration-setting', 'vibration-choice-1', 'vibration-choice-2'],
    // Applied right away, so choosing FULL can be felt on the next click
    apply: (level) => rumble.setLevel(level),
  },
};

const MUSIC_VOLUME_STEP = 10;

const DIM_ALPHA = 0.48;
const ROW_GAP_BASE = 120;
const DROPDOWN_GAP = 10;
const HOVER_SCALE_FACTOR = 1.06;
const TWEEN_DURATION_FAST = 100;
const TWEEN_DURATION_MID = 150;
const TWEEN_DURATION_SLOW = 200;

// Phaser reads native DOM events on window; these must not bubble from the HTML dialog.
const NATIVE_INPUT_EVENTS = ['mousedown', 'mouseup', 'touchstart', 'touchend', 'keydown', 'keyup'];

export default class PopUpScene extends Phaser.Scene {
  constructor() {
    super('PopUpScene');
  }

  // -------------------------------------------------------------------------
  // Phaser lifecycle
  // -------------------------------------------------------------------------

  /** Loads all assets required by the settings panel. */
  preload() {
    preloadMenuSounds(this);
    preloadButtonPrompts(this);
    this.load.image('settingsBackground', 'assets/images/homepage/settings-menu/background.png');
    this.load.image('xButton', 'assets/images/homepage/settings-menu/x.png');
    this.load.image('switchCircle', 'assets/images/homepage/settings-menu/switch-circle.png');
    this.load.image('closeLabel', 'assets/images/homepage/settings-menu/close-label.png');
  }

  /**
   * Initialises the settings panel: builds the layout, wires up all
   * event handlers and opens the HTML dialog.
   */
  create() {
    this._setupInputManager();
    this._pauseParentScenes();
    this.scene.bringToTop();

    const { width, height } = this.scale;
    this._uiScale = Phaser.Math.Clamp(Math.min(width / 1920, height / 1080), 0.6, 1);

    this._html = this._getHtmlElements();
    // Labels and buttons with text, drawn in one font instead of loaded PNGs
    createSettingsTextures(this);
    this._initGameModeState();
    this._initAccessibilityState();

    this._closing = false;
    this._buildLayout(width, height);
    this._setupGameModeDropdown();
    this._setupAccessibilitySwitch();
    this._setupCloseHandlers();
    this._setupHtmlEventHandlers();
    this._setupGamepadNavigation();
    this._createButtonPrompts();
    this._animateIn(width);

    this._html.dialog.showModal();
  }

  /**
   * Highlights the currently selected navigation item and resets all others.
   * Called after `selectedIndex` changes.
   */
  updateGamepadSelection() {
    const items = this.navigationItems;
    this.selectedIndex = Phaser.Math.Wrap(this.selectedIndex, 0, items.length);

    items.forEach((item, index) => {
      const selected = index === this.selectedIndex;
      if (item.applySelection) {
        item.applySelection(selected);
      } else {
        this.tweens.add({
          targets: item.button,
          scale: selected ? item.scale * HOVER_SCALE_FACTOR : item.scale,
          duration: TWEEN_DURATION_FAST,
        });
      }
    });
  }

  /**
   * Phaser game loop — polls gamepad/keyboard input each frame and delegates
   * to the appropriate navigation action.
   */
  update() {
    this.InputManager.update();
    this._updateButtonPrompts();
    const controls = this.InputManager.getControlsP1;
    const items = this.navigationItems;
    const upPressed = controls.up && this._hasReadVerticalInput && !this._previousUp;
    const downPressed = controls.down && this._hasReadVerticalInput && !this._previousDown;
    this._previousUp = controls.up;
    this._previousDown = controls.down;
    this._hasReadVerticalInput = true;

    if (upPressed) {
      this.selectedIndex = Phaser.Math.Wrap(this.selectedIndex - 1, 0, items.length);
      this.updateGamepadSelection();
      menuMoveFeedback(this);
    } else if (downPressed) {
      this.selectedIndex = Phaser.Math.Wrap(this.selectedIndex + 1, 0, items.length);
      this.updateGamepadSelection();
      menuMoveFeedback(this);
    } else if (controls.button3) {
      items[this.selectedIndex].action();
      this.updateGamepadSelection();
    } else if (controls.button4) {
      // Y closes the settings (the X button itself isn't in the controller navigation)
      this._close();
    }
  }

  // -------------------------------------------------------------------------
  // Initialisation helpers
  // -------------------------------------------------------------------------

  /** Joy-Con button icons: Y next to the close button, X next to the selected item. */
  _createButtonPrompts() {
    const size = BUTTON_PROMPT_SIZE * this._uiScale;
    this._promptGap = 12 * this._uiScale;
    this._closePrompt = addButtonPrompt(this, 'y', size);
    this._selectPrompt = addButtonPrompt(this, 'x', size);
  }

  /**
   * Places the icons left of their buttons every frame, so they follow the
   * slide-in/out animation and the gamepad selection. Shown only while a
   * Joy-Con was the last input.
   */
  _updateButtonPrompts() {
    if (!this._closePrompt) return;
    const show = Boolean(this.InputManager.showJoyConPrompts);
    const controls = this.InputManager.getControlsP1;
    updateButtonPromptPressed(this._closePrompt, controls);
    updateButtonPromptPressed(this._selectPrompt, controls);
    const placeLeftOf = (prompt, button) => {
      const bounds = button.getBounds();
      prompt.setPosition(
        bounds.left - this._promptGap - buttonPromptWidth(prompt) / 2,
        bounds.centerY,
      );
    };

    placeLeftOf(this._closePrompt, this._closeButton);
    this._closePrompt.setVisible(show);

    const selected = this.navigationItems?.[this.selectedIndex]?.button;
    const showSelect = show && Boolean(selected);
    if (showSelect) placeLeftOf(this._selectPrompt, selected);
    this._selectPrompt.setVisible(showSelect);
  }

  /** Creates and initialises the InputManager for this scene. */
  _setupInputManager() {
    this.InputManager = new InputManager(this);
    this.InputManager.create();
  }

  /** Pauses whichever of MenuScene / ChristmasScene is currently active. */
  _pauseParentScenes() {
    this.parentSceneKeys = ['MenuScene', 'ChristmasScene'].filter((key) =>
      this.scene.isActive(key),
    );
    this.parentSceneKeys.forEach((key) => this.scene.pause(key));
  }

  /**
   * Returns an object containing all HTML elements the scene interacts with.
   * Centralises every `document.getElementById` call in one place.
   * @returns {{ settingsBtn: HTMLElement, closeSettingsBtn: HTMLElement, dialog: HTMLDialogElement, accessibilityToggle: HTMLInputElement, gameModeMenu: HTMLButtonElement, christmasModeChoice: HTMLButtonElement }}
   */
  _getHtmlElements() {
    return {
      settingsBtn: document.getElementById('settings-btn'),
      closeSettingsBtn: document.getElementById('close-settings'),
      dialog: document.getElementById('settings-dialog'),
      accessibilityToggle: document.getElementById('accessible-toggle'),
      gameModeMenu: document.getElementById('game-mode-menu'),
      christmasModeChoice: document.getElementById('christmas-mode-choice'),
      musicVolumeDown: document.getElementById('music-volume-down'),
      musicVolumeUp: document.getElementById('music-volume-up'),
      musicVolumeStatus: document.getElementById('music-volume-status'),
    };
  }

  /**
   * Reads the current game-mode from the registry, derives helper flags
   * and sets the initial ARIA attributes on the HTML controls.
   */
  _initGameModeState() {
    const { gameModeMenu, christmasModeChoice } = this._html;

    const currentGameMode = this.registry.get('gameMode') ?? 'standard';
    this._isChristmasMode = currentGameMode === 'christmas';
    this._isDropdownOpen = false;

    this._updateGameModeLabels();
    gameModeMenu.setAttribute('aria-expanded', 'false');
    christmasModeChoice.hidden = true;
    christmasModeChoice.disabled = true;
  }

  /** Tells screen readers which game mode is active and which one can be chosen. */
  _updateGameModeLabels() {
    const { gameModeMenu, christmasModeChoice } = this._html;

    gameModeMenu.setAttribute(
      'aria-label',
      `Game mode: ${this._isChristmasMode ? 'Christmas' : 'standard'}`,
    );
    christmasModeChoice.setAttribute(
      'aria-label',
      `${this._isChristmasMode ? 'Standard' : 'Christmas'} mode`,
    );
  }

  /** Reads the persisted accessibility setting and resets hover/selection flags. */
  _initAccessibilityState() {
    this._accessibilityEnabled = this.registry.get('accessibility enabled') ?? false;
    this._switchHovered = false;
    this._switchSelected = false;
  }

  // -------------------------------------------------------------------------
  // Layout
  // -------------------------------------------------------------------------

  /**
   * Creates all Phaser game objects (background, buttons, labels, switch)
   * and computes layout coordinates.
   * Also populates `this._panelObjects` for slide animations.
   * @param {number} width  Canvas width in pixels.
   * @param {number} height Canvas height in pixels.
   */
  _buildLayout(width, height) {
    const s = this._uiScale;
    const padding = Math.max(24, Math.min(width, height) * 0.06);
    const rowGap = ROW_GAP_BASE * s;
    const row1Y = height * 0.2;
    const row2Y = row1Y + rowGap;
    const joyConControlsY = row1Y + rowGap * 2;
    const musicVolumeY = row1Y + rowGap * 3;
    // Vibration comes last, so its dropdown opens into the free space below
    const vibrationY = row1Y + rowGap * 4;
    const closeLabelY = (row1Y + rowGap * 3) * 2;

    const background = this.add.image(width * 0.8, 0, 'settingsBackground').setOrigin(0.5);
    background.displayWidth = width / 2.5;

    const popupLeft = background.x - background.displayWidth / 2;
    const popupRight = background.x + background.displayWidth / 2;
    const leftColumn = popupLeft + padding;
    const rightColumn = popupRight - padding;

    // Dim backdrop — clicking outside closes the panel
    this._dim = this.add
      .rectangle(0, 0, width, height, 0x000000, DIM_ALPHA)
      .setOrigin(0)
      .setInteractive()
      .setAlpha(0);
    this._dim.on('pointerdown', () => this._close());

    // Close (X) button
    this._closeButton = this.add
      .image(background.x * 1.225, height * 0.05, 'xButton')
      .setScale(SCALE_CLOSE_BTN * s)
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    this._closeButton.setDepth(9999);

    // Static decorative labels
    const settingsLabel = this.add
      .image(background.x, padding, 'settingsLabel')
      .setScale(SCALE_LABEL * s)
      .setOrigin(0.5);

    const accessibilityLabel = this.add
      .image(leftColumn, row1Y, 'accessibilityModeLabel')
      .setScale(SCALE_LABEL_LARGE * s)
      .setOrigin(0);

    const gamemodeLabel = this.add
      .image(leftColumn, row2Y, 'gameModeLabel')
      .setScale(SCALE_LABEL_LARGE * s)
      .setOrigin(0);

    this._closeLabel = this.add
      .image(background.x, closeLabelY, 'closeLabel')
      .setScale(SCALE_CLOSE_LABEL * s)
      .setOrigin(0.5);

    this._buildAccessibilitySwitch(rightColumn, row1Y);

    // Dropdown settings, top to bottom (see OPTION_SETTINGS)
    this._optionRows = [
      this._buildOptionRow('joyConControls', leftColumn, rightColumn, joyConControlsY),
      this._buildOptionRow('vibration', leftColumn, rightColumn, vibrationY),
    ];

    this._buildGameModeButtons(rightColumn, row2Y);
    const musicVolumeLabel = this._buildMusicVolumeRow(leftColumn, rightColumn, musicVolumeY);
    this._assignGameModeButtonRoles();

    // Collect all panel objects for the slide-in/out animation
    this._panelObjects = [
      background,
      this._closeButton,
      settingsLabel,
      accessibilityLabel,
      gamemodeLabel,
      this._closeLabel,
      this._accessibilitySwitch,
      this._accessibilityKnob,
      this._standardModeButton,
      this._christmasModeButton,
      musicVolumeLabel,
      this._musicVolumeButtonPlus,
      this._musicVolumeButtonMinus,
      this._musicVolumeText,
      ...this._optionRows.flatMap((row) => [row.label, row.info, ...Object.values(row.buttons)]),
    ];
  }

  /** The on/off switch for the accessibility mode and its round knob. */
  _buildAccessibilitySwitch(rightColumn, y) {
    const s = this._uiScale;

    // Accessibility toggle switch
    this._accessibilitySwitch = this.add
      .image(rightColumn, y, 'switchOff')
      .setScale(SCALE_SWITCH * s)
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });

    this._accessibilityKnob = this.add
      .image(rightColumn, y, 'switchCircle')
      .setScale(SCALE_SWITCH * s)
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });
  }

  /** Both game-mode buttons, on top of each other in the same row. */
  _buildGameModeButtons(rightColumn, y) {
    const s = this._uiScale;

    // Game-mode buttons — active one is shown, inactive one slides down as dropdown
    this._standardModeButton = this.add
      .image(rightColumn, y, 'standardModeButton')
      .setScale(SCALE_MODE_BTN * s)
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });

    this._christmasModeButton = this.add
      .image(rightColumn, y, 'christmasModeButton')
      .setOrigin(1, 0)
      .setScale(SCALE_MODE_BTN * s)
      .setAlpha(0)
      .setInteractive();
  }

  /**
   * Decides which game-mode button is the visible one: the active mode is shown,
   * the other one slides down as the dropdown choice.
   */
  _assignGameModeButtonRoles() {
    this._activeModeButton = this._isChristmasMode
      ? this._christmasModeButton
      : this._standardModeButton;
    this._inactiveModeButton = this._isChristmasMode
      ? this._standardModeButton
      : this._christmasModeButton;
    this._inactiveModeButton.setAlpha(0);
    this._activeModeButton.setAlpha(1);

    this._dropdownClosedY = this._activeModeButton.y;
    this._dropdownOpenY =
      this._activeModeButton.y + this._activeModeButton.displayHeight + DROPDOWN_GAP;
  }

  /**
   * The music volume row: label, [-] 50% [+].
   * @returns {Phaser.GameObjects.Image} The label, for the slide animation.
   */
  _buildMusicVolumeRow(leftColumn, rightColumn, y) {
    const s = this._uiScale;

    // Music volume: [-] 50% [+]
    const label = this.add
      .image(leftColumn, y, 'musicVolumeLabel')
      .setScale(SCALE_LABEL_LARGE * s)
      .setOrigin(0);

    this._musicVolumeButtonPlus = this.add
      .image(rightColumn, y, 'musicVolumeButtonPlus')
      .setOrigin(1, 0)
      .setScale(SCALE_MODE_BTN * s)
      .setInteractive();

    const buttonSize = this._musicVolumeButtonPlus.displayWidth;
    // Room on both sides of the text for the controller button icon (52 px + gap)
    const spacing = 110 * s;
    const textX = rightColumn - buttonSize - spacing;

    this._musicVolumeText = this.add
      .text(textX, y + buttonSize / 2, '', {
        fontFamily: 'Tiny5',
        fontSize: `${40 * s}px`,
      })
      .setOrigin(0.5);

    this._musicVolumeButtonMinus = this.add
      .image(textX - spacing, y, 'musicVolumeButtonMinus')
      .setOrigin(1, 0)
      .setScale(SCALE_MODE_BTN * s)
      .setInteractive();

    this._updateMusicVolumeText();

    return label;
  }

  // -------------------------------------------------------------------------
  // Music volume
  // -------------------------------------------------------------------------

  _changeMusicVolume(delta) {
    const volume = Phaser.Math.Clamp(this.registry.get('musicVolume') + delta, 0, 100);
    playMenuClick(this);
    this.registry.set('musicVolume', volume);
    setSetting('musicVolume', volume);
    setMusicVolume(volume);
    this._updateMusicVolumeText();
    this._html.musicVolumeStatus.textContent = `Music volume ${volume} percent`; // screen readers
  }

  _updateMusicVolumeText() {
    this._musicVolumeText.setText(`${this.registry.get('musicVolume')}%`);
  }

  // -------------------------------------------------------------------------
  // Game-mode dropdown
  // -------------------------------------------------------------------------

  /** Attaches pointerdown handlers to the active/inactive game-mode buttons. */
  _setupGameModeDropdown() {
    this._activeModeButton.on('pointerdown', () => this._toggleDropdown());
    this._inactiveModeButton.on('pointerdown', () => this._chooseAlternateMode());
  }

  /**
   * Persists the chosen game mode to both the Phaser registry and local settings.
   * @param {'standard'|'christmas'} mode
   */
  _applyGameMode(mode) {
    this.registry.set('gameMode', mode);
    setSetting('gameMode', mode);
  }

  /**
   * Saves the mode, swaps the background scene and updates PopUpScene in-place.
   * PopUpScene stays open — no full reload needed.
   * @param {'standard'|'christmas'} mode
   */
  _switchToMode(mode) {
    playMenuClick(this);
    this._applyGameMode(mode);
    this.sound.play('christmas-whoosh', { volume: 0.2 });
    this.sound.play('winter-wind', { volume: 0.1 });

    // Swap the background scene behind PopUpScene
    const oldParent = this._isChristmasMode ? 'ChristmasScene' : 'MenuScene';
    const newParent = this._isChristmasMode ? 'MenuScene' : 'ChristmasScene';

    this.scene.stop(oldParent);
    this.scene.launch(newParent);

    // Pause the new parent once it has finished its own create() cycle,
    // so it doesn't process input while PopUpScene is in the foreground.
    const newScene = this.scene.get(newParent);
    newScene.events.once('create', () => {
      if (this.scene.isActive(newParent)) this.scene.pause(newParent);
    });

    this.parentSceneKeys = [newParent];

    // Update mode state and refresh the UI in-place
    this._isChristmasMode = mode === 'christmas';
    this._updateModeButtons();
  }

  /** Switches to whichever mode is currently *not* active. */
  _chooseAlternateMode() {
    this._switchToMode(this._isChristmasMode ? 'standard' : 'christmas');
  }

  /**
   * Swaps the active/inactive game-mode buttons, updates ARIA labels,
   * repositions the HTML overlay controls and rebuilds gamepad navigation.
   * Called after a mode switch while PopUpScene remains open.
   */
  _updateModeButtons() {
    // Close dropdown first if it was open
    if (this._isDropdownOpen) {
      this._isDropdownOpen = false;
      this._updateDropdownHtml();
      this._updateDropdownVisual();
    }

    // Remove old Phaser pointerdown handlers
    this._activeModeButton.off('pointerdown');
    this._inactiveModeButton.off('pointerdown');

    // Swap references
    [this._activeModeButton, this._inactiveModeButton] = [
      this._inactiveModeButton,
      this._activeModeButton,
    ];

    // Kill any lingering tweens (e.g. from a dropdown close tween that was
    // still running on what is now the active button)
    this.tweens.killTweensOf(this._activeModeButton);
    this.tweens.killTweensOf(this._inactiveModeButton);

    // Reset both buttons to the original row after swapping their roles.
    this._activeModeButton.setAlpha(1);
    this._activeModeButton.setY(this._dropdownClosedY);
    this._inactiveModeButton.setAlpha(0).setY(this._dropdownClosedY);

    // Re-attach Phaser pointerdown
    this._setupGameModeDropdown();

    // Keep the main row fixed, even after repeated mode switches.
    this._dropdownOpenY =
      this._dropdownClosedY + this._activeModeButton.displayHeight + DROPDOWN_GAP;

    this._updateGameModeLabels();

    // Reposition accessible HTML overlay controls
    positionAccessibleControls(this, this._accessibleControlPairs());

    // Rebuild and reset gamepad navigation
    this._rebuildNavigationItems();
    this.updateGamepadSelection();
  }

  /** Toggles the game-mode dropdown open/closed and rebuilds navigation items. */
  _toggleDropdown() {
    playMenuClick(this);
    this._isDropdownOpen = !this._isDropdownOpen;
    this._updateDropdownHtml();
    this._updateDropdownVisual();
    this._rebuildNavigationItems();
  }

  /** Syncs ARIA attributes and the hidden/disabled state of the HTML choice button. */
  _updateDropdownHtml() {
    const { gameModeMenu, christmasModeChoice } = this._html;
    gameModeMenu.setAttribute('aria-expanded', String(this._isDropdownOpen));
    christmasModeChoice.hidden = !this._isDropdownOpen;
    christmasModeChoice.disabled = !this._isDropdownOpen;
  }

  /** Tweens the inactive mode button into or out of the dropdown position. */
  _updateDropdownVisual() {
    const btn = this._inactiveModeButton;
    this.tweens.killTweensOf(btn);
    this.tweens.add({
      targets: btn,
      y: this._isDropdownOpen ? this._dropdownOpenY : this._dropdownClosedY,
      alpha: this._isDropdownOpen ? 1 : 0,
      duration: TWEEN_DURATION_MID,
      ease: 'Power2',
    });
  }

  // -------------------------------------------------------------------------
  // Accessibility switch
  // -------------------------------------------------------------------------

  /**
   * Measures the switch widget, positions the knob for the current state
   * and attaches pointerdown listeners.
   */
  _setupAccessibilitySwitch() {
    const sw = this._accessibilitySwitch;
    const knob = this._accessibilityKnob;

    this._switchBaseScale = SCALE_SWITCH * this._uiScale;
    this._switchBaseWidth = sw.displayWidth;
    this._switchBaseHeight = sw.displayHeight;

    sw.setTexture(this._accessibilityEnabled ? 'switchOn' : 'switchOff');
    knob.x = this._accessibilityEnabled
      ? sw.x - sw.displayHeight / 2
      : sw.x - sw.displayWidth + sw.displayHeight / 2;
    knob.y = sw.y + sw.displayHeight / 2;

    this._html.accessibilityToggle.checked = this._accessibilityEnabled;

    sw.on('pointerdown', () => this._toggleAccessibility());
    knob.on('pointerdown', () => this._toggleAccessibility());
  }

  /**
   * Tweens the switch and knob to the correct scale and knob position,
   * taking hover and gamepad-selection state into account.
   */
  _updateSwitchScale() {
    const scaleFactor = this._switchHovered || this._switchSelected ? HOVER_SCALE_FACTOR : 1;
    const scale = this._switchBaseScale * scaleFactor;
    const sw = this._accessibilitySwitch;
    const knobX = this._accessibilityEnabled
      ? sw.x - (this._switchBaseHeight * scaleFactor) / 2
      : sw.x - this._switchBaseWidth * scaleFactor + (this._switchBaseHeight * scaleFactor) / 2;
    const knobY = sw.y + (this._switchBaseHeight * scaleFactor) / 2;

    this.tweens.killTweensOf(sw);
    this.tweens.killTweensOf(this._accessibilityKnob);
    this.tweens.add({ targets: sw, scale, duration: TWEEN_DURATION_FAST });
    this.tweens.add({
      targets: this._accessibilityKnob,
      x: knobX,
      y: knobY,
      scale,
      duration: TWEEN_DURATION_FAST,
    });
  }

  /**
   * Persists the accessibility setting, updates the HTML checkbox,
   * changes the switch texture and re-runs the scale tween.
   * @param {boolean} enabled
   */
  _setAccessibilityEnabled(enabled) {
    this._accessibilityEnabled = enabled;
    this.registry.set('accessibility enabled', enabled);
    setSetting('accessibilityMode', enabled);
    this._html.accessibilityToggle.checked = enabled;
    this._accessibilitySwitch.setTexture(enabled ? 'switchOn' : 'switchOff');
    this._updateSwitchScale();
  }

  /** Plays the click sound and flips the accessibility setting. */
  _toggleAccessibility() {
    playMenuClick(this);
    this._setAccessibilityEnabled(!this._accessibilityEnabled);
  }

  // -------------------------------------------------------------------------
  // Dropdown settings (Joy-Con controls, haptic feedback; see OPTION_SETTINGS)
  //
  // Each row: a label with an info line underneath on the left, and one pill button
  // per choice on the right. Only the current choice shows until it's clicked; then
  // the other choices slide out below it.
  // -------------------------------------------------------------------------

  /** Creates one dropdown setting's label, info line and buttons at height `y`. */
  _buildOptionRow(key, leftColumn, rightColumn, y) {
    const config = OPTION_SETTINGS[key];
    const value = this.registry.get(key) ?? DEFAULT_SETTINGS[key];
    const s = this._uiScale;
    const label = this.add
      .image(leftColumn, y, config.labelTexture)
      .setScale(SCALE_LABEL_LARGE * s)
      .setOrigin(0);
    const info = this.add
      .image(leftColumn, y + label.displayHeight + INFO_GAP * s, this._infoTexture(config, value))
      .setScale(SCALE_LABEL_LARGE * s)
      .setOrigin(0);

    const row = {
      key,
      config,
      value,
      isOpen: false,
      closedY: y,
      label,
      info,
      buttons: {},
      html: config.htmlIds.map((id) => document.getElementById(id)),
    };
    for (const option of config.options) {
      row.buttons[option] = this._createOptionButton(row, option, rightColumn, y);
    }
    this._layoutOptionButtons(row, false);
    return row;
  }

  /** The info line's texture: fixed, or one per choice. */
  _infoTexture(config, option) {
    return typeof config.infoTexture === 'function'
      ? config.infoTexture(option)
      : config.infoTexture;
  }

  /**
   * One dropdown button: the generated pill texture (like the game mode buttons) in a
   * container anchored at its top-right corner, so growing on hover works the same way.
   */
  _createOptionButton(row, option, right, y) {
    const k = SCALE_MODE_BTN * this._uiScale;
    const width = OPTION_BUTTON.width * k;
    const height = OPTION_BUTTON.height * k;

    const image = this.add
      .image(0, 0, `${row.config.buttonTexture}-${option}`)
      .setOrigin(1, 0)
      .setScale(k);
    // Invisible hit area; it also gives the container its bounds for the gamepad icon
    // and the HTML overlay
    const hitArea = this.add
      .zone(-width, 0, width, height)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });

    const button = this.add.container(right, y, [image, hitArea]);
    button.setData({ option, image, hitArea, hovered: false, selected: false });

    hitArea.on('pointerdown', () => this._pressOption(row, option));
    hitArea.on('pointerover', () => this._setOptionHighlight(button, 'hovered', true));
    hitArea.on('pointerout', () => this._setOptionHighlight(button, 'hovered', false));
    return button;
  }

  /** Grows a button while hovered or gamepad-selected, like the other settings buttons. */
  _setOptionHighlight(button, state, value) {
    button.setData(state, value);
    const grown = button.getData('hovered') || button.getData('selected');
    button.getData('growTween')?.remove();
    button.setData(
      'growTween',
      this.tweens.add({
        targets: button,
        scale: grown ? HOVER_SCALE_FACTOR : 1,
        duration: TWEEN_DURATION_FAST,
      }),
    );
  }

  /** The row's buttons in dropdown order: the current choice first, then the others. */
  _optionOrder(row) {
    const { options } = row.config;
    const ordered = [row.value, ...options.filter((option) => option !== row.value)];
    return ordered.map((option) => row.buttons[option]);
  }

  /** Stand-in for the button in a dropdown slot (0 = current), for the HTML overlay. */
  _optionSlot(row, slot) {
    return { getBounds: () => this._optionOrder(row)[slot].getBounds() };
  }

  /**
   * Places the buttons: the current choice in the row, the others slid out below it while
   * the dropdown is open (same motion as the game mode dropdown), hidden otherwise.
   * Also keeps the hidden HTML buttons in sync for screen readers.
   */
  _layoutOptionButtons(row, animate = true) {
    const { buttonTexture, name, spoken, toggle } = row.config;
    const step = OPTION_BUTTON.height * SCALE_MODE_BTN * this._uiScale + DROPDOWN_GAP;
    const order = this._optionOrder(row);
    row.info.setTexture(this._infoTexture(row.config, row.value));

    order.forEach((button, slot) => {
      const shown = slot === 0 || row.isOpen;
      const y = row.closedY + (row.isOpen ? slot * step : 0);
      // In a dropdown the current choice gets a small ◀ (a toggle has nothing to open)
      const option = button.getData('option');
      const arrow = slot === 0 && !toggle ? '-current' : '';
      button.getData('image').setTexture(`${buttonTexture}-${option}${arrow}`);
      button.getData('hitArea').input.enabled = shown;
      if (!shown) {
        button.setData({ hovered: false, selected: false });
        button.setScale(1);
      }

      button.getData('moveTween')?.remove();
      if (animate) {
        button.setData(
          'moveTween',
          this.tweens.add({
            targets: button,
            y,
            alpha: shown ? 1 : 0,
            duration: TWEEN_DURATION_MID,
            ease: 'Power2',
          }),
        );
      } else {
        button.setY(y).setAlpha(shown ? 1 : 0);
      }
    });

    // Hidden HTML buttons: [current choice, other choice 1, other choice 2, ...]
    const [main, ...choices] = row.html;
    const spokenAt = (slot) => spoken[order[slot].getData('option')];
    main.setAttribute('aria-label', `${name}: ${spokenAt(0)}`);
    if (!toggle) main.setAttribute('aria-expanded', String(row.isOpen));
    choices.forEach((element, index) => {
      element.textContent = spokenAt(index + 1);
      element.setAttribute('aria-label', `${name} ${spokenAt(index + 1)}`);
      element.hidden = !row.isOpen;
      element.disabled = !row.isOpen;
    });
  }

  /**
   * Toggle: switches to the next choice. Dropdown: the current choice opens / closes it,
   * another choice is picked.
   */
  _pressOption(row, option) {
    if (row.config.toggle) {
      const { options } = row.config;
      this._chooseOption(row, options[(options.indexOf(row.value) + 1) % options.length]);
    } else if (option === row.value) {
      this._toggleOptionDropdown(row);
    } else {
      this._chooseOption(row, option);
    }
  }

  _toggleOptionDropdown(row) {
    playMenuClick(this);
    row.isOpen = !row.isOpen;
    this._layoutOptionButtons(row);
    this._rebuildNavigationItems();
  }

  /**
   * Saves and applies `option`, then closes the dropdown with the chosen button sliding
   * up into the row. The click plays after the change (see OPTION_SETTINGS.vibration).
   */
  _chooseOption(row, option) {
    row.value = option;
    this.registry.set(row.key, option);
    setSetting(row.key, option);
    row.config.apply?.(option);

    row.isOpen = false;
    this._layoutOptionButtons(row);
    this._rebuildNavigationItems();
    // Keep the gamepad selection on this row
    const current = row.buttons[option];
    this.selectedIndex = this.navigationItems.findIndex((item) => item.button === current);
    this.updateGamepadSelection();
    playMenuClick(this);
  }

  // -------------------------------------------------------------------------
  // Close / animation
  // -------------------------------------------------------------------------

  /** Binds the X button and M keyboard shortcut to `_close()`. */
  _setupCloseHandlers() {
    this._closeButton.on('pointerdown', () => this._close());
    this.input.keyboard.once('keydown-M', () => this._close());
  }

  /**
   * Slides the panel out, fades the dim overlay and stops the scene.
   * A guard prevents double-invocation.
   */
  _close() {
    if (this._closing) return;
    playMenuClick(this);
    this.InputManager?.rumbleBack();
    this._closing = true;
    this.tweens.add({
      targets: this._panelObjects,
      x: `+=${this.scale.width}`,
      duration: TWEEN_DURATION_SLOW,
      ease: 'Cubic.easeIn',
    });
    this.tweens.add({
      targets: this._dim,
      alpha: 0,
      duration: TWEEN_DURATION_SLOW,
      onComplete: () => {
        this.scene.stop();
        this.parentSceneKeys.forEach((key) => {
          const parentScene = this.scene.get(key);
          parentScene.InputManager?.resetButtonStates();
          this.scene.resume(key);
        });
      },
    });
  }

  /**
   * Fades in the dim backdrop and slides the panel in from the right.
   * @param {number} width Canvas width — used as the slide offset.
   */
  _animateIn(width) {
    this.tweens.add({ targets: this._dim, alpha: 1, duration: TWEEN_DURATION_SLOW });
    this._panelObjects.forEach((obj) => (obj.x += width));
    this.tweens.add({
      targets: this._panelObjects,
      x: `-=${width}`,
      duration: TWEEN_DURATION_SLOW,
      ease: 'Cubic.easeOut',
    });
  }

  // -------------------------------------------------------------------------
  // HTML event handlers & cleanup
  // -------------------------------------------------------------------------

  /**
   * Registers all HTML event listeners (change, click, cancel, hover, etc.),
   * positions the accessible overlay controls and schedules cleanup on shutdown.
   */
  _setupHtmlEventHandlers() {
    const {
      dialog,
      accessibilityToggle,
      gameModeMenu,
      christmasModeChoice,
      closeSettingsBtn,
      musicVolumeDown,
      musicVolumeUp,
    } = this._html;

    // Prevent Phaser from receiving events that target HTML form controls
    this._stopPhaserInput = (event) => {
      if (event.target.closest('button, input, select')) event.stopPropagation();
    };
    NATIVE_INPUT_EVENTS.forEach((name) => dialog.addEventListener(name, this._stopPhaserInput));

    // Named handler references kept for cleanup
    this._handleAccessibilityChange = () => {
      playMenuClick(this);
      this._setAccessibilityEnabled(accessibilityToggle.checked);
    };
    this._handleGameModeClick = () => this._toggleDropdown();
    this._handleAlternateModeClick = () => this._chooseAlternateMode();
    this._handleCloseClick = () => this._close();
    this._handleMusicVolumeDown = () => this._changeMusicVolume(-MUSIC_VOLUME_STEP);
    this._handleMusicVolumeUp = () => this._changeMusicVolume(MUSIC_VOLUME_STEP);
    this._handleModeShortcut = (event) => {
      if (event.key.toLowerCase() === 'm') this._close();
    };
    this._handleCancel = (e) => {
      e.preventDefault();
      this._close();
    };

    // Dropdown settings: the first HTML button opens / closes the dropdown, the others
    // pick the choice shown in their slot. Kept as [element, handler] for cleanup.
    this._optionClickHandlers = this._optionRows.flatMap((row) =>
      row.html.map((element, slot) => [
        element,
        slot === 0
          ? () => this._pressOption(row, row.value)
          : () => this._chooseOption(row, this._optionOrder(row)[slot].getData('option')),
      ]),
    );
    this._optionClickHandlers.forEach(([element, handler]) =>
      element.addEventListener('click', handler),
    );

    accessibilityToggle.addEventListener('change', this._handleAccessibilityChange);
    gameModeMenu.addEventListener('click', this._handleGameModeClick);
    christmasModeChoice.addEventListener('click', this._handleAlternateModeClick);
    closeSettingsBtn.addEventListener('click', this._handleCloseClick);
    musicVolumeDown.addEventListener('click', this._handleMusicVolumeDown);
    musicVolumeUp.addEventListener('click', this._handleMusicVolumeUp);
    dialog.addEventListener('keydown', this._handleModeShortcut);
    dialog.addEventListener('cancel', this._handleCancel);

    this._setupHtmlHoverEffects();

    positionAccessibleControls(this, this._accessibleControlPairs());

    bindMenuFocusSounds(this, [
      'close-settings',
      'accessible-toggle',
      'game-mode-menu',
      'music-volume-down',
      'music-volume-up',
      ...this._optionRows.map((row) => row.config.htmlIds[0]),
    ]);

    this.events.once('shutdown', () => this._cleanup());
  }

  /** A mouse over a hidden HTML control grows the Phaser object underneath it. */
  _setupHtmlHoverEffects() {
    const {
      accessibilityToggle,
      gameModeMenu,
      christmasModeChoice,
      closeSettingsBtn,
      musicVolumeDown,
      musicVolumeUp,
    } = this._html;
    const s = this._uiScale;

    // Hover effects — pass getters so the correct button is used after a mode swap
    this._bindOverlayHover(closeSettingsBtn, this._closeButton, SCALE_CLOSE_BTN * s);
    this._bindOverlayHover(
      gameModeMenu,
      () => this._activeModeButton,
      SCALE_MODE_BTN * s,
      HOVER_SCALE_FACTOR,
    );
    this._bindOverlayHover(
      christmasModeChoice,
      () => this._inactiveModeButton,
      SCALE_MODE_BTN * s,
      HOVER_SCALE_FACTOR,
    );
    this._bindOverlayHover(
      musicVolumeDown,
      this._musicVolumeButtonMinus,
      SCALE_MODE_BTN * s,
      HOVER_SCALE_FACTOR,
    );
    this._bindOverlayHover(
      musicVolumeUp,
      this._musicVolumeButtonPlus,
      SCALE_MODE_BTN * s,
      HOVER_SCALE_FACTOR,
    );

    const onSwitchEnter = () => {
      this._switchHovered = true;
      this._updateSwitchScale();
    };
    const onSwitchLeave = () => {
      this._switchHovered = false;
      this._updateSwitchScale();
    };
    accessibilityToggle.addEventListener('mouseenter', onSwitchEnter);
    accessibilityToggle.addEventListener('mouseleave', onSwitchLeave);
    this._cleanupSwitchHover = () => {
      accessibilityToggle.removeEventListener('mouseenter', onSwitchEnter);
      accessibilityToggle.removeEventListener('mouseleave', onSwitchLeave);
    };
  }

  /** Each hidden HTML control paired with the Phaser object it sits on top of. */
  _accessibleControlPairs() {
    const {
      closeSettingsBtn,
      accessibilityToggle,
      gameModeMenu,
      christmasModeChoice,
      musicVolumeDown,
      musicVolumeUp,
    } = this._html;
    return [
      [closeSettingsBtn, this._closeButton],
      [accessibilityToggle, this._accessibilitySwitch],
      [gameModeMenu, this._activeModeButton],
      [christmasModeChoice, this._inactiveModeButton],
      [musicVolumeDown, this._musicVolumeButtonMinus],
      [musicVolumeUp, this._musicVolumeButtonPlus],
      ...this._optionRows.flatMap((row) =>
        row.html.map((element, slot) => [element, this._optionSlot(row, slot)]),
      ),
    ];
  }

  /** Single consolidated cleanup — called once on scene shutdown. */
  _cleanup() {
    const {
      dialog,
      accessibilityToggle,
      gameModeMenu,
      christmasModeChoice,
      closeSettingsBtn,
      settingsBtn,
      musicVolumeDown,
      musicVolumeUp,
      musicVolumeStatus,
    } = this._html;
    NATIVE_INPUT_EVENTS.forEach((name) => dialog.removeEventListener(name, this._stopPhaserInput));
    accessibilityToggle.removeEventListener('change', this._handleAccessibilityChange);
    this._optionClickHandlers.forEach(([element, handler]) =>
      element.removeEventListener('click', handler),
    );
    gameModeMenu.removeEventListener('click', this._handleGameModeClick);
    christmasModeChoice.removeEventListener('click', this._handleAlternateModeClick);
    closeSettingsBtn.removeEventListener('click', this._handleCloseClick);
    musicVolumeDown.removeEventListener('click', this._handleMusicVolumeDown);
    musicVolumeUp.removeEventListener('click', this._handleMusicVolumeUp);
    musicVolumeStatus.textContent = '';
    dialog.removeEventListener('keydown', this._handleModeShortcut);
    dialog.removeEventListener('cancel', this._handleCancel);
    this._cleanupSwitchHover?.();

    dialog.close();
    settingsBtn.focus();
  }

  /**
   * Mirrors mouse-hover on an HTML overlay element as a scale tween on the
   * corresponding Phaser game object.
   * Accepts either a direct object reference or a getter `() => object`,
   * so the correct button is used even after a mode swap.
   * @param {HTMLElement} element    The HTML element to listen on.
   * @param {Phaser.GameObjects.Image|function} objectOrGetter The Phaser object (or getter).
   * @param {number} baseScale       The object's resting scale.
   * @param {number} [hoverScale=1.2] Scale multiplier while hovered.
   */
  _bindOverlayHover(element, objectOrGetter, baseScale, hoverScale = 1.2) {
    const getObject = () =>
      typeof objectOrGetter === 'function' ? objectOrGetter() : objectOrGetter;
    const updateScale = (hovered) => {
      const object = getObject();
      const isSelected = this.navigationItems[this.selectedIndex]?.button === object;
      const scale =
        baseScale *
        (hovered
          ? Math.max(hoverScale, isSelected ? HOVER_SCALE_FACTOR : 1)
          : isSelected
            ? HOVER_SCALE_FACTOR
            : 1);
      this.tweens.add({ targets: object, scale, duration: TWEEN_DURATION_FAST });
    };
    const onEnter = () => updateScale(true);
    const onLeave = () => updateScale(false);
    element.addEventListener('mouseenter', onEnter);
    element.addEventListener('mouseleave', onLeave);
    this.events.once('shutdown', () => {
      element.removeEventListener('mouseenter', onEnter);
      element.removeEventListener('mouseleave', onLeave);
    });
  }

  // -------------------------------------------------------------------------
  // Gamepad / keyboard navigation
  // -------------------------------------------------------------------------

  /** Initialises `selectedIndex` and builds the first `navigationItems` array. */
  _setupGamepadNavigation() {
    this.selectedIndex = 0;
    this._previousUp = false;
    this._previousDown = false;
    this._hasReadVerticalInput = false;
    this._rebuildNavigationItems();
    this.updateGamepadSelection();
  }

  /**
   * Rebuilds `this.navigationItems`.
   * Called once during setup and again whenever the dropdown opens or closes,
   * so the gamepad navigation always reflects the current UI state.
   */
  _rebuildNavigationItems() {
    const s = this._uiScale;
    // No entry for the X button: Y already closes the settings
    this.navigationItems = [
      {
        button: this._accessibilitySwitch,
        action: () => this._toggleAccessibility(),
        scale: this._switchBaseScale,
        applySelection: (selected) => {
          this._switchSelected = selected;
          this._updateSwitchScale();
        },
      },
      {
        button: this._activeModeButton,
        action: () => this._toggleDropdown(),
        scale: SCALE_MODE_BTN * s,
      },
    ];

    if (this._isDropdownOpen) {
      this.navigationItems.push({
        button: this._inactiveModeButton,
        action: () => this._chooseAlternateMode(),
        scale: SCALE_MODE_BTN * s,
      });
    }

    // Dropdown settings: the current choice opens / closes its dropdown, the others pick
    for (const row of this._optionRows) {
      this._optionOrder(row).forEach((button, slot) => {
        if (slot > 0 && !row.isOpen) return;
        this.navigationItems.push({
          button,
          action: () => this._pressOption(row, button.getData('option')),
          applySelection: (selected) => this._setOptionHighlight(button, 'selected', selected),
        });
      });

      // The music volume row sits on screen between Joy-Con controls and haptic feedback
      if (row.key === 'joyConControls') {
        this.navigationItems.push(
          {
            button: this._musicVolumeButtonMinus,
            action: () => this._changeMusicVolume(-MUSIC_VOLUME_STEP),
            scale: SCALE_MODE_BTN * s,
          },
          {
            button: this._musicVolumeButtonPlus,
            action: () => this._changeMusicVolume(MUSIC_VOLUME_STEP),
            scale: SCALE_MODE_BTN * s,
          },
        );
      }
    }
  }
}
