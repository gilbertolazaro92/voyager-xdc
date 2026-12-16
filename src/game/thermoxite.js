import { scaledQuota } from './surface_extent.js';
/** Muestra roja: geología adicional, independiente de las tiradas de iolita y del generador base. */
import { TILE, THERMOXITE, BEDROCK } from './world.js';
import { makeRng, wrapDelta } from './util.js';
import { P, L, R } from './land_ink.js';
export const HEAT_YIELD=5;
export function hotPlanet(b){return b?.kind==='planeta'&&b.zone==='hot'&&b.type==='scorched';}
export function heatSurvey(p,b,berth,old){
  if(!hotPlanet(b))return [];
  const rng=makeRng((b.seed^0x78b4c251)>>>0),n=p.widthTiles,cols=Array.from({length:n},(_,i)=>i),used=new Set(old.map(q=>q.tx)),out=[];
  for(let i=n-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cols[i],cols[j]]=[cols[j],cols[i]];}
  // 12 afloramientos + 12 entre 1 y 3 bloques. Mantener las matrices anteriores, incluido el desembarco.
  const perLayer=scaledQuota(12,b);
  for(let buried=0;buried<2;buried++)for(const gap of [4,2,0])for(const tx of cols){
    if(out.length>=perLayer*(buried+1))break;
    const x=(tx+.5)*TILE,top=p.heightMap[tx];if(used.has(tx)||Math.abs(wrapDelta(x,berth,p.width))<165||Math.abs(wrapDelta(x,p.spawnX,p.width))<140||out.some(q=>Math.abs(wrapDelta(q.tx,tx,n))<=gap))continue;
    const d=buried?1+tx%3:0;let ty=top+d;if(!p.tileAt(tx,ty)||p.tileAt(tx,ty)>=BEDROCK)continue;
    const prior=p.tileAt(tx,ty);p.setTile(tx,ty,THERMOXITE);used.add(tx);out.push({tx,ty,x,top,prior,variant:tx%3});
  }
  return out;
}
export function heatFacet(s,wx,wy){const p=s.planet;for(const q of s.heatVeins||[]){const y=q.ty*TILE;if(p.tileAt(q.tx,q.ty)===THERMOXITE&&p.surfaceAt(q.x)===y&&Math.abs(wrapDelta(q.x,wx,p.width))<=9&&wy>=y-17&&wy<=y+4)return{tx:q.tx,ty:q.ty,tile:THERMOXITE,item:'termoxita',wx:q.x,wy:y-6};}return null;}
export function heatArt(c,s,cx,cy,w,h){const p=s.planet;for(const q of s.heatVeins||[]){const x=Math.round(wrapDelta(cx,q.x,p.width)),wy=q.ty*TILE,y=Math.round(wy-cy);if(x< -13||x>w+13||y< -6||y>h+20||p.tileAt(q.tx,q.ty)!==THERMOXITE||p.surfaceAt(q.x)!==wy)continue;
  // Cristal tabular, rojo granate y cara de rotura clara; no la aguja violeta de la iolita.
  c.save();c.translate(x,y);if(q.variant===1)c.scale(-1,1);P(c,[[-11,2],[-8,-4],[-4,-5],[5,-4],[11,0],[9,3],[-5,4]],'#55333d');
  P(c,[[-6,-2],[-8,-12],[-4,-16],[1,-13],[3,-4],[-1,1]],'#78263e');P(c,[[-6,-11],[-3,-14],[0,-12],[1,-4],[-3,-5]],'#ed574e');L(c,-6,-11,-3,-13,'#ffd19a');L(c,-4,-9,-3,-5,'#ff926a');
  P(c,[[0,-2],[3,-9],[8,-12],[10,-9],[6,-2],[2,0]],'#ac3448');L(c,4,-8,8,-10,'#ffad74');R(c,-8,0,3,1,'#e97c63');c.restore();}}
