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

function parseResultNumber(value) {
  const validType = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
  const number = validType ? Number(value) : NaN;
  if (!Number.isFinite(number) || number < 0) {
    throw new TypeError('Invalid game-over result');
  }
  return number;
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
    this.load.image(
      'gameover-hintergrund',
      'assets/images/gameover-scene-assets/game-over-hintergrund.png',
    );
  }

  async saveResult() {
    const { distance, score, distance2, score2, isMultiplayer, blind } = this;
    const player1 = localStorage.getItem('Playername') || 'Unknown';
    const player2 = isMultiplayer ? localStorage.getItem('Playername2') || 'Unknown' : null;

    return queueLeaderboardUpdate(async () => {
      const { entries: leaderboard, isTampered } = await loadLeaderboard();
      const sessionToken = createSessionToken();

      /**
       * Upserts the player's best result into the in-memory leaderboard array
       * and returns the final entry object (not yet signed).
       */
      const upsertPlayerBest = (name, playerDistance, playerScore) => {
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
      };

      const toSign = [];

      const p1Entry = upsertPlayerBest(player1, distance, score);
      if (p1Entry) toSign.push(p1Entry);

      if (isMultiplayer) {
        const p2Entry = upsertPlayerBest(player2, distance2, score2);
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

    // Gets elements by id
    const gameOverUi = document.getElementById('game-over-ui');
    const gameOverTitle = document.getElementById('game-over-title');
    const finalScore = document.getElementById('final-score');
    const distance = document.getElementById('final-distance');
    const retryGame = document.getElementById('retry');
    const backToHomeScreen = document.getElementById('back-to-home');

    // Makes ui visable
    gameOverUi.hidden = false;

    // Fill in data
    const firstDistance = this.distance.toFixed(2);
    const secondDistance = this.isMultiplayer ? this.distance2.toFixed(2) : null;
    const comparison = this.isMultiplayer
      ? this.distance - this.distance2 || this.score - this.score2
      : 0;
    const winner = comparison > 0 ? 1 : comparison < 0 ? 2 : 0;
    const resultHeading = this.isMultiplayer
      ? winner === 0
        ? 'Draw'
        : `Player ${winner} wins`
      : 'Game over';
    gameOverTitle.textContent = resultHeading;
    finalScore.textContent = this.score;
    distance.textContent = firstDistance;
    if (this.isMultiplayer) {
      finalScore.textContent = `player 1: ${this.score}, player 2: ${this.score2}`;
      distance.textContent = `player 1: ${firstDistance}, player 2: ${secondDistance}`;
    }
    gameOverTitle.focus();

    const totalScore = (this.score ?? 0) + (this.isMultiplayer ? (this.score2 ?? 0) : 0);

    const coinCount = Math.floor(totalScore / 50);

    if (coinCount > 0) {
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

    // Retry function
    const retryFunction = () => {
      playMenuClick(this);
      this.scene.start('GameScene', {
        isMultiplayer: this.isMultiplayer,
      });
    };

    // Back to home function
    const backToHomeFunction = () => {
      playMenuClick(this);
      this.InputManager?.rumbleBack();
      this.scene.start(
        this.registry.get('gameMode') === 'christmas' ? 'ChristmasScene' : 'MenuScene',
      );
    };

    // Register listener
    retryGame.addEventListener('click', retryFunction);
    backToHomeScreen.addEventListener('click', backToHomeFunction);
    preserveNativeKeyboard(this, retryGame);
    preserveNativeKeyboard(this, backToHomeScreen);

    // Shutdown listener
    this.events.once('shutdown', () => {
      retryGame.removeEventListener('click', retryFunction);
      backToHomeScreen.removeEventListener('click', backToHomeFunction);

      // Hides ui
      gameOverUi.hidden = true;
    });

    // Wrapper variables
    this.width = this.scale.width;
    this.height = this.scale.height;

    // Background
    this.background = this.add
      .image(this.width / 2, this.height / 2, 'homepage-hintergrund')
      .setDisplaySize(this.scale.width, this.scale.height);

    // Style for stats
    const statsStyle = {
      fontSize: `${30 * this.scaleFactor}px`,
      fontFamily: 'Silkscreen',
    };

    // Header

    if (this.isMultiplayer) {
      if (winner) {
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
    }

    if (!this.isMultiplayer) {
      this.title = this.add
        .image(this.width / 2, this.height / 3, 'gameover-title')
        .setOrigin(0.5)
        .setScale(0.6);
    }

    // the won logos have scale 1, gameover-title has 0.6
    this.titleScale = this.isMultiplayer ? 1 : 0.6;

    // Distance text
    this.distanceLabel = this.add
      .image(this.width / 1.9, this.height / 5, 'gameover-distance-text')
      .setOrigin(0.5)
      .setScale(0.4);

    // Distance display
    this.distanceText = this.add
      .text(this.width / 1.67, this.height / 2.2, ` ${firstDistance} Km`, statsStyle)
      .setOrigin(0.5);

    // Score text
    this.scoreLabel = this.add
      .image(this.width / 2.7, this.height / 2.2, 'gameover-score-text')
      .setOrigin(0.5)
      .setScale(0.4);

    // Score display
    this.scoreText = this.add
      .text(this.width / 2.31, this.height / 2.2, `${this.score} Pts`, statsStyle)
      .setOrigin(0.5);

    //in multiplayer: top line is player 1, below is player 2
    if (this.isMultiplayer) {
      const player1Name = localStorage.getItem('Playername') || 'Unknown';
      const player2Name = localStorage.getItem('Playername2') || 'Unknown';

      this.p1Label = this.add
        .text(this.width / 4, this.height / 2.2, player1Name, statsStyle)
        .setOrigin(0.5);
      this.p2Label = this.add
        .text(this.width / 4, this.height / 2.2 + 40, player2Name, statsStyle)
        .setOrigin(0.5);

      // Points text
      this.scoreText2 = this.add
        .text(this.width / 2.31, this.height / 2.2 + 40, `${this.score2} Pts`, statsStyle)
        .setOrigin(0.5);

      // Distance text
      this.distanceText2 = this.add
        .text(this.width / 1.67, this.height / 2.2 + 40, ` ${secondDistance} Km`, statsStyle)
        .setOrigin(0.5);
    }

    // Play again button
    this.playAgainButton = this.add
      .image(this.width / 2, this.height / 1.8, 'gameover-play-again')
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .setScale(0.4);

    // Home page button
    this.lobbyButton = this.add
      .image(this.width / 2, this.height / 1.5, 'gameover-menu-btn')
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .setScale(0.4);

    // Creates html hovers
    positionAccessibleControls(this, [
      [retryGame, this.playAgainButton],
      [backToHomeScreen, this.lobbyButton],
    ]);

    // Hover state for buttons

    this.playAgainButton.on('pointerover', () => {
      this.selectButton(this.playAgainButton);
    });

    this.playAgainButton.on('pointerout', () => {
      this.deselectButton(this.playAgainButton);
    });

    this.lobbyButton.on('pointerover', () => {
      this.selectButton(this.lobbyButton);
    });

    this.lobbyButton.on('pointerout', () => {
      this.deselectButton(this.lobbyButton);
    });

    // Click events
    this.scaleFactor = Math.min(this.scale.width / 1920, this.scale.height / 1080);
    this.playAgainButton.on('pointerdown', retryFunction);
    this.lobbyButton.on('pointerdown', backToHomeFunction);
    bindMenuFocusSounds(this, ['retry', 'back-to-home']);
    this.selectButton = (button) => {
      this.tweens.add({
        targets: button,
        scale: 0.45 * this.scaleFactor,
        duration: 100,
      });
    };

    this.deselectButton = (button) => {
      this.tweens.add({
        targets: button,
        scale: 0.4 * this.scaleFactor,
        duration: 100,
      });
    };

    // Menu button array and selected index
    this.Buttons = [
      {
        button: this.playAgainButton,
        action: retryFunction,
      },
      {
        button: this.lobbyButton,
        action: backToHomeFunction,
      },
    ];

    this.selectedIndex = 0;
    this.hasControllerSelection = false;

    // Outline showing where the controller is (drawn in update())
    this.selectionOutline = createSelectionOutline(this);

    this.resize({
      width: this.scale.width,
      height: this.scale.height,
    });

    this.scale.on('resize', this.resize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.resize, this);
    });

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
    const controls = this.InputManager.getControlsP1;
    const controllerInput =
      controls.padUp || controls.padDown || controls.button3 || controls.button4;
    if (this.InputManager.usingGamepad && controllerInput) {
      this.hasControllerSelection = true;
    }

    updateSelectionOutline(
      this,
      this.selectionOutline,
      this.Buttons?.[this.selectedIndex]?.button,
      this.InputManager.usingGamepad && this.hasControllerSelection,
    );
    // Only Player 1's controller navigates the menu
    const up = controls.padUp;
    const down = controls.padDown;
    const upPressed = up && this._hasReadVerticalInput && !this._previousUp;
    const downPressed = down && this._hasReadVerticalInput && !this._previousDown;
    this._previousUp = up;
    this._previousDown = down;
    this._hasReadVerticalInput = true;

    if (upPressed) {
      this.deselectButton(
        this.Buttons[this.selectedIndex].button,
        this.Buttons[this.selectedIndex].y,
      );

      this.selectedIndex--;

      if (this.selectedIndex < 0) {
        this.selectedIndex = this.Buttons.length - 1;
      }

      this.selectButton(
        this.Buttons[this.selectedIndex].button,
        this.Buttons[this.selectedIndex].y,
      );
    }
    if (downPressed) {
      this.deselectButton(
        this.Buttons[this.selectedIndex].button,
        this.Buttons[this.selectedIndex].y,
      );

      this.selectedIndex++;

      if (this.selectedIndex >= this.Buttons.length) {
        this.selectedIndex = 0;
      }

      this.selectButton(
        this.Buttons[this.selectedIndex].button,
        this.Buttons[this.selectedIndex].y,
      );
    }
    if (upPressed || downPressed) menuMoveFeedback(this);
    if (controls.button3 && !this.InputManager.keys.select.isDown) {
      this.Buttons[this.selectedIndex].action?.();
    } else if (controls.button4) {
      this.Buttons[1].action?.();
    }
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
