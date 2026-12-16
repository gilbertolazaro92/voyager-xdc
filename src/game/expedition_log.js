/** Un registro de origen por INSTANCIA del mensajero. El orden de los seriales es local.
 * Ningún reloj ni primer paquete proclaman el origen de una expedición en conflicto. */
export const EXP_WIRE = "voyager.expedition";
const idOK = (id) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
export const actorOK = (s) =>
  typeof s === "string" &&
  s.length > 0 &&
  s.length <= 384 &&
  !/[\u0000-\u001f\u007f]/.test(s);
export const seedOK = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
export function parseRoot(s) {
  if (typeof s !== "string" || !/^\d{1,10}$/.test(s.trim())) return null;
  const n = Number(s.trim());
  return seedOK(n) ? n : null;
}
export function callName(s) {
  return (
    (typeof s === "string" ? s : "")
      .normalize("NFC")
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 36) || "EVA"
  );
}
export function radioNonce() {
  const a = new Uint32Array(3);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(a);
  else
    for (let i = 0; i < a.length; i++)
      a[i] = Math.floor(Math.random() * 4294967296);
  return Array.from(a, (n) => n.toString(16).padStart(8, "0")).join("");
}
const LIMIT = 96;
function validRound(s) {
  if (typeof s !== "string" || s.length > 25 * LIMIT) return false;
  const a = s.split(".");
  return (
    a.length > 1 &&
    a.length <= LIMIT &&
    a.every((id, i) => idOK(id) && (!i || a[i - 1] < id))
  );
}
export class ExpeditionLog {
  constructor() {
    this.offers = new Map();
    this.ballots = new Map();
    this.roundIds = new Map();
    this.blocked = false;
  }
  ingest(p) {
    if (!p || p.type !== EXP_WIRE) return false;
    if (p.v !== 1) {
      if (Number.isInteger(p.v) && p.v > 1 && !this.blocked) {
        this.blocked = true;
        return true;
      }
      return false;
    }
    if (
      p.op === "sheet" &&
      Array.isArray(p.rows) &&
      p.rows.length <= 3 * LIMIT
    ) {
      let changed = false;
      for (const row of p.rows) {
        if (row?.op === "offer" || row?.op === "ballot")
          changed = this.note(row) || changed;
      }
      return changed;
    }
    return this.note(p);
  }
  note(p) {
    if (!actorOK(p.by)) return false;
    if (p.op === "offer") {
      if (
        !idOK(p.id) ||
        !seedOK(p.seed) ||
        typeof p.name !== "string" ||
        p.name.length > 160
      )
        return false;
      if (p.gen !== 1) {
        if (Number.isInteger(p.gen) && p.gen > 1 && !this.blocked) {
          this.blocked = true;
          return true;
        }
        return false;
      }
      const v = {
          op: "offer",
          gen: 1,
          id: p.id,
          seed: p.seed,
          by: p.by,
          name: callName(p.name),
        },
        old = this.offers.get(v.id);
      if (old) {
        if ((old.seed !== v.seed || old.by !== v.by) && !this.blocked) {
          this.blocked = true;
          return true;
        }
        return false;
      }
      if (this.offers.size >= LIMIT) {
        this.blocked = true;
        return true;
      }
      this.offers.set(v.id, v);
      return true;
    }
    if (
      p.op !== "ballot" ||
      !validRound(p.round) ||
      !idOK(p.pick) ||
      !p.round.split(".").includes(p.pick) ||
      !Number.isSafeInteger(p.rev) ||
      p.rev <= 0 ||
      p.rev > 1e9
    )
      return false;
    // Puede llegar antes que las propuestas. La identidad sólo cuenta si pertenece a un proponente.
    const key = p.round + "|" + p.by,
      old = this.ballots.get(key);
    if (
      old &&
      (old.rev > p.rev || (old.rev === p.rev && old.picks.has(p.pick)))
    )
      return false;
    if (!old && this.ballots.size >= 4096) {
      this.blocked = true;
      return true;
    }
    // El boleto menciona los identificadores originales, no su semilla. En una
    // relectura parcial esa pista evita declarar ganador al único sobre recibido.
    if (!old) {
      const hinted = this.roundIds.get(p.by) || new Set();
      for (const id of p.round.split("."))
        if (hinted.size <= LIMIT) hinted.add(id);
      this.roundIds.set(p.by, hinted);
    }
    if (!old || old.rev < p.rev)
      this.ballots.set(key, { rev: p.rev, picks: new Set([p.pick]) });
    else old.picks.add(p.pick);
    return true;
  }
  choice(round, by) {
    return this.ballots.get(round + "|" + by);
  }
  view() {
    const offers = [...this.offers.values()].sort((a, b) =>
        a.id < b.id ? -1 : 1,
      ),
      round = offers.map((o) => o.id).join("."),
      authors = [...new Set(offers.map((o) => o.by))];
    let winner = offers.length === 1 ? offers[0] : null;
    if (offers.length > 1) {
      const votes = authors.map((by) => this.choice(round, by));
      if (votes.every((b) => b?.picks.size === 1)) {
        const ids = new Set(votes.map((v) => [...v.picks][0]));
        if (ids.size === 1) winner = this.offers.get([...ids][0]);
      }
    }
    const missing =
      (!offers.length && this.ballots.size > 0) ||
      authors.some((by) => {
        const ids = this.roundIds.get(by);
        if (ids) for (const id of ids) if (!this.offers.has(id)) return true;
        return false;
      });
    return {
      mode: this.blocked
        ? "unsupported"
        : missing
          ? "incomplete"
          : winner
            ? "ready"
            : offers.length
              ? "dispute"
              : "empty",
      winner: this.blocked || missing ? null : winner,
      offers,
      round,
      authors,
    };
  }
  sheet() {
    const v = this.view(),
      rows = [...v.offers];
    for (const by of v.authors) {
      const b = this.choice(v.round, by);
      if (b)
        for (const pick of b.picks)
          rows.push({ op: "ballot", by, round: v.round, rev: b.rev, pick });
    }
    return { op: "sheet", rows };
  }
}
