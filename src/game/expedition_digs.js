/** Terreno cooperativo. La réplica comparte huecos, nunca transacciones de inventario.
 * El controlador del adjunto selecciona (expedición, semilla, piloto). El historial se
 * entrega a receive(); bind() se usa después de construir/restaurar la superficie.
 * Ninguna operación de recepción, confirmación o restauración llama a romperTile(). */
import { AIR, BEDROCK, TILE } from "./world.js";
import { tileDrop } from "./mining.js";
import { fixedFoot } from "./vestige_sites.js";

export const DIG_WIRE = "voyager.excavations.v1";
const LIMIT = 256; // máximo por paquete, no por planeta
const u32 = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
const dim = (n) => Number.isInteger(n) && n > 0 && n <= 2048;
const token = (s) => typeof s === "string" && /^[0-9a-f]{24}$/.test(s);
const starOK = (s) => typeof s === "string" && /^G\d{2,3}$/.test(s);
const bodyOK = (s) =>
  typeof s === "string" && /^P(?:0|[1-9]\d?)(?:L(?:0|[1-9]\d?))?$/.test(s);
const cellOK = (i, s) =>
  Number.isInteger(i) && i >= 0 && i < s.width * s.height;
const sortCells = (a) => [...a].sort((x, y) => x - y);
function shape(z) {
  if (
    !z ||
    !starOK(z.star) ||
    !bodyOK(z.body) ||
    !u32(z.land) ||
    !dim(z.width) ||
    !dim(z.height)
  )
    return null;
  return {
    star: z.star,
    body: z.body,
    land: z.land,
    width: z.width,
    height: z.height,
  };
}
function key(s) {
  return `${s.star}/${s.body}/${s.land}/${s.width}/${s.height}`;
}
function targetOn(s, seed) {
  const p = s?.planet,
    b = s?.cuerpo;
  if (
    !p ||
    s.yard ||
    !["planeta", "luna"].includes(b?.kind) ||
    s.atlas?.seed !== seed ||
    p.seed !== b.seed >>> 0
  )
    return null;
  return shape({
    star: s.starId,
    body: b.id,
    land: p.seed,
    width: p.widthTiles,
    height: p.heightTiles,
  });
}
function indexOf(p, tx, ty) {
  if (
    !Number.isSafeInteger(tx) ||
    !Number.isInteger(ty) ||
    ty < 0 ||
    ty >= p.heightTiles
  )
    return -1;
  const x = ((tx % p.widthTiles) + p.widthTiles) % p.widthTiles;
  return ty * p.widthTiles + x;
}
// Equivalente físico de una excavación de terreno, no a recibir el botín. Se
// conservan la roca madre, los cimientos protegidos y la invalidación de hielo/arte/flujo del motor.
function project(s, ids) {
  const p = s.planet,
    cols = new Set(),
    supports = new Set();
  let opened = 0;
  for (const i of ids) {
    const x = i % p.widthTiles,
      y = Math.floor(i / p.widthTiles),
      tile = p.tileAt(x, y);
    if (
      tile === AIR ||
      tile === BEDROCK ||
      !tileDrop(tile) ||
      fixedFoot(s, x, y)
    )
      continue;
    p.setTile(x, y, AIR);
    p.rotos.add(i);
    cols.add(x);
    supports.add(i);
    opened++;
  }
  for (const x of cols) p.refreshColumn(x);
  // El aspecto del apoyo sí se actualiza. No usar derribarSinSuelo: esa ruta
  // del extractor local mete madera/fibra en la mochila. No replica talas independientes.
  if (opened)
    for (const group of [p.trees, p.plants])
      for (const item of group || []) {
        if (
          !item.talado &&
          supports.has(
            indexOf(p, Math.floor(item.x / TILE), Math.floor(item.y / TILE)),
          )
        )
          item.talado = 1;
      }
  return opened;
}
export class ExpeditionDigs {
  constructor(room, seed, pilot) {
    if (
      !token(room) ||
      !u32(seed) ||
      typeof pilot !== "string" ||
      !pilot.length ||
      pilot.length > 384
    )
      throw Error("origen de excavación inválido");
    this.room = room;
    this.seed = seed;
    this.pilot = pilot;
    this.fields = new Map();
    this.surface = null;
  }
  get storageKey() {
    return (
      "voyager.expedition.a1/pilot/" +
      this.room +
      "/" +
      encodeURIComponent(this.pilot)
    );
  }
  field(z, create = true) {
    const k = key(z);
    let f = this.fields.get(k);
    if (!f && create) {
      f = { shape: z, known: new Set(), pending: new Set() };
      this.fields.set(k, f);
    }
    return f;
  }
  /** Recorrer al cambiar de cuerpo o tras reanudar; nunca genera cuerpos no visitados. */
  bind(s) {
    this.surface = null;
    const z = targetOn(s, this.seed);
    if (!z) return 0;
    this.surface = { scene: s, planet: s.planet, k: key(z) };
    const f = this.field(z, false);
    return f ? project(s, f.known) : 0;
  }
  forgetFailedStrike(s, tx, ty) {
    const z = targetOn(s, this.seed),
      f = z && this.field(z, false);
    if (!f) return;
    const i = indexOf(s.planet, tx, ty);
    f.known.delete(i);
    f.pending.delete(i);
  }
  unbind() {
    this.surface = null;
  }
  live(z) {
    const a = this.surface;
    return a &&
      a.k === key(z) &&
      a.scene.planet === a.planet &&
      a.scene.starId === z.star &&
      a.scene.cuerpo?.id === z.body
      ? a.scene
      : null;
  }
  /** localBreak es la ruta normal del juego, incluidas capacidad, cimientos, rendimiento
   * y efectos. Sólo un golpe que realmente abrió una casilla registra y conserva el premio. */
  strike(s, q, player, localBreak) {
    const z = targetOn(s, this.seed);
    if (
      !z ||
      this.live(z) !== s ||
      !q ||
      player !== s.player ||
      s.inside ||
      !s.ship?.free
    )
      return false;
    const p = s.planet,
      i = indexOf(p, q.tx, q.ty);
    if (i < 0) return false;
    const f = this.field(z),
      x = i % p.widthTiles,
      tile = p.tileAt(x, q.ty),
      item = tileDrop(tile);
    if (f.known.has(i)) {
      project(s, [i]);
      return false;
    }
    if (!item || (q.tile != null && q.tile !== tile) || q.item !== item)
      return false;
    if (
      !localBreak({ ...q, tx: x, tile, item }, player) ||
      p.tileAt(x, q.ty) !== AIR
    )
      return false;
    f.known.add(i);
    f.pending.add(i);
    return true;
  }
  wire(z, cells) {
    return {
      type: DIG_WIRE,
      gen: 1,
      room: this.room,
      seed: this.seed,
      site: { ...z },
      cells,
    };
  }
  decode(msg) {
    if (
      msg?.type !== DIG_WIRE ||
      msg.gen !== 1 ||
      msg.room !== this.room ||
      msg.seed !== this.seed
    )
      return null;
    const z = shape(msg.site),
      a = msg.cells;
    if (
      !z ||
      !Array.isArray(a) ||
      !a.length ||
      a.length > LIMIT ||
      !a.every((i) => cellOK(i, z))
    )
      return null;
    return { z, a };
  }
  /** Sólo se entrega historial duradero (incluido el eco). La radio de presencia no liquida la cola. */
  receive(msg) {
    const d = this.decode(msg);
    if (!d) return false;
    const f = this.field(d.z),
      fresh = [];
    for (const i of d.a) {
      if (!f.known.has(i)) {
        f.known.add(i);
        fresh.push(i);
      }
      f.pending.delete(i); // la geometría de esta casilla ya figura en el historial; no es un cobro
    }
    const s = this.live(d.z);
    if (s && fresh.length) project(s, fresh);
    return true;
  }
  *batches(part = "pending", cap = LIMIT) {
    if (
      !["pending", "known"].includes(part) ||
      !Number.isInteger(cap) ||
      cap < 1 ||
      cap > LIMIT
    )
      throw Error("lote inválido");
    for (const f of this.fields.values()) {
      const a = sortCells(f[part]);
      for (let n = 0; n < a.length; n += cap)
        yield this.wire(f.shape, a.slice(n, n + cap));
    }
  }
  get pendingCount() {
    let n = 0;
    for (const f of this.fields.values()) n += f.pending.size;
    return n;
  }
  // Un único setItem para el piloto y su cola: nunca se publica el premio por un lado
  // y se guarda la intención por otro. El receptor de red no deserializa este formato.
  save(storage, personal) {
    if (!personal || personal.seed !== this.seed)
      throw Error("guardado de otro piloto o mundo");
    storage.setItem(
      this.storageKey,
      JSON.stringify({
        v: 2,
        room: this.room,
        seed: this.seed,
        pilot: this.pilot,
        rec: personal,
        known: [...this.batches("known")],
        pending: [...this.batches()],
      }),
    );
  }
  restore(storage) {
    const raw = storage.getItem(this.storageKey);
    if (raw === null) return null;
    const box = JSON.parse(raw);
    if (
      box?.v === 1 &&
      box.room === this.room &&
      box.pilot === this.pilot &&
      box.rec?.seed === this.seed &&
      box.rec?.yard?.stage === "walk" &&
      box.rec?.galaxy?.system === "G00" &&
      box.rec?.cuerpo === "S0"
    )
      return box.rec;
    if (
      box?.v !== 2 ||
      box.room !== this.room ||
      box.seed !== this.seed ||
      box.pilot !== this.pilot ||
      box.rec?.seed !== this.seed ||
      !Array.isArray(box.known) ||
      !Array.isArray(box.pending)
    )
      throw Error("registro local incompatible");
    const tmp = new ExpeditionDigs(this.room, this.seed, this.pilot);
    for (const pkt of box.known)
      if (!tmp.receive(pkt)) throw Error("terreno dañado");
    for (const pkt of box.pending) {
      const d = tmp.decode(pkt);
      if (!d) throw Error("cola dañada");
      const f = tmp.field(d.z, false);
      if (!f || d.a.some((i) => !f.known.has(i)))
        throw Error("cola ajena al terreno");
      for (const i of d.a) f.pending.add(i);
    }
    // Nunca sustituir con una instantánea vieja lo ya recibido en esta sesión.
    for (const pkt of this.batches("known")) tmp.receive(pkt);
    for (const pkt of this.batches()) {
      const d = tmp.decode(pkt);
      for (const i of d.a) tmp.field(d.z).pending.add(i);
    }
    this.fields = tmp.fields;
    if (this.surface) this.bind(this.surface.scene);
    return box.rec;
  }
}
