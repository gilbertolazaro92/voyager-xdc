import { huntStep } from './robot_response.js';
/** Patrullas de cada cuerpo. Su semilla no toca el relieve ni los flujos de Atlas, iolita o Selene. */
import { makeRng, wrap, wrapDelta, clamp } from "./util.js";
import { TILE } from "./world.js";
import { nearSound } from './sound_events.js';
import { HULL_POINTS, SHOT_DAMAGE, firstWall, bodyHit, strikeSuit } from "./field_combat.js";
import { probeSprite } from "./probe_art.js";
import { wheelArt } from "./wheel_art.js";
import { R, L } from "./land_ink.js";
import { fortQuota } from "./fort_ground.js";

export function assignRisk(bodies, start, seed) {
  const r = makeRng(seed ^ 0x01dfa3b7);
  const choices = bodies.filter(b => b.kind === 'planeta' && b.id !== start).map(b=>({b,rank:r()}));
  for(const b of bodies)b.danger=0;
  choices.sort((a,b)=>a.rank-b.rank);
  const high=choices.find(q=>q.b.type!=='garden') || choices[0];
  const low=choices.find(q=>q!==high&&q.b.type==='garden') || choices.find(q=>q!==high);
  for(const q of choices) q.b.danger = q===high?2:q===low?1:q.b.type!=='garden'?2:q.rank<0.25?0:1;
}

export function boxClear(p,x,y,rx,ry){
  const top=Math.floor((y-ry)/TILE), bottom=Math.floor((y+ry-.01)/TILE);
  for(let tx=Math.floor((x-rx)/TILE);tx<=Math.floor((x+rx-.01)/TILE);tx++)
    for(let ty=top;ty<=bottom;ty++) if(p.tileAt(tx,ty))return false;
  return true;
}
// Puntos de apoyo reales en una galería o sobre la primera capa. No se crea ni ahueca suelo.
export function surveySpots(p, zone, count, salt, ramp, post, reserved=[]) {
  if(!count)return [];
  const r=makeRng(p.seed^salt), cols=Array.from({length:p.widthTiles},(_,i)=>i),found=[];
  for(let i=cols.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[cols[i],cols[j]]=[cols[j],cols[i]];}
  for(const gap of [15,7,2]){
    for(const tx of cols){
      if(found.length===count)return found;
      const x=(tx+.5)*TILE;
      if(Math.abs(wrapDelta(ramp,x,p.width))<18*TILE||Math.abs(wrapDelta(p.spawnX,x,p.width))<12*TILE||
        (zone==='surface'&&post&&Math.abs(wrapDelta(post.base,x,p.width))<17*TILE)||
        [...reserved,...found].some(a=>Math.abs(wrapDelta(a.base,x,p.width))<gap*TILE))continue;
      const surface=p.heightMap[tx],low=zone==='cave'?surface+7:surface,hi=zone==='cave'?p.heightTiles-3:surface;
      for(let ty=low;ty<=hi;ty++){
        if(!p.tileAt(tx,ty)||p.tileAt(tx,ty-1))continue;
        const foot=ty*TILE;
        if(!boxClear(p,x,foot-32,19,27) || !boxClear(p,x,foot-13,7,13))continue;
        found.push({base:x,floor:foot,zone,phase:r()*Math.PI*2});break;
      }
    }
  }
  return found;
}

export function shelter(s,x,y){
  if(!s.planet||!s.ship)return true;
  const dx=at=>Math.abs(wrapDelta(x,at,s.planet.width));
  const ramp=s.ship.doorFoot;
  if(Number.isFinite(ramp)&&dx(ramp)<145&&Math.abs(y-s.planet.surfaceAt(ramp))<115)return true;
  return !!(s.hab&&dx(s.hab.x)<152&&Math.abs(y-s.hab.y)<105);
}
export const SENTRY_REACH = Object.freeze({ drone:12.75*TILE, wheel:14*TILE });
const WARN_TIME = 1, SHOT_REST = 1.65;
const WHEEL_EYE_X = 4, WHEEL_EYE_Y = -10;
// Origen del pulso o pivote óptico del R-1, con la misma costura y redondeo que
// el dibujo. Ni una estela ni un trozo de haz a 200 píxeles cuenta como emisor.
function alertVisible(a, facing, view) {
  if (!view) return false;
  let x = Math.round(wrapDelta(view.x, a.x, a.p.width)), y = Math.round(a.y - view.y);
  if (a.kind === 'wheel') { x += WHEEL_EYE_X * facing; y += WHEEL_EYE_Y; }
  return x >= 0 && x < view.w && y >= 0 && y < view.h;
}
function safeValue(n,min,max,init){return Number.isFinite(n)?clamp(n,min,max):init;}
export class Flyer {
  constructor(p,site,id){Object.assign(this,site);this.p=p;this.id=id;this.kind='drone';this.rx=13;this.ry=8;
    this.x=this.base;this.y=this.floor-(this.zone==='cave'?29:47);this.y0=this.y;this.hp=this.maxHP=HULL_POINTS;
    this.state='patrulla';this.clock=0;this.delay=0;this.wind=this.blink=0;this.facing=-1;}
  hit(){if(!this.hp)return false;this.hp=Math.max(0,this.hp-SHOT_DAMAGE);this.blink=.4;if(this.hp)return false;this.state='inactiva';this.wind=0;return true;}
  save(){return {id:this.id,hp:this.hp,...(this.hunt?{hunt:this.hunt}:{}),x:this.x,y:this.y,dir:this.facing};}
  load(a){if(!a||a.id!==this.id)return;this.hunt=safeValue(a.hunt,0,5,0);this.hp=Math.trunc(safeValue(a.hp,0,this.maxHP,this.maxHP));this.state=this.hp?'patrulla':'inactiva';
    if(Number.isFinite(a.x+a.y)&&Math.abs(wrapDelta(this.base,a.x,this.p.width))<=this.p.width/2&&Math.abs(a.y-this.y0)<150&&boxClear(this.p,a.x,a.y,this.rx,this.ry)){
      this.x=wrap(a.x,this.p.width);this.y=a.y;this.facing=a.dir===1?1:-1;}}
  inside(e){return (this.zone!=='cave'||e.y-e.h*.5>this.p.surfaceAt(e.x)+8)&&Math.hypot(wrapDelta(this.x,e.x,this.p.width),e.y-e.h*.48-this.y)<=SENTRY_REACH[this.kind];}
  move(dt){const p=this.p,t=this.clock+this.phase,w=this.zone==='cave'?39:68;
    const goal=this.base+Math.sin(t*.67)*w,x=wrap(this.x+clamp(wrapDelta(this.x,goal,p.width),-42*dt,42*dt),p.width);
    if(boxClear(p,x,this.y,this.rx,this.ry)){if(Math.abs(wrapDelta(this.x,x,p.width))>.05)this.facing=Math.sign(wrapDelta(this.x,x,p.width));this.x=x;}
    const home=this.zone==='cave'?this.y0:p.surfaceAt(this.x)-48;
    const yy=this.y+clamp(home+Math.sin(t*1.58)*9-this.y,-39*dt,39*dt);if(boxClear(p,this.x,yy,this.rx,this.ry))this.y=yy;}
  update(dt,s,field,view){
    if(!this.hp)return;
    const e=s.player,p=this.p;
    this.delay=Math.max(0,this.delay-dt);
    if(Math.abs(wrapDelta(this.x,e.x,p.width))>520||Math.abs(e.y-e.h*.49-this.y)>285){this.calm();return;}
    this.clock+=dt;this.blink=Math.max(0,this.blink-dt);
    if(!huntStep(this,e,dt,field.refuge)&&this.state!=='aviso')this.move(dt);
    if(!this.inside(e)||shelter(s,this.x,this.y)){this.calm();return;}
    const dx=wrapDelta(this.x,e.x,p.width),dy=e.y-e.h*.49-this.y;
    const turn=this.kind!=='wheel'||(this.state!=='aviso'&&this.delay<=1e-7);
    const facing=turn?(Math.sign(dx)||this.facing):this.facing;
    if(!alertVisible(this,facing,view)){this.calm();return;}
    this.facing=facing;
    if(this.state==='aviso'){
      this.wind-=dt;if(this.wind>1e-7)return;
      this.fire(s,field);this.state='patrulla';this.delay=SHOT_REST;return;
    }
    if(this.delay<=1e-7&&firstWall(p,this.x,this.y,dx,dy)===Infinity){
      this.state='aviso';this.wind=WARN_TIME;this.aimX=e.x;this.aimY=e.y-e.h*.49;
      s.game.audio.tone(690,.09,'triangle',.1,'world','field','robotAlert');
    }
  }
  // Se pierde la cuenta del aviso, nunca la pausa ganada por un disparo real.
  // dt sólo llega si FieldCombat omite update por cabina/refugio.
  calm(dt=0){if(this.hp){this.state='patrulla';this.wind=0;this.delay=Math.max(0,this.delay-dt);}}
  fire(s,f){const dx=wrapDelta(this.x,this.aimX,this.p.width),dy=this.aimY-this.y,n=Math.hypot(dx,dy)||1;
    f.add(this.x,this.y,dx/n*116,dy/n*116,true,1.8,this);s.game.audio.tone(266,.09,'sine',.12,'world','field','robotShot');}
  draw(c,x,y){if(!this.hp)return;c.save();c.translate(x,y);c.scale(-this.facing,1);c.drawImage(probeSprite(this.state),-18,-17);c.restore();
    if(this.state==='aviso'){R(c,x-3,y-27,7,10,'#1b2732');R(c,x,y-26,2,5,'#ffaf60');R(c,x,y-19,2,1,'#ffeeae');}
    if(this.blink){R(c,x-8,y-19,16,2,'#1b2732');R(c,x-8,y-19,Math.ceil(16*this.hp/this.maxHP),1,'#ffe3a9');}}
}
/** R-1: el punto de mira queda fijo durante el aviso. La rampa, los puestos y la roca mandan. */
export class Monocycle extends Flyer {
  constructor(p,spot,id){super(p,spot,id);this.kind='wheel';this.rx=12;this.ry=17;this.y=this.y0=this.floor-this.ry;this.spin=0;this.beam=0;this.ux=-1;this.uy=0;this.line=0;this.facing=Math.cos(this.phase)<0?-1:1;}
  calm(dt=0){super.calm(dt);this.beam=0;}
  update(dt,s,f,view){this.beam=Math.max(0,this.beam-dt);super.update(dt,s,f,view);}
  move(dt){
    const p=this.p,foot=this.y+this.ry,solid=(x,y)=>p.tileAt(Math.floor(x/TILE),Math.floor(y/TILE));
    if(!solid(this.x,foot+.1)){ // la Broca puede llevarse el suelo bajo la rueda
      const fall=Math.min(95*dt,TILE-.1),t=firstWall(p,this.x,foot-.01,0,fall+.01);
      this.y+=t<=1?Math.max(0,(fall+.01)*t-.01):fall;return;
    }
    const delta=this.facing*28*dt,xx=wrap(this.x+delta,p.width),toe=xx+this.facing*8;
    if(!solid(toe,foot+.2)||!solid(xx,foot+.2)||!boxClear(p,xx,this.y,this.rx,this.ry)||Math.abs(wrapDelta(this.base,xx,p.width))>109){this.facing*=-1;return;}
    this.x=xx;this.spin+=delta/8;
  }
  updateAim(){const ox=this.x+WHEEL_EYE_X*this.facing,oy=this.y+WHEEL_EYE_Y,dx=wrapDelta(ox,this.aimX,this.p.width),dy=this.aimY-oy,len=Math.hypot(dx,dy)||1;
    this.ux=dx/len;this.uy=dy/len;const t=firstWall(this.p,ox,oy,228*this.ux,228*this.uy);this.line=228*Math.min(1,t);return [ox,oy,t];}
  fire(s,f){const [ox,oy,wall]=this.updateAim(),e=s.player;
    const hit=bodyHit(this.p,ox,oy,this.ux*228,this.uy*228,e.x,e.y-e.h*.5,e.w*.52,e.h*.5);
    if(hit<wall&&hit<=1&&!shelter(s,e.x,e.y)){this.line=228*hit;strikeSuit(s,18);}
    else if(wall<=1)nearSound(s,'wall',ox+this.ux*this.line,oy+this.uy*this.line,.70,285);
    this.beam=.16;f.spark(ox+this.ux*this.line,oy+this.uy*this.line,true);s.game.audio.tone(394,.12,'triangle',.16,'world','field','robotBeam');}
  draw(c,x,y){if(!this.hp)return;const warn=this.state==='aviso';if(warn)this.updateAim();
    const signed=warn||this.beam>0,ux=signed?this.ux:this.facing,uy=signed?this.uy:0,ox=x+WHEEL_EYE_X*this.facing,oy=y+WHEEL_EYE_Y;
    if(warn){
      const time=1-this.wind;
      for(let n=17;n<this.line;n+=10){const d=Math.min(4,this.line-n);L(c,ox+n*ux,oy+n*uy,ox+(n+d)*ux,oy+(n+d)*uy,time>.65?'#ffc779':'#c59471',1);}
      R(c,x-10,y-31,20,4,'#19272d');R(c,x-9,y-30,Math.max(1,Math.ceil(18*time)),2,'#ffbd72');
    }
    if(this.beam>0){L(c,ox,oy,ox+ux*this.line,oy+uy*this.line,'#b24d66',5);L(c,ox,oy,ox+ux*this.line,oy+uy*this.line,'#ffe4ab',2);}
    wheelArt(c,x,y,this,ux,uy);
  }
}

export function createRoster(p,b,ramp,post){const list=[];if(!b.danger&&!b.fortress)return list;
  // 1.7.46 · La fortaleza multiplica el cupo de cada zona (×5, con tope) y mantiene
  // una guarnición exterior completa aun con peligro natural cero. El nivel de peligro
  // permanece intacto; el número final nunca queda por debajo de 3× un mundo normal.
  const caveBase=b.danger===0?0:b.danger===1?2:3,
    surfaceBase=b.fortress?3:(b.danger===2?3:0);
  for(const [zone,base,salt] of [['cave',caveBase,0x49673219],['surface',surfaceBase,0x10539da7]]){
    let n=fortQuota(b,zone,base);
    if(b.fortress&&zone==='surface'&&!n)n=1;
    surveySpots(p,zone,n,salt,ramp,post).forEach((spot,i)=>list.push(new Flyer(p,spot,'D/'+zone+'/'+i)));
  }
  // Ruedas: las de siempre y, en la fortaleza, las del cupo ampliado. Una fortaleza de
  // peligro bajo también deja una rueda de guardia en la superficie.
  for(const [zone,salt] of [['cave',0x6c71ab3],['surface',0x5fe1d92]]){
    if(zone==='cave'&&!b.danger)continue;
    if(zone==='surface'&&b.danger!==2&&!b.fortress)continue;
    const base=zone==='surface'&&b.fortress?2:1,
      n=fortQuota(b,zone,base);
    surveySpots(p,zone,n,salt,ramp,post,list.filter(a=>a.zone===zone)).forEach((spot,i)=>list.push(new Monocycle(p,spot,'R/'+zone+'/'+i)));
  }
  return list;
}
export function drawRoster(c,s,cx,cy,w,h){for(const a of s.field?.robots||[]){if(a.state==='inactiva')continue;
  const x=Math.round(wrapDelta(cx,a.x,s.planet.width)),y=Math.round(a.y-cy);const margin=a.kind==='wheel'&&(a.state==='aviso'||a.beam>0)?235:40;if(x< -margin||x>w+margin||y< -margin||y>h+margin)continue;a.draw(c,x,y);}}
