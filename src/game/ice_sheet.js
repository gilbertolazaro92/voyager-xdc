/** La fila expuesta cambia de fase, no de dueño: cada unidad sigue en WaterFlow v1 exactamente una vez.
 * Una tapa por columna fría. Las consultas de EVA nunca cambian el terreno, el aterrizaje de Alondra ni el inventario. */
import { TILE } from './world.js';
import { wrap, wrapDelta } from './util.js';
export const FREEZE_WAIT=120; // pasos de superficie con el agua en reposo: dos segundos a 60 Hz
export const FREEZE_BUDGET=4;
export const isCold=b=>b==='TUNDRA'||b==='ICE_WASTE';
const EPS=.00001;
export class IceSheet {
  constructor(f) {
    this.f=f;this.p=f.p;this.w=f.w;this.cols=new Map();this.locked=new Set();this.wait=new Map();this.clock=0;this.flash=null;
    for(const k of f.cells.keys())if(isCold(this.p.biomeMap[k%this.w]))this.index(k,true);
  }
  index(k,wet) {
    const x=k%this.w;let c=this.cols.get(x);
    if(!c){if(!wet)return null;c={keys:new Set(),top:k,lid:-1};this.cols.set(x,c);}
    if(wet){c.keys.add(k);c.top=Math.min(c.top,k);}
    else if(c.keys.delete(k)&&c.top===k){c.top=Infinity;for(const id of c.keys)if(id<c.top)c.top=id;}
    return c;
  }
  queue(x){this.wait.delete(x);this.wait.set(x,this.clock+FREEZE_WAIT);}
  skyBed(k){
    const f=this.f, x=k%this.w, y=Math.floor(k/this.w), ground=this.p.heightMap[x];
    if(!Number.isFinite(y)||!(y<ground)||this.p.tiles[k]!==0||!f.at(k)||f.other?.at(k-this.w))return false;
    // Una columna en caída no es una laguna: el agua debe estar apoyada hasta el primer suelo.
    for(let row=y+1;row<ground;row++)if(f.at(row*this.w+x)!==TILE)return false;
    return true;
  }
  topY(k){return (Math.floor(k/this.w)+1)*TILE-this.f.at(k);}
  blocked(x,k,a){
    if(!a||a.aboard)return false;
    const d=Math.abs(wrapDelta((x+.5)*TILE,a.x,this.w*TILE));
    return d<(a.w+TILE)*.5-EPS && a.y>=this.topY(k)-EPS && a.y-a.h<this.p.heightMap[x]*TILE+EPS;
  }
  close(c){c.lid=c.top;this.locked.add(c.lid);this.f.active.delete(c.lid);}
  unseal(x){
    const c=this.cols.get(x);if(!c||c.lid<0)return false;
    const k=c.lid;c.lid=-1;this.locked.delete(k);this.queue(x);this.f.opened(k);return true;
  }
  changed(k,n){
    const x=k%this.w;if(!isCold(this.p.biomeMap[x]))return;
    const c=this.index(k,!!n);if(!c)return;
    // Si se socava una columna, no dejar una costra suspendida ni congelar la siguiente fila por debajo.
    if(c.lid>=0 && (c.lid!==c.top || k===c.lid || k>c.lid && Math.floor(k/this.w)<this.p.heightMap[x] && n<TILE))this.unseal(x);
    if(!c.keys.size){this.wait.delete(x);this.cols.delete(x);}else if(c.lid<0)this.queue(x);
  }
  terrain(x,y){
    const c=this.cols.get(x);if(!c)return;
    if(c.lid>=0 && y<=this.p.heightMap[x])this.unseal(x);
    if(c.lid<0)this.queue(x);
  }
  start(old){for(const [x,c] of this.cols){if(!old && !this.f.active.size && this.skyBed(c.top))this.close(c);else this.queue(x);}}
  // La distancia de caída se mide contra el plano real de apoyo, no contra el píxel redondeado de la cámara.
  // Sólo se abren las columnas que tocan las botas; una pared o una placa contigua no propagan la fractura.
  breakUnder(x,boots,width,origin){
    if(!this.locked.size||!Number.isFinite(origin))return false;
    let broke=false;
    for(let i=Math.floor((x-width/2+EPS)/TILE);i<=Math.floor((x+width/2-EPS)/TILE);i++){
      const tx=wrap(i,this.w),c=this.cols.get(tx);if(!c||c.lid<0)continue;
      const surface=this.topY(c.lid);
      if(Math.abs(boots-surface)<=.021 && surface-origin>5*TILE){
        this.unseal(tx);broke=true;this.flash={x,y:surface,t:0};
      }
    }return broke;
  }
  step(a){
    if(this.flash && ++this.flash.t>=24)this.flash=null;
    if(!this.wait.size){this.clock=0;return 0;}
    if(this.f.active.size)return 0; // Ninguna lámina nueva durante una cascada o un derrame pendiente.
    this.clock++;let n=0;
    for(const [x,due] of this.wait){
      if(due>this.clock||n===FREEZE_BUDGET)break;
      this.wait.delete(x);n++;const c=this.cols.get(x);if(!c||c.lid>=0||!this.skyBed(c.top))continue;
      if(this.blocked(x,c.top,a)){this.queue(x);continue;}this.close(c);
    }
    return n;
  }
  surface(left,right){
    let y=Infinity;for(let i=Math.floor(left/TILE);i<=Math.floor((right-EPS)/TILE);i++){
      const c=this.cols.get(wrap(i,this.w));if(c?.lid>=0)y=Math.min(y,this.topY(c.lid));
    }return y;
  }
  intersects(x,boots,w,h){
    for(let i=Math.floor((x-w/2+EPS)/TILE);i<=Math.floor((x+w/2-EPS)/TILE);i++){
      const c=this.cols.get(wrap(i,this.w));if(c?.lid>=0 && boots>this.topY(c.lid)+EPS && boots-h<(Math.floor(c.lid/this.w)+1)*TILE-EPS)return true;
    }return false;
  }
  snapshot(){
    if(!this.wait.size&&!this.locked.size)return null;
    return {v:1,seed:this.p.seed,w:this.w,h:this.f.h,c:[...this.locked].sort((a,b)=>a-b),q:[...this.wait].map(([x,t])=>[x,Math.max(0,t-this.clock)])};
  }
  restore(s){
    if(s?.v!==1||s.seed!==this.p.seed||s.w!==this.w||s.h!==this.f.h||!Array.isArray(s.c)||!Array.isArray(s.q)||s.c.length+s.q.length>this.w)return false;
    // Validar el registro entero antes de cambiar colisiones; un registro inválido no modifica la masa.
    const used=new Set();let prev=0;
    for(const k of s.c){const x=k%this.w;if(!Number.isInteger(k)||used.has(x)||this.cols.get(x)?.top!==k||!this.skyBed(k)||this.f.active.has(k))return false;used.add(x);}
    for(const row of s.q){if(!Array.isArray(row)||row.length!==2)return false;const [x,t]=row;
      if(!Number.isInteger(x)||!this.cols.has(x)||used.has(x)||!Number.isInteger(t)||t<prev||t>FREEZE_WAIT)return false;used.add(x);prev=t;}
    for(const k of s.c)this.close(this.cols.get(k%this.w));for(const [x,t] of s.q)this.wait.set(x,t);return true;
  }
}
export function attachSheet(p,own,loading){
  const f=p.water;if(!f||!p.biomeMap.some(isCold))return null;
  const sheet=f.sheet=new IceSheet(f);
  if(own?.frost)sheet.restore(own.frost); // Datos dañados: conservar toda el agua, no inventar hielo.
  else sheet.start(!!own||!!loading);
  return sheet;
}
