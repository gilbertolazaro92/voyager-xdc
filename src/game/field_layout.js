/** Orden histórico de los emplazamientos de superficie. Lo comparten el mundo jugable y el
 * sondeo de reserva: ni jugadores, ni renderizadores, ni guardados para probar una geología. */
import { Planet, TILE } from "./world.js";
import { Ship } from "./ship.js";
import { SeleneSite } from "./selene.js";
import { FieldCombat, placePost } from "./field_combat.js";
import { createRoster } from "./patrol.js";
import { seedVeins } from "./supply_logic.js";
import { heatSurvey } from "./thermoxite.js";
import { seedVesperite } from "./vesperite.js";
import { PrairieLife } from "./prairie_life.js";
import { watchPlan, addMeadowWatch } from "./meadow_watch.js";
import { sponsors, canHost } from "./vestige_sites.js";
import { wrap, wrapDelta } from "./util.js";
export function fieldLayout(sys, b, p, h) {
  const site = b.id === sys.seleneId ? new SeleneSite(p, h) : null,
    birth = h.berth(h.x),
    ramp = wrap(birth + wrapDelta(h.x, h.doorFoot, p.width), p.width),
    dry = b.kind === "planeta" && ["scorched", "frozen"].includes(b.type),
    post = dry ? placePost(b, p, ramp) : null,
    field = new FieldCombat(p, post);
  if (post) post.sleeping = b.danger !== 2;
  field.robots = createRoster(p, b, dry ? ramp : h.doorFoot, post);
  const veins = seedVeins(p, sys, b, birth, post),
    heatVeins = heatSurvey(p, b, birth, veins),
    vesperVeins = seedVesperite(p, b);
  let fauna = null;
  if (b.kind === "planeta" && b.type === "garden") {
    fauna = new PrairieLife(p, b, birth);
    addMeadowWatch(
      field,
      watchPlan(
        b,
        p,
        { x: birth, foot: ramp },
        fauna.groups.map((g) => g.site),
      ),
    );
  }
  return { site, post, field, veins, heatVeins, vesperVeins, fauna };
}
const known = new WeakMap();
export function homeHosts(live) {
  const sys = live.sistema;
  if (known.has(sys)) return known.get(sys);
  const preferred = sponsors(sys),
    chosen = {},
    staged = new Map([[live.cuerpo.id, live]]);
  // Normalmente basta examinar los dos primeros. Sólo si el relieve no admite la huella
  // se prueba el siguiente. El resultado no depende del orden de visita ni de la velocidad del móvil.
  function terrain(candidate) {
    // La reserva de Sol, incluida su búsqueda de sustitutos, pertenece al catálogo histórico.
    // Ensayar sólo el suelo base aquí evita trasladar una cúpula de una luna NO ampliada.
    const b=candidate.baseWidth && candidate.baseWidth!==candidate.widthTiles
      ? {...candidate,widthTiles:candidate.baseWidth} : candidate;
    if(b!==candidate && staged.get(b.id)===live)staged.delete(b.id);
    if (!staged.has(b.id)) {
      const planet = new Planet(b),
        ship = new Ship(planet, planet.spawnX + 6 * TILE);
      staged.set(b.id, { sistema: sys, cuerpo: b, planet, ship, ...fieldLayout(sys, b, planet, ship) });
    }
    return staged.get(b.id);
  }
  for (const k of ["lab", "dome"]) {
    const first = sys.porId[preferred[k]];
    for (const b of [first, ...sys.bodies.filter((q) => q !== first)]) {
      if (b && canHost(terrain(b), k, chosen)) {
        chosen[k] = b.id;
        break;
      }
    }
  }
  known.set(sys, chosen);
  return chosen;
}
