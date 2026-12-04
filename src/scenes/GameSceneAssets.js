import { preloadSceneMusic } from '../../audio/sounds.js';
import { preloadButtonPrompts } from '../objects/buttonPrompts.js';

// Everything the race (GameScene) needs to load. The LoadingScene loads it while the loading
// screen is shown, so there is no pause when the race starts. GameScene.preload() asks for
// the same list again; Phaser skips what is already loaded.

const PLAYER_SKINS = 'assets/images/entities/player-skins';
const OBSTACLES = 'assets/images/entities/obstacles';

export function preloadGameplayImages(scene) {
  preloadPlayerImages(scene);
  preloadRoadImages(scene);
  preloadEffectImages(scene);
  preloadPlayerStateImages(scene);
  preloadHudImages(scene);
}

// The race music of the game mode that is chosen right now.
export function preloadGameplayMusic(scene) {
  if (scene.registry.get('gameMode') === 'christmas') {
    preloadSceneMusic(scene, 'christmas-gameplay-music');
  } else {
    preloadSceneMusic(scene, 'normal-gameplay-music');
  }
}

function preloadPlayerImages(scene) {
  scene.load.image('car', `${PLAYER_SKINS}/player-sprites/sybit-kart-player-1.png`);
  scene.load.image('car2', `${PLAYER_SKINS}/player-sprites/sybit-kart-player-2.png`);
  scene.load.image('winter-car', `${PLAYER_SKINS}/player-sprites/winter-car-P1.png`);
  scene.load.image('winter-car2', `${PLAYER_SKINS}/player-sprites/winter-car-P2.png`);
  scene.load.image(
    'p1-nametag-arrow',
    'assets/images/entities/player-nametags/p1-nametag-arrow.png',
  );
  scene.load.image(
    'p2-nametag-arrow',
    'assets/images/entities/player-nametags/p2-nametag-arrow.png',
  );
}

function preloadRoadImages(scene) {
  scene.load.image('track', 'assets/images/race-track-assets/road.png');
  scene.load.image('border', 'assets/images/race-track-assets/border.png');

  for (let number = 1; number <= 3; number++) {
    scene.load.image(`enemy-car${number}`, `${OBSTACLES}/enemy-car-${number}.png`);
  }

  scene.load.image('coin', 'assets/images/entities/coin.png');
  scene.load.image('coinMultiplier', 'assets/images/entities/coin-multiplier.png');
  scene.load.image('item', 'assets/images/entities/mystery-box.png');
  scene.load.image('ice-obstacle', `${OBSTACLES}/ice-obstacle.png`);
  scene.load.image('oil-obstacle', `${OBSTACLES}/oil-obstacle.png`);
  scene.load.image('extraLife', 'assets/images/entities/extra-life.png');

  for (let number = 1; number <= 7; number++) {
    scene.load.image(`random-object${number}`, `${OBSTACLES}/random-object-${number}.png`);
  }

  scene.load.image('duck-fly-up', `${OBSTACLES}/bird-fly-up.png`);
  scene.load.image('duck-fly-down', `${OBSTACLES}/bird-fly-down.png`);
}

function preloadEffectImages(scene) {
  scene.load.image('boundary-particle', 'assets/images/particles/friction-particle2.png');
  scene.load.atlas(
    'snowflakeAtlas',
    'assets/images/particles/snowflake-atlas.png',
    'assets/images/particles/snowflake-atlas.json',
  );

  scene.load.image('background', 'assets/images/map-skins/background-sybit-city.png');
  scene.load.image('background-flash', 'assets/images/map-skins/background-sybit-city-off.png');
  scene.load.image('background-winter', 'assets/images/map-skins/background-winter-map.png');
}

// Shield, blinker and brake light versions of the player cars.
function preloadPlayerStateImages(scene) {
  const states = `${PLAYER_SKINS}/player-states`;

  scene.load.image('carShield', `${states}/sybit-kart-player-1-shield.png`);
  scene.load.image('carShield2', `${states}/sybit-player-2-shield.png`);
  scene.load.image('carShieldChristmas', `${states}/winter-car-P1-shield.png`);
  scene.load.image('carShieldChristmas2', `${states}/winter-car-P2-shield.png`);

  scene.load.image('blinkLeft', `${states}/sybit-kart-player-1-blink-left.png`);
  scene.load.image('blinkRight', `${states}/sybit-kart-player-1-blink-right.png`);
  scene.load.image('blinkLeft2', `${states}/sybit-player-2-blink-left.png`);
  scene.load.image('blinkRight2', `${states}/sybit-player-2-blink-right.png`);
  scene.load.image('brakeLights', `${states}/sybit-player-1-brakelights.png`);
  scene.load.image('brakeLights2', `${states}/sybit-player-2-brakelights.png`);

  scene.load.image('winterBlinkRight', `${states}/winter-car-P1-blink-right.png`);
  scene.load.image('winterBlinkLeft', `${states}/winter-car-P1-blink-left.png`);
  scene.load.image('winterBrakeLights', `${states}/winter-car-P1-brakelights.png`);
  scene.load.image('winterBlinkLeft2', `${states}/winter-car-P2-blink-left.png`);
  scene.load.image('winterBlinkRight2', `${states}/winter-car-P2-blink-right.png`);
  scene.load.image('winterBrakeLights2', `${states}/winter-car-P2-brakelights.png`);
}

function preloadHudImages(scene) {
  scene.load.image('hotbar', 'assets/images/race-track-assets/hotbar.png');
  scene.load.image('hotbarMultiplayer', 'assets/images/race-track-assets/hotbarMultiplayer.png');
  scene.load.image('hotbar-coin', 'assets/images/race-track-assets/hotbar-coin.png');
  preloadButtonPrompts(scene);
  scene.load.image('shield', 'assets/images/hud-icons/shield.png');
  scene.load.image('shrink', 'assets/images/hud-icons/shrink.png');
  scene.load.image('grow', 'assets/images/hud-icons/grow.png');
  scene.load.image('stats-background', 'assets/images/hud-icons/stats-background.png');
  scene.load.image('magnet', 'assets/images/hud-icons/magnet.png');
  scene.load.image('speedometer', 'assets/images/hud-icons/speedometer.png');
  scene.load.image('speedometer-pointer', 'assets/images/hud-icons/speedometer-pointer.png');
}
