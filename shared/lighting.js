import { cover } from './depot.js';
// Low-cost reflection geometry in world units. Glass, chain link and actors
// deliberately don't occlude sky rays in the static reconstruction.
export const solids = cover
  .filter((b) => b.right - b.left > 0.25 || b.bottom - b.top > 0.26)
  .map((b) => {
    const w = b.right - b.left,
      z = b.bottom - b.top;
    const paint =
      b.h === 3.1
        ? b.left < 0
          ? 0x87482b
          : b.top < 0
            ? 0x285673
            : 0x9b3728
        : b.h === 10
          ? 0x44505c
          : b.h === 1.8
            ? 0x71543b
            : b.h === 1.36
              ? 0xa24d2f
              : 0x726e5c;
    return [b.left, z < 0.9 && w === 9 ? 1.58 : 0, b.top, b.right, b.h, b.bottom, paint];
  });
solids.push(
  [-36, 9.45, -22, -2, 10.25, 6, 0x222933],
  [-44, 0, -43, 44, 2.6, -41, 0x807e72],
  [-44, 0, 41, 44, 2.6, 43, 0x807e72],
  [-45, 0, -42, -43, 3.3, 42, 0x797a78],
  [43, 0, -42, 45, 3.3, 42, 0x797a78],
);
for (const s of [-1, 1]) {
  for (const z of [-30, -8, 21])
    solids.push([s * 61 - 8, 0, z - 10, s * 61 + 8, 12 + (z === 21 ? 5 : 0), z + 10, 0x4c5960]);
  solids.push([-33, 19.8, s * 53 - 1, 32, 21.25, s * 53 + 1, 0x955637]);
  for (const x of [-26, 16]) solids.push([x - 0.65, 0, s * 53 - 1, x + 0.65, 20, s * 53 + 1, 0x955637]);
}
