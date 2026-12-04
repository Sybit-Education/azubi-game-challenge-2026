// Numbers that describe the road. They are used by the cars, the road objects,
// the warnings and the sounds, so they live in one place.

export const LANE_COUNT = 4;

// All speeds and sizes are tuned for a screen that is 1200px high.
export const REFERENCE_HEIGHT = 1200;

export const ROAD_BASE_SPEED = 700;
// Enemy cars drive with the traffic, so they come closer more slowly.
export const ENEMY_CAR_BASE_SPEED = 400;
export const ROAD_MAX_SPEED = 1600;
// The road gets this much faster for every millisecond of play time.
export const ROAD_ACCELERATION = 0.005;

// Speed of the road (or of something on it) after `elapsedTime` milliseconds of play time.
export function getRoadSpeed(baseSpeed, elapsedTime) {
  return Math.min(ROAD_MAX_SPEED, baseSpeed + elapsedTime * ROAD_ACCELERATION);
}

// Multiply speeds and sizes with this factor so they fit the real screen height.
export function getHeightFactor(scene) {
  return scene.scale.height / REFERENCE_HEIGHT;
}
