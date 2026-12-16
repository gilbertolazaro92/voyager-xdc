import { fieldBudget } from './surface_extent.js';
/** Cubetas templadas y ardientes sobre aire existente. No talla el relieve, no mueve recursos ni avanza el PRNG. */
import { WaterFlow, WATER_FULL } from './water_flow.js';
import { isCold } from './ice_sheet.js';
import { TILE } from './world.js';
import { wrap, wrapDelta } from './util.js';
const mild = b => b==='PRAIRIE' || b==='TEMPLATE';
function naturalPools(s,lava=false,cold=false,existing=null,shores=false) {
  const p=s.planet, w=p.widthTiles, f=existing||new WaterFlow(p,lava);
  const zones=[[p.spawnX,14],[s.ship.berth(s.ship.x),14]];
  if(s.hab) zones.push([s.hab.x,8]);
  if(s.post) zones.push([s.post.base,8]);
  if(s.site) zones.push([s.site.x,10],[s.site.habX+92,13]);
  for(const q of s.ruins) zones.push([q.x,7]);
  for(const g of s.fauna?.groups || []) zones.push([g.site.x,9]);
  for(const v of [...s.veins,...s.heatVeins]) zones.push([v.x,2]);
  if(lava||cold) for(const r of s.field?.robots||[]) if(r.zone==='surface' && Number.isFinite(r.base))zones.push([r.base,4]);
  const allowed=Uint8Array.from(p.biomeMap,(b,x)=>(lava ? b==='HOT_WASTE' : cold ? isCold(b) : mild(b)) && zones.every(([px,rad])=>Math.abs(wrapDelta(px,(x+.5)*TILE,p.width))>rad*TILE));
  // La hierba junto a la orilla se conserva. No sumergir un tronco ni cambiar el índice de los árboles históricos.
  for(const t of p.trees) if(!t.talado)allowed[Math.floor(t.x/TILE)]=0;
  // Primero la selección histórica: las cubetas que ya cabían conservan nivel, masa y orillas.
  // Después buscamos también represas cortas y valles anchos. Nunca se corta ni un bloque.
  const legacy=[], more=[], cap=cold && s.cuerpo.type==='garden' ? 1 : Math.max(1,Math.min(3,Math.ceil(w/256)));
  const bonus=fieldBudget(s.cuerpo);
  const foot=zones[1][0]+wrapDelta(s.ship.x,s.ship.doorFoot,p.width)-18;
  for(let wall=0;wall<w;wall++) for(let top=p.heightMap[wall];top<p.heightMap[(wall+1)%w];top++) {
    let n=0, tiles=0, deep=0, dist=Infinity;
    for(let j=1;j<=41;j++) {
      const x=(wall+j)%w, d=p.heightMap[x]-top;
      if(d<=0) break;
      if(d>6 || !allowed[x] || !p.tileAt(x,top+d)) {n=0;break;}
      n++; tiles+=d; deep=Math.max(deep,d);
      dist=Math.min(dist,Math.abs(wrapDelta(foot,(x+.5)*TILE,p.width))/TILE);
    }
    if(n<2 || n>40)continue; // Tiene pared a ambos lados, incluso si cruza x=0.
    const salt=Math.imul(wall+1,2654435761)^p.seed;
    const q={wall,top,n,dist,rank:Math.min(tiles,28)+deep*2+((salt>>>0)%101)*.016};
    if(n>=3 && n<=24 && tiles>=5 && deep<=4)legacy.push(q);
    more.push(q);
  }
  const used=new Set(); let count=0, nearest=Infinity;
  function install(q,extra) {
    for(let i=-3;i<=q.n+4;i++) if(used.has(wrap(q.wall+i,w)))return false;
    if(extra){
      // No dar por estanca la boca de una cueva: comprobar también la cara lateral de cada escalón.
      for(let j=1;j<=q.n;j++) {const x=wrap(q.wall+j,w);
        for(let y=q.top;y<p.heightMap[x];y++){
          if(p.tileAt(x,y))return false;
          for(const k of [wrap(x-1,w),wrap(x+1,w)])if(y>=p.heightMap[k]&&!p.tileAt(k,y))return false;
        }
      }
    }
    for(let i=1;i<=q.n;i++){const x=(q.wall+i)%w;used.add(x);
      for(let y=q.top;y<p.heightMap[x];y++)if(!p.tileAt(x,y))f.put(y*w+x,WATER_FULL);
    }
    count++;nearest=Math.min(nearest,q.dist);return true;
  }
  const byVolume=(a,b)=>b.rank-a.rank || a.wall-b.wall || a.top-b.top;
  for(const q of legacy.sort(byVolume)){install(q,false);if(count>=cap)break;}
  // Sin ampliación: selección histórica. El diario 0.53.9 puede pedir su única ayuda de proximidad.
  // En una superficie extra sí se buscan varias paradas físicas, sin tocar ninguna pared.
  if(!shores && !bonus)return f.cells.size ? f : null;
  const limit=(cold && s.cuerpo.type==='garden') ? 1+Math.min(1,bonus) : Math.min(4,Math.max(1,Math.ceil(w/200)))+bonus;
  if((bonus || nearest>48) && count<limit){
    more.sort((a,b)=>Math.floor(a.dist/16)-Math.floor(b.dist/16) || byVolume(a,b));
    for(const q of more){install(q,true);if(count>=limit || (!bonus && nearest<=48))break;}
  }
  return f.cells.size ? f : null; // Los recipientes nacen en equilibrio; cero cola o temporizadores.
}
export function surfaceWater(s,own,loadingCurrent,shores=false) {
  if(own?.water) return WaterFlow.read(s.planet,own.water); // nunca rellenar un registro vacío, inválido o ya drenado
  if(own || loadingCurrent || s.cuerpo.kind!=='planeta')return null;
  if(s.cuerpo.type==='frozen')return naturalPools(s,false,true,null,shores);
  if(s.cuerpo.type!=='garden')return null;
  // La tundra tiene cupo propio: no desplaza el agua abierta.
  return naturalPools(s,false,true,naturalPools(s,false,false,null,shores),shores);
}

export function surfaceLava(s,own,loadingCurrent,shores=false) {
  const p=s.planet;
  if(own?.lava) {
    const l=WaterFlow.read(p,own.lava,true,p.water||null); if(l && p.water)p.water.other=l;
    return l; // Fallar en seco, sin sustituir datos antiguos o invadir el agua restaurada.
  }
  if(own || loadingCurrent || s.cuerpo.kind!=='planeta' || s.cuerpo.type!=='scorched' || s.cuerpo.zone!=='hot')return null;
  return naturalPools(s,true,false,null,shores);
}
