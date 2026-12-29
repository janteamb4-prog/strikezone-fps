import { blocked, canWalk, clearLine, travel } from '../shared/depot.js';

export const skills = {
  easy: { delay: 950, interval: 640, aim: 0.34, speed: 3.6 },
  normal: { delay: 660, interval: 480, aim: 0.49, speed: 4.4 },
  hard: { delay: 380, interval: 350, aim: 0.66, speed: 5.1 },
};
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

// Shared, precomputed walkable graph. Only search when a direct approach is blocked.
const nodes = [],
  grid = new Map();
for (let x = -40; x <= 40; x += 2)
  for (let z = -38; z <= 38; z += 2) {
    if (blocked(x, z, 0.48)) continue;
    const n = { x, z, edges: [] };
    nodes.push(n);
    grid.set(x + ',' + z, n);
    for (const [dx, dz] of [
      [0, -2],
      [-2, -2],
      [-2, 0],
      [-2, 2],
    ]) {
      const other = grid.get(x + dx + ',' + (z + dz));
      if (other && canWalk(n, other)) {
        n.edges.push(other);
        other.edges.push(n);
      }
    }
  }
function nearest(p) {
  let result,
    best = Infinity;
  for (const n of nodes) {
    const d = (p.x - n.x) ** 2 + (p.z - n.z) ** 2;
    if (d < best && canWalk(n, p)) {
      best = d;
      result = n;
    }
  }
  return result;
}
export function route(start, end) {
  if (canWalk(start, end)) return [end];
  const a = nearest(start),
    b = nearest(end);
  if (!a || !b) return [];
  const queue = [a],
    prev = new Map([[a, null]]);
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i];
    if (n === b) {
      const steps = [end];
      for (let cur = n; cur; cur = prev.get(cur)) steps.unshift(cur);
      return steps;
    }
    for (const next of n.edges) {
      if (prev.has(next)) continue;
      prev.set(next, n);
      queue.push(next);
    }
  }
  return [];
}
export function aimHeight(p) {
  return (p.y || 0) + (p.sliding ? 0.68 : p.crouching ? 0.94 : 1.28);
}
export function tickBot(p, room, now, dt, shoot) {
  const s = skills[room.difficulty];
  const ai = p.ai;
  if (!ai.target?.alive || ai.target.deploying || now >= ai.think) {
    const enemies = Object.values(room.players).filter(
      (t) => t.alive && !t.deploying && t.team !== p.team,
    );
    enemies.sort((a, b) => distance(p, a) - distance(p, b));
    const target =
      enemies.find((t) => distance(p, t) < 38 && clearLine(p, t, 0, 1.6, aimHeight(t))) || enemies[0];
    if (target !== ai.target) {
      ai.target = target;
      ai.path = [];
      ai.routeAt = 0;
      ai.seen = false;
    }
    ai.think = now + 260 + Math.random() * 160;
  }
  const target = ai.target;
  p.moving = false;
  if (!target) return;
  const dist = distance(p, target);
  const sight = dist < 38 && clearLine(p, target, 0, 1.6, aimHeight(target));
  if (sight && !ai.seen) ai.fireAt = now + s.delay + Math.random() * 240;
  ai.seen = sight;
  if (sight && now >= ai.fireAt) {
    ai.fireAt = now + s.interval * (0.85 + Math.random() * 0.35);
    const chance = s.aim * Math.max(0.35, 1 - dist / 57) * (target.sliding ? 0.55 : 1);
    shoot(p, target, Math.random() < chance);
  }
  let dx, dz;
  if (sight && dist < 18) {
    const close = dist < 6 ? -0.55 : dist > 13 ? 0.5 : 0;
    const strafe = Math.sin(now * 0.0019 + ai.offset) * 0.65;
    const x = (target.x - p.x) / (dist || 1),
      z = (target.z - p.z) / (dist || 1);
    dx = x * close - z * strafe;
    dz = z * close + x * strafe;
  } else {
    if (now >= ai.routeAt) {
      ai.path = route(p, target);
      ai.routeAt = now + 850 + Math.random() * 200;
    }
    while (ai.path.length > 1 && (distance(p, ai.path[0]) < 0.22 || canWalk(p, ai.path[1])))
      ai.path.shift();
    const goal = ai.path[0] || target;
    const len = distance(p, goal) || 1;
    dx = (goal.x - p.x) / len;
    dz = (goal.z - p.z) / len;
  }
  p.yaw = sight ? Math.atan2(p.x - target.x, p.z - target.z) : Math.atan2(-dx, -dz);
  const x = p.x,
    z = p.z;
  travel(p, dx * s.speed * dt, dz * s.speed * dt);
  p.moving = Math.hypot(p.x - x, p.z - z) > 0.002;
}
