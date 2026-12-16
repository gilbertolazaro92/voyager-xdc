import { fieldBudget } from './surface_extent.js';
/** Territorios de pradera. Se eligen sobre la geología original; la vida no edita el mundo. */
import { TILE, GRASS, DIRT, ICE, SNOW } from './world.js';
import { makeRng, wrap, wrapDelta } from './util.js';
import { plantShape, botanicalHit } from './land_flora.js';

const MARGIN = 6; // 13 columnas íntegras del mismo bioma; incluye alas, patas y posaderos.
export const RANGE = 80;
export function meadowSites(p, body, landing) {
  if (!p || body?.kind !== 'planeta' || body.type !== 'garden' || p.type !== 'garden' || p.sterile) return [];
  const rng = makeRng(p.seed ^ 0x496ac13d), candidates = [], n = p.widthTiles;
  for (let tx=0; tx<n; tx++) {
    const x=(tx+.5)*TILE, noise=rng();
    if (p.biomeMap[tx]!=='PRAIRIE' || Math.abs(wrapDelta(p.spawnX,x,p.width)) < 15*TILE || Math.abs(wrapDelta(landing,x,p.width)) < 17*TILE) continue;
    const ground=[];let ok=true, green=0, steps=0;
    for(let j=-MARGIN;j<=MARGIN;j++) {
      const k=wrap(tx+j,n), h=p.heightMap[k], tile=p.tileAt(k,h);
      if(p.biomeMap[k]!=='PRAIRIE'||tile===SNOW||tile===ICE||(ground.length&&Math.abs(h*TILE-ground[ground.length-1])>TILE)){ok=false;break;}
      if(tile===GRASS||tile===DIRT)green++;
      if(ground.length&&ground[ground.length-1]!==h*TILE)steps+=Math.abs(j)<4?2:1;
      ground.push(h*TILE);
    }
    if(!ok||green<5||Math.max(...ground)-Math.min(...ground)>3*TILE)continue;
    // Un borde arbolado es útil, no un requisito: no plantar un roble artificial.
    let treeBonus=0;for(const t of p.trees){const d=Math.abs(wrapDelta(x,t.x,p.width));if(d<28){treeBonus-=2;break;}if(t.kind==='roble'&&d<95)treeBonus=1.4;}
    candidates.push({tx,x,y:p.surfaceAt(x),ground,rank:noise*5+treeBonus-steps*.55,seed:(p.seed^Math.imul(tx+1,0x487c029b))>>>0});
  }
  candidates.sort((a,b)=>b.rank-a.rank||a.tx-b.tx);
  const limit=2+Math.min(2,fieldBudget(body));
  const chosen=[];for(const q of candidates){if(chosen.every(c=>Math.abs(wrapDelta(c.x,q.x,p.width))>=40*TILE))chosen.push(q);if(chosen.length===limit)break;}
  return chosen;
}

// Un claro corto sólo completa un planeta SIN territorio histórico. Cada una de las siete
// columnas centrales es pradera seca y transitable. El borde de bosque no veta el pasto.
export function pocketMeadow(s, savedTx=null) {
  const p=s.planet, b=s.cuerpo, w=p.widthTiles;
  if(b.kind!=='planeta'||b.type!=='garden'||p.type!=='garden'||p.sterile||!p.biomeMap.includes('PRAIRIE'))return null;
  const load=savedTx!==null;
  if(load && !(Number.isInteger(savedTx)&&savedTx>=0&&savedTx<w))return null;
  const gap=(a,b)=>Math.abs(wrapDelta(a,b,p.width));
  const landing=s.ship.berth(s.ship.x), door=landing+wrapDelta(s.ship.x,s.ship.doorFoot,p.width)-18;
  // La ranura recupera la coordenada original, NO busca otro claro según dónde se haya vaciado el agua.
  const wet=new Set();if(!load)for(const id of p.water?.cells.keys()||[])wet.add(id%w);
  const reserved=[[p.spawnX,15*TILE],[landing,17*TILE]];
  for(const q of s.ruins||[])reserved.push([q.x,10*TILE]);
  for(const q of [...(s.veins||[]),...(s.heatVeins||[])])reserved.push([q.x,6*TILE]);
  if(s.hab)reserved.push([s.hab.x,10*TILE]);
  if(s.post)reserved.push([s.post.base,10*TILE]);
  for(const q of s.field?.robots||[])if(q.zone==='surface')reserved.push([q.base,10*TILE]);
  let best=null;
  for(let tx=load?savedTx:0;tx<(load?savedTx+1:w);tx++) {
    const x=(tx+.5)*TILE;
    if(p.biomeMap[tx]!=='PRAIRIE'||reserved.some(([q,r])=>gap(x,q)<r))continue;
    const ground=[],center=[];let green=0;
    for(let j=-MARGIN;j<=MARGIN;j++){
      const k=wrap(tx+j,w),h=p.heightMap[k],tile=p.tileAt(k,h);ground.push(h*TILE);
      if(Math.abs(j)>3)continue;
      if(p.biomeMap[k]!=='PRAIRIE'||!tile||tile===ICE||tile===SNOW||wet.has(k)||(center.length&&Math.abs(h-center[center.length-1])>1))break;
      if(tile===GRASS||tile===DIRT)green++;center.push(h);
    }
    if(center.length!==7||green<4||Math.max(...center)-Math.min(...center)>3)continue;
    const site={tx,x,y:p.surfaceAt(x),ground,seed:(p.seed^Math.imul(tx+1,0x487c029b))>>>0,compact:true};
    // Cada trípode debe nacer de pie sin correcciones ni desapariciones en el primer fotograma.
    if([[-38,15],[0,9],[38,15]].some(([u,pad])=>meadowFloor(p,site,u,pad)===null))continue;
    const rank=green*2+makeRng(site.seed)()*2-gap(door,x)/(6*TILE);
    if(!best||rank>best.rank)best={...site,rank};
  }
  return best;
}

// Ningún pie puede apoyarse dentro del subsuelo original ni en un voladizo inventado.
export function meadowFloor(p, site, u, pad=0) {
  if(Math.abs(u)+pad>(site.compact ? 3.5*TILE-.01 : RANGE+8))return null;
  let top=Infinity,bottom=-Infinity;
  for(const d of [-pad,0,pad]){
    const x=site.x+u+d,i=Math.floor((u+d+TILE/2)/TILE)+MARGIN,h=p.surfaceAt(x);
    if(!Number.isFinite(site.ground[i])||p.biomeAt(x)!=='PRAIRIE'||Math.abs(h-site.ground[i])>TILE||!p.tileAtPx(x,h+.1))return null;
    top=Math.min(top,h);bottom=Math.max(bottom,h);
  }
  return bottom-top<=TILE?top:null;
}

// Los posaderos arbóreos usan la misma máscara botánica que el puntero de la broca.
// No depende del viento ni del preset; la variante de brisa sólo separa unas hojas un píxel.
const crownCache=new WeakMap();
export function crown(t,p){
  if(crownCache.has(t))return crownCache.get(t);
  const sh=plantShape(t,p.biomeAt(t.x)),points=[];
  for(const frac of [-.21,0,.21]){
    const dx=Math.round(sh.W*frac);let prev=0;
    for(let dy=-sh.y0;dy<-sh.H*.3;dy++){
      const contact=botanicalHit(sh,dx,dy)&&botanicalHit(sh,dx+1,dy);
      if(contact&&prev){points.push({x:wrap(t.x+dx,p.width),y:t.y+dy-1,tree:t});break;}prev=contact;
    }
  }
  crownCache.set(t,points);return points;
}
export function perchValid(p,site,q){
  if(!q)return false;
  if(q.tree)return !q.tree.talado && q.tree.fase===2 && p.surfaceAt(q.tree.x)===q.tree.y;
  if(q.world)return p.surfaceAt(q.x)===q.y && p.surfaceAt(q.x-5)===q.y && p.surfaceAt(q.x+5)===q.y && !!p.tileAtPx(q.x,q.y+.1);
  return meadowFloor(p,site,q.u,2)===q.y && p.surfaceAt(q.x-2)===p.surfaceAt(q.x+2);
}
export function findPerch(p,site,b,partner,avoid=null,old=null){
  let best=null,score=-Infinity;
  const evaluate=(q,branch)=>{
    const u=wrapDelta(site.x,q.x,p.width);
    if(Math.abs(u)>RANGE||p.biomeAt(q.x)!=='PRAIRIE'||!branch&&Math.abs(u)<32)return;
    const d=(o)=>Math.hypot(wrapDelta(o.x,q.x,p.width),q.y-o.y);
    if((old&&d(old)<25)||(avoid&&d(avoid)<49)||(partner?.perch&&d(partner.perch)<36))return;
    const rank=(branch?300:0)-Math.abs(u-b.side*52)*.2-Math.hypot(b.u-u,b.y-q.y)*.055;
    if(rank>score){score=rank;best={...q,u};}
  };
  for(const t of p.trees)if(!t.talado&&t.kind==='roble'&&t.fase===2&&p.surfaceAt(t.x)===t.y&&Math.abs(wrapDelta(site.x,t.x,p.width))<=100&&p.biomeAt(t.x)==='PRAIRIE')for(const q of crown(t,p))evaluate(q,true);
  if(best)return best;
  for(let u=-RANGE;u<=RANGE;u+=4){const y=meadowFloor(p,site,u,2),x=wrap(site.x+u,p.width);if(y!==null&&p.surfaceAt(x-2)===p.surfaceAt(x+2))evaluate({x,y,tree:null},false);}
  return best;
}
