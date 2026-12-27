import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express();
const httpServer=createServer(app);
const io=new Server(httpServer,{cors:{origin:true,methods:['GET','POST']}});
const PORT=process.env.PORT||3000;
const CLIENT_DIST=path.resolve(__dirname,'../dist');
app.use(express.static(CLIENT_DIST));
app.get('/health',(req,res)=>res.json({ok:true,game:'strikezone',players:Object.keys(players).length}));
app.get('*',(req,res)=>res.sendFile(path.join(CLIENT_DIST,'index.html')));

const players={};
const scores={blue:0,red:0};
const MAX_PLAYERS=16, ROUND_SECONDS=300;
let roundSeconds=ROUND_SECONDS, roundOver=false;
const lastShot=new Map();
const spawns={blue:[[-31,0],[-31,8],[-31,-8],[-25,0]],red:[[31,0],[31,8],[31,-8],[25,0]]};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const solidRects=[[-44,-43,-42,42], [43,44,-42,42],[-44,44,-43,-41],[-44,44,41,43],[-36.6,-35.4,-22,-8],[-36.6,-1.4,-22.6,-21.4],[-24.5,-13.5,-8.6,-5.4],[10.6,23.4,-25.2,-22.8],[21.4,22.6,-28.6,-25.4],[26.4,27.6,14.4,17.6],[-31.5,-20.5,28.4,31.6],[-11.6,-8.4,10.5,13.5],[7.4,10.6,6.5,9.5],[24.4,27.6,-9.5,-6.5],[-28.6,-25.4,16.5,19.5],[23.4,26.6,23.5,26.5],[-4.6,-1.4,-32.5,-29.5]];
function blocked(x,z){return solidRects.some(([a,b,c,d])=>x+.48>a&&x-.48<b&&z+.48>c&&z-.48<d);}
function safeName(v){return String(v||'OPERATOR').replace(/[^a-z0-9_-]/gi,'').slice(0,16)||'OPERATOR';}
function snapshot(){const out={};for(const [id,p] of Object.entries(players))out[id]={name:p.name,team:p.team,x:p.x,z:p.z,yaw:p.yaw,health:p.health};return {players:out,scores:{...scores}};}
function respawn(p){const [x,z]=pick(spawns[p.team]);p.x=x;p.z=z;p.health=100;p.lastSpawn=Date.now();}
io.on('connection',socket=>{
 socket.on('join',data=>{
  if(Object.keys(players).length>=MAX_PLAYERS){socket.emit('connect_error');return;}
  const blue=Object.values(players).filter(p=>p.team==='blue').length;
  const red=Object.values(players).filter(p=>p.team==='red').length;
  const team=blue<=red?'blue':'red';
  const p={id:socket.id,name:safeName(data?.name),team,x:0,z:0,yaw:0,health:100,lastSpawn:Date.now()};
  players[socket.id]=p;respawn(p);
  socket.emit('joined',{id:socket.id,team});
  io.emit('state',snapshot());
 });
 socket.on('move',data=>{
  const p=players[socket.id];if(!p||p.health<=0)return;
  // Server clamps movement coordinates and only accepts finite values.
  const x=Number(data?.x),z=Number(data?.z),yaw=Number(data?.yaw);
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(yaw))return;
  const nx=clamp(x,-41,41),nz=clamp(z,-39,39);if(!blocked(nx,p.z))p.x=nx;if(!blocked(p.x,nz))p.z=nz;p.yaw=yaw;
 });
 socket.on('shoot',data=>{
  const shooter=players[socket.id];if(!shooter||shooter.health<=0||roundOver)return;
  const now=Date.now(),last=lastShot.get(socket.id)||0;
  if(now-last<85)return;lastShot.set(socket.id,now);
  const target=players[data?.targetId];if(!target||target.team===shooter.team||target.health<=0)return;
  const o=data?.origin,d=data?.direction;
  if(!o||!d||![o.x,o.y,o.z,d.x,d.y,d.z].every(Number.isFinite))return;
  // Server-side distance and approximate line-of-sight check. Client cannot set damage or score.
  const dx=target.x-o.x,dy=1.25-o.y,dz=target.z-o.z;
  const projection=dx*d.x+dy*d.y+dz*d.z;
  if(projection<0||projection>90)return;
  const px=o.x+d.x*projection,py=o.y+d.y*projection,pz=o.z+d.z*projection;
  const miss=Math.hypot(target.x-px,1.15-py,target.z-pz);
  if(miss>1.15)return;
  target.health-=34;
  socket.emit('hit',{killed:target.health<=0});
  io.to(target.id).emit('damage',{amount:34,from:shooter.name});
  if(target.health<=0){
   scores[shooter.team]++;io.emit('kill',{killer:shooter.name,victim:target.name});
   respawn(target);
   if(scores[shooter.team]>=50){roundOver=true;io.emit('roundEnd',{winner:shooter.team});}
  }
 });
 socket.on('respawn',()=>{const p=players[socket.id];if(p)respawn(p);});
 socket.on('disconnect',()=>{delete players[socket.id];lastShot.delete(socket.id);io.emit('playerLeft',socket.id);io.emit('state',snapshot());});
});
setInterval(()=>{
 if(!roundOver){roundSeconds=Math.max(0,roundSeconds-1);io.emit('roundClock',roundSeconds);if(roundSeconds===0){roundOver=true;io.emit('roundEnd',{winner:scores.blue===scores.red?'draw':scores.blue>scores.red?'blue':'red'});}}
 io.emit('state',snapshot());
},100);
httpServer.listen(PORT,'0.0.0.0',()=>console.log(`STRIKEZONE server listening on ${PORT}`));
