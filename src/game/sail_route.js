/** Una sola trayectoria física por velaria, incluso fuera de cámara. No hay población por bioma. */
import { wrap, wrapDelta, clamp } from './util.js';
import { crown, perchValid } from './prairie_sites.js';
const T=16, caches=new WeakMap();
function treesNear(p,x,range,fn){
  const n=p.widthTiles,list=p.trees||[];let c=caches.get(p);
  if(!c||c.list!==list||c.count!==list.length){
    const cols=new Map();for(const t of list){const k=wrap(Math.floor(t.x/T),n);if(!cols.has(k))cols.set(k,[]);cols.get(k).push(t);}
    c={cols,list,count:list.length};caches.set(p,c);
  }
  const col=Math.floor(wrap(x,p.width)/T),r=Math.ceil(range/T);
  for(let j=-r;j<=r;j++){const ts=c.cols.get(wrap(col+j,n));if(ts)for(const t of ts)if(!t.talado&&t.fase===2&&p.surfaceAt(t.x)===t.y)fn(t);}
}
function distance(p,a,b){return Math.hypot(wrapDelta(a.x,b.x,p.width),a.y-b.y);}
function clearOfBase(p,s,x){return !(s.hab&&Math.abs(wrapDelta(x,s.hab.x,p.width))<91)&&!(s.ship.state==='landed'&&Math.abs(wrapDelta(x,s.ship.x,p.width))<113);}
// Se comprueba sólo alrededor del ave, no del observador ni del claro de nacimiento.
export function landingFor(p,b,birds,s,wet,e,old){
  let best=null,score=-Infinity;const evaluate=(q)=>{
    const dx=wrapDelta(b.x,q.x,p.width),d=Math.hypot(dx,q.y-b.y);
    if(d>202||!clearOfBase(p,s,q.x)||(old&&distance(p,old,q)<27)||(e&&distance(p,e,q)<49)||birds.some(o=>o!==b&&o.perch&&distance(p,o.perch,q)<24))return;
    const v=(q.tree?320:0)-d+.16*b.course*dx;
    if(v>score){score=v;best={...q,world:true};}
  };
  treesNear(p,b.x,150,t=>{for(const q of crown(t,p))evaluate(q);});
  if(best||!wet)return best;
  for(let j=-9;j<=9;j++){const x=wrap((Math.floor(b.x/T)+j+.5)*T,p.width),y=p.surfaceAt(x);if(p.surfaceAt(x-5)===y&&p.surfaceAt(x+5)===y&&p.tileAtPx(x,y+.1))evaluate({x,y,tree:null});}
  return best;
}
function cruiseFloor(p,b,s){let high=Infinity;for(const d of [-12,0,18,36,55])high=Math.min(high,p.surfaceAt(b.x+d*b.course)-48);
  treesNear(p,b.x+b.course*25,49,t=>{high=Math.min(high,t.y-t.alto*(t.kind==='roble'?1.52:1.18)-11);});
  if(!clearOfBase(p,s,b.x))high=Math.min(high,p.surfaceAt(b.x)-102);return high;
}
function move(p,b,dx,y,max,dt){
  const dy=y-b.y,mag=Math.hypot(dx,dy),k=mag?Math.min(1,max*dt/mag):0,x=wrap(b.x+dx*k,p.width),ceiling=p.surfaceAt(x);
  if(ceiling+1<b.y&&Math.abs(dx)>.1){b.y-=max*dt;return;}
  b.x=x;b.y=Math.min(ceiling,b.y+dy*k);if(Math.abs(dx)>.8)b.dir=Math.sign(dx);
}
function release(b,old){b.perch=null;b.reason=null;b.avoid=old;b.up=.56;b.mode='traslado';b.retry=.58;b.timer=7.5+1.5*b.phase;}
export function sailStep(p,g,b,all,w,e,s,dt){
  if(!b.course){b.course=b.side;b.id='V/'+g.site.tx+'/'+(b.side<0?'a':'b');b.timer=(b.side<0?6:14)+b.phase*.8;b.up=0;b.airScan=0;b.retry=0;}
  b.clock+=dt;b.retry=Math.max(0,b.retry-dt);b.timer-=dt;b.up=Math.max(0,b.up-dt);
  const bio=p.biomeAt(b.x),rain=(bio==='PRAIRIE'||bio==='TEMPLATE')&&(w.soon||w.rain||w.wet>(b.side<0?.23:.12));
  if(b.perch&&(!perchValid(p,g.site,b.perch)||!clearOfBase(p,s,b.perch.x)||(e&&b.mode==='posada'&&distance(p,e,{x:b.x,y:b.y-5})<43))){const old=b.perch;release(b,old);}
  if(b.perch&&rain)b.reason='lluvia';
  if(b.perch&&!rain&&b.reason==='lluvia'){b.perch=null;b.reason=null;b.timer=8+b.phase;b.mode='planeo';b.avoid=null;}
  if(b.perch&&b.reason==='descanso'&&b.mode==='posada'&&(b.stay-=dt)<=0)release(b,b.perch);
  const wantsRest=b.timer<=0&&!g.birds.some(q=>q!==b&&q.reason==='descanso');
  if(!b.perch&&!b.up&&!b.retry&&(rain||wantsRest)){
    const q=landingFor(p,b,all,s,rain,e,b.avoid);b.retry=q?.tree?.kind?1:.95;
    if(q){q.u=wrapDelta(g.site.x,q.x,p.width);b.perch=q;b.reason=rain?'lluvia':'descanso';b.stay=2.8+.28*b.phase;}
    else if(!rain)b.timer=1.8;b.avoid=null;
  }
  let fold=0;
  if(b.perch){const q=b.perch,dx=wrapDelta(b.x,q.x,p.width),d=Math.hypot(dx,b.y-q.y);
    if(d<1){b.x=q.x;b.y=q.y;b.mode='posada';fold=1;b.dir=q.tree?(Math.sign(wrapDelta(q.tree.x,q.x,p.width))||b.course):b.course;}
    else{b.mode='descenso';move(p,b,dx,q.y,72,dt);fold=.6*clamp(1-d/20,0,1);}
  }else{
    b.airScan-=dt;if(b.airScan<=0||!Number.isFinite(b.high)){b.high=cruiseFloor(p,b,s);b.airScan=.19;}
    if(b.up){b.mode='traslado';move(p,b,b.course*5,b.y-18,53,dt);}
    else{b.mode='planeo';const dx=b.course*(39+3*Math.sin(b.clock*.54+b.phase));move(p,b,dx,b.high-8-6*Math.cos(b.clock*.69+b.phase),Math.hypot(dx,clamp(b.high-9-b.y,-65,58)),dt);}
  }
  b.u=wrapDelta(g.site.x,b.x,p.width);b.fold+=clamp(fold-b.fold,-4.8*dt,2.9*dt);
}
