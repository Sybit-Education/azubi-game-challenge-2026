// The vibration patterns of the controllers. InputManager.js plays them (see its rumble...
// methods), rumble.js sends them to the controller.

// Every item from a mystery box starts with this short pop of the box opening.
export const ITEM_BOX_POP = [{ ms: 20, weak: 0.6 }, { ms: 35 }];

// Eases up over the first `rise` part, then fades out
function swell(totalMs, peak, { steps = 13, rise = 0.3 } = {}) {
  return Array.from({ length: steps }, (_, index) => {
    const x = (index + 0.5) / steps;
    const level =
      x < rise
        ? Math.sin((Math.PI / 2) * (x / rise))
        : Math.cos((Math.PI / 2) * ((x - rise) / (1 - rise)));
    return { ms: totalMs / steps, strong: peak.strong * level, weak: peak.weak * level };
  });
}

// Swings between the deep and the sharp motor `cycles` times while calming down
function slosh(totalMs, peak, { cycles = 3, steps = 40 } = {}) {
  return Array.from({ length: steps }, (_, index) => {
    const x = (index + 0.5) / steps;
    const wave = Math.sin(2 * Math.PI * cycles * x);
    const calm = 1 - 0.6 * x;
    return {
      ms: totalMs / steps,
      strong: peak * calm * Math.max(0, wave),
      weak: peak * 0.8 * calm * Math.max(0, -wave),
    };
  });
}

// Steps play back to back (see rumble.js). strong = deep rumble, weak = sharp buzz,
// 0–1 each; { ms } alone is a pause.
export const RUMBLE_PATTERNS = {
  // Name input's virtual keyboard, tuned like a clicky keyboard
  keyboard: {
    move: [{ ms: 5, weak: 0.7 }],
    wrap: [{ ms: 7, strong: 0.25, weak: 0.85 }],
    type: [{ ms: 5, weak: 1 }, { ms: 16 }, { ms: 4, weak: 0.55 }],
    delete: [{ ms: 7, strong: 0.35, weak: 0.45 }],
    denied: [{ ms: 12, strong: 0.35 }, { ms: 30 }, { ms: 12, strong: 0.3 }],
    enter: [
      { ms: 5, weak: 0.8 },
      { ms: 18 },
      { ms: 5, weak: 0.9 },
      { ms: 18 },
      { ms: 18, strong: 0.5, weak: 1 },
    ],
    yourTurn: [{ ms: 8, weak: 0.8 }, { ms: 40 }, { ms: 8, weak: 0.8 }],
  },
  // "Rewind": ticks speeding up and dropping from sharp to deep, then a soft thump
  back: [
    { ms: 4, weak: 0.8 },
    { ms: 10 },
    { ms: 4, strong: 0.1, weak: 0.7 },
    { ms: 7 },
    { ms: 5, strong: 0.2, weak: 0.55 },
    { ms: 5 },
    { ms: 6, strong: 0.35, weak: 0.35 },
    { ms: 4 },
    { ms: 18, strong: 0.5, weak: 0.15 },
    { ms: 20, strong: 0.15 },
  ],
  heart: swell(520, { strong: 0.55, weak: 0.18 }),
  coinMultiplier: [
    { ms: 20, weak: 0.9 },
    { ms: 30 },
    { ms: 20, weak: 0.9 },
    { ms: 25 },
    { ms: 45, strong: 0.6, weak: 0.8 },
    { ms: 40, strong: 0.15, weak: 0.3 },
  ],
  // Lasts as long as the slide (~1.25 s, see ItemManager.oilEffect)
  oil: [
    { ms: 40, strong: 0.1, weak: 0.55 },
    { ms: 30 },
    ...slosh(1180, 0.45),
    { ms: 60, strong: 0.5, weak: 0.45 },
    { ms: 50, strong: 0.15 },
  ],
  duck: [
    { ms: 25, strong: 0.15, weak: 0.7 },
    { ms: 45, strong: 0.55, weak: 0.2 },
    { ms: 35 },
    { ms: 30, strong: 0.25, weak: 0.35 },
    { ms: 40, strong: 0.1, weak: 0.15 },
  ],
  // Engine starts, revs and launches
  countdown: {
    3: [
      { ms: 45, strong: 0.2, weak: 0.5 },
      { ms: 45 },
      { ms: 45, strong: 0.25, weak: 0.55 },
      { ms: 45 },
      { ms: 45, strong: 0.3, weak: 0.6 },
      { ms: 35 },
      { ms: 130, strong: 0.75, weak: 0.35 },
      { ms: 200, strong: 0.3, weak: 0.08 },
    ],
    2: [
      { ms: 80, strong: 0.35, weak: 0.2 },
      { ms: 120, strong: 0.55, weak: 0.35 },
      { ms: 150, strong: 0.3, weak: 0.12 },
    ],
    1: [
      { ms: 80, strong: 0.4, weak: 0.25 },
      { ms: 160, strong: 0.7, weak: 0.45 },
      { ms: 300, strong: 0.6, weak: 0.4 },
    ],
    go: [
      { ms: 60, strong: 1, weak: 1 },
      { ms: 150, strong: 0.85, weak: 0.55 },
      { ms: 150, strong: 0.65, weak: 0.35 },
      { ms: 50, strong: 0.12 },
      { ms: 70, strong: 0.75, weak: 0.5 },
      { ms: 200, strong: 0.45, weak: 0.22 },
      { ms: 250, strong: 0.2, weak: 0.06 },
    ],
  },
  items: {
    shrink: [
      ...ITEM_BOX_POP,
      { ms: 60, strong: 0.6, weak: 0.15 },
      { ms: 60, strong: 0.4, weak: 0.3 },
      { ms: 60, strong: 0.2, weak: 0.45 },
      { ms: 60, strong: 0.08, weak: 0.5 },
      { ms: 80, weak: 0.25 },
    ],
    grow: [
      ...ITEM_BOX_POP,
      { ms: 60, strong: 0.1, weak: 0.25 },
      { ms: 60, strong: 0.25, weak: 0.3 },
      { ms: 60, strong: 0.45, weak: 0.3 },
      { ms: 60, strong: 0.65, weak: 0.2 },
      { ms: 120, strong: 1, weak: 0.4 },
      { ms: 80, strong: 0.3 },
    ],
    shield: [
      ...ITEM_BOX_POP,
      { ms: 30, weak: 0.9 },
      { ms: 30 },
      { ms: 30, weak: 0.9 },
      { ms: 40 },
      { ms: 150, strong: 0.25, weak: 0.3 },
      { ms: 100, strong: 0.12, weak: 0.15 },
    ],
    // The 'dizzy' hold (rumble.js) covers the rest of the wobble
    nausea: [...ITEM_BOX_POP],
    magnet: [
      ...ITEM_BOX_POP,
      { ms: 35, strong: 0.45, weak: 0.35 },
      { ms: 110 },
      { ms: 35, strong: 0.5, weak: 0.4 },
      { ms: 75 },
      { ms: 35, strong: 0.6, weak: 0.45 },
      { ms: 45 },
      { ms: 35, strong: 0.7, weak: 0.5 },
      { ms: 25 },
      { ms: 80, strong: 0.9, weak: 0.7 },
    ],
  },
  crash: [
    { ms: 70, strong: 1, weak: 1 },
    { ms: 110, strong: 0.8, weak: 0.35 },
    { ms: 150, strong: 0.5, weak: 0.12 },
    { ms: 200, strong: 0.22, weak: 0 },
  ],
  extraLifeHit: [
    { ms: 50, strong: 0.75, weak: 0.8 },
    { ms: 90, strong: 0.4, weak: 0.15 },
    { ms: 110, strong: 0.15, weak: 0 },
  ],
  coin: [{ ms: 25, strong: 0.05, weak: 0.45 }, { ms: 40 }, { ms: 35, strong: 0.1, weak: 0.75 }],
};

// Pickups that still vibrate on the 'reduced' setting
export const REDUCED_EFFECTS = new Set(['heart', 'coinMultiplier']);
