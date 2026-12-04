import { getHeightFactor } from '../src/settings/roadConstants.js';

// Small helpers that the car sounds share (CarSensor.js and CarPassBy.js).

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// A car that still drives: it exists, is not dead and can still collide.
export function isLiveCar(car) {
  if (!car || !car.active || car.dead) return false;
  return Boolean(car.body && car.body.enable);
}

// How fast a car moves on the screen, in pixels per second.
export function getVelocity(car) {
  let y = car.body.velocity?.y ?? 0;

  // Manually moved cars use a speed scaled to the scene height.
  if (Number.isFinite(car.speed)) {
    const heightFactor = getHeightFactor(car.scene);
    y = car.speed * heightFactor;
  }

  return {
    x: car.body.velocity?.x ?? 0,
    y,
  };
}
