import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const v = (...coords) => new T.Vector3(...coords);
export const mat = (color, roughness = 0.66, metalness = 0.1, props = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...props });
export function mesh(root, geo, material, x, y, z, cast = true) {
  const m = new T.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  root.add(m);
  return m;
}
export function box(p, m, x, y, z, w, h, d, r = 0, cast = true) {
  return mesh(
    p,
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
    cast,
  );
}
export function tube(p, m, x, y, z, r, h, axis = 'y', n = 14, r2 = r) {
  const a = mesh(p, new T.CylinderGeometry(r, r2, h, n), m, x, y, z);
  if (axis === 'x') a.rotation.z = -Math.PI / 2;
  if (axis === 'z') a.rotation.x = Math.PI / 2;
  return a;
}
export function rod(p, m, a, b, r, n = 8, r2 = r) {
  const start = v(...a),
    end = v(...b),
    dir = end.clone().sub(start),
    mid = start.lerp(end, 0.5);
  const c = tube(p, m, mid.x, mid.y, mid.z, r, dir.length(), 'y', n, r2);
  c.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize());
  return c;
}
export function oval(p, m, x, y, z, rx, ry, rz, n = 12) {
  const o = mesh(p, new T.SphereGeometry(1, n, Math.max(7, Math.floor(n * 0.66))), m, x, y, z);
  o.scale.set(rx, ry, rz);
  return o;
}
export function disc(p, m, x, y, z, r, w, n = 48) {
  return mesh(p, new T.TorusGeometry(r, w, 8, n), m, x, y, z);
}
export function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}
// Merge unanimated parts by material. Keep moving joints as separate groups.
export function batch(root, vertex = false) {
  const groups = new Map();
  for (const obj of [...root.children]) {
    if (!obj.isMesh || obj.material.transparent || obj.userData.skip) continue;
    const key = (vertex ? 'v' : obj.material.uuid) + obj.castShadow;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(obj);
  }
  for (const parts of groups.values()) {
    if (parts.length === 1 && !vertex) continue;
    const geos = parts.map((o) => {
      o.updateMatrix();
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrix);
      if (vertex) {
        const color = o.material.color,
          a = g.attributes.position;
        const data = new Float32Array(a.count * 3);
        for (let j = 0; j < a.count; j++) color.toArray(data, j * 3);
        g.setAttribute('color', new T.BufferAttribute(data, 3));
      }
      return g;
    });
    const geo = mergeGeometries(geos);
    if (!geo) continue;
    mesh(
      root,
      geo,
      vertex ? mat(0xffffff, 0.64, 0.14, { vertexColors: true }) : parts[0].material,
      0,
      0,
      0,
      parts[0].castShadow,
    );
    for (const o of parts) {
      root.remove(o);
      o.geometry.dispose();
    }
    geos.forEach((g) => g.dispose());
  }
}
export function raster(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
