/** Un atlas de escoria y filamentos, en píxeles del juego. Se crea una vez, sólo si se ve lava.
 * El dibujo nunca crea gotas: ambos recortes terminan exactamente en el nivel simulado. */
import { TILE } from './world.js';
import { wrap } from './util.js';
const STRIP=128, DEPTH=32, FRAMES=4;
let atlas=null;
function makeInk(){
  const ink=document.createElement('canvas');ink.width=STRIP;ink.height=(DEPTH+4)*FRAMES;
  const c=ink.getContext('2d');
  for(let f=0;f<FRAMES;f++){
    const y0=f*(DEPTH+4),span=(x,y,len,col)=>{
      const u=(x%STRIP+STRIP)%STRIP;c.fillStyle=col;c.fillRect(u,y0+y,Math.min(len,STRIP-u),1);
      if(u+len>STRIP)c.fillRect(0,y0+y,u+len-STRIP,1);
    };
    c.fillStyle='#c64b30';c.fillRect(0,y0,STRIP,DEPTH);
    // Placas rojizas quebradas en los flancos. Los filamentos nacen entre ellas, no en cada borde de tile.
    for(let j=0;j<17;j++){
      const x=(j*37+11)%STRIP,y=(j*13+3)%27,k=6+(j*5)%11;
      span(x+2,y,k-2,'#b34131');span(x,y+1,k+2,'#a93f33');span(x+3,y+2,k-1,'#ba4731');
      span(x-6,y+3,5+(j%5),'#de5930');span(x-9,y+4,4,'#e66933');
      if((j+f)%5<2)span(x-3,y+3,3,'#ef7739');
    }
    span(0,DEPTH,STRIP,'#ffc261');span(0,DEPTH+1,STRIP,'#ff923c');span(0,DEPTH+2,STRIP,'#f47733');span(0,DEPTH+3,STRIP,'#df5c30');
    for(const [x,len] of [[3,12],[21,4],[38,17],[67,7],[91,14],[112,5]]){
      const d=(x+f)%6<2?1:0;span(x-1,DEPTH,len+3,'#de6f37');span(x+1,DEPTH,len-1,'#9b4938');span(x,DEPTH+1,len,'#743c36');span(x+2,DEPTH+2,len-3,'#ae4731');
      span(x+len+3,DEPTH+1,3+d,'#ffb44e');span(x+len+5+d,DEPTH+2,3,'#ffa544');
    }
  }
  return ink;
}
export function drawLava(c,f,cx,cy,w,h,time){
  if(!f?.cells.size)return;
  const x0=Math.floor(cx/TILE),x1=Math.ceil((cx+w)/TILE),y1=Math.min(f.h,Math.ceil((cy+h)/TILE));
  const frame=(Math.floor(time*1.6)%FRAMES)*(DEPTH+4);
  for(let y=Math.max(0,Math.floor(cy/TILE));y<y1;y++){
    if(!f.rows[y])continue;
    const bot=Math.round((y+1)*TILE-cy);
    for(let i=x0;i<x1;i++){
      const x=wrap(i,f.w),k=y*f.w+x,n=f.at(k);if(!n)continue;
      if(!atlas)atlas=makeInk();
      const px=Math.round(i*TILE-cx),py=bot-n,sx=(x*TILE)%STRIP;
      c.drawImage(atlas,sx,frame+((y&1)*TILE)+TILE-n,TILE,n,px,py,TILE,n);
      if(n<TILE||!f.at(k-f.w)){
        const lip=Math.min(4,n);c.drawImage(atlas,sx,frame+DEPTH,TILE,lip,px,py,TILE,lip);
      }
    }
  }
}

// Sello de 64 píxeles reutilizable. Cada boca sólo baña las dos baldosas
// contiguas; sin filtro de pantalla, barrido global del mapa ni luz diurna.
const GLOW=32;let ember=null;
function softEmber(){
  const b=document.createElement('canvas');b.width=b.height=2*GLOW;
  const c=b.getContext('2d'),g=c.createRadialGradient(GLOW,GLOW,0,GLOW,GLOW,GLOW);
  g.addColorStop(0,'rgba(255,155,77,.32)');g.addColorStop(.42,'rgba(255,134,62,.21)');
  g.addColorStop(.78,'rgba(250,106,47,.055)');g.addColorStop(1,'rgba(250,106,47,0)');
  c.fillStyle=g;c.fillRect(0,0,b.width,b.height);return b;
}
export function glowLava(c,f,cx,cy,w,h,light,visibility=1){
  if(!f?.cells.size || light>=.44 || visibility<=0)return;
  const strength=Math.min(1,(.44-light)/.39)*.33*visibility;
  const x0=Math.floor((cx-GLOW)/TILE),x1=Math.ceil((cx+w+GLOW)/TILE);
  const y0=Math.max(0,Math.floor((cy-GLOW)/TILE)),y1=Math.min(f.h,Math.ceil((cy+h+GLOW)/TILE));
  c.save();const old=c.globalAlpha;
  for(let y=y0;y<y1;y++){
    if(!f.rows[y])continue;
    for(let i=x0;i<x1;i++){
      const k=y*f.w+wrap(i,f.w),n=f.at(k);if(!n||n===TILE&&f.at(k-f.w))continue;
      const x=Math.round((i+.5)*TILE-cx),z=Math.round((y+1)*TILE-n+2-cy);
      if(x+GLOW<=0||x-GLOW>=w||z+GLOW<=0||z-GLOW>=h)continue;
      if(!ember)ember=softEmber();c.globalAlpha=old*strength*(.35+.65*n/TILE);
      c.drawImage(ember,x-GLOW,z-GLOW);
    }
  }
  c.restore();
}
