export async function loadGameFonts(fonts) {
  await Promise.all(
    ['Tiny5', 'Silkscreen'].map(async (family) => {
      const faces = await fonts.load(`1em ${family}`);
      if (faces.length === 0) throw new Error(`Missing required font: ${family}`);
    }),
  );
}
