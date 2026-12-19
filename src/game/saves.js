/**
 * Partidas guardadas: tres espacios persistentes con fecha, hora y miniatura.
 * Todo el acceso al almacenamiento va protegido: Webxdc puede denegarlo y el
 * juego debe seguir funcionando igual.
 */

import { readSaveFile,writeSaveFile,saveAge } from './save_file.js';
export const SLOT_COUNT = 3;
/**
 * 1.6.6 · Espacio automático: un índice **fuera** de los seis de siempre (tres
 * locales y tres importados) para no robarle el sitio a ninguno. Sólo lo
 * escribe el autoguardado.
 */
export const AUTO_INDEX = 6;
const LEGACY_KEY = "voyager.atlas.saves.v1";
// Los clientes 0.x no entienden las etiquetas pre. Nunca dejarles datos nuevos en sus claves.
const PREVIOUS_KEY = "voyager.atlas.saves.v2";
const STORAGE_KEY = "voyager.atlas.saves.v3";
const blank=()=>[null,null,null], pos=i=>Number.isInteger(i)&&i>=0&&i<6;
const isRec=r=>r && typeof r==='object' && !Array.isArray(r) && Number.isFinite(r.seed);
function bank(raw,imports){if(raw==null)return blank();const a=JSON.parse(raw);if(!Array.isArray(a)||a.length!==3||!a.every(r=>r===null||(imports?isRec(r?.record)&&Number.isFinite(r.played):isRec(r))))throw Error('invalid');return a;}
// Un timestamp futuro es un dato corrupto para ordenar, no una fecha que deba
// propagarse a la siguiente escritura. No se modifica el registro original.
function timeValue(value,now){return Number.isFinite(value)&&value>=0&&value<=now?value:0;}
function orderValue(r){return Number.isSafeInteger(r?.saveOrder)&&r.saveOrder>=0?r.saveOrder:0;}


function bytesToBase64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  try {
    return globalThis.btoa ? globalThis.btoa(s) : s;
  } catch {
    return s;
  }
}

function base64ToBytes(text) {
  try {
    const raw = globalThis.atob ? globalThis.atob(text) : text;
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return {
    date:
      date.getFullYear() +
      "-" +
      p(date.getMonth() + 1) +
      "-" +
      p(date.getDate()),
    time: p(date.getHours()) + ":" + p(date.getMinutes()),
    ts: date.getTime(),
  };
}

export class SaveSystem {
  constructor(storage,key=STORAGE_KEY,version=globalThis.VOYAGER_VERSION){
    this.storage=storage;this.key=key;this.version=version;this.importKey=key+'.imports.1';
    this.available=!!storage;this.slots=blank();this.imports=blank();this.thumbs=Array(6).fill(null);
    this.raw=[null,null,null];this.inherited=[null,null,null];this.bad=[false,false,false];this.cross=null;
    this.auto=null;
    try{const raw=this.storage?.getItem(this.bucket(AUTO_INDEX));const rec=raw?JSON.parse(raw):null;
      const ok=rec&&Number.isFinite(rec.seed)?rec:null;
      if(ok&&!['invalid','future'].includes(saveAge(ok,this.version)))this.auto=ok;
      if(ok?.thumb)this.thumbs[7]=makeThumbImage(ok.thumb);
    }catch{}
    for(let i=0;i<3;i++)try{
      this.raw[i]=this.storage?.getItem(this.bucket(i))??null;
      if(this.raw[i]===null)this.inherited[i]=this.prior(i);
      const src=this.raw[i]??this.inherited[i];
      if(i===2){
        const x=JSON.parse(src??'null');
        if((x?.entry?.v===1 || x?.routeCheckpoint===1&&x.flightLog?.v===1&&typeof x.cuerpo==='string') && x.galaxy?.v===1 && Number.isFinite(x.seed))this.cross=x;
        continue;
      }
      const a=bank(src,!!i);if(i)this.imports=a;else this.slots=a;
      a.forEach((r,j)=>{const thumb=(i?r?.record:r)?.thumb;if(thumb)this.thumbs[3*i+j]=makeThumbImage(thumb);});
    }catch{this.bad[i]=true;if(i!==2)this.available=false;}
  }
  bucket(i,root=this.key){return i===AUTO_INDEX?root+'.auto':root+['','.imports.1','.cross.1'][i];}
  prior(i){
    if(this.key!==STORAGE_KEY)return null;
    return this.storage?.getItem(this.bucket(i,PREVIOUS_KEY))??(i===1?null:this.storage?.getItem(this.bucket(i,LEGACY_KEY))??null);
  }
  // Migración perezosa e independiente: ni el menú ni leer una ranura escriben. Si otra
  // pestaña guardó mientras consultábamos, no copiar una fotografía desfasada.
  writeBucket(i,raw){
    if(!this.storage||this.bad[i])throw Error('storage');
    try{
      if((this.storage.getItem(this.bucket(i))??null)!==this.raw[i] ||
         this.raw[i]===null && this.prior(i)!==this.inherited[i])throw Error('stale');
      this.storage.setItem(this.bucket(i),raw);this.raw[i]=raw;this.inherited[i]=null;
    }catch(e){throw Error(e.message==='stale'?'stale':'storage');}
  }
  // Un banco = un setItem. No publicar un solo cambio en RAM antes de que la escritura entera tenga éxito.
  commit(b,rows){
    this.writeBucket(b,JSON.stringify(rows));
    if(b)this.imports=rows;else this.slots=rows;
    rows.forEach((r,i)=>{const snap=b?r?.record:r,idx=3*b+i;const prev=this.thumbs[idx];if(!snap?.thumb)this.thumbs[idx]=null;else if(prev?.src!==snap.thumb)this.thumbs[idx]=makeThumbImage(snap.thumb);});
  }
  freeImports(){return this.imports.reduce((n,r)=>n+(!r?1:0),0);}
  exportFile(indices){if(!Array.isArray(indices)||new Set(indices).size!==indices.length||indices.some(i=>!pos(i)||!this.get(i)))throw Error('count');return writeSaveFile(indices.map(i=>this.get(i)),this.version);}
  inspectFile(text){return readSaveFile(text,this.version);}
  importFile(text){const recs=this.inspectFile(text);if(recs.length>this.freeImports())throw Error('full');const rows=this.imports.slice(),places=[];
    for(const record of recs){const i=rows.indexOf(null);rows[i]={record,played:0};places.push(3+i);}this.commit(1,rows);return places;
  }
  // Una sola clave atómica, independiente de las tres ranuras. No aceptar el viaje si setItem falla.
  crossing(data) {
    try {
      if (!this.storage) return false;
      if(this.cross&&['invalid','future'].includes(saveAge(this.cross,this.version)))return false;
      const record = { ...data, version:this.version, ...this.nextStamp() };
      this.writeBucket(2, JSON.stringify(record));
      this.cross = record;
      return true;
    } catch {
      return false;
    }
  }
  nextStamp() {
    // `ts` siempre describe el reloj real. `saveOrder` sólo desempata escrituras
    // en el mismo milisegundo y no hereda timestamps futuros de otra partida.
    return { ...stamp(), saveOrder:this.nextOrder() };
  }
  nextOrder() {
    let max=0;
    const offer=r=>{max=Math.max(max,orderValue(r));};
    for(const r of this.slots)offer(r);
    for(const r of this.imports)offer(r?.record);
    offer(this.cross);offer(this.auto);
    return max<Number.MAX_SAFE_INTEGER?max+1:Number.MAX_SAFE_INTEGER;
  }
  /** 1.6.6 · La partida del autoguardado, o null si no hay o es de otra edición. */
  autoRecord() {
    const r = this.auto;
    if (!r || ['invalid', 'future'].includes(saveAge(r, this.version))) return null;
    return r;
  }
  resumable(r) {
    return !!r && !['invalid','future'].includes(saveAge(r,this.version));
  }
  resumeRecord() {
    const now=Date.now();
    let best=null;
    const offer=(record,played)=>{
      if(!this.resumable(record))return;
      const imported=played!==undefined;
      const raw=imported?played:record?.ts;
      const ts=timeValue(raw,now);
      // Al importar, played=0 significa que todavía no se ha escrito en este
      // banco: no debe heredar la prioridad temporal del archivo de origen.
      const order=imported&&ts===0?0:orderValue(record);
      const candidate={record,ts,order};
      // En empates completos se conserva la prioridad histórica: la primera
      // ranura local, el cruce, el automático y después las importadas.
      if(!best||candidate.ts>best.ts||(candidate.ts===best.ts&&candidate.order>best.order))best=candidate;
    };
    for(const r of this.slots)offer(r);
    offer(this.cross);
    offer(this.autoRecord());
    for(const r of this.imports)offer(r?.record,r?.played);
    return best?.record||null;
  }
  get(i){return i===AUTO_INDEX?this.autoRecord():!pos(i)?null:i<3?this.slots[i]:this.imports[i-3]?.record||null;}
  /** La miniatura del autoguardado, si la hay. */
  autoThumb(){return this.thumbs[7]||null;}
  isEmpty(i){return !this.get(i);}
  hasAny(){return this.slots.some(Boolean)||this.imports.some(Boolean);}
  importedIndex(rec){return rec?this.imports.findIndex(e=>e?.record===rec):-1;}

  /** Indice de la partida mas reciente, o -1 si no hay ninguna. */
  latest() {
    let best = -1,
      bestTs = -Infinity;
    for (let i = 0; i < SLOT_COUNT; i++) {
      const s = this.slots[i];
      if (s && (s.ts || 0) > bestTs) {
        bestTs = s.ts || 0;
        best = i;
      }
    }
    return best;
  }

  /**
   * Guarda una partida en un espacio.
   * @param {number} index 0..2
   * @param {object} data estado del juego (lo produce GameScene.captureState)
   * @param {string} thumb data URL de la miniatura
   */
  save(index, data, thumb) {
    if(index===AUTO_INDEX){
      // 1.6.6 · El autoguardado tiene su propio espacio: no toca las manos.
      const prev=this.autoRecord();
      if(prev&&['invalid','future'].includes(saveAge(prev,this.version)))return null;
      const record={...data,version:this.version, ...this.nextStamp(),thumb:thumb||null};
      // El espacio automático tiene su propia llave y su propio control de
      // escritura: no comparte el «banco de tres» de los manuales.
      try{this.storage.setItem(this.bucket(AUTO_INDEX),JSON.stringify(record));this.auto=record;return record;}catch{return null;}
    }
    if(!pos(index)||index>=3&&this.isEmpty(index)||['invalid','future'].includes(saveAge(this.get(index),this.version)))return null;
    const record={...data,version:this.version, ...this.nextStamp(),thumb:thumb||null};const b=+(index>=3),a=(b?this.imports:this.slots).slice();
    a[index%3]=b?{record,played:record.ts}:record;try{this.commit(b,a);return record;}catch{return null;}
  }
  clear(index){
    if(index===AUTO_INDEX){
      // 1.6.6 · Borrar el autoguardado es quitar esa llave del almacén.
      if(!this.storage)return false;
      try{this.storage.removeItem(this.bucket(AUTO_INDEX));this.auto=null;this.thumbs[7]=null;return true;}catch{return false;}
    }
    if(!pos(index))return false;const b=+(index>=3),a=(b?this.imports:this.slots).slice();a[index%3]=null;try{this.commit(b,a);return true;}catch{return false;}}
  thumbOf(i) {
    return this.thumbs[i] || null;
  }
  /** ¿Hay algo guardado en algún sitio, contando el automático y el cruce? */
  hasAnySave() { return this.hasAny() || !!this.autoRecord() || !!this.cross; }
}

function makeThumbImage(src) {
  if (!src || typeof Image === "undefined") return null;
  const img = new Image();
  img.src = src;
  return img;
}

/** Codifica el mapa de columnas visitadas (Uint8Array) a texto. */
export function encodeVisited(bytes) {
  return bytesToBase64(bytes);
}

/** Decodifica el mapa de columnas visitadas; devuelve null si no es valido. */
export function decodeVisited(text, length) {
  if (!text) return null;
  const bytes = base64ToBytes(text);
  if (!bytes || bytes.length !== length) return null;
  return bytes;
}
