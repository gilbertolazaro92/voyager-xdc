/** Historial común: sólo destinos, emplazamientos, placas y acuerdos; nunca una partida.
 * Las rondas incluyen a los reclamantes concretos, no seriales ni relojes.
 * Un voto recibido antes de sus antecedentes deja la ficha incompleta. */
import { actorOK, callName, seedOK } from "./expedition_log.js";
import { makeGalaxy, chartedSystem } from "./galaxy.js";
import { TILE } from "./world.js";
import { plaqueName } from "./habitat.js";
export const FLEET_WIRE = "voyager.fleet.v1";
const token = (x) => typeof x === "string" && /^[0-9a-f]{24}$/.test(x);
const star = (x) => typeof x === "string" && /^G\d{2}$/.test(x);
const body = (x) => typeof x === "string" && /^P\d{1,2}(L\d{1,2})?$/.test(x);
const rev = (x) => Number.isSafeInteger(x) && x > 0 && x < 1e9;
const pos = (x) => Number.isFinite(x) && x >= 0 && x <= 32768;
const roundOK = (x) =>
  Array.isArray(x) &&
  x.length >= 2 &&
  x.length <= 96 &&
  x.every((id, i) => token(id) && (!i || x[i - 1] < id));
const newer = (a, b) => !b || a.rev > b.rev;
function decodeFleet(p) {
  if (
    !p ||
    p.type !== FLEET_WIRE ||
    p.v !== 1 ||
    !token(p.room) ||
    !seedOK(p.seed) ||
    !token(p.id) ||
    !actorOK(p.by) ||
    !rev(p.rev)
  )
    return null;
  const a = {
    type: FLEET_WIRE,
    v: 1,
    room: p.room,
    seed: p.seed,
    id: p.id,
    by: p.by,
    name: callName(p.name),
    op: p.op,
    rev: p.rev,
  };
  if (p.op === "route")
    return (p.star === null && p.body === null) ||
      (star(p.star) && (body(p.body) || p.body === "S0"))
      ? { ...a, star: p.star, body: p.body }
      : null;
  if (!star(p.star) || !body(p.body)) return null;
  a.star = p.star;
  a.body = p.body;
  if (p.op === "claim") {
    const h = p.hab;
    if (
      !h ||
      !seedOK(h.seed) ||
      !pos(h.x) ||
      !pos(h.y) ||
      !pos(h.door) ||
      Math.abs(h.door - h.y) > 52 ||
      !Array.isArray(h.feet) ||
      h.feet.length !== 4 ||
      !h.feet.every((n) => pos(n) && Math.abs(n - h.y) <= 52)
    )
      return null;
    return {
      ...a,
      hab: {
        v: 1,
        seed: h.seed,
        body: a.body,
        x: h.x,
        y: h.y,
        door: h.door,
        feet: h.feet.slice(),
        name: "",
        t: 1,
      },
    };
  }
  if (p.op === "plate")
    return token(p.claim) && typeof p.text === "string" && p.text.length <= 32
      ? { ...a, claim: p.claim, text: plaqueName(p.text) }
      : null;
  if (
    p.op !== "vote" ||
    !roundOK(p.round) ||
    !Number.isSafeInteger(p.turn) ||
    p.turn < 0 ||
    p.turn >= 1e7 ||
    !(p.pick === null || p.round.includes(p.pick))
  )
    return null;
  return { ...a, round: p.round.slice(), turn: p.turn, pick: p.pick };
}
export class FleetLog {
  constructor(room, seed) {
    this.room = room;
    this.seed = seed;
    this.rows = new Map();
    this.pending = new Set();
    this.confirmed = new Set();
    this.cache = new Map();
    this.maps = new Map();
    this.serial = 0;
  }
  ingest(p, echo = true) {
    const a = decodeFleet(p);
    if (!a || a.room !== this.room || a.seed !== this.seed) return false;
    if (a.star) {
      if (!this.atlas) this.atlas = makeGalaxy(this.seed);
      const st = this.atlas.byId[a.star];
      if (!st) return false;
      if (!this.maps.has(st.id))
        this.maps.set(st.id, chartedSystem(st, "normal"));
      const sys = this.maps.get(st.id),
        place = sys.porId[a.body];
      if (!place) return false;
      if (
        a.op === "claim" &&
        (a.hab.seed !== sys.seed ||
          a.hab.x >= place.widthTiles * TILE ||
          a.hab.y >=
            ((place.airTiles ?? 150) + (place.groundTiles ?? 84)) * TILE)
      )
        return false;
    }
    const old = this.rows.get(a.id);
    if (old && JSON.stringify(old) !== JSON.stringify(a)) return false;
    if (echo) {
      this.pending.delete(a.id);
      this.confirmed.add(a.id);
    } else if (!this.confirmed.has(a.id)) this.pending.add(a.id);
    if (!old) this.rows.set(a.id, a);
    this.cache.clear();
    this.serial++;
    return true;
  }
  snapshot() {
    return { rows: [...this.rows.values()], out: [...this.pending] };
  }
  restore(v, by) {
    if (!v) return;
    if (!Array.isArray(v.rows) || !Array.isArray(v.out))
      throw Error("historial local");
    const out = new Set(v.out);
    for (const a of v.rows) {
      if ((out.has(a.id) && a.by !== by) || !this.ingest(a, !out.has(a.id)))
        throw Error("registro dañado");
    }
  }
  last(op, by, filter = () => true) {
    let pick = null;
    for (const a of this.rows.values())
      if (a.op === op && a.by === by && filter(a) && newer(a, pick)) pick = a;
    return pick;
  }
  routes() {
    const seen = new Map();
    for (const a of this.rows.values())
      if (a.op === "route" && newer(a, seen.get(a.by))) seen.set(a.by, a);
    return [...seen.values()]
      .filter((a) => a.star)
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  site(star, body) {
    const k = star + "/" + body;
    if (this.cache.has(k)) return this.cache.get(k);
    const rows = [...this.rows.values()].filter(
        (a) => a.star === star && a.body === body && a.op !== "route",
      ),
      claims = rows
        .filter((a) => a.op === "claim")
        .sort((a, b) => (a.id < b.id ? -1 : 1)),
      members = new Map(claims.map((a) => [a.id, a])),
      votes = rows.filter((a) => a.op === "vote"),
      lost = new Set();
    let missing = false;
    // Un único compromiso por reclamante y vuelta. Los votos sólo se computan
    // como definitivos al recibir el historial. Una vuelta con desacuerdo NUNCA
    // puede dar un ganador, por lo que abrir la siguiente no revoca acuerdos.
    const cohorts = new Map();
    for (const a of votes) {
      const key = a.round.join(".");
      if (!cohorts.has(key))
        cohorts.set(key, { key, round: a.round, turns: new Map() });
      const topic = cohorts.get(key);
      if (!topic.turns.has(a.turn)) topic.turns.set(a.turn, []);
      topic.turns.get(a.turn).push(a);
    }
    function empty(round) {
      return {
        round,
        turn: 0,
        ballots: [],
        choices: round.map(() => null),
        status: "open",
      };
    }
    const sessions = new Map();
    for (const [key, topic] of cohorts) {
      const round = topic.round,
        actors = round.map((id) => members.get(id)?.by);
      if (actors.some((x) => !x)) {
        missing = true;
        continue;
      }
      const auth = new Set(actors);
      let r = empty(round);
      for (let turn = 0; turn <= topic.turns.size; turn++) {
        const ballots = (topic.turns.get(turn) || []).filter((z) =>
            auth.has(z.by),
          ),
          durable = ballots.filter((z) => this.confirmed.has(z.id)),
          picks = new Set(durable.map((z) => z.pick));
        r = {
          round,
          turn,
          ballots,
          choices: actors.map((by) => ballots.find((z) => z.by === by) || null),
          status: "open",
        };
        if (picks.has(null) || picks.size > 1) {
          r.status = "split";
          continue;
        }
        if (
          durable.length &&
          actors.every((by) => durable.some((z) => z.by === by))
        ) {
          r.status = "agreed";
          r.winner = durable[0].pick;
          for (const id of round) if (id !== r.winner) lost.add(id);
        }
        break;
      }
      sessions.set(key, r);
    }
    const active = claims.filter((a) => !lost.has(a.id)),
      round = active.map((a) => a.id),
      r = sessions.get(round.join(".")) || empty(round),
      owner = !missing && active.length === 1 ? active[0] : null;
    const label =
      (owner &&
        this.last(
          "plate",
          owner.by,
          (p) => p.claim === owner.id && p.star === star && p.body === body,
        )?.text) ||
      "";
    const view = {
      star,
      body,
      claims,
      active,
      round,
      choices: r.choices,
      turn: r.turn,
      sessions,
      lost,
      owner,
      label,
      mode: missing
        ? "incomplete"
        : owner
          ? "founded"
          : claims.length
            ? "dispute"
            : "free",
    };
    this.cache.set(k, view);
    return view;
  }
  canVote(v, by) {
    if (v.mode !== "dispute" || !v.active.some((a) => a.by === by))
      return false;
    // No prometer el mismo kit en dos rondas que aún podrían cerrarse: una
    // reclamación tardía no invalida automáticamente compromisos ya emitidos.
    for (const r of v.sessions.values())
      if (r.status === "open" && r.ballots.some((b) => b.by === by))
        return false;
    return true;
  }
}
