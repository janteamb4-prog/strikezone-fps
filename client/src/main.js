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
function box(x,y,z,sx,sy,sz,mat,cast=true,receive=true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz), mat);
  m.position.set(x,y,z); m.castShadow=cast; m.receiveShadow=receive; scene.add(m); return m;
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

// Weapon model attached to camera: receiver, handguard, optic, magazine and muzzle.
const weapon = new THREE.Group(); camera.add(weapon); weapon.position.set(.34,-.29,-.58);
const gunMat=new THREE.MeshStandardMaterial({color:0x242b2a,metalness:.72,roughness:.38});
const gunDark=new THREE.MeshStandardMaterial({color:0x101718,metalness:.35,roughness:.65});
function gunBox(x,y,z,sx,sy,sz,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);weapon.add(m);return m;}
gunBox(0,0,0,.16,.17,.48,gunMat);gunBox(0,-.13,.08,.13,.24,.16,gunDark);
gunBox(0,.025,-.32,.12,.11,.36,gunDark);gunBox(0,.02,-.58,.065,.065,.23,gunMat);
gunBox(0,.12,-.13,.075,.08,.17,gunDark);gunBox(0,.18,-.13,.12,.025,.19,mats.metal);
gunBox(0,-.19,-.02,.12,.12,.12,gunMat);
for(let i=0;i<5;i++)gunBox(0,.0,-.25-i*.065,.19,.018,.025,gunDark);
const muzzleFlash=new THREE.PointLight(0xffb66a,0,5);muzzleFlash.position.set(0,.02,-.72);weapon.add(muzzleFlash);
const flashMesh=new THREE.Mesh(new THREE.ConeGeometry(.11,.34,8),new THREE.MeshBasicMaterial({color:0xffd18a,transparent:true,opacity:.9}));
flashMesh.rotation.x=-Math.PI/2;flashMesh.position.set(0,.02,-.83);flashMesh.visible=false;weapon.add(flashMesh);

const raycaster=new THREE.Raycaster();
const clock=new THREE.Clock();
const keys={};
let joined=false,paused=false,playerId=null,playerTeam='blue',health=100,ammo=30,reserve=120,reloading=false;
let networkSendTimer=0, minimapTimer=0;
let yaw=0,pitch=0,velocityY=0,onGround=true,fireCooldown=0,damageCooldown=0,matchSeconds=300;
const player={x:0,z:8};
const remotePlayers=new Map();
const playerGeometry=new THREE.CapsuleGeometry(.42,1.0,4,8);
const enemyMat=new THREE.MeshStandardMaterial({color:0x9d4940,roughness:.8});
const friendMat=new THREE.MeshStandardMaterial({color:0x477d9c,roughness:.8});
function makeRemote(id,data){
  const group=new THREE.Group();
  const body=new THREE.Mesh(playerGeometry,data.team==='red'?enemyMat:friendMat);body.position.y=1.05;body.castShadow=true;group.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.23,12,10),new THREE.MeshStandardMaterial({color:0xc0a58b,roughness:.9}));head.position.y=1.78;head.castShadow=true;group.add(head);
  const tagCanvas=document.createElement('canvas');tagCanvas.width=256;tagCanvas.height=64;
  const c=tagCanvas.getContext('2d');c.fillStyle='#071016cc';c.fillRect(0,0,256,64);c.fillStyle='#fff';c.font='bold 26px Arial';c.textAlign='center';c.fillText((data.name||'OPERATOR').slice(0,16),128,42);
  const tex=new THREE.CanvasTexture(tagCanvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));sprite.position.y=2.35;sprite.scale.set(2.2,.55,1);group.add(sprite);
  scene.add(group);remotePlayers.set(id,{group,data:{...data},target:new THREE.Vector3(data.x,0,data.z),targetYaw:data.yaw||0});
}
function removeRemote(id){const p=remotePlayers.get(id);if(p){scene.remove(p.group);remotePlayers.delete(id);}}
function updateRemotes(dt){for(const [id,p] of remotePlayers){p.group.position.lerp(p.target,Math.min(1,dt*12));p.group.rotation.y=THREE.MathUtils.lerp(p.group.rotation.y,p.targetYaw,dt*8);}}
function showMessage(t){$('center-message').textContent=t;setTimeout(()=>{if($('center-message').textContent===t)$('center-message').textContent=''},1500);}
function addFeed(text){const el=document.createElement('div');el.className='feed-item';el.textContent=text;$('killfeed').prepend(el);while($('killfeed').children.length>4)$('killfeed').lastChild.remove();setTimeout(()=>el.remove(),5000);}
function updateHud(){ $('health-fill').style.width=health+'%';$('health-text').textContent=health;$('ammo').textContent=ammo;}
function spawnPlayer(){player.x=(Math.random()-.5)*55;player.z=(Math.random()-.5)*55;camera.position.set(player.x,1.7,player.z);health=100;ammo=30;reserve=120;updateHud();}
function connectGame(){
  if(joined)return;
  const name=$('callsign').value.trim().toUpperCase()||'ROOKIE';
  $('player-name').textContent=name;
  $('lobby-status').textContent='CONNECTING TO SERVER…';
  socket.connect();
  socket.emit('join',{name});
}
socket.on('connect',()=>{$('connection').textContent='ONLINE';$('lobby-status').textContent='SERVER CONNECTED';});
socket.on('joined',data=>{
  joined=true;playerId=data.id;playerTeam=data.team;spawnPlayer();
  $('lobby').classList.add('hidden');$('hud').classList.remove('hidden');
  $('boot').classList.add('hidden');document.body.requestPointerLock?.();
  showMessage('DEPLOYED — '+playerTeam.toUpperCase()+' TEAM');
});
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
socket.on('playerLeft',id=>removeRemote(id));
socket.on('hit',data=>{const h=$('hit-marker');h.classList.remove('hidden');setTimeout(()=>h.classList.add('hidden'),130);if(data.killed)addFeed('TARGET ELIMINATED');});
socket.on('damage',data=>{health=Math.max(0,health-data.amount);updateHud();$('death').classList.remove('hidden');setTimeout(()=>$('death').classList.add('hidden'),180);if(health<=0){showMessage('ELIMINATED — RESPAWNING');setTimeout(()=>{spawnPlayer();socket.emit('respawn')},2200);}});
socket.on('kill',data=>addFeed(`${data.killer}  ▸  ${data.victim}`));
socket.on('roundEnd',data=>showMessage('ROUND COMPLETE — '+data.winner.toUpperCase()+' WINS'));
socket.on('roundClock',t=>{matchSeconds=t;$('match-clock').textContent=`${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;});

$('join-btn').addEventListener('click',connectGame);
$('resume-btn').addEventListener('click',()=>{paused=false;$('pause').classList.add('hidden');document.body.requestPointerLock?.();});
$('leave-btn').addEventListener('click',()=>{document.exitPointerLock?.();socket.disconnect();joined=false;paused=false;$('pause').classList.add('hidden');$('hud').classList.add('hidden');$('lobby').classList.remove('hidden');});
document.addEventListener('pointerlockchange',()=>{if(joined&&document.pointerLockElement!==document.body&&!paused){paused=true;$('pause').classList.remove('hidden');}});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Escape'&&joined&&!paused){paused=true;$('pause').classList.remove('hidden');}if(e.code==='KeyR')reload();});
document.addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('mousemove',e=>{if(!joined||paused||document.pointerLockElement!==document.body)return;yaw-=e.movementX*.0022;pitch-=e.movementY*.0022;pitch=THREE.MathUtils.clamp(pitch,-1.35,1.35);});
document.addEventListener('mousedown',e=>{if(e.button===0&&joined&&!paused&&document.pointerLockElement===document.body)fire();});
function reload(){if(reloading||ammo===30||reserve<=0)return;reloading=true;showMessage('RELOADING');setTimeout(()=>{const n=Math.min(30-ammo,reserve);ammo+=n;reserve-=n;reloading=false;updateHud();},1450);}
function fire(){
 if(fireCooldown>0||ammo<=0||reloading)return;
 fireCooldown=.105;ammo--;updateHud();
 weapon.position.z=-.58+.045;weapon.rotation.x=-.035;
 muzzleFlash.intensity=5;flashMesh.visible=true;setTimeout(()=>{muzzleFlash.intensity=0;flashMesh.visible=false},48);
 // Hitscan ray originates from the center of the camera; server validates range and cadence.
 raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
 const candidates=[];for(const [id,p] of remotePlayers){if(p.data.team===playerTeam)continue;candidates.push(...p.group.children);}
 const hits=raycaster.intersectObjects(candidates,true);
 const target=hits.find(h=>h.distance<85);
 socket.emit('shoot',{origin:{x:camera.position.x,y:camera.position.y,z:camera.position.z},direction:{x:raycaster.ray.direction.x,y:raycaster.ray.direction.y,z:raycaster.ray.direction.z},targetId:target?([...remotePlayers].find(([id,p])=>p.group===target.object.parent||p.group.children.includes(target.object))||[])[0]:null});
}
function drawMinimap(){
 const c=$('minimap').getContext('2d');c.clearRect(0,0,180,180);c.fillStyle='#0a1a20';c.fillRect(0,0,180,180);
 c.strokeStyle='#657a75';c.lineWidth=3;c.strokeRect(14,14,152,152);c.fillStyle='#4a5751';c.fillRect(43,27,50,48);c.fillRect(105,112,42,32);
 const px=90+player.x*1.55,pz=90+player.z*1.55;c.fillStyle='#75c6e8';c.beginPath();c.arc(px,pz,5,0,Math.PI*2);c.fill();
 for(const p of remotePlayers.values()){c.fillStyle=p.data.team==='red'?'#e36e5f':'#75c6e8';c.beginPath();c.arc(90+p.target.x*1.55,90+p.target.z*1.55,4,0,Math.PI*2);c.fill();}
}
function animate(){
 requestAnimationFrame(animate);
 // Do not render the 3D scene while the player is still in the lobby.
 if(!joined)return;
 const dt=Math.min(clock.getDelta(),.04);
 if(!paused&&health>0){
  fireCooldown=Math.max(0,fireCooldown-dt);damageCooldown=Math.max(0,damageCooldown-dt);
  const forward=(keys.KeyW?1:0)-(keys.KeyS?1:0),side=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const speed=keys.ShiftLeft?10:6.2;
  const dir=new THREE.Vector3(side,0,-forward);if(dir.lengthSq()>0)dir.normalize().multiplyScalar(speed*dt).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
  player.x+=dir.x;player.z+=dir.z;
  // Simple arena collision bounds; walls and major cover are built around the combat space.
  player.x=THREE.MathUtils.clamp(player.x,-40,40);player.z=THREE.MathUtils.clamp(player.z,-38,38);
  if(keys.Space&&onGround){velocityY=6.2;onGround=false;}
  velocityY-=18*dt;camera.position.y+=velocityY*dt;if(camera.position.y<=1.7){camera.position.y=1.7;velocityY=0;onGround=true;}
  camera.position.x=player.x;camera.position.z=player.z;camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;
  weapon.position.x=THREE.MathUtils.lerp(weapon.position.x,.34+(side*.025),dt*10);weapon.position.z=THREE.MathUtils.lerp(weapon.position.z,-.58,dt*14);weapon.rotation.x=THREE.MathUtils.lerp(weapon.rotation.x,0,dt*12);
  networkSendTimer += dt;
  if(networkSendTimer >= 0.05){socket.emit('move',{x:player.x,z:player.z,yaw});networkSendTimer=0;}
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
