import { editionKey, orderEditions } from "./edition.js";
import { validReturns } from './return_ledger.js';
/** Contrato de intercambio. Datos JSON sin código, red ni acceso implícito al almacenamiento. */
export const MAX_SAVE_FILE = 8 * 1024 * 1024;
const marker='Voyager/save-bank', obj=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const fail=k=>{throw new Error(k);};
export function compareVersion(a,b){return orderEditions(a,b);}
export function bornIn(r){return Object.hasOwn(r,'createdWith')?r.createdWith:(r.version??null);}
export function saveAge(r,now){
  if(!r)return 'same';const origin=bornIn(r),writer=r.version;
  const c=[origin,writer].map(v=>v==null?-1:compareVersion(v,now));
  if(c.some(i=>i===null))return 'invalid';if(c.includes(1))return 'future';return c.includes(-1)?'old':'same';
}
const crcTable=Uint32Array.from({length:256},(_,v)=>{for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1;return v>>>0;});
const utf=s=>new TextEncoder().encode(s);
function sum(s){let v=0xffffffff;for(const b of utf(s))v=crcTable[(v^b)&255]^(v>>>8);return ((v^0xffffffff)>>>0).toString(16).padStart(8,'0');}
function validateTree(root){const pending=[[root,0]];let n=0;while(pending.length){const [v,d]=pending.pop();if(++n>600000||d>48)fail('invalid');if(v===null||typeof v==='boolean'||typeof v==='string')continue;if(typeof v==='number'){if(!Number.isFinite(v)||Math.abs(v)>Number.MAX_SAFE_INTEGER)fail('invalid');continue;}if(typeof v!=='object')fail('invalid');for(const [k,ch] of Object.entries(v)){if(k==='__proto__'||k==='prototype'||k==='constructor'||k.length>160)fail('invalid');pending.push([ch,d+1]);}}}
function validateRecord(r,now){
  if(!obj(r)||!Number.isSafeInteger(r.seed)||Math.abs(r.seed)>0xffffffff||!obj(r.player)||!obj(r.ship))fail('invalid');
  const age=saveAge(r,now);if(age==='future'||age==='invalid')fail(age);
  if(r.returns!=null && !validReturns(r.returns))fail('invalid');
  if(r.thumb!=null && (typeof r.thumb!=='string'||r.thumb.length>300000||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(r.thumb)))fail('invalid');
  if(r.thumb){try{const a=atob(r.thumb.slice(22,22+44));const n=i=>((a.charCodeAt(i)*256+a.charCodeAt(i+1))*256+a.charCodeAt(i+2))*256+a.charCodeAt(i+3);if(a.slice(1,4)!=='PNG'||a.slice(12,16)!=='IHDR'||n(16)<1||n(16)>512||n(20)<1||n(20)>512)fail('invalid');}catch{fail('invalid');}}
  for(const k of ['cuerpo','planetName','planetType','date','time'])if(r[k]!=null && (typeof r[k]!=='string'||r[k].length>160))fail('invalid');
  for(const k of ['galaxy','progreso','yard','leg','equipo'])if(r[k]!=null&&!obj(r[k]))fail('invalid');
  for(const k of ['x','y','vx','vy'])for(const body of [r.player,r.ship])if(body[k]!=null && (!Number.isFinite(body[k])||Math.abs(body[k])>1e7))fail('invalid');
}
export function writeSaveFile(records,now){
  if(!Array.isArray(records)||!records.length||records.length>3)fail('count');if(!editionKey(now))fail('invalid');
  for(const r of records)validateRecord(r,now);const payload={game:marker,format:1,exportedWith:now,saves:records};const s=JSON.stringify({...payload,crc32:sum(JSON.stringify(payload))});if(utf(s).length>MAX_SAVE_FILE)fail('large');return s;
}
export function readSaveFile(s,now){
  if(!editionKey(now))fail('invalid');
  if(typeof s!=='string'||s.length>MAX_SAVE_FILE||utf(s).length>MAX_SAVE_FILE)fail('large');let e;try{e=JSON.parse(s.replace(/^\ufeff/,''));}catch{fail('invalid');}
  if(!obj(e)||e.game!==marker||!Number.isInteger(e.format))fail('invalid');if(e.format>1)fail('future');if(e.format!==1||!editionKey(e.exportedWith))fail('invalid');if(compareVersion(e.exportedWith,now)>0)fail('future');
  if(!Array.isArray(e.saves)||!e.saves.length||e.saves.length>3)fail('count');validateTree(e.saves);for(const r of e.saves)validateRecord(r,now);
  const body={game:marker,format:1,exportedWith:e.exportedWith,saves:e.saves};if(sum(JSON.stringify(body))!==e.crc32)fail('checksum');return e.saves;
}
