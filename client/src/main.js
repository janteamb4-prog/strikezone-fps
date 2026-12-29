import * as THREE from 'three';
import { io } from 'socket.io-client';
import './style.css';
import { initLobby } from './lobby.js';
import { motion, move } from './movement.js';
import { weaponCatalog } from '../../shared/weapons.js';
import { createYard } from './yard.js';
import { setupLighting } from './lighting.js';
import { createSight } from './optic.js';
import { operator, animateOperator, makeViewModel } from './equipment.js';
import { cover } from '../../shared/depot.js';

const $ = (id) => document.getElementById(id);
const socket = io({ autoConnect: false, tryAllTransports: true, timeout: 12000 });
const scene = new THREE.Scene();
const graphics = $('graphics');
try {
  graphics.value = localStorage.getItem('sz.graphics') || 'balanced';
} catch {}
let quality = graphics.value || 'balanced';
graphics.value = quality;
function scale() {
  return quality === 'fast'
    ? Math.min(0.8, devicePixelRatio)
    : Math.min(devicePixelRatio, quality === 'ultra' ? 1.65 : 1.15);
}
graphics.onchange = () => {
  try {
    localStorage.setItem('sz.graphics', graphics.value);
  } catch {}
  quality = graphics.value;
  renderer.setPixelRatio(scale());
  light.setQuality(quality);
  $('graphics-hint').textContent =
    quality === 'fast'
      ? 'Performance active · Lower resolution and shadows.'
      : 'Ray reflections active · Wet ground reflects the sky and buildings.';
};
scene.background = new THREE.Color(0x9ca9a9);

const camera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.08, 260);
camera.position.set(0, 1.7, 9);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: quality !== 'fast' && devicePixelRatio < 1.5,
    powerPreference: 'high-performance',
  });
} catch {
  $('boot').textContent =
    'WebGL 2 is unavailable. Enable hardware acceleration or open Strikezone in another desktop browser.';
  $('boot').style.padding = '10%';
  throw new Error('WebGL 2 required');
}
// Cap internal resolution to reduce GPU work on integrated graphics and mobile devices.
renderer.setPixelRatio(scale());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.domElement.className = 'webgl';
document.body.prepend(renderer.domElement);

const light = setupLighting(scene, renderer, quality);
const mapMeshes = createYard(scene, light.ground, quality);
const scope = createSight(renderer);
scene.add(camera);

// Separate view-model pass keeps the held item readable near cover.
const hands = new THREE.Scene();
const view = new THREE.PerspectiveCamera(75, camera.aspect, 0.035, 8);
const weapon = new THREE.Group();
hands.add(weapon);
hands.add(new THREE.HemisphereLight(0xe0efff, 0x8d8a7a, 2.3));
const rim = new THREE.DirectionalLight(0xffdfb4, 4.2);
rim.position.set(-3, 5, 1);
hands.add(rim);
const fill = new THREE.DirectionalLight(0xc1dcff, 2.1);
fill.position.set(3, 2, -4);
hands.add(fill);
renderer.autoClear = false;
weapon.position.set(0.34, -0.29, -0.58);
let loadout = { primary: 'M4', secondary: 'PISTOL', melee: 'KNIFE', grenade: 'GRENADE' };
let activeWeapon = 'M4',
  weaponAmmo = {},
  ads = false,
  mouseSensitivity = 1.0;
let keybinds = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  reload: 'KeyR',
  interact: 'KeyE',
};
function buildWeapon(id) {
  makeViewModel(weapon, id);
  $('weapon-label').textContent = weaponCatalog[id].label;
}
function weaponOrder() {
  return [loadout.primary, loadout.secondary, loadout.melee, loadout.grenade].filter(Boolean);
}
let reloadTimer,
  weaponReserve = {};
function cancelReload() {
  clearTimeout(reloadTimer);
  reloading = false;
  if ($('center-message').textContent === 'RELOADING') $('center-message').textContent = '';
}
function equip(id) {
  cancelReload();
  if (ads) aim(false);
  activeWeapon = id;
  buildWeapon(id);
  ammo = weaponAmmo[id];
  reserve = weaponReserve[id];
  updateHud();
}
function switchWeapon(step) {
  const order = weaponOrder();
  equip(order[(order.indexOf(activeWeapon) + step + order.length) % order.length]);
}
function setLoadout() {
  loadout.primary = $('loadout-primary').value;
  for (const id of weaponOrder()) {
    weaponAmmo[id] = weaponCatalog[id].mag;
    weaponReserve[id] = weaponCatalog[id].reserve;
  }
  equip(loadout.primary);
}
function getWeapon() {
  return weaponCatalog[activeWeapon] || weaponCatalog.M4;
}

buildWeapon(activeWeapon);
const muzzleFlashProxy = {
  get intensity() {
    return weapon.userData.muzzleFlash?.intensity || 0;
  },
  set intensity(v) {
    if (weapon.userData.muzzleFlash) weapon.userData.muzzleFlash.intensity = v;
  },
};
const flashMeshProxy = {
  set visible(v) {
    if (weapon.userData.flashMesh) weapon.userData.flashMesh.visible = v;
  },
};
const raycaster = new THREE.Raycaster();
const clock = new THREE.Clock();
const keys = {};
let joined = false,
  paused = false,
  playerId = null,
  playerTeam = 'blue',
  health = 100,
  ammo = 30,
  reserve = 120,
  reloading = false;
let networkSendTimer = 0,
  minimapTimer = 0,
  fireKick = 0;
let firstMouse = false,
  yaw = 0,
  pitch = 0,
  fireCooldown = 0,
  grenadeCooldown = 0;
let player = motion(),
  slidePressed = false,
  jumpPressed = false,
  trigger = false,
  deathTimer,
  lastState;
const remotePlayers = new Map();
function makeRemote(id, data) {
  const rig = operator(data, id, data.team !== playerTeam);
  scene.add(rig.group);
  remotePlayers.set(id, {
    ...rig,
    data: { ...data },
    target: new THREE.Vector3(data.x, 0, data.z),
    targetYaw: data.yaw || 0,
  });
}
function dispose(group) {
  group.traverse((obj) => {
    if (!obj.isSprite) obj.geometry?.dispose();
    if (obj.material) {
      obj.material.map?.dispose();
      obj.material.dispose();
    }
  });
  group.clear();
}
function removeRemote(id) {
  const p = remotePlayers.get(id);
  if (p) {
    scene.remove(p.group);
    dispose(p.group);
    remotePlayers.delete(id);
  }
}
function updateRemotes(dt) {
  const blend = 1 - Math.exp(-16 * dt);
  for (const p of remotePlayers.values()) {
    if (!p.data.alive) continue;
    p.group.position.lerp(p.target, blend);
    const diff = p.targetYaw - p.group.rotation.y;
    p.group.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * blend;
    animateOperator(p, dt, blend);
  }
}
function showMessage(t) {
  $('center-message').textContent = t;
  setTimeout(() => {
    if ($('center-message').textContent === t) $('center-message').textContent = '';
  }, 1500);
}
function addFeed(text) {
  const el = document.createElement('div');
  el.className = 'feed-item';
  el.textContent = text;
  $('killfeed').prepend(el);
  while ($('killfeed').children.length > 4) $('killfeed').lastChild.remove();
  setTimeout(() => el.remove(), 5000);
}
function updateHud() {
  $('health-fill').style.width = health + '%';
  $('health-text').textContent = health;
  $('ammo').textContent = activeWeapon === 'KNIFE' ? '∞' : ammo;
  $('reserve-ammo').textContent = reserve;
  $('weapon-label').textContent = getWeapon().label;
  document.querySelector('.ammo-hint').textContent =
    '[' + keybinds.reload.replace('Key', '').toUpperCase() + '] RELOAD · SCROLL SWITCH · RMB AIM';
}
const visible = (id, on) => $(id).classList.toggle('hidden', !on);
function aim(on) {
  if (['KNIFE', 'GRENADE'].includes(activeWeapon)) on = false;
  ads = on;
  $('hud').classList.toggle('aiming', on);
  $('crosshair').classList.toggle('ads', on);
  visible('scope-overlay', on);
}
function releaseKeys() {
  for (const k of Object.keys(keys)) delete keys[k];
  trigger = jumpPressed = slidePressed = false;
  aim(false);
  visible('stats', false);
  player.sprinting = player.sliding = player.crouching = false;
  player.runTime = player.slideTime = 0;
}
function reset() {
  joined = paused = false;
  releaseKeys();
  cancelReload();
  clearInterval(deathTimer);
  document.exitPointerLock?.();
  for (const id of remotePlayers.keys()) removeRemote(id);
  visible('lobby', true);
  for (const id of ['hud', 'pause', 'death']) visible(id, false);
  $('killfeed').replaceChildren();
  $('center-message').textContent = '';
  $('movement-hud').textContent = '';
  lastState = null;
}
function stats() {
  if (!lastState) return;
  const rows = $('stats');
  rows.replaceChildren();
  const row = (label, k, d, team = '') => {
    const line = document.createElement('div');
    line.className = team;
    for (const value of [label, k, d]) {
      const part = document.createElement('b');
      part.textContent = value;
      line.append(part);
    }
    rows.append(line);
  };
  row('OPERATOR', 'K', 'D');
  for (const [id, p] of Object.entries(lastState.players).sort(
    ([, a], [, b]) => a.team.localeCompare(b.team) || b.kills - a.kills,
  )) {
    row((p.bot ? 'BOT · ' : '') + p.name + (id === playerId ? ' (you)' : ''), p.kills, p.deaths, p.team);
  }
}
function sync(state) {
  const mine = state.players[playerId];
  if (!mine) return;
  playerTeam = mine.team;
  if (state.phase !== 'playing') {
    if (joined) reset();
    return;
  }
  lastState = state;
  $('blue-score').textContent = state.scores.blue;
  $('red-score').textContent = state.scores.red;
  $('match-clock').textContent =
    String(Math.floor(state.seconds / 60)).padStart(2, '0') +
    ':' +
    String(state.seconds % 60).padStart(2, '0');
  if (keys.Tab) stats();
  for (const [id, p] of Object.entries(state.players)) {
    if (id === playerId) continue;
    if (remotePlayers.get(id)?.data.team !== p.team) removeRemote(id);
    if (!remotePlayers.has(id)) makeRemote(id, p);
    const rp = remotePlayers.get(id);
    rp.target.set(p.x, p.y, p.z);
    rp.targetYaw = p.yaw;
    rp.group.visible = p.alive && !p.deploying;
    if (!rp.data.alive && p.alive) rp.group.position.copy(rp.target);
    rp.data = p;
  }
  for (const id of remotePlayers.keys()) if (!state.players[id]) removeRemote(id);
}
function pause(first = false) {
  if (!joined) return;
  paused = true;
  releaseKeys();
  visible('pause', true);
  $('pause-title').textContent = first ? 'Deploy' : 'Match live';
  $('pause-info').textContent = first
    ? (playerTeam === 'blue' ? 'Phantom' : 'Vanguard') + ' · Click to capture your mouse.'
    : 'The match continues while this menu is open.';
  $('resume-btn').textContent = first ? 'Enter match' : 'Resume match';
  if (health > 0) sendMovement();
}
$('resume-btn').onclick = async () => {
  try {
    await document.body.requestPointerLock();
  } catch {
    $('pause-info').textContent = 'Click Enter again to enable mouse control.';
  }
};
document.addEventListener('pointerlockchange', () => {
  if (!joined) return;
  if (document.pointerLockElement === document.body) {
    paused = false;
    firstMouse = true;
    visible('pause', false);
    socket.emit('engage');
    clock.getDelta();
  } else pause();
});
document.addEventListener('pointerlockerror', () => {
  if (joined) $('pause-info').textContent = 'Allow mouse capture and try again.';
});
window.addEventListener('blur', releaseKeys);
socket.on('matchStarted', () => {
  joined = true;
  visible('lobby', false);
  visible('hud', true);
  pause(true);
});
socket.on('correct', (d) => {
  player.x = d.x;
  player.z = d.z;
});
socket.on('respawned', (d) => {
  clearInterval(deathTimer);
  releaseKeys();
  player = motion(d.x, d.z);
  health = 100;
  fireCooldown = grenadeCooldown = fireKick = 0;
  yaw = d.yaw;
  pitch = 0;
  camera.position.set(player.x, 1.7, player.z);
  camera.rotation.set(0, yaw, 0, 'YXZ');
  camera.fov = 78;
  camera.updateProjectionMatrix();
  setLoadout();
  visible('death', false);
  if (joined) showMessage('BACK IN ACTION');
  if (active()) socket.emit('engage');
});
socket.on('death', (data) => {
  health = 0;
  cancelReload();
  releaseKeys();
  clearInterval(deathTimer);
  visible('death', true);
  const until = performance.now() + data.respawnMs;
  const draw = () =>
    ($('death').querySelector('small').textContent =
      'RESPAWNING IN ' + Math.max(0, Math.ceil((until - performance.now()) / 1000)));
  draw();
  deathTimer = setInterval(draw, 150);
});
socket.on('kill', (data) => addFeed(data.killer + '  ▸  ' + data.victim));
socket.on('shotFired', (d) => {
  const p = remotePlayers.get(d.id);
  if (!p || !p.data.alive) return;
  p.shootKick = 0.32;
  const origin = p.group.position.clone();
  origin.y += 1.45 - p.stance;
  const end = origin
    .clone()
    .add(new THREE.Vector3(-Math.sin(p.targetYaw), 0, -Math.cos(p.targetYaw)).multiplyScalar(4));
  makeTracer(origin, end, p.data.team === playerTeam ? 0x70c7ea : 0xff8e55);
});
socket.on('hit', (data) => {
  const h = $('hit-marker');
  h.classList.remove('hidden');
  setTimeout(() => h.classList.add('hidden'), 130);
  if (data.killed) addFeed('TARGET ELIMINATED');
});
socket.on('damage', (data) => {
  health = Math.max(0, data.health ?? health - data.amount);
  updateHud();
  $('damage-vignette').classList.add('active');
  $('damage-direction').textContent = 'INCOMING FIRE';
  $('damage-direction').classList.add('active');
  setTimeout(() => $('damage-vignette').classList.remove('active'), 420);
  setTimeout(() => $('damage-direction').classList.remove('active'), 650);
});

const active = () => joined && !paused && health > 0 && document.pointerLockElement === document.body;
const lowKeys = ['KeyC', 'ControlLeft', 'ControlRight'];
document.addEventListener('keydown', (e) => {
  if (!active()) return;
  if (e.code === 'Tab' || e.code === keybinds.jump || lowKeys.includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Tab') {
    visible('stats', true);
    stats();
  }
  if (e.code === keybinds.reload) reload();
  if (/^Digit[1-4]$/.test(e.code)) equip(weaponOrder()[Number(e.code.at(-1)) - 1]);
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === keybinds.jump) jumpPressed = true;
  if (lowKeys.includes(e.code)) slidePressed = true;
});
document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Tab') visible('stats', false);
});
document.addEventListener('mousemove', (e) => {
  if (!active()) return;
  // Some browsers send a screen-sized cursor warp when pointer lock activates.
  if (firstMouse) {
    firstMouse = false;
    if (Math.hypot(e.movementX, e.movementY) > 120) return;
  }
  const speed = mouseSensitivity * (ads ? 0.0026 / scope.zoom : 0.0022);
  yaw -= e.movementX * speed;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * speed, -1.35, 1.35);
});
document.addEventListener('mousedown', (e) => {
  if (!active()) return;
  if (e.button === 0) {
    trigger = true;
    fire();
  }
  if (e.button === 2) aim(true);
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) trigger = false;
  if (e.button === 2) aim(false);
});
document.addEventListener('contextmenu', (e) => {
  if (joined) e.preventDefault();
});
document.addEventListener(
  'wheel',
  (e) => {
    if (active()) {
      e.preventDefault();
      if (ads) scope.step(e.deltaY > 0 ? -1 : 1);
      else switchWeapon(e.deltaY > 0 ? 1 : -1);
    }
  },
  { passive: false },
);
function reload() {
  const d = getWeapon();
  if (!d.mag || reloading || ammo >= d.mag || reserve <= 0 || activeWeapon === 'GRENADE') return;
  reloading = true;
  showMessage('RELOADING');
  reloadTimer = setTimeout(
    () => {
      const n = Math.min(d.mag - ammo, reserve);
      ammo += n;
      reserve -= n;
      weaponAmmo[activeWeapon] = ammo;
      weaponReserve[activeWeapon] = reserve;
      reloading = false;
      updateHud();
    },
    d.kind === 'sniper' ? 1900 : 1350,
  );
}
function makeTracer(start, end, color = 0xffd18a) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const line = new THREE.Line(
    geo,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.77 }),
  );
  scene.add(line);
  setTimeout(() => {
    scene.remove(line);
    geo.dispose();
    line.material.dispose();
  }, 85);
}
function fire() {
  const d = getWeapon();
  if (fireCooldown > 0 || reloading) return;
  if (d.kind === 'grenade') return throwGrenade();
  const melee = d.kind === 'knife';
  if (!melee && ammo <= 0) {
    reload();
    return;
  }
  fireCooldown = d.rate;
  if (!melee) {
    weaponAmmo[activeWeapon] = --ammo;
    updateHud();
    muzzleFlashProxy.intensity = 5;
    flashMeshProxy.visible = true;
    setTimeout(() => {
      muzzleFlashProxy.intensity = 0;
      flashMeshProxy.visible = false;
    }, 48);
  }
  fireKick = melee ? 0.62 : 0.112;
  weapon.position.z = ads ? -0.4 : -0.535;
  camera.updateMatrixWorld();
  raycaster.setFromCamera({ x: 0, y: 0 }, camera);
  raycaster.far = melee ? 2.6 : 90;
  const nearest = raycaster.intersectObjects(mapMeshes, false)[0];
  const candidates = [];
  for (const [id, p] of remotePlayers) {
    if (p.data.alive && !p.data.deploying && p.data.team !== playerTeam) {
      candidates.push(...p.targets);
    }
  }
  const hit = raycaster.intersectObjects(candidates, false)[0];
  const valid = hit && (!nearest || hit.distance < nearest.distance);
  const targetId = valid ? hit.object.userData.target : null;
  const end = valid ? hit.point : nearest?.point || raycaster.ray.at(raycaster.far, new THREE.Vector3());
  if (!melee) {
    makeTracer(camera.localToWorld(weapon.localToWorld(weapon.userData.tip.clone())), end);
    const impact = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 6, 6),
      new THREE.MeshBasicMaterial({ color: valid ? 0xff6355 : 0xffd18a }),
    );
    impact.position.copy(end);
    scene.add(impact);
    setTimeout(() => {
      scene.remove(impact);
      impact.geometry.dispose();
      impact.material.dispose();
    }, 160);
  }
  socket.emit('shoot', {
    origin: camera.position,
    direction: raycaster.ray.direction,
    targetId,
    weapon: activeWeapon,
  });
}
function throwGrenade() {
  if (!active() || grenadeCooldown > 0) return;
  const left = weaponAmmo.GRENADE + weaponReserve.GRENADE;
  if (!left) {
    showMessage('NO FRAGS LEFT');
    return;
  }
  grenadeCooldown = 0.8;
  weaponAmmo.GRENADE = left > 1 ? 1 : 0;
  weaponReserve.GRENADE = Math.max(0, left - 2);
  if (activeWeapon === 'GRENADE') equip(left === 1 ? loadout.primary : 'GRENADE');
  socket.emit('throwGrenade', { direction: camera.getWorldDirection(new THREE.Vector3()) });
  showMessage('FRAG OUT  ·  ' + (left - 1) + ' LEFT');
}
socket.on('grenadeThrown', (g) => {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x536044, metalness: 0.25, roughness: 0.8 }),
  );
  mesh.position.set(g.from.x, g.from.y, g.from.z);
  scene.add(mesh);
  const start = performance.now();
  const tick = () => {
    const t = Math.min(1, (performance.now() - start) / 1500);
    mesh.position.set(
      THREE.MathUtils.lerp(g.from.x, g.to.x, t),
      THREE.MathUtils.lerp(g.from.y, g.to.y, t) + Math.sin(t * Math.PI) * 1.7,
      THREE.MathUtils.lerp(g.from.z, g.to.z, t),
    );
    if (t < 1) requestAnimationFrame(tick);
    else {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  };
  tick();
});
socket.on('grenadeExplode', (g) => {
  const pos = new THREE.Vector3(g.position.x, g.position.y, g.position.z);
  const flash = new THREE.PointLight(0xffa34d, 18, 14);
  flash.position.copy(pos);
  scene.add(flash);
  const ring = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff9c43, transparent: true, opacity: 0.7 }),
  );
  ring.position.copy(pos);
  scene.add(ring);
  const start = performance.now();
  const grow = () => {
    const t = (performance.now() - start) / 550;
    ring.scale.setScalar(1 + t * 9);
    ring.material.opacity = Math.max(0, 0.7 * (1 - t));
    flash.intensity = 18 * (1 - t);
    if (t < 1) requestAnimationFrame(grow);
    else {
      scene.remove(ring);
      ring.geometry.dispose();
      ring.material.dispose();
      scene.remove(flash);
    }
  };
  grow();
});

function drawMinimap() {
  const c = $('minimap').getContext('2d');
  c.fillStyle = '#0a1a20';
  c.fillRect(0, 0, 180, 180);
  c.strokeStyle = '#657a75';
  c.lineWidth = 2;
  c.strokeRect(8, 12, 164, 156);
  c.fillStyle = '#556970';
  for (const b of cover)
    c.fillRect(
      90 + b.left * 2,
      90 + b.top * 2,
      Math.max(1, (b.right - b.left) * 2),
      Math.max(1, (b.bottom - b.top) * 2),
    );
  for (const { data: p } of remotePlayers.values()) {
    if (!p.alive || p.deploying) continue;
    c.fillStyle = p.team === playerTeam ? '#75c6e8' : '#ff735b';
    c.beginPath();
    c.arc(90 + p.x * 2, 90 + p.z * 2, 3.8, 0, Math.PI * 2);
    c.fill();
  }
  c.save();
  c.translate(90 + player.x * 2, 90 + player.z * 2);
  c.rotate(-yaw);
  c.fillStyle = '#ffdf93';
  c.beginPath();
  c.moveTo(0, -8);
  c.lineTo(6, 6);
  c.lineTo(0, 4);
  c.lineTo(-6, 6);
  c.fill();
  c.restore();
}
function sendMovement() {
  const { x, y, z, moving, crouching, sliding } = player;
  socket.emit('move', {
    x,
    y,
    z,
    yaw,
    weapon: activeWeapon,
    moving: moving && !paused,
    crouching,
    sliding,
  });
}
function animate() {
  requestAnimationFrame(animate);
  if (!joined) return;
  const dt = Math.min(clock.getDelta(), 0.06);
  updateRemotes(dt);
  if (active()) {
    fireCooldown = Math.max(0, fireCooldown - dt);
    grenadeCooldown = Math.max(0, grenadeCooldown - dt);
    const forward = Number(!!keys.KeyW) - Number(!!keys.KeyS),
      side = Number(!!keys.KeyD) - Number(!!keys.KeyA);
    const sprint = keys[keybinds.sprint] || (keybinds.sprint === 'ShiftLeft' && keys.ShiftRight);
    move(
      player,
      {
        forward,
        side,
        yaw,
        sprint,
        low: lowKeys.some((k) => keys[k]),
        pressed: slidePressed,
        jump: jumpPressed,
        aim: ads,
      },
      dt,
    );
    slidePressed = jumpPressed = false;
    const { sliding, sprinting, crouching } = player;
    const blend = 1 - Math.exp(-13 * dt);
    camera.position.set(player.x, player.eye + player.y, player.z);
    camera.rotation.set(
      pitch,
      yaw,
      THREE.MathUtils.lerp(camera.rotation.z, sliding ? -0.038 : 0, blend),
      'YXZ',
    );
    const fov = ads ? 70 : sliding ? 84 : sprinting ? 80 : 74;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov += (fov - camera.fov) * blend;
      camera.updateProjectionMatrix();
    }
    const bob =
      player.moving && !player.y && !sliding && !ads
        ? Math.sin(performance.now() * (sprinting ? 0.017 : 0.012)) * 0.012
        : 0;
    weapon.position.x += ((ads ? 0.12 : 0.275 + side * 0.014) - weapon.position.x) * blend;
    weapon.position.y +=
      ((ads ? -0.24 : sliding ? -0.43 : sprinting ? -0.375 : -0.339) + bob - weapon.position.y) * blend;
    weapon.position.z += ((ads ? -0.43 : -0.58) - weapon.position.z) * blend;
    fireKick = Math.max(0, fireKick - dt * 2.2);
    weapon.rotation.x += (-fireKick + (reloading ? -0.55 : 0) - weapon.rotation.x) * blend;
    weapon.rotation.z += ((sliding ? -0.32 : sprinting ? -0.15 : 0) - weapon.rotation.z) * blend;
    const slideLabel =
      player.cooldown > 0 ? '  ·  SLIDE ' + player.cooldown.toFixed(1) + 's' : '  ·  C TO SLIDE';
    $('movement-hud').textContent = sliding
      ? 'SLIDING'
      : sprinting
        ? 'SPRINT' + slideLabel
        : crouching
          ? 'CROUCHED'
          : '';
    if (trigger && ['rifle', 'smg', 'lmg'].includes(getWeapon().kind)) fire();
    networkSendTimer += dt;
    if (networkSendTimer >= 0.05) {
      sendMovement();
      networkSendTimer %= 0.05;
    }
  }
  minimapTimer += dt;
  if (minimapTimer >= 0.1) {
    drawMinimap();
    minimapTimer = 0;
  }
  renderer.shadowMap.needsUpdate = true;
  // As the player turns, the warm edge light tracks the sun in view space.
  rim.position.copy(light.sun.position).applyQuaternion(camera.quaternion.clone().invert());
  rim.position.y = Math.max(20, rim.position.y);
  renderer.clear();
  renderer.render(scene, camera);
  if (ads && health > 0) scope.draw(scene, camera);
  if (!ads && health > 0) {
    renderer.clearDepth();
    renderer.render(hands, view);
  }
}
initLobby(socket, {
  reset,
  sync,
  keybinds,
  sensitivity: (v) => (mouseSensitivity = v),
  enter(d) {
    playerId = d.id;
    playerTeam = d.team;
    $('player-name').textContent = $('callsign').value;
    setLoadout();
  },
});
animate();
$('boot').classList.add('hidden');
addEventListener('resize', () => {
  camera.aspect = view.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  view.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(scale());
});
