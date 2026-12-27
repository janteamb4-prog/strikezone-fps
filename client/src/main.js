import * as THREE from 'three';
import { io } from 'socket.io-client';
import './style.css';

const $ = (id) => document.getElementById(id);
const socket = io({ transports: ['websocket', 'polling'], autoConnect: false });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ca9a9);
scene.fog = new THREE.FogExp2(0x9ca9a9, 0.012);
const camera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.08, 260);
camera.position.set(0, 1.7, 9);
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 1.5, powerPreference: 'high-performance' });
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
scene.add(new THREE.HemisphereLight(0xc9d8e0, 0x30332c, 1.55));
const sun = new THREE.DirectionalLight(0xffe1b1, 3.2);
sun.position.set(-24, 38, 16); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -55; sun.shadow.camera.right = 55;
sun.shadow.camera.top = 55; sun.shadow.camera.bottom = -55;
sun.shadow.bias = -0.00015; sun.shadow.normalBias = 0.03;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x91b8d2, 1.0); fill.position.set(30, 12, -25); scene.add(fill);

const mats = {
  concrete: new THREE.MeshStandardMaterial({ color: 0x777d79, roughness: .93 }),
  asphalt: new THREE.MeshStandardMaterial({ color: 0x343b3b, roughness: .98 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x59645f, roughness: .86 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x202a2c, roughness: .7, metalness: .28 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x78817e, roughness: .35, metalness: .78 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x87583a, roughness: .72, metalness: .45 }),
  crate: new THREE.MeshStandardMaterial({ color: 0x66583f, roughness: .9 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x7da0a2, roughness: .12, metalness: .3, transparent: true, opacity: .35 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xc5a04d, roughness: .8 }),
  red: new THREE.MeshStandardMaterial({ color: 0x8f3930, roughness: .7 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x315e7c, roughness: .7 })
};
const worldColliders=[];
function box(x,y,z,sx,sy,sz,mat,cast=true,receive=true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz), mat);
  m.position.set(x,y,z); m.castShadow=cast; m.receiveShadow=receive; scene.add(m);
  worldColliders.push({minX:x-sx/2,maxX:x+sx/2,minY:y-sy/2,maxY:y+sy/2,minZ:z-sz/2,maxZ:z+sz/2,mesh:m});
  return m;
}
function cylinder(x,y,z,r1,r2,h,mat,segments=12) {
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),mat);
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;
}
function createDepot() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180,180), mats.asphalt);
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  // Perimeter walls and industrial warehouse structures.
  box(0,3,-42,88,6,2,mats.wall);box(0,3,42,88,6,2,mats.wall);
  box(-44,3,0,2,6,84,mats.wall);box(44,3,0,2,6,84,mats.wall);
  // Warehouse shell with open front and roof girders.
  box(-19,5,-22,34,10,1.2,mats.dark);box(-36,5,-8,1.2,10,28,mats.dark);
  box(-19,10,-8,34,1,28,mats.dark);
  for(let x=-33;x<=-5;x+=7){box(x,5,-7,.35,10,.35,mats.metal);box(x,9.7,-20,.25,.35,25,mats.rust);}
  // Corrugated-looking wall ribs and loading bay.
  for(let z=-34;z<=-10;z+=2.2)box(-2,5,z,.12,9,.12,mats.metal,false);
  box(-18,2.3,-7,10,4.6,.35,mats.dark);
  box(-18,4.8,-6.7,10,.35,.35,mats.yellow);
  // Concrete barriers, container cover, stacked crates.
  for(let i=0;i<4;i++){box(12+i*3,1.2,-24,2.8,2.4,2.4,mats.rust);box(12+i*3,2.45,-24,2.8,.12,2.4,mats.metal);}
  for(const [x,z] of [[-10,12],[9,8],[26,-8],[-27,18],[25,25],[-3,-31]]) {
    box(x,.9,z,3.2,1.8,3,mats.crate);
    box(x,.92,z,3.28,.12,3.08,mats.rust);
    for(let k=-1;k<=1;k++)box(x+k*1.05,.95,z, .08,1.7,3.1,mats.dark,false);
  }
  // Shipping containers with corner castings and doors.
  function container(x,z,mat) {
    box(x,1.5,z,11,3,3.2,mat);
    for(let i=-5;i<=5;i+=.7)box(x+i,1.5,z+1.62,.055,2.85,.08,mats.metal,false);
    for(const dx of [-5.35,5.35])for(const dz of [-1.5,1.5])box(x+dx,1.5,z+dz,.18,3.15,.18,mats.metal);
    box(x,3.06,z,11.1,.1,3.3,mats.dark);
  }
  container(22,-27,mats.blue);container(27,16,mats.red);container(-26,30,mats.rust);
  // Pipes, cable drums, vents, lamps and utility poles.
  for(let i=0;i<3;i++){cylinder(5+i*2,2,-13,.42,.42,5,mats.metal,16).rotation.z=Math.PI/2;}
  for(const [x,z] of [[-39,-31],[39,-30],[-39,32],[39,32]]) {
    cylinder(x,5,z,.12,.12,10,mats.dark);
    box(x,9.6,z,.9,.18,.9,mats.yellow);
    const lamp=new THREE.PointLight(0xffd29a,2,13);lamp.position.set(x,9,z);scene.add(lamp);
  }
  // Barrels and sandbags.
  for(const [x,z] of [[-5,24],[2,24],[34,0],[-34,-2]]) {
    cylinder(x,.65,z,.48,.48,1.3,mats.red,16);
    cylinder(x,1.32,z,.48,.48,.08,mats.metal,16);
  }
  for(let i=0;i<7;i++){const b=box(15+i*1.1,.42,3,1.15,.8,1.0,mats.yellow);b.rotation.y=(i%2)*.1;}
  // Painted lane lines.
  const lineMat=new THREE.MeshStandardMaterial({color:0xb7a36c,roughness:.9});
  for(let z=-37;z<38;z+=5)box(0,.012,z,.13,.02,1.8,lineMat,false,false);
  // Rubble/debris, rocks and industrial clutter.
  for(let i=0;i<70;i++){
    const x=(Math.sin(i*71.2)*.5+.5)*78-39,z=(Math.sin(i*19.7)*.5+.5)*76-38;
    if(Math.abs(x)<5&&Math.abs(z)<5)continue;
    const r=.12+(i%5)*.055;
    const m=new THREE.Mesh(new THREE.DodecahedronGeometry(r,0),i%3?mats.concrete:mats.rust);
    m.position.set(x,r*.6,z);m.rotation.set(i*.3,i*.7,i*.2);m.castShadow=true;m.receiveShadow=true;scene.add(m);
  }
  // Roadside light poles and overhead cross braces.
  for(const x of [-42,42])for(const z of [-20,0,20]){
    cylinder(x,4,z,.12,.16,8,mats.dark);
    const arm=box(x+(x<0?1.5:-1.5),7.7,z,3,.12,.12,mats.metal);arm.rotation.z=.08;
  }
}
createDepot();
scene.add(camera); // Camera-attached weapon is now part of the rendered scene.

// Camera-attached procedural weapon models. These are low-poly silhouettes; add camera to scene to render them.
const weapon = new THREE.Group(); camera.add(weapon); weapon.position.set(.34,-.29,-.58);
const gunMat=new THREE.MeshStandardMaterial({color:0x242b2a,metalness:.72,roughness:.38});
const gunDark=new THREE.MeshStandardMaterial({color:0x101718,metalness:.35,roughness:.65});
const gunWood=new THREE.MeshStandardMaterial({color:0x65452c,roughness:.78});
const weaponCatalog={
 M4:{slot:'primary',label:'M4 CARBINE',mag:30,reserve:120,rate:.105,damage:34,color:0x293333,kind:'rifle'},
 AK47:{slot:'primary',label:'AK-47',mag:30,reserve:120,rate:.13,damage:38,color:0x4a3828,kind:'rifle'},
 MP5:{slot:'primary',label:'MP5 SMG',mag:30,reserve:150,rate:.075,damage:25,color:0x303b3c,kind:'smg'},
 SCAR:{slot:'primary',label:'SCAR-H',mag:20,reserve:100,rate:.16,damage:48,color:0x454d43,kind:'rifle'},
 M249:{slot:'primary',label:'M249 LMG',mag:60,reserve:180,rate:.09,damage:28,color:0x343b34,kind:'lmg'},
 M1014:{slot:'primary',label:'M1014 SHOTGUN',mag:8,reserve:48,rate:.65,damage:75,color:0x423c32,kind:'shotgun'},
 M24:{slot:'primary',label:'M24 MARKSMAN',mag:5,reserve:40,rate:.85,damage:90,color:0x4a4438,kind:'sniper'},
 PISTOL:{slot:'secondary',label:'P226 PISTOL',mag:15,reserve:60,rate:.22,damage:24,color:0x343a3c,kind:'pistol'},
 KNIFE:{slot:'melee',label:'COMBAT KNIFE',mag:0,reserve:0,rate:.45,damage:60,color:0x6d7778,kind:'knife'},
 GRENADE:{slot:'grenade',label:'FRAG GRENADE',mag:1,reserve:2,rate:.8,damage:90,color:0x4d5940,kind:'grenade'}
};
let loadout={primary:'M4',secondary:'PISTOL',melee:'KNIFE',grenade:'GRENADE'};
let activeWeapon='M4',weaponAmmo={},ads=false,mouseSensitivity=1.0;
let keybinds={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',sprint:'ShiftLeft',reload:'KeyR',interact:'KeyE'};
function gunBox(parent,x,y,z,sx,sy,sz,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function buildWeapon(id){
 weapon.clear(); const d=weaponCatalog[id]||weaponCatalog.M4; const bodyMat=new THREE.MeshStandardMaterial({color:d.color,metalness:.55,roughness:.48});
 if(d.kind==='knife'){
  gunBox(weapon,0,-.04,-.08,.08,.09,.34,gunDark);gunBox(weapon,0,.02,-.36,.035,.035,.42,gunMat);gunBox(weapon,0,.02,-.62,.11,.018,.16,mats.metal);
 } else if(d.kind==='grenade'){
  const g=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.28,12),new THREE.MeshStandardMaterial({color:0x536044,roughness:.85}));g.rotation.x=Math.PI/2;g.position.set(0,0,-.28);weapon.add(g);gunBox(weapon,.1,.05,-.25,.04,.16,.08,gunMat);
 } else if(d.kind==='pistol'){
  gunBox(weapon,0,0,-.12,.13,.12,.34,bodyMat);gunBox(weapon,0,-.13,-.02,.12,.22,.12,gunDark);gunBox(weapon,0,.04,-.36,.06,.06,.18,gunDark);
 } else {
  const barrel=d.kind==='shotgun'?.76:d.kind==='sniper'?.92:.62;
  gunBox(weapon,0,0,0,.17,.17,.42,bodyMat);gunBox(weapon,0,-.14,.06,.13,.25,.16,gunDark);
  gunBox(weapon,0,.02,-.28,.12,.11,barrel,gunDark);gunBox(weapon,0,.02,-.28-barrel/2,.055,.055,.22,gunMat);
  gunBox(weapon,0,.14,-.12,.11,.035,.18,gunDark);gunBox(weapon,0,.19,-.12,.13,.025,.2,mats.metal);
  gunBox(weapon,0,-.18,-.05,.12,.18,.13,d.kind==='rifle'&&id==='AK47'?gunWood:gunDark);
  if(d.kind==='lmg')gunBox(weapon,0,-.28,-.16,.1,.24,.12,gunMat);
  if(d.kind==='shotgun')gunBox(weapon,0,-.1,-.3,.12,.12,.45,gunWood);
 }
 const muzzleFlash=new THREE.PointLight(0xffb66a,0,5);muzzleFlash.position.set(0,.02,-.72);weapon.add(muzzleFlash);
 const flashMesh=new THREE.Mesh(new THREE.ConeGeometry(.11,.34,8),new THREE.MeshBasicMaterial({color:0xffd18a,transparent:true,opacity:.9}));flashMesh.rotation.x=-Math.PI/2;flashMesh.position.set(0,.02,-.83);flashMesh.visible=false;weapon.add(flashMesh);
 weapon.userData.muzzleFlash=muzzleFlash;weapon.userData.flashMesh=flashMesh;
 $('weapon-label') && ($('weapon-label').textContent=d.label);
}
function weaponOrder(){return [loadout.primary,loadout.secondary,loadout.melee,loadout.grenade].filter(Boolean);}
function switchWeapon(step){const order=weaponOrder();let i=order.indexOf(activeWeapon);i=(i+step+order.length)%order.length;activeWeapon=order[i];buildWeapon(activeWeapon);const d=weaponCatalog[activeWeapon];ammo=weaponAmmo[activeWeapon]??d.mag;reserve=d.reserve;reloading=false;updateHud();}
function setLoadout(){loadout.primary=$('loadout-primary').value;loadout.secondary=$('loadout-secondary').value;loadout.melee='KNIFE';loadout.grenade='GRENADE';activeWeapon=loadout.primary;weaponAmmo={};for(const id of weaponOrder())weaponAmmo[id]=weaponCatalog[id].mag;buildWeapon(activeWeapon);}
function getWeapon(){return weaponCatalog[activeWeapon]||weaponCatalog.M4;}
buildWeapon(activeWeapon);
const muzzleFlashProxy={get intensity(){return weapon.userData.muzzleFlash?.intensity||0},set intensity(v){if(weapon.userData.muzzleFlash)weapon.userData.muzzleFlash.intensity=v;}};
const flashMeshProxy={set visible(v){if(weapon.userData.flashMesh)weapon.userData.flashMesh.visible=v;}};
const raycaster=new THREE.Raycaster();
const clock=new THREE.Clock();
const keys={};
let joined=false,paused=false,playerId=null,playerTeam='blue',health=100,ammo=30,reserve=120,reloading=false,selectedRoomId='PUBLIC';
let networkSendTimer=0, minimapTimer=0,crouching=false,slidingUntil=0,movingNow=false,fireKick=0;
let yaw=0,pitch=0,velocityY=0,onGround=true,fireCooldown=0,damageCooldown=0,matchSeconds=300;
const player={x:0,z:8};
const remotePlayers=new Map();
const playerGeometry=new THREE.CapsuleGeometry(.42,1.0,4,8);
const enemyMat=new THREE.MeshStandardMaterial({color:0x9d4940,roughness:.8});
const friendMat=new THREE.MeshStandardMaterial({color:0x477d9c,roughness:.8});
function makeRemote(id,data){
  const group=new THREE.Group();
  const enemy=data.team!==playerTeam;const uniform=new THREE.MeshStandardMaterial({color:data.team==='red'?0x493b36:0x344b55,roughness:.92,emissive:enemy?0x8b0808:0x000000,emissiveIntensity:enemy?.72:0});
  const vest=new THREE.MeshStandardMaterial({color:data.team==='red'?0x282b2b:0x202a2d,roughness:.88,emissive:enemy?0x6e0000:0,emissiveIntensity:enemy?.55:0});
  const skin=new THREE.MeshStandardMaterial({color:0xb98e70,roughness:.92});
  const boot=new THREE.MeshStandardMaterial({color:0x171b1b,roughness:.95});
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.62,4,8),uniform);torso.position.y=1.23;torso.castShadow=true;group.add(torso);
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.48,.48,.22),vest);plate.position.set(0,1.28,-.02);plate.castShadow=true;group.add(plate);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.22,14,12),skin);head.position.y=1.83;head.castShadow=true;group.add(head);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.235,12,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x303a35,roughness:.9}));helmet.position.y=1.94;group.add(helmet);
  for(const side of [-1,1]){
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,3,6),uniform);arm.position.set(side*.43,1.25,-.02);arm.rotation.z=side*.12;arm.castShadow=true;group.add(arm);
    const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.55,3,6),uniform);leg.position.set(side*.16,.48,0);leg.castShadow=true;group.add(leg);
    const foot=new THREE.Mesh(new THREE.BoxGeometry(.22,.12,.34),boot);foot.position.set(side*.16,.12,-.06);group.add(foot);
  }
  const held=new THREE.Group();held.position.set(.28,1.18,-.34);group.add(held);
  applyRemoteWeapon(held,data.weapon||'M4');
  const arms=[];for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,3,6),uniform);arm.position.set(side*.43,1.25,-.02);arm.castShadow=true;group.add(arm);arms.push(arm)}
  const legs=[];for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.55,3,6),uniform);leg.position.set(side*.16,.48,0);leg.castShadow=true;group.add(leg);legs.push(leg)}
  const tagCanvas=document.createElement('canvas');tagCanvas.width=256;tagCanvas.height=64;
  const c=tagCanvas.getContext('2d');c.fillStyle='#071016cc';c.fillRect(0,0,256,64);c.fillStyle='#fff';c.font='bold 26px Arial';c.textAlign='center';c.fillText((data.name||'OPERATOR').slice(0,16),128,42);
  const tex=new THREE.CanvasTexture(tagCanvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));sprite.position.y=2.35;sprite.scale.set(2.2,.55,1);group.add(sprite);
  scene.add(group);remotePlayers.set(id,{group,data:{...data},target:new THREE.Vector3(data.x,0,data.z),targetYaw:data.yaw||0,held,arms,legs,baseY:0,shootKick:0});
}
function applyRemoteWeapon(group,id){group.clear();const pistol=id==='PISTOL',knife=id==='KNIFE',grenade=id==='GRENADE';const mat=new THREE.MeshStandardMaterial({color:id==='AK47'?0x765234:id==='GRENADE'?0x596747:0x263033,metalness:.48,roughness:.62});if(knife){const h=new THREE.Mesh(new THREE.BoxGeometry(.045,.055,.42),new THREE.MeshStandardMaterial({color:0xb6c2c2,metalness:.8,roughness:.25}));h.position.z=-.22;group.add(h);const grip=new THREE.Mesh(new THREE.BoxGeometry(.08,.08,.18),gunDark);grip.position.z=.08;group.add(grip)}else if(grenade){const g=new THREE.Mesh(new THREE.SphereGeometry(.105,10,8),mat);group.add(g)}else{const body=new THREE.Mesh(new THREE.BoxGeometry(pistol?.10:.13,pistol?.11:.13,pistol?.24:.44),mat);group.add(body);const barrel=new THREE.Mesh(new THREE.BoxGeometry(pistol?.045:.055,pistol?.045:.055,pistol?.18:.5),gunDark);barrel.position.z=pistol?-.19:-.39;group.add(barrel);if(!pistol){const stock=new THREE.Mesh(new THREE.BoxGeometry(.12,.16,.2),gunWood);stock.position.z=.28;group.add(stock)}}group.userData.weaponId=id}
function removeRemote(id){const p=remotePlayers.get(id);if(p){scene.remove(p.group);remotePlayers.delete(id);}}
function updateRemotes(dt){for(const p of remotePlayers.values()){p.group.position.lerp(p.target,Math.min(1,dt*12));p.group.rotation.y=THREE.MathUtils.lerp(p.group.rotation.y,p.targetYaw,dt*8);if(p.held.userData.weaponId!==p.data.weapon)applyRemoteWeapon(p.held,p.data.weapon||'M4');p.held.scale.setScalar(p.data.weapon==='PISTOL'?.72:p.data.weapon==='KNIFE'?.65:1);p.held.visible=p.data.alive!==false;p.group.position.y=THREE.MathUtils.lerp(p.group.position.y,p.data.crouching?-.48:0,dt*10);const phase=performance.now()*.012;if(p.data.moving){p.legs[0].rotation.x=Math.sin(phase)*.65;p.legs[1].rotation.x=-Math.sin(phase)*.65;p.arms[0].rotation.x=-Math.sin(phase)*.25;p.arms[1].rotation.x=Math.sin(phase)*.25}else{for(const limb of [...p.legs,...p.arms])limb.rotation.x=THREE.MathUtils.lerp(limb.rotation.x,0,dt*8)}p.held.rotation.x=p.data.weapon==='KNIFE'?-.35-(p.shootKick||0):-(p.shootKick||0);p.shootKick=Math.max(0,(p.shootKick||0)-dt*5);}}
function showMessage(t){$('center-message').textContent=t;setTimeout(()=>{if($('center-message').textContent===t)$('center-message').textContent=''},1500);}
function addFeed(text){const el=document.createElement('div');el.className='feed-item';el.textContent=text;$('killfeed').prepend(el);while($('killfeed').children.length>4)$('killfeed').lastChild.remove();setTimeout(()=>el.remove(),5000);}
function updateHud(){ $('health-fill').style.width=health+'%';$('health-text').textContent=health;$('ammo').textContent=ammo;if($('reserve-ammo'))$('reserve-ammo').textContent=reserve;if($('weapon-label'))$('weapon-label').textContent=getWeapon().label;}
function spawnPlayer(){player.x=playerTeam==='blue'?-31:31;player.z=0;camera.position.set(player.x,1.7,player.z);health=100;ammo=weaponCatalog[activeWeapon].mag;reserve=weaponCatalog[activeWeapon].reserve;weaponAmmo[activeWeapon]=ammo;updateHud();}
function renderRoomList(rooms){const list=$('room-list');if(!list)return;list.innerHTML='';if(!rooms?.length){list.innerHTML='<div class="room-empty">No open lobbies. Create one to get started.</div>';return;}for(const room of rooms){const row=document.createElement('div');row.className='room-row';const info=document.createElement('div');info.className='room-info';const title=document.createElement('b');title.textContent=room.name;const meta=document.createElement('small');meta.textContent=`CODE ${room.id} · HOST ${room.host} · ${room.players}/${room.maxPlayers} PLAYERS`;info.append(title,meta);const button=document.createElement('button');button.textContent=room.id===selectedRoomId?'SELECTED':'JOIN';button.disabled=room.id===selectedRoomId;button.addEventListener('click',()=>{selectedRoomId=room.id;$('selected-room').textContent=`SELECTED: ${room.name} · CODE ${room.id} — PRESS JOIN SQUAD`;$('join-btn').textContent='JOIN SQUAD →';renderRoomList(rooms)});row.append(info,button);list.append(row)}}
$('refresh-rooms')?.addEventListener('click',()=>{if(!socket.connected)socket.connect();socket.emit('listRooms');$('lobby-status').textContent='REFRESHING LOBBIES…'});
$('create-room')?.addEventListener('click',()=>{const name=$('new-room-name').value.trim()||'Custom Lobby';if(!socket.connected)socket.connect();socket.emit('createRoom',{name});$('lobby-status').textContent='CREATING LOBBY…'});
function connectGame(){
  if(joined)return;
  setLoadout();
  const name=$('callsign').value.trim().toUpperCase()||'ROOKIE';
  $('player-name').textContent=name;
  $('lobby-status').textContent='CONNECTING TO SERVER…';
  socket.connect();
  socket.emit('join',{name,roomId:selectedRoomId});
}
socket.on('connect',()=>{$('connection').textContent='ONLINE';$('lobby-status').textContent='SERVER CONNECTED';socket.emit('listRooms');});
socket.on('roomList',rooms=>renderRoomList(rooms));
socket.on('roomCreated',data=>{selectedRoomId=data.id;$('selected-room').textContent=`SELECTED: ${data.name} · CODE ${data.id}`;connectGame();});
socket.on('roomError',data=>{$('lobby-status').textContent=data.message||'LOBBY ERROR';$('join-btn').disabled=false;});
socket.on('lobbyDeleted',data=>{joined=false;playerId=null;selectedRoomId='PUBLIC';for(const id of [...remotePlayers.keys()])removeRemote(id);$('hud').classList.add('hidden');$('lobby').classList.remove('hidden');$('join-btn').textContent='JOIN SQUAD →';$('join-btn').disabled=false;$('lobby-status').textContent='LOBBY DELETED — CHOOSE ANOTHER LOBBY';$('selected-room').textContent='SELECT A LOBBY TO JOIN · PUBLIC IS THE DEFAULT';$('host-controls')?.remove();socket.emit('listRooms');});
socket.on('joined',data=>{playerId=data.id;playerTeam=data.team;if(data.isHost)showHostControls();else $('host-controls')?.remove();$('lobby-status').textContent=`CONNECTED · ${data.roomName||'LOBBY'} · CODE ${data.roomId||'PUBLIC'}`;$('selected-room').textContent=`JOINED: ${data.roomName||'LOBBY'} · CODE ${data.roomId||'PUBLIC'}`;$('join-btn').textContent='NOT READY · CLICK TO READY';$('join-btn').classList.remove('is-ready');$('join-btn').classList.add('is-not-ready');$('join-btn').disabled=false;showMessage('SQUAD LOBBY — READY UP');});
socket.on('state',state=>{if(state.hostId===playerId) { if(!$('host-controls')) showHostControls(); } else $('host-controls')?.remove(); const mine=state.players?.[playerId]; if(mine){$('join-btn').textContent=mine.ready?'READY ✓ · CLICK TO UNREADY':'NOT READY · CLICK TO READY';$('join-btn').classList.toggle('is-ready',!!mine.ready);$('join-btn').classList.toggle('is-not-ready',!mine.ready);$('join-btn').disabled=state.phase!=='waiting';} updateHostControls(state);if(state.phase==='waiting')$('lobby-status').textContent=`WAITING ROOM · ${state.readyCount}/${state.playerCount} READY · NEED 2+ PLAYERS`;if(state.phase==='starting')$('lobby-status').textContent='MATCH STARTING…';});
socket.on('lobbyCountdown',d=>showMessage(`MATCH STARTS IN ${d.seconds}`));
socket.on('matchStarted',()=>{joined=true;spawnPlayer();$('lobby').classList.add('hidden');$('hud').classList.remove('hidden');$('boot').classList.add('hidden');document.body.requestPointerLock?.();showMessage('DEPLOYED — '+playerTeam.toUpperCase()+' TEAM');});
socket.on('connect_error',()=>{$('lobby-status').textContent='SERVER CONNECTION FAILED';});
socket.on('disconnect',()=>{$('connection').textContent='DISCONNECTED';if(joined)showMessage('CONNECTION LOST');});
socket.on('state',state=>{
  $('blue-score').textContent=state.scores.blue;$('red-score').textContent=state.scores.red;
  for(const [id,p] of Object.entries(state.players)){
    if(id===playerId)continue;
    if(!remotePlayers.has(id))makeRemote(id,p);
    const rp=remotePlayers.get(id);rp.data=p;rp.target.set(p.x,0,p.z);rp.targetYaw=p.yaw||0;
  }
  for(const id of [...remotePlayers.keys()])if(!state.players[id])removeRemote(id);
});
socket.on('hostAssigned',()=>{showHostControls();showMessage('YOU ARE THE LOBBY HOST')});
socket.on('hostError',d=>showMessage(d.message||'HOST ACTION FAILED'));
socket.on('kicked',d=>{showMessage(d.reason||'REMOVED BY HOST');socket.disconnect();playerId=null;$('join-btn').textContent='JOIN SQUAD';$('join-btn').disabled=false});
socket.on('shotFired',d=>{if(d.id===playerId)return;const p=remotePlayers.get(d.id);if(p){p.shootKick=.22;p.held.rotation.x=-.22;p.arms.forEach((a,i)=>{a.rotation.x=-.45+(i*.08)});setTimeout(()=>p.arms.forEach(a=>a.rotation.x=0),130)}});
socket.on('playerLeft',id=>removeRemote(id));
socket.on('hit',data=>{const h=$('hit-marker');h.classList.remove('hidden');setTimeout(()=>h.classList.add('hidden'),130);if(data.killed)addFeed('TARGET ELIMINATED');});
socket.on('damage',data=>{health=Math.max(0,data.health??health-data.amount);updateHud();$('damage-vignette').classList.add('active');$('damage-direction').textContent='INCOMING FIRE';$('damage-direction').classList.add('active');setTimeout(()=>$('damage-vignette').classList.remove('active'),420);setTimeout(()=>$('damage-direction').classList.remove('active'),650);});
socket.on('death',data=>{$('death').classList.remove('hidden');$('death').querySelector('small').textContent='RESPAWNING IN 10';let left=10;const timer=setInterval(()=>{left--;if(left>0)$('death').querySelector('small').textContent=`RESPAWNING IN ${left}`;else{clearInterval(timer);$('death').classList.add('hidden')}},1000);});
socket.on('respawned',d=>{player.x=d.x;player.z=d.z;health=100;camera.position.set(player.x,1.7,player.z);updateHud();$('death').classList.add('hidden');showMessage('BACK IN ACTION');});
socket.on('kill',data=>addFeed(`${data.killer}  ▸  ${data.victim}`));
socket.on('roundEnd',data=>showMessage('ROUND COMPLETE — '+data.winner.toUpperCase()+' WINS'));
socket.on('roundClock',t=>{matchSeconds=t;$('match-clock').textContent=`${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;});

function showHostControls(){let panel=$('host-controls');if(!panel){panel=document.createElement('div');panel.id='host-controls';panel.className='host-controls';$('lobby').querySelector('.lobby-card').appendChild(panel)}panel.innerHTML='<div class="host-heading">HOST CONTROLS</div><div class="host-actions"><button id="host-start">START MATCH FOR EVERYONE (2+)</button><button id="host-delete" class="host-delete">DELETE LOBBY</button></div><div id="host-roster" class="host-roster"></div>';panel.querySelector('#host-start').addEventListener('click',()=>socket.emit('hostStart'));panel.querySelector('#host-delete').addEventListener('click',()=>{if(confirm('Delete this lobby and return everyone in it to the lobby browser?'))socket.emit('deleteRoom')});}
function updateHostControls(state){const panel=$('host-controls');if(!panel||!state)return;const roster=panel.querySelector('#host-roster');if(!roster)return;const signature=JSON.stringify([state.phase,state.playerCount,Object.entries(state.players||{}).map(([id,p])=>[id,p.name,p.ready])]);if(panel.dataset.signature===signature)return;panel.dataset.signature=signature;roster.innerHTML='';for(const [id,p] of Object.entries(state.players||{})){if(id===playerId)continue;const row=document.createElement('div');row.className='host-player';const label=document.createElement('span');label.textContent=`${p.name} · ${p.ready?'READY ✓':'NOT READY'}`;row.classList.add(p.ready?'player-ready':'player-not-ready');row.appendChild(label);if(!p.ready&&state.phase==='waiting'){const b=document.createElement('button');b.textContent='KICK';b.addEventListener('click',()=>socket.emit('kickUnready',id));row.appendChild(b)}roster.appendChild(row)}const start=panel.querySelector('#host-start');if(start)start.disabled=state.playerCount<2||state.phase!=='waiting';const del=panel.querySelector('#host-delete');if(del)del.disabled=state.phase!=='waiting'||state.roomId==='PUBLIC';}
$('join-btn').addEventListener('click',()=>{if(!playerId){connectGame();$('join-btn').disabled=true;$('lobby-status').textContent='CONNECTING…'}else socket.emit('ready')});
document.addEventListener('wheel',e=>{if(joined&&document.pointerLockElement===document.body){e.preventDefault();switchWeapon(e.deltaY>0?1:-1)}},{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
$('resume-btn').addEventListener('click',()=>{paused=false;$('pause').classList.add('hidden');document.body.requestPointerLock?.();});
$('leave-btn').addEventListener('click',()=>{document.exitPointerLock?.();socket.disconnect();joined=false;paused=false;$('pause').classList.add('hidden');$('hud').classList.add('hidden');$('lobby').classList.remove('hidden');});
document.addEventListener('pointerlockchange',()=>{if(joined&&document.pointerLockElement!==document.body&&!paused){paused=true;$('pause').classList.remove('hidden');}});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Escape'&&joined&&!paused){paused=true;$('pause').classList.remove('hidden');}if(e.code===keybinds.reload)reload();if(e.code==='Digit1')switchWeapon(-1);if(e.code==='Digit2')switchWeapon(1);if(e.code==='KeyG')throwGrenade();if(e.code==='ControlLeft'||e.code==='KeyC')crouching=true;if(e.code==='ShiftLeft'&&joined&&movingNow)startSlide();});
document.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ControlLeft'||e.code==='KeyC')crouching=false;});
document.addEventListener('mousemove',e=>{if(!joined||paused||document.pointerLockElement!==document.body)return;yaw-=e.movementX*.0022*mouseSensitivity;pitch-=e.movementY*.0022*mouseSensitivity;pitch=THREE.MathUtils.clamp(pitch,-1.35,1.35);});
document.addEventListener('mousedown',e=>{if(!joined||paused||document.pointerLockElement!==document.body)return;if(e.button===0)fire();if(e.button===2){ads=true;camera.fov=38;camera.updateProjectionMatrix();weapon.position.set(.12,-.24,-.43);$('crosshair')?.classList.add('ads');$('scope-overlay')?.classList.remove('hidden');}});
document.addEventListener('mouseup',e=>{if(e.button===2){ads=false;camera.fov=78;camera.updateProjectionMatrix();weapon.position.set(.34,-.29,-.58);$('crosshair')?.classList.remove('ads');$('scope-overlay')?.classList.add('hidden');}});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('wheel',e=>{if(joined&&!paused){switchWeapon(e.deltaY>0?1:-1);e.preventDefault();}},{passive:false});
$('mouse-sensitivity').addEventListener('input',e=>{mouseSensitivity=Number(e.target.value);$('sensitivity-value').textContent=mouseSensitivity.toFixed(1);});
$('settings-open').addEventListener('click',()=> $('settings-panel').classList.toggle('hidden'));
$('settings-close').addEventListener('click',()=> $('settings-panel').classList.add('hidden'));
$('bind-reload').addEventListener('change',e=>{const code=e.target.value.trim();if(code)keybinds.reload=code;});
$('bind-jump').addEventListener('change',e=>{const code=e.target.value.trim();if(code)keybinds.jump=code;});
$('bind-sprint').addEventListener('change',e=>{const code=e.target.value.trim();if(code)keybinds.sprint=code;});
$('join-btn').addEventListener('click',()=>{ $('settings-panel').classList.add('hidden'); });
function reload(){const d=getWeapon();if(d.mag===0||reloading||ammo>=d.mag||reserve<=0)return;reloading=true;showMessage('RELOADING');setTimeout(()=>{const n=Math.min(d.mag-ammo,reserve);ammo+=n;reserve-=n;weaponAmmo[activeWeapon]=ammo;reloading=false;updateHud();},d.kind==='sniper'?1900:1350);}
function makeTracer(start,end,color=0xffd18a){const points=[start.clone(),end.clone()];const geo=new THREE.BufferGeometry().setFromPoints(points);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:.9}));scene.add(line);setTimeout(()=>{scene.remove(line);geo.dispose();},100);}
function fire(){
 const d=getWeapon();if(fireCooldown>0||ammo<=0||reloading)return;
 fireCooldown=d.rate;
 if(d.kind==='grenade'){throwGrenade();return;}
 ammo--;weaponAmmo[activeWeapon]=ammo;updateHud();
 fireKick=.22;weapon.position.z=ads?-.40:-.535;weapon.rotation.x=-.16;
 if(d.kind==='knife'){showMessage('MELEE SWING');return;}
 muzzleFlashProxy.intensity=5;flashMeshProxy.visible=true;setTimeout(()=>{muzzleFlashProxy.intensity=0;flashMeshProxy.visible=false},48);
 // Raycast against map geometry first, then player hitboxes: walls and props block shots.
 raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
 const worldHits=raycaster.intersectObjects(scene.children.filter(o=>o.isMesh&&!o.parent?.isRemote),true).filter(h=>h.object!==renderer.domElement);
 const candidates=[];for(const [id,p] of remotePlayers){if(p.data.team!==playerTeam)candidates.push(...p.group.children);}
 const playerHits=raycaster.intersectObjects(candidates,true);
 const nearestWorld=worldHits.find(h=>h.object!==weapon&&h.distance<100);
 const targetHit=playerHits.find(h=>h.distance<100);
 const targetBeforeCover=targetHit&&(!nearestWorld||targetHit.distance<nearestWorld.distance);
 const end=targetBeforeCover?targetHit.point:(nearestWorld?nearestWorld.point:raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(90)));
 makeTracer(raycaster.ray.origin,end,targetBeforeCover?0xffe0a0:0xffd18a);
 // Visible impact indicator briefly marks the predicted bullet impact point.
 const impact=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),new THREE.MeshBasicMaterial({color:targetBeforeCover?0xff6355:0xffd18a}));impact.position.copy(end);scene.add(impact);setTimeout(()=>scene.remove(impact),240);
 let targetId=null;
 if(targetBeforeCover){for(const [id,p] of remotePlayers){if(p.group===targetHit.object.parent||p.group.children.includes(targetHit.object)||p.group.getObjectById(targetHit.object.id)){targetId=id;break;}}}
 socket.emit('shoot',{origin:{x:camera.position.x,y:camera.position.y,z:camera.position.z},direction:{x:raycaster.ray.direction.x,y:raycaster.ray.direction.y,z:raycaster.ray.direction.z},targetId});
}
function throwGrenade(){if(activeWeapon!=='GRENADE'){const order=weaponOrder();const gi=order.indexOf('GRENADE');if(gi>=0){activeWeapon='GRENADE';buildWeapon(activeWeapon);ammo=weaponCatalog.GRENADE.mag;updateHud()}return}if(!joined||ammo<=0)return;ammo=0;updateHud();raycaster.setFromCamera(new THREE.Vector2(0,0),camera);socket.emit('throwGrenade',{origin:{x:camera.position.x,y:camera.position.y,z:camera.position.z},direction:{x:raycaster.ray.direction.x,y:raycaster.ray.direction.y,z:raycaster.ray.direction.z}});showMessage('GRENADE OUT');}
socket.on('grenadeThrown',g=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),new THREE.MeshStandardMaterial({color:0x536044,metalness:.25,roughness:.8}));mesh.position.set(g.from.x,g.from.y,g.from.z);scene.add(mesh);const start=performance.now();const tick=()=>{const t=Math.min(1,(performance.now()-start)/1500);mesh.position.set(THREE.MathUtils.lerp(g.from.x,g.to.x,t),THREE.MathUtils.lerp(g.from.y,g.to.y,t)+Math.sin(t*Math.PI)*1.7,THREE.MathUtils.lerp(g.from.z,g.to.z,t));if(t<1)requestAnimationFrame(tick);else setTimeout(()=>scene.remove(mesh),1500)};tick();});
socket.on('grenadeExplode',g=>{const pos=new THREE.Vector3(g.position.x,g.position.y,g.position.z);const flash=new THREE.PointLight(0xffa34d,18,14);flash.position.copy(pos);scene.add(flash);const ring=new THREE.Mesh(new THREE.SphereGeometry(.7,16,12),new THREE.MeshBasicMaterial({color:0xff9c43,transparent:true,opacity:.7}));ring.position.copy(pos);scene.add(ring);const start=performance.now();const grow=()=>{const t=(performance.now()-start)/550;ring.scale.setScalar(1+t*9);ring.material.opacity=Math.max(0,.7*(1-t));flash.intensity=18*(1-t);if(t<1)requestAnimationFrame(grow);else{scene.remove(ring);scene.remove(flash)}};grow();});
function startSlide(){if(!joined||crouching)return;slidingUntil=performance.now()+650;showMessage('SLIDE');}
function drawMinimap(){
 const c=$('minimap').getContext('2d');c.clearRect(0,0,180,180);c.fillStyle='#0a1a20';c.fillRect(0,0,180,180);
 c.strokeStyle='#657a75';c.lineWidth=3;c.strokeRect(14,14,152,152);c.fillStyle='#4a5751';c.fillRect(43,27,50,48);c.fillRect(105,112,42,32);
 const px=90+player.x*1.55,pz=90+player.z*1.55;c.fillStyle='#75c6e8';c.beginPath();c.arc(px,pz,5,0,Math.PI*2);c.fill();
 for(const p of remotePlayers.values()){c.fillStyle=p.data.team==='red'?'#e36e5f':'#75c6e8';c.beginPath();c.arc(90+p.target.x*1.55,90+p.target.z*1.55,4,0,Math.PI*2);c.fill();}
}

function blockedAt(x,z){
 const radius=.42, bodyMin=0,bodyMax=1.85;
 for(const c of worldColliders){if(c.maxY<bodyMin||c.minY>bodyMax)continue;if(x+radius>c.minX&&x-radius<c.maxX&&z+radius>c.minZ&&z-radius<c.maxZ)return true;}
 return false;
}
function moveWithCollision(dx,dz){
 const nx=THREE.MathUtils.clamp(player.x+dx,-41.2,41.2),nz=THREE.MathUtils.clamp(player.z+dz,-39.2,39.2);
 if(!blockedAt(nx,player.z))player.x=nx;
 if(!blockedAt(player.x,nz))player.z=nz;
}

function animate(){
 requestAnimationFrame(animate);
 // Do not render the 3D scene while the player is still in the lobby.
 if(!joined)return;
 const dt=Math.min(clock.getDelta(),.04);
 if(!paused&&health>0){
  fireCooldown=Math.max(0,fireCooldown-dt);damageCooldown=Math.max(0,damageCooldown-dt);
  const forward=(keys.KeyW?1:0)-(keys.KeyS?1:0),side=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  movingNow=!!(forward||side);const sliding=performance.now()<slidingUntil;const speed=sliding?13:(crouching?3.1:(keys[keybinds.sprint]?10:6.2));
  const dir=new THREE.Vector3(side,0,-forward);if(dir.lengthSq()>0)dir.normalize().multiplyScalar(speed*dt).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
  moveWithCollision(dir.x,dir.z);
  if(keys[keybinds.jump]&&onGround){velocityY=6.2;onGround=false;}
  velocityY-=18*dt;camera.position.y+=velocityY*dt;if(camera.position.y<=1.7){camera.position.y=1.7;velocityY=0;onGround=true;}
  camera.position.x=player.x;camera.position.z=player.z;camera.position.y=THREE.MathUtils.lerp(camera.position.y,1.7-(crouching?.55:0)-(sliding?.72:0),dt*14);camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;
  weapon.position.x=THREE.MathUtils.lerp(weapon.position.x,ads?.12:.34+(side*.025),dt*10);weapon.position.z=THREE.MathUtils.lerp(weapon.position.z,ads?-.43:-.58,dt*14);fireKick=Math.max(0,fireKick-dt*5);weapon.rotation.x=THREE.MathUtils.lerp(weapon.rotation.x,-fireKick,dt*18);
  networkSendTimer += dt;
  if(networkSendTimer >= 0.05){socket.emit('move',{x:player.x,z:player.z,yaw,weapon:activeWeapon,moving:movingNow,crouching,sliding:performance.now()<slidingUntil});networkSendTimer=0;}
  minimapTimer += dt;
  if(minimapTimer >= 0.1){drawMinimap();minimapTimer=0;}
  updateRemotes(dt);
 }
 renderer.render(scene,camera);
}
animate();
// The boot overlay must not cover the lobby while waiting for the player to deploy.
$('boot').classList.add('hidden');
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));});
