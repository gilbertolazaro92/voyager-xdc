/** Estampa de portada: reloj local y dibujo solamente. No existe una salida de combate ni se consulta una ranura. */
import { drawAfilada, afiladaPose } from './alcaudon_art.js';
import { makeCanvas } from './assets.js';
const W = 236, H = 124;
export function titleSignal(t) {
  if (!(t >= 1)) return { phase: 'idle', u: 0, ac: false };
  const a = (t - 1) % 24;
  if (a < 1) return { phase: 'deploy', u: a, ac: false };
  if (a < 3) return { phase: 'show', u: 1, ac: true };
  if (a < 3.25) return { phase: 'glitch', u: (a-3)*4, ac: a < 3.125 };
  return { phase: 'idle', u: 0, ac: false };
}
let open = null, work = null, last = '';
function hull(sheet, u) {
  const c = sheet.getContext('2d'); c.clearRect(0, 0, W, H);
  // La cabina del primer fotograma coincide con la estampa del VT-02; las alas abiertas caben en la misma viñeta.
  const pose = afiladaPose(u, u*Math.PI*4, 1, 1), k = 1-.22*pose.wing;
  drawAfilada(c, 121+5*pose.wing, 53+2*pose.wing, k, pose, .3+u, 0);
}
function deployed() {
  if (!open) { open = makeCanvas(W,H); hull(open,1); }
  return open;
}
// Las franjas comparten píxeles con las dos naves: nunca se distorsionan cielo, rótulo ni controles.
const ORDER = [0,4,2,7,1,6,3,5,8,10,9,11];
function tear(c, original, step) {
  const source = deployed(), count = ORDER.length;
  c.clearRect(0,0,W,H);
  for (let i=0;i<count;i++) {
    const y = Math.floor(i*H/count), h = Math.floor((i+1)*H/count)-y;
    const delta = step-ORDER[i], shift = delta===0 ? (i%2===0 ? 5 : -4) : delta===1 ? (i%2===0 ? 2 : -1) : 0;
    c.drawImage(delta>=0 ? original : source, 0,y,W,h, shift,y,W,h);
  }
}
export function signalCard(original, state, reduced) {
  const {phase,u,ac}=state;
  if (phase==='idle' || (phase==='deploy' && (reduced || u<1/32))) return original;
  if (phase==='show' || reduced) return ac ? deployed() : original;
  const step = phase==='glitch' ? Math.floor(u*12) : Math.round(u*32), key = phase+step;
  if (!work) work=makeCanvas(W,H);
  if (key!==last) {
    if (phase==='deploy') hull(work,step/32);
    else tear(work.getContext('2d'),original,step);
    last=key;
  }
  return work;
}
