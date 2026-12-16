/** Recepción de presencia en vivo: el TTL del dibujo NO es una desconexión.
 * No usa el historial del chat ni guarda transiciones al volver del fondo. */
export class LiveWatch {
  constructor(notice) {
    this.notice = notice;
    this.pilots = new Map();
    this.ended = new Map();
    this.rev = 0;
  }
  retire(by, sid) {
    this.ended.set(by + "/" + sid, true);
    if (this.ended.size > 2048)
      this.ended.delete(this.ended.keys().next().value);
  }
  endedSid(by, sid) {
    return this.ended.has(by + "/" + sid);
  }
  pose(m, t) {
    if (this.endedSid(m.by, m.sid)) return false;
    const old = this.pilots.get(m.by);
    if (old?.sid === m.sid && (m.n <= old.n || old.state === "left"))
      return false;
    if (old && old.sid !== m.sid) this.retire(m.by, old.sid);
    const renewed = old?.state === "lost",
      fresh = !old || old.state === "left",
      talk = m.talk === true;
    if (fresh) this.notice("join", m.name, m.by);
    else if (renewed) this.notice("back", m.name, m.by);
    if (talk && (!old?.talk || fresh || renewed))
      this.notice("talk", m.name, m.by);
    if (
      fresh ||
      renewed ||
      old.talk !== talk ||
      old.name !== m.name ||
      old.state !== "up"
    )
      this.rev++;
    this.pilots.set(m.by, {
      by: m.by,
      sid: m.sid,
      n: m.n,
      name: m.name,
      at: t,
      state: "up",
      observed: true,
      talk,
    });
    return true;
  }
  bye(m, t) {
    const p = this.pilots.get(m.by);
    if (this.endedSid(m.by, m.sid) || (p?.sid === m.sid && m.n <= p.n))
      return false;
    this.retire(m.by, m.sid);
    if (!p || p.sid !== m.sid) return false;
    p.n = m.n;
    p.talk = false;
    this.rev++;
    if (m.why === "exit") {
      p.state = "left";
      p.observed = false;
      this.notice("leave", p.name, p.by);
    } else if (p.state === "up") {
      p.state = "away";
      p.at = t;
    }
    return true;
  }
  tick(t) {
    for (const p of this.pilots.values())
      if (
        p.observed &&
        (p.state === "up" || p.state === "away") &&
        t - p.at >= 60000
      ) {
        p.state = "lost";
        p.talk = false;
        this.rev++;
        this.notice("lost", p.name, p.by);
      }
  }
  suspend() {
    for (const p of this.pilots.values()) {
      p.observed = false;
      p.talk = false;
    }
    this.rev++;
  }
  talking() {
    return [...this.pilots.values()].filter(
      (p) => p.observed && p.state === "up" && p.talk,
    );
  }
}
