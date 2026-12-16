/** R-1. La rueda, la horquilla y la óptica se leen como tres piezas distintas al tamaño de EVA. */
import { P,L,O,R } from './land_ink.js';
const K={ink:'#15212a',dark:'#293b43',steel:'#677575',rim:'#a5aca0',ivory:'#e4d8b9',sun:'#fff1bf',rust:'#834734',orange:'#e18c52',red:'#fb6868',optic:'#d678b2'};
export function wheelArt(c,x,y,a,ux,uy){
  c.save();c.translate(x,y);c.scale(a.facing,1);
  O(c,0,8,10,9,K.ink);O(c,0,8,8,7,K.steel);O(c,0,8,6,6,K.dark);
  for(let k=0;k<8;k++){const q=k*Math.PI/4+a.spin*a.facing,cs=Math.cos(q),sn=Math.sin(q);L(c,6*cs,8+5*sn,8*cs,8+7*sn,k%3?K.rim:K.orange,1);}
  O(c,0,8,3,3,K.rust);O(c,0,8,2,1.5,K.sun);
  P(c,[[-9,-4],[-5,-6],[2,7],[1,10],[-2,10],[-6,3]],K.ink);L(c,-7,-4,0,7,K.orange,3);L(c,-7,-4,-2,4,K.ivory);
  P(c,[[-14,-12],[-10,-17],[4,-17],[10,-13],[11,-6],[7,-2],[-8,-2],[-14,-6]],K.ink);
  P(c,[[-12,-11],[-8,-15],[3,-15],[7,-12],[6,-8],[-8,-6],[-12,-7]],K.ivory);
  P(c,[[-8,-14],[-4,-15],[0,-8],[-4,-7]],K.orange);R(c,-12,-7,18,3,K.steel);
  R(c,-15,-12,4,4,K.rust);R(c,-14,-13,3,2,K.orange);
  for(const j of [-9,-6,-3]){R(c,j,-5,2,1,K.ink);}
  O(c,4,-10,5,5,K.ink);O(c,4,-10,3,3,K.steel);O(c,4,-10,1.5,1.5,K.sun);
  R(c,-7,-20,2,4,K.steel);R(c,-8,-21,4,2,a.state==='aviso'?K.sun:K.optic);
  c.restore();
  const px=x+4*a.facing,py=y-10,tx=px+14*ux,ty=py+14*uy;
  L(c,px,py,tx,ty,K.ink,6);L(c,px,py-1,tx,ty-1,K.rim,3);
  for(let i=6;i<=10;i+=3)L(c,px+i*ux-uy,py+i*uy+ux,px+i*ux+2*uy,py+i*uy-2*ux,K.dark,1);
  O(c,tx,ty,2,2,K.ink);R(c,tx,ty,2,1,a.state==='aviso'?K.sun:K.red);
  if(a.blink>0){R(c,x-9,y-24,18,2,K.dark);R(c,x-9,y-24,Math.ceil(18*a.hp/a.maxHP),1,K.sun);}
}
