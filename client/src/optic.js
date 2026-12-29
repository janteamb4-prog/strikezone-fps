import * as T from 'three';
import { surface } from './lighting.js';
import { mat, mesh, box, tube, disc, batch, group } from './mesh.js';
const TAU = 2 * Math.PI;
function makeHousing(scene) {
  const patina = surface('steel', 2.5, 2.5);
  const casing = mat(0x727883, 0.54, 0.54, { map: patina, bumpMap: patina, bumpScale: 0.005 });
  const alloy = mat(0x292f36, 0.38, 0.53),
    rubber = mat(0x14171c, 0.7, 0.08);
  const rim = mat(0x60656a, 0.32, 0.69),
    black = mat(0x06080a, 0.88);
  const mark = mat(0xd9d5b9, 0.66);
  const shell = group(scene);
  const profile = new T.Shape();
  const corners = [
    [-1.65, -0.5],
    [-1.48, -1.19],
    [-1.2, -1.36],
    [0, -1.46],
    [1.18, -1.36],
    [1.48, -1.18],
    [1.6, -0.7],
    [1.6, 0.7],
    [1.42, 1.19],
    [1.15, 1.32],
    [0, 1.41],
    [-1.17, 1.32],
    [-1.44, 1.18],
    [-1.66, 0.44],
  ];
  corners.forEach(([x, y], i) => (i ? profile.lineTo(x, y) : profile.moveTo(x, y)));
  profile.closePath();
  const hole = new T.Path();
  hole.absarc(0, 0, 1.1, 0, TAU, true);
  profile.holes.push(hole);
  mesh(
    shell,
    new T.ExtrudeGeometry(profile, {
      depth: 0.34,
      curveSegments: 72,
      bevelEnabled: true,
      bevelSize: 0.044,
      bevelThickness: 0.055,
      bevelSegments: 5,
    }),
    casing,
    0,
    0,
    -0.6,
  );
  // Turned eyepiece profile with real bevels and inset inner lens seals.
  function turned(m, points) {
    const geo = new T.LatheGeometry(
      points.map(([r, z]) => new T.Vector2(r, z)),
      128,
    );
    geo.rotateX(Math.PI / 2);
    m.side = T.DoubleSide;
    mesh(shell, geo, m, 0, 0, 0);
  }
  turned(alloy, [
    [1.045, -0.5],
    [1.05, 0.07],
    [1.12, 0.18],
    [1.19, 0.25],
    [1.24, 0.27],
    [1.31, 0.23],
    [1.355, 0.12],
    [1.39, -0.18],
    [1.4, -0.44],
  ]);
  turned(rubber, [
    [1.052, 0.06],
    [1.06, 0.13],
    [1.091, 0.215],
    [1.132, 0.247],
    [1.166, 0.255],
    [1.183, 0.243],
    [1.21, 0.21],
  ]);
  turned(black, [
    [0.991, -0.45],
    [0.994, -0.1],
    [1.013, 0.018],
    [1.045, 0.084],
    [1.077, 0.11],
  ]);
  for (let i = 0; i < 6; i++)
    disc(shell, i === 5 ? alloy : black, 0, 0, -0.04 + i * 0.018, 1.01 + i * 0.007, 0.009, 112);
  disc(shell, rim, 0, 0, 0.249, 1.176, 0.009, 120);
  disc(shell, rubber, 0, 0, 0.14, 1.341, 0.022, 120);
  disc(shell, rim, 0, 0, 0.023, 1.375, 0.007, 120);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      const x = s * 1.226,
        y = q * 1.052;
      tube(shell, rubber, x, y, -0.178, 0.189, 0.098, 'z', 40);
      disc(shell, alloy, x, y, -0.115, 0.155, 0.018);
      tube(shell, rim, x, y, -0.128, 0.125, 0.045, 'z', 32);
      tube(shell, black, x, y, -0.103, 0.083, 0.009, 'z', 6);
      tube(shell, alloy, x + 0.008, y + 0.008, -0.096, 0.061, 0.01, 'z', 6);
    }
  for (const axis of ['y', 'x']) {
    const wheel = group(scene, axis === 'x' ? 1.53 : 0, axis === 'y' ? 1.335 : 0, -0.42);
    if (axis === 'x') wheel.rotation.z = -Math.PI / 2;
    tube(wheel, alloy, 0, 0.18, 0, 0.435, 0.47, 'y', 56);
    tube(wheel, casing, 0, 0.175, 0, 0.449, 0.19, 'y', 56);
    tube(wheel, rubber, 0, 0.395, 0, 0.47, 0.175, 'y', 64);
    tube(wheel, rim, 0, 0.3, 0, 0.465, 0.014, 'y', 64);
    for (let i = 0; i < 52; i++) {
      const a = (i * TAU) / 52;
      box(wheel, alloy, 0.47 * Math.sin(a), 0.396, 0.47 * Math.cos(a), 0.027, 0.155, 0.018).rotation.y =
        a;
      if (i % 2 === 0)
        box(
          wheel,
          mark,
          0.45 * Math.sin(a),
          0.217,
          0.45 * Math.cos(a),
          0.011,
          i % 8 === 0 ? 0.096 : 0.052,
          0.009,
        ).rotation.y = a;
    }
    batch(wheel);
  }
  tube(shell, alloy, -1.66, 0, -0.36, 0.257, 0.31, 'x', 48);
  tube(shell, rubber, -1.82, 0, -0.36, 0.267, 0.04, 'x', 48);
  box(shell, alloy, 0, -1.55, -0.63, 1.04, 0.5, 0.67, 0.052);
  box(shell, rubber, 0, -1.78, -0.58, 1.2, 0.14, 0.76, 0.035);
  box(shell, casing, 0, -2.06, -0.56, 1.52, 0.48, 0.74, 0.08);
  for (const s of [-1, 1]) box(shell, rim, s * 0.46, -1.67, -0.27, 0.036, 0.36, 0.035);
  batch(shell);
  scene.add(new T.HemisphereLight(0xe3ecff, 0x7b6a56, 1.15));
  for (const [x, y, z, color, power] of [
    [3, 6, 3, 0xffebca, 3.6],
    [-4, 2, 1, 0xb8dcff, 2.4],
    [-2, 3, -2, 0xffb673, 2.8],
  ]) {
    const sun = new T.DirectionalLight(color, power);
    sun.position.set(x, y, z);
    scene.add(sun);
  }
}
function reticle() {
  const canvas = document.querySelector('#scope-glass');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.translate(512, 512);
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, 512);
  for (const [k, color] of [
    [0, '#081e2c00'],
    [0.66, '#193d4a0b'],
    [0.84, '#0b23372b'],
    [0.94, '#04070b7d'],
    [1, '#030506fb'],
  ])
    shade.addColorStop(k, color);
  c.fillStyle = shade;
  c.fillRect(-512, -512, 1024, 1024);
  c.strokeStyle = '#080d10';
  c.lineCap = 'round';
  function line(x, y, a, b, width = 3) {
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  }
  c.shadowColor = '#f6f1dcaa';
  c.shadowBlur = 3;
  for (const s of [-1, 1]) {
    line(68 * s, 0, 394 * s, 0, 3);
    line(324 * s, 0, 394 * s, 0, 6);
    for (let i = 1; i <= 8; i++)
      line(s * (68 + i * 32), i % 2 ? -9 : -17, s * (68 + i * 32), i % 2 ? 9 : 17, 3);
    line(68 * s, -24, 68 * s, 24, 4);
  }
  line(0, 26, 0, 229, 3);
  for (let i = 1; i <= 6; i++) {
    const w = i % 2 ? 10 : 22;
    line(-w, i * 32 + 6, w, i * 32 + 6, 3);
  }
  c.shadowBlur = 6;
  c.shadowColor = '#ff3e16';
  c.strokeStyle = '#ff371c';
  line(-16, 17, 0, 0, 6);
  line(0, 0, 16, 17, 6);
  c.fillStyle = '#ff3310';
  c.beginPath();
  c.arc(0, 0, 3.7, 0, TAU);
  c.fill();
}
// Keep projected object size proportional to power across viewport sizes.
export function lensFieldOfView(fov, diameter, height, zoom) {
  return T.MathUtils.radToDeg(
    2 * Math.atan((Math.tan(T.MathUtils.degToRad(fov) / 2) * diameter) / (height * zoom)),
  );
}
export function createSight(renderer) {
  const shell = new T.Scene(),
    optic = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  optic.position.z = 5;
  makeHousing(shell);
  reticle();
  const lens = new T.PerspectiveCamera(20, 1, 0.06, 260);
  const levels = [2, 3, 4, 6];
  let power = 2;
  function label() {
    document.querySelector('#zoom').textContent = levels[power] + '×';
  }
  label();
  function draw(scene, cam) {
    const w = innerWidth,
      h = innerHeight,
      side = Math.round(Math.min(h, w) * 0.495);
    // Pixel-matched image projected onto the entrance pupil. The opaque
    // eyecup covers the corners of this square viewport.
    lens.position.copy(cam.position);
    lens.quaternion.copy(cam.quaternion);
    lens.fov = lensFieldOfView(cam.fov, side, h, levels[power]);
    lens.updateProjectionMatrix();
    const x = (w - side) / 2,
      y = (h - side) / 2;
    renderer.setViewport(x, y, side, side);
    renderer.setScissor(x, y, side, side);
    renderer.setScissorTest(true);
    renderer.clearDepth();
    renderer.render(scene, lens);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    optic.left = -w / side;
    optic.right = w / side;
    optic.bottom = -h / side;
    optic.top = h / side;
    optic.updateProjectionMatrix();
    renderer.clearDepth();
    renderer.render(shell, optic);
  }
  return {
    draw,
    get zoom() {
      return levels[power];
    },
    step(dir) {
      power = T.MathUtils.clamp(power + dir, 0, levels.length - 1);
      label();
    },
  };
}
