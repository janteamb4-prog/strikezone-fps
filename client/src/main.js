import * as THREE from 'three';
import { io } from 'socket.io-client';
import './style.css';
import { initLobby } from './lobby.js';
import { motion, move } from './movement.js';
import { weaponCatalog } from '../../shared/weapons.js';
import { finishYard } from './yard.js';
import { cover } from '../../shared/depot.js';

const $ = (id) => document.getElementById(id);
const socket = io({ autoConnect: false, tryAllTransports: true, timeout: 12000 });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ca9a9);
scene.fog = new THREE.FogExp2(0x9ca9a9, 0.012);
const camera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.08, 260);
camera.position.set(0, 1.7, 9);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: devicePixelRatio < 1.5,
    powerPreference: 'high-performance',
  });
} catch {
  $('boot').textContent =
    'WebGL 2 is unavailable. Enable hardware acceleration or open Strikezone in another desktop browser.';
  $('boot').style.padding = '10%';
  throw new Error('WebGL 2 required');
}
// Cap internal resolution to reduce GPU work on integrated graphics and mobile devices.
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.domElement.className = 'webgl';
document.body.prepend(renderer.domElement);

// Lighting uses physically based materials, shadow maps, tone mapping and fog.
// This is a real-time WebGL approximation, not hardware ray tracing.
scene.add(new THREE.HemisphereLight(0xe4edff, 0x777679, 1.85));
const sun = new THREE.DirectionalLight(0xffe1b1, 3.2);
sun.position.set(-26, 33, 22);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 55;
sun.shadow.camera.bottom = -55;
sun.shadow.bias = -0.00015;
sun.shadow.normalBias = 0.03;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x91b8d2, 1.0);
fill.position.set(30, 12, -25);
scene.add(fill);

const mats = {
  concrete: new THREE.MeshStandardMaterial({ color: 0x777d79, roughness: 0.93 }),
  asphalt: new THREE.MeshStandardMaterial({ color: 0x343b3b, roughness: 0.98 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x59645f, roughness: 0.86 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x202a2c, roughness: 0.7, metalness: 0.28 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x78817e, roughness: 0.35, metalness: 0.78 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x87583a, roughness: 0.72, metalness: 0.45 }),
  crate: new THREE.MeshStandardMaterial({ color: 0x66583f, roughness: 0.9 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x7da0a2,
    roughness: 0.12,
    metalness: 0.3,
    transparent: true,
    opacity: 0.35,
  }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xc5a04d, roughness: 0.8 }),
  red: new THREE.MeshStandardMaterial({ color: 0x8f3930, roughness: 0.7 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x315e7c, roughness: 0.7 }),
};

function box(x, y, z, sx, sy, sz, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  scene.add(m);

  return m;
}
function cylinder(x, y, z, r1, r2, h, mat, segments = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, segments), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
function createDepot() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), mats.asphalt);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // Perimeter walls and industrial warehouse structures.
  box(0, 3, -42, 88, 6, 2, mats.wall);
  box(0, 3, 42, 88, 6, 2, mats.wall);
  box(-44, 3, 0, 2, 6, 84, mats.wall);
  box(44, 3, 0, 2, 6, 84, mats.wall);
  // Warehouse shell with open front and roof girders.
  box(-19, 5, -22, 34, 10, 1.2, mats.dark);
  box(-36, 5, -8, 1.2, 10, 28, mats.dark);
  box(-19, 10, -8, 34, 1, 28, mats.dark);
  for (let x = -33; x <= -5; x += 7) {
    box(x, 5, -7, 0.35, 10, 0.35, mats.metal);
    box(x, 9.7, -20, 0.25, 0.35, 25, mats.rust);
  }
  // Corrugated-looking wall ribs and loading bay.
  for (let z = -34; z <= -10; z += 2.2) box(-2, 5, z, 0.12, 9, 0.12, mats.metal, false);
  box(-18, 2.3, -7, 10, 4.6, 0.35, mats.dark);
  box(-18, 4.8, -6.7, 10, 0.35, 0.35, mats.yellow);
  // Concrete barriers, container cover, stacked crates.
  for (let i = 0; i < 4; i++) {
    box(12 + i * 3, 1.2, -24, 2.8, 2.4, 2.4, mats.rust);
    box(12 + i * 3, 2.45, -24, 2.8, 0.12, 2.4, mats.metal);
  }
  for (const [x, z] of [
    [-10, 12],
    [9, 8],
    [26, -8],
    [-27, 18],
    [25, 25],
    [-3, -31],
  ]) {
    box(x, 0.9, z, 3.2, 1.8, 3, mats.crate);
    box(x, 0.92, z, 3.28, 0.12, 3.08, mats.rust);
    for (let k = -1; k <= 1; k++) box(x + k * 1.05, 0.95, z, 0.08, 1.7, 3.1, mats.dark, false);
  }
  // Shipping containers with corner castings and doors.
  function container(x, z, mat) {
    box(x, 1.5, z, 11, 3, 3.2, mat);
    for (let i = -5; i <= 5; i += 0.7) box(x + i, 1.5, z + 1.62, 0.055, 2.85, 0.08, mats.metal, false);
    for (const dx of [-5.35, 5.35])
      for (const dz of [-1.5, 1.5]) box(x + dx, 1.5, z + dz, 0.18, 3.15, 0.18, mats.metal);
    box(x, 3.06, z, 11.1, 0.1, 3.3, mats.dark);
  }
  container(22, -27, mats.blue);
  container(27, 16, mats.red);
  container(-26, 30, mats.rust);
  // Pipes, cable drums, vents, lamps and utility poles.
  for (let i = 0; i < 3; i++) {
    cylinder(5 + i * 2, 2, -13, 0.42, 0.42, 5, mats.metal, 16).rotation.z = Math.PI / 2;
  }
  for (const [x, z] of [
    [-39, -31],
    [39, -30],
    [-39, 32],
    [39, 32],
  ]) {
    cylinder(x, 5, z, 0.12, 0.12, 10, mats.dark);
    box(x, 9.6, z, 0.9, 0.18, 0.9, mats.yellow);
    const lamp = new THREE.PointLight(0xffd29a, 2, 13);
    lamp.position.set(x, 9, z);
    scene.add(lamp);
  }
  // Barrels and sandbags.
  for (const [x, z] of [
    [-5, 24],
    [2, 24],
    [34, 0],
    [-34, -2],
  ]) {
    cylinder(x, 0.65, z, 0.48, 0.48, 1.3, mats.red, 16);
    cylinder(x, 1.32, z, 0.48, 0.48, 0.08, mats.metal, 16);
  }
  for (let i = 0; i < 7; i++) {
    const b = box(15 + i * 1.1, 0.42, 3, 1.15, 0.8, 1.0, mats.yellow);
    b.rotation.y = (i % 2) * 0.1;
  }
  // Painted lane lines.
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xb7a36c, roughness: 0.9 });
  for (let z = -37; z < 38; z += 5) box(0, 0.012, z, 0.13, 0.02, 1.8, lineMat, false, false);
  // Rubble/debris, rocks and industrial clutter.
  for (let i = 0; i < 70; i++) {
    const x = (Math.sin(i * 71.2) * 0.5 + 0.5) * 78 - 39,
      z = (Math.sin(i * 19.7) * 0.5 + 0.5) * 76 - 38;
    if (Math.abs(x) < 5 && Math.abs(z) < 5) continue;
    const r = 0.12 + (i % 5) * 0.055;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), i % 3 ? mats.concrete : mats.rust);
    m.position.set(x, r * 0.6, z);
    m.rotation.set(i * 0.3, i * 0.7, i * 0.2);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  // Roadside light poles and overhead cross braces.
  for (const x of [-42, 42])
    for (const z of [-20, 0, 20]) {
      cylinder(x, 4, z, 0.12, 0.16, 8, mats.dark);
      const arm = box(x + (x < 0 ? 1.5 : -1.5), 7.7, z, 3, 0.12, 0.12, mats.metal);
      arm.rotation.z = 0.08;
    }
}
createDepot();
const mapMeshes = finishYard(scene, mats, box, cylinder);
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
renderer.autoClear = false;
weapon.position.set(0.34, -0.29, -0.58);
const gunMat = new THREE.MeshStandardMaterial({ color: 0x242b2a, metalness: 0.72, roughness: 0.38 });
const gunDark = new THREE.MeshStandardMaterial({ color: 0x101718, metalness: 0.35, roughness: 0.65 });
const gunWood = new THREE.MeshStandardMaterial({ color: 0x65452c, roughness: 0.78 });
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
function gunBox(parent, x, y, z, sx, sy, sz, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function buildWeapon(id) {
  dispose(weapon);
  const d = weaponCatalog[id] || weaponCatalog.M4;
  const bodyMat = new THREE.MeshStandardMaterial({ color: d.color, metalness: 0.55, roughness: 0.48 });
  if (d.kind === 'knife') {
    gunBox(weapon, 0, -0.04, -0.08, 0.08, 0.09, 0.34, gunDark);
    gunBox(weapon, 0, 0.02, -0.36, 0.035, 0.035, 0.42, gunMat);
    gunBox(weapon, 0, 0.02, -0.62, 0.11, 0.018, 0.16, mats.metal);
  } else if (d.kind === 'grenade') {
    const g = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: 0x536044, roughness: 0.85 }),
    );
    g.rotation.x = Math.PI / 2;
    g.position.set(0, 0, -0.28);
    weapon.add(g);
    gunBox(weapon, 0.1, 0.05, -0.25, 0.04, 0.16, 0.08, gunMat);
  } else if (d.kind === 'pistol') {
    gunBox(weapon, 0, 0, -0.12, 0.13, 0.12, 0.34, bodyMat);
    gunBox(weapon, 0, -0.13, -0.02, 0.12, 0.22, 0.12, gunDark);
    gunBox(weapon, 0, 0.04, -0.36, 0.06, 0.06, 0.18, gunDark);
  } else {
    const barrel = d.kind === 'shotgun' ? 0.76 : d.kind === 'sniper' ? 0.92 : 0.62;
    gunBox(weapon, 0, 0, 0, 0.17, 0.17, 0.42, bodyMat);
    gunBox(weapon, 0, -0.14, 0.06, 0.13, 0.25, 0.16, gunDark);
    gunBox(weapon, 0, 0.02, -0.28, 0.12, 0.11, barrel, gunDark);
    gunBox(weapon, 0, 0.02, -0.28 - barrel / 2, 0.055, 0.055, 0.22, gunMat);
    gunBox(weapon, 0, 0.14, -0.12, 0.11, 0.035, 0.18, gunDark);
    gunBox(weapon, 0, 0.19, -0.12, 0.13, 0.025, 0.2, mats.metal);
    gunBox(
      weapon,
      0,
      -0.18,
      -0.05,
      0.12,
      0.18,
      0.13,
      d.kind === 'rifle' && id === 'AK47' ? gunWood : gunDark,
    );
    if (d.kind === 'lmg') gunBox(weapon, 0, -0.28, -0.16, 0.1, 0.24, 0.12, gunMat);
    if (d.kind === 'shotgun') gunBox(weapon, 0, -0.1, -0.3, 0.12, 0.12, 0.45, gunWood);
  }
  const muzzleFlash = new THREE.PointLight(0xffb66a, 0, 5);
  muzzleFlash.position.set(0, 0.02, -0.72);
  weapon.add(muzzleFlash);
  const flashMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.34, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd18a, transparent: true, opacity: 0.9 }),
  );
  flashMesh.rotation.x = -Math.PI / 2;
  flashMesh.position.set(0, 0.02, -0.83);
  flashMesh.visible = false;
  weapon.add(flashMesh);
  weapon.userData.muzzleFlash = muzzleFlash;
  weapon.userData.flashMesh = flashMesh;
  $('weapon-label') && ($('weapon-label').textContent = d.label);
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
const sharedMaterials = new Set([...Object.values(mats), gunMat, gunDark, gunWood]);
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
  const group = new THREE.Group();
  const enemy = data.team !== playerTeam;
  const uniform = new THREE.MeshStandardMaterial({
    color: data.team === 'red' ? 0x493b36 : 0x344b55,
    roughness: 0.92,
    emissive: enemy ? 0x8b0808 : 0x000000,
    emissiveIntensity: enemy ? 0.72 : 0,
  });
  const vest = new THREE.MeshStandardMaterial({
    color: data.team === 'red' ? 0x282b2b : 0x202a2d,
    roughness: 0.88,
    emissive: enemy ? 0x6e0000 : 0,
    emissiveIntensity: enemy ? 0.55 : 0,
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb98e70, roughness: 0.92 });
  const boot = new THREE.MeshStandardMaterial({ color: 0x171b1b, roughness: 0.95 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.62, 4, 8), uniform);
  torso.position.y = 1.23;
  torso.castShadow = true;
  group.add(torso);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.22), vest);
  plate.position.set(0, 1.28, -0.02);
  plate.castShadow = true;
  group.add(plate);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skin);
  head.position.y = 1.83;
  head.castShadow = true;
  group.add(head);
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x303a35, roughness: 0.9 }),
  );
  helmet.position.y = 1.94;
  group.add(helmet);
  const arms = [],
    legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.48, 3, 6), uniform);
    arm.position.set(side * 0.43, 1.25, -0.02);
    arm.rotation.z = side * 0.12;
    arm.castShadow = true;
    group.add(arm);
    arms.push(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.55, 3, 6), uniform);
    leg.position.set(side * 0.16, 0.48, 0);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.34), boot);
    foot.position.set(side * 0.16, 0.12, -0.06);
    group.add(foot);
  }
  const held = new THREE.Group();
  held.position.set(0.28, 1.18, -0.34);
  group.add(held);
  applyRemoteWeapon(held, data.weapon || 'M4');
  const tagCanvas = document.createElement('canvas');
  tagCanvas.width = 256;
  tagCanvas.height = 64;
  const c = tagCanvas.getContext('2d');
  c.fillStyle = '#071016cc';
  c.fillRect(0, 0, 256, 64);
  c.fillStyle = '#fff';
  c.font = 'bold 26px Arial';
  c.textAlign = 'center';
  c.fillText((data.bot ? 'BOT · ' : '') + data.name, 128, 42, 245);
  const tex = new THREE.CanvasTexture(tagCanvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false }),
  );
  sprite.position.y = 2.35;
  sprite.scale.set(2.2, 0.55, 1);
  group.add(sprite);
  group.position.set(data.x, data.y || 0, data.z);
  group.rotation.y = data.yaw;
  scene.add(group);
  remotePlayers.set(id, {
    group,
    data: { ...data },
    target: new THREE.Vector3(data.x, 0, data.z),
    targetYaw: data.yaw || 0,
    held,
    arms,
    legs,
    baseY: 0,
    shootKick: 0,
  });
}
function applyRemoteWeapon(group, id) {
  dispose(group);
  const pistol = id === 'PISTOL',
    knife = id === 'KNIFE',
    grenade = id === 'GRENADE';
  const mat = new THREE.MeshStandardMaterial({
    color: id === 'AK47' ? 0x765234 : id === 'GRENADE' ? 0x596747 : 0x263033,
    metalness: 0.48,
    roughness: 0.62,
  });
  if (knife) {
    const h = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.055, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xb6c2c2, metalness: 0.8, roughness: 0.25 }),
    );
    h.position.z = -0.22;
    group.add(h);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.18), gunDark);
    grip.position.z = 0.08;
    group.add(grip);
  } else if (grenade) {
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), mat);
    group.add(g);
  } else {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(pistol ? 0.1 : 0.13, pistol ? 0.11 : 0.13, pistol ? 0.24 : 0.44),
      mat,
    );
    group.add(body);
    const barrel = new THREE.Mesh(
      new THREE.BoxGeometry(pistol ? 0.045 : 0.055, pistol ? 0.045 : 0.055, pistol ? 0.18 : 0.5),
      gunDark,
    );
    barrel.position.z = pistol ? -0.19 : -0.39;
    group.add(barrel);
    if (!pistol) {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.2), gunWood);
      stock.position.z = 0.28;
      group.add(stock);
    }
  }
  group.userData.weaponId = id;
}

function dispose(group) {
  group.traverse((obj) => {
    if (!obj.isSprite) obj.geometry?.dispose();
    if (obj.material && !sharedMaterials.has(obj.material)) {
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
    if (p.held.userData.weaponId !== p.data.weapon) applyRemoteWeapon(p.held, p.data.weapon || 'M4');
    const low = p.data.sliding;
    p.group.scale.y += ((low ? 0.55 : p.data.crouching ? 0.72 : 1) - p.group.scale.y) * blend;
    const gait = p.data.moving ? Math.sin(performance.now() * 0.012) * 0.66 : 0;
    for (let i = 0; i < 2; i++) {
      const swing = i === 0 ? gait : -gait;
      p.legs[i].rotation.x += ((low ? 1.14 : swing) - p.legs[i].rotation.x) * blend;
      p.arms[i].rotation.x += (0.85 - swing * 0.4 + p.shootKick - p.arms[i].rotation.x) * blend;
    }
    p.held.rotation.x = -p.shootKick;
    p.shootKick = Math.max(0, p.shootKick - dt * 4);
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
  ads = on;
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
  origin.y += p.group.scale.y * 1.35;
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
  const speed = mouseSensitivity * (ads ? 0.0011 : 0.0022);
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
      switchWeapon(e.deltaY > 0 ? 1 : -1);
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
  fireKick = melee ? 0.62 : 0.2;
  weapon.position.z = ads ? -0.4 : -0.535;
  camera.updateMatrixWorld();
  raycaster.setFromCamera({ x: 0, y: 0 }, camera);
  raycaster.far = melee ? 2.6 : 90;
  const nearest = raycaster.intersectObjects(mapMeshes, false)[0];
  const candidates = [];
  for (const [id, p] of remotePlayers) {
    if (p.data.alive && !p.data.deploying && p.data.team !== playerTeam) {
      for (const child of p.group.children) {
        if (child.isMesh) {
          child.userData.target = id;
          candidates.push(child);
        }
      }
    }
  }
  const hit = raycaster.intersectObjects(candidates, false)[0];
  const valid = hit && (!nearest || hit.distance < nearest.distance);
  const targetId = valid ? hit.object.userData.target : null;
  const end = valid ? hit.point : nearest?.point || raycaster.ray.at(raycaster.far, new THREE.Vector3());
  if (!melee) {
    makeTracer(camera.localToWorld(weapon.localToWorld(new THREE.Vector3(0, 0.02, -0.6))), end);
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
    const fov = ads ? 38 : sliding ? 86 : sprinting ? 82 : 78;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov += (fov - camera.fov) * blend;
      camera.updateProjectionMatrix();
    }
    const bob =
      player.moving && !player.y && !sliding && !ads
        ? Math.sin(performance.now() * (sprinting ? 0.017 : 0.012)) * 0.012
        : 0;
    weapon.position.x += ((ads ? 0.12 : 0.34 + side * 0.025) - weapon.position.x) * blend;
    weapon.position.y +=
      ((ads ? -0.24 : sliding ? -0.36 : sprinting ? -0.32 : -0.29) + bob - weapon.position.y) * blend;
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
  renderer.clear();
  renderer.render(scene, camera);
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
});
