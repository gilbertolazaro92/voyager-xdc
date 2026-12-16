/** Se trabaja sobre la silueta alfa de EVA en un lienzo pequeño reutilizado. Nunca se lee la
 * pantalla. Una mano puede cruzar la orilla aunque el centro del traje siga en seco. */
import { TILE } from './world.js';
import { wrap } from './util.js';
import { paintPlates, paintFlames } from './scorch_art.js';
import { SpriteEVA } from './eva_model.js';
const W=128,H=112; // Incluye el brazo extendido y la herramienta en las dos orientaciones.
let layer=null,paint=null,toolLayer=null,toolPaint=null;
function patches(f,camX,camY,l,t,c,ink){
  if(!f?.cells.size)return false;
  const x0=Math.floor((camX+l-1)/TILE), x1=Math.floor((camX+l+W+1)/TILE);
  const y0=Math.max(0,Math.floor((camY+t-1)/TILE)), y1=Math.min(f.h-1,Math.floor((camY+t+H+1)/TILE));
  if(c)c.fillStyle=ink;
  for(let y=y0;y<=y1;y++){
    if(!f.rows[y])continue;
    const bot=Math.round((y+1)*TILE-camY)-t;
    for(let i=x0;i<=x1;i++){
      const k=y*f.w+wrap(i,f.w),n=f.at(k);if(!n||f.sheet?.locked.has(k))continue;
      const px=Math.round(i*TILE-camX)-l;if(px>=W||px+TILE<=0||bot<=0||bot-n>=H)continue;
      if(!c)return true;
      c.fillRect(px,bot-n,TILE,n);
    }
  }
  return false;
}
function tint(c,p,cx,cy,left,top){
  c.globalCompositeOperation='source-atop';
  patches(p.water,cx,cy,left,top,c,'rgba(37,124,207,.50)');
  patches(p.lava,cx,cy,left,top,c,'rgba(234,92,24,.58)');
  c.globalCompositeOperation='source-over';
}
function sheet(){const v=document.createElement('canvas');v.width=W;v.height=H;return v;}
export function drawWetSuit(c,a,x,y,camX,camY,o,held,hand){
  const p=a.planet,left=Math.round(x)-64,top=Math.round(y)-84,marks=!a.aboard&&a.scorch;
  if(!marks&&!patches(p.water,camX,camY,left,top,null)&&!patches(p.lava,camX,camY,left,top,null))return false;
  if(!layer){layer=sheet();paint=layer.getContext('2d');}if(!paint)return false;
  paint.clearRect(0,0,W,H);SpriteEVA.draw(paint,x-left,y-top,o);
  if(marks){
    const rig=SpriteEVA.plates(o);tint(paint,p,camX,camY,left,top);
    paintPlates(paint,x-left,y-top,o,rig,marks);
    if(a.inLava)paintFlames(paint,a,x-left,y-top,o,rig);
    if(held&&hand){
      if(!toolLayer){toolLayer=sheet();toolPaint=toolLayer.getContext('2d');}
      toolPaint.clearRect(0,0,W,H);held(toolPaint,{x:hand.x-left,y:hand.y-top},left,top);
      tint(toolPaint,p,camX,camY,left,top);paint.drawImage(toolLayer,0,0);
    }
  }else{
    if(held&&hand)held(paint,{x:hand.x-left,y:hand.y-top},left,top);
    tint(paint,p,camX,camY,left,top);
  }
  c.save();c.imageSmoothingEnabled=false;c.drawImage(layer,left,top);c.restore();return true;
}
