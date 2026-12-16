/** Dos especies de observación. No son objetivos de FieldCombat ni objetos del inventario. */
import { wrap, wrapDelta, makeRng } from './util.js';
import { meadowSites, pocketMeadow } from './prairie_sites.js';

import { sailStep } from './sail_route.js';
import { hoofOffset, herdStep } from './meadow_herd.js';
// La silueta y la física toman exactamente la misma huella redondeada.
export function reedHoof(a,toe,phase){return hoofOffset(a,toe,phase);}
const TAU=Math.PI*2;
// Se lee el parte real: ningún reloj de lluvia propio, ni siquiera con las partículas desactivadas.
export function grassWeather(w){
  if(!w||w.tipo!=='lluvia')return {soon:false,rain:false,wet:0};
  const left=w.proximo-w.t;
  return {soon:!w.activo&&left>=0&&left<=4, rain:!!w.activo, wet:w.intensidad};
}
function groupAt(p,site){
  const r=makeRng(site.seed), phase=()=>r()*TAU;
  const herd=[-1,1,0].map((side,i)=>{const u=side*38;return {side,young:i===2,u,x:wrap(site.x+u,p.width),y:p.surfaceAt(site.x+u),dir:side||1,phase:phase(),gait:phase(),lift:0,walk:0,hidden:false,mode:'pasto'};});
  const birds=[-1,1].map((side,i)=>({side,u:side*38,x:wrap(site.x+side*38,p.width),y:site.y-65-i*13,dir:side,phase:phase(),fold:0,perch:null,rest:0,clock:0,retry:0,scare:null,mode:'planeo'}));
  let high=Math.min(...site.ground)-47;
  for(const t of p.trees)if(t.kind==='roble'&&!t.talado&&Math.abs(wrapDelta(site.x,t.x,p.width))<94)high=Math.min(high,t.y-t.alto*1.13-2);
  for(const b of birds)b.y=high-(b.side<0?0:13);
  return {site,herd,birds,clock:phase(),active:false,close:false,closed:false,high};
}
export class PrairieLife {
  constructor(p,body,landing){this.planet=p;this.groups=meadowSites(p,body,landing).map(s=>groupAt(p,s));this.flock=this.groups.flatMap(g=>g.birds);}
  settle(s,own,resume) {
    if(this.groups.length)return;
    if((own||resume) && !Number.isInteger(own?.pocketTx))return;
    const site=pocketMeadow(s,own?.pocketTx??null);if(!site)return;
    const g=groupAt(this.planet,site);this.groups.push(g);this.flock.push(...g.birds);
    this.pocketTx=site.tx;
  }
  step(dt,s,view){
    if(!this.groups.length)return;
    const p=this.planet,f=s.ship.aboard?s.ship:s.player,w=grassWeather(s.clima),e=s.ship.free?{x:s.player.x,y:s.player.y-s.player.h*.45}:null;
    for(const g of this.groups){const site=g.site,dx=(x)=>Math.abs(wrapDelta(site.x,x,p.width));
      // Nunca detrás de un puesto construido encima ni en la plataforma de una nave recién aterrizada.
      const blocked=(s.hab&&dx(s.hab.x)<148)||(s.ship.state==='landed'&&dx(s.ship.x)<198);
      g.active=!blocked&&dx(f.x)<view.w*.5+170&&Math.abs(f.y-site.y)<view.h*.6+140;
      if(g.active){g.clock+=dt;herdStep(p,g,w,e,s,dt);}
      for(const b of g.birds)sailStep(p,g,b,this.flock,w,e,s,dt);
    }
  }
}
