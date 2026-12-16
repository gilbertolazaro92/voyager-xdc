/** Datos del cuaderno: separados del contenido de las pilas. Las vistas nunca descubren objetos. */
import {ITEM_IDS,ITEMS} from './inventory.js';
const list=a=>ITEM_IDS.filter(k=>Array.isArray(a)&&a.includes(k));
export function indexBook(data){const known=list(data?.known);return {v:1,known,unread:list(data?.unread).filter(id=>known.includes(id))};}
function sample(s,b,read){const found=[];for(const bank of [s.inventario,s.bodega])for(const q of bank?.slots||[])if(q?.n>0&&Object.hasOwn(ITEMS,q.id)&&!b.known.includes(q.id)){b.known.push(q.id);if(!read)b.unread.push(q.id);found.push(q.id);}return found;}
export function bookRecord(s){const b=indexBook(s.book);if(s.bookDirty)sample(s,b,false);return b;}
export function bindBook(s,data){s.book=indexBook(data);sample(s,s.book,true);s.bookDirty=false;s.bookMessage=null;s.bookRect=null;s.bookPing=false;for(const bank of [s.inventario,s.bodega])bank.stockChanged=()=>{s.bookDirty=true;};}
export function bookStep(s,dt){if(!s.book)return;if(s.bookDirty){s.bookDirty=false;const added=sample(s,s.book,false);if(added.length){s.bookMessage={id:added[0],count:added.length,t:4.8};s.bookPing=true;}}if(s.bookMessage&&!s.supplyModal&&!s.paused&&!s.invOpen&&!s.viaje&&!s.air&&s.game.worldVisible){if(s.bookPing){s.game.audio.play('logEntry',.68);s.bookPing=false;}s.bookMessage.t-=dt;if(s.bookMessage.t<=0)s.bookMessage=null;}}
export function readPage(s,id){if(!s.book?.known.includes(id))return false;s.book.unread=s.book.unread.filter(k=>k!==id);return true;}
