import { test } from 'node:test';
import assert from 'node:assert/strict';
import { move, motion } from '../client/src/movement.js';
import { route } from '../server/bots.js';
import { blocked, canWalk, clearLine } from '../shared/depot.js';

const run = { sprint: true, forward: 1, side: 0, yaw: 0 };
const crouch = { pressed: true, low: true };
function frames(p, n, input = run) {
  for (let i = 0; i < n; i++) move(p, input, 1 / 60);
}
test('Sprint alone never slides. Crouch after a sprint carries momentum even when keys are released', () => {
  const p = motion();
  frames(p, 20);
  assert.ok(p.sprinting && !p.sliding);
  const z = p.z;
  frames(p, 1, { ...run, ...crouch });
  assert.ok(p.sliding);
  frames(p, 30, { ...run, forward: 0, yaw: Math.PI / 2 });
  assert.ok(p.z < z - 5 && p.x === 0 && p.eye < 1);
  frames(p, 30);
  assert.ok(!p.sliding);
  frames(p, 1, { ...run, ...crouch });
  assert.ok(!p.sliding && p.crouching);
  frames(p, 60);
  frames(p, 1, { ...run, ...crouch });
  assert.ok(p.sliding);
  frames(p, 1, { ...run, jump: true });
  assert.ok(!p.sliding && p.y > 0);
});
test('Cannot slide while stationary, walking, in the air or aiming', () => {
  for (const state of [{ forward: 0 }, { sprint: false }, { jump: true }, { aim: true }]) {
    const p = motion();
    frames(p, 15);
    frames(p, 1, { ...run, ...crouch, ...state });
    assert.equal(p.sliding, false);
  }
});
test('Lane paint is traversable and a crate stops a slide', () => {
  const p = motion(9, 15);
  frames(p, 15);
  frames(p, 1, { ...run, ...crouch });
  frames(p, 35);
  assert.ok(!p.sliding && p.z > 9.9 && p.z < 10.3);
  assert.ok(!blocked(0, -2));
});
test('Bot path can detour around cover and the cover obstructs fire', () => {
  const a = { x: -31, z: -3 },
    b = { x: 0, z: -10 };
  assert.ok(!clearLine(a, b));
  const path = route(a, b);
  assert.ok(path.length > 1);
  let p = a;
  for (const dest of path) {
    assert.ok(canWalk(p, dest));
    p = dest;
  }
  assert.equal(p, b);
});
