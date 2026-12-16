/**
 * La Screw-It-All Multi-Tool: la herramienta de extraccion del explorador.
 *
 * Con ella se rompen los bloques del terreno y cada material suelta lo que
 * toque: la tierra suelta tierra, la roca suelta piedra y los arboles,
 * madera. La roca madre del fondo del planeta no se puede romper, para que
 * no se pueda agujerear el planeta de lado a lado.
 */
import { TILE, AIR, GRASS, DIRT, STONE, SAND, SANDSTONE, SNOW, ICE, ASH, BEDROCK, ORE_COPPER, ORE_IRON, ORE_GOLD, CRYSTAL, IOLITE, THERMOXITE, VESPERITE } from "./world.js";
import { ITEMS } from "./inventory.js";
import { wrap, wrapDelta } from "./util.js";

/** Lo que suelta cada tile al romperlo. Los que no aparecen no se pueden romper. */
export const DROP = {
  [GRASS]: "dirt",
  [DIRT]: "dirt",
  [SAND]: "dirt",
  [ASH]: "dirt",
  [SNOW]: "dirt",
  [STONE]: "stone",
  [SANDSTONE]: "stone",
  [ICE]: "stone",
  [ORE_COPPER]: "stone",
  [ORE_IRON]: "stone",
  [ORE_GOLD]: "stone",
  [THERMOXITE]: "termoxita",
  [IOLITE]: "iolite",
  [CRYSTAL]: "crystal",
  [VESPERITE]: "vesperita",
};

/** Tiles que la Screw-It-All no puede romper. */
export const DURO = new Set([AIR, BEDROCK]);

/** Color del destello que suelta cada material. */
export function itemColor(id) { return (ITEMS[id] || {}).color || "#cccccc"; }

/** Material que suelta un tile, o null si la Screw-It-All no puede con el. */
export function tileDrop(tile) {
  if (DURO.has(tile)) return null;
  return DROP[tile] || null;
}

/** Distancia de los objetivos cercanos, en píxeles. */
export const ALCANCE = 22;

/** Radio nominal del alcance lateral y hacia abajo, en tiles. */
export const RADIO_PICO = 3;
export const ALCANCE_PICO = TILE * RADIO_PICO + TILE * 0.35;

/**
 * Segundos que tarda el rayo en romper cada material. La tierra cae enseguida
 * y el cristal cuesta lo suyo, pero todo se rompe de una sola pulsada.
 */
const DUREZA = { dirt: 0.22, stone: 0.34, crystal: 0.5, termoxita: 0.73, iolite: 0.67, vesperita: 0.82, wood: 0.3, fiber: 0.18, glass: 0.4 };
// Sólo los saltos automáticos: la fisura emplea este tiempo en crecer, sin un fotograma vacío ni un temporizador pendiente.
export const RETARDO_ENCADENADO = 0.50;
export function tiempoRecoleccion(item) { return DUREZA[item] || 0.4; }
// El doble del ciclo completo anterior, incluido el relevo. Sólo bloques: una planta de cristal no es la roca.
export function tiempoPicado(item, encadenado = false, multiplicador = 1) {
  const base = 2 * tiempoRecoleccion(item) + (encadenado ? RETARDO_ENCADENADO : 0);
  const factor = Number.isFinite(multiplicador) ? Math.max(1, multiplicador) : 1;
  return base / factor;
}

/**
 * ¿Está este tile al alcance? Se cuenta desde la columna del explorador.
 * Mantiene el radio habitual alrededor de EVA y añade tres alturas desde la
 * cabeza; la diagonal llega a dos tiles hacia donde mira. `facing=0`
 * deja ambos lados disponibles para actores remotos sin orientación conocida.
 */
export function tileAlAlcance(planet, px, py, tx, ty, facing = 0) {
  const ptx = Math.floor(wrap(px, planet.width) / TILE);
  const pty = Math.floor(py / TILE);           // el cubo que esta pisando
  let dx = tx - ptx;
  const wt = planet.widthTiles;
  if (dx > wt / 2) dx -= wt;
  else if (dx < -wt / 2) dx += wt;
  const dy = ty - pty;
  // El alcance hacia abajo queda en dos filas; el radio lateral y el superior
  // se conservan sin cambios.
  if (dy > 2) return false;
  if (Math.hypot(dx, dy) <= RADIO_PICO + 0.35) return true;
  // La referencia es el bloque a la altura de la cabeza (el primer objetivo
  // de pickTile), no la coordenada de los pies de EVA.
  const head = Math.floor((py - 30) / TILE),
    levels = head - ty + 1;
  return levels >= 1 && levels <= 3 && Math.abs(dx) <= Math.min(levels, 2) &&
    (dx === 0 || !facing || Math.sign(dx) === Math.sign(facing));
}

/**
 * Tile que hay bajo un punto del mundo, con su material. Devuelve null si
 * ahi no hay nada que picar (aire, roca madre o fuera del terreno).
 */
export function tileEnPunto(planet, wx, wy) {
  const tx = Math.floor(wrap(wx, planet.width) / TILE);
  const ty = Math.floor(wy / TILE);
  if (ty < 0 || ty >= planet.heightTiles) return null;
  const tile = planet.tileAt(tx, ty);
  const item = tileDrop(tile);
  if (!item) return null;
  return { tx, ty, tile, item };
}

/** Nombre oficial de la herramienta, para los textos y los avisos. */
export const TOOL_NAME = "Screw-It-All Multi-Tool";

/**
 * Elige que tile se va a picar sin puntero (teclado y mando). El orden es el de
 * siempre —delante a la altura del pecho, delante a las rodillas y bajo los
 * pies— y después hacia arriba: tres alturas desde la cabeza y diagonales
 * de hasta dos tiles hacia delante. El pasillo sigue la orientación de EVA.
 * Devuelve null si no hay nada al alcance picable.
 */
export function pickTile(planet, px, py, facing) {
  const puntos = [
    [px + facing * ALCANCE * 0.55, py - 22],   // delante, a la altura del pecho
    [px + facing * ALCANCE * 0.55, py - 8],    // delante, a la altura de las rodillas
    [px, py + 6],                              // bajo los pies
  ];
  for (const [x, y] of puntos) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (ty < 0 || ty >= planet.heightTiles) continue;
    const tile = planet.tileAt(tx, ty);
    if (tileDrop(tile)) return { tx, ty, tile, item: tileDrop(tile) };
  }
  const ptx = Math.floor(wrap(px, planet.width) / TILE);
  for (let level = 1; level <= 3; level++) {
    const y = py - 30 - (level - 1) * 16,
      ty = Math.floor(y / TILE);
    if (ty < 0 || ty >= planet.heightTiles) continue;
    for (let step = 0; step <= Math.min(level, 2); step++) {
      const tx = wrap(ptx + facing * step, planet.widthTiles),
        tile = planet.tileAt(tx, ty);
      if (tileDrop(tile)) return { tx, ty, tile, item: tileDrop(tile) };
    }
  }
  return null;
}

/**
 * La herramienta en la mano del explorador se dibuja en tool.js: alla vive su
 * modelo modular en caché. El brazo y el punto de agarre son del rig de EVA.
 */
