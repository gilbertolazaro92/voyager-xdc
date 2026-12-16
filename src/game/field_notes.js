/** Rastros cruzados. Un asiento por emisor, nunca un objetivo generado para justificar un texto.
 * Un registro se reconstruye por ID de emplazamiento, no por «primer laboratorio» ni por índice de cámara. */
import { wrapDelta } from "./util.js";
const code = { lab: "L-07", dome: "D-12", beacon: "B-03" };
function points(s) {
  const a = (s.ruins || []).map((r) => ({
    id: r.id,
    kind: r.kind,
    x: r.kind === "dome" ? r.clueX : r.doorX,
    door: r.doorX,
    anchor: r,
  }));
  const b = s.planet.beacon;
  if (b)
    a.push({ id: "B:" + b.tx, kind: "beacon", x: b.x, door: b.x, anchor: b });
  return a;
}
export function fieldNotes(s, own, loading, known) {
  if (s.cuerpo.kind !== "planeta") return null;
  const saved = own?.fieldNotes;
  if (
    known &&
    !(
      saved?.v === 1 &&
      saved.seed === s.planet.seed &&
      saved.star === s.starId &&
      saved.body === s.cuerpo.id &&
      Array.isArray(saved.links)
    )
  )
    return null;
  if (
    !known &&
    loading &&
    !(
      loading.entry?.v === 1 &&
      loading.entry.firstSurface === true &&
      loading.entry.fieldBook === 1
    )
  )
    return null;
  const a = points(s),
    by = new Map(a.map((p) => [p.id, p])),
    links = new Map();
  if (a.length < 2) return null;
  function add(from, to, read) {
    if (from && to && from !== to && !links.has(from.id))
      links.set(from.id, { from, to, read: read === true });
  }
  const near = (from, candidates) =>
    candidates
      .filter((n) => n !== from)
      .sort(
        (u, v) =>
          Math.abs(wrapDelta(from.x, u.x, s.planet.width)) -
            Math.abs(wrapDelta(from.x, v.x, s.planet.width)) ||
          u.id.localeCompare(v.id),
      )[0];
  if (known) {
    for (const row of saved.links.slice(0, a.length))
      if (Array.isArray(row) && row.length === 3)
        add(by.get(row[0]), by.get(row[1]), row[2]);
  } else {
    // Con baliza, el parte de .54.2 sigue saliendo de la misma esclusa. Sin ella, escoger la
    // boca de una galería o un laboratorio real. Dos fuentes pueden hablar del mismo destino.
    const center =
      a.find((q) => q.kind === "beacon") ||
      near(
        { x: s.ship.doorFoot },
        a.filter((q) => q.kind === "dome"),
      ) ||
      near({ x: s.ship.doorFoot }, a);
    for (const kind of ["lab", "dome"])
      add(
        near(
          center,
          a.filter((q) => q.kind === kind),
        ),
        center,
        false,
      );
    for (const from of a) {
      const other = a.filter((q) => q.kind !== from.kind);
      add(from, near(from, other.length ? other : a), false);
    }
  }
  return links.size ? links : null;
}
export function writeNotes(s) {
  return {
    v: 1,
    seed: s.planet.seed,
    star: s.starId,
    body: s.cuerpo.id,
    links: Array.from(s.planet.notes.values(), (r) => [
      r.from.id,
      r.to.id,
      r.read,
    ]),
  };
}
export function roomNote(s) {
  return s.inside?.site ? s.planet?.notes?.get(s.inside.site) || null : null;
}
export function noteText(s, r) {
  const l = s.game.i18n,
    t = (k, v) => l.t(k, v),
    { from, to } = r,
    w = s.planet.width;
  const dir = (a, b) => t(wrapDelta(a, b, w) < 0 ? "trWest" : "trEast");
  const heading = t(
    from.kind === "dome" ? "trOut" : from.kind === "lab" ? "trDoor" : "trMast",
    { dir: dir(from.x, to.x), site: code[to.kind] },
  );
  let detail;
  if (to.kind === "beacon")
    detail =
      from.kind === "lab"
        ? t("trVaneLab")
        : t("trVane", { dir: dir(to.x, to.anchor.ex) });
  if (to.kind === "dome")
    detail =
      from.kind === "lab"
        ? t("trCable")
        : t("trBore", { dir: dir(to.x, to.door) });
  if (to.kind === "lab")
    detail =
      from.kind === "lab"
        ? t("trStilts")
        : t("trHatch", { dir: dir(to.anchor.x, to.door) });
  return {
    heading,
    detail,
    stamp: code[from.kind] + " / " + code[to.kind],
    title: t(
      from.kind === "dome"
        ? "trPlate"
        : from.kind === "lab"
          ? "bLog"
          : "trRelay",
    ),
  };
}
export function relayNote(s) {
  const b = s.planet?.beacon,
    r = b?.stage === "online" && s.planet.notes?.get("B:" + b.tx);
  if (!r) return false;
  r.read = true;
  const v = noteText(s, r);
  s.hud.toast(v.heading, "#a4ded8", 4);
  return true;
}
