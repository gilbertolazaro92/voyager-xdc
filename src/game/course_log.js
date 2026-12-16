/** Carta por partida: una arista no dirigida por travesía completada. Un remolque no es una travesía. */
const body = id => typeof id==='string' && /^(P[0-9](L[0-9])?|S0)$/.test(id);
const star = id => typeof id==='string' && /^G[0-3][0-9]$/.test(id) && +id.slice(1)<32;
function insert(list,a,b,valid){if(!valid(a)||!valid(b)||a===b)return;const key=[a,b].sort().join(':');if(list.includes(key))return false;list.push(key);return true;}
function pairs(raw,valid){const list=[];if(Array.isArray(raw))for(const edge of raw.slice(0,512)){if(typeof edge!=='string')continue;const t=edge.split(':');if(t.length===2)insert(list,t[0],t[1],valid);}return list;}
export function courseBook(raw){const local={};for(const [k,v] of Object.entries(raw?.local||{}))if(star(k))local[k]=pairs(v,body);return {v:1,show:raw?.show!==false,local,space:pairs(raw?.space,star)};}
export function localLeg(book,key,a,b){if(book && star(key))return insert(book.local[key]||(book.local[key]=[]),a,b,body);}
export function jumpCourse(book,a,b){const copy=courseBook(book);insert(copy.space,a,b,star);return copy;}
export function footProof(rec){if(!rec)return 0;if(rec.crewLandfall===1||rec.crewLandfall===2)return rec.crewLandfall;if(rec.landfall===2||rec.hab||rec.huellas?.length||['excavado','talados','recogidas','plantados'].some(k=>typeof rec[k]==='string'&&rec[k].length>0))return 2;return 1;}
export function flagStatus(s,b){if(!s||!b||b.kind==='estacion')return 0;return b.id===s.cuerpo.id?s.landfall:footProof(s.progreso[b.id]);}
export function courseDots(ctx,edges,point){ctx.fillStyle='#e7bb78';for(const edge of edges||[]){const [a,b]=edge.split(':').map(point);if(!a||!b)continue;const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);for(let d=0;d<len;d+=5)ctx.fillRect(Math.round(a.x+dx*d/len),Math.round(a.y+dy*d/len),2,1);}}
export function courseFlag(c,x,y,n){if(!n)return;x=Math.round(x);y=Math.round(y);c.fillStyle='#0c202a';c.fillRect(x-1,y-1,10,8);c.fillStyle=n===2?'#ffcf72':'#a2eade';c.fillRect(x,y,1,9);c.fillRect(x+1,y,7,1);c.fillRect(x+1,y+4,7,1);c.fillRect(x+7,y,1,5);if(n===2)c.fillRect(x+1,y+1,6,3);}
export function flipCourse(s){if(!s.course)return;s.course.show=!s.course.show;s.game.audio?.tone?.(s.course.show?710:495,.045,'sine',.12,'ui');}
