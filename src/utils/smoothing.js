// Some effects move a value a fixed share towards its target again and again, for example
// "10 % closer every frame". A 144 Hz monitor shows more frames per second than a 60 Hz
// monitor, so the same effect would run more than twice as fast there.
//
// smoothingShare turns "sharePerStep every stepMs milliseconds" into the right share for
// one frame that took `delta` milliseconds. The effect then takes the same time on every
// monitor, and it stays as fast as it was at 60 frames per second.

export const FRAME_MS_AT_60_FPS = 1000 / 60;

export function smoothingShare(sharePerStep, stepMs, delta) {
  return 1 - Math.pow(1 - sharePerStep, delta / stepMs);
}
