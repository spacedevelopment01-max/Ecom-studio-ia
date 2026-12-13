/**
 * Empreinte de lumière réutilisée par toutes les étoiles de SINA.
 * Exécution manuelle depuis la racine avec node scripts/sina-halo.mjs.
 * Le navigateur applique la couleur de chaque étape au même masque.
 */
import sharp from "sharp";

const side = 512,
  samples = 2;
const pixels = Buffer.alloc(side * side * 4);
const { abs, atan2, cos, sin, hypot, exp, PI } = Math;
const gaussian = (x) => exp(-x * x);
const profile = (r, width) => 1 / (1 + (r / width) ** 2);

// Un diaphragme commun. Des reflets secondaires, plus faibles, se dispersent autour des grands axes.
const axes = [
  [0.02, 1.14, 1.03],
  [PI / 2 + 0.02, 0.96, 0.84],
  [PI / 4 + 0.02, 0.48, 0.51],
  [-PI / 4 + 0.02, 0.53, 0.61],
  [0.417, 0.135, 0.42],
  [-0.377, 0.08, 0.56],
  [1.28, 0.071, 0.38],
  [-1.064, 0.095, 0.46],
].map(([a, power, reach]) => [cos(a), sin(a), power, reach]);
function light(x, y) {
  const d = hypot(x, y);
  if (d >= 1) return 0;
  const a = atan2(y, x);
  let rays = 0;
  for (const [u, v, power, reach] of axes) {
    const t = abs(x * u + y * v) / reach,
      across = abs(x * v - y * u);
    const streak = gaussian(across / (0.003 + t * 0.0035)) * 0.76 + 0.48 * profile(across, 0.0075 + t * 0.002);
    const air = profile(across, 0.015 + t * 0.042) * 0.34;
    rays += power * (streak + air) * exp(-5.85 * t) * (1 + 0.05 * cos(t * 92) + 0.03 * cos(t * 170));
  }
  const scatter =
    0.97 +
    0.04 * cos(a * 16) +
    0.048 * sin(a * 22) +
    0.061 * sin(68 * a) +
    0.038 * sin(134 * a) +
    0.036 * sin(238 * a) +
    0.055 * cos(12 * a + 18 * d);
  const flare = (0.255 * gaussian(d / 0.164) + 0.102 * gaussian(d / 0.36) + 0.043 * gaussian(d / 0.62)) * scatter;
  const glow = 0.73 * profile(d, 0.072) + flare + 0.025 * gaussian((d - 0.11) / 0.012);
  return Math.min(1, (glow + rays) * Math.min(1, (1 - d) * 3.9));
}

for (let py = 0; py < side; py++)
  for (let px = 0; px < side; px++) {
    let total = 0;
    for (let i = 0; i < samples; i++)
      for (let j = 0; j < samples; j++) {
        const x = ((px + (i + 0.5) / samples) * 2) / side - 1,
          y = ((py + (j + 0.5) / samples) * 2) / side - 1;
        total += light(x, y);
      }
    const offset = (py * side + px) * 4;
    pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = 255;
    pixels[offset + 3] = Math.round((255 * total) / (samples * samples));
  }
await sharp(pixels, { raw: { width: side, height: side, channels: 4 } })
  .webp({ lossless: true, effort: 6 })
  .toFile("public/syna/halo.webp");
