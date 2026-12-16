/** Mezcla 1+2+4: placa carbonizada, junta incandescente y dos lenguas en el aire.
 * Sellos pequeños reutilizados. No se captura, muestrea ni tiñe la pantalla. */
import { SOOT_SECONDS, SEAM_SECONDS, flameRoots, airForFlame } from './scorch.js';
const SIZE=19,VAR=4,motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
let soot=null;
function makeSoot(){
  const c=document.createElement('canvas');c.width=VAR*SIZE;c.height=SIZE;const p=c.getContext('2d');
  for(let k=0;k<VAR;k++)for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const r=((x-9)/9)**2+((y-9)/9)**2;
    const n=(Math.imul((x>>1)+k*11,73)^Math.imul(y>>1,109)^k*7)&15;
    if(r>1-(n%3)*.035)continue;
    p.fillStyle=n<3?'#655247':n<7?'#3e3c39':'#262a2c';p.globalAlpha=(r>.73?.47:.79)+(n%3)*.045;p.fillRect(k*SIZE+x,y,1,1);
  }
  p.globalAlpha=.90;for(let k=0;k<VAR;k++){
    const x=k*SIZE+4+k,y=11-k;p.fillStyle='#77493b';p.fillRect(x,y,4,1);p.fillRect(x+3,y-2,1,2);p.fillRect(x+4,y-3,3,1);p.fillStyle='#ba7552';p.fillRect(x+4,y-3,1,1);
  }return c;
}
// El lienzo de destino contiene sólo la silueta del traje. La herramienta se
// compone después; no puede heredar tizne por delante de una rodilla caliente.
export function paintPlates(c,x,y,o,rig,marks){
  if(!marks)return;
  if(!soot)soot=makeSoot();c.save();c.imageSmoothingEnabled=false;c.globalCompositeOperation='source-atop';
  const t=motion?.matches?0:o.time,dir=o.direction===-1?-1:1,scale=o.scale||1;
  for(let i=0;i<rig.length;i++){
    const v=marks[i];if(!v)continue;const q=rig[i];
    c.globalAlpha=Math.min(1,v/SOOT_SECONDS);
    c.drawImage(soot,(i%VAR)*SIZE,0,SIZE,SIZE,Math.round(x+q.x-q.rx),Math.round(y+q.y-q.ry),Math.max(2,Math.round(q.rx*2)),Math.max(2,Math.round(q.ry*2)));
  }
  for(let i=0;i<rig.length;i++){
    // No poner barras sobre cada placa: en la espinilla hay hollín; son la
    // rodilla, el tobillo, el puño, el hombro y el collar los que lucen.
    const ember=1-(SOOT_SECONDS-marks[i])/SEAM_SECONDS;if(ember<=0||i===2||i===3||i===7||i===8||i===13)continue;
    const q=rig[i],w=Math.max(2,Math.round((i<2?7.7:i===12?5.8:i===6?3.4:4.7)*scale));
    const ox=Math.round(x+q.x),oy=Math.round(y+q.y);
    const dot=(u,v,ink,height=1)=>{c.fillStyle=ink;c.fillRect(ox+dir*u,oy+v+(o.swim?Math.round(u*.39):0),1,height);};
    const left=-Math.floor(w*.5),right=left+w-1;
    c.globalAlpha=ember*(.91+.08*Math.sin(t*2.7+i*.47));
    for(let u=left;u<=right;u++){
      const row=(i===4||i===5)&&u>1?0:-1;
      dot(u,row,'#ae3c23',2);dot(u,row,u>=right-1?'#ffe59f':'#ff8c36');
    }
    dot(right,0,'#f45c2e');if(i<2)dot(right+1,0,'#ffb464');
  }
  c.restore();
}
export function paintFlames(c,a,x,y,o,rig){
  const roots=flameRoots(a,rig);if(!roots.length)return;
  const frame=motion?.matches?0:Math.floor(o.time*9),scale=o.scale||1;
  // Emitir sólo los tramos contiguos de aire; una segunda columna más alta
  // puede ocultar la mitad de una llama sin ocultar la que nace más arriba.
  function run(px,py,w,ink){let start=-1;c.fillStyle=ink;
    for(let i=0;i<=w;i++){
      const air=i<w&&airForFlame(a.planet,a.x+px+i+.5-x,a.y+py+.5-y);
      if(air&&start<0)start=i;else if(!air&&start>=0){c.fillRect(px+start,py,i-start,1);start=-1;}
    }
  }
  c.save();
  const fork=roots[0].y===roots[1].y?Math.max(0,1-Math.abs(roots[1].x-roots[0].x)/5):0;
  // Lenguas que comparten la primera fracción de píxel se bifurcan en el aire.
  // La pequeña va delante para que no la tape la grande.
  for(let i=1;i>=0;i--){
    const p=roots[i],bx=Math.round(x+p.x-a.x),by=Math.round(y+p.y-a.y)-1,side=i?1:-1,f=frame+7*i;
    const h=Math.max(3,Math.round((i?9:6)*scale*(.87+.13*Math.sin(f*.67))));
    for(let j=0;j<h;j++){
      const u=j/h,spread=Math.round((1-u)*2.35*scale),cx=bx+Math.round(side*(u*(1.1+.6*Math.sin(f*.46+u*4))+fork*Math.sqrt(u)*3.2));
      run(cx-spread,by-j,2*spread+1,u<.7?'#cf4926':'#f46c31');
      if(j<h*.77)run(cx-Math.max(0,spread-1),by-j,Math.max(1,2*spread-1),'#ff973f');
      if(j<h*.45)run(cx,by-j,1,'#ffe090');
    }
  }
  c.restore();
}
