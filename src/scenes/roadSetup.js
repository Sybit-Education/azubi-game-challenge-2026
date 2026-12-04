import Nametag from '../objects/Nametag.js';
import Track from '../objects/Track.js';
import Border from '../objects/Wall.js';
import { LANE_COUNT } from '../settings/roadConstants.js';

// The starting grid (StartScene) and the race (GameScene) show the same road.
// These functions build it for both of them. The scene needs this.car and, with two
// players, this.secondCar before it calls them.

// Creates the two road pictures on top of each other (scene.track1, scene.track2)
// and puts every car in the middle of its lane.
export function createRoad(scene) {
  scene.track1 = new Track(scene, scene.scale.width / 2, 0);
  scene.track2 = new Track(scene, scene.scale.width / 2, -scene.scale.height);
  const laneWidth = scene.track1.displayWidth / LANE_COUNT;
  const roadLeft = scene.track1.x - scene.track1.displayWidth / 2;

  for (const car of [scene.car, scene.secondCar]) {
    if (!car) continue;
    car.x = roadLeft + (car.currentLane + 0.5) * laneWidth;
  }
}

// Creates the walls left and right of both road pictures (scene.walls).
export function createRoadWalls(scene) {
  const screenCenterX = scene.scale.width / 2;
  const roadHalfWidth = scene.track1.displayWidth / 2;

  const wall1 = new Border(scene, 0, 0);
  const wall2 = new Border(scene, 0, 0);
  const wall3 = new Border(scene, 0, -scene.scale.height);
  const wall4 = new Border(scene, 0, -scene.scale.height);
  const wallHalfWidth = wall1.displayWidth / 2;
  const leftWallX = screenCenterX - roadHalfWidth - wallHalfWidth;
  const rightWallX = screenCenterX + roadHalfWidth + wallHalfWidth;

  wall1.x = leftWallX;
  wall2.x = rightWallX;
  wall3.x = leftWallX;
  wall4.x = rightWallX;

  wall2.setFlipX(true);
  wall4.setFlipX(true);

  scene.walls = [wall1, wall2, wall3, wall4];
}

// Creates the name above every car (scene.nametags).
export function createNametags(scene) {
  scene.nametags = [new Nametag(scene, scene.car, 1)];
  if (scene.secondCar) {
    scene.nametags.push(new Nametag(scene, scene.secondCar, 2));
  }
}
