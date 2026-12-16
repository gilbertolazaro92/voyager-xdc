/** Un solo bastidor fundido. La textura se pinta una vez en coordenadas de la pieza;
 * al atravesarla, los remaches, las picaduras y las vetas crecen junto con el canto. */
const ROOT3 = Math.sqrt(3), R = 196, CX = 180, CY = 204;
const W = 360, H = 310, BORE = .774;
const V = [[0,-R],[ROOT3*R/2,R/2],[-ROOT3*R/2,R/2]];
const steel = [
  ['#222b31','#acb5af','#778583','#495b61','#394750','#d4c9af','#625950','#26343a'],
  ['#20282d','#c0c1ae','#9daca3','#677477','#53615f','#86877b','#56483b','#202d32'],
  ['#1b282f','#8b9e9e','#bdc4b6','#78888a','#586b70','#d4cbaf','#665a4c','#233139'],
];
function polygon(c, points, color) {
  c.fillStyle=color;c.beginPath();c.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1]);
  c.closePath();c.fill();
}
function paintSteel(c) {
  let n=0x85f13a; // no pedir azar al mundo ni al parte meteorológico
  const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  for(let i=0;i<3;i++){
    const a=V[i],b=V[(i+1)%3],colors=steel[i];
    const at=(s,f)=>[(a[0]+(b[0]-a[0])*s)*f,(a[1]+(b[1]-a[1])*s)*f];
    const strip=(s,t,outer,inner,color)=>polygon(c,[at(s,outer),at(t,outer),at(t,inner),at(s,inner)],color);
    // Silueta, bisel exterior iluminado, cara de acero, labio y garganta interior en sombra.
    strip(0,1,1,BORE,'#17242b');
    [[.991,.973,1],[.974,.951,2],[.952,.839,3],[.849,.832,4],[.833,.819,5],[.819,.798,6],[.798,.781,7]]
      .forEach(([out,inside,col])=>strip(0,1,out,inside,colors[col]));
    // Estrías y desgaste discontinuos: el ojo puede seguirlos sin confundir el marco con un contorno plano.
    for(let j=0;j<72;j++){
      const u=.018+.95*rnd(),v=.85+.095*rnd();
      strip(u,Math.min(.988,u+.002+.032*rnd()),v,v-.003-rnd()*.006,rnd()<.52?'#65777a':'#485a60');
    }
    const rust=['#563c32','#714637','#935338','#ac6843','#c18b61'];
    for(const join of [.14,.49,.82]){
      const side=rnd()<.5?-1:1;
      strip(join-.004,join+.003,.949,.841,'#2c383b');strip(join+.003,join+.007,.948,.849,'#919995');
      // La oxidación nace en la junta, ancha junto a ella y deshecha en escamas hacia el extremo.
      for(let j=0;j<38;j++){
        const u=rnd()**2,v=.853+.087*rnd(),s=join+side*u*.095;
        strip(s,s+.003+(1-u)*rnd()*.026,v,v-.005-(1-u)*rnd()*.047,rust[Math.floor(rnd()*rust.length)]);
      }
    }
    // Cabezas rebajadas con sombra, hombro bruñido, ranura y un punto de luz.
    for(const u of [.07,.171,.337,.514,.692,.848,.939]){
      const [x,y]=at(u,.90);const xx=Math.round(x), yy=Math.round(y);
      c.fillStyle='#384244';c.fillRect(xx-3,yy-2,6,5);c.fillStyle='#263138';c.fillRect(xx-2,yy+2,4,2);
      c.fillStyle='#9daaa5';c.fillRect(xx-2,yy-2,4,3);c.fillStyle='#4a5556';c.fillRect(xx-1,yy,3,2);
      c.fillStyle='#d7d3b9';c.fillRect(xx-2,yy-2,2,1);c.fillStyle='#28373b';c.fillRect(xx-1,yy,2,1);
    }
    // Dos pequeñas marcas de ensamblado estampadas en el canto, sin luces pulsantes.
    for(const u of [.27,.288])polygon(c,[at(u,.927),at(u+.009,.927),at(u+.017,.879),at(u+.008,.879)],'#afa285');
  }
}
function makeFrame() {
  const img=document.createElement('canvas');img.width=W;img.height=H;
  const c=img.getContext('2d');if(!c)return false;
  c.translate(CX,CY);paintSteel(c);return img;
}
let frame=null;
// No depender tampoco de un tercer lienzo para el acero: mismos cantos, remaches y óxido.
function rim(c,x,y,k) {
  if(frame===null){try {frame=makeFrame();} catch {frame=false;}}
  if(frame){try {c.drawImage(frame,x-CX*k,y-CY*k,W*k,H*k);return;} catch {frame=false;}}
  c.save();try {c.translate(x,y);c.scale(k,k);paintSteel(c);} finally {c.restore();}
}
export function portalGeometry(w,h,t) {
  // En la esquina superior derecha hay que salvar √3·w/2+h/2; abajo basta h.
  // Se dimensiona el HUECO, no el borde exterior: también cubre teléfonos ultrapanorámicos.
  const max=(Math.max(h,ROOT3*w/2+h/2)+6)/BORE;
  const p=Math.max(0,Math.min(1,t));return {x:w/2,y:h/2,r:max*p*(.055+.945*p)};
}
export function blitPortalView(r,img) {
  const w=r.width,h=r.height,k=Math.max(w/img.width,h/img.height),a=img.width*k,b=img.height*k;
  r.ctx.drawImage(img,(w-a)/2,(h-b)/2,a,b);
}
export function drawPortal(r,outside,inside,t,still=false,direct=false) {
  const c=r.ctx,w=r.width,h=r.height;c.save();
  try {
    c.imageSmoothingEnabled=false;
    if(still && direct){
      // putImageData y algunos tiles no se pueden componer con alfa. Usar un fundido sin zoom.
      (t<.5?outside:inside)(r);c.globalAlpha=1-Math.abs(2*t-1);c.fillStyle='#18252c';c.fillRect(0,0,w,h);return;
    }
    if(t>=1){inside(r);return;}
    outside(r);if(t<=0)return;
    if(still){c.globalAlpha=t;inside(r);return;}
    const {x,y,r:radius}=portalGeometry(w,h,t), k=radius/R;
    // Solapar el hueco un píxel con la garganta evita un filo de fondo al escalar el marco.
    const hole=radius*(BORE+.010);
    c.save();try {
      c.beginPath();c.moveTo(x,y-hole);c.lineTo(x+ROOT3*hole/2,y+hole/2);
      c.lineTo(x-ROOT3*hole/2,y+hole/2);c.closePath();c.clip();inside(r);
    } finally {c.restore();}
    rim(c,x,y,k);
  } finally {c.restore();}
}
