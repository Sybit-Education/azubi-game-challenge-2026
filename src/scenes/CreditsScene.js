import Phaser from 'phaser';
import InputManager from '../objects/InputManager.js';
import {
  addButtonPrompt,
  BUTTON_PROMPT_SIZE,
  buttonPromptWidth,
  preloadButtonPrompts,
  updateButtonPromptPressed,
} from '../objects/buttonPrompts.js';

import { preloadMenuSounds, playMenuClick, continueSceneMusic } from '../../audio/sounds.js';

// The text that scrolls over the screen. An empty line separates the groups.
const CREDITS_TEXT = `

    
SYBIT KART 

Team Lead
  
Stephan Strittmatter

Advisors

Jevgenij Huebert-Weizenegger
Jonathan Kern

Development

Agwad Alsayed
Berat Dalgic
Davyd Mozghov
Hans Solon
Jamin Ibrahimovic
Saied Tablis
Tobias Jentzsch

Art & Graphics

Luisa Krasniqi
Sofya Skripova


UI/UX Design

Luisa Krasniqi
Saied Tablis
Sofya Skripova


Audio

Agwad Alsayed
Jamin Ibrahimovic
Julian Thiemann
Sofya Skripova

Accessibility

Agwad Alsayed


Honorable Mention

Julian Thiemann
Tobias Jentzsch



Thanks for playing!
    `;

// These lines are shown bigger than the names.
const TITLE = 'SYBIT KART';
const LAST_LINE = 'Thanks for playing!';
const CREDIT_HEADINGS = [
  TITLE,
  'Team Lead',
  'Advisors',
  'Development',
  'Art & Graphics',
  'UI/UX Design',
  'Audio',
  'Accessibility',
  'Honorable Mention',
  LAST_LINE,
];

export default class CreditsScene extends Phaser.Scene {
  constructor() {
    super('CreditsScene');
  }

  // Keeps the menu music playing instead of restarting it (see continueSceneMusic)
  init() {
    continueSceneMusic(this);
  }

  preload() {
    preloadMenuSounds(this);
    preloadButtonPrompts(this);
    this.load.image(
      'homepage-hintergrund',
      'assets/images/homepage/default-homepage/background.png',
    );
    this.load.image('return-button', 'assets/images/homepage/return-button.png');
  }

  create() {
    this.scaleFactor = Math.min(this.scale.width / 1920, this.scale.height / 1080);
    // Background image
    this.background = this.add
      .image(this.scale.width / 2, this.scale.height / 2, 'homepage-hintergrund')
      .setDisplaySize(this.scale.width * 1.01, this.scale.height * 1.01)
      .setDepth(-2)
      .setAlpha(0.5);

    // Create InputManager instance and initialize it
    this.InputManager = new InputManager(this);
    this.InputManager.create();

    this.showCreditsForScreenReaders();
    const pauseHint = this.pauseHintLabel();

    this.width = this.scale.width;
    this.height = this.scale.height;

    this.createCreditLines();
    this.createReturnButton();
    this.startScrolling();
    this.createPauseHint(pauseHint);

    // Joy-Con icons: Y next to the return button, X in the pause hint (positioned in update())
    const promptSize = BUTTON_PROMPT_SIZE * this.scaleFactor;
    this.backPrompt = addButtonPrompt(this, 'y', promptSize);
    this.pausePrompt = addButtonPrompt(this, 'x', promptSize * 0.8);
  }

  // The hidden HTML text is what a screen reader reads out.
  showCreditsForScreenReaders() {
    const creditsUI = document.getElementById('credits-ui');
    const creditsContent = document.getElementById('credits-content');

    creditsContent.textContent = CREDITS_TEXT;
    creditsUI.hidden = false;

    this.events.once('shutdown', () => {
      creditsUI.hidden = true;
    });
  }

  // Creates one text object per line, below each other in one container.
  // Sets this.creditTextContainer and this.thanksText (the last line).
  createCreditLines() {
    const bodyFontSize = 30 * this.scaleFactor;
    this.creditTextContainer = this.add.container(this.width / 2, this.height * 0.95);
    let lineY = 0;
    let previousText = '';
    let addedBlankLine = false;

    const creditLines = CREDITS_TEXT.trim().split('\n');
    creditLines.forEach((line, index) => {
      const text = line.trim();

      // An empty line makes a gap, but only one gap per group and none right after a heading
      if (!text) {
        const nextText = creditLines
          .slice(index + 1)
          .map((nextLine) => nextLine.trim())
          .find(Boolean);
        if (!addedBlankLine && previousText && !CREDIT_HEADINGS.includes(previousText)) {
          lineY += bodyFontSize * (nextText === LAST_LINE ? 6 : 2);
          addedBlankLine = true;
        }
        return;
      }

      addedBlankLine = false;
      const fontSize = this.getCreditFontSize(text);

      const creditLine = this.add
        .text(0, lineY, text, {
          fontSize: `${fontSize}px`,
          fontFamily: 'Silkscreen',
          color: '#FEFEFE',
          align: 'center',
        })
        .setOrigin(0.5, 0);
      this.creditTextContainer.add(creditLine);
      if (text === LAST_LINE) this.thanksText = creditLine;

      lineY += fontSize * 1.2;
      if (text === TITLE) {
        lineY += bodyFontSize * 3;
      }
      previousText = text;
    });
  }

  // The title is the biggest, headings are medium, names are small.
  getCreditFontSize(text) {
    if (text === TITLE) return 100 * this.scaleFactor;
    if (CREDIT_HEADINGS.includes(text)) return 50 * this.scaleFactor;
    return 30 * this.scaleFactor;
  }

  createReturnButton() {
    this.returnToMenu = () => {
      playMenuClick(this);
      const menuScene =
        this.registry.get('gameMode') === 'christmas' ? 'ChristmasScene' : 'MenuScene';

      this.scene.start(menuScene, { focusTarget: 'credit-btn' });
    };

    this.returnButton = this.add
      .image(200 * this.scaleFactor, 50 * this.scaleFactor, 'return-button')
      .setInteractive({ useHandCursor: true })
      .setScale(0.1 * this.scaleFactor)
      .setOrigin(0.5)
      .on('pointerdown', this.returnToMenu);
  }

  // Scrolls the text up until the last line is in the middle of the screen,
  // then goes back to the menu a moment later.
  startScrolling() {
    const thanksText = this.thanksText;

    this.scroll = this.tweens.add({
      targets: this.creditTextContainer,
      y: this.height / 2 - thanksText.y - thanksText.displayHeight / 2,

      duration: 20000,
      ease: 'Linear',
      onComplete: () => {
        this.time.delayedCall(2500, this.returnToMenu);
      },
    });
  }

  // The blinking hint in the lower right corner
  createPauseHint(pauseHint) {
    this.pauseHintText = this.add
      .text(this.width - 40 * this.scaleFactor, this.height - 70 * this.scaleFactor, pauseHint, {
        fontSize: `${20 * this.scaleFactor}px`,
        fontFamily: 'Silkscreen',
        color: '#FEFEFE',
      })
      .setOrigin(1, 0);

    this.tweens.add({
      targets: this.pauseHintText,
      alpha: 0.2,
      duration: 850,
      yoyo: true,
      repeat: -1,
    });
  }

  // "Press SPACE to Pause", or just "to Pause" next to the X icon on a Joy-Con
  pauseHintLabel() {
    const action = this.scroll?.isPaused() ? 'Resume' : 'Pause';
    return this.InputManager.showJoyConPrompts ? `to ${action}` : `Press SPACE to ${action}`;
  }

  toggleScrollPause() {
    if (!this.scroll) return;

    if (this.scroll.isPaused()) this.scroll.resume();
    else this.scroll.pause();
  }

  update() {
    this.InputManager.update();
    const controls = this.InputManager.getControlsP1;

    if (controls.button4) {
      this.InputManager.rumbleBack();
      this.returnToMenu();
    } else if (controls.space || controls.button3) {
      this.toggleScrollPause();
    }
    this.updateButtonPrompts(controls);
  }

  // Shows the Y / X icons while a Joy-Con was the last input.
  updateButtonPrompts(controls) {
    const show = Boolean(this.InputManager.showJoyConPrompts);
    const label = this.pauseHintLabel();
    if (this.pauseHintText.text !== label) this.pauseHintText.setText(label);

    this.backPrompt.setVisible(show);
    this.pausePrompt.setVisible(show);
    if (!show) return;

    const gap = 12 * this.scaleFactor;
    const back = this.returnButton.getBounds();
    updateButtonPromptPressed(this.backPrompt, controls);
    this.backPrompt.setPosition(
      back.right + gap + buttonPromptWidth(this.backPrompt) / 2,
      back.centerY,
    );

    const hint = this.pauseHintText.getBounds();
    updateButtonPromptPressed(this.pausePrompt, controls);
    this.pausePrompt.setPosition(
      hint.left - gap - buttonPromptWidth(this.pausePrompt) / 2,
      hint.centerY,
    );
  }
}
