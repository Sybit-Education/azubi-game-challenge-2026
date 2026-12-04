import { tutorialSteps } from './steps.js';
import { getAccessibleBounds } from '../accessibility/positionControls.js';
import { getPlayerPads } from '../objects/gamepadPadSelection.js';
import { readBrowserGamepads, readPad } from '../objects/InputManager.js';
import './tutorial.css';

const PLAYER_1_KEYS = { w: 'up', a: 'left', s: 'down', d: 'right' };
const PLAYER_2_KEYS = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };
const SHOP_KEYS = { Digit1: 1, Digit2: 2, Digit3: 3, Numpad1: 1, Numpad2: 2, Numpad3: 3 };
const DIRECTION_LABELS = { up: 'Gas', down: 'Bremse', left: 'links', right: 'rechts' };
const ITEM_FEEDBACK = {
  shield: 'Schild! 8 Sekunden lang kann dir kein Hindernis etwas anhaben.',
  shrink: 'Schrumpfen! Dein Auto ist 10 Sekunden lang kleiner und passt leichter vorbei.',
  grow: 'Wachsen! Dein Auto ist 10 Sekunden lang größer. Pass auf Hindernisse auf.',
  magnet: 'Magnet! 10 Sekunden lang fliegen Münzen in deiner Nähe zu dir.',
  nausea: 'Schwindel! Das Bild schwankt kurz. Einfach weiterfahren.',
};
const PICKUP_FEEDBACK = {
  extraLife: 'Extraleben! Das Herz oben links fängt deinen nächsten Zusammenstoß ab.',
  coinMultiplier: 'Münz-Multiplikator! 10 Sekunden lang zählt jede Münze doppelt.',
  oil: 'Rutsch! Auf Öl rutschst du eine Spur zur Seite und kannst kurz nicht lenken.',
  ice: 'Rutsch! Auf Eis rutschst du eine Spur zur Seite und kannst kurz nicht lenken.',
  critter: 'Weggeschleudert! Tiere und Gartenzwerge auf der Straße sind harmlos.',
};
// Pad slots (see gamepadPadSelection.js): 0 = A, 1 = B, 2 = X (confirm), 3 = Y (back)
const PAD_SHOP_SLOTS = { 0: 1, 1: 2, 3: 3 };

export class Tutorial {
  constructor() {
    this.dialog = document.getElementById('tutorial-dialog');
    if (!this.dialog) return;
    this.panel = this.dialog.querySelector('.tutorial-panel');
    this.content = this.dialog.querySelector('.tutorial-content');
    this.highlight = document.getElementById('tutorial-highlight');
    this.title = document.getElementById('tutorial-title');
    this.description = document.getElementById('tutorial-description');
    this.location = document.getElementById('tutorial-location');
    this.keys = document.getElementById('tutorial-keys');
    this.progress = document.getElementById('tutorial-progress');
    this.progressBar = document.getElementById('tutorial-progress-bar');
    this.practice = document.getElementById('tutorial-practice');
    this.shop = document.getElementById('tutorial-shop');
    this.feedback = document.getElementById('tutorial-feedback');
    this.back = document.getElementById('tutorial-back');
    this.next = document.getElementById('tutorial-next');
    this.updatePosition = this.updatePosition.bind(this);
    this.handleReady = this.handleReady.bind(this);
    this.pollGamepads = this.pollGamepads.bind(this);
    this.handlePracticeEvent = this.handlePracticeEvent.bind(this);

    this.back.addEventListener('click', () => this.goBack());
    this.next.addEventListener('click', () => this.goNext());
    document.getElementById('tutorial-close').addEventListener('click', () => this.close());
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.practice.addEventListener('click', (event) => {
      const button = event.target.closest('[data-direction]');
      if (button) this.practiceScene?.move(button.dataset.direction, 1);
    });
    this.shop.addEventListener('click', (event) => {
      const button = event.target.closest('[data-slot]');
      if (button) this.practiceScene?.buy(Number(button.dataset.slot));
    });
    this.dialog.addEventListener('keydown', (event) => this.handleKeydown(event));
  }

  get step() {
    return tutorialSteps[this.index];
  }

  open(scene, { targets, startGame, returnFocus, christmas = false }) {
    if (!this.dialog || this.dialog.open) return;
    this.menuScene = scene;
    this.game = scene.game;
    this.targets = targets;
    this.startGame = startGame;
    this.returnFocus = returnFocus;
    this.christmas = christmas;
    this.previousKeyboardEnabled = this.game.input.keyboard.enabled;
    // Phaser's global key captures must not swallow HTML keyboard interaction.
    this.game.input.keyboard.enabled = false;
    scene.scene.pause();
    // The button that opened the tutorial is still held; only count new presses.
    this.previousPads = this.readPads();
    this.game.events.on('postrender', this.updatePosition);
    this.game.events.on('step', this.pollGamepads);
    this.game.events.on('tutorial-ready', this.handleReady);
    this.dialog.showModal();
    this.showStep(0);
  }

  goNext() {
    if (this.index === tutorialSteps.length - 1) this.close(true);
    else this.showStep(this.index + 1);
  }

  goBack() {
    if (this.index === 0) this.close();
    else this.showStep(this.index - 1);
  }

  showStep(index) {
    if (!this.dialog.open || index < 0 || index >= tutorialSteps.length) return;
    this.index = index;
    const step = this.step;
    const last = index === tutorialSteps.length - 1;
    this.title.textContent = step.title;
    this.description.textContent =
      this.christmas && step.christmasDescription ? step.christmasDescription : step.description;
    this.location.textContent = step.location;
    this.keys.replaceChildren(
      ...(step.keys ?? []).map(([device, text]) => {
        const item = document.createElement('li');
        const label = document.createElement('strong');
        label.textContent = `${device}: `;
        item.append(label, text);
        return item;
      }),
    );
    this.keys.hidden = !step.keys;
    this.progress.textContent = `Schritt ${index + 1} von ${tutorialSteps.length}`;
    this.progressBar.max = tutorialSteps.length;
    this.progressBar.value = index + 1;
    this.next.textContent = last ? 'Rennen starten' : 'Weiter';
    this.feedback.textContent = '';
    this.usedDirections = new Set();
    this.taskComplete = false;

    if (step.track) {
      if (this.practiceScene) this.preparePractice();
      else this.loadPractice();
    } else {
      this.stopPractice();
      this.practice.hidden = true;
      this.shop.hidden = true;
      this.next.disabled = false;
    }
    this.content.scrollTop = 0;
    this.title.focus({ preventScroll: true });
    this.updatePosition();
  }

  loadPractice() {
    this.feedback.textContent = 'Die Übungsstrecke wird geladen …';
    this.practice.hidden = true;
    this.shop.hidden = true;
    this.next.disabled = true;
    if (this.loadingPractice) return;
    this.loadingPractice = true;
    // The menu stays paused underneath so closing returns to the same menu.
    this.game.scene.run('TutorialScene', { onPracticeEvent: this.handlePracticeEvent });
  }

  handleReady(scene) {
    if (!this.dialog.open) return;
    this.loadingPractice = false;
    this.practiceScene = scene;
    this.game.scene.bringToTop('TutorialScene');
    this.showStep(this.index);
  }

  preparePractice() {
    const step = this.step;
    this.next.disabled = false;
    this.practice.hidden = !step.practice || step.practice === 'shop';
    this.shop.hidden = step.practice !== 'shop';
    this.practiceScene.setStep(step);
    if (step.practice) {
      this.feedback.textContent = step.start;
      this.next.textContent = 'Übung überspringen';
    }
  }

  completeTask(message) {
    this.feedback.textContent = message;
    if (this.taskComplete) return;
    this.taskComplete = true;
    this.next.textContent = 'Weiter';
    this.feedback.scrollIntoView({ block: 'nearest' });
  }

  handlePracticeEvent(type, data = {}) {
    if (!this.dialog.open || !this.step?.track) return;
    const task = this.step.practice;
    if (type === 'move' && task === 'steering' && data.player === 1) {
      this.usedDirections.add(data.direction);
      if (this.usedDirections.size === 4) {
        this.completeTask('Super! Du hast alle vier Richtungen ausprobiert.');
      } else if (!this.taskComplete) {
        this.feedback.textContent = `${DIRECTION_LABELS[data.direction]}! Schon ausprobiert: ${this.usedDirections.size} von 4 Richtungen.`;
      }
    } else if (type === 'wall') {
      this.feedback.textContent =
        'Autsch, die Wand! Dort geht es nicht weiter, und du kannst kurz nicht lenken.';
    } else if (type === 'coin') {
      const message = `Münze eingesammelt! Dein Score: ${data.score} Punkte.`;
      if (task === 'coin') this.completeTask(message);
      else this.feedback.textContent = message;
    } else if (type === 'crash') {
      this.feedback.textContent =
        data.protectedBy === 'shield'
          ? 'Dein Schild hat dich geschützt!'
          : data.protectedBy === 'extra-life'
            ? 'Dein Extraleben hat dich gerettet! Das Herz ist jetzt aufgebraucht.'
            : 'Autsch! Im Rennen wäre das jetzt Game Over. Wechsle die Spur, bevor das Auto dich erreicht.';
    } else if (type === 'avoided' && task === 'obstacle') {
      this.completeTask('Gut ausgewichen! Das Auto ist an dir vorbeigefahren.');
    } else if (type === 'item') {
      if (task === 'item') this.completeTask(ITEM_FEEDBACK[data.effect]);
      else this.feedback.textContent = ITEM_FEEDBACK[data.effect];
    } else if (type === 'buy') {
      this.completeTask(
        `${data.item.name} gekauft für ${data.item.cost} Münzen. Du hast noch ${data.coins} Münzen.`,
      );
    } else if (type === 'buy-denied') {
      this.feedback.textContent =
        data.reason === 'extra-life'
          ? 'Du hast schon ein Extraleben. Mehr als eins geht nicht.'
          : `Dir fehlen Münzen für ${data.item.name} (${data.item.cost} Münzen).`;
    } else if (type === 'pickup') {
      this.feedback.textContent = PICKUP_FEEDBACK[data.kind];
    }
  }

  handleKeydown(event) {
    // Not relying on the native dialog cancel event alone: some browsers suppress it.
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      this.trapFocus(event);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!this.practiceScene || !this.step?.track) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const direction = PLAYER_1_KEYS[key];
    const direction2 = PLAYER_2_KEYS[key];
    const slot = SHOP_KEYS[event.code];
    if (direction || direction2) {
      event.preventDefault();
      if (event.repeat) return;
      if (direction) this.practiceScene.move(direction, 1);
      // Arrow keys drive car 2 in the multiplayer step and car 1 everywhere else.
      else this.practiceScene.move(direction2, this.step.id === 'multiplayer' ? 2 : 1);
    } else if (slot && this.step.practice === 'shop') {
      event.preventDefault();
      if (!event.repeat) this.practiceScene.buy(slot);
    }
  }

  trapFocus(event) {
    const buttons = [...this.dialog.querySelectorAll('button:not(:disabled)')].filter(
      (button) => button.getClientRects().length > 0,
    );
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    const onTitle = document.activeElement === this.title;
    if (event.shiftKey && (document.activeElement === first || onTitle)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || onTitle)) {
      event.preventDefault();
      first.focus();
    }
  }

  readPads() {
    const pads =
      this.game?.input.gamepad?.enabled === false
        ? { player1: null, player2: null }
        : getPlayerPads(readBrowserGamepads());
    const pedals = this.game?.registry.get('joyConControls') === 'pedals';
    return [pads.player1, pads.player2].map((raw) => {
      const pad = readPad(raw);
      return {
        left: pad.left,
        right: pad.right,
        up: pedals ? pad.shoulderRight : pad.stickUp,
        down: pedals ? pad.shoulderLeft : pad.stickDown,
        buttons: pad.buttons,
      };
    });
  }

  pollGamepads() {
    if (!this.dialog.open) return;
    const pads = this.readPads();
    const previous = this.previousPads;
    this.previousPads = pads;
    pads.forEach((pad, index) => {
      const player = index + 1;
      const before = previous[index];
      const pressed = (key) => pad[key] && !before[key];
      const buttonPressed = (slot) => pad.buttons[slot] && !before.buttons[slot];
      const step = this.step;
      if (step.track && this.practiceScene) {
        const carPlayer = step.id === 'multiplayer' ? player : 1;
        for (const direction of ['left', 'right', 'up', 'down']) {
          if (pressed(direction)) this.practiceScene.move(direction, carPlayer);
        }
        if (step.practice === 'shop') {
          for (const [slot, item] of Object.entries(PAD_SHOP_SLOTS)) {
            if (buttonPressed(Number(slot))) this.practiceScene.buy(item);
          }
        }
      }
      if (player !== 1 || this.next.disabled) return;
      if (buttonPressed(2)) this.goNext();
      else if (buttonPressed(3) && step.practice !== 'shop') this.goBack();
    });
  }

  stopPractice() {
    if (this.practiceScene || this.loadingPractice) this.game.scene.stop('TutorialScene');
    this.practiceScene = null;
    this.loadingPractice = false;
  }

  updatePosition() {
    if (!this.dialog.open) return;
    const step = this.step;
    const scene = step.track ? this.practiceScene : this.menuScene;
    const object = step.track ? scene?.tutorialTargets[step.target] : this.targets[step.target];
    const bounds =
      object?.active && object.visible !== false ? getAccessibleBounds(scene, object) : null;
    const viewportWidth = this.dialog.clientWidth;
    const viewportHeight = this.dialog.clientHeight;
    this.highlight.hidden = !bounds;
    if (bounds) {
      Object.assign(this.highlight.style, {
        left: `${bounds.left - 8}px`,
        top: `${bounds.top - 8}px`,
        width: `${bounds.width + 16}px`,
        height: `${bounds.height + 16}px`,
      });
    }
    // Choose the corner with the least overlap, keeping the current target visible.
    const width = this.panel.offsetWidth;
    const height = this.panel.offsetHeight;
    const margin = 16;
    const right = Math.max(margin, viewportWidth - width - margin);
    const bottom = Math.max(margin, viewportHeight - height - margin);
    const candidates = [
      [right, margin],
      [right, bottom],
      [margin, margin],
      [margin, bottom],
    ];
    const overlap = ([x, y]) => {
      if (!bounds) return 0;
      return (
        Math.max(
          0,
          Math.min(x + width, bounds.left + bounds.width + 20) - Math.max(x, bounds.left - 20),
        ) *
        Math.max(
          0,
          Math.min(y + height, bounds.top + bounds.height + 20) - Math.max(y, bounds.top - 20),
        )
      );
    };
    // Stick with the current corner unless another one is clearly better (no jitter
    // while a moving target crosses the boundary).
    const current = this.corner ?? candidates[0];
    const best = candidates.reduce((a, b) => (overlap(b) < overlap(a) ? b : a));
    const currentStillValid = candidates.some(([x, y]) => x === current[0] && y === current[1]);
    this.corner = currentStillValid && overlap(current) <= overlap(best) * 1.2 + 1 ? current : best;
    this.panel.style.left = `${this.corner[0]}px`;
    this.panel.style.top = `${this.corner[1]}px`;
  }

  close(startRace = false) {
    if (!this.dialog.open) return;
    this.game.events.off('postrender', this.updatePosition);
    this.game.events.off('step', this.pollGamepads);
    this.game.events.off('tutorial-ready', this.handleReady);
    this.stopPractice();
    this.dialog.close();
    this.corner = null;
    this.game.input.keyboard.enabled = this.previousKeyboardEnabled;
    this.menuScene.scene.resume();
    this.menuScene.InputManager?.resetButtonStates();
    if (startRace) this.startGame();
    else this.returnFocus?.focus({ preventScroll: true });
  }
}

export const tutorial = new Tutorial();
