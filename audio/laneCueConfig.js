import { LANE_COUNT } from '../src/settings/roadConstants.js';

export const LANE_CUE_CONFIG = Object.freeze({
  laneCount: LANE_COUNT,
  laneCueFrequencies: Object.freeze([330, 440, 550, 660]),
  laneCueGain: 0.055,
  laneCueAttackSeconds: 0.015,
  laneCueDurationSeconds: 0.16,
});
