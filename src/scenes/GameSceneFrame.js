import { updateIceWarning, updateLaneDanger } from './GameSceneWarnings.js';
import { updateButtonPromptPressed } from '../objects/buttonPrompts.js';
import EnemyCar from '../objects/EnemyCar.js';
import { ROAD_BASE_SPEED, getRoadSpeed } from '../settings/roadConstants.js';
import { FRAME_MS_AT_60_FPS, smoothingShare } from '../utils/smoothing.js';

function updatePlayer(scene, player, car, controls, delta) {
  // The second car is null in single-player.
  if (!car || car.dead) return;

  car.move(controls, delta);

  if (player === 1) {
    // Same check as the sparks, so the text and the scrape sound (updateRoadEdgeScrape)
    // behave the same on both sides
    const currentRoadEdge = car.getWallSide();
    const edgeChanged = currentRoadEdge !== scene.lastPlayerRoadEdge;

    if (scene.registry.get('accessibility enabled') && edgeChanged && currentRoadEdge !== null) {
      scene.gameStatus.textContent = `${currentRoadEdge} road edge`;
    }

    scene.lastPlayerRoadEdge = currentRoadEdge;
  }

  car.update_boundary_particles();
  car.intendedXVelocity = car.body.velocity.x;

  // Continuous vibration while grinding along the wall, and while the screen is dizzy
  // (the nausea wobble hits everyone still racing, for as long as it lasts)
  if (car.boundaryParticles?.emitting) scene.InputManager.rumbleHold(player, 'scrape');
  if (scene.ItemManager.nauseaTweenActive) scene.InputManager.rumbleHold(player, 'dizzy');
}

function updateRoadEdgeScrape(scene) {
  // The second car is null in single-player.
  const scraping = [scene.car, scene.secondCar].some(
    (car) => car && !car.dead && car.boundaryParticles?.emitting,
  );

  if (!scraping) {
    scene.roadEdgeScrape.stop();
    return;
  }

  // With accessibility on, player 1 hears the scrape only from the side of the wall
  // they hit (-1 = left ear, 1 = right ear); otherwise it plays in the middle.
  let pan = 0;
  const wallSide = scene.car.dead ? null : scene.car.getWallSide();
  if (scene.registry.get('accessibility enabled') && wallSide) {
    pan = wallSide === 'left' ? -1 : 1;
  }

  // play() resets the pan, so pass it in when starting and update it while playing
  if (scene.roadEdgeScrape.isPlaying) {
    scene.roadEdgeScrape.setPan(pan);
  } else if (!scene.sound.locked) {
    scene.roadEdgeScrape.play({ pan });
  }
}

function updateRoadObjects(scene, delta) {
  scene.roadObjects = scene.roadObjects.filter((roadObject) => {
    roadObject.move(scene.elapsedTime, delta);
    return roadObject.active;
  });

  updateLaneDanger(scene);
  updateIceWarning(scene);
}

function updateAudio(scene, delta) {
  scene.laneAnnouncements.update();
  scene.dangerAnnouncements.update();
  scene.itemAnnouncements.update();
  // Update after movement so sounds use the cars' current positions.
  const carsForAudio = scene.getCarsForAudio();
  const obstaclesForAudio = scene.getObstaclesForAudio();
  for (const sensor of scene.carSensors) sensor.update(delta, obstaclesForAudio);
  scene.carPassBy.update(carsForAudio);
}

// true when a and b overlap at least 50%
function overlapsHalf(a, b) {
  const overlapX = Math.min(a.body.right, b.body.right) - Math.max(a.body.left, b.body.left);
  const overlapY = Math.min(a.body.bottom, b.body.bottom) - Math.max(a.body.top, b.body.top);
  const overlapPercent = (overlapX * overlapY) / (a.body.width * a.body.height);
  return overlapPercent >= 0.5;
}

function fadeCar(car, onTop, delta) {
  const targetAlpha = onTop ? 0.5 : 1;
  // 10 % closer each frame at 60 frames per second, equally fast on faster monitors
  car.alpha += (targetAlpha - car.alpha) * smoothingShare(0.1, FRAME_MS_AT_60_FPS, delta);
}

function updateOverlapCheck(scene, delta) {
  const enemyCars = scene.roadObjects.filter((roadObject) => roadObject instanceof EnemyCar);
  const items = scene.ItemManager;

  if (!scene.car.dead) {
    const onEnemy = scene.physics.overlap(scene.car, enemyCars, undefined, overlapsHalf);

    // shield blinking and extra life already blink the alpha, don't fight them
    if (!items.shieldBlinkTweenCar1 && !items.invulnerableCar1) {
      fadeCar(scene.car, onEnemy, delta);
    }
  }

  if (!scene.secondCar || scene.secondCar.dead) return; // single player has no second car

  const onPlayer1 = scene.physics.overlap(scene.car, scene.secondCar, undefined, overlapsHalf);
  const onEnemy2 = scene.physics.overlap(scene.secondCar, enemyCars, undefined, overlapsHalf);

  if (!items.shieldBlinkTweenCar2 && !items.invulnerableCar2) {
    fadeCar(scene.secondCar, onPlayer1 || onEnemy2, delta);
  }
}

// Shows each player's A / B / Y shop icons while a gamepad was the last input
// and that player has one; the icons press in while their button is held.
function updateShopPrompts(scene) {
  const input = scene.InputManager;
  const players = [
    [1, scene.shopPromptsP1, input.padConnectedP1, input.getControlsP1],
    [2, scene.shopPromptsP2, input.padConnectedP2, input.getControlsP2],
  ];
  for (const [player, prompts, hasPad, controls] of players) {
    if (!prompts) continue;
    // Per player: one player on the keyboard sees 1 / 2 / 3 even if the other uses a pad
    const show = Boolean(hasPad && input.playerUsingPad(player));
    for (const prompt of prompts) {
      updateButtonPromptPressed(prompt, controls);
      prompt.setVisible(show);
    }
  }
}

function updateTrackAndHud(scene, delta) {
  const targetTrackSpeed = getRoadSpeed(ROAD_BASE_SPEED, scene.elapsedTime);
  scene.track1.speed = targetTrackSpeed;
  scene.track2.speed = targetTrackSpeed;

  if (!scene.car.dead) scene.car.update_meters(targetTrackSpeed, delta);
  if (scene.secondCar && !scene.secondCar.dead) {
    scene.secondCar.update_meters(targetTrackSpeed, delta);
  }

  for (const wall of scene.walls) {
    wall.speed = targetTrackSpeed;
    wall.move(delta);
  }

  scene.track1.move(delta);
  scene.track2.move(delta);
  scene.hud.update(delta);
  scene.ItemManager.itemShop();
  updateShopPrompts(scene);
  scene.coinAnnouncements.update();
  scene.coinText1.setText(String(scene.ItemManager.coinBudgetPlayer1));

  if (scene.isMultiplayer && scene.coinText2) {
    scene.coinText2.setText(String(scene.ItemManager.coinBudgetPlayer2));
  }
}

export function updateGameScene(scene, delta) {
  if (!scene.registry.get('accessibility enabled')) scene.speech.silence();
  scene.InputManager.update();
  scene.elapsedTime += delta;
  scene.ItemManager.updateMagnets(delta);

  updatePlayer(scene, 1, scene.car, scene.InputManager.getControlsP1, delta);
  updateRoadEdgeScrape(scene);
  updatePlayer(scene, 2, scene.secondCar, scene.InputManager.getControlsP2, delta);
  updateOverlapCheck(scene, delta);
  updateRoadObjects(scene, delta);
  updateAudio(scene, delta);
  updateTrackAndHud(scene, delta);
}
