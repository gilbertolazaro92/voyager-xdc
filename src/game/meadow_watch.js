/** Un único destacamento real junto a un claro adecuado. El catálogo histórico de
 * cuevas no cambia: esta ronda tiene su propio ID y no utiliza el azar del mundo. */
import { Planet, TILE } from "./world.js";
import { Ship } from "./ship.js";
import { meadowSites } from "./prairie_sites.js";
import { Flyer, Monocycle, boxClear } from "./patrol.js";
import { firstWall } from "./field_combat.js";
import { wrap, wrapDelta, hash2 } from "./util.js";

// La ficha lee señal potencial, la visita confirma una patrulla física. Nunca construir suelo para pintar el Atlas.
const known = new WeakMap();
function eligible(body){return body?.kind==='planeta' && body.type==='garden' && body.danger===1 && hash2(body.seed,41,0x73c891ab)>=.42;}
export function watchReading(body,record) {
  if(!eligible(body))return 'none';
  if(Array.isArray(record?.patrol?.units))return record.patrol.units.some(a=>typeof a?.id==='string' && a.id.includes('/pradera/'))?'yes':'none';
  if(known.has(body))return known.get(body)?'yes':'none';
  return 'possible';
}
export function watchPlan(body, planet = null, home = null, sites = null) {
  if(!eligible(body))return null;
  if (known.has(body)) return known.get(body);
  const p = planet || new Planet(body);
  if (!home) {
    const ship = new Ship(p, p.spawnX + 6 * TILE),
      x = ship.berth(ship.x);
    home = { x, foot: wrap(x + wrapDelta(ship.x, ship.doorFoot, p.width), p.width) };
  }
  let plan = null;
  for (const site of sites || meadowSites(p, body, home.x)) {
    const side = hash2(site.tx, 3, body.seed) > 0.5 ? 1 : -1;
    for (const span of [9, 8, 10, 7])
      for (const sign of [side, -side]) {
        if (plan) continue;
        const x = wrap(site.x + sign * span * TILE, p.width),
          y = p.surfaceAt(x),
          towards = -sign;
        if (
          p.biomeAt(x) !== "PRAIRIE" ||
          Math.abs(wrapDelta(home.foot, x, p.width)) < 18 * TILE ||
          Math.abs(wrapDelta(p.spawnX, x, p.width)) < 15 * TILE
        )
          continue;
        const wheel =
          hash2(site.tx, 5, body.seed) < 0.5 &&
          [0, 1, 2, 3].every(
            (d) => p.surfaceAt(x + d * towards * TILE) === y && boxClear(p, x + d * towards * TILE, y - 17, 12, 17),
          );
        const height = wheel ? 24 : 48;
        if (
          !boxClear(p, x, y - height, 14, 10) ||
          firstWall(p, x, y - height, wrapDelta(x, site.x, p.width), site.y - 26 - (y - height)) !== Infinity
        )
          continue;
        plan = Object.freeze({
          id: (wheel ? "R" : "D") + "/pradera/" + site.tx,
          kind: wheel ? "wheel" : "drone",
          base: x,
          floor: y,
          zone: "surface",
          phase: sign > 0 ? Math.PI : 0,
          siteTx: site.tx,
        });
      }
    if (plan) break;
  }
  known.set(body, plan);
  return plan;
}
export function addMeadowWatch(field, plan) {
  if (!plan) return;
  const Actor = plan.kind === "wheel" ? Monocycle : Flyer;
  field.robots.push(new Actor(field.p, plan, plan.id));
}
