/** Prensa de cubierta: cotización sin efectos, mezcla explícita, extracción y entrega en una sola operación. */
import { Inventory } from './inventory.js';
import { spendable,removeFree } from './reactor_model.js';
import { makeRng } from './util.js';
export const MIX_LOT=8;
export function millSerial(n){return Number.isSafeInteger(n)&&n>=0&&n<0xffffffff?n:0;}
export function millRoll(seed,serial){return makeRng((seed ^ Math.imul(serial+1,0x85ebca6b) ^ 0xe0a51d7)>>>0)()<.5?'termoxita':'iolite';}
export function millQuote(inv,want){const d=spendable(inv,'dirt'),s=spendable(inv,'stone'),lo=Math.max(0,MIX_LOT-s),hi=Math.min(MIX_LOT,d),soil=Math.min(hi,Math.max(lo,Number.isInteger(want)?want:4));return {d,s,lo,hi,soil,stone:MIX_LOT-soil,ready:d+s>=MIX_LOT};}
export function millAt(s){return !!s.yard?.walk&&s.yard.near()?.to==='millHopper';}
export function millTrade(s,want){if(!millAt(s))return {error:'station'};const q=millQuote(s.inventario,want);if(!q.ready)return {error:'short'};const serial=millSerial(s.millCount),ore=millRoll(s.yard.def.seed,serial),tmp=new Inventory(s.inventario.toJSON());if(removeFree(tmp,'dirt',q.soil)!==q.soil||removeFree(tmp,'stone',q.stone)!==q.stone||tmp.add(ore,1,true)!==1)return {error:'space'};s.inventario.load(tmp.toJSON());s.millCount=millSerial(serial+1);s.yard.millTime=.95;return {ore,soil:q.soil,stone:q.stone};}
