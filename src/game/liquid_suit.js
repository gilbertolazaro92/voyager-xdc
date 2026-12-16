/** Perfil local del líquido contra EVA. Sólo se leen las 1–2 columnas que ocupa el traje,
 * no se visita el depósito entero ni se despierta una sola celda. El origen de EVA son las botas. */
import { TILE } from './world.js';
import { wrap, clamp } from './util.js';
export const SWIM_DEPTH = 3 * TILE;
const EPS = 1e-7;

function columnSample(a, f, hot, o) {
  if (!f?.cells.size) return;
  const half = a.w / 2, left = a.x - half, right = a.x + half;
  const axis = Math.floor(a.x / TILE);
  // El barrido sólido se detiene unas milésimas antes de la roca. De pie en un fondo
  // plano de tres tiles hay exactamente tres: nunca se redondea a EVA en el aire.
  let boots = a.y;
  const floor = Math.round(boots / TILE) * TILE;
  if (a.onGround && Math.abs(floor-boots) < .021 && a.planet.tileAt(axis,floor/TILE)) boots = floor;
  const head = boots-a.h, ya = Math.max(0,Math.floor(head/TILE)), yb = Math.min(f.h-1,Math.floor(boots/TILE));
  let area=0, depth=0, touch=false;
  for (let col=Math.floor(left/TILE); col<=Math.floor((right-EPS)/TILE); col++) {
    const overlap=Math.min(right,(col+1)*TILE)-Math.max(left,col*TILE);
    if(overlap<=0)continue;
    const x=wrap(col,f.w); let edge=boots;
    for(let y=yb;y>=ya;y--){
      if(!f.rows[y])continue;
      const k=y*f.w+x,n=f.at(k);if(!n||f.sheet?.locked.has(k))continue;
      const bottom=(y+1)*TILE, top=bottom-n;
      const hi=Math.min(boots,bottom),lo=Math.max(head,top);
      if(boots>=top && head<bottom)touch=true;
      if(hi<=lo)continue;
      area+=overlap*(hi-lo);
      // Una salpicadura separada por aire no se suma a la columna desde las botas.
      if(col===axis && hi>=edge-EPS && lo<edge)edge=lo;
    }
    if(col===axis)depth=boots-edge;
  }
  if(hot){o.lava=area/(a.w*a.h);o.hot=touch;}else o.water=area/(a.w*a.h);
  o.depth=Math.max(o.depth,depth);
}
export function readMedium(a,o={}) {
  o.water=0;o.lava=0;o.depth=0;o.hot=false;
  if(!a.aboard){columnSample(a,a.planet.water,false,o);columnSample(a,a.planet.lava,true,o);}
  o.fill=clamp(o.water+o.lava,0,1);o.deep=o.depth>=SWIM_DEPTH;
  return o;
}
// El agua conserva exactamente la curva de 0.53.6. La viscosidad térmica
// se aplica sólo a la fracción de EVA que está realmente en lava.
function viscous(m){return m.lava>0 ? Math.min(1,8*m.lava)*m.lava/m.fill : 0;}
export function paceIn(m){return (1-.12*Math.min(1,6*m.fill)-.38*m.fill)*(1-.68*viscous(m));}
export function swimVertical(m,axis){return (axis<0?axis*27:axis>0?axis*31:10)*(1-.69*viscous(m));}
export function strokeRate(m,effort){return (3.1+2.1*effort)*(1-.48*viscous(m));}
