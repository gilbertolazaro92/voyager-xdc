/**
 * Sistema solar de la partida.
 *
 * Se fabrica entero a partir de la semilla de la partida, asi que la misma
 * semilla da siempre el mismo sistema: nunca hay que guardarlo, basta con
 * recordar en que cuerpo estas.
 *
 * Cada cuerpo (planeta o luna) trae su propia semilla y su propia anchura, de
 * modo que genera su propio planeta al viajar a el. El sol no es elegible:
 * se dibuja en el centro y no se puede visitar.
 */
import { makeRng } from "./util.js";
import { describeSystem } from "./celestial.js";
import { solarBand, classifyBody } from "./orbital_climate.js";
import { assignRisk } from "./patrol.js";
import { assignFortress } from "./fortress.js";
import { makeYard } from "./yard_plan.js";
import { Planet } from "./world.js";

/** Numero de planetas del sistema, sin contar las lunas. */
export const PLANETAS_MIN = 4;
export const PLANETAS_MAX = 6;

/** Tipos de mundo que puede tener un cuerpo. */
export const TIPOS = ["normal", "normal", "desert", "barren", "normal"];

/** Anchuras posibles, en tiles. Las lunas usan las dos primeras. */
export const ANCHOS = {
  luna: [128, 160, 192],
  pequeno: [192, 224],
  mediano: [288, 320],
  grande: [448, 512],
  enorme: [640, 704],
};

/** Color con el que se dibuja cada tipo en el mapa estelar. */
export const TINT = {
  normal: "#6fa8dc",
  desert: "#d9a95c",
  barren: "#9a958c",
  luna: "#b9c2cc",
  volcanico: "#c76a4a",
  cristal: "#b58ad8",
};

function elige(lista, rng) {
  return lista[Math.floor(rng() * lista.length) % lista.length];
}

/**
 * Fabrica el sistema a partir de la semilla de la partida.
 * @param {number} seed semilla de la partida
 */
export function makeSystem(seed, tipoInicial = "normal", exterior = null, starProfile = null) {
  const rng = makeRng((seed ^ 0x517370) >>> 0);
  const planetas = PLANETAS_MIN + Math.floor(rng() * (PLANETAS_MAX - PLANETAS_MIN + 1));
  const bodies = [];
  const porId = {};

  let dist = 62;
  for (let i = 0; i < planetas; i++) {
    // el primer cuerpo es el de la partida: misma semilla y el tipo elegido en
    // el menu, para que el planeta de siempre no cambie al anadir el sistema.
    // Los demas cuerpos si son del tipo que salga en su orbita.
    const tipo = i === 0 ? tipoInicial || "normal" : elige(TIPOS, rng);
    const tamano = rng();
    const ancho = tamano < 0.28 ? "pequeno" : tamano < 0.62 ? "mediano" : tamano < 0.88 ? "grande" : "enorme";
    const id = "P" + i;
    const cuerpo = {
      id,
      kind: "planeta",
      name: Planet.randomName((seed + i * 7919) >>> 0),
      seed: i === 0 ? seed >>> 0 : (seed + i * 104729 + 17) >>> 0,
      type: tipo,
      widthTiles: elige(ANCHOS[ancho], rng),
      tamano: ancho,
      dist,
      ang: rng() * Math.PI * 2,
      speed: (0.06 + rng() * 0.07) / Math.sqrt(dist / 62), // mas lejos, mas despacio
      r: 7 + Math.round(rng() * 7),
      tint: TINT[tipo],
      moons: [],
      parent: null,
    };
    bodies.push(cuerpo);
    porId[id] = cuerpo;

    // lunas: de 0 a 2, mas pequenas y pegadas a su planeta
    const nLunas = rng() < 0.34 ? 0 : rng() < 0.72 ? 1 : 2;
    for (let m = 0; m < nLunas; m++) {
      const lid = id + "L" + m;
      const luna = {
        id: lid,
        kind: "luna",
        name: cuerpo.name + " " + String.fromCharCode(98 + m), // b, c, d...
        seed: (cuerpo.seed + (m + 1) * 31337) >>> 0,
        type: rng() < 0.5 ? "barren" : "normal",
        widthTiles: elige(ANCHOS.luna, rng),
        tamano: "luna",
        dist: cuerpo.r + 12 + m * 9,
        ang: rng() * Math.PI * 2,
        speed: 0.9 + rng() * 0.8,
        r: 3 + Math.round(rng() * 2),
        tint: TINT.luna,
        moons: [],
        parent: id,
      };
      bodies.push(luna);
      porId[lid] = luna;
      cuerpo.moons.push(lid);
    }
    dist += 34 + rng() * 26;
  }

  const planets = bodies.filter((b) => b.kind === "planeta"),
    band = solarBand(planets, exterior);
  // Selección de Selene en relieve lunar; el tipo anterior sólo desempata su emplazamiento.
  const lowMoons = new Set(bodies.filter((b) => b.kind === "luna" && b.type === "barren").map((b) => b.id));
  for (const b of bodies) Object.assign(b, classifyBody(b, b.parent ? porId[b.parent] : b, band));
  describeSystem(bodies);
  // Caso infrecuente: un sistema antiguo sin lunas conserva todos sus mundos y órbitas.
  // Se inserta una única luna nueva, sin volver a tirar el generador histórico.
  let moons = bodies.filter((b) => b.kind === "luna");
  if (!moons.length) {
    const host = bodies.find((b) => b.rings) || bodies[0],
      id = host.id + "L0";
    const luna = {
      id,
      kind: "luna",
      name: host.name + " b",
      seed: (host.seed + 31337) >>> 0,
      type: "barren",
      widthTiles: 128,
      tamano: "luna",
      dist: host.r + 12,
      ang: 0.67,
      speed: 1.1,
      r: 4,
      tint: TINT.luna,
      moons: [],
      parent: host.id,
    };
    Object.assign(luna, classifyBody(luna, host, band));
    host.moons.push(id);
    bodies.splice(bodies.indexOf(host) + 1, 0, luna);
    porId[id] = luna;
    moons = [luna];
  }
  // Preferir una cuenca de relieve lunar bajo; los anillos desempatan entre candidatas.
  const barren = moons.filter((b) => lowMoons.has(b.id));
  const viable = barren.length ? barren : moons;
  const ringMoons = viable.filter((b) => porId[b.parent].rings);
  const hosts = ringMoons.length ? ringMoons : viable;
  const seleneId = exterior ? null : elige(hosts, makeRng(seed ^ 0x25129871)).id;
  // bodies sigue siendo el catálogo natural histórico. Las rutas incluyen también infraestructura.
  const yard = !exterior||exterior.port ? makeYard(seed) : null; if(yard)porId[yard.id]=yard;
  const inicio = elige(planets, makeRng(seed ^ 0x27a4d891)).id;
  assignRisk(bodies,inicio,seed);
  // 1.6.1 · fortalezas: PRNG propio y posterior a todo lo histórico. El inicio nunca lo es.
  const forts=assignFortress(bodies,inicio,seed);
  return {
    seed, yard,
    seleneId,
    band,
    star: {
      name: exterior?.name || starProfile?.name || "SOL",
      type: exterior?.type || starProfile?.type || "G",
      r: 20,
      tint: exterior?.color || starProfile?.color || "#ffdb8f",
    },
    bodies,
    porId,
    /** Inicio sorteado entre planetas con PRNG separado de terreno y órbitas. */
    inicio,
    /** 1.6.1 · planetas fortaleza del sistema, en orden de creación. */
    fortalezas: forts,
  };
}

/**
 * Centro del mapa y escala de las orbitas, para un tamano de pantalla dado.
 * Las orbitas son elipses achatadas: en 480x270 no cabe un circulo del todo.
 */
export function layout(sistema, w, h) {
  const maxDist = sistema.bodies.reduce((m, b) => (b.kind === "planeta" ? Math.max(m, b.dist) : m), 0);
  const margen = 26;
  // Perspectiva de la carta, no física orbital. Reserva el disco del sol aun en una banda de 180 px.
  const solarR = Math.round(Math.max(5,Math.min(14,(h-128)*.09))), gap=solarR+5;
  const escala=Math.min(1,(w/2-margen-10-gap)/maxDist), vertical=Math.min(.46*escala,Math.max(10,h/2-61-gap)/maxDist);
  return {cx:Math.round(w/2),cy:Math.round(h/2)-7,escala,aplastar:vertical/escala,maxDist,gap,solarR};
}

export function mapRadii(dist,lay){return {rx:lay.gap+dist*lay.escala,ry:lay.gap+dist*lay.escala*lay.aplastar};}

/** Posicion en pantalla de un cuerpo (las lunas orbitan a su planeta). */
export function posEnMapa(sistema, body, t, lay) {
  const ang = body.ang + t * body.speed;
  if (body.kind === "luna" && body.parent) {
    const padre = sistema.porId[body.parent];
    const pp = posEnMapa(sistema, padre, t, lay);
    return {
      x: pp.x + Math.cos(ang) * body.dist,
      y: pp.y + Math.sin(ang) * body.dist * 0.6,
      r: body.r,
    };
  }
  const {rx,ry}=mapRadii(body.dist,lay);
  return {
    x: lay.cx + Math.cos(ang) * rx,
    y: lay.cy + Math.sin(ang) * ry,
    r: body.r,
  };
}

/** Cuerpos visitables, en orden (cada planeta seguido de sus lunas). */
export function visitables(sistema) {
  return sistema.yard?[...sistema.bodies,sistema.yard]:sistema.bodies.slice();
}

/** El cuerpo en el que esta la nave ahora mismo, o el inicial si no hay dato. */
export function cuerpoInicial(sistema, id) {
  if (id && Object.prototype.hasOwnProperty.call(sistema.porId,id)) return sistema.porId[id];
  return sistema.porId[sistema.inicio] || sistema.bodies[0];
}
