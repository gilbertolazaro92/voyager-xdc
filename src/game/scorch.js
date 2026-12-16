/** Memoria visual por placa. No es un estado de daño: nunca escribe salud, escudo,
 * terreno ni caudal. Las coordenadas son locales al traje aun al cruzar el cilindro. */
import { TILE } from './world.js';
import { wrap } from './util.js';
import { SpriteEVA } from './eva_model.js';
export const SOOT_SECONDS = 2.4;
export const SEAM_SECONDS = 1.15;
const N=SpriteEVA.plateCount,E=1e-7;

// Sólo el rectángulo de EVA (unas pocas columnas), incluidas las celdas parciales.
function volumes(a,x0,x1,y0,y1,visit){
  const f=a.planet.lava;if(!f?.cells.size)return;
  const first=Math.max(0,Math.floor(y0/TILE)),last=Math.min(f.h-1,Math.floor((y1+E)/TILE));
  for(let i=Math.floor(x0/TILE);i<=Math.floor((x1-E)/TILE);i++){
    const col=wrap(i,f.w);
    for(let j=first;j<=last;j++){
      if(!f.rows[j])continue;
      const k=j*f.w+col,n=f.at(k);if(!n)continue;
      const bottom=(j+1)*TILE,top=bottom-n;if(top>y1+E||bottom<=y0)continue;
      visit(i*TILE,(i+1)*TILE,top,bottom);
    }
  }
}
function gap(a,b,lo,hi){return Math.max(0,lo-b,a-hi);}
function wetPlates(a,rig){
  const half=a.w/2,head=a.y-a.h;
  let l=-half,r=half,t=-a.h,b=0,mask=0,closest=-1,best=Infinity;
  for(const q of rig){l=Math.min(l,q.x-q.rx);r=Math.max(r,q.x+q.rx);t=Math.min(t,q.y-q.ry);b=Math.max(b,q.y+q.ry);}
  volumes(a,a.x+l,a.x+r,a.y+t,a.y+b,(x0,x1,y0,y1)=>{
    const body=x1>a.x-half && x0<a.x+half && y1>head && y0<=a.y+E;
    for(let i=0;i<N;i++){
      const q=rig[i],x=a.x+q.x,y=a.y+q.y;
      const dx=gap(x-q.rx,x+q.rx,x0,x1),dy=gap(y-q.ry,y+q.ry,y0,y1);
      if(!dx&&!dy)mask|=1<<i;
      // El colisionador y la suela rasterizada no siempre coinciden (un pie en
      // el aire, holgura del barrido). Una tangencia enciende la pieza más próxima.
      const d=dx*dx+dy*dy;if(body&&d<best){best=d;closest=i;}
    }
  });
  return mask || (closest<0?0:1<<closest);
}
export function readScorch(o){
  if(o?.v!==1||!Array.isArray(o.p)||o.p.length!==N||
    !o.p.every(v=>Number.isFinite(v)&&v>=0&&v<=SOOT_SECONDS))return null;
  return o.p.some(v=>v>0)?o.p.slice():null;
}
export function stepScorch(a,dt,pose){
  if(a.aboard){a.scorch=null;return;}
  const hit=pose?wetPlates(a,SpriteEVA.plates(pose)):0;
  if(!a.scorch&&!hit)return;
  const s=a.scorch||(a.scorch=new Array(N).fill(0));let alive=false;
  for(let i=0;i<N;i++){
    let v=hit&(1<<i)?SOOT_SECONDS:s[i]-dt;s[i]=v>1e-8?v:0;alive=alive||s[i]>0;
  }
  if(!alive)a.scorch=null;
}
// Aire real: ni llamas dentro de la roca ni lenguas de fuego bajo el agua/lava.
export function airForFlame(p,x,y){
  const col=wrap(Math.floor(x/TILE),p.widthTiles),row=Math.floor(y/TILE);
  if(p.tileAt(col,row))return false;
  if(row<0)return true;
  const k=row*p.widthTiles+col,below=(row+1)*TILE-y;
  return (p.lava?.at(k)||0)<below && (p.water?.at(k)||0)<below;
}
/** Dos bocas ordenadas, en la intersección traje/superficie, o ninguna.
 * Un fondo profundo no genera fuego sobre la cabeza de una EVA sumergida. */
export function flameRoots(a,rig){
  if(!a.inLava||a.aboard||!a.planet.lava?.cells.size)return [];
  let crown=Infinity,l=-a.w/2,r=a.w/2;for(const q of rig){crown=Math.min(crown,q.y-q.ry);l=Math.min(l,q.x-q.rx);r=Math.max(r,q.x+q.rx);}
  const head=a.y+crown,raw=[],sole=[];
  volumes(a,a.x+l,a.x+r,head,a.y,(x0,x1,lip)=>{
    if(lip<=head+E||!airForFlame(a.planet,(x0+x1)/2,lip-.01))return;
    for(const q of rig){
      if(Math.abs(a.y+q.y-lip)>q.ry+.7)continue;
      const lo=Math.max(x0,a.x+q.x-q.rx),hi=Math.min(x1,a.x+q.x+q.rx);
      if(hi>lo)raw.push({lo,hi,y:lip});
    }
    // Margen físico entre una suela y el barrido en la primera tangencia.
    // Nunca inventar una llama a media altura junto a una pieza que no asoma.
    const lo=Math.max(x0,a.x-a.w/2),hi=Math.min(x1,a.x+a.w/2);
    if(hi>lo&&lip>=a.y-3)sole.push({lo,hi,y:lip});
  });
  const parts=raw.length?raw:sole;if(!parts.length)return [];
  // Repartir sólo sobre intervalos ocupados; el vacío entre dos botas no es traje.
  parts.sort((a,b)=>a.lo-b.lo||a.y-b.y);const spans=[];
  for(const q of parts){const last=spans[spans.length-1];if(last&&last.y===q.y&&last.hi>=q.lo)last.hi=Math.max(last.hi,q.hi);else spans.push(q);}
  const total=spans.reduce((n,v)=>n+v.hi-v.lo,0);
  return [.12,.82].map(f=>{let pos=total*f;for(const v of spans){const w=v.hi-v.lo;if(pos<=w)return {x:v.lo+pos,y:v.y};pos-=w;}
    const v=spans[spans.length-1];return {x:v.hi-E,y:v.y};});
}
