import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { lensFieldOfView } from '../client/src/optic.js';
import { solids } from '../shared/lighting.js';

test('Lens maintains reticle alignment and exact projected zoom as the window resizes', () => {
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [1024, 768],
    [550, 880],
  ]) {
    const diameter = Math.round(Math.min(width, height) * 0.495);
    for (const zoom of [2, 3, 4, 6])
      for (const fov of [70, 74, 84]) {
        const field = new PerspectiveCamera(fov, width / height, 0.08, 260);
        const lens = new PerspectiveCamera(lensFieldOfView(fov, diameter, height, zoom), 1, 0.06, 260);
        const axis = new Vector3(0, 0, -20).project(lens);
        assert.equal(Math.hypot(axis.x, axis.y), 0);
        const point = new Vector3(0.17, 0.31, -20);
        const outer = point.clone().project(field),
          inner = point.clone().project(lens);
        assert.ok(Math.abs((inner.x * diameter) / (outer.x * width) - zoom) < 1e-9);
        assert.ok(Math.abs((inner.y * diameter) / (outer.y * height) - zoom) < 1e-9);
      }
  }
});
test('The ground bake covers the entire yard with both shade and open sky', () => {
  const ao = readFileSync(new URL('../public/graphics/occlusion.bin', import.meta.url));
  assert.equal(ao.length, 512 * 512);
  assert.ok(ao.some((v) => v < 100));
  assert.ok(ao.some((v) => v > 240));
  for (const box of solids) {
    assert.ok(box.every(Number.isFinite));
    for (let i = 0; i < 3; i++) assert.ok(box[i] < box[i + 3]);
  }
});
