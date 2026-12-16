/** Canal efímero del muelle. Sólo circulan poses, nunca partidas ni pasos en el historial. */
import { radioNonce, actorOK, callName } from "./expedition_log.js";
const TTL = 4800,
  PERIOD = 115,
  STILL = 1150,
  BLEND = 115;
export function radioPoint(peer, now) {
  const k = Math.max(0, Math.min(1, (now - peer.at) / BLEND));
  return peer.from + (peer.x - peer.from) * k;
}
export class DeckRadio {
  constructor(
    host,
    by,
    name,
    room,
    def,
    now = () => performance.now(),
    defer = false,
  ) {
    Object.assign(this, { host, by, name, room, def, now });
    this.peers = new Map();
    this.retired = new Map();
    this.floors = new Map();
    this.nextTry = 0;
    this.retryGap = 2400;
    this.ch = null;
    this.fail = false;
    if (!defer) this.open();
  }
  open() {
    if (this.ch || typeof this.host?.joinRealtimeChannel !== "function") return;
    try {
      const ch = this.host.joinRealtimeChannel();
      this.ch = ch;
      this.sid = radioNonce();
      this.seq = 0;
      this.last = -Infinity;
      this.key = "";
      this.fail = false;
      ch.setListener((b) => {
        if (this.ch !== ch || !(b instanceof Uint8Array) || b.byteLength > 3072)
          return;
        try {
          this.take(JSON.parse(new TextDecoder().decode(b)), this.now());
        } catch {}
      });
    } catch {
      this.broken();
    }
  }
  broken() {
    this.close(false);
    this.fail = true;
    this.nextTry = this.now() + this.retryGap;
    this.retryGap = Math.min(30000, this.retryGap * 2);
  }
  packet(op) {
    return {
      v: 1,
      op,
      room: this.room,
      by: this.by,
      sid: this.sid,
      n: ++this.seq,
    };
  }
  send(p) {
    const ch = this.ch;
    if (!ch) return;
    const bad = () => {
      if (this.ch === ch) this.broken();
    };
    try {
      const a = ch.send(new TextEncoder().encode(JSON.stringify(p)));
      a?.catch?.(bad);
    } catch {
      bad();
    }
  }
  take(m, t) {
    if (
      !m ||
      m.v !== 1 ||
      m.room !== this.room ||
      !actorOK(m.by) ||
      m.by === this.by ||
      typeof m.sid !== "string" ||
      !/^[0-9a-f]{24}$/.test(m.sid) ||
      !Number.isSafeInteger(m.n) ||
      m.n < 1
    )
      return false;
    const key = m.sid + "|" + m.by,
      old = this.peers.get(m.by);
    if (
      this.retired.has(key) ||
      m.n <= (this.floors.get(key)?.n || 0) ||
      (old && old.sid === m.sid && old.n >= m.n)
    )
      return false;
    if (m.op === "bye") {
      this.retire(key, t);
      if (old?.sid === m.sid) this.peers.delete(m.by);
      return true;
    }
    if (
      m.op !== "pose" ||
      m.star !== "G00" ||
      m.body !== "S0" ||
      typeof m.node !== "string" ||
      !Object.hasOwn(this.def.nodes, m.node) ||
      typeof m.name !== "string" ||
      m.name.length > 160 ||
      !Number.isFinite(m.x) ||
      m.x < 15 ||
      m.x > this.def.nodes[m.node].width - 15 ||
      ![-1, 1].includes(m.f) ||
      !Number.isFinite(m.w) ||
      m.w < 0 ||
      m.w > 1 ||
      !Number.isFinite(m.p) ||
      m.p < 0 ||
      m.p > 7
    )
      return false;
    if (!old && this.peers.size >= 128) return false;
    if (old && old.sid !== m.sid) this.retire(old.sid + "|" + m.by, t);
    const from =
      old?.sid === m.sid && old.node === m.node && t - old.at < 500
        ? radioPoint(old, t)
        : m.x;
    this.retryGap = 2400;
    this.peers.set(m.by, {
      by: m.by,
      sid: m.sid,
      n: m.n,
      node: m.node,
      name: callName(m.name),
      x: m.x,
      from,
      at: t,
      dir: m.f,
      walk: m.w,
      phase: m.p,
    });
    return true;
  }
  retire(key, t) {
    if (this.retired.size >= 512)
      this.retired.delete(this.retired.keys().next().value);
    this.retired.set(key, t);
  }
  tick(y, paused = false) {
    const t = this.now();
    if (!this.ch) {
      if (this.fail && t >= this.nextTry) this.open();
      if (!this.ch) return;
    }
    for (const [k, p] of this.peers)
      if (t - p.at >= TTL) {
        this.peers.delete(k);
        if (this.floors.size >= 512)
          this.floors.delete(this.floors.keys().next().value);
        this.floors.set(p.sid + "|" + k, { n: p.n, at: t });
      }
    for (const [k, p] of this.floors)
      if (t - p.at > 60000) this.floors.delete(k);
    for (const [k, at] of this.retired)
      if (t - at > 60000) this.retired.delete(k);
    const a = y.eva,
      x = Math.round(a.x * 4) / 4,
      w = paused ? 0 : Math.round(a.walk * 10) / 10,
      key = [y.node, x, a.facing, w].join("/");
    if (t - this.last < (key === this.key ? STILL : PERIOD)) return;
    this.last = t;
    this.key = key;
    this.send({
      ...this.packet("pose"),
      star: "G00",
      body: "S0",
      node: y.node,
      name: this.name,
      x,
      f: a.facing,
      w,
      p: Math.round((a.phase % (2 * Math.PI)) * 100) / 100,
    });
  }
  visible(node) {
    const t = this.now();
    return [...this.peers.values()]
      .filter((p) => p.node === node && t - p.at < TTL)
      .map((p) => ({ ...p, x: radioPoint(p, t) }));
  }
  close(bye = true, why = "exit") {
    const c = this.ch;
    if (c) {
      this.ch = null;
      try {
        if (bye)
          c.send(
            new TextEncoder().encode(
              JSON.stringify({ ...this.packet("bye"), why }),
            ),
          )?.catch?.(() => {});
      } catch {}
      try {
        c.leave()?.catch?.(() => {});
      } catch {}
    }
    this.peers.clear();
    this.retired.clear();
    this.floors.clear();
  }
}
