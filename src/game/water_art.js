/** Lámina de 16 alturas en los huecos del terreno. Fondo y reflejo sólo en el tramo visible. */
import { seesStone } from './grotto_drip.js';
import { TILE } from './world.js';
import { wrap } from './util.js';
export function drawWater(c,f,cx,cy,w,h,time,eye=null) {
  if (!f?.cells.size) return;
  const x0=Math.floor(cx/TILE),x1=Math.ceil((cx+w)/TILE),y0=Math.max(0,Math.floor(cy/TILE)),y1=Math.min(f.h,Math.ceil((cy+h)/TILE));
  const phase=Math.floor(time*2);
  for(let y=y0;y<y1;y++) {
    if(!f.rows[y])continue;
    const bot=Math.round((y+1)*TILE-cy);
    for(let i=x0;i<x1;i++) {
      const x=wrap(i,f.w),k=y*f.w+x,n=f.at(k); if(!n||f.sheet?.locked.has(k))continue;
      const px=Math.round(i*TILE-cx),py=bot-n,covered=n===TILE && f.at(k-f.w)>0;
      const deep=f.p.grotto?.beds.length && y*TILE>=f.p.crustY[x]+3*TILE;
      if(deep && !eye?.beds.some(q=>y>=q.y-1&&y<=q.y+3&&wrap(x-q.x,f.w)<q.n) && !seesStone(f.p,eye,x*TILE+8,(y+1)*TILE-n+1))continue;
      c.fillStyle=deep?(covered?'rgba(24,63,77,.82)':'rgba(41,88,98,.75)'):covered?'rgba(32,93,119,.73)':'rgba(49,139,159,.66)';c.fillRect(px,py,TILE,n);
      if(!covered) {
        c.fillStyle=deep?'#789c9c':'#9dd7d5';c.fillRect(px,py,TILE,1);
        if(n>2){c.fillStyle=deep?'#68898b':'rgba(197,237,217,.78)';c.fillRect(px+((x*7+phase)%11),py+1,4,1);}
      }
      if(n>6 && (x+y)%3===0){c.fillStyle='rgba(126,201,203,.33)';c.fillRect(px+((x+y)%8)+2,bot-4,4,1);}
    }
  }
}
