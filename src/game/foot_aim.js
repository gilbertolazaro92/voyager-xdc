/** Asistencia angular de EVA. Sin estado ni adquisición persistente: sólo modifica una dirección solicitada. */
const DEG=Math.PI/180;
export const AIM_CONE=12*DEG, AIM_PULL=6*DEG, AIM_RANGE=208;
export function assistedHand(c) {
  return c.usingPad || (c.sampler?.mode==='touch' && !!c.touch?.active && !!c.touch.aim?.down && c.touch.pinch==null);
}
// Candidatos en coordenadas de la sala o del planeta; deltaX proporciona la envoltura correcta.
// El candidato debe estar vivo, dentro de la pantalla, al alcance y sin obstáculo hasta la mano.
export function footAngle(raw,face,x,y,targets,deltaX,visible) {
  let best=null, error=Infinity, distance=Infinity;
  for (const a of targets) {
    if (!a || !(a.hp>0) || a.state==='inactiva' || a.sleeping) continue;
    const dx=deltaX(x,a.x), forward=face*dx, dy=a.y-y, d=dx*dx+dy*dy;
    if (!(forward>0 && d>0 && d<=AIM_RANGE*AIM_RANGE)) continue;
    const gap=Math.atan2(dy,forward)-raw, err=Math.abs(gap);
    if (err>=AIM_CONE || err>error+1e-9 || (Math.abs(err-error)<1e-9 && d>=distance) || !visible(a,dx,dy)) continue;
    best=gap;error=err;distance=d;
  }
  if (best===null) return raw;
  // En el borde del cono el peso cae hasta cero. Una mira que se aparta sale libremente.
  const edge=Math.min(1,(AIM_CONE-error)/(4*DEG));
  return raw+Math.sign(best)*Math.min(AIM_PULL,error*.78)*edge;
}
// Respeta la rejilla angular del sprite (pasos de 2 grados). También en los extremos, la ayuda nunca suma más de 6°.
export const barrelAngle=a=>(2*Math.round(a*90/Math.PI)*Math.PI)/180;
