// Offline cosine-weighted hemisphere ray trace at each ground texel.
// Re-run with `node tools/bake.mjs` after modifying the yard's lighting proxies.
import { solids } from '../shared/lighting.js';
import { writeFileSync } from 'node:fs';
const size = 512,
  samples = 96;
const result = Buffer.alloc(size * size);
const rays = Array.from({ length: samples }, (_, i) => {
  const theta = i * 2.3999632297,
    r = Math.sqrt((i + 0.5) / samples);
  return [
    1 / (Math.cos(theta) * r || 0.00001),
    1 / Math.sqrt(1 - r * r),
    1 / (Math.sin(theta) * r || 0.00001),
  ];
});
for (let j = 0; j < size; j++)
  for (let i = 0; i < size; i++) {
    const x = 90 * ((i + 0.5) / size - 0.5),
      z = 90 * ((j + 0.5) / size - 0.5);
    let occlusion = 0;
    const nearby = solids.filter(
      (b) => b[0] < x + 16 && b[3] > x - 16 && b[2] < z + 16 && b[5] > z - 16,
    );
    for (let k = 0; k < samples; k++) {
      const [dx, dy, dz] = rays[k];
      let dist = 16;
      for (const b of nearby) {
        const a = (b[0] - x) * dx,
          c = (b[3] - x) * dx,
          e = (b[2] - z) * dz,
          f = (b[5] - z) * dz;
        const near = Math.max(0, Math.min(a, c), (b[1] - 0.025) * dy, Math.min(e, f));
        if (near < dist && near <= Math.min(Math.max(a, c), (b[4] - 0.025) * dy, Math.max(e, f)))
          dist = near;
      }
      if (dist < 16) occlusion += 0.55 * Math.exp(-dist * 0.85) + 0.45 * (1 - dist / 16);
    }
    result[i + j * size] = Math.round(255 * Math.max(0.12, 1 - (1.38 * occlusion) / samples));
  }
writeFileSync(new URL('../public/graphics/occlusion.bin', import.meta.url), result);
console.log('Baked ' + samples * size * size + ' ground rays.');
