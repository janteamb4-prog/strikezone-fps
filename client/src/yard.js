import * as T from 'three';
import { surface } from './lighting.js';
import { mesh, box, tube, rod, disc, batch, mat, raster, oval, v } from './mesh.js';
export function createYard(scene, ground, quality) {
  const yard = new T.Group();
  scene.add(yard);
  let seed = 2784;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const steel = surface('steel'),
    concrete = surface('concrete'),
    tin = surface('cladding');
  function paint(color, map = steel, r = 0.65, metal = 0.17, depth = 0.06) {
    return mat(color, r, metal, { map, bumpMap: map, bumpScale: depth });
  }
  const zinc = paint(0xcaccce, steel, 0.46, 0.43),
    iron = paint(0x656d71),
    rubber = mat(0x141818),
    cast = paint(0xd4d1c9, concrete, 0.95, 0.02, 0.19),
    brick = paint(0x918b83, concrete, 0.84, 0.04),
    wall = paint(0x9fa8ac, tin),
    roof = paint(0x858b92, tin),
    painted = paint(0xffb843),
    rust = paint(0xf79a52),
    oxide = paint(0xff7140),
    navy = paint(0x5595c5),
    crimson = paint(0xf7664d),
    slats = paint(0xc99262, concrete, 0.9, 0.02),
    slats2 = paint(0x987457, concrete, 0.92, 0.02),
    glass = mat(0x364551, 0.24, 0.4, { emissive: 0x273036 }),
    lamp = new T.MeshBasicMaterial({ color: 0xffe2a2, toneMapped: false });
  // Use physical texture scale on long beams and facade panels.
  function B(m, x, y, z, w, h, d, r = 0, castShadow = true) {
    const obj = box(yard, m, x, y, z, w, h, d, r, castShadow);
    if (m.map && !r && !m.userData.fixed) {
      const uv = obj.geometry.attributes.uv,
        n = obj.geometry.attributes.normal;
      const step = m === wall || m === roof ? 5 : m === cast || m === brick ? 3.7 : 2.2;
      for (let i = 0; i < uv.count; i++) {
        const width = Math.abs(n.getX(i)) > 0.5 ? d : w,
          height = Math.abs(n.getY(i)) > 0.5 ? d : h;
        uv.setXY(
          i,
          uv.getX(i) * Math.max(1, Math.round(width / step)),
          uv.getY(i) * Math.max(1, Math.round(height / step)),
        );
      }
    }
    return obj;
  }
  const C = (m, ...args) => tube(yard, m, ...args);
  const R = (m, ...args) => rod(yard, m, ...args);
  function sign(text, color, width = 512) {
    const map = raster(width, 180, (c, w, h) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c2bdab';
      c.lineWidth = 3;
      c.strokeRect(9, 9, w - 18, h - 18);
      c.fillStyle = '#e3decb';
      c.font = 'bold 119px Arial';
      c.textAlign = 'center';
      c.fillText(text, w / 2, 132, w - 46);
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = 0.34;
      for (let i = 0; i < 3500; i++) c.fillRect(rand() * w, rand() * h, rand() * 4, rand() * 6);
    });
    const material = mat(0xffffff, 0.7, 0.1, { map, alphaTest: 0.25 });
    material.userData.fixed = true;
    return material;
  }
  const idSign = sign('DEPOT   07', '#2e3c45', 760);
  const caution = sign('⚠   KEEP CLEAR', '#915225', 910);
  const fencePattern = raster(256, 256, (c, w, h) => {
    for (let j = -4; j < 8; j++)
      for (const dir of [-1, 1]) {
        c.strokeStyle = '#2a2e2c';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(64 * j, 0);
        c.lineTo(64 * j + dir * w, h);
        c.stroke();
        c.lineWidth = 1.4;
        c.strokeStyle = '#ccc9ae';
        c.stroke();
      }
  });
  fencePattern.wrapS = fencePattern.wrapT = T.RepeatWrapping;
  fencePattern.repeat.set(14, 6);
  const fence = mat(0xbbc2c4, 0.52, 0.32, { map: fencePattern, alphaTest: 0.35, side: T.DoubleSide });
  function fenceRun(x, z, axis, n, y) {
    for (let j = 0; j < n; j++) {
      const px = x + (axis ? 0 : 6 * j),
        pz = z + (axis ? 6 * j : 0);
      const pane = mesh(yard, new T.PlaneGeometry(6, 2.5), fence, px, y + 1.25, pz, false);
      if (axis) pane.rotation.y = Math.PI / 2;
      const a = axis ? px : px - 3,
        b = axis ? pz - 3 : pz;
      C(zinc, a, y + 1.37, b, 0.051, 2.79, 'y', 8);
      for (const dy of [0.14, 2.52, 2.8])
        C(iron, px, y + dy, pz, dy === 2.8 ? 0.013 : 0.038, 6, axis ? 'z' : 'x', 6).castShadow = false;
    }
  }
  for (const side of [-1, 1]) {
    // Stepped, tied concrete retaining wall and wire security fence.
    for (let j = 0; j < 14; j++) {
      const n = j * 6 - 39;
      B(cast, n, 1.25, 42 * side, 5.97, 2.5, 2);
      B(brick, n, 2.55, 42 * side, 5.97, 0.14, 2.06);
      B(cast, 44 * side, 1.57, n, 2, 3.14, 5.98);
      B(brick, 44 * side, 3.19, n, 2.1, 0.13, 5.98);
      B(brick, side * 42.98, 1.46, n - 2.9, 0.28, 2.95, 0.3);
      B(iron, n, 0.14, side * 40.99, 5.99, 0.28, 0.12, 0, false);
    }
    fenceRun(-39, 41.25 * side, false, 14, 2.59);
    fenceRun(43.35 * side, -39, true, 14, 3.23);
    const banner = sign(side === 1 ? 'VANGUARD' : 'PHANTOM', side === 1 ? '#772f24' : '#25475a', 840);
    for (const z of [-24, 0, 24]) B(banner, 42.86 * side, 1.88, z, 0.08, 1.29, 5.3);
    // Silos and refinery beyond the fence.
    for (let i = 0; i < 4; i++) {
      const z = side * (16 + i * 5.6),
        h = 12 + rand() * 7;
      C(cast, 52 * side, h * 0.5, z, 2.52, h, 'y', 32);
      C(zinc, 52 * side, h + 0.45, z, 0.32, 0.96, 'y', 28, 2.57);
      for (let k = 0; k < 4; k++)
        C(k === 3 ? painted : iron, 52 * side, h * 0.29 * k + 1, z, 2.54, k === 3 ? 0.55 : 0.1, 'y', 28);
      R(iron, [49.45 * side, 1, z], [49.45 * side, h, z], 0.1);
      C(iron, 52 * side, h + 1.6, z, 0.21, 1.55);
    }
    for (const z of [-30, -8, 21]) {
      const h = z === 21 ? 17 : 12;
      B(wall, side * 62, h / 2, z, 16, h, 19.5);
      B(iron, side * 62, h, z, 16.6, 0.38, 20.2);
      B(brick, side * 54, h * 0.57, z, 0.31, 0.42, 19.45);
      for (let j = -4; j <= 4; j++) {
        B(iron, side * 53.89, h - 3, z + j * 1.95, 0.35, 2.92, 1.8);
        B(rand() < 0.1 ? lamp : glass, side * 53.69, h - 3, z + j * 1.95, 0.065, 2.64, 1.52);
        B(iron, side * 53.63, h - 3, z + j * 1.95, 0.08, 0.1, 1.52);
      }
      for (let q = -6; q <= 6; q += 6) C(zinc, 60 * side, h + 0.5, z + q, 1, 1, 'y', 16);
    }
    // Lattice gantry, angled braces, maintenance catwalks and pulley cables.
    const z = 53 * side;
    for (const x of [-26, 16]) {
      for (const q of [-1, 1]) R(rust, [x + q * 4, 0, z], [x + q * 0.9, 20, z], 0.51, 8);
      for (let j = 5; j < 20; j += 3) {
        const d = 4 - j * 0.15;
        R(oxide, [x - d, j, z], [x + d - 0.4, j + 2.9, z], 0.136);
        R(rust, [x + d, j, z], [x - d + 0.4, j + 2.9, z], 0.136);
      }
      B(oxide, x, 19.6, z, 3.6, 1.25, 4);
      C(iron, x, 23, z, 0.09, 5);
    }
    for (const y of [20.25, 22.65]) B(rust, -0.5, y, z, 65, 0.48, 2.25);
    for (let i = -32; i < 31; i += 3) {
      R(oxide, [i, 20.45, z], [i + 1.5, 22.5, z], 0.12);
      R(oxide, [i + 1.5, 22.5, z], [i + 3, 20.45, z], 0.12);
      R(iron, [i, 22.85, z - 1], [i, 23.76, z - 1], 0.048);
    }
    B(iron, 0, 23.76, z - 1, 65, 0.06, 0.06);
    B(oxide, -11, 18.84, z, 5, 2.28, 3.4);
    B(glass, -11, 19.1, z - side * 1.73, 4.6, 1.13, 0.1);
    B(painted, -10, 10.1, z, 6.5, 0.52, 1.85);
    for (const x of [-12.8, -12.3, -7.7, -7.2]) C(iron, x, 14, z, 0.055, 7.6);
    // Sagging power cables.
    for (const k of [0, 1]) {
      for (let j = -1; j <= 1; j++) {
        C(iron, j * 38, 6.4, side * 42, 0.14, 12.8);
        B(zinc, j * 38, 12.4, side * 42, 0.24, 0.24, 3.65);
        if (j === 1) continue;
        const c = new T.CatmullRomCurve3([
          v(j * 38, 12.44, side * 42 + k * 1.25),
          v(j * 38 + 19, 9.4 + k * 0.52, side * 42 + k * 1.25),
          v(j * 38 + 38, 12.44, side * 42 + k * 1.25),
        ]);
        mesh(yard, new T.TubeGeometry(c, 18, 0.028, 5, false), rubber, 0, 0, 0, false);
      }
    }
  }
  // Warehouse shell, roof trusses, inset skylights, vents and overhead practicals.
  B(wall, -19, 5, -22, 34, 10, 1.2);
  B(wall, -36, 5, -8, 1.2, 10, 28);
  B(roof, -19, 9.9, -8, 34, 0.65, 28);
  B(brick, -19, 0.95, -21.37, 34, 1.9, 0.12);
  B(brick, -35.37, 0.95, -8, 0.13, 1.9, 28);
  B(wall, -18, 2.3, -7, 10, 4.6, 0.35);
  B(painted, -18, 4.48, -7, 10.12, 0.18, 0.5);
  for (const side of [-1, 1]) {
    B(caution, -18, 1.55, -7 + side * 0.21, 3.45, 0.75, 0.08);
    B(iron, -18 + side * 4.92, 2.22, -7, 0.26, 4.5, 0.5);
    B(iron, -19, 9.68, -8 + 14 * side, 34.4, 0.97, 0.24);
  }
  B(idSign, -19, 6.5, -21.32, 7.8, 1.93, 0.16);
  B(idSign, -1.92, 8.9, -8, 0.25, 1.86, 7.4);
  for (let x = -33; x <= -5; x += 7) {
    C(iron, x, 4.61, -7, 0.188, 9.22, 'y', 10);
    C(painted, x, 0.92, -7, 0.21, 1.84, 'y', 10);
    for (const y of [0.5, 1.2, 1.6]) C(rubber, x, y, -7, 0.218, 0.19, 'y', 10);
    B(iron, x, 8.4, -8, 0.26, 0.34, 28);
    for (let z = -21; z < 5; z += 3) {
      R(zinc, [x, 8.45, z], [x, 9.54, z + 1.5], 0.062);
      R(zinc, [x, 9.54, z + 1.5], [x, 8.45, z + 3], 0.062);
    }
    for (const z of [-15, 0.5]) {
      B(iron, x, 8.06, z, 2.4, 0.29, 0.67);
      B(lamp, x, 7.88, z, 2.16, 0.12, 0.49, 0, false);
    }
    B(zinc, x, 5, -21.27, 0.23, 9.5, 0.22);
    if (x !== -19) {
      B(iron, x, 6.3, -21.35, 4.8, 2.46, 0.14);
      for (let i = -2; i <= 2; i++) B(glass, x + i * 0.93, 6.3, -21.25, 0.86, 2.25, 0.08);
      B(zinc, x, 6.3, -21.17, 4.7, 0.07, 0.09);
    }
  }
  for (let z = -34; z <= -10; z += 2.2) C(iron, -2, 2.17, z, 0.064, 4.34);
  fenceRun(-2, -31, true, 4, 1.58);
  for (const y of [1.56, 4.11]) B(zinc, -2, y, -22, 0.14, 0.1, 24);
  for (const z of [-19, -14, -9, -4, 1, 5]) B(iron, -19, 9.34, z, 34, 0.27, 0.25);
  for (const side of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const x = -33 + j * 4;
      C(zinc, x, 10.61, -8 + side * 9, 0.98, 1.25, 'y', 22);
      C(iron, x, 11.23, -8 + side * 9, 1.12, 0.14, 'y', 22);
    }
  // Individual ribbed shipping containers with hardware on both end caps.
  function container(x, z, m) {
    B(m, x, 1.5, z, 10.8, 2.94, 3.04);
    for (const s of [-1, 1]) {
      for (let i = -5.05; i < 5.1; i += 0.47)
        B(m, x + i, 1.51, z + s * 1.55, 0.245, 2.77, 0.14, 0.035, false);
      for (const y of [0.1, 2.96]) B(iron, x, y, z + s * 1.54, 11.02, 0.2, 0.18);
      for (const j of [-1, 1]) {
        B(m, x + s * 5.425, 1.5, z + j * 0.75, 0.12, 2.8, 1.42, 0.03);
        B(iron, x + s * 5.37, 1.51, z + j * 1.53, 0.22, 3, 0.21);
        for (const off of [0.28, 1.16]) C(zinc, x + s * 5.51, 1.5, z + j * off, 0.033, 2.76);
        B(zinc, x + s * 5.53, 1.23, z + j * 0.58, 0.085, 0.069, 0.65);
        for (const y of [0.18, 1.51, 2.8]) B(zinc, x + s * 5.49, y, z + j * 1.36, 0.105, 0.1, 0.28);
      }
      B(idSign, x + s * 2.3, 1.84, z + s * 1.64, 3.65, 0.89, 0.044);
    }
    B(iron, x, 3.04, z, 11, 0.13, 3.21);
  }
  container(22, -27, navy);
  container(27, 16, crimson);
  container(-26, 30, rust);
  for (let j = 0; j < 4; j++) {
    const x = 12 + j * 3;
    C(zinc, x, 1.2, -24, 1.16, 2.4, 'y', 28);
    for (const y of [0.13, 1.1, 2.33]) C(iron, x, y, -24, 1.2, 0.12, 'y', 28);
    C(painted, x, 1.87, -24, 1.18, 0.29, 'y', 28);
    C(rubber, x, 2.45, -24, 0.38, 0.11, 'y', 18);
  }
  // Freight pallets with banding, slats, diagonal reinforcement and tie-downs.
  for (const [x, z] of [
    [-10, 12],
    [9, 8],
    [26, -8],
    [-27, 18],
    [25, 25],
    [-3, -31],
  ]) {
    B(slats2, x, 0.93, z, 3.04, 1.65, 2.83, 0.04);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        B(i % 2 ? slats2 : slats, x, 0.28 + i * 0.27, z + s * 1.44, 3.06, 0.26, 0.06, 0, false);
        B(i % 2 ? slats : slats2, x + s * 1.55, 0.28 + i * 0.27, z, 0.06, 0.26, 2.96, 0, false);
      }
      for (const y of [0.13, 1.69]) {
        B(slats, x, y, z + s * 1.49, 3.2, 0.19, 0.115);
        B(slats, x + s * 1.58, y, z, 0.105, 0.19, 2.98);
      }
      const brace = B(slats, x, 0.9, z + s * 1.49, 3, 0.17, 0.105);
      brace.rotation.z = s * 0.45;
      B(iron, x + s * 1.22, 0.9, z, 0.088, 1.79, 3.094);
      B(iron, x, 0.9, z + s * 1.16, 3.28, 1.79, 0.07);
    }
    B(iron, x, 1.72, z, 3.1, 0.08, 2.93, 0.03);
  }
  // An elevated pipeline on steel cradles.
  C(rust, 7, 2, -13, 0.4, 9, 'x', 32);
  for (let x = 2.6; x < 11.5; x += 2.16) {
    C(iron, x, 2, -13, 0.448, 0.14, 'x', 28);
    B(iron, x, 0.83, -13, 0.19, 1.66, 0.27);
    B(cast, x, 0.15, -13, 0.56, 0.3, 0.72);
  }
  for (const [x, z] of [
    [-5, 24],
    [2, 24],
    [34, 0],
    [-34, -2],
  ]) {
    C(oxide, x, 0.645, z, 0.462, 1.29, 'y', 28);
    for (const y of [0.04, 0.44, 0.87, 1.29]) C(iron, x, y, z, 0.482, 0.048, 'y', 28);
    C(cast, x, 0.66, z, 0.466, 0.32, 'y', 28);
    C(iron, x + 0.21, 1.32, z, 0.087, 0.062);
  }
  for (let j = 0; j < 4; j++) {
    const x = 15.42 + 1.94 * j;
    B(cast, x, 0.18, 3, 1.89, 0.36, 1.04, 0.07);
    B(cast, x, 0.53, 3, 1.9, 0.55, 0.54, 0.085);
    for (let k = -2; k <= 2; k++)
      B(k % 2 ? rubber : painted, x + k * 0.355, 0.65, 3, 0.37, 0.18, 0.55).rotation.z = -0.03;
  }
  for (const [x, z] of [
    [-39, -31],
    [39, -30],
    [-39, 32],
    [39, 32],
  ]) {
    C(zinc, x, 5, z, 0.092, 10, 'y', 10, 0.147);
    B(iron, x, 9.98, z, 3, 0.33, 0.65);
    for (let i = -1; i <= 1; i++) B(lamp, x + i * 0.92, 9.76, z, 0.71, 0.12, 0.45);
  }
  // Edge weeds and gravel. Combine these into a single vertex-painted mesh.
  const dirt = new T.Group();
  scene.add(dirt);
  const shades = [0x7e7b5a, 0x766749, 0x525949, 0x8e794b, 0x877a61].map((c) => mat(c));
  for (let j = 0; j < (quality === 'fast' ? 105 : 255); j++) {
    const f = rand(),
      s = rand() < 0.5 ? -1 : 1;
    const x = f < 0.34 ? s * (41.8 - rand() * 1.8) : f < 0.68 ? rand() * 80 - 40 : -33 + 30 * rand();
    const z = f < 0.34 ? rand() * 78 - 39 : f < 0.68 ? s * (40 - rand() * 1.4) : -21 + rand() * 0.76;
    for (let i = 0; i < 14; i++) {
      const h = 0.09 + 0.37 * rand();
      const blade = new T.ConeGeometry(0.018 + rand() * 0.032, h, 3);
      const grass = mesh(
        dirt,
        blade,
        shades[i % 5],
        x + rand() * 0.62,
        h * 0.39,
        z + rand() * 0.58,
        false,
      );
      grass.rotation.set(rand() - 0.5, rand() * 5, rand() * 1.52 - 0.76);
    }
  }
  for (let i = 0; i < 470; i++) {
    const a = mesh(
      dirt,
      new T.DodecahedronGeometry(rand() * 0.13 + 0.023, 0),
      shades[i % 5],
      82 * rand() - 41,
      0,
      78 * rand() - 39,
      false,
    );
    a.scale.set(1.2, 0.41, 1);
    a.rotation.y = rand() * 6;
  }
  batch(dirt, true);
  batch(yard);
  yard.updateMatrixWorld(true);
  // Raycaster ignores alpha testing, so skip the wire sheets. Posts stay solid.
  return [ground, ...yard.children.filter((o) => o.material !== fence)];
}
