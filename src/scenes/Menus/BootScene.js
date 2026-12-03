import Phaser from 'phaser';

import { loadSettings } from '../../settings/gameSettings.js';
import { rumble } from '../../objects/rumble.js';
import { loadGameFonts } from '../../utils/loadFonts.js';
import { keepAudioOutputAwake } from '../../../audio/keepAudioOutputAwake.js';
import { setMusicVolume } from '../../../audio/sounds.js';

/** Initializes shared audio, fonts and settings before opening the selected menu. */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  /**
   * Enables the output keep-alive, waits for menu fonts and restores settings.
   *
   * @returns {Promise<void>} Resolves after requesting the selected menu scene.
   */
  async create() {
    keepAudioOutputAwake(this.sound);

    try {
      await loadGameFonts(document.fonts);
    } catch (error) {
      const message = 'Could not load game fonts.\nCheck the installation and reload.';
      console.error('Could not load game fonts:', error);
      document.getElementById('accessible-ui').hidden = true;
      document.getElementById('game-status').textContent = message;
      this.add
        .text(this.scale.width / 2, this.scale.height / 2, message, {
          fontFamily: 'sans-serif',
          fontSize: '24px',
          color: '#ffffff',
          align: 'center',
        })
        .setOrigin(0.5);
      return;
    }

    // Load persisted settings early so all scenes can rely on registry values.
    const settings = loadSettings();
    this.registry.set('accessibility enabled', settings.accessibilityMode);
    this.registry.set('gameMode', settings.gameMode);
    this.registry.set('vibration', settings.vibration);
    rumble.setLevel(settings.vibration);
    this.registry.set('joyConControls', settings.joyConControls);
    this.registry.set('musicVolume', settings.musicVolume);
    setMusicVolume(settings.musicVolume);

    this.scene.start(settings.gameMode === 'christmas' ? 'ChristmasScene' : 'MenuScene');
  }
}
