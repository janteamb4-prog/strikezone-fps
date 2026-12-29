// Horizontal footprints of solid Depot props. Paint, girders and small rubble are cosmetic.
export const cover = [];
function block(x, z, w, d, h = 10) {
  cover.push({ left: x - w / 2, right: x + w / 2, top: z - d / 2, bottom: z + d / 2, h });
}
block(-19, -22, 34, 1.2);
block(-36, -8, 1.2, 28);
block(-18, -7, 10, 0.35, 4.6);
for (let x = -33; x <= -5; x += 7) block(x, -7, 0.35, 0.35);
for (let z = -34; z <= -10; z += 2.2) block(-2, z, 0.12, 0.12);
for (let i = 0; i < 4; i++) block(12 + i * 3, -24, 2.8, 2.4, 2.51);
for (const [x, z] of [
  [-10, 12],
  [9, 8],
  [26, -8],
  [-27, 18],
  [25, 25],
  [-3, -31],
])
  block(x, z, 3.28, 3.1, 1.8);
for (const [x, z] of [
  [22, -27],
  [27, 16],
  [-26, 30],
])
  block(x, z, 11.1, 3.32, 3.1);
for (const [x, z] of [
  [-5, 24],
  [2, 24],
  [34, 0],
  [-34, -2],
])
  block(x, z, 0.96, 0.96, 1.36);
for (const x of [-39, 39])
  for (const z of [-31, 32]) block(x, x === 39 && z === -31 ? -30 : z, 0.24, 0.24);
block(18.3, 3, 7.8, 1.1, 0.82);
block(7, -13, 9, 0.84, 2.42);

export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export function blocked(x, z, r = 0.43) {
  return (
    Math.abs(x) > 41 ||
    Math.abs(z) > 39 ||
    cover.some((b) => x + r > b.left && x - r < b.right && z + r > b.top && z - r < b.bottom)
  );
}
export function travel(p, dx, dz) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.28));
  for (let i = 0; i < steps; i++) {
    const x = p.x + dx / steps,
      z = p.z + dz / steps;
    if (!blocked(x, p.z)) p.x = x;
    if (!blocked(p.x, z)) p.z = z;
  }
}
// Slab intersection for fire lines and navigation (expand by a body radius for walks).
export function clearLine(a, b, r = 0, ay = 1.5, by = 1.5) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const box of cover) {
    if (Math.min(ay, by) > box.h) continue;
    const l = box.left - r - a.x,
      u = box.right + r - a.x,
      t = box.top - r - a.z,
      v = box.bottom + r - a.z;
    if ((l > 0 && dx < l) || (u < 0 && dx > u) || (t > 0 && dz < t) || (v < 0 && dz > v)) continue;
    let near = 0,
      far = 1;
    if (dx) {
      near = Math.max(near, (dx > 0 ? l : u) / dx);
      far = Math.min(far, (dx > 0 ? u : l) / dx);
    }
    if (dz) {
      near = Math.max(near, (dz > 0 ? t : v) / dz);
      far = Math.min(far, (dz > 0 ? v : t) / dz);
    }
    if (near <= far && ay + (by - ay) * (ay < by ? near : far) <= box.h) return false;
  }
  return true;
}
export const canWalk = (a, b) => clearLine(a, b, 0.44, 0, 0);
