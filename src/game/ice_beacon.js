/** B-03 · un repuesto local, no un objeto comerciable. El emplazamiento se lee DESPUÉS
 * de ruinas, menas, agua, placa y amarre reales. No mueve ni escribe una celda del planeta. */
import { TILE, AIR, SNOW, ICE, BEDROCK } from "./world.js";
import { makeRng, wrap, wrapDelta } from "./util.js";
import { addedSpan } from "./surface_extent.js";
const T = TILE,
  px = (tx) => (tx + 0.5) * T,
  gap = (p, a, b) => Math.abs(wrapDelta(a, b, p.width));
export const LOG_X = 212;
export const SNOW_LEAD = 20;
export function beaconWorld(b) {
  return b?.kind === "planeta" && b.type === "frozen" && addedSpan(b) > 0;
}
function fit(s, tx, lead, stage) {
  const p = s.planet,
    end = wrap(tx + lead, p.widthTiles),
    x = px(tx),
    ex = px(end);
  const labs = (s.ruins || [])
    .filter((q) => q.kind === "lab")
    .sort((a, b) => gap(p, a.doorX, x) - gap(p, b.doorX, x) || a.tx - b.tx);
  return {
    tx,
    lead,
    x,
    end,
    ex,
    y: p.crustY[tx],
    row: p.crustY[end] / T + 1,
    stage,
    lab: labs[0]?.id || null,
    said: false,
  };
}
export function placeBeacon(s, own, loading, known = own != null) {
  const p = s.planet,
    b = s.cuerpo;
  if (!beaconWorld(b)) return null;
  if (known) {
    const a = own?.iceBeacon;
    // Une la pieza al mundo Y a la estrella. No reubicar una ausencia ni una ficha dañada.
    if (
      a?.v !== 1 ||
      a.star !== s.starId ||
      a.seed !== p.seed ||
      a.body !== b.id ||
      a.w !== p.widthTiles ||
      !Number.isInteger(a.tx) ||
      a.tx < 0 ||
      a.tx >= a.w ||
      !Number.isInteger(a.lead) ||
      Math.abs(a.lead) < 5 ||
      Math.abs(a.lead) > 8 ||
      !["field", "carried", "online"].includes(a.stage)
    )
      return null;
    const q = fit(s, a.tx, a.lead, a.stage);
    if (a.y !== q.y || a.row !== q.row || p.biomeMap[q.end] !== "ICE_WASTE") return null;
    return q;
  }
  // Un diario ya comprometido en .54.1 tiene firstSurface pero no el permiso B-03.
  if (
    loading &&
    !(loading.entry?.v === 1 && loading.entry.firstSurface === true && loading.entry.iceSurvey === 1)
  )
    return null;
  const r = makeRng(p.seed ^ 0x538cc27b);
  if (r() >= 0.6) return null;
  const lead = (r() < 0.5 ? -1 : 1) * (5 + Math.floor(r() * 4)),
    sign = r() < 0.5 ? -1 : 1;
  const aim = wrap(s.ship.doorFoot + sign * (38 + Math.floor(r() * 48)) * T, p.width);
  const zones = [
    [p.spawnX, 177],
    [s.ship.x, 190],
    [s.ship.doorFoot, 84],
  ];
  if (s.hab) zones.push([s.hab.x, 122]);
  if (s.site) zones.push([s.site.x, 172], [s.site.habX + 93, 192], [px(s.site.ore.tx), 76]);
  if (s.post) zones.push([s.post.base, 128]);
  for (const q of s.ruins || []) zones.push([q.x, 128]);
  // 1.6.4 · Una fortaleza amontona centinelas y mazmorras. Con el despeje de siempre no
  // quedaría una sola columna libre, así que en un mundo abarrotado la baliza sólo pide no
  // caer encima de un puesto. En un mundo de siempre la cuenta es la histórica, al bloque.
  const crowd = (s.field?.robots || []).length > 12;
  for (const q of s.field?.robots || [])
    zones.push([q.base, crowd ? 21 : q.zone === "surface" ? 140 : 64]);
  for (const q of [...s.veins, ...s.heatVeins]) zones.push([q.x, 48]);
  for (const q of [...p.trees, ...p.plants]) zones.push([q.x, 40]);
  const wet = new Set();
  for (const f of [p.water, p.lava]) if (f) for (const k of f.cells.keys()) wet.add(k % p.widthTiles);
  const allowed = Uint8Array.from(
    p.biomeMap,
    (v, i) => v === "ICE_WASTE" && !wet.has(i),
  );
  const start = Math.floor(aim / T),
    lo = Math.min(0, lead) - 2,
    hi = Math.max(0, lead) + 2;
  // El primer barrido es el de siempre. Si el suelo está tan poblado que no queda columna, se
  // repite con el despeje a la mitad y, en último término, sin despeje salvo el propio relevo:
  // la baliza nunca deja de existir, y su sitio sigue saliendo de la misma semilla.
  const passes = crowd ? [1, 0.5, 0] : [1];
  for (const shrink of passes) {
  const clear = (i) =>
    shrink === 1 ? zones.every(([x, d]) => gap(p, px(i), x) > d)
      : shrink === 0.5 ? zones.every(([x, d]) => gap(p, px(i), x) > d * 0.5)
        : true;
  for (let i = 0; i < p.widthTiles; i++) {
    const tx = wrap(start + sign * (i % 2 ? -(i + 1) / 2 : i / 2), p.widthTiles);
    let ok = true,
      min = Infinity,
      max = 0,
      last = null;
    for (let j = lo; j <= hi; j++) {
      const col = wrap(tx + j, p.widthTiles),
        h = p.heightMap[col];
      min = Math.min(min, h);
      max = Math.max(max, h);
      if (
        !allowed[col] || !clear(col) ||
        max - min > 3 ||
        (last !== null && Math.abs(h - last) > 1) ||
        !p.tileAt(col, h + 1)
      ) {
        ok = false;
        break;
      }
      last = h;
    }
    if (!ok) continue;
    const end = wrap(tx + lead, p.widthTiles),
      top = p.heightMap[end];
    if (
      ![SNOW, ICE].includes(p.tileAt(end, top)) ||
      ![SNOW, ICE].includes(p.tileAt(end, top + 1)) ||
      !p.tileAt(end, top + 2) ||
      p.tileAt(end, top + 2) >= BEDROCK
    )
      continue;
    return fit(s, tx, lead, "field");
  }
  }
  return null;
}
export function beaconRecord(s) {
  const p = s.planet,
    q = p?.beacon;
  if (!q) return null;
  const w = s.clima;
  return {
    v: 1,
    star: s.starId,
    body: s.cuerpo.id,
    seed: p.seed,
    w: p.widthTiles,
    tx: q.tx,
    lead: q.lead,
    y: q.y,
    row: q.row,
    stage: q.stage,
    ...(q.stage === "online"
      ? { sky: { wet: w.activo, at: w.t, next: w.proximo, light: w.intensidad, said: q.said } }
      : {}),
  };
}
export function resumeBeaconSky(s, rec) {
  const q = s.planet?.beacon,
    w = s.clima,
    a = rec?.sky;
  if (
    q?.stage !== "online" ||
    !a ||
    typeof a.wet !== "boolean" ||
    typeof a.said !== "boolean" ||
    !Number.isFinite(a.next) ||
    a.next < 25 ||
    a.next > 95 ||
    !Number.isFinite(a.at) ||
    a.at < 0 ||
    a.at >= a.next ||
    !Number.isFinite(a.light) ||
    a.light < 0 ||
    a.light > 1
  )
    return;
  w.activo = a.wet;
  w.t = a.at;
  w.proximo = a.next;
  w.intensidad = a.light;
  w.tipo = "nieve";
  q.said = !a.wet && a.said;
}
export function snowNotice(s) {
  const q = s.planet?.beacon,
    w = s.clima;
  if (q?.stage !== "online") return false;
  if (w.activo) {
    q.said = false;
    return false;
  }
  if (
    q.said ||
    w.tipo !== "nieve" ||
    w.proximo - w.t > SNOW_LEAD ||
    !s.game.worldVisible ||
    s.ship.spaceBlend >= 0.5
  )
    return false;
  q.said = true;
  return true;
}
export function beaconReserve(p, x, padding = 0) {
  const q = p?.beacon;
  if (!q) return false;
  return gap(p, q.x + (q.lead * T) / 2, x) <= (Math.abs(q.lead) * T) / 2 + T + padding;
}
export function beaconFoot(p, tx, ty) {
  const q = p?.beacon;
  if (!q) return false;
  const col = wrap(tx, p.widthTiles),
    top = p.crustY[col] / T;
  return (
    (gap(p, px(col), q.x) <= T && ty >= top && ty <= top + 1) ||
    (q.stage === "field" && col === q.end && ty === q.row + 1)
  );
}
export function uncovered(p) {
  const q = p?.beacon;
  return !!q && p.tileAt(q.end, q.row - 1) === AIR && p.tileAt(q.end, q.row) === AIR;
}
export function beaconNear(s) {
  const p = s.planet,
    q = p?.beacon,
    e = s.player;
  if (!q || !s.ship.free || s.inside || s.yard) return null;
  if (gap(p, q.x, e.x) < 27 && Math.abs(e.y - q.y) < 31)
    return q.stage === "carried" ? "bFit" : q.stage === "online" ? "bRead" : "bMast";
  if (
    q.stage === "field" &&
    gap(p, q.ex, e.x) < 28 &&
    e.y >= (q.row - 1) * T - 19 &&
    e.y <= (q.row + 1) * T + 12
  )
    return uncovered(p) ? "bLift" : "bDig";
  return null;
}
export function useBeacon(s, at) {
  const q = s.planet?.beacon;
  if (!at || at === "bDig" || at !== beaconNear(s)) return false;
  if (at === "bLift") q.stage = "carried";
  else if (at === "bFit") q.stage = "online";
  const k = { bLift: "bLifted", bFit: "bOnline", bMast: "bFollow", bRead: "bListening" }[at];
  s.hud.toast(s.game.i18n.t(k), "#98e0ed", 3.4);
  s.game.audio.tone(at === "bFit" ? 760 : 490, 0.1, "triangle", 0.16, "world", "field", "beaconPing");
  return true;
}
export function logBearing(s) {
  const q = s.planet?.beacon,
    a = s.inside;
  if (!q?.lab || a?.site !== q.lab || a.room !== "lab") return null;
  const lab = s.ruins.find((r) => r.id === q.lab);
  return lab ? (wrapDelta(lab.doorX, q.x, s.planet.width) < 0 ? "bWest" : "bEast") : null;
}
