import Phaser from 'phaser';
import MenuScene from './scenes/Menus/MenuScene.js';
import GameScene from './scenes/GameScene.js';
import LoadingScene from './scenes/LoadingScene.js';
import PopUpScene from './scenes/Menus/PopUpScene.js';
import StartScene from './scenes/StartScene.js';
import GameoverScene from './scenes/GameoverScene.js';
import CreditsScene from './scenes/CreditsScene.js';
import ChristmasScene from './scenes/Menus/ChristmasScene.js';
import BootScene from './scenes/Menus/BootScene.js';
import LeaderboardScene from './scenes/LeaderboardScene.js';
import NameInputScene from './scenes/Menus/NameInputScene.js';
import TutorialScene from './tutorial/TutorialScene.js';
import { getScaleConfig } from './kioskScale.js';

const scale = getScaleConfig(Phaser.Scale, window.location.search);
document.body.classList.toggle('kiosk-mode', scale.mode === Phaser.Scale.FIT);

// Global phaser config
const config = {
  type: Phaser.AUTO,
  scale,

  backgroundColor: '#000000',
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
    },
  },

  input: {
    gamepad: true,
  },

  loader: {
    baseURL: import.meta.env.BASE_URL,
  },

  scene: [
    BootScene,
    MenuScene,
    LoadingScene,
    NameInputScene,
    StartScene,
    GameScene,
    PopUpScene,
    GameoverScene,
    CreditsScene,
    ChristmasScene,
    LeaderboardScene,
    TutorialScene,
  ],
};

// Create game
new Phaser.Game(config);
