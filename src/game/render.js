import { Panorama } from './land_horizon.js';
/**
 * Render del planeta: cielo por bandas, capas de parallax, tiles y vista de
 * espacio con el planeta y sus lunas vistos desde la orbita.
 * Todo se dibuja en coordenadas logicas enteras para no romper la rejilla.
 */
import { Strata } from './land_strata.js';
import { drawBody } from "./celestial.js";
import { getAssets, makeCanvas } from "./assets.js";
import { TILE, AIR, GRASS, DIRT, STONE, SAND, SANDSTONE, SNOW, ICE, ASH, BEDROCK, ORE_COPPER, ORE_IRON, ORE_GOLD, CRYSTAL, BIOMES } from "./world.js";
import { makeRng, fbm1, clamp, lerp, wrap } from "./util.js";

let fortressSpriteSource = null, fortressSprite = null, fortressSilhouette = null;
function orbitFortressSprite(){
  const src=getAssets()?.fortressStation;
  if(!src||typeof Image==="undefined")return null;
  if(src!==fortressSpriteSource){fortressSpriteSource=src;fortressSprite=new Image();fortressSprite.src=src;fortressSilhouette=null;}
  if(!fortressSprite?.complete||!fortressSprite.naturalWidth)return null;
  if(!fortressSilhouette){
    fortressSilhouette=makeCanvas(fortressSprite.naturalWidth,fortressSprite.naturalHeight);
    const c=fortressSilhouette.getContext("2d");
    c.drawImage(fortressSprite,0,0);
    c.globalCompositeOperation="source-in";c.fillStyle="#526b78";c.fillRect(0,0,fortressSilhouette.width,fortressSilhouette.height);
    c.globalCompositeOperation="source-over";
  }
  return fortressSilhouette;
}

/** Azul de la noche: a el vira el cielo cuando se va la luz. */
const NOCHE = "#0a1030";

/** Nubes: cuerpo, luz de arriba y sombra de abajo. */
const CLOUD_COLORS = {
  TEMPLATE: { cuerpo: "#e8f2ff", luz: "#ffffff", sombra: "#b9cfe8" },
  DESERT: { cuerpo: "#f0e2c4", luz: "#fff6dc", sombra: "#c9b58c" },
  TUNDRA: { cuerpo: "#dce8f5", luz: "#f4faff", sombra: "#a9bed6" },
  VOLCANIC: { cuerpo: "#8a5c52", luz: "#b07a62", sombra: "#5a3730" },
  CRYSTAL: { cuerpo: "#d9c8f5", luz: "#f0e6ff", sombra: "#a893cc" },
  BARREN: { cuerpo: "#cfc9bb", luz: "#e8e2d4", sombra: "#9d9789" },
};

// Un mismo sprite aprobado, con cobertura/altura/opacidad según el parte real.
const CLOUD_WEATHER = {
  lluvia: { extra: 0.35, opacity: 0.76, opacityGain: 0.20, scale: 1.00, y: 0.00 },
  nieve:  { extra: 0.35, opacity: 0.72, opacityGain: 0.20, scale: 0.98, y: 0.025 },
  arena:  { extra: 0.22, opacity: 0.58, opacityGain: 0.18, scale: 0.92, y: 0.065 },
  ceniza: { extra: 0.20, opacity: 0.52, opacityGain: 0.17, scale: 0.88, y: 0.075 },
  cristal:{ extra: 0.18, opacity: 0.58, opacityGain: 0.16, scale: 0.90, y: 0.02 },
  polvo:  { extra: 0.22, opacity: 0.56, opacityGain: 0.17, scale: 0.90, y: 0.07 },
};
export function cloudWeatherState(weather = null) {
  const type = weather?.tipo || "lluvia", profile = CLOUD_WEATHER[type] || CLOUD_WEATHER.lluvia;
  const intensity = clamp(Number.isFinite(weather?.intensidad) ? weather.intensidad : 0, 0, 1);
  const wind = Number.isFinite(weather?.viento) ? weather.viento : 0;
  return {
    coverage: clamp(0.65 + profile.extra * intensity, 0, 1),
    opacity: profile.opacity + profile.opacityGain * intensity,
    scale: 0.75 * profile.scale,
    yOffset: profile.y,
    speed: 0.45 + 0.85 * clamp(Math.abs(wind) / 38, 0, 1) + intensity * 0.35,
    direction: wind < 0 ? -1 : 1,
  };
}

/** El sol (o los soles) de cada bioma: disco y corona. */
const SUN_COLORS = {
  TEMPLATE: { disco: "#ffe9a0", nucleo: "#fff8d8", halo: "#ffcf5c" },
  DESERT: { disco: "#ffd77a", nucleo: "#fff2c4", halo: "#f0a83c" },
  TUNDRA: { disco: "#e8f0ff", nucleo: "#ffffff", halo: "#bcd4f0" },
  VOLCANIC: { disco: "#ff8a5c", nucleo: "#ffc49a", halo: "#c94a2a" },
  CRYSTAL: { disco: "#e0c8ff", nucleo: "#f6ecff", halo: "#9a6ad0" },
  BARREN: { disco: "#f0e6cf", nucleo: "#fffaf0", halo: "#c2b79a" },
};
/** Dibujos distintos de cada material (vienen del arte). */


/** Paleta de cielo segun altura (px sobre el suelo) y bioma. */
const SKY_STOPS = [
  { alt: 0, colors: { TEMPLATE: "#9fdcf0", DESERT: "#f0d79a", TUNDRA: "#b9cbe8", VOLCANIC: "#a85340", CRYSTAL: "#8f7cc4", BARREN: "#bdb1a0" } },
  { alt: 140, colors: { TEMPLATE: "#5fb2dd", DESERT: "#d8b06a", TUNDRA: "#7f9fcd", VOLCANIC: "#8a4038", CRYSTAL: "#6b56a4", BARREN: "#8f8578" } },
  { alt: 380, colors: { TEMPLATE: "#2f7ec0", DESERT: "#a9814e", TUNDRA: "#4a6ba4", VOLCANIC: "#5c2c33", CRYSTAL: "#463a78", BARREN: "#5f584f" } },
  { alt: 700, colors: { TEMPLATE: "#1a4079", DESERT: "#5e4a44", TUNDRA: "#26407a", VOLCANIC: "#33182a", CRYSTAL: "#2a2050", BARREN: "#3a362f" } },
  { alt: 1000, colors: { TEMPLATE: "#0b1b3c", DESERT: "#231c30", TUNDRA: "#0f2148", VOLCANIC: "#180d20", CRYSTAL: "#141034", BARREN: "#1a1915" } },
  { alt: 1400, colors: { TEMPLATE: "#05070f", DESERT: "#05070f", TUNDRA: "#05070f", VOLCANIC: "#08060e", CRYSTAL: "#06060f", BARREN: "#050509" } },
];

function hexToRgb(h) {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((c) => clamp(Math.round(c), 0, 255).toString(16).padStart(2, "0")).join("");
}

/**
 * Paleta de un punto del planeta. `mezcla` viene de planet.biomeBlendAt() y
 * trae los dos biomas que se tocan y cuanto pesa el segundo: aqui se funden
 * sus colores y el resultado se cachea un fotograma, que se calcula muchas
 * veces por dibujo.
 */
function paleta(tabla, mezcla) {
  const alias = b=>BIOMES[b]?.palette || b;
  if (typeof mezcla === 'object') mezcla={a:alias(mezcla.a),b:alias(mezcla.b),t:mezcla.t};
  else mezcla=alias(mezcla);
  if (typeof mezcla === "string") return tabla[mezcla] || tabla.TEMPLATE;
  const A = tabla[mezcla.a] || tabla.TEMPLATE;
  const B = tabla[mezcla.b] || tabla.TEMPLATE;
  const t = mezcla.t || 0;
  if (t < 0.02) return A;
  if (typeof A === "string") return mixHex(A,B,t);
  if (Array.isArray(A)) return A.map((c, i) => mixHex(c, B[i], t));
  const out = {};
  for (const k of Object.keys(A)) out[k] = mixHex(A[k], B[k], t);
  return out;
}

function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

function cieloDe(altitude, biome) {
  const key = BIOMES[biome]?.palette || (BIOMES[biome] ? biome : "TEMPLATE");
  let lo = SKY_STOPS[0], hi = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    if (altitude >= SKY_STOPS[i].alt && altitude <= SKY_STOPS[i + 1].alt) {
      lo = SKY_STOPS[i]; hi = SKY_STOPS[i + 1];
      break;
    }
  }
  if (altitude >= hi.alt) return hi.colors[key] || hi.colors.TEMPLATE;
  const t = (altitude - lo.alt) / Math.max(1, hi.alt - lo.alt);
  return mixHex(lo.colors[key] || lo.colors.TEMPLATE, hi.colors[key] || hi.colors.TEMPLATE, t);
}

function skyColorAt(altitude, mezcla) {
  if (typeof mezcla === "string") return cieloDe(altitude, mezcla);
  const a = cieloDe(altitude, mezcla.a);
  return (mezcla.t || 0) < 0.02 ? a : mixHex(a, cieloDe(altitude, mezcla.b), mezcla.t);
}

/**
 * Ciclo dia/noche: una hora del planeta por minuto real, asi que el dia
 * entero (24 horas) dura 24 minutos. Devuelve cuanta luz hay, el tinte que se
 * le pone a la escena y cuantaopacidad tiene ese tinte.
 */
export const HORAS_POR_SEGUNDO = 1 / 60;

/**
 * Cada tramo empieza y acaba donde lo hace el vecino (misma luz, mismo tinte
 * y mismas estrellas) y ademas entra y sale en pendiente cero: por eso el
 * relevo entre el dia y la noche no se nota como un corte, sino como un
 * cambio que va de menos a mas.
 */
const suave = (t) => t * t * (3 - 2 * t);

export function cicloDia(hora) {
  const h = ((hora % 24) + 24) % 24;
  if (h < 5) {
    // noche cerrada
    const t = Math.min(1, h / 5);
    return { luz: 0.05, tinte: "#0a1030", alpha: 0.5 - 0.08 * t, estrellas: 1 };
  }
  if (h < 7.5) {
    // amanecer
    const t = suave((h - 5) / 2.5);
    return { luz: 0.05 + 0.95 * t, tinte: "#ff9a5c", alpha: 0.42 * (1 - t), estrellas: 1 - t };
  }
  if (h < 17) {
    return { luz: 1, tinte: "#ffb46b", alpha: 0, estrellas: 0 };
  }
  if (h < 19.5) {
    // atardecer
    const t = suave((h - 17) / 2.5);
    return { luz: 1 - 0.9 * t, tinte: "#ff7a3c", alpha: 0.30 * t, estrellas: t * 0.8 };
  }
  // anochecer: acaba exactamente donde empieza la noche cerrada (luz 0.05,
  // alpha 0.5 y todas las estrellas fuera), para que medianoche no salte
  const t = suave(Math.min(1, (h - 19.5) / 2));
  return { luz: 0.05 + 0.05 * (1 - t), tinte: "#0a1030", alpha: 0.30 + 0.20 * t, estrellas: 0.8 + 0.2 * t };
}

const smoothstep = (t) => t * t * (3 - 2 * t);

/** Intensidad visual relativa: la zona habitable conserva el día actual,
 * los cuerpos interiores reciben más luz y los exteriores se acercan a la noche.
 * No interviene en temperatura, crecimiento, energía ni balance. */
export function solarDaylight(body, band) {
  if (!body || !band || !Number.isFinite(body.dist) || body.dist <= 0) return 1;
  const d = body.dist, inner = band.inner, outer = band.outer;
  if (d < inner) {
    const t = smoothstep(clamp((inner - d) / Math.max(1, inner - band.near), 0, 1));
    return 1 + 0.65 * t;
  }
  if (d > outer) {
    const t = smoothstep(clamp((d - outer) / Math.max(1, band.far - outer), 0, 1));
    return 1 - 0.94 * t;
  }
  return 1;
}

/** Radio aparente del disco: angularmente proporcional al radio estelar dividido por la distancia,
 * normalizado para que el centro de la zona habitable conserve el tamaño actual. */
export function apparentSunRadius(body, band, starType = "G") {
  if (!body || !band || !Number.isFinite(body.dist) || body.dist <= 0) return 7;
  const reference = Math.max(1, (band.inner + band.outer) / 2);
  const classRadius = starType === "A" ? 1.35 : starType === "K" ? 0.82 : 1;
  return clamp(7 * classRadius * reference / body.dist, 1.3, 14);
}

/** Posición de una luna real en el arco local: su órbita define el desfase,
 * la rotación del mundo la hace cruzar el cielo y la fase orbital deriva lentamente. */
export function moonSkyPose(moon, hour, time, w, h) {
  if (!moon || !Number.isFinite(moon.ang)) return null;
  const periodSeconds = 27.3 * 24 * 60;
  const orbitalRate = (Number.isFinite(moon.speed) ? moon.speed : 1.3) / 1.3;
  const phaseHours = moon.ang * 24 / (Math.PI * 2) +
    time * (Math.PI * 2 / periodSeconds) * orbitalRate * 24 / (Math.PI * 2);
  const local = ((hour + phaseHours) % 24 + 24) % 24;
  if (local < 6 || local > 18) return null;
  const t = (local - 6) / 12;
  return {
    x: Math.round(w * (0.10 + 0.80 * t)),
    y: Math.round(h * 0.46 - Math.sin(t * Math.PI) * h * 0.30),
    aboveHorizon: true,
  };
}

/** Aplica luz estelar sólo a la imagen del mundo; el HUD y la simulación no cambian. */
export function applySolarLight(ctx, w, h, factor, daylight, tint, blend = 1) {
  const exposure = 1 + (factor - 1) * clamp(daylight, 0, 1);
  if (exposure > 1.01) {
    const alpha = clamp((exposure - 1) * 0.55, 0, 0.34) * blend;
    if (alpha <= 0.005) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = alpha;
    ctx.fillStyle = tint || "#ffdb8f";
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (exposure < 0.99) {
    const alpha = clamp((1 - exposure) * 0.76, 0, 0.72) * blend;
    if (alpha <= 0.005) return;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = alpha;
    ctx.fillStyle = mixHex("#07101f", tint || "#ffdb8f", 0.12);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export class PlanetRenderer {
  constructor(planet, w, h, parent = null, sky = {}) {
    this.parent = parent;
    this.planet = planet;
    this.star = sky.star || { type: "G", tint: "#ffdb8f" };
    this.orbitBand = sky.band || null;
    this.solarBody = sky.solarBody || null;
    this.daylight = solarDaylight(this.solarBody, this.orbitBand);
    this.moons = Array.isArray(sky.moons) ? sky.moons.slice() : [];
    this.fortress = sky.fortress === true;
    this.cloudSprite = null;
    this.cloudTintCache = new Map();
    const cloudData = getAssets()?.cloud;
    if (cloudData && typeof Image !== "undefined") {
      this.cloudSprite = new Image();
      this.cloudSprite.src = cloudData;
    }
    this.w = w;
    this.h = h;
    this.groundArt = new Strata(planet);
    const maxW = Math.max(w, 1600), maxH = Math.max(h, 900);
    this.stars = this.buildStars(maxW, maxH, 150, planet.seed);
    this.starsFar = this.buildStars(maxW, maxH, 90, planet.seed + 7);
    this.panorama = new Panorama(planet,!!parent);
    this.clouds = this.buildClouds();
    // calidad: cuantas capas y cuantos dibujos se usan. Se cambia en caliente
    // desde el menu, asi que no se decide al construir el renderer.
    this.preset = { cloudLayers: 3, ridgeLayers: 3, tileVariants: 3, sunHalo: true, wind: true, blend: true, starCount: 100 };
    this.presetSource = null;
    this.spaceRowsKey = "";
    this.spaceRows = [];
  }

  /**
   * Cambia el tamano del lienzo (al girar el movil, zoom o cambiar de ventana).
   */
  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
  }

  syncSize(w, h) {
    this.w = w;
    this.h = h;
  }

  /** Aplica el preset de graficos. Barato: solo guarda los numeros. */
  setPreset(preset) {
    if (!preset || preset === this.presetSource) return;
    this.presetSource = preset;
    this.preset = {
      cloudLayers: preset.cloudLayers === undefined ? 3 : preset.cloudLayers,
      ridgeLayers: preset.ridgeLayers === undefined ? 3 : preset.ridgeLayers,
      tileVariants: preset.tileVariants === undefined ? 3 : preset.tileVariants,
      sunHalo: preset.sunHalo !== false,
      blend: preset.blend !== false,
      wind: preset.wind !== false,
      starCount: preset.starCount === undefined ? 100 : preset.starCount,
    };
  }

  /** Color del cielo a una altitud, con la mezcla de biomas de un punto. */
  skyAt(altitude, mezcla) { return skyColorAt(altitude, mezcla); }

  /** Como cae la luz en una hora concreta del planeta. */
  diaEn(hora) { return cicloDia(hora); }

  buildStars(w, h, count, seed) {
    const rng = makeRng(seed ^ 0x51ed270b);
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.floor(rng() * w),
        y: Math.floor(rng() * h),
        c: rng() < 0.16 ? "#ffffff" : rng() < 0.5 ? "#cfd6ff" : "#7b83b0",
        b: rng() < 0.12 ? 2 : 1,
      });
    }
    return list;
  }

  /**
   * Nubes de tres capas: cada una va a su velocidad y su propio parallax, asi
   * el cielo tiene profundidad. Se mueven solas con el viento, muy despacio.
   */
  buildClouds() {
    const rng = makeRng(this.planet.seed ^ 0x9e3779b9);
    const layers = [];
    for (let layer = 0; layer < 3; layer++) {
      const clouds = [], count = 4 + layer * 2;
      for (let i = 0; i < count; i++) {
        const width = Math.round((42 + rng() * 54 + layer * (28 + rng() * 24)) * (this.w / 320) * 0.75);
        const aspect = 0.34 + rng() * 0.16;
        clouds.push({
          x: rng() * (this.w + width + 100),
          y: 12 + rng() * Math.max(18, this.h * 0.34),
          w: width,
          h: Math.max(18, Math.round(width * aspect)),
          par: 0.035 + layer * 0.075,
          vel: (0.48 + rng() * 0.62) * (1 + layer * 0.72),
          flip: rng() < 0.5,
          opacity: 0.46 + rng() * 0.28,
          weight: rng(),
        });
      }
      layers.push(clouds);
    }
    return layers;
  }

  cloudForPalette(pal) {
    const image = this.cloudSprite;
    if (!image?.complete || !image.naturalWidth) return null;
    const key = [pal.cuerpo, pal.luz, pal.sombra].join(":");
    if (this.cloudTintCache.has(key)) return this.cloudTintCache.get(key);
    if (this.cloudTintCache.size >= 12) this.cloudTintCache.delete(this.cloudTintCache.keys().next().value);
    const canvas = makeCanvas(image.naturalWidth, image.naturalHeight), ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0);
    // Tintes por bioma en capas source-atop: respetan el volumen y los detalles del sprite aprobado.
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = 0.16; ctx.fillStyle = pal.cuerpo; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 0.14; ctx.fillStyle = pal.luz; ctx.fillRect(0, 0, canvas.width, Math.ceil(canvas.height * 0.24));
    ctx.globalAlpha = 0.18; ctx.fillStyle = pal.sombra; ctx.fillRect(0, Math.floor(canvas.height * 0.64), canvas.width, Math.ceil(canvas.height * 0.36));
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    this.cloudTintCache.set(key, canvas);
    return canvas;
  }

  /**
   * El sol del bioma: un disco de bloques con su corona, casi quieto en el
   * cielo (se mueve con la camara, pero muy poco) y mas alto cuanto mas subes.
   */
  drawSky(ctx, camY, altitude, mezcla, starAlpha, luz = 1) {
    const w = this.w, h = this.h;
    const step = 4;
    const altTop = altitude + (h / 2 - 0);
    const altBottom = altitude - (h / 2);
    for (let y = 0; y < h; y += step) {
      const t = 1 - (y + step / 2) / h;
      const alt = lerp(altBottom, altTop, t);
      // de noche el cielo se va al azul de la noche, no se apaga del todo:
      // asi la silueta del terreno sigue leyendose
      const base = skyColorAt(Math.max(0, alt), mezcla);
      ctx.fillStyle = luz >= 1 ? base : mixHex(base, NOCHE, (1 - luz) * 0.88);
      ctx.fillRect(0, y, w, step);
    }
    if (starAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = starAlpha;
      this.drawStars(ctx, this.starsFar, camY * 0.02, 0.55);
      this.drawStars(ctx, this.stars, camY * 0.05, 1);
      ctx.restore();
    }
  }

  drawStars(ctx, list, offsetY, alpha) {
    const w = this.w, h = this.h;
    ctx.save();
    ctx.globalAlpha *= alpha;
    // el preset decide cuantas estrellas se ven (las listas estan ordenadas
    // al azar, asi que recortar por el final no deja huecos)
    const cuantas = Math.min(list.length, Math.round(this.preset.starCount * (list === this.stars ? 1 : 0.6)));
    for (let i = 0; i < cuantas; i++) {
      const s = list[i];
      const y = (((s.y - offsetY) % h) + h) % h;
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x, Math.round(y), s.b, s.b);
    }
    ctx.restore();
  }

  drawParent(ctx, camX, altitude) {
    if (!this.parent) return;
    const longitude = 2*Math.PI*camX/this.planet.width + (this.planet.seed%421)*.1;
    const x = this.w*(.60 + .088*Math.cos(longitude));
    const y = this.h*(.235 + .042*Math.sin(longitude)) + clamp(altitude/1000,0,1)*8;
    const r = clamp(this.h*.096,13,32) * (.85+this.parent.r/46);
    drawBody(ctx,this.parent,x,y,r);
  }
  drawSun(ctx, camX, altitude, mezcla, hora = 12, daylight = this.daylight) {
    const tint = this.star?.tint || "#ffdb8f";
    const r = apparentSunRadius(this.solarBody, this.orbitBand, this.star?.type || "G");
    const h = ((hora % 24) + 24) % 24;
    const deDia = h >= 5.5 && h <= 18.5;
    if (!deDia) return; // El cuerpo celeste nocturno, si lo hay, se dibuja desde las lunas reales.
    const t = (h - 6) / 12;
    const arco = Math.sin(clamp(t, 0, 1) * Math.PI);
    const x = Math.round(wrap(this.w * (0.10 + 0.80 * clamp(t, 0, 1)) - camX * 0.015, this.w));
    const y = Math.round(this.h * 0.46 - arco * (this.h * 0.30) + clamp(altitude / 900, 0, 1) * 26);
    if (arco < 0.02) return;
    const c = { disco: mixHex(tint, "#fff1d6", 0.36), nucleo: "#fffdf2", halo: tint };
    const visibleR = Math.max(1, Math.round(r));
    if (this.preset.sunHalo && visibleR >= 4) {
      for (const [rr, a] of [[visibleR + 5, 0.07], [visibleR + 3, 0.13]]) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = c.halo;
        for (let dy = -rr; dy <= rr; dy++) {
          const hw = Math.round(Math.sqrt(Math.max(0, rr * rr - dy * dy)));
          if (hw > 0) ctx.fillRect(x - hw, y + dy, hw * 2, 1);
        }
        ctx.restore();
      }
    }
    for (let dy = -visibleR; dy <= visibleR; dy++) {
      const hw = Math.round(Math.sqrt(Math.max(0, visibleR * visibleR - dy * dy)));
      if (hw < 1) continue;
      ctx.fillStyle = dy < -visibleR * 0.4 ? c.nucleo : dy > visibleR * 0.35 ? c.halo : c.disco;
      ctx.fillRect(x - hw, y + dy, hw * 2, 1);
    }
    if (this.preset.sunHalo && visibleR >= 4) {
      ctx.fillStyle = c.halo;
      ctx.fillRect(x, y - visibleR - 3, 1, 2);
      ctx.fillRect(x, y + visibleR + 2, 1, 2);
      ctx.fillRect(x - visibleR - 3, y, 2, 1);
      ctx.fillRect(x + visibleR + 2, y, 2, 1);
    }
  }

  /** Las lunas visibles son las que orbitan este planeta en el sistema real,
   * dibujadas con su mismo disco procedural que en el Atlas. */
  drawSurfaceMoons(ctx, camX, altitude, hour, time, daylight = this.daylight) {
    if (this.parent || !this.moons.length) return;
    const h = ((hour % 24) + 24) % 24;
    for (const moon of this.moons) {
      const p = moonSkyPose(moon, h, time, this.w, this.h);
      if (!p) continue;
      const x = wrap(p.x - camX * 0.008, this.w);
      const y = p.y + clamp(altitude / 900, 0, 1) * 20;
      const isDay = h >= 7.5 && h < 17;
      const alpha = isDay ? clamp(0.38 - Math.max(0, daylight - 1) * 0.14, 0.18, 0.4) : 0.96;
      ctx.save();
      ctx.globalAlpha = alpha;
      drawBody(ctx, moon, x, y, clamp(3.5 + (moon.r - 3) * 0.35, 3.5, 4.2));
      ctx.restore();
    }
  }

  /**
   * Nubes de las tres capas. Cada nube es una campana de bloques: ancha por el
   * centro y estrecha por los extremos, con luz arriba y sombra abajo.
   */
  drawClouds(ctx, camX, time, mezcla, fade = 1, weather = null) {
    if (fade <= 0.02 || weather?.kind === "luna" || weather?.atmosphere === false) return;
    const layers = Math.min(this.clouds.length, this.preset.cloudLayers);
    if (layers <= 0) return;
    const sprite = this.cloudForPalette(paleta(CLOUD_COLORS, mezcla));
    if (!sprite) return; // La build incluye el PNG; si falla la carga, el cielo queda limpio.
    const weatherState = cloudWeatherState(weather);
    for (let layer = 0; layer < layers; layer++) {
      const depthAlpha = (0.32 + layer * 0.22) * fade * weatherState.opacity;
      for (const cloud of this.clouds[layer]) {
        // Cada nube entra de forma progresiva al crecer el parte; en calma queda
        // aproximadamente un 65% visible. El resultado es estable por semilla.
        const visibility = clamp((weatherState.coverage - cloud.weight + 0.12) / 0.24, 0, 1);
        if (visibility <= 0.01) continue;
        const width = Math.max(1, Math.round(cloud.w * weatherState.scale)),
          height = Math.max(1, Math.round(cloud.h * weatherState.scale)),
          span = this.w + width + 40,
          drift = this.preset.wind ? time * cloud.vel * weatherState.speed * weatherState.direction : 0,
          x = Math.round(wrap(cloud.x + drift - camX * cloud.par, span) - width - 20),
          y = Math.round(cloud.y + this.h * weatherState.yOffset);
        ctx.save();
        ctx.globalAlpha = depthAlpha * cloud.opacity * visibility;
        if (cloud.flip) {
          ctx.translate(Math.round(x + width), 0);
          ctx.scale(-1, 1);
          ctx.drawImage(sprite, 0, y, width, height);
        } else ctx.drawImage(sprite, x, y, width, height);
        ctx.restore();
      }
    }
  }

  /** Tres cinturones independientes, recortados por el suelo real de primer plano. */
  drawRidges(ctx,camX,camY,altitude,mix,horizon){this.panorama.draw(ctx,camX,horizon,altitude,mix,this.w,this.h,this.preset.ridgeLayers);}

  /** Una capa geológica limitada por los tiles reales y cacheada por sectores. */
  drawTerrain(ctx,camX,camY){this.groundArt.draw(ctx,camX,camY,this.w,this.h,this.preset.tileVariants);}

  /** Filas visibles del arco orbital: radio y límites no dependen de la cámara. */
  spaceArcRows(R,topY) {
    const w=this.w,h=this.h,key=`${w}/${h}/${R}/${topY}`;
    if(key===this.spaceRowsKey)return this.spaceRows;
    const cx=w/2,cy=topY+R,rows=[];
    for(let y=0;y<h;y++){
      const dy=y-cy,rr=R*R-dy*dy;
      if(rr<=0)continue;
      const half=Math.sqrt(rr);
      if(half<1)continue;
      const x0=Math.round(cx-half),x1=Math.round(cx+half);
      if(x1<0||x0>=w)continue;
      const left=Math.max(0,x0);
      rows.push({y,left,width:Math.min(w,x1)-left,depth:clamp((y-topY)/Math.max(1,h-topY),0,1)});
    }
    this.spaceRowsKey=key;this.spaceRows=rows;
    return rows;
  }

  // ---------------------------------------------------------------- espacio

  /** Vista orbital: fondo estelar, planeta como arco y lunas en orbita. */
  drawSpace(ctx, altitude, shipX, time, fortress = this.fortress) {
    const w = this.w, h = this.h;
    ctx.fillStyle = "#05060f";
    ctx.fillRect(0, 0, w, h);
    this.drawStars(ctx, this.stars, 0, 0.9);
    this.drawStars(ctx, this.starsFar, shipX * 0.01, 0.5);

    const shrink = clamp((altitude - 1150) / 900, 0, 1);
    const R = Math.round(lerp(900, 360, shrink));
    const topY = Math.round(lerp(h * 0.58, h * 0.72, shrink));
    if(fortress)this.drawFortressStation(ctx,R,topY);

    // lunas detras del planeta
    if (this.parent) this.drawParent(ctx, shipX - w/2, altitude);
    else for (const m of this.moons) this.drawMoon(ctx, m, time, w, h, R, topY, 0.55);

    // planeta
    const cx = w / 2;
    const cy = topY + R;
    const rim = skyColorAt(0, this.planet.biomeBlendAt(shipX));
    const body = mixHex(rim, "#101426", 0.55);
    const dark = mixHex(body, "#05070f", 0.55);
    // Color de banda constante por fotograma; evitar recomputar la mezcla en cada fila.
    const bandTint=mixHex(body,rim,0.5),shipBand=Math.sin(shipX*0.004)*2;
    for (const row of this.spaceArcRows(R,topY)) {
      let col = mixHex(body, dark, row.depth);
      // bandas de terreno
      const band = Math.sin(row.y * 0.16 + shipBand) * 0.5 + 0.5;
      col = mixHex(col, bandTint, band * 0.28);
      ctx.fillStyle = col;
      ctx.fillRect(row.left, row.y, row.width, 1);
    }
    // atmosfera: arco de luz en el limbo superior
    ctx.save();
    ctx.globalAlpha = 0.45;
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = mixHex(rim, "#ffffff", 0.35 - k * 0.1);
      const y = topY + k;
      const dy = y - cy;
      const rr = R * R - dy * dy;
      if (rr <= 0) continue;
      const half = Math.sqrt(rr);
      ctx.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
    }
    ctx.restore();

    if (!this.parent) for (const m of this.moons) this.drawMoon(ctx, m, time, w, h, R, topY, 1);
  }

  /** Silueta fija de F0, anclada al limbo del planeta y detrás del disco. */
  drawFortressStation(ctx,R,topY){
    const cx=this.w/2,cy=topY+R,
      x=Math.round(cx+R*.52),y=Math.round(cy-R*.86),
      w=Math.round(clamp(R*.23,70,98)),h=Math.round(w*96/256),
      image=orbitFortressSprite();
    ctx.save();ctx.globalAlpha=.92;ctx.imageSmoothingEnabled=false;
    if(image)ctx.drawImage(image,x-w/2,y-h/2,w,h);
    else{
      ctx.fillStyle="#405762";
      ctx.fillRect(x-w/2,y-h*.15,w,h*.3);
      ctx.fillRect(x-w*.35,y-h*.35,w*.7,h*.7);
      ctx.fillRect(x-w*.48,y-h*.08,w*.18,h*.16);
      ctx.fillRect(x+w*.30,y-h*.08,w*.18,h*.16);
      ctx.fillStyle="#243842";ctx.fillRect(x-w*.22,y+h*.15,w*.44,h*.2);
    }
    // Ventanas cálidas, pocas y pequeñas para que siga leyendo como una silueta lejana.
    ctx.globalAlpha=.7;ctx.fillStyle="#ffc878";
    for(const dx of [-.26,-.08,.10,.28])ctx.fillRect(Math.round(x+w*dx),Math.round(y-1),2,1);
    ctx.restore();
  }

  drawMoon(ctx, moon, time, w, h, R, topY, alpha) {
    const parent = this.solarBody;
    const ang = moon.ang + time * (moon.speed || 1) * 0.025;
    const orbit = clamp((moon.dist - (parent?.r || 0)) / 25, 0.55, 1);
    const orbitR = R * 1.25 * orbit;
    const cx = w / 2 + Math.cos(ang) * orbitR;
    const cy = topY + R * 0.55 + Math.sin(ang) * orbitR * 0.42;
    if (cx < -60 || cx > w + 60 || cy < -60 || cy > h + 60) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    drawBody(ctx, moon, cx, cy, clamp(4 + moon.r * 0.55, 5, 7));
    ctx.restore();
  }
}
