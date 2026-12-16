/** Cuaderno de pradera: manchas de tinta mate, siluetas articuladas; sin rótulos ni llamadas al HUD. */
import { reedHoof } from './prairie_life.js';
import { P, L, R } from './land_ink.js';
import { wrapDelta, clamp } from './util.js';

const C={ink:'#333f3b',leg:'#685b49',bark:'#936d4e',coat:'#be8b58',sun:'#dea971',cream:'#f0d9a1',belly:'#d7ba83',sage:'#79957a',leaf:'#a2b497',shade:'#4b665e',teal:'#345860',blue:'#547578',milk:'#eee1b9',wing:'#b9c3a3',eye:'#293a38'};
// Todas las puntas se redondean ANTES de dibujar, incluso las de la cría.
function pen(c,w=1){const n=x=>Math.round(x*w);return {
  poly:(a,color)=>P(c,a.map(([x,y])=>[n(x),n(y)]),color),
  line:(x,y,u,v,k,b=1)=>L(c,n(x),n(y),n(u),n(v),k,Math.max(1,n(b))),
  dot:(x,y,width,height,k)=>R(c,n(x),n(y),Math.max(1,n(width)),Math.max(1,n(height)),k),
};}
function tripod(c,p,a,x,y){
  if(a.hidden)return;
  const k=a.young ? .64 : 1;
  const front=Math.min(p.surfaceAt(a.x+a.dir*16*k),p.surfaceAt(a.x+a.dir*27*k));
  const up=Math.max(a.lift,clamp((a.y-front)/(25*k),0,1)),phase=a.gait,walk=a.walk,bob=Math.round(Math.cos(phase*2)*walk*.7),belly=-19+bob;
  c.save();c.translate(x,y);c.scale(a.dir,1);const {poly,line,dot}=pen(c,k);
  const leg=(hip,knee,toe,phase0,back)=>{
    const stride=Math.sin(phase+phase0)*2.4*walk,fx=toe+stride;
    const floor=(p.surfaceAt(a.x+a.dir*reedHoof(a,toe,phase0))-a.y)/k;
    const step=Math.max(0,Math.cos(phase+phase0))*walk*1.6,sole=floor-step;
    const kneeY=Math.min(-9+bob,sole-3),far=back?C.leg:C.bark;
    poly([[hip-2,belly],[hip+3,belly-1],[knee+2+stride*.5,kneeY],[fx+1,sole-2],[fx+3,sole-1],[fx+2,sole],[fx-2,sole],[knee-1+stride*.5,kneeY+1]],C.ink);
    line(hip,belly+1,knee+stride*.5,kneeY,far,2);line(knee+stride*.5,kneeY,fx,sole-3,far);dot(fx,sole-3,2,1,back?C.bark:C.belly);
  };
  // Tres apoyos legibles de perfil: posterior, central al fondo y delantero.
  leg(0,3,1,2.1,true);leg(-7,-12,-11,0,false);leg(6,10,12,4.2,false);
  const sh=(pts,col)=>poly(pts.map(([u,v])=>[u,v+bob]),col);
  // Penacho caudal y lomo de grano. Una grupa redonda se estrecha hasta el pecho.
  sh([[-9,-21],[-15,-22],[-20,-26],[-22,-27],[-21,-23],[-15,-19],[-9,-19]],C.ink);
  sh([[-12,-21],[-17,-23],[-20,-25],[-18,-22],[-13,-20]],C.sage);
  sh([[-13,-22],[-11,-26],[-7,-28],[-3,-28],[1,-27],[6,-28],[10,-26],[12,-22],[10,-18],[7,-16],[2,-15],[-4,-16],[-8,-15],[-12,-18]],C.ink);
  sh([[-12,-22],[-10,-25],[-6,-27],[-2,-27],[2,-26],[6,-27],[10,-24],[10,-21],[7,-18],[1,-16],[-4,-17],[-8,-16],[-11,-19]],C.coat);
  sh([[-11,-23],[-8,-25],[-4,-26],[1,-25],[5,-26],[8,-24],[4,-23],[-3,-23],[-8,-21]],C.sun);
  sh([[-10,-19],[-7,-20],[-2,-18],[5,-20],[10,-22],[9,-19],[5,-17],[0,-16],[-7,-17]],C.belly);
  sh([[5,-24],[9,-25],[11,-22],[8,-18],[6,-17],[5,-20]],C.bark);
  // Cresta orgánica: tres hojas imbricadas, cada una con nervadura y punta libre.
  for(let j=0;j<(a.young?2:3);j++){
    const sx=-8+j*5,tx=sx-5+j,ty=-32-j*1.4-up*1.7;
    sh([[sx+3,-25],[sx-1,-26],[tx,ty],[tx-1,ty-2],[tx+3,ty-1],[sx+2,-30],[sx+4,-27]],C.shade);
    sh([[sx+1,-27],[tx+1,ty],[tx+3,ty+1],[sx+2,-30],[sx+3,-28]],j===1?C.leaf:C.sage);
    dot(sx-1,-29+bob,1,2,C.leaf);
  }
  for(const [u,v] of (a.young?[[-7,-23],[-2,-24],[3,-23]]:[[-7,-24],[-3,-25]]))dot(u,v+bob,2,a.young?2:1,a.young?C.cream:C.belly);
  // Cuello flexible, pabellón en hoja, ojo en antifaz y hocico chato de herbívoro.
  const bite=a.bite||0, feed=a.feed||0;
  const lip=p.surfaceAt(a.x+a.dir*Math.round(26*k));
  const hx=19-up*4,hy=Math.min(-6-up*25+bob+feed*(3.2+bite), (lip-a.y)/k-2),bx=12+(1-up)*2,by=-21-up*5+bob;
  poly([[5,-26+bob],[9,-27+bob],[bx+2,by-2],[hx+2,hy-3],[hx+1,hy+2],[hx-2,hy+1],[bx-2,by+3],[7,-18+bob]],C.ink);
  poly([[7,-25+bob],[9,-25+bob],[bx+1,by-1],[hx+1,hy-2],[hx,hy+1],[bx-1,by+2],[8,-20+bob]],C.coat);
  line(bx+1,by-1,hx,hy-2,C.sun,2);
  poly([[hx-3,hy-5],[hx,hy-6],[hx+4,hy-5],[hx+6,hy-3],[hx+10,hy-2],[hx+9,hy+1],[hx+5,hy+2],[hx+2,hy+2],[hx-2,hy],[hx-4,hy-2]],C.ink);
  poly([[hx-3,hy-3],[hx,hy-5],[hx+4,hy-4],[hx+5,hy-2],[hx+8,hy-1],[hx+7,hy],[hx+3,hy+1],[hx,hy],[hx-2,hy-1]],C.sun);
  line(hx+1,hy-1,hx+6,hy,C.cream);dot(hx+3,hy-4,2,2,C.eye);dot(hx+8,hy-2,2,2,C.leg);
  const ear=a.task==='mirar'?3:0;
  poly([[hx,hy-4],[hx-3,hy-4],[hx-6+ear,hy-9-ear],[hx-2,hy-8],[hx+1,hy-6]],C.shade);line(hx-4+ear,hy-8-ear,hx-2,hy-6,C.leaf);
  if(feed>.35){
    // Mandíbula móvil y una brizna que desaparece entre los dos labios. Sólo tinta: la fibra del mundo sigue ahí.
    const drop=bite>0.5?1:0;
    line(hx+3,hy+1+drop,hx+8,hy+1+drop,C.leg);line(hx+4,hy+1+drop,hx+6,hy+1+drop,C.belly);
    if(bite>.56){line(hx+8,hy,hx+12,hy-3,C.shade);dot(hx+11,hy-4,2,2,C.leaf);}
  }
  c.restore();
}
export function velaria(c,b,x,y){
  const fold=b.fold,a=Math.sin(b.clock*2.3+b.phase),perched=b.mode==='posada',breath=perched?Math.round(Math.sin(b.clock*1.8+b.phase)*.42):0;
  c.save();c.translate(x,y+breath);c.scale(b.dir,1);const {poly,line,dot}=pen(c);
  // Hueco entre las dos cintas caudales, aun en reposo.
  poly([[-2,-8],[-9,-9],[-19,-13+fold*4],[-17,-10+fold*3],[-9,-6],[-19,-2-fold],[-17,-1-fold],[-8,-4],[-2,-5]],C.teal);
  line(-16,-10+fold*2,-9,-8,C.wing);line(-15,-3-fold,-8,-5,C.milk);
  const fan=(open,shut,col)=>poly(open.map(([u,v],i)=>[u+(shut[i][0]-u)*fold,v+(shut[i][1]-v)*fold]),col);
  // Vela lejana: una cara en sombra, inclinada en dirección opuesta a la principal.
  fan([[0,-7],[1,-12],[2,-16],[8,-20+a*3],[11,-21+a*3],[9,-15],[6,-10],[3,-6]],
      [[0,-7],[2,-9],[1,-10],[-4,-9],[-10,-6],[-9,-5],[-3,-5],[1,-6]],C.teal);
  fan([[2,-9],[3,-14],[9,-19+a*3],[7,-14],[4,-10]],[[1,-7],[1,-9],[-7,-7],[-4,-6],[1,-7]],C.wing);
  poly([[-9,-7],[-3,-9],[3,-10],[6,-12],[8,-14],[11,-14],[13,-12],[13,-10],[17,-9],[14,-8],[11,-8],[8,-7],[5,-5],[1,-4],[-4,-5]],C.ink);
  poly([[-7,-7],[0,-8],[5,-10],[8,-13],[11,-13],[12,-11],[11,-9],[7,-8],[4,-6],[1,-5]],C.milk);
  line(6,-9,11,-11,C.blue);dot(10,-12,1,1,C.eye);dot(14,-10,2,1,C.teal);
  // La punta del ala plegada queda encima de la garra. Nunca atraviesa la rama o el suelo.
  fan([[5,-8],[2,-12],[-3,-17],[-13,-25-a*3],[-15,-26-a*3],[-14,-19-a*2],[-10,-13],[-6,-8],[-2,-5]],
      [[6,-8],[4,-10],[0,-10],[-7,-7],[-14,-4],[-11,-3],[-6,-4],[-2,-5],[3,-6]],C.teal);
  fan([[3,-8],[0,-12],[-5,-17],[-13,-24-a*3],[-12,-19-a],[-8,-13],[-4,-8]],
      [[4,-8],[2,-9],[-2,-9],[-11,-5],[-7,-5],[-3,-6],[1,-7]],C.milk);
  fan([[0,-11],[-9,-20-a*2],[-7,-15],[-2,-10]],[[1,-8],[-8,-6],[-4,-7],[0,-7]],C.wing);
  if(fold>.4||perched){line(1,-5,0,-1,C.leg);line(5,-5,4,-1,C.leg);line(-1,-1,2,-1,C.ink);line(4,-1,6,-1,C.ink);}
  c.restore();
}
export function drawPrairie(c,life,cx,cy,w,h){
  if(!life)return;const p=life.planet,draw=(a,fn)=>{const x=Math.round(wrapDelta(cx,a.x,p.width)),y=Math.round(a.y-cy);if(x>=-36&&x<w+36&&y>=-20&&y<h+48)fn(x,y);};
  for(const g of life.groups){
    if(g.active)for(const a of g.herd)draw(a,(x,y)=>tripod(c,p,a,x,y));
    for(const a of g.birds)draw(a,(x,y)=>velaria(c,a,x,y));
  }
}
