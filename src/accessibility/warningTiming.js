import { ROAD_BASE_SPEED, ROAD_MAX_SPEED } from '../settings/roadConstants.js';

export const MAX_PICKUP_WARNING_SECONDS = 7;
export const ICE_WARNING_SECONDS = 5;
// Cars and obstacles: CarSensor starts beeping 4 seconds before a crash, plus time to react.
export const HAZARD_WARNING_SECONDS = 5;

export function getPickupWarningSeconds(speed) {
  // RoadObject accelerates from the base speed to the maximum speed; add up to two seconds
  // of lead time.
  const progress = Math.max(
    0,
    Math.min(1, (speed - ROAD_BASE_SPEED) / (ROAD_MAX_SPEED - ROAD_BASE_SPEED)),
  );
  return 5 + (MAX_PICKUP_WARNING_SECONDS - 5) * progress;
}
