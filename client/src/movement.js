import { travel } from '../../shared/depot.js';

export const SLIDE_TIME = 0.76,
  RECOVERY = 1.55;
export function motion(x = 0, z = 0) {
  return {
    x,
    z,
    y: 0,
    vy: 0,
    eye: 1.7,
    sprinting: false,
    crouching: false,
    moving: false,
    sliding: false,
    slideTime: 0,
    cooldown: 0,
    runTime: 0,
    dx: 0,
    dz: 0,
  };
}
export function move(p, input, dt) {
  const { forward, side, yaw, sprint, low, pressed, jump, aim } = input;
  const length = Math.hypot(forward, side) || 1;
  const dx = (side * Math.cos(yaw) - forward * Math.sin(yaw)) / length;
  const dz = (-forward * Math.cos(yaw) - side * Math.sin(yaw)) / length;
  p.cooldown = Math.max(0, p.cooldown - dt);
  if (
    pressed &&
    p.sprinting &&
    sprint &&
    forward > 0 &&
    !aim &&
    !p.y &&
    p.runTime >= 0.12 &&
    !p.cooldown &&
    !jump
  ) {
    p.slideTime = SLIDE_TIME;
    p.cooldown = RECOVERY;
    p.dx = dx;
    p.dz = dz;
  }
  if (jump && !p.y) {
    p.vy = 6.4;
    p.slideTime = 0;
  }
  p.y = Math.max(0, p.y + p.vy * dt - 9 * dt * dt);
  p.vy = p.y ? p.vy - 18 * dt : 0;
  p.sliding = p.slideTime > 0;
  p.crouching = low && !p.y && !p.sliding;
  const run = sprint && forward > 0 && !low && !aim && !p.sliding;
  const speed = p.sliding
    ? 6 + (10 * p.slideTime) / SLIDE_TIME
    : p.crouching
      ? 3
      : aim
        ? 4
        : run
          ? 10
          : 6.2;
  const x = p.x,
    z = p.z;
  travel(p, (p.sliding ? p.dx : dx) * speed * dt, (p.sliding ? p.dz : dz) * speed * dt);
  const distance = Math.hypot(p.x - x, p.z - z);
  p.moving = distance > 0.0001;
  p.sprinting = !!(run && !p.y && distance > dt * 7);
  p.runTime = p.sprinting ? p.runTime + dt : 0;
  p.slideTime = distance < dt * 2 ? 0 : Math.max(0, p.slideTime - dt);
  p.eye += ((p.sliding ? 0.89 : p.crouching ? 1.14 : 1.7) - p.eye) * (1 - Math.exp(-17 * dt));
}
