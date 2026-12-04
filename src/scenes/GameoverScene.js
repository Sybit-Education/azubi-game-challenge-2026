import Phaser from 'phaser';

import InputManager from '../objects/InputManager.js';
import { createSelectionOutline, updateSelectionOutline } from '../objects/menuSelectionOutline.js';
import {
  preloadMenuSounds,
  preloadGameplaySounds,
  playMenuClick,
  bindMenuFocusSounds,
} from '../../audio/sounds.js';
import { menuMoveFeedback } from '../objects/menuNavigation.js';

import { positionAccessibleControls } from '../accessibility/positionControls.js';
import { preserveNativeKeyboard } from '../accessibility/nativeKeyboard.js';
import {
  signEntry,
  createSessionToken,
  loadLeaderboard,
  saveLeaderboard,
} from '../utils/leaderboardSecurity.js';
import { queueLeaderboardUpdate } from '../utils/leaderboardQueue.js';

const BUTTON_SCALE = 0.4;
const SELECTED_BUTTON_SCALE = 0.45;
const STATS_FONT_SIZE = 30;
// One coin sound is played for every 50 points.
const POINTS_PER_COIN_SOUND = 50;

function parseResultNumber(value) {
  const validType = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
  const number = validType ? Number(value) : NaN;
  if (!Number.isFinite(number) || number < 0) {
    throw new TypeError('Invalid game-over result');
  }
  return number;
}

/**
 * Puts the player's result into the leaderboard list, if it is their best one so far.
 * Returns the changed or new entry (not yet signed), or null if nothing changed.
 */
function upsertPlayerBest(leaderboard, name, playerDistance, playerScore, sessionToken, blind) {
  const playerKey = (name || 'Unbekannt').trim() || 'Unbekannt';
  const dist = Number(playerDistance) || 0;
  const sc = Number(playerScore) || 0;

  const existing = leaderboard.find(
    (e) => (e.name ?? 'Unbekannt').trim().toLowerCase() === playerKey.toLowerCase(),
  );

  if (existing) {
    // Tampered entries are replaced by the real run so they are never re-signed as-is
    const isBetter =
      dist > existing.distance || (dist === existing.distance && sc > existing.score);
    if (!existing.isTampered && !isBetter) return null;
    existing.distance = dist;
    existing.score = sc;
    existing.token = sessionToken;
    existing.blind = blind;
    return existing;
  }

  const newEntry = {
    name: playerKey,
    distance: dist,
    score: sc,
    token: sessionToken,
    blind,
  };
  leaderboard.push(newEntry);
  return newEntry;
}

export default class GameoverScene extends Phaser.Scene {
  // Constructor
  constructor() {
    super('GameoverScene');
  }

  // On init
  init(data) {
    this.isMultiplayer = data?.isMultiplayer ?? false;
    this.distance = Number(parseResultNumber(data.distance).toFixed(2));
    this.score = parseResultNumber(data.score);
    this.distance2 = this.isMultiplayer
      ? Number(parseResultNumber(data.distance2).toFixed(2))
      : null;
    this.score2 = this.isMultiplayer ? parseResultNumber(data.score2) : null;
    this.blind = data?.blind === true;
  }

  // Pre load scene
  preload() {
    preloadMenuSounds(this);
    preloadGameplaySounds(this);
    this.load.image('gameover-title', 'assets/images/gameover-scene-assets/game-over.png');
    this.load.image(
      'gameover-play-again',
      'assets/images/gameover-scene-assets/play-again-button.png',
    );
    this.load.image('p1-won-logo', 'assets/images/gameover-scene-assets/player-1-won.png');
    this.load.image('p2-won-logo', 'assets/images/gameover-scene-assets/player-2-won.png');
    this.load.image(
      'gameover-menu-btn',
      'assets/images/gameover-scene-assets/back-to-menu-button.png',
    );
    this.load.image('gameover-score-text', 'assets/images/gameover-scene-assets/score.png');
    this.load.image('gameover-distance-text', 'assets/images/gameover-scene-assets/distance.png');
    // The same background as the menu. It is already loaded when a race ends, so this costs no time.
    this.load.image(
      'homepage-hintergrund',
      'assets/images/homepage/default-homepage/background.png',
    );
  }

  async saveResult() {
    const { distance, score, distance2, score2, isMultiplayer, blind } = this;
    const player1 = localStorage.getItem('Playername') || 'Unknown';
    const player2 = isMultiplayer ? localStorage.getItem('Playername2') || 'Unknown' : null;

    return queueLeaderboardUpdate(async () => {
      const { entries: leaderboard, isTampered } = await loadLeaderboard();
      const sessionToken = createSessionToken();

      const toSign = [];

      const p1Entry = upsertPlayerBest(leaderboard, player1, distance, score, sessionToken, blind);
      if (p1Entry) toSign.push(p1Entry);

      if (isMultiplayer) {
        const p2Entry = upsertPlayerBest(
          leaderboard,
          player2,
          distance2,
          score2,
          sessionToken,
          blind,
        );
        if (p2Entry) toSign.push(p2Entry);
      }

      // Re-sign only the entries touched this session
      for (const entry of toSign) {
        const signed = await signEntry(entry);
        entry.sig = signed.sig;
        entry.isTampered = false;
      }

      leaderboard.sort((a, b) => b.distance - a.distance || b.score - a.score);
      await saveLeaderboard(leaderboard, { isTampered });
    });
  }

  // Phaser does not await create(), so build the interactive scene synchronously.
  create() {
    this.scaleFactor = Math.min(this.scale.width / 1920, this.scale.height / 1080);

    // Wrapper variables
    this.width = this.scale.width;
    this.height = this.scale.height;

    // Create input manager
    this.InputManager = new InputManager(this);

    // Setup input manager
    this.InputManager.create();

    const winner = this.getWinner();

    this.showResultForScreenReaders(winner);
    this.playCoinCountSound();
    this.connectHtmlButtons();

    // Background
    this.background = this.add
      .image(this.width / 2, this.height / 2, 'homepage-hintergrund')
      .setDisplaySize(this.scale.width, this.scale.height);

    this.createTitle(winner);
    this.createStats();
    this.createButtons();
    this.createControllerMenu();

    this.resize({
      width: this.scale.width,
      height: this.scale.height,
    });

    this.scale.on('resize', this.resize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.resize, this);
    });

    this.saveResultInBackground();
  }

  // 1 or 2 for the player who won, 0 for a draw (and always 0 with one player).
  // The longer distance wins; with the same distance the higher score wins.
  getWinner() {
    if (!this.isMultiplayer) return 0;

    const comparison = this.distance - this.distance2 || this.score - this.score2;
    if (comparison > 0) return 1;
    if (comparison < 0) return 2;
    return 0;
  }

  // Fills the hidden HTML page, which is what a screen reader reads out.
  showResultForScreenReaders(winner) {
    const finalScore = document.getElementById('final-score');
    const distance = document.getElementById('final-distance');

    let resultHeading = 'Game over';
    if (this.isMultiplayer) {
      resultHeading = winner === 0 ? 'Draw' : `Player ${winner} wins`;
    }

    document.getElementById('game-over-ui').hidden = false;
    document.getElementById('game-over-title').textContent = resultHeading;

    if (this.isMultiplayer) {
      const firstDistance = this.distance.toFixed(2);
      const secondDistance = this.distance2.toFixed(2);
      finalScore.textContent = `player 1: ${this.score}, player 2: ${this.score2}`;
      distance.textContent = `player 1: ${firstDistance}, player 2: ${secondDistance}`;
    } else {
      finalScore.textContent = this.score;
      distance.textContent = this.distance.toFixed(2);
    }
  }

  // Counts the points with coin sounds, one after the other.
  playCoinCountSound() {
    const totalScore = (this.score ?? 0) + (this.isMultiplayer ? (this.score2 ?? 0) : 0);
    const coinCount = Math.floor(totalScore / POINTS_PER_COIN_SOUND);

    if (coinCount === 0) return;

    const countingSound = this.sound.add('collect-coin', {
      volume: 0.3,
      rate: 10,
    });

    let remainingCoins = coinCount;

    const playNextCoin = () => {
      if (remainingCoins === 0) return;

      remainingCoins -= 1;
      countingSound.play();
    };

    countingSound.on('complete', playNextCoin);

    this.events.once('shutdown', () => {
      countingSound.off('complete', playNextCoin);
      countingSound.destroy();
    });

    playNextCoin();
  }

  playAgain() {
    playMenuClick(this);
    this.scene.start('GameScene', {
      isMultiplayer: this.isMultiplayer,
    });
  }

  backToMenu() {
    playMenuClick(this);
    this.InputManager?.rumbleBack();
    this.scene.start(
      this.registry.get('gameMode') === 'christmas' ? 'ChristmasScene' : 'MenuScene',
    );
  }

  // The hidden HTML buttons make the two buttons usable with the keyboard and a screen reader.
  connectHtmlButtons() {
    const gameOverUi = document.getElementById('game-over-ui');
    this.retryHtmlButton = document.getElementById('retry');
    this.homeHtmlButton = document.getElementById('back-to-home');

    const playAgain = () => this.playAgain();
    const backToMenu = () => this.backToMenu();

    // Register listener
    this.retryHtmlButton.addEventListener('click', playAgain);
    this.homeHtmlButton.addEventListener('click', backToMenu);
    preserveNativeKeyboard(this, this.retryHtmlButton);
    preserveNativeKeyboard(this, this.homeHtmlButton);

    // Auto focus retry button
    this.retryHtmlButton.focus();

    // Shutdown listener
    this.events.once('shutdown', () => {
      this.retryHtmlButton.removeEventListener('click', playAgain);
      this.homeHtmlButton.removeEventListener('click', backToMenu);

      // Hides ui
      gameOverUi.hidden = true;
    });
  }

  // "Player 1 won" / "Player 2 won" / "DRAW" with two players, otherwise "Game over"
  createTitle(winner) {
    if (!this.isMultiplayer) {
      this.title = this.add
        .image(this.width / 2, this.height / 3, 'gameover-title')
        .setOrigin(0.5)
        .setScale(0.6);
    } else if (winner) {
      this.title = this.add.image(this.width / 2, this.height / 3, `p${winner}-won-logo`);
    } else {
      this.title = this.add
        .text(this.width / 2, this.height / 3, 'DRAW', {
          fontFamily: 'Silkscreen',
          fontSize: '100px',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5);
    }

    // the won logos have scale 1, gameover-title has 0.6
    this.titleScale = this.isMultiplayer ? 1 : 0.6;
  }

  // Distance and score of every player. resize() puts them in their final place.
  createStats() {
    // Style for stats
    const statsStyle = {
      fontSize: `${STATS_FONT_SIZE * this.scaleFactor}px`,
      fontFamily: 'Silkscreen',
    };
    const statsY = this.height / 2.2;

    // Distance text
    this.distanceLabel = this.add
      .image(this.width / 1.9, this.height / 5, 'gameover-distance-text')
      .setOrigin(0.5)
      .setScale(0.4);

    // Distance display
    this.distanceText = this.add
      .text(this.width / 1.67, statsY, ` ${this.distance.toFixed(2)} Km`, statsStyle)
      .setOrigin(0.5);

    // Score text
    this.scoreLabel = this.add
      .image(this.width / 2.7, statsY, 'gameover-score-text')
      .setOrigin(0.5)
      .setScale(0.4);

    // Score display
    this.scoreText = this.add
      .text(this.width / 2.31, statsY, `${this.score} Pts`, statsStyle)
      .setOrigin(0.5);

    //in multiplayer: top line is player 1, below is player 2
    if (this.isMultiplayer) {
      this.p1Label = this.add.text(this.width / 4, statsY, 'P1', statsStyle).setOrigin(0.5);
      this.p2Label = this.add.text(this.width / 4, statsY + 40, 'P2', statsStyle).setOrigin(0.5);

      // Points text
      this.scoreText2 = this.add
        .text(this.width / 2.31, statsY + 40, `${this.score2} Pts`, statsStyle)
        .setOrigin(0.5);

      // Distance text
      this.distanceText2 = this.add
        .text(this.width / 1.67, statsY + 40, ` ${this.distance2.toFixed(2)} Km`, statsStyle)
        .setOrigin(0.5);
    }
  }

  createButtons() {
    // Play again button
    this.playAgainButton = this.addButton(this.height / 1.8, 'gameover-play-again');

    // Home page button
    this.lobbyButton = this.addButton(this.height / 1.5, 'gameover-menu-btn');

    // Creates html hovers
    positionAccessibleControls(this, [
      [this.retryHtmlButton, this.playAgainButton],
      [this.homeHtmlButton, this.lobbyButton],
    ]);

    // Click events
    this.playAgainButton.on('pointerdown', this.playAgain, this);
    this.lobbyButton.on('pointerdown', this.backToMenu, this);
    bindMenuFocusSounds(this, ['retry', 'back-to-home']);
  }

  // A button in the middle of the screen that grows while the mouse is over it.
  addButton(y, texture) {
    const button = this.add
      .image(this.width / 2, y, texture)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .setScale(BUTTON_SCALE);

    button.on('pointerover', () => {
      this.selectButton(button);
    });

    button.on('pointerout', () => {
      this.deselectButton(button);
    });

    return button;
  }

  selectButton(button) {
    this.tweens.add({
      targets: button,
      scale: SELECTED_BUTTON_SCALE * this.scaleFactor,
      duration: 100,
    });
  }

  deselectButton(button) {
    this.tweens.add({
      targets: button,
      scale: BUTTON_SCALE * this.scaleFactor,
      duration: 100,
    });
  }

  // The buttons in the order the controller walks through them.
  createControllerMenu() {
    // Menu button array and selected index
    this.Buttons = [
      {
        button: this.playAgainButton,
        action: () => this.playAgain(),
      },
      {
        button: this.lobbyButton,
        action: () => this.backToMenu(),
      },
    ];

    this.selectedIndex = 0;

    this.selectButton(this.Buttons[0].button);

    // Outline showing where the controller is (drawn in update())
    this.selectionOutline = createSelectionOutline(this);
  }

  // Saves the result while the player can already use the buttons.
  // If saving fails, a message is shown instead of blocking the scene.
  saveResultInBackground() {
    let active = true;
    this.events.once('shutdown', () => {
      active = false;
    });
    this.saveResult().catch((error) => {
      console.error('Could not save game result:', error);
      if (!active) return;
      const message = 'Could not save the leaderboard result';
      this.add
        .text(this.scale.width / 2, this.scale.height * 0.9, message, {
          fontFamily: 'Silkscreen',
          fontSize: `${24 * this.scaleFactor}px`,
          color: '#ffffff',
          backgroundColor: '#990000',
        })
        .setOrigin(0.5)
        .setDepth(1000);
      document.getElementById('game-status').textContent = message;
    });
  }

  // On every frame
  update() {
    this.InputManager.update();
    updateSelectionOutline(
      this,
      this.selectionOutline,
      this.Buttons?.[this.selectedIndex]?.button,
      this.InputManager.usingGamepad,
    );
    const controls = this.InputManager.getControlsP1;
    // Only Player 1's controller navigates the menu
    const up = controls.padUp;
    const down = controls.padDown;
    const upPressed = up && this._hasReadVerticalInput && !this._previousUp;
    const downPressed = down && this._hasReadVerticalInput && !this._previousDown;
    this._previousUp = up;
    this._previousDown = down;
    this._hasReadVerticalInput = true;

    if (upPressed) this.moveSelection(-1);
    if (downPressed) this.moveSelection(1);
    if (upPressed || downPressed) menuMoveFeedback(this);

    if (controls.button3 && !this.InputManager.keys.select.isDown) {
      this.Buttons[this.selectedIndex].action?.();
    } else if (controls.button4) {
      this.Buttons[1].action?.();
    }
  }

  // step -1 selects the button above, step 1 the button below. At the ends it wraps around.
  moveSelection(step) {
    this.deselectButton(this.Buttons[this.selectedIndex].button);

    this.selectedIndex += step;

    if (this.selectedIndex < 0) {
      this.selectedIndex = this.Buttons.length - 1;
    }
    if (this.selectedIndex >= this.Buttons.length) {
      this.selectedIndex = 0;
    }

    this.selectButton(this.Buttons[this.selectedIndex].button);
  }

  resize(gameSize) {
    const width = gameSize.width;
    const height = gameSize.height;

    const scaleFactor = Math.min(width / 1920, height / 1080);

    this.background.setPosition(width / 2, height / 2).setDisplaySize(width, height);

    this.title.setPosition(width / 2, height / 3).setScale(this.titleScale * scaleFactor);

    this.distanceLabel.setPosition(width / 1.8, height / 2.3).setScale(0.4 * scaleFactor);

    this.distanceText.setPosition(width / 1.8, height / 2.1).setFontSize(30 * scaleFactor);

    this.scoreLabel.setPosition(width / 2.31, height / 2.3).setScale(0.4 * scaleFactor);

    this.scoreText.setPosition(width / 2.31, height / 2.1).setFontSize(30 * scaleFactor);

    if (this.isMultiplayer) {
      this.p1Label.setPosition(width / 2.8, height / 2.1).setFontSize(30 * scaleFactor);

      this.p2Label
        .setPosition(width / 2.8, height / 2.1 + 40 * scaleFactor)
        .setFontSize(30 * scaleFactor);

      this.scoreText2
        .setPosition(width / 2.31, height / 2.1 + 40 * scaleFactor)
        .setFontSize(30 * scaleFactor);

      this.distanceText2
        .setPosition(width / 1.8, height / 2.1 + 40 * scaleFactor)
        .setFontSize(30 * scaleFactor);

      this.playAgainButton.setPosition(width / 2, height / 1.6).setScale(0.4 * scaleFactor);

      this.lobbyButton.setPosition(width / 2, height / 1.4).setScale(0.4 * scaleFactor);
    } else {
      this.playAgainButton.setPosition(width / 2, height / 1.8).setScale(0.4 * scaleFactor);
      this.lobbyButton.setPosition(width / 2, height / 1.5).setScale(0.4 * scaleFactor);
    }
  }
}
