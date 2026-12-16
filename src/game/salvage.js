/** Recuperación por visita. Sin generador global: recargar antes de una baja no vuelve a sortearla. */
import { wrap, wrapDelta, makeRng } from './util.js';
import { METALS, enemyMetals, lootText } from './metal_loot.js';
import { itemIcon } from './pack_icons.js';
import { TILE } from './world.js';
import { P,L,R } from './land_ink.js';

export function salvageRoll(seed,wave,id){let key=(seed^Math.imul(wave+1,0x85ebca6b))>>>0;
  for(const ch of id)key=Math.imul(key^ch.charCodeAt(0),16777619)>>>0;
  const rng=makeRng(key);return {scrap:1+Math.floor(3*rng()),heart:rng()<.25,...enemyMetals()};}
export function dropParts(f,a){
  if(a===f.post){if(a.paid)return;a.paid=true;}
  const p=f.p,who=a.id||'puesto',r=salvageRoll(p.seed,f.wave,who);
  for(const [kind,n,off] of [['scrap',r.scrap,-5],['heart',r.heart?1:0,8],['iron',r.iron,-12],['copper',r.copper,12]]){
    if(!n)continue;const xx=wrap(a.x+off,p.width),x=p.tileAt(Math.floor(xx/TILE),Math.floor(a.y/TILE))?a.x:xx;
    f.loot.push({key:who+':'+kind,kind,n,x,y:a.y,vy:-20});
  }
}
export function readLoot(p,src){const out=[],keys=new Set();
  for(const q of (Array.isArray(src)?src:[]).slice(0,48)){
    if(!q||!['scrap','heart',...METALS].includes(q.kind)||!Number.isInteger(q.n)||q.n<=0||typeof q.key!=='string'||q.key.length>50||keys.has(q.key)||!Number.isFinite(q.x+q.y)||q.y<0||q.y>=p.heightTiles*TILE)continue;
    keys.add(q.key);out.push({key:q.key,kind:q.kind,n:Math.min(q.n,q.kind==='scrap'?3:1),x:wrap(q.x,p.width),y:q.y,vy:Number.isFinite(q.vy)?Math.max(-24,Math.min(108,q.vy)):0});
  }return out;
}
export function stepLoot(f,s,dt,wall){const e=s.player,p=f.p,gotItems={};
  for(let i=f.loot.length-1;i>=0;i--){const q=f.loot[i];
    q.vy=Math.min(108,q.vy+230*dt);const off=q.vy<0?-3:4,dy=q.vy*dt,t=wall(p,q.x,q.y+off,0,dy);
    if(t<=1){q.y+=dy*t-Math.sign(dy)*.002;q.vy=0;}else q.y+=dy;
    if(!s.ship.free||!s.inventario||e.health<=0)continue;
    const dx=wrapDelta(q.x,e.x,p.width),yy=Math.max(e.y-e.h+4,Math.min(e.y-4,q.y))-q.y;
    if(Math.abs(dx)>e.w*.5+7||Math.abs(yy)>8||wall(p,q.x,q.y,dx,yy)!==Infinity)continue;
    if(q.kind==='heart'){
      if(e.health>=e.maxHealth)continue;
      const heal=Math.min(25,e.maxHealth-e.health);e.health+=heal;q.n=0;s.hud.toast('+'+Math.round(heal)+' '+s.game.i18n.t('health'),'#f7b7a4',1.7);
    }else{
      const got=s.inventario.add(q.kind,q.n,true);if(!got)continue;q.n-=got;gotItems[q.kind]=(gotItems[q.kind]||0)+got;
    }
    if(!q.n)f.loot.splice(i,1);s.game.audio.tone(q.kind==='heart'?745:535,.08,'triangle',.13,'world','field',q.kind==='heart'?'pickupHeart':'pickupItem');
  }
  if(Object.keys(gotItems).length)s.hud.toast(lootText(gotItems,s.game.i18n),'#e7c28d',1.6);
}
// Misma silueta de engrane partido y conductor de cobre dentro y fuera de la mochila.
export function scrapArt(c,x,y){R(c,x-6,y-1,13,4,'#243039');R(c,x-4,y-4,6,8,'#243039');R(c,x-2,y-5,2,3,'#ded7b8');R(c,x-5,y-2,7,5,'#aba98d');R(c,x-2,y-1,3,2,'#33444b');L(c,x,y+3,x+4,y-3,'#d58b53',2);R(c,x+4,y-4,3,2,'#ffe5aa');R(c,x-5,y+2,2,1,'#746957');}
export function drawLoot(c,f,cx,cy,t){for(const q of f.loot){const x=Math.round(wrapDelta(cx,q.x,f.p.width)),y=Math.round(q.y-cy+Math.sin(t*3+q.x)*1.4)-1;
  if(q.kind==='scrap')scrapArt(c,x,y);
  else if(METALS.includes(q.kind)){const icon=itemIcon(q.kind);if(icon)c.drawImage(icon,x-6,y-4);}
  else {P(c,[[x-7,y-3],[x-4,y-6],[x,y-4],[x+3,y-6],[x+7,y-3],[x+6,y+1],[x,y+6],[x-6,y+1]],'#4b3036');P(c,[[x-5,y-3],[x-3,y-4],[x,y-2],[x+3,y-4],[x+5,y-3],[x+4,y],[x,y+4],[x-4,y]],'#ea786b');R(c,x-4,y-3,2,1,'#ffe4b8');}
}}
