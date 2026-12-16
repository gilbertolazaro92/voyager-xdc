/** Caudal finito, independiente de tiles, actores, arte y RNG. Una unidad = 1/16 de bloque.
 * El cilindro cierra en X; los dos límites verticales están cerrados. Sólo la cola despierta se simula. */
export const WATER_FULL = 16;
export const WATER_BUDGET = 48;
export const WATER_PERIOD = 4; // pasos fijos del motor (15 Hz a 60 pasos/s)
export const LAVA_PERIOD = 24; // 2,5 Hz. El agua sigue a 15 Hz.
export const LAVA_FALL = 4;
export const LAVA_SPREAD = 2; // de 16 unidades/celda, por transferencia.
export const SHARED_SLICE = 24;
const REACH = 24;
export class WaterFlow {
  constructor(p, lava = false) {
    this.lava = lava; this.period = lava ? LAVA_PERIOD : WATER_PERIOD;
    this.budget = WATER_BUDGET; this.other = null;
    this.p = p; this.w = p.widthTiles; this.h = p.heightTiles; this.limit = this.w * this.h;
    this.cells = new Map(); this.active = new Set(); this.rows = new Uint16Array(this.h);
    this.batch = new Int32Array(this.budget); this.phase = 0;
  }
  side(k,d) {
    const x = k % this.w;
    return d < 0 ? (x ? k-1 : k+this.w-1) : (x === this.w-1 ? k-this.w+1 : k+1);
  }
  open(k) { return k >= 0 && k < this.limit && this.p.tiles[k] === 0 && !this.sheet?.locked.has(k) && !(this.other && this.other.cells.has(k)); }
  at(k) { return this.cells.get(k) || 0; }
  space(k) { return this.open(k) ? WATER_FULL - this.at(k) : 0; }
  put(k,n) {
    const had = this.cells.has(k);
    if (n) { this.cells.set(k,n); if (!had) this.rows[Math.floor(k/this.w)]++; }
    else if (had) { this.cells.delete(k); this.active.delete(k); this.rows[Math.floor(k/this.w)]--; }
    this.sheet?.changed(k,n);
  }
  wake(k) { if (this.cells.has(k) && !this.sheet?.locked.has(k)) this.active.add(k); }
  around(k) {
    this.wake(k); this.wake(k-this.w); this.wake(k+this.w);
    this.wake(this.side(k,-1)); this.wake(this.side(k,1));
  }
  opened(k) {
    if (!this.cells.size) return;
    this.around(k);
    // Una película de un solo píxel puede haber quedado en reposo junto al borde de una terraza.
    for (const row of [k,k-this.w]) if (this.open(row)) for (const d of [-1,1]) {
      let id=row;
      for(let j=0;j<Math.min(REACH,this.w-1);j++) {id=this.side(id,d);if(!this.open(id))break;this.wake(id);}
    }
  }
  wakeFilm(k) {
    if (!this.open(k) || !this.rows[Math.floor(k/this.w)]) return;
    for(const d of [-1,1]) {let id=k;for(let j=0;j<Math.min(this.w-1,REACH);j++) {
      id=this.side(id,d); if(!this.open(id)) break; if(this.at(id)===1) this.wake(id);
    }}
  }
  move(a,b,n) {
    if (!n || a===b) return;
    // También limita la presión y las salidas por un costado. El resto se queda
    // en origen y alrededor se vuelve a despertar la cola de forma determinista.
    if(this.lava)n=Math.min(n,b===a+this.w?LAVA_FALL:LAVA_SPREAD);
    this.put(a,this.at(a)-n); this.put(b,this.at(b)+n); this.around(a); this.around(b);
    // El otro líquido puede ocupar un hueco libre, nunca uno ocupado (tampoco una película).
    // Sin reacciones ni sustitución de masa. Despertar sólo las filas que podrían acceder a la vacante.
    if(this.other && !this.at(a) && (this.other.rows[Math.floor(a/this.w)] || this.other.rows[Math.floor(a/this.w)-1] || this.other.rows[Math.floor(a/this.w)+1])) this.other.opened(a);
    // Una boca puede desbloquearse al vaciarse su columna, no sólo por el golpe de broca.
    if(b===a+this.w && !this.at(a)){this.wakeFilm(a);this.wakeFilm(a-this.w);}
  }
  visit(k) {
    const n=this.at(k); if (!n || this.sheet?.locked.has(k)) return;
    const below=k+this.w, fall=this.space(below);
    if (fall) {this.move(k,below,Math.min(n,fall));return;}
    const dir=(k&1)?1:-1, a=this.side(k,dir), b=this.side(k,-dir);
    const an=this.open(a)?this.at(a):WATER_FULL, bn=this.open(b)?this.at(b):WATER_FULL;
    if (an<WATER_FULL && this.space(a+this.w)) {this.move(k,a,Math.min(n,WATER_FULL-an));return;}
    if (bn<WATER_FULL && this.space(b+this.w)) {this.move(k,b,Math.min(n,WATER_FULL-bn));return;}
    const low=Math.min(an,bn);
    if (n-low>=2) {this.move(k,an===low?a:b,(n-low)>>1);return;}
    if (n===WATER_FULL && low===WATER_FULL) return;
    // Presión a través de líquido contiguo: evita que una escalera de diferencias de un píxel
    // se quede congelada. Sobre suelo seco una gota avanza sólo a la primera celda seca.
    let lo=k, hi=k, ln=n, hn=n, drain=-1, best=REACH+1, firstDry=-1;
    for (const d of [dir,-dir]) {
      let id=k, dry=-1;
      for(let j=1;j<=Math.min(REACH,this.w-1);j++) {
        id=this.side(id,d); if (!this.open(id)) break;
        const v=this.at(id);
        if(dry<0){if(v<ln){ln=v;lo=id;} if(v>hn){hn=v;hi=id;} if(!v)dry=id;}
        if(this.space(id+this.w)) {if(j<best){best=j;drain=id;firstDry=dry;}break;}
        if(dry>=0 && n>1) break;
      }
    }
    if(drain>=0) {
      const dest=firstDry>=0?firstDry:(this.space(drain)?drain:drain+this.w);
      this.move(k,dest,Math.min(n,this.space(dest))); return;
    }
    if(hn-ln>=2) this.move(hi,lo,(hn-ln)>>1);
  }
  tick(cap = this.budget) {
    if(cap<=0)return 0;
    let n=0;
    for(const id of this.active){this.batch[n++]=id;this.active.delete(id);if(n===cap)break;}
    for(let i=0;i<n;i++)this.visit(this.batch[i]);
    return n;
  }
  step(cap = this.budget) {
    if (!this.active.size) {this.phase=0;return 0;}
    if (++this.phase<this.period) return 0;
    this.phase=0; return this.tick(cap);
  }
  snapshot() {
    // Deltas en base 36: una sola lista pequeña por cuerpo; las celdas sólidas no se vuelcan.
    let last=0, total=0; const packed=[];
    for(const k of [...this.cells.keys()].sort((a,b)=>a-b)) {
      const v=this.at(k); packed.push(((k-last)*16+v-1).toString(36)); last=k; total+=v;
    }
    return {v:1, ...(this.lava ? {k:'lava'} : {}), seed:this.p.seed, w:this.w,h:this.h, mass:total, c:packed.join('.'), q:[...this.active], t:this.phase};
  }
  static read(p,s,lava=false,other=null) {
    const f=new WaterFlow(p,lava);f.other=other;
    if(s?.k !== (lava ? 'lava' : undefined))return null;
    if(s?.v!==1 || s.seed!==p.seed || s.w!==f.w || s.h!==f.h || typeof s.c!=='string' || s.c.length>f.limit*6 ||
       !Array.isArray(s.q) || s.q.length>f.limit || !Number.isInteger(s.t) || s.t<0 || s.t>=f.period) return null;
    let k=0, mass=0;
    for(const tok of s.c?s.c.split('.'):[]) {
      if(!/^[0-9a-z]{1,6}$/.test(tok))return null;
      const v=parseInt(tok,36), n=v%16+1;k+=Math.floor(v/16);
      if (!f.open(k) || f.cells.has(k)) return null;
      f.put(k,n);mass+=n;
    }
    if(mass!==s.mass || s.q.some(id=>!f.cells.has(id)))return null;
    f.active=new Set(s.q); if(f.active.size!==s.q.length)return null;
    f.phase=s.t;return f;
  }
}

// Dos colas independientes con presupuesto GLOBAL. En el paso coincidente se reservan hasta 24 plazas a la lava. Si un caudal no las usa, el otro aprovecha el resto.
// Sin líquido contrario, el agua reproduce la secuencia 0.53.0 y conserva su registro v1 byte a byte.
export function stepLiquids(p) {
  const w=p.water, l=p.lava;
  if(!w)return l ? l.step() : 0;
  if(!l)return w.step();
  const reserve=l.phase+1>=l.period ? Math.min(SHARED_SLICE,l.active.size) : 0;
  const visited=w.step(WATER_BUDGET-reserve);
  return visited+l.step(WATER_BUDGET-visited);
}
