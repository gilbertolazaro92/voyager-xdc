/**
 * Reentrada en la atmosfera: cuando la nave cae desde el espacio a toda
 * velocidad, el aire la envuelve en llamas.
 *
 * El efecto tiene tres partes: el penacho de fuego (detras de la nave, porque
 * el aire se calienta por delante y la estela queda arriba), las chispas que se
 * desprenden y el resplandor en los bordes de la pantalla, que es lo que se ve
 * desde la cabina. Todo se apaga solo al frenar o al tomar tierra.
 */
import { wrapDelta } from "./util.js";
const ROJO = "#c9391a";
const NARANJA = "#ff7a2a";
const AMARILLO = "#ffd27a";
const CHISPA = "#ffb347";

/** A partir de que velocidad de caida se calienta la nave. */
const VEL_MIN = 95;

export class Reentry {
  constructor(ship) {
    this.ship = ship;
    this.nivel = 0;          // 0 apagado, 1 ardiendo
    this.chispas = [];
    this.t = 0;
    this.ruido = 0;          // para no disparar el sonido en cada fotograma
    // el fuego solo vale para la bajada desde el espacio: si la nave no ha
    // salido del planeta, por rapido que caiga dentro de la atmosfera, no se
    // calienta (volar bajo y dejarse caer no es una reentrada)
    this.desdeEspacio = false;
  }

  /** ¿Esta la nave entrando en la atmosfera a toda velocidad? */
  update(dt) {
    const s = this.ship;
    this.t += dt;
    // se recuerda si la nave ha estado en el espacio; al tomar tierra se
    // olvida, y hace falta volver a salir para que el efecto se pueda dar
    if (s.state === "space") this.desdeEspacio = true;
    if (s.state === "landed") this.desdeEspacio = false;
    const cae = this.desdeEspacio && s.state !== "landed" &&
      s.vy > VEL_MIN && s.altitude < 1100 && s.altitude > 30;
    const objetivo = cae ? Math.min(1, (s.vy - VEL_MIN) / 190) : 0;
    this.nivel += (objetivo - this.nivel) * (1 - Math.exp(-5 * dt));
    if (this.nivel < 0.02) this.nivel = objetivo > 0 ? this.nivel : 0;

    // chispas: salen del penacho hacia arriba y se apagan enseguida
    if (this.nivel > 0.15 && this.chispas.length < 70 && (Math.random() < Math.max(0.45, this.nivel * 0.9))) {
      this.chispas.push({
        x: s.x + (Math.random() - 0.5) * s.w * 0.7,
        y: s.y - s.h * 0.4,
        vx: (Math.random() - 0.5) * 60 - s.vx * 0.15,
        vy: -s.vy * (0.25 + Math.random() * 0.35),
        vida: 0.35 + Math.random() * 0.5,
        t: 0,
      });
    }
    for (let i = this.chispas.length - 1; i >= 0; i--) {
      const c = this.chispas[i];
      c.t += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.t >= c.vida) this.chispas.splice(i, 1);
    }
    if (this.nivel <= 0.02) this.chispas.length = 0;
  }

  /** Flujo térmico detrás del fuselaje: nunca cubre el visor ni la pasarela. */
  drawTras(ctx,camX,camY){
    if(this.nivel<.05)return;const s=this.ship,n=this.nivel,x=wrapDelta(camX,s.x,s.planet.width),y=s.y-camY;
    ctx.save();for(let i=-6;i<=6;i++){const k=Math.abs(i)/6,dx=i*s.w*.071;
      const base=y-s.h*(.24+.12*k),length=(16+14*k+5*Math.sin(13*this.t+i))*n;
      for(let j=0;j<length;j+=2){ctx.globalAlpha=n*(1-j/length)*.48;ctx.fillStyle=j<4?AMARILLO:j<11?NARANJA:ROJO;
        ctx.fillRect(Math.round(x+dx+Math.sign(i)*j*.33),Math.round(base-j),4,3);}}
    ctx.restore();
  }
  drawDelante(ctx,camX,camY){if(!this.chispas.length)return;ctx.save();
    for(const c of this.chispas){ctx.fillStyle=c.t<c.vida*.4?AMARILLO:CHISPA;ctx.globalAlpha=(1-c.t/c.vida)*this.nivel;
      ctx.fillRect(Math.round(wrapDelta(camX,c.x,this.ship.planet.width)),Math.round(c.y-camY),1,2);}
    ctx.restore();}

  /** El resplandor en los bordes: lo que se ve desde dentro de la cabina. */
  drawBordes(ctx, w, h) {
    if (this.nivel <= 0.05) return;
    const n = Math.min(1, this.nivel);
    const franjas = [
      [10, 0.10 * n],
      [10, 0.06 * n],
      [10, 0.03 * n],
    ];
    for (const borde of ["arriba", "abajo", "izquierda", "derecha"]) {
      let x = 0, y = 0, dx = 0, dy = 0, ancho = w, alto = h;
      if (borde === "arriba") { alto = 0; dy = 1; }
      if (borde === "abajo") { y = h; alto = 0; dy = -1; }
      if (borde === "izquierda") { ancho = 0; dx = 1; }
      if (borde === "derecha") { x = w; ancho = 0; dx = -1; }
      let px = x, py = y;
      for (const [grosor, alpha] of franjas) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = NARANJA;
        if (borde === "arriba" || borde === "abajo") {
          ctx.fillRect(0, Math.min(py, py + dy * grosor), w, grosor);
        } else {
          ctx.fillRect(Math.min(px, px + dx * grosor), 0, grosor, h);
        }
        ctx.restore();
        px += dx * grosor;
        py += dy * grosor;
      }
    }
  }
}
