import { orderEditions } from "./edition.js";
/** Telemetría de Mundos indómitos: consulta de catálogo y techo de EVA. Esta capa no daña,
 * no genera cuerpos ni usa el azar de clima, enemigos, líquidos o terreno. */
import { TILE } from './world.js';
import { wrap, makeRng } from './util.js';

// La versión es la de primera visita al cuerpo, no la de creación de la partida. Un registro
// preexistente sin marca sigue siendo anterior incluso si vuelve a guardarse en una edición nueva.
function tracked(v) {
  const cmp = orderEditions(v, '0.54.0');
  return cmp !== null && cmp >= 0 ? v : null;
}
export function firstSurvey(record, loading, writer) {
  if (record != null) return tracked(record.envSince);
  if (!loading) return tracked(writer);
  // Un salto interestelar transaccional puede ser la primera visita efectiva. Su diario conserva
  // la versión que ya comprometió la llegada. Una ranura antigua sin progreso es otra cosa.
  return loading.entry?.v === 1 ? tracked(loading.version) : null;
}

// Un único perfil de pronóstico por semilla y órbita. No crea un planeta al mirar la ficha.
export function ambientProfile(sys, b, starId, edition) {
  if (!b || b.kind === 'estacion') return null;
  if (b.kind !== 'planeta') return 'envQuiet';
  if (starId === 'G00' && b.id === sys.inicio) return 'envHome';
  if (!edition) return 'envPrior';
  if (b.zone === 'cold' && b.type === 'frozen') return 'envCold';
  if (b.zone !== 'hot' || b.type !== 'scorched') return 'envQuiet';
  const innerHalf = (sys.band.near + sys.band.inner) / 2;
  return b.dist <= innerHalf && makeRng((b.seed ^ 0x4af12dc7) >>> 0)() < .35 ? 'envRad' : 'envHot';
}
export function surveyOf(scene, body) {
  const edition = body.id === scene.cuerpo.id ? scene.envSince : firstSurvey(scene.progreso[body.id], null, scene.game.version);
  return ambientProfile(scene.sistema, body, scene.starId, edition);
}

// heightMap es la primera celda sólida ACTUAL de cada columna. mine() y la recarga del
// terreno la actualizan. Comprobar toda la anchura del traje evita refugios en el borde
// de un pozo. Dos lecturas para EVA incluso en la costura, sin recorrer el subsuelo.
export function hasRoof(planet, eva) {
  if (!planet || !eva) return false;
  const left = Math.floor((eva.x - eva.w / 2 + 1e-6) / TILE),
    right = Math.floor((eva.x + eva.w / 2 - 1e-6) / TILE), head = eva.y - eva.h;
  for (let i = left; i <= right; i++) {
    const col = wrap(i, planet.widthTiles), row = planet.heightMap[col];
    if ((row + 1) * TILE <= head + .021 && planet.tileAt(col, row)) continue;
    // El líquido no es techo. Una tapa que aún tiene colisión sí lo es para un
    // nadador que haya entrado lateralmente bajo ella; leerla no la descongela.
    const lid = planet.sheet?.cols.get(col)?.lid;
    if (!(lid >= 0 && (Math.floor(lid / planet.widthTiles) + 1) * TILE <= head + .021)) return false;
  }
  return true;
}
export function exposureAt(s) {
  if (s.yard) return 'sealed';
  const a = s.inside;
  if (a) {
    // Sólo se declara estanco un compartimento conocido con esclusa. Una nueva
    // ruina no hereda inmunidad por el mero hecho de usar una cámara interior.
    if (!a.site && ((a.orbital && ['collar','loom','spool'].includes(a.room)) ||
        (s.hab && !a.orbital && (a.room === 'lock' || a.room === 'bunk')))) return 'sealed';
    return 'covered';
  }
  if (s.ship?.phase === 'closing' || s.ship?.phase === 'opening') return 'covered';
  if (s.ship?.aboard) return 'sealed';
  return hasRoof(s.planet, s.player) ? 'covered' : 'exposed';
}
