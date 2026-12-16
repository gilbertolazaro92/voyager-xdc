/**
 * Clima dinamico segun el bioma: en la tundra nieva, en el volcanico cae
 * ceniza, en el desierto vuelan la arena y el polvo, en los cristales flota el
 * polvillo brillante y en los bosques llueve de vez en cuando.
 *
 * Cada bioma pasa por ratos de calma y ratos de mal tiempo, con transiciones
 * suaves: no se enciende y se apaga de golpe. Las particulas viven en
 * coordenadas del mundo y se reciclan cuando salen de la pantalla, asi que
 * nunca hay que crear ni destruir nada mientras se juega.
 */
import { makeRng, clamp, mezclaHex } from "./util.js";

/** Lo que cae en cada bioma. `cada` es cuanto dura la calma entre chaparrones. */
export const CLIMAS = {
  TEMPLATE: { tipo: "lluvia", color: "#bfe4f5", velo: [96, 132, 170], veloAlpha: 0.14, cada: [70, 170], dura: [25, 60] },
  DESERT: { tipo: "arena", color: "#e2c98a", velo: [150, 130, 90], veloAlpha: 0.20, cada: [50, 130], dura: [20, 45] },
  TUNDRA: { tipo: "nieve", color: "#f2f8ff", velo: [200, 214, 236], veloAlpha: 0.16, cada: [35, 90], dura: [40, 95] },
  VOLCANIC: { tipo: "ceniza", color: "#8a7f7c", velo: [70, 52, 48], veloAlpha: 0.18, cada: [30, 80], dura: [45, 100] },
  CRYSTAL: { tipo: "cristal", color: "#e0c8ff", velo: [90, 74, 150], veloAlpha: 0.10, cada: [60, 140], dura: [30, 70] },
  BARREN: { tipo: "polvo", color: "#c7bda8", velo: [150, 140, 118], veloAlpha: 0.12, cada: [45, 110], dura: [25, 55] },
};

// Los desiertos estériles nunca producen lluvia o vegetación por compartir una paleta.
CLIMAS.HOT_WASTE={...CLIMAS.DESERT}; CLIMAS.ICE_WASTE={...CLIMAS.TUNDRA};
CLIMAS.REGOLITH={...CLIMAS.BARREN}; CLIMAS.PRAIRIE={...CLIMAS.TEMPLATE};

/** Cuantas particulas caben como maximo (las reparte el preset). */
const TOPE = 160;

export class Weather {
  constructor(planet, w, h) {
    this.planet = planet;
    this.w = w;
    this.h = h;
    this.rng = makeRng((planet ? planet.seed : 1) ^ 0x5bf03635);
    this.particulas = [];
    this.t = 0;                // reloj del parte meteorologico
    this.activo = false;       // esta lloviendo/nevando ahora mismo
    this.proximo = 25;         // segundos para el siguiente cambio
    this.intensidad = 0;       // 0..1: sube y baja despacio, no de golpe
    this.viento = 0;
    this.tipo = "lluvia";
    this.camX = 0;
    this.camY = 0;
    this.camY0 = 0;
    this.cuantas = 80;
    for (let i = 0; i < TOPE; i++) this.particulas.push(this.nueva(true));
  }

  /**
   * Clima que toca segun el bioma. Si le llega una mezcla (los dos biomas que
   * se tocan en la frontera y cuanto pesa el segundo), funde color, velo y
   * opacidad: lo que cae sigue siendo lo del bioma que manda, pero el tono
   * cambia poco a poco, no de golpe.
   */
  climaDe(mezcla) {
    const a = CLIMAS[typeof mezcla === "string" ? mezcla : mezcla.a] || CLIMAS.TEMPLATE;
    if (typeof mezcla === "string" || !(mezcla.t > 0.02)) return a;
    const b = CLIMAS[mezcla.b] || CLIMAS.TEMPLATE;
    const t = clamp(mezcla.t, 0, 1);
    return {
      tipo: a.tipo,                                    // manda el que mas pesa
      color: mezclaHex(a.color, b.color, t),
      velo: a.velo.map((v, i) => Math.round(v + (b.velo[i] - v) * t)),
      veloAlpha: a.veloAlpha + (b.veloAlpha - a.veloAlpha) * t,
      cada: a.cada, dura: a.dura,
    };
  }

  /** Una particula nueva. `enCualquierSitio` la reparte por toda la pantalla. */
  nueva(enCualquierSitio = false) {
    const p = {
      x: this.rng() * (this.planet ? this.planet.width : this.w),
      y: 0,
      vx: 0, vy: 0,
      vivo: false,
      tam: 1,
      luz: false,
    };
    this.recoloca(p, enCualquierSitio);
    return p;
  }

  /** Velocidad y tamano segun el tipo de tiempo que hace. */
  recoloca(p, enCualquierSitio) {
    const tipo = this.tipo;
    const r = this.rng;
    p.y = enCualquierSitio ? this.camY0 + r() * this.h : this.camY0 - r() * 24 - 4;
    switch (tipo) {
      case "lluvia":
        p.vy = 190 + r() * 120; p.vx = 0; p.tam = 1; p.alto = 3 + Math.floor(r() * 3); break;
      case "arena":
        p.vy = 10 + r() * 26; p.vx = 90 + r() * 90; p.tam = 1; p.alto = 1; break;
      case "nieve":
        p.vy = 22 + r() * 26; p.vx = 0; p.tam = r() < 0.25 ? 2 : 1; p.alto = p.tam; break;
      case "ceniza":
        // la mayoria cae despacio y alguna brasa sube
        if (r() < 0.18) { p.vy = -(16 + r() * 22); p.luz = true; } else { p.vy = 14 + r() * 22; p.luz = false; }
        p.vx = 0; p.tam = p.luz ? 1 : (r() < 0.3 ? 2 : 1); p.alto = p.tam; break;
      case "cristal":
        p.vy = 6 + r() * 14; p.vx = 0; p.tam = 1; p.alto = 1; break;
      default:                                   // polvo
        p.vy = 8 + r() * 18; p.vx = 40 + r() * 70; p.tam = 1; p.alto = 1; break;
    }
  }

  /**
   * Avanza el parte y las particulas. `cuantas` es el maximo que deja dibujar
   * el preset de graficos; `biome` es el bioma por el que va el explorador.
   */
  update(dt, camX, camY, mezcla, cuantas = 80) {
    this.camX = camX;
    this.camY0 = camY;
    this.camY = camY;
    const clima = this.climaDe(mezcla);
    this.tipo = clima.tipo;

    // el parte: ratos de calma y ratos de mal tiempo
    this.t += dt;
    if (this.t >= this.proximo) {
      this.t = 0;
      this.activo = !this.activo;
      const rango = this.activo ? clima.dura : clima.cada;
      this.proximo = rango[0] + this.rng() * (rango[1] - rango[0]);
    }
    // la intensidad sube y baja despacio: ni entra ni sale de golpe
    const objetivo = this.activo ? 1 : 0;
    this.intensidad += (objetivo - this.intensidad) * (1 - Math.exp(-0.35 * dt));
    // el viento va y viene
    this.viento = Math.sin(this.t * 0.12) * 26 + Math.sin(this.t * 0.37) * 12;

    this.cuantas = cuantas;
    if (this.intensidad < 0.02) return;
    const n = Math.min(this.particulas.length, Math.round(cuantas * this.intensidad));
    const ancho = this.planet ? this.planet.width : this.w;
    for (let i = 0; i < n; i++) {
      const p = this.particulas[i];
      p.x += (p.vx + this.viento + (p.luz ? 6 : 0)) * dt;
      p.y += p.vy * dt;
      // reciclado: lo que sale por un lado vuelve a entrar por el otro
      if (p.y > camY + this.h + 8 || p.y < camY - 40 || p.vivo === false) {
        p.vivo = true;
        p.x = camX + this.rng() * this.w;
        this.recoloca(p, false);
        if (p.vy < 0) p.y = camY + this.h + 4;      // las brasas suben desde abajo
      }
      if (p.x < 0) p.x += ancho;
      else if (p.x >= ancho) p.x -= ancho;
    }
  }

  /** Dibuja las particulas y el velo de mal tiempo. */
  draw(ctx, mezcla, camX, camY) {
    if (this.intensidad < 0.02) return;
    const clima = this.climaDe(mezcla);
    const n = Math.min(this.particulas.length,
      Math.round((this.cuantas || 80) * this.intensidad));
    // el velo: con mal tiempo el aire se ve sucio
    ctx.save();
    ctx.globalAlpha = clima.veloAlpha * this.intensidad;
    ctx.fillStyle = "rgb(" + clima.velo.join(",") + ")";
    if(this.planet){
      for(let sx=0;sx<this.w;){const wx=Math.round(camX)+sx,span=Math.min(16-((wx%16+16)%16),this.w-sx),end=Math.min(this.h,Math.max(0,Math.round(this.planet.surfaceAt(wx)-camY+2)));if(end>0)ctx.fillRect(sx,0,span,end);sx+=span;}
    }else ctx.fillRect(0,0,this.w,this.h);
    ctx.restore();

    const brasa = "#ff9a4a";
    for (let i = 0; i < n; i++) {
      const p = this.particulas[i];
      if (!p.vivo || (this.planet && p.y+(p.alto||p.tam)>this.planet.surfaceAt(p.x))) continue;
      const y = Math.round(p.y - camY);
      if (y < -8 || y > this.h + 8) continue;
      let x = Math.round(p.x - camX);
      const ancho = this.planet ? this.planet.width : this.w;
      if (x < -8) x += ancho;
      else if (x > this.w + 8) x -= ancho;
      if (x < -8 || x > this.w + 8) continue;
      ctx.fillStyle = p.luz ? brasa : clima.color;
      ctx.fillRect(x, y, p.tam, p.alto || p.tam);
    }
  }

  /** Cambia el tamano de la pantalla (al redimensionar). */
  resize(w, h) {
    this.w = w;
    this.h = h;
  }
}
