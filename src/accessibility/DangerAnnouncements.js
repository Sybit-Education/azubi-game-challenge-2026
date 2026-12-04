import { getLaneBlocks } from '../scenes/GameSceneWarnings.js';
import { getAdvice } from './dangerAdvice.js';

// Recorded ElevenLabs voice clips; "Brake" has no clip yet and still uses speech.
const CLIP_KEYS = {
  'Go left': 'danger-go-left',
  'Go right': 'danger-go-right',
  'Double left': 'danger-double-left',
  'Double right': 'danger-double-right',
};
const CLIP_VOLUME = 0.8;
// Used until the clip's real length is known.
const DEFAULT_CLIP_SECONDS = 1;
// The obstacle in the car's lane is announced when it is this close.
const WARNING_SECONDS = 4;
// After "Double left" / "Double right" nothing new is said for this long after the clip,
// so the player can finish both lane changes.
const DOUBLE_MOVE_SECONDS = 1.2;
// "Brake" is only said while the car can still move back at least this far.
const MIN_BRAKE_ROOM = 100;

/**
 * Says where to dodge when a car or obstacle is ahead in player 1's lane:
 * "Go left" / "Go right", or "Double left" / "Double right" for two lanes.
 * Which advice is safe is decided in dangerAdvice.js.
 * "Brake" comes only as a last call when no safe move exists.
 * Each obstacle is announced once per lane, unless "Brake" can later be replaced by a
 * direction.
 * Directions play as recorded clips; other speech waits until a clip has finished.
 * CarSensor keeps beeping meanwhile.
 */
export default class DangerAnnouncements {
  constructor(scene) {
    this.scene = scene;
    this.advice = new WeakMap(); // obstacle -> last spoken advice
    this.lastLane = null;
    this.quietUntil = 0; // game time in seconds
    this.clips = Object.fromEntries(
      Object.entries(CLIP_KEYS).map(([text, key]) => {
        const clip = scene.sound.add(key, { volume: CLIP_VOLUME });
        // Speech that waited for the clip goes on when it ends or is stopped.
        clip.on('complete', () => scene.speech.resume());
        clip.on('stop', () => scene.speech.resume());
        return [text, clip];
      }),
    );
    // How long each clip is, in seconds.
    this.clipSeconds = {};
    for (const [text, clip] of Object.entries(this.clips)) {
      this.clipSeconds[text] = clip.duration > 0 ? clip.duration : DEFAULT_CLIP_SECONDS;
    }
  }

  stopClips() {
    for (const clip of Object.values(this.clips)) {
      if (clip.isPlaying) clip.stop();
    }
  }

  playClip(clip) {
    const { speech } = this.scene;
    this.stopClips();
    // A "Brake" that is still waiting or speaking is outdated now.
    speech.cancel('danger');
    speech.hold();
    clip.play();
  }

  // The next obstacle that reaches the car in its lane, or null.
  getDanger(laneBlocks) {
    let danger = null;
    for (const block of laneBlocks) {
      if (block.end <= 0) continue; // already passed
      if (danger === null || block.start < danger.start) danger = block;
    }
    return danger;
  }

  // Braking moves the car down the screen (see Car.move). At the bottom it can't brake.
  canBrake() {
    const car = this.scene.car;
    const lowestY = this.scene.scale.height + car.displayHeight / 4;
    return lowestY - car.y >= MIN_BRAKE_ROOM;
  }

  isStillAhead(obstacle) {
    const car = this.scene.car;
    return (
      obstacle.active &&
      !car.dead &&
      Boolean(car.body) &&
      obstacle.lane === car.currentLane &&
      obstacle.body.bottom <= car.body.top
    );
  }

  update() {
    const { scene } = this;
    const car = scene.car;
    if (
      !scene.registry.get('accessibility enabled') ||
      car.dead ||
      !car.body ||
      scene.sound.locked
    ) {
      scene.speech.cancel('danger');
      this.stopClips();
      return;
    }

    // While the car slides on ice or oil it does not react to the keys.
    if (car.inputLocked) return;

    // currentLane is the lane the car is steering to, so a lane change counts at once.
    const lane = car.currentLane;
    if (lane !== this.lastLane) {
      // In a new lane every obstacle is announced again, also one that was announced before.
      this.advice = new WeakMap();
      this.lastLane = lane;
    }

    const now = scene.elapsedTime / 1000;
    if (now < this.quietUntil) return;

    const blocks = getLaneBlocks(scene, car);
    const danger = this.getDanger(blocks[lane]);
    if (danger === null || danger.start > WARNING_SECONDS) return;

    const { obstacle } = danger;
    const previous = this.advice.get(obstacle);
    if (previous && previous !== 'Brake') return;

    // null means: wait and check again next frame.
    const advice = getAdvice(lane, blocks, this.clipSeconds, this.canBrake());
    if (!advice || advice === previous) return;

    this.advice.set(obstacle, advice);
    const clip = this.clips[advice];
    if (clip) {
      if (advice.startsWith('Double')) {
        this.quietUntil = now + this.clipSeconds[advice] + DOUBLE_MOVE_SECONDS;
      }
      this.playClip(clip);
      return;
    }

    this.stopClips();
    const generation = obstacle.generation;
    scene.speech.speak(advice, {
      key: 'danger',
      // Danger beats coin and item announcements.
      interrupt: true,
      isValid: () =>
        obstacle.generation === generation &&
        scene.registry.get('accessibility enabled') &&
        this.isStillAhead(obstacle),
    });
  }

  destroy() {
    for (const clip of Object.values(this.clips)) clip.destroy();
  }
}
