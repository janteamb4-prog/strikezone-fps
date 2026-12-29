import * as T from 'three';
import { surface } from './lighting.js';
import { mesh, mat, box, tube, rod, disc, oval, batch, group, raster } from './mesh.js';
import { weaponCatalog } from '../../shared/weapons.js';
const wear = surface('steel');
const finish = (color, r = 0.48, m = 0.44) =>
  mat(color, r, m, { map: wear, bumpMap: wear, bumpScale: 0.0006 });
const dark = finish(0x858d98),
  metal = finish(0xc5c5bd, 0.42, 0.64),
  rubber = mat(0x181d20, 0.8),
  boot = mat(0x262a29, 0.83),
  housing = mat(0x373e45, 0.44, 0.48),
  shade = mat(0x0b0e12, 0.58, 0.2),
  cloth = finish(0x939283, 0.87, 0.03),
  tan = finish(0xb39d84, 0.84, 0.09),
  accent = mat(0xe29645, 0.45, 0.24),
  wood = finish(0xf7944e),
  glass = mat(0x0d2833, 0.16, 0.54, { emissive: 0x0a2027 });

const cache = new Map();
export function makeViewModel(weapon, id) {
  weapon.userData.flashMesh?.material.dispose();
  weapon.clear();
  const d = weaponCatalog[id];
  if (!cache.has(id)) {
    const root = new T.Group();
    const pistol = d.kind === 'pistol',
      gun = !['knife', 'grenade'].includes(d.kind);
    const body = finish(
      id === 'SCAR' ? 0xf2bf88 : id === 'M24' ? 0x979979 : id === 'M249' ? 0x928877 : 0x9da7af,
    );
    const long = d.kind === 'sniper',
      short = d.kind === 'smg';
    const muzzle = long ? 1.28 : short ? 0.73 : d.kind === 'shotgun' ? 1.05 : 0.92;
    const B = (...args) => box(root, ...args),
      C = (...args) => tube(root, ...args);
    const bolt = (x, y, z, r = 0.009) => {
      C(housing, x, y, z, r, 0.007, 'x', 20);
      C(metal, x - 0.004, y, z, r * 0.8, 0.003, 'x', 12);
      C(shade, x - 0.006, y, z, r * 0.48, 0.002, 'x', 6);
    };
    if (gun && !pistol) {
      // Receiver, ejection cover, controls, ribbed stock, pins, guards and barrel shroud.
      B(body, 0, 0, 0, 0.127, 0.134, 0.448, 0.018);
      C(body, 0, 0.045, 0, 0.069, 0.45, 'z', 12);
      B(dark, 0, -0.075, -0.085, 0.119, 0.075, 0.246, 0.015);
      B(shade, -0.066, 0.029, 0.027, 0.006, 0.06, 0.237, 0.003);
      B(metal, -0.071, 0.03, 0.021, 0.007, 0.049, 0.203, 0.004);
      B(dark, -0.076, 0.025, 0.021, 0.008, 0.019, 0.164, 0.003);
      C(housing, -0.091, 0.019, 0.105, 0.017, 0.077, 'x', 12);
      C(rubber, -0.136, 0.019, 0.105, 0.022, 0.043, 'x', 18);
      for (let i = 0; i < 5; i++) bolt(-0.065, -0.03, -0.17 + i * 0.086);
      B(rubber, 0, -0.183, -0.136, 0.106, 0.204, 0.142, 0.015).rotation.x = 0.13;
      B(body, 0, -0.19, -0.136, 0.108, 0.16, 0.145, 0.008).rotation.x = 0.13;
      for (let i = 0; i < 4; i++)
        B(shade, -0.055, -0.196, -0.193 + i * 0.033, 0.003, 0.133, 0.011).rotation.x = 0.13;
      C(housing, 0, 0.01, 0.283, 0.054, 0.15, 'z', 18);
      B(id === 'AK47' ? wood : dark, 0, -0.008, 0.4, 0.139, 0.167, 0.235, 0.033);
      B(rubber, 0, 0.067, 0.376, 0.145, 0.047, 0.198, 0.017);
      for (let i = 0; i < 7; i++) B(housing, -0.066, 0.003, 0.32 + i * 0.023, 0.014, 0.06, 0.01, 0.003);
      C(metal, 0, 0.045, -muzzle * 0.55, 0.029, muzzle * 0.95, 'z', 24);
      for (const z of [-muzzle, -muzzle + 0.068, -0.252]) C(dark, 0, 0.045, z, 0.047, 0.065, 'z', 24);
      C(rubber, 0, 0.045, -muzzle + 0.035, 0.043, 0.115, 'z', 22);
      for (let i = 0; i < 5; i++)
        C(housing, 0, 0.045, -muzzle + 0.017 + i * 0.012, 0.047, 0.005, 'z', 22);
      const gripLen = muzzle * (long ? 0.44 : 0.54);
      C(id === 'AK47' ? wood : body, 0, 0.032, -0.226 - gripLen / 2, 0.076, gripLen, 'z', 10);
      for (let i = 0; i < Math.floor(gripLen / 0.049); i++) {
        const z = -0.256 - i * 0.049;
        B(shade, -0.071, 0.032, z, 0.01, 0.028, 0.039, 0.005);
        B(dark, 0, 0.1, z, 0.068, 0.015, 0.036, 0.003);
        if (i % 2 === 0) C(dark, 0, 0.03, z, 0.079, 0.013, 'z', 10);
      }
      if (d.kind === 'lmg') B(cloth, 0, -0.19, -0.117, 0.24, 0.177, 0.21, 0.025);
      if (d.kind === 'shotgun') C(wood, 0, -0.046, -0.54, 0.065, 0.26, 'z', 12);
      B(dark, 0, 0.106, -0.016, 0.087, 0.021, 0.49, 0.005);
      for (let i = 0; i < 23; i++) B(housing, 0, 0.122, 0.218 - i * 0.022, 0.096, 0.015, 0.013, 0.003);
      // A parallax eyepiece in the held weapon, with an open glass-backed bore.
      const cy = 0.193,
        r = long ? 0.082 : 0.071;
      for (const z of [0.1, -0.105]) {
        B(dark, 0, 0.142, z, 0.119, 0.056, 0.059, 0.008);
        bolt(-0.062, 0.144, z);
      }
      for (const [z, sz, rr, m] of [
        [0.004, 0.28, r, dark],
        [0.114, 0.058, r + 0.014, housing],
        [-0.16, 0.105, r + 0.008, body],
        [0.152, 0.027, r + 0.019, rubber],
      ]) {
        const g = new T.CylinderGeometry(rr, rr, sz, 40, 1, true);
        g.rotateX(Math.PI / 2);
        mesh(root, g, m, 0, cy, z);
      }
      for (const z of [-0.215, -0.203, -0.11, -0.01, 0.094, 0.129, 0.147, 0.162])
        disc(root, z === 0.129 ? metal : rubber, 0, cy, z, r + 0.006, 0.006);
      C(blackGlass(), 0, cy, 0.16, r + 0.002, 0.005, 'z', 48);
      disc(root, dark, 0, cy, 0.165, r + 0.008, 0.009);
      disc(root, rubber, 0, cy, 0.17, r, 0.008);
      C(body, 0, cy + 0.087, 0, 0.044, 0.066, 'y', 32);
      C(rubber, 0, cy + 0.121, 0, 0.046, 0.024, 'y', 36);
      for (let i = 0; i < 26; i++) {
        const a = (Math.PI * 2 * i) / 26;
        B(housing, Math.cos(a) * 0.046, cy + 0.123, Math.sin(a) * 0.046, 0.005, 0.022, 0.005);
      }
      C(dark, -0.085, cy, 0.001, 0.04, 0.074, 'x', 26);
      C(housing, -0.12, cy, 0.001, 0.043, 0.03, 'x', 26);
      for (let j = 0; j < 4; j++)
        C(j === 3 ? accent : rubber, -0.103 - j * 0.009, cy, 0.001, 0.044, 0.003, 'x', 26);
      B(accent, 0, cy + 0.085, 0.129, 0.008, 0.005, 0.026);
      // Foreshortened support arm, articulated glove and separate padded fingers.
      rod(root, cloth, [-0.36, -0.35, 0.027], [-0.105, -0.114, -0.375], 0.078, 18, 0.119);
      rod(root, rubber, [-0.153, -0.15, -0.292], [-0.104, -0.11, -0.383], 0.087, 18, 0.084);
      rod(root, boot, [-0.175, -0.168, -0.274], [-0.164, -0.156, -0.297], 0.092, 18, 0.095);
      oval(root, boot, -0.056, -0.061, -0.436, 0.092, 0.076, 0.122, 20);
      for (let i = 0; i < 4; i++) {
        const z = -0.54 + i * 0.044;
        rod(root, boot, [-0.091, -0.066, z], [0.043, -0.047, z], 0.023, 10, 0.027);
        rod(root, rubber, [0.043, -0.047, z], [0.082, 0.024, z], 0.022);
      }
      rod(root, boot, [-0.11, -0.077, -0.385], [-0.083, 0.021, -0.442], 0.03, 14, 0.036);
      rod(root, rubber, [-0.084, 0.014, -0.44], [-0.083, 0.054, -0.495], 0.027, 14, 0.03);
      oval(root, cloth, -0.116, -0.024, -0.416, 0.017, 0.043, 0.034);
      B(tan, -0.205, -0.165, -0.231, 0.107, 0.043, 0.086, 0.012).rotation.z = 0.5;
    } else {
      rod(root, cloth, [0.156, -0.435, 0.18], [0.008, -0.135, -0.14], 0.092, 16, 0.127);
      oval(root, boot, 0, -0.09, -0.223, 0.094, 0.125, 0.102, 20);
      for (let j = 0; j < 4; j++) C(rubber, -0.02, -0.028 - j * 0.046, -0.288, 0.029, 0.137, 'x', 14);
      if (pistol) {
        B(body, 0, 0.049, -0.294, 0.105, 0.119, 0.415, 0.014);
        B(rubber, 0, -0.061, -0.22, 0.088, 0.208, 0.137, 0.014);
        B(metal, 0, 0.078, -0.31, 0.09, 0.071, 0.325, 0.012);
        B(shade, 0, 0.081, -0.305, 0.091, 0.07, 0.154, 0.007);
        for (let i = 0; i < 6; i++)
          B(shade, -0.053, 0.052, -0.112 - i * 0.014, 0.005, 0.083, 0.006).rotation.x = 0.17;
        for (const s of [-1, 1]) {
          B(dark, s * 0.03, 0.117, -0.113, 0.033, 0.027, 0.037, 0.004);
          C(accent, s * 0.03, 0.119, -0.091, 0.006, 0.008, 'z');
        }
        B(dark, 0, 0.119, -0.472, 0.013, 0.027, 0.039);
      } else if (id === 'KNIFE') {
        C(rubber, 0, 0, -0.218, 0.04, 0.312);
        B(dark, 0, 0.102, -0.218, 0.179, 0.02, 0.086, 0.006);
        const blade = new T.Shape();
        blade.moveTo(-0.038, 0);
        blade.lineTo(0.038, 0);
        blade.lineTo(0.043, 0.238);
        blade.lineTo(0.018, 0.395);
        blade.lineTo(-0.038, 0.29);
        blade.closePath();
        mesh(
          root,
          new T.ExtrudeGeometry(blade, {
            depth: 0.009,
            bevelThickness: 0.006,
            bevelSize: 0.004,
            bevelSegments: 2,
          }),
          metal,
          0,
          0.116,
          -0.222,
        );
      } else {
        oval(root, cloth, 0, 0.043, -0.232, 0.092, 0.122, 0.088, 22);
        for (let i = 0; i < 5; i++) C(dark, 0, 0.006 + i * 0.026, -0.232, 0.092, 0.006, 'y', 22);
        C(housing, 0, 0.156, -0.232, 0.046, 0.077);
        B(metal, 0.043, 0.187, -0.232, 0.123, 0.019, 0.052);
        B(metal, 0.098, 0.096, -0.232, 0.015, 0.174, 0.048, 0.005).rotation.z = 0.17;
        disc(root, metal, -0.064, 0.155, -0.2, 0.049, 0.006);
      }
    }
    batch(root);
    cache.set(id, { root, tip: new T.Vector3(0, 0.045, pistol ? -0.535 : -muzzle - 0.047) });
  }
  const { root, tip } = cache.get(id);
  weapon.add(root);
  weapon.userData.tip = tip;
  const flash = new T.PointLight(0xffad4b, 0, 1.8);
  flash.position.copy(tip);
  weapon.add(flash);
  if (!flareMap)
    flareMap = raster(128, 128, (c) => {
      const glow = c.createRadialGradient(64, 64, 0, 64, 64, 63);
      glow.addColorStop(0, '#ffffed');
      glow.addColorStop(0.15, '#ffc36f');
      glow.addColorStop(0.37, '#ff9a3ca8');
      glow.addColorStop(1, '#ff7a1000');
      c.fillStyle = glow;
      c.fillRect(0, 0, 128, 128);
    });
  const flare = new T.Sprite(
    new T.SpriteMaterial({
      map: flareMap,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  flare.position.copy(tip);
  flare.scale.setScalar(0.39);
  flare.visible = false;
  weapon.add(flare);
  weapon.userData.muzzleFlash = flash;
  weapon.userData.flashMesh = flare;
}
let flareMap, opticGlass;
function blackGlass() {
  if (!opticGlass)
    opticGlass = mat(0xa8c2de, 0.23, 0.14, {
      map: raster(256, 256, (c) => {
        const g = c.createLinearGradient(0, 0, 70, 256);
        g.addColorStop(0, '#151922');
        g.addColorStop(0.32, '#3a546c');
        g.addColorStop(0.53, '#738796');
        g.addColorStop(0.58, '#233341');
        g.addColorStop(1, '#080b16');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
        c.strokeStyle = '#96c1e555';
        c.lineWidth = 7;
        c.beginPath();
        c.arc(133, 128, 103, 3.5, 5.1);
        c.stroke();
      }),
    });
  return opticGlass;
}

// A rig of articulated legs, torso, forearms and headgear. Each moving
// section is vertex-painted, batched once, then pivoted about the joint.
export function operator(data, id, enemy) {
  const root = new T.Group(),
    body = group(root, 0, 0.94, 0);

  const suit = mat(data.team === 'red' ? 0x8c7e67 : 0x62737c),
    patch = mat(data.team === 'red' ? 0xec5128 : 0x409fd3),
    web = mat(0x60604a),
    armor = mat(0x424841),
    pad = mat(0x84806b),
    visor = mat(0x31627b);
  // Vary the girth, weave and seams down the sleeve or pant leg.
  function fabric(parent, start, end, top, bottom) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end),
      n = 10;
    const geo = new T.CylinderGeometry(bottom, top, a.distanceTo(b), n, 9);
    const pos = geo.attributes.position;
    for (let j = 0; j < 10; j++)
      for (let i = 0; i <= n; i++) {
        const k = j * (n + 1) + i,
          angle = (2 * Math.PI * i) / n;
        const fold =
          1 + 0.047 * Math.sin(3.3 * j + Math.cos(angle) * 2.1) + 0.032 * Math.sin(angle * 3 + j * 0.8);
        pos.setXYZ(k, pos.getX(k) * fold, pos.getY(k), pos.getZ(k) * fold);
      }
    geo.computeVertexNormals();
    const dir = b.clone().sub(a).normalize(),
      point = a.lerp(b, 0.5);
    mesh(parent, geo, suit, ...point.toArray()).quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      dir,
    );
  }
  const hips = [],
    knees = [];
  for (const s of [-1, 1]) {
    const hip = group(root, 0.112 * s, 0.923, 0),
      knee = group(hip, 0, -0.432, -0.064);
    hips.push(hip);
    knees.push(knee);
    fabric(hip, [0, 0, 0], [0, -0.428, -0.064], 0.119, 0.087);
    box(hip, pad, 0.09 * s, -0.205, -0.035, 0.081, 0.155, 0.174, 0.026);
    box(hip, web, 0.11 * s, -0.173, -0.036, 0.052, 0.055, 0.18, 0.01);
    for (let i = 0; i < 2; i++) oval(hip, web, 0, -0.265 + i * 0.13, -0.04, 0.113, 0.016, 0.114);
    oval(knee, suit, 0, 0, 0, 0.092, 0.107, 0.104);
    oval(knee, armor, 0, -0.017, -0.087, 0.082, 0.101, 0.044);
    box(knee, web, 0, -0.028, -0.118, 0.109, 0.074, 0.022, 0.014);
    fabric(knee, [0, 0, 0], [0, -0.352, 0.066], 0.088, 0.072);
    rod(knee, boot, [0, -0.237, 0.043], [0, -0.408, 0.077], 0.075, 12, 0.083);
    for (let j = 0; j < 4; j++) box(knee, web, 0, -0.269 - j * 0.03, -0.018, 0.091, 0.011, 0.017);
    oval(knee, rubber, 0, -0.418, -0.01, 0.088, 0.077, 0.161);
    box(knee, shade, 0, -0.467, -0.018, 0.166, 0.043, 0.317, 0.02);
    batch(knee, true);
    batch(hip, true);
  }
  oval(body, suit, 0, 0.083, 0, 0.215, 0.15, 0.155, 16);
  rod(body, suit, [0, 0.08, 0], [0, 0.573, -0.05], 0.201, 14, 0.173).scale.x = 1.13;
  oval(body, armor, 0, 0.119, 0, 0.229, 0.038, 0.182, 14);
  box(body, armor, 0, 0.364, -0.052, 0.426, 0.452, 0.36, 0.076);
  box(body, web, 0, 0.336, 0.138, 0.325, 0.407, 0.152, 0.052);
  for (let i = 0; i < 3; i++) {
    box(body, web, (i - 1) * 0.111, 0.248, -0.248, 0.103, 0.192, 0.082, 0.018);
    box(body, pad, (i - 1) * 0.111, 0.287, -0.29, 0.102, 0.052, 0.02, 0.008);
    box(body, armor, 0, 0.196 + i * 0.101, 0.214, 0.3, 0.024, 0.012);
    box(body, web, 0, 0.37 + i * 0.043, -0.232, 0.293, 0.023, 0.024);
  }
  for (const s of [-1, 1]) {
    rod(body, pad, [0.141 * s, 0.428, -0.2], [0.144 * s, 0.592, 0.006], 0.039);
    oval(body, suit, s * 0.24, 0.49, -0.058, 0.108, 0.128, 0.123);
    const elbow = [s * 0.303, 0.246, s < 0 ? -0.346 : -0.159];
    const shoulder = [s * 0.246, 0.489, -0.052];
    fabric(body, shoulder, elbow, 0.098, 0.077);
    const mid = (t) => shoulder.map((v, i) => v + (elbow[i] - v) * t);
    rod(body, patch, mid(0.25), mid(0.5), 0.098, 12, 0.102);
    oval(body, armor, ...elbow, 0.084, 0.099, 0.082);
    const hand = [s < 0 ? 0.028 : 0.101, 0.439, s < 0 ? -0.685 : -0.364];
    fabric(body, elbow, hand, 0.082, 0.059);
    oval(body, boot, ...hand, 0.062, 0.077, 0.073);
    box(body, web, s * 0.19, 0.091, 0.006, 0.105, 0.135, 0.21, 0.022);
  }
  // Helmet, shroud, headset, wraparound visor and respirator.
  oval(body, suit, 0, 0.609, -0.088, 0.105, 0.129, 0.114);
  oval(body, boot, 0.036, 0.742, -0.145, 0.126, 0.165, 0.141, 18);
  oval(body, armor, 0.036, 0.824, -0.129, 0.154, 0.12, 0.177, 18);
  oval(body, web, 0.036, 0.803, -0.145, 0.157, 0.032, 0.187, 18);
  box(body, boot, 0.036, 0.838, -0.3, 0.067, 0.07, 0.04, 0.01);
  box(body, pad, 0.036, 0.839, -0.32, 0.045, 0.032, 0.012, 0.005);
  oval(body, rubber, 0.036, 0.75, -0.228, 0.139, 0.065, 0.084);
  for (const s of [-1, 1]) {
    oval(body, visor, 0.036 + s * 0.059, 0.751, -0.282, 0.064, 0.042, 0.038);
    rod(body, metal, [0.036 + s * 0.031, 0.773, -0.311], [0.036 + s * 0.091, 0.778, -0.3], 0.004);
    oval(body, boot, 0.036 + s * 0.142, 0.725, -0.129, 0.032, 0.082, 0.065);
    oval(body, web, 0.036 + s * 0.153, 0.724, -0.133, 0.029, 0.063, 0.045);
  }
  oval(body, armor, 0.036, 0.666, -0.259, 0.079, 0.065, 0.053);
  tube(body, rubber, 0.036, 0.664, -0.304, 0.044, 0.035, 'z', 10);
  tube(body, web, 0.036, 0.663, -0.323, 0.031, 0.006, 'z', 12);
  box(body, patch, 0.036, 0.839, 0.041, 0.081, 0.034, 0.012);
  box(body, patch, 0, 0.479, 0.22, 0.146, 0.042, 0.013);
  batch(body, true);
  const held = group(body, 0.096, 0.529, -0.406);
  remoteKit(held, data.weapon);
  // Sky bounce preserves uniform detail in shade. Use one material per joint.
  const joints = [body, ...hips, ...knees];
  for (const node of joints)
    for (const obj of node.children)
      if (obj.isMesh) {
        obj.material.onBeforeCompile = (shader) => {
          shader.uniforms.weave = { value: wear };
          shader.fragmentShader =
            'uniform sampler2D weave;\n' +
            shader.fragmentShader.replace(
              '#include <color_fragment>',
              `#include <color_fragment>
        diffuseColor.rgb*=.71+texture2D(weave,vUv*vec2(1.5,.8)).rgb*1.8;
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.18,.20,.24);`,
            );
        };
        obj.material.defines = { USE_UV: '' };
      }
  // Weapon, nameplate and motion effects stay outside hit tests.
  const targets = [];
  for (const node of joints) {
    for (const obj of node.children)
      if (obj.isMesh) {
        obj.userData.target = id;
        targets.push(obj);
      }
  }
  const label = raster(384, 56, (c) => {
    c.textAlign = 'center';
    c.font = 'bold 29px Arial';
    c.shadowColor = '#000';
    c.shadowBlur = 9;
    c.fillStyle = enemy ? '#ff9b7a' : '#9de0ff';
    c.fillText((data.bot ? 'BOT  ' : '') + data.name, 192, 37, 369);
  });
  const tag = new T.Sprite(
    new T.SpriteMaterial({ map: label, transparent: true, depthTest: true, depthWrite: false }),
  );
  tag.position.y = 2.17;
  tag.scale.set(1.73, 0.252, 1);
  root.add(tag);
  root.position.set(data.x, data.y || 0, data.z);
  root.rotation.y = data.yaw || 0;
  return {
    group: root,
    body,
    tag,
    held,
    hips,
    knees,
    targets,
    shootKick: 0,
    stride: Math.random() * 5,
    stance: 0,
  };
}
export function remoteKit(g, id) {
  for (const o of [...g.children]) {
    g.remove(o);
    o.geometry.dispose();
    o.material.dispose();
  }
  if (id === 'KNIFE') box(g, metal, 0, 0, -0.12, 0.034, 0.045, 0.39, 0.012);
  else if (id === 'GRENADE') oval(g, webColor, 0, 0, 0, 0.066, 0.098, 0.064);
  else if (id === 'PISTOL') {
    box(g, dark, 0, 0, 0, 0.08, 0.11, 0.27, 0.018);
    box(g, rubber, 0, -0.092, 0.055, 0.06, 0.154, 0.074, 0.012);
  } else {
    box(g, id === 'AK47' ? wood : dark, 0, 0, -0.059, 0.104, 0.121, 0.526, 0.018);
    tube(g, boot, 0, 0.018, -0.41, 0.036, 0.34, 'z');
    tube(g, housing, 0, 0.108, -0.05, 0.052, 0.236, 'z');
    box(g, rubber, 0, -0.129, -0.12, 0.081, 0.195, 0.12, 0.01);
    box(g, rubber, 0, -0.018, 0.234, 0.118, 0.156, 0.219, 0.016);
  }
  batch(g, true);
  g.userData.weaponId = id;
}
const webColor = mat(0x4a503b);
export function animateOperator(p, dt, blend) {
  if (p.held.userData.weaponId !== p.data.weapon) remoteKit(p.held, p.data.weapon);
  const low = p.data.sliding;
  const target = low ? 0.65 : p.data.crouching ? 0.43 : 0;
  p.stance += (target - p.stance) * blend;
  const b = p.stance;
  p.stride += dt * (p.data.crouching ? 8 : 12.3);
  const moving = p.data.moving && !low;
  const bob = moving ? 0.035 * Math.abs(Math.cos(p.stride)) : 0;
  p.body.position.y = 0.917 - b + bob;
  p.body.rotation.x = low ? 0.38 : -0.097 - b * 0.29;
  p.body.rotation.y = moving ? Math.sin(p.stride) * 0.073 : 0;
  p.tag.position.y = 2.17 - b;
  p.held.rotation.x = -p.shootKick;
  p.shootKick = Math.max(0, p.shootKick - dt * 4);
  for (let i = 0; i < 2; i++) {
    const phase = p.stride + i * Math.PI;
    const rest = moving ? 0 : i === 0 ? 0.17 : -0.16;
    p.hips[i].rotation.z = (i === 0 ? -1 : 1) * (low ? 0.1 : moving ? 0.045 : 0.141);
    const angle = low ? 1.48 - i * 0.43 : b * 2.34 + rest + 0.09 + (moving ? 0.53 * Math.sin(phase) : 0);
    p.hips[i].position.y = 0.921 - b + bob;
    p.hips[i].rotation.x += (angle - p.hips[i].rotation.x) * blend;
    const bend = low
      ? -0.26 - i * 0.58
      : -0.17 - b * 4.12 - (moving ? 0.83 * Math.max(0, Math.cos(phase)) : 0);
    p.knees[i].rotation.x += (bend - p.knees[i].rotation.x) * blend;
  }
}
