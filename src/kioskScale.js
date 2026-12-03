export function getScaleConfig(scaleModes, search) {
  if (new URLSearchParams(search).get('kiosk') === '1') {
    return {
      mode: scaleModes.FIT,
      width: 1920,
      height: 1080,
      autoCenter: scaleModes.CENTER_BOTH,
    };
  }

  return { mode: scaleModes.RESIZE };
}
