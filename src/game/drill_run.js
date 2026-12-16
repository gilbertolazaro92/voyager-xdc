/** Elección local para la broca. La extracción real sigue en GameScene.romperTile.
 * Coordenadas cilíndricas. Sólo el primer blanco imantado puede estar en una diagonal.
 */
import { TILE, AIR } from './world.js';
import { tileDrop, tileAlAlcance } from './mining.js';
import { wrap, wrapDelta } from './util.js';
const SIDES = [[0,-1],[-1,0],[1,0],[0,1]],
  NEAR = [...SIDES,[-1,-1],[1,-1],[-1,1],[1,1]];
function best(p,e,aim,x0,y0,offsets,limit,available) {
  let goal=null, score=Infinity, tie=Infinity;
  for (const [ix,iy] of offsets) {
    const tx=wrap(x0+ix,p.widthTiles), ty=y0+iy;
    if (ty<0 || ty>=p.heightTiles || !tileAlAlcance(p,e.x,e.y,tx,ty,e.facing)) continue;
    const x=(tx+.5)*TILE, y=(ty+.5)*TILE, d=wrapDelta(aim.x,x,p.width)**2+(aim.y-y)**2;
    if (d>limit || d>score+1e-7) continue;
    const tile=p.tileAt(tx,ty), item=tileDrop(tile);
    if (!item || !available(tx,ty,item)) continue;
    const de=wrapDelta(e.x,x,p.width)**2+(e.y-y)**2;
    // Último empate exacto: orden fijo de los lados; nunca Array.sort ni azar de planeta.
    if (goal && Math.abs(d-score)<1e-7 && de>=tie-1e-7) continue;
    goal={tx,ty,tile,item,clase:'tile',cerca:true,desdePuntero:true}; score=d; tie=de;
  }
  return goal;
}
export function snapDrill(p,e,aim,available) {
  const tx=Math.floor(wrap(aim.x,p.width)/TILE),ty=Math.floor(aim.y/TILE);
  if (ty<0 || ty>=p.heightTiles || p.tileAt(tx,ty)!==AIR) return null;
  return best(p,e,aim,tx,ty,NEAR,(1.22*TILE)**2,available);
}
export function nextDrill(p,e,aim,last,available) {
  return best(p,e,aim,last.tx,last.ty,SIDES,Infinity,available);
}
