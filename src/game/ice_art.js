/** Hielo lacustre: canto frío, una veta diagonal por tramo y burbujas detenidas; jamás una segunda fila. */
import { TILE } from './world.js';
import { wrap,wrapDelta } from './util.js';
export function drawSheet(c,s,cx,cy,w,h){
  if(s?.flash){
    const r=s.flash,t=r.t/24,px=wrapDelta(cx,r.x,s.w*TILE),py=r.y-cy;
    if(px>-22&&px<w+22&&py>-12&&py<h+12){
      for(let j=0;j<5;j++){const side=j%2?1:-1,xx=Math.round(px+side*(2+j*2)*(1+1.1*t)),yy=Math.round(py-2-(4+j)*4*t*(1-t)+5*t*t);
        c.fillStyle=j%2?'#d9edf0':'#99c6d1';c.fillRect(xx,yy,t<.68?3:2,1);if(t<.7)c.fillRect(xx+1,yy-1,1,1);}
      c.fillStyle='#b2dedd';for(const sign of [-1,1])c.fillRect(Math.round(px+sign*(5+13*t)),Math.round(py+1),3,1);
    }
  }
  if(!s?.locked.size)return;
  for(let i=Math.floor(cx/TILE);i<Math.ceil((cx+w)/TILE);i++){
    const x=wrap(i,s.w),q=s.cols.get(x);if(!q || q.lid<0)continue;
    const n=s.f.at(q.lid),px=Math.round(i*TILE-cx),py=Math.round(s.topY(q.lid)-cy);if(py>h||py+n<0)continue;
    c.fillStyle='#81b7c5';c.fillRect(px,py,TILE,n);
    c.fillStyle='#deeff1';c.fillRect(px,py,TILE,1);
    if(n>2){c.fillStyle='#abd7dc';c.fillRect(px,py+1,TILE,Math.min(n-2,4));c.fillStyle='#5c8da5';c.fillRect(px,py+n-1,TILE,1);}
    if(n>6){const e=(x*3+7)%9+2;c.fillStyle='#bedee2';c.fillRect(px+e-1,py+4,3,1);c.fillRect(px+e+1,py+5,3,1);
      if(x%3!==1){c.fillStyle='#679aaf';c.fillRect(px+e+3,py+6,2,1);c.fillRect(px+e+4,py+7,2,1);}}
    if(n>11){c.fillStyle='#a4cdd7';c.fillRect(px+((x*5+2)%12),py+n-4,2,1);}
  }
}
