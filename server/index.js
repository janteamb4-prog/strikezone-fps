import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express(),httpServer=createServer(app);
const io=new Server(httpServer,{cors:{origin:true,methods:['GET','POST']}});
const PORT=process.env.PORT||3000, DIST=path.resolve(__dirname,'../dist');
const players={},scores={blue:0,red:0};
app.use(express.static(DIST));app.get('/health',(req,res)=>res.json({ok:true,players:Object.keys(players).length}));app.get('*',(req,res)=>res.sendFile(path.join(DIST,'index.html')));
const MAX_PLAYERS=16,ROUND_SECONDS=300,RESPAWN_MS=10000;
let phase='waiting',roundSeconds=ROUND_SECONDS,roundOver=false,startTimer=null;
const lastShot=new Map(),grenades=new Map();
const spawns={blue:[[-31,0],[-31,8],[-31,-8],[-25,0]],red:[[31,0],[31,8],[31,-8],[25,0]]};
const pick=a=>a[Math.floor(Math.random()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const solidRects=[[-44,-43,-42,42],[43,44,-42,42],[-44,44,-43,-41],[-44,44,41,43],[-36.6,-35.4,-22,-8],[-36.6,-1.4,-22.6,-21.4],[-24.5,-13.5,-8.6,-5.4],[10.6,23.4,-25.2,-22.8],[21.4,22.6,-28.6,-25.4],[26.4,27.6,14.4,17.6],[-31.5,-20.5,28.4,31.6],[-11.6,-8.4,10.5,13.5],[7.4,10.6,6.5,9.5],[24.4,27.6,-9.5,-6.5],[-28.6,-25.4,16.5,19.5],[23.4,26.6,23.5,26.5],[-4.6,-1.4,-32.5,-29.5]];
function blocked(x,z){return solidRects.some(([a,b,c,d])=>x+.5>a&&x-.5<b&&z+.5>c&&z-.5<d)}
function safeName(v){return String(v||'OPERATOR').replace(/[^a-z0-9_-]/gi,'').slice(0,16)||'OPERATOR'}
function snapshot(){const out={};for(const [id,p] of Object.entries(players))out[id]={name:p.name,team:p.team,x:p.x,z:p.z,yaw:p.yaw,health:p.health,weapon:p.weapon,moving:p.moving,crouching:p.crouching,sliding:p.sliding,alive:p.alive,ready:p.ready};return {players:out,scores:{...scores},phase,readyCount:Object.values(players).filter(p=>p.ready).length,playerCount:Object.keys(players).length}}
function emitState(){io.emit('state',snapshot())}
function spawn(p){const [x,z]=pick(spawns[p.team]);p.x=x;p.z=z;p.health=100;p.alive=true;p.moving=false;p.crouching=false;p.sliding=false;p.respawnAt=0;io.to(p.id).emit('respawned',{x,z,health:100})}
function beginCountdown(){if(phase!=='waiting'||startTimer||Object.keys(players).length<2||!Object.values(players).every(p=>p.ready))return;phase='starting';io.emit('lobbyCountdown',{seconds:3});startTimer=setTimeout(()=>{phase='playing';for(const p of Object.values(players))spawn(p);io.emit('matchStarted');emitState();startTimer=null},3000);emitState()}
io.on('connection',socket=>{
 socket.on('join',data=>{if(players[socket.id]||Object.keys(players).length>=MAX_PLAYERS)return;const blue=Object.values(players).filter(p=>p.team==='blue').length,red=Object.values(players).filter(p=>p.team==='red').length;const team=blue<=red?'blue':'red';players[socket.id]={id:socket.id,name:safeName(data?.name),team,x:team==='blue'?-31:31,z:0,yaw:0,health:100,weapon:'M4',moving:false,crouching:false,sliding:false,alive:false,ready:false,respawnAt:0};socket.emit('joined',{id:socket.id,team,phase});emitState()});
 socket.on('ready',()=>{const p=players[socket.id];if(!p||phase!=='waiting')return;p.ready=!p.ready;emitState();beginCountdown()});
 socket.on('move',d=>{const p=players[socket.id];if(!p||!p.alive||phase!=='playing')return;const x=Number(d?.x),z=Number(d?.z),yaw=Number(d?.yaw);if(![x,z,yaw].every(Number.isFinite))return;const nx=clamp(x,-41,41),nz=clamp(z,-39,39);if(!blocked(nx,p.z))p.x=nx;if(!blocked(p.x,nz))p.z=nz;p.yaw=yaw;p.weapon=String(d.weapon||p.weapon).slice(0,20);p.moving=!!d.moving;p.crouching=!!d.crouching;p.sliding=!!d.sliding;});
 socket.on('shoot',d=>{const a=players[socket.id];if(!a?.alive||phase!=='playing'||roundOver)return;const now=Date.now();if(now-(lastShot.get(socket.id)||0)<75)return;lastShot.set(socket.id,now);const t=players[d?.targetId];if(!t?.alive||!t.health||t.team===a.team)return;const o=d.origin,v=d.direction;if(!o||!v||![o.x,o.y,o.z,v.x,v.y,v.z].every(Number.isFinite))return;const dx=t.x-o.x,dy=(t.crouching?0.85:1.25)-o.y,dz=t.z-o.z,proj=dx*v.x+dy*v.y+dz*v.z;if(proj<0||proj>90)return;const qx=o.x+v.x*proj,qy=o.y+v.y*proj,qz=o.z+v.z*proj;if(Math.hypot(t.x-qx,1.15-qy,t.z-qz)>1.25)return;t.health=Math.max(0,t.health-34);io.to(t.id).emit('damage',{amount:34,from:a.name,health:t.health});socket.emit('hit',{killed:t.health<=0});if(t.health<=0){t.alive=false;t.respawnAt=Date.now()+RESPAWN_MS;scores[a.team]++;io.emit('kill',{killer:a.name,victim:t.name});io.to(t.id).emit('death',{respawnMs:RESPAWN_MS});setTimeout(()=>{const current=players[t.id];if(current&&phase==='playing')spawn(current)},RESPAWN_MS)}emitState()});
 socket.on('throwGrenade',d=>{const p=players[socket.id];if(!p?.alive||phase!=='playing')return;const o=d?.origin,v=d?.direction;if(!o||!v||![o.x,o.y,o.z,v.x,v.y,v.z].every(Number.isFinite))return;const id=`${socket.id}-${Date.now()}`,start={x:o.x,y:o.y,z:o.z},dir={x:v.x,y:v.y,z:v.z};const end={x:clamp(start.x+dir.x*13,-40,40),y:Math.max(.3,start.y+Math.max(.12,dir.y)*4),z:clamp(start.z+dir.z*13,-38,38)};io.emit('grenadeThrown',{id,owner:socket.id,from:start,to:end});const timer=setTimeout(()=>{grenades.delete(id);io.emit('grenadeExplode',{id,position:end});for(const t of Object.values(players)){if(!t.alive)continue;const dist=Math.hypot(t.x-end.x,t.z-end.z);if(dist<7){const damage=Math.round(100*(1-dist/7));t.health=Math.max(0,t.health-damage);io.to(t.id).emit('damage',{amount:damage,from:'GRENADE',health:t.health});if(t.health<=0){t.alive=false;t.respawnAt=Date.now()+RESPAWN_MS;io.emit('deathNotice',{victim:t.name,by:'GRENADE'});io.to(t.id).emit('death',{respawnMs:RESPAWN_MS});setTimeout(()=>{const cur=players[t.id];if(cur&&phase==='playing')spawn(cur)},RESPAWN_MS)}}}emitState()},1500);grenades.set(id,timer)});
 socket.on('disconnect',()=>{delete players[socket.id];lastShot.delete(socket.id);io.emit('playerLeft',socket.id);if(phase==='waiting'&&Object.keys(players).length<2&&startTimer){clearTimeout(startTimer);startTimer=null;phase='waiting'}emitState()});
});
setInterval(()=>{if(phase==='playing'&&!roundOver){roundSeconds=Math.max(0,roundSeconds-1);io.emit('roundClock',roundSeconds);if(roundSeconds===0){roundOver=true;phase='ended';io.emit('roundEnd',{winner:scores.blue===scores.red?'draw':scores.blue>scores.red?'blue':'red'})}}emitState()},100);
httpServer.listen(PORT,'0.0.0.0',()=>console.log(`STRIKEZONE server listening on ${PORT}`));
