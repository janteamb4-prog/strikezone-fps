import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Static scenery shares draw calls by surface type. Dynamic operators stay separate.
function batch(scene) {
  const groups = new Map();
  for (const obj of [...scene.children]) {
    if (!obj.isMesh || obj.material.transparent) continue;
    const key = obj.material.uuid + obj.castShadow + obj.receiveShadow;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(obj);
  }
  for (const parts of groups.values()) {
    if (parts.length < 2) continue;
    const geometries = parts.map((obj) => {
      obj.updateMatrix();
      const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      return g.applyMatrix4(obj.matrix);
    });
    const geometry = mergeGeometries(geometries);
    if (!geometry) continue;
    const combined = new THREE.Mesh(geometry, parts[0].material);
    combined.castShadow = parts[0].castShadow;
    combined.receiveShadow = parts[0].receiveShadow;
    scene.add(combined);
    parts.forEach((obj) => {
      scene.remove(obj);
      obj.geometry.dispose();
    });
    geometries.forEach((g) => g.dispose());
  }
}
function canvasMap(width, height, paint) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  paint(c.getContext('2d'), width, height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function grit(repeat, contrast) {
  const map = canvasMap(512, 512, (c, w, h) => {
    c.fillStyle = '#c8c8c8';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 66000; i++) {
      c.fillStyle = i % 2 ? '#fff' : '#131313';
      c.globalAlpha = Math.random() * contrast;
      c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(...repeat);
  map.anisotropy = 4;
  return map;
}
export function finishYard(scene, mats, box, cylinder) {
  scene.fog = new THREE.FogExp2(0xc6c4b9, 0.011);
  const sky = canvasMap(8, 512, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#314858');
    gradient.addColorStop(0.35, '#7391a0');
    gradient.addColorStop(0.46, '#d6d1c1');
    gradient.addColorStop(0.5, '#ffdab0');
    gradient.addColorStop(1, '#bda994');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  });
  // A sphere avoids allocating a low-resolution environment cube from the narrow gradient.
  sky.mapping = THREE.UVMapping;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(190, 32, 24),
    new THREE.MeshBasicMaterial({
      map: sky,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  dome.renderOrder = -1;
  scene.add(dome);
  mats.asphalt.color.setHex(0x666766);
  mats.asphalt.map = grit([26, 26], 0.46);
  mats.wall.map = grit([7, 1], 0.31);
  mats.crate.map = grit([1, 1], 0.29);
  mats.dark.color.setHex(0x36434b);
  const steel = new THREE.MeshStandardMaterial({ color: 0x44505a, roughness: 0.7 });
  const light = new THREE.MeshBasicMaterial({ color: 0xffd49b });
  for (const side of [-1, 1]) {
    // Industrial skyline and gantry outside the playable perimeter.
    for (let i = -3; i < 4; i++) {
      const h = 10 + (((i + 4) * 17) % 11);
      box(68 * side, h / 2, i * 19, 14, h, 16, steel, false, false);
      box(68 * side, h, i * 19, 15, 0.65, 17, mats.dark, false, false);
      for (let j = -2; j <= 2; j++)
        box(
          60.94 * side,
          h - 2,
          i * 19 + j * 2.6,
          0.1,
          1.2,
          2,
          j === 0 ? light : mats.metal,
          false,
          false,
        );
    }
    for (const z of [-24, -16, 25]) {
      cylinder(53 * side, 9, z, 1.65, 1.9, 18, mats.concrete);
      cylinder(53 * side, 17, z, 1.72, 1.72, 1.4, mats.rust);
    }
    for (const x of [-26, 16]) {
      box(x, 10, side * 51, 1.8, 20, 2.2, mats.rust, false);
      box(x, 19.7, side * 51, 3.5, 1.2, 4, steel, false);
    }
    box(-4, 20.8, side * 51, 65, 1.8, 3, mats.rust, false);
    box(-4, 22.35, side * 51, 65, 0.18, 3, mats.dark, false);
    for (let x = -35; x <= 28; x += 4) box(x, 21.9, side * 51, 0.1, 1.1, 0.15, mats.dark, false);
    box(-11, 19, side * 51, 4, 2, 3.5, mats.dark, false);
    for (const x of [-12, -10]) box(x, 15.9, side * 51, 0.08, 6, 0.08, mats.dark, false);
    box(-11, 12.95, side * 51, 5, 0.6, 1.5, mats.yellow, false);
    for (let n = -39; n < 41; n += 6.5) {
      box(n, 3, side * 40.95, 0.35, 6, 0.3, mats.concrete, false);
      box(side * 42.95, 3, n, 0.35, 6, 0.3, mats.concrete, false);
    }
    box(side * 42.97, 1.25, 0, 0.1, 0.65, 82, side < 0 ? mats.blue : mats.red, false);
    box(0, 1.25, side * 40.97, 86, 0.65, 0.12, mats.yellow, false);
    for (const z of [-34, -19, 0, 19, 34]) {
      const map = canvasMap(512, 192, (c, w, h) => {
        c.fillStyle = side < 0 ? '#163957' : '#7d2e22';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#f1e9d9';
        c.textAlign = 'center';
        c.font = '900 100px sans-serif';
        c.fillText(
          (side < 0 ? 'P' : 'V') + '  /  0' + ([-34, -19, 0, 19, 34].indexOf(z) + 1),
          w / 2,
          133,
        );
      });
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 2.25),
        new THREE.MeshBasicMaterial({ map }),
      );
      sign.position.set(side * 42.9, 3.72, z);
      sign.rotation.y = (-side * Math.PI) / 2;
      scene.add(sign);
    }
  }
  for (let x = -33; x <= -6; x += 7) {
    box(x, 9.2, -7, 0.42, 0.5, 26, mats.rust, false);
    box(x, 8.9, -2, 2.1, 0.16, 0.54, light, false);
  }
  for (const z of [-19, -14, -9, -4, 1, 5]) box(-19, 9.36, z, 34, 0.28, 0.24, steel, false);
  for (const x of [-26, 26])
    for (const z of [-32, -22, -12, -2, 8, 18, 28]) {
      box(x, 0.012, z, 4, 0.014, 0.11, mats.yellow, false);
    }
  batch(scene);
  return scene.children.filter((o) => o.isMesh && o !== dome);
}
