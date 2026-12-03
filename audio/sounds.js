import menuClickUrl from './menu/menuclick.mp3?url';
import menuFocusUrl from './menu/menu-focus.ogg?url';
import typingClick1Url from './menu/typing-click-1.wav?url';
import typingClick2Url from './menu/typing-click-2.wav?url';
import typingClick3Url from './menu/typing-click-3.wav?url';
import typingClick4Url from './menu/typing-click-4.wav?url';
import christmasModeSound from './menu/christmas-whoosh.mp3?url';
import secondChristmasSound from './menu/winter-wind.mp3?url';
import normalMenuMusicUrl from './music/normalMenu.mp3?url';
import christmasMenuMusicUrl from './music/christmasMenu.mp3?url';
import christmasGameplayMusicUrl from './music/christmasGameplay.mp3?url';
import normalGameplayBeginningUrl from './music/normal-gameplay-beginning.wav?url';
import normalGameplayLoopUrl from './music/normal-gameplay-infinite-loop.wav?url';
import collectCoinUrl from './gameplay/collect-coin.mp3?url';
import collectExtraLifeUrl from './gameplay/collect-extra-life.mp3?url';
import coinMultiplierPickedUpUrl from './gameplay/coin-multiplier-picked-up.mp3?url';
import restoreSizeUrl from './gameplay/restore-size.mp3?url';
import collectMagnetUrl from './gameplay/collect-magnet.mp3?url';
import shieldCollectedUrl from './gameplay/shield-collected.mp3?url';
import shieldOverUrl from './gameplay/shield-over.mp3?url';

import countdown3Url from './gameplay/splits/countdown-3.wav?url';
import countdown2Url from './gameplay/splits/countdown-2.wav?url';
import countdown1Url from './gameplay/splits/countdown-1.wav?url';
import countdownGoUrl from './gameplay/splits/countdown-go.wav?url';
import dangerGoLeftUrl from './gameplay/splits/danger-go-left.wav?url';
import dangerGoRightUrl from './gameplay/splits/danger-go-right.wav?url';
import dangerDoubleLeftUrl from './gameplay/splits/danger-double-left.wav?url';
import dangerDoubleRightUrl from './gameplay/splits/danger-double-right.wav?url';
import sensorBeepUrl from './gameplay/sensor-beep.wav?url';
import carPassByUrl from './gameplay/car-pass-by-spatial.wav?url';
import carPassByJohnnyUrl from './gameplay/car-pass-by-johnnyfarmer-spatial.wav?url';
import carPassByHighwayUrl from './gameplay/car-pass-by-961-studios-spatial.wav?url';
import changeSizeUrl from './gameplay/change-size.wav?url';
import collisionHitUrl from './gameplay/collision-hit.wav?url';
import collisionImpactUrl from './gameplay/collision-impact.mp3?url';
import collisionBangUrl from './gameplay/collision-bang.mp3?url';
import roadEdgeScrapeUrl from './gameplay/road-edge-scrape.wav?url';
import iceWarningUrl from './gameplay/ice-warning.wav?url';
import duckQuack1Url from './gameplay/duck-quack-1.mp3?url';
import duckQuack2Url from './gameplay/duck-quack-2.mp3?url';
import duckQuack3Url from './gameplay/duck-quack-3.mp3?url';
import gnomeScreamUrl from './gameplay/gnome-scream.mp3?url';
import { DEFAULT_SETTINGS } from '../src/settings/gameSettings.js';

const duckQuackSounds = [
  { key: 'duck-quack-1', url: duckQuack1Url },
  { key: 'duck-quack-2', url: duckQuack2Url },
  { key: 'duck-quack-3', url: duckQuack3Url },
];

const typingSounds = [
  { key: 'typing-click-1', url: typingClick1Url },
  { key: 'typing-click-2', url: typingClick2Url },
  { key: 'typing-click-3', url: typingClick3Url },
  { key: 'typing-click-4', url: typingClick4Url },
];

export const TYPING_SOUND_KEYS = typingSounds.map((sound) => sound.key);

export function preloadTypingSounds(scene) {
  for (const sound of typingSounds) loadSound(scene, sound.key, sound.url);
}

export const DUCK_QUACK_SOUND_KEYS = duckQuackSounds.map((sound) => sound.key);

function loadSound(scene, key, fileUrl) {
  if (scene.cache.audio.exists(key)) return;

  // Vite supplies an asset path. Use a complete URL so Phaser cannot prefix
  // its loader base and accidentally turn / + /audio into //audio.
  const url = new URL(fileUrl, document.baseURI).href;
  scene.load.audio(key, url);
}

export function preloadCountdownSounds(scene) {
  loadSound(scene, 'countdown-3', countdown3Url);
  loadSound(scene, 'countdown-2', countdown2Url);
  loadSound(scene, 'countdown-1', countdown1Url);
  loadSound(scene, 'countdown-go', countdownGoUrl);
}

export function preloadSceneMusic(scene, key) {
  switch (key) {
    case 'normal-menu-music':
      loadSound(scene, key, normalMenuMusicUrl);
      break;
    case 'christmas-menu-music':
      loadSound(scene, key, christmasMenuMusicUrl);
      break;
    case 'christmas-gameplay-music':
      loadSound(scene, key, christmasGameplayMusicUrl);
      break;
    case 'normal-gameplay-music':
      loadSound(scene, 'normal-gameplay-beginning', normalGameplayBeginningUrl);
      loadSound(scene, 'normal-gameplay-infinite-loop', normalGameplayLoopUrl);
      break;
  }
}

// The music track that's playing, and the scene it belongs to. A scene can take it over
// (continueSceneMusic) so it keeps playing across a scene change, e.g. menu → leaderboard.
let currentMusic = null; // { key, sound, owner, startMusic, volume }

// The player's music volume setting (gameSettings.js, in percent) as a multiplier on the
// volume each scene asks for. The default setting plays music exactly as loud as the
// scenes ask; 0 % mutes it, 100 % doubles it.
let musicVolumeFactor = 1;

/** Applies the music volume setting (percent) right away, also to music already playing. */
export function setMusicVolume(percent) {
  musicVolumeFactor = percent / DEFAULT_SETTINGS.musicVolume;
  currentMusic?.sound.setVolume(currentMusic.volume * musicVolumeFactor);
}

function stopCurrentMusic(scene) {
  if (!currentMusic) return;
  scene.sound.off('unlocked', currentMusic.startMusic);
  currentMusic.sound.destroy();
  currentMusic = null;
}

// Makes `scene` the owner of the current music. When the owner shuts down, the music
// stops, unless the next scene took it over in the meantime (scenes do that in init(),
// which runs right after the previous scene shuts down, in the same game step).
function claimMusic(scene) {
  const music = currentMusic;
  music.owner = scene;
  scene.events.once('shutdown', () => {
    scene.game.events.once('poststep', () => {
      if (currentMusic === music && music.owner === scene) stopCurrentMusic(scene);
    });
  });
}

/**
 * Keeps the music from the previous scene playing in `scene`. With `key`, only that
 * track is kept (so a menu doesn't adopt the race music). Call it from init().
 */
export function continueSceneMusic(scene, key) {
  if (!currentMusic || (key && currentMusic.key !== key)) return;
  claimMusic(scene);
}

export function playSceneMusic(scene, key, volume, loopKey = null) {
  // Already playing (taken over from the previous scene): keep it going, no restart
  if (currentMusic?.key === key) {
    currentMusic.volume = volume;
    currentMusic.sound.setVolume(volume * musicVolumeFactor);
    if (currentMusic.owner !== scene) claimMusic(scene);
    // Restart it if something stopped it in the meantime
    if (!currentMusic.sound.isPlaying && !scene.sound.locked) currentMusic.sound.play();
    return;
  }

  stopCurrentMusic(scene);
  const sound = scene.sound.add(key, {
    loop: loopKey === null,
    volume: volume * musicVolumeFactor,
  });
  const music = { key, sound, owner: null, startMusic: null, volume };
  const startMusic = () => {
    if (loopKey) {
      sound.once('complete', () => {
        if (currentMusic !== music) return;
        sound.destroy();
        music.sound = scene.sound.add(loopKey, {
          loop: true,
          volume: music.volume * musicVolumeFactor,
        });
        music.sound.play();
      });
    }
    sound.play();
  };
  music.startMusic = startMusic;
  currentMusic = music;

  // The first menu may open before the browser allows audio playback.
  if (scene.sound.locked) {
    scene.sound.once('unlocked', startMusic);
  } else {
    startMusic();
  }
  claimMusic(scene);
}

export function preloadGameplaySounds(scene) {
  loadSound(scene, 'collect-coin', collectCoinUrl);
  loadSound(scene, 'collect-extra-life', collectExtraLifeUrl);
  loadSound(scene, 'coin-multiplier-picked-up', coinMultiplierPickedUpUrl);
  loadSound(scene, 'restore-size', restoreSizeUrl);
  loadSound(scene, 'collect-magnet', collectMagnetUrl);
  loadSound(scene, 'shield-collected', shieldCollectedUrl);
  loadSound(scene, 'shield-over', shieldOverUrl);
  loadSound(scene, 'car-sensor', sensorBeepUrl);
  loadSound(scene, 'car-pass-by', carPassByUrl);
  loadSound(scene, 'car-pass-by-johnnyfarmer', carPassByJohnnyUrl);
  loadSound(scene, 'car-pass-by-961-studios', carPassByHighwayUrl);
  loadSound(scene, 'change-size', changeSizeUrl);
  loadSound(scene, 'collision-hit', collisionHitUrl);
  loadSound(scene, 'collision-impact', collisionImpactUrl);
  loadSound(scene, 'collision-bang', collisionBangUrl);
  loadSound(scene, 'road-edge-scrape', roadEdgeScrapeUrl);
  loadSound(scene, 'ice-warning', iceWarningUrl);
  loadSound(scene, 'gnomescream', gnomeScreamUrl);
  loadSound(scene, 'danger-go-left', dangerGoLeftUrl);
  loadSound(scene, 'danger-go-right', dangerGoRightUrl);
  loadSound(scene, 'danger-double-left', dangerDoubleLeftUrl);
  loadSound(scene, 'danger-double-right', dangerDoubleRightUrl);
  for (const sound of duckQuackSounds) {
    loadSound(scene, sound.key, sound.url);
  }
}

export function preloadMenuSounds(scene) {
  loadSound(scene, 'menu-click', menuClickUrl);
  loadSound(scene, 'menu-focus', menuFocusUrl);
  loadSound(scene, 'christmas-whoosh', christmasModeSound);
  loadSound(scene, 'winter-wind', secondChristmasSound);
}

export function playMenuClick(scene) {
  // Clicky "click-clack" like the name input's keys (only while a controller is in use)
  scene.InputManager?.rumbleClick?.();
  if (!scene.cache.audio.exists('menu-click')) return;
  // Phaser's sound manager belongs to the game, so scene changes do not cut off clicks.
  scene.sound.play('menu-click', { volume: 0.3 });
}

let lastFocusTime = -Infinity;

// The sound for moving onto a menu button (mouse hover, keyboard focus or controller).
export function playMenuFocus(scene) {
  // Mouse and keyboard can reach the same control in quick succession.
  // A short minimum interval prevents duplicate focus sounds.
  const now = performance.now();
  if (now - lastFocusTime < 80) return;
  lastFocusTime = now;
  // Browser audio may stay locked until the first user interaction.
  if (!scene.sound.locked && scene.cache.audio.exists('menu-focus')) {
    scene.sound.play('menu-focus', { volume: 0.12 });
  }
}

export function bindMenuFocusSounds(scene, elementIds) {
  const elements = elementIds.map((id) => document.getElementById(id));
  const playFocus = () => playMenuFocus(scene);
  for (const element of elements) element.addEventListener('focus', playFocus);
  const buttons = scene.children.list.filter(
    (object) => object.input && (object.type === 'Image' || object.type === 'Text'),
  );
  for (const button of buttons) button.on('pointerover', playFocus);
  // HTML elements survive scene changes, so their listeners must be removed.
  scene.events.once('shutdown', () => {
    for (const element of elements) element.removeEventListener('focus', playFocus);
    for (const button of buttons) button.off('pointerover', playFocus);
  });
}
