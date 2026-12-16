/** Pista de Alcaudón. Coordenadas del juego 400 × 210; ninguna cámara ni frecuencia de refresco cambia sus reglas. */
import { clamp } from './util.js';
import { shipHit, stepShipShield } from './alcaudon_model.js';
export const TRACK={w:400,h:210,goal:3,reload:.82};
/** Tres puntos de anclaje locales del sprite de estación (256x96), nunca coordenadas libres. */
export const BOSS_MOUNTS=Object.freeze([{x:40,y:28},{x:91,y:28},{x:143,y:28}].map(Object.freeze));
export function newSortie(){return {v:1,sim:true,foe:'nave',goal:TRACK.goal,phase:'brief',age:0,clock:0,x:81,y:108,weapon:'laser',handoff:0,laserCD:0,rail:0,spin:0,flash:0,spawn:.4,issued:0,down:0,metalKills:0,foes:[],bolts:[],sparks:[],focus:0,lock:null,blocked:true,result:'',stock:{v:1,issued:true,installed:true,hull:100,shield:50,delay:0,laser:36,missiles:4}};}
export function changePhase(f,p){f.phase=p;f.age=0;f.focus=0;f.blocked=true;f.rects=[];}
// 1.6.2 · Cada asalto tiene su cuenta: naves, satélites o cañones. Sin objetivo, la de siempre.
const goalOf=f=>Math.max(1,Math.min(TRACK.goal*4,f.goal||TRACK.goal));
/** Satélite: plataforma fija que dispara acompasada. Cañón: pieza de la estación, más dura. */
function profile(foe){return foe==='satelite'?{life:5,shot:1.9,drift:.2,big:false}:foe==='canon'?{life:6,shot:2.5,drift:0,big:true}:{life:4,shot:2.8,drift:1,big:false};}
function spawn(f){const i=f.issued++,home=[107,62,151][(i+(f.formation||0))%3],p=profile(f.foe);
 if(f.boss&&f.foe==='canon'){
  const mount=BOSS_MOUNTS[i%BOSS_MOUNTS.length];
  f.foes.push({id:i,foe:'canon',x:f.stationX+mount.x+4,y:f.stationY+mount.y-15,home,life:p.life,maxLife:p.life,age:0,shot:p.shot+i*.45,flash:0,mounted:true,mountX:mount.x,mountY:mount.y});
 }else{
  // Fuera del jefe, las piezas estáticas nacen dentro de pista y no flotan fuera de pantalla.
  const x=p.drift===0?350:416;
  f.foes.push({id:i,foe:f.foe||'nave',x,y:home,home,life:p.life,maxLife:p.life,age:0,shot:p.shot+i*.45,flash:0});
 }
 f.spawn=f.boss ? .7 : f.foe==='canon'?1.7:1.9;}
function closest(f,x,y){let id=null,best=Infinity;for(const e of f.foes){if(e.life<=0)continue;const n=Math.abs(e.y-y)*3+Math.abs(e.x-x);if(n<best){best=n;id=e.id;}}return id;}
/** Avanza efectos de impacto; el satélite conserva su cascada completa al cerrar la oleada. */
export function stepSparks(f,dt){if(!Number.isFinite(dt)||dt<=0)return;for(const p of f.sparks)p.t+=dt;f.sparks=f.sparks.filter(p=>p.t<(p.foe==='satelite' ? .66 : .45));}
/** Se ejecuta sólo una vez por paso fijo y únicamente tras entregar el control. */
export function flyTick(f,a,dt,cmd){if(f.phase!=='fly'||!Number.isFinite(dt)||dt<=0)return '';f.clock+=dt;f.age+=dt;f.handoff=Math.max(0,(f.handoff||0)-dt);f.flash=Math.max(0,f.flash-dt);f.rail=Math.max(0,f.rail-dt);f.laserCD=Math.max(0,f.laserCD-dt);stepShipShield(a,dt);
 if(f.boss){f.stationApproach=Math.min(1,(f.stationApproach||0)+dt/10.5);const p=f.stationApproach,ease=p*p*(3-2*p);f.stationX=410-260*ease;}
 const dx=cmd.x||0,dy=cmd.y||0,len=Math.max(1,Math.hypot(dx,dy));f.x=clamp(f.x+dx/len*109*dt,31,158);f.y=clamp(f.y+dy/len*109*dt,39,182);
 if((f.spawn-=dt)<=0&&f.issued<goalOf(f)){
  if(f.boss&&f.foe==='canon'&&f.stationX+BOSS_MOUNTS[f.issued%BOSS_MOUNTS.length].x+24>390)f.spawn=.15;
  else spawn(f);
 }
 f.lock=closest(f,f.x,f.y);let sound='';if(cmd.laser&&a.laser>0&&f.laserCD<=0){a.laser--;f.laserCD=.18;f.bolts.push({k:'l',x:f.x+16,y:f.y-5,vx:264,vy:0,id:null});sound='laser';}
 f.spin=(f.spin+dt*(f.laserCD>0?24:1.7))%6.2832;
 if(cmd.missile&&a.missiles>0&&f.rail<=0){a.missiles--;f.rail=TRACK.reload;f.bolts.push({k:'m',x:f.x+8,y:f.y+8,vx:170,vy:14,id:f.lock});sound='missile';}
 for(const e of f.foes){const pr=profile(e.foe);e.age+=dt;
  if(e.mounted){e.x=f.stationX+e.mountX+4;e.y=f.stationY+e.mountY-15+Math.sin(e.age*8)*.45;}
  else{e.x=Math.max(291+(e.id%2)*42,e.x-72*pr.drift*dt);e.y=e.home+Math.sin(e.age*(.85+e.id*.09)+e.id)*(pr.big?6:12);}
  e.flash=Math.max(0,e.flash-dt);if((e.shot-=dt)<=0){const vx=f.x-e.x,vy=f.y-e.y,d=Math.hypot(vx,vy)||1;f.bolts.push({k:'e',x:e.x-10,y:e.y,vx:vx/d*86,vy:vy/d*86,id:null});e.shot=(pr.big?2.9:2.3)+e.id*.33;}}
 for(const b of f.bolts){if(b.k==='m'){let e=f.foes.find(e=>e.id===b.id&&e.life>0);if(!e){b.id=closest(f,b.x,b.y);e=f.foes.find(e=>e.id===b.id);}if(e){const vx=e.x-b.x,vy=e.y-b.y,d=Math.hypot(vx,vy)||1;b.vx+=(vx/d*189-b.vx)*Math.min(1,dt*9);b.vy+=(vy/d*189-b.vy)*Math.min(1,dt*9);}}
 b.age=(b.age||0)+dt;if(b.age>8){b.dead=true;continue;}b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.k==='e'){if(Math.abs(b.x-f.x)<13&&Math.abs(b.y-f.y)<7){shipHit(a,12);f.flash=.32;b.dead=true;sound='hit';}}
 else for(const e of f.foes){if(e.life>0&&Math.abs(b.x-e.x)<12&&Math.abs(b.y-e.y)<9){e.life-=b.k==='m'?3:1;e.flash=.16;b.dead=true;if(e.life<=0){f.down++;if(!f.sim)f.metalKills++;f.sparks.push({x:e.x,y:e.y,t:0,metal:!f.sim,foe:e.foe||f.foe});sound='break';}break;}}}
 f.bolts=f.bolts.filter(b=>!b.dead&&b.x>-15&&b.x<430&&b.y>-10&&b.y<225);f.foes=f.foes.filter(e=>e.life>0);stepSparks(f,dt);
 // 1.6.2 · «won» es la fase limpia; «lost», el casco a cero. El resto lo decide el asedio.
 if(a.hull<=0||f.down>=goalOf(f)){f.result=a.hull<=0?'lost':'won';changePhase(f,'result');}return sound;
}
