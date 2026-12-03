const STORAGE_KEY = 'sybitkart:settings';

export const DEFAULT_SETTINGS = Object.freeze({
  accessibilityMode: false,
  gameMode: 'standard', // 'standard' | 'christmas'
  vibration: 'full', // 'full' | 'reduced' (highlights only) | 'off'
  // 'joystick': only the stick: left / right steer, up = gas, down = brake (SL/SR unused)
  // 'pedals':   SL brakes, SR gives gas, the stick only steers
  joyConControls: 'joystick',
  musicVolume: 50, // percent, 0–100
});

export const VIBRATION_LEVELS = Object.freeze(['full', 'reduced', 'off']);
export const JOYCON_CONTROLS = Object.freeze(['joystick', 'pedals']);

function isValidGameMode(value) {
  return value === 'standard' || value === 'christmas';
}

function isValidVibration(value) {
  return VIBRATION_LEVELS.includes(value);
}

function normalizeSettings(settings) {
  const normalized = {
    accessibilityMode:
      typeof settings?.accessibilityMode === 'boolean'
        ? settings.accessibilityMode
        : DEFAULT_SETTINGS.accessibilityMode,
    gameMode: isValidGameMode(settings?.gameMode) ? settings.gameMode : DEFAULT_SETTINGS.gameMode,
    vibration: isValidVibration(settings?.vibration)
      ? settings.vibration
      : DEFAULT_SETTINGS.vibration,
    joyConControls: JOYCON_CONTROLS.includes(settings?.joyConControls)
      ? settings.joyConControls
      : DEFAULT_SETTINGS.joyConControls,
    musicVolume: Number.isFinite(settings?.musicVolume)
      ? Math.min(100, Math.max(0, settings.musicVolume))
      : DEFAULT_SETTINGS.musicVolume,
  };

  return normalized;
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return normalizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  const normalized = normalizeSettings(settings);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function setSetting(key, value) {
  const current = loadSettings();
  const next = saveSettings({ ...current, [key]: value });
  return next;
}
