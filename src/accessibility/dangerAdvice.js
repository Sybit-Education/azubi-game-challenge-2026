// Decides which dodge advice a blind player hears.
//
// Every lane has a list of "blocks": { start, end, obstacle }. start and end are seconds
// from now: from `start` to `end` the obstacle is beside the car, so the lane is blocked.
// The lists come from getLaneBlocks in GameSceneWarnings.js.

import { LANE_COUNT } from '../settings/roadConstants.js';

// A quick player presses the key this long after the clip started.
const QUICK_PRESS_SECONDS = 0.3;
// A slow player presses the key this long after the clip ended.
const SLOW_REACTION_SECONDS = 0.5;
// A player with a normal reaction. Only used when the slow one would crash anyway.
const NORMAL_REACTION_SECONDS = 0.25;
// After the key press the car needs this long to be out of its old lane.
const LEAVE_SECONDS = 0.15;
// One lane change: 300 ms tween and 300 ms cooldown (see Car.js), plus a small reserve.
const LANE_CHANGE_SECONDS = 0.35;
// The second key press of a double move may come a bit late.
const SECOND_PRESS_SECONDS = 0.15;
// Obstacles are treated as a bit longer than they are.
const MARGIN_SECONDS = 0.1;
// Without a way out, "Brake" is said when the obstacle is this close.
const LAST_CALL_SECONDS = 1.5;
// A lane that stays free this long after arriving needs no second advice right away.
const CALM_SECONDS = 2;
// When looking ahead, a later advice is tried every 0.2 seconds.
const STEP_SECONDS = 0.2;

const MOVES = [
  { text: 'Go left', direction: -1, steps: 1 },
  { text: 'Go right', direction: 1, steps: 1 },
  { text: 'Double left', direction: -1, steps: 2 },
  { text: 'Double right', direction: 1, steps: 2 },
];

// How long a lane stays free, looking from the time `from` on.
// Infinity means: no known obstacle is coming.
function freeUntil(laneBlocks, from) {
  let until = Infinity;
  for (const block of laneBlocks) {
    // This obstacle has passed by then.
    if (block.end + MARGIN_SECONDS <= from) continue;

    let blockedFrom = block.start - MARGIN_SECONDS;
    if (blockedFrom < from) blockedFrom = from;
    if (blockedFrom < until) until = blockedFrom;
  }
  return until;
}

function isFree(laneBlocks, from, to) {
  return freeUntil(laneBlocks, from) >= to;
}

// Checks a move whose clip starts at `clipStart`. The move has to be safe for a quick key
// press and for a late one. Returns the time when the car has arrived, or null if the move
// is not safe.
function getArrival(blocks, lane, move, clipStart, clipSeconds, reaction) {
  const target = lane + move.direction * move.steps;
  if (target < 0 || target >= LANE_COUNT) return null;

  const earlyPress = clipStart + QUICK_PRESS_SECONDS;
  const latePress = clipStart + clipSeconds[move.text] + reaction;

  // The own lane has to stay free until the car is out of it.
  if (!isFree(blocks[lane], clipStart, latePress + LEAVE_SECONDS)) return null;

  if (move.steps === 1) {
    if (!isFree(blocks[target], earlyPress, latePress + LANE_CHANGE_SECONDS)) return null;
    return latePress + LANE_CHANGE_SECONDS;
  }

  // Double move: through the middle lane, which is left again with the second key press.
  const middle = lane + move.direction;
  const secondPress = latePress + LANE_CHANGE_SECONDS + SECOND_PRESS_SECONDS;
  const arrival = secondPress + LANE_CHANGE_SECONDS;
  if (!isFree(blocks[middle], earlyPress, secondPress + LEAVE_SECONDS)) return null;
  if (!isFree(blocks[target], earlyPress + LANE_CHANGE_SECONDS, arrival)) return null;
  return arrival;
}

// True when the car is not in a dead end in `lane` at the time `time`:
// the lane stays free, or one more advice in time leads to a lane that stays free.
function hasWayOut(blocks, lane, time, clipSeconds, reaction) {
  const crash = freeUntil(blocks[lane], time);
  if (crash === Infinity) return true;

  for (let clipStart = time; clipStart < crash; clipStart += STEP_SECONDS) {
    for (const move of MOVES) {
      const arrival = getArrival(blocks, lane, move, clipStart, clipSeconds, reaction);
      if (arrival === null) continue;

      const target = lane + move.direction * move.steps;
      if (freeUntil(blocks[target], arrival) === Infinity) return true;
    }
  }
  return false;
}

// True when move `a` is the better choice than move `b`.
function isBetter(a, b) {
  // 1. A lane that stays free for a while.
  if (a.calm !== b.calm) return a.calm;
  // 2. One key press is easier than two.
  if (a.steps !== b.steps) return a.steps < b.steps;
  // 3. More room ahead.
  if (a.room !== b.room) return a.room > b.room;
  // 4. Towards the middle of the road, where both sides stay open.
  return a.towardsMiddle && !b.towardsMiddle;
}

// The best move to say right now, or null. Moves into a dead end are left out:
// changing lanes just to crash a moment later would mislead the player.
function getBestMove(blocks, lane, clipSeconds, reaction) {
  let best = null;
  for (const move of MOVES) {
    const arrival = getArrival(blocks, lane, move, 0, clipSeconds, reaction);
    if (arrival === null) continue;

    const target = lane + move.direction * move.steps;
    if (!hasWayOut(blocks, target, arrival, clipSeconds, reaction)) continue;

    const room = freeUntil(blocks[target], arrival) - arrival;
    const option = {
      text: move.text,
      steps: move.steps,
      room,
      calm: room >= CALM_SECONDS,
      towardsMiddle: move.direction === (lane < LANE_COUNT / 2 ? 1 : -1),
    };
    if (best === null || isBetter(option, best)) best = option;
  }
  return best;
}

/**
 * The advice to say right now: 'Go left', 'Go right', 'Double left', 'Double right',
 * 'Brake' (no way out) or null (nothing to say yet).
 *
 * @param {number} lane lane of the car
 * @param {Array} blocks blocks of every lane, see the top of this file
 * @param {object} clipSeconds how long each clip is, for example { 'Go left': 0.63 }
 * @param {boolean} canBrake false when the car is at the bottom of the screen already
 */
export function getAdvice(lane, blocks, clipSeconds, canBrake) {
  const crash = freeUntil(blocks[lane], 0);
  if (crash === Infinity) return null;

  // First plan for a slow player. If that finds nothing, plan for a normal reaction.
  for (const reaction of [SLOW_REACTION_SECONDS, NORMAL_REACTION_SECONDS]) {
    const best = getBestMove(blocks, lane, clipSeconds, reaction);
    if (best !== null) return best.text;

    // No safe move yet, but there will be one soon (for example when a car beside has
    // passed): wait for it.
    if (hasWayOut(blocks, lane, STEP_SECONDS, clipSeconds, reaction)) return null;
  }

  // No way out. Braking moves the crash back a little.
  if (crash <= LAST_CALL_SECONDS && canBrake) return 'Brake';
  return null;
}
