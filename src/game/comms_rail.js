/** Receptor local del visor. No recibe payloads del puente, nombres, texto ni borradores.
 * Sólo se le dan IDs locales ya admitidos en los buzones y un tipo de aviso. */
// 1.6.5 · Sin solicitudes ni códigos: al HUD sólo llegan mensajes (personales y de grupo).
const types = ["p", "g"];
const titles = {
  p: [
    ["Mensaje personal", "mensajes personales"],
    ["Personal message", "personal messages"],
  ],
  g: [
    ["Mensaje de grupo", "mensajes de grupo"],
    ["Group message", "group messages"],
  ],
};
export function noticeWords(tally, back, en) {
  const many = types.filter((k) => tally[k] > 0);
  if (!many.length) return "";
  const join = many
    .map((k) => {
      const n = tally[k],
        t = titles[k][Number(en)];
      if (many.length === 1 && !back) return n === 1 ? t[0] : `${n} ${t[1]}`;
      const short = en
        ? { p: "personal", g: "group" }
        : {
            p: n === 1 ? "personal" : "personales",
            g: "de grupo",
          };
      return `${n} ${short[k]}`;
    })
    .join(" · ");
  return (back ? (en ? "While away: " : "Al volver: ") : "") + join;
}
const tallies = () => ({ p: 0, g: 0 });
export class CommsRail {
  constructor(c) {
    this.c = c;
    const el = (id) => globalThis.document?.getElementById?.(id);
    this.root = el("mailRail");
    this.flash = el("mailFlash");
    this.marks = el("mailMarks");
    this.status = el("mailStatus");
    this.extra = el("mailPause");
    this.chips = Object.fromEntries(types.map((k) => [k, el("mail-" + k)]));
    if (this.extra) {
      this.extra.onclick = () => {
        if (this.canDisplay() && !c.g.play.paused) c.g.play.openTravelPause?.();
      };
      this.extra.addEventListener?.("keydown", (e) => e.stopPropagation());
      this.extra.addEventListener?.("keyup", (e) => e.stopPropagation());
    }
    this.pending = new Map();
    this.until = 0;
    this.scope = "";
    this.snap = "";
    this.output = "";
    this.rev = 0;
  }
  select(o) {
    this.scope =
      "voyager.hud6/group/" + JSON.stringify([o.id, o.seed, this.c.by]);
    try {
      this.muted = this.c.store?.getItem(this.scope) === "1";
    } catch {
      this.muted = false;
    }
    this.storeIssue = false;
    this.snap = "";
    this.output = "";
    this.pending.clear();
    this.until = 0;
    this.summary = true;
    this.batchSummary = false;
    this.rev++;
    globalThis.document?.documentElement?.classList?.add("mail-on");
    if (this.root) this.root.hidden = false;
    this.c.g.resizeForViewport?.();
  }
  leave() {
    this.scope = "";
    this.fence = null;
    this.snap = "";
    this.output = "";
    this.pending.clear();
    this.until = 0;
    this.counts = tallies();
    if (this.root) {
      this.root.hidden = true;
      this.flash.textContent = this.status.textContent = "";
      this.flash.hidden = this.marks.hidden = this.extra.hidden = true;
    }
    globalThis.document?.documentElement?.classList?.remove("mail-on");
    this.c.g.resizeForViewport?.();
  }
  wake() {
    // Esperar también al último sobre del lote que ya ha entregado el puente.
    this.summary = true;
    this.snap = "";
    const b = this.c.personal.box,
      p = b?.chain;
    if (!p) return;
    this.fence = p;
    void p.then(() => {
      if (this.fence === p) {
        this.fence = null;
        this.snap = "";
      }
    });
  }
  suspend() {
    this.pending.clear();
    this.until = 0;
    this.snap = "";
    this.summary = true;
    if (this.root) {
      this.flash.hidden = this.marks.hidden = this.extra.hidden = true;
      this.status.textContent = "";
    }
    this.output = "";
  }
  toggle() {
    if (!this.scope) return;
    const b = this.c.chat.book;
    // No convertir la desactivación del silencio en una avalancha de mensajes viejos.
    if (b) b.ackHud(b.unseen);
    this.muted = !this.muted;
    this.storeIssue = false;
    try {
      this.c.store.setItem(this.scope, this.muted ? "1" : "0");
    } catch {
      this.storeIssue = true;
    }
    for (const [id, k] of this.pending) if (k === "g") this.pending.delete(id);
    this.rev++;
    this.snap = "";
    this.tick();
    this.c.chatDesk?.refresh(true);
  }
  canDisplay() {
    const c = this.c,
      g = c.g,
      s = g.play;
    return !!(
      this.scope &&
      c.active &&
      g.engine?.scene === s &&
      g.worldVisible &&
      !g.portal?.active &&
      !g.settings?.active &&
      !g.desk?.active &&
      !g.crewPanel?.active &&
      !c.console?.active &&
      !c.chatDesk?.active &&
      !g.bearingPanel &&
      !s.supplyModal
    );
  }
  tick(now = performance.now()) {
    if (!this.scope) return;
    const c = this.c,
      b = c.chat.book,
      box = c.personal.box,
      en = c.g.i18n.language === "en",
      on = this.canDisplay();
    if (!b) return;
    box?.flushHud();
    const ready = (!box || !!box.hydrated) && !this.fence;
    const special =
      on &&
      !c.g.play.paused &&
      !!(c.g.play.viaje || c.g.play.air || c.g.play.returning);
    const sig = [
      b.rev,
      box?.rev,
      this.rev,
      on,
      ready,
      this.summary,
      special,
      en,
    ].join("/");
    if (sig !== this.snap) {
      this.snap = sig;
      const counts = tallies(),
        live = new Map(),
        fresh = [],
        privateRows = [],
        groupIds = [];
      for (const id of b.unseen) {
        const v = b.rows.get(id);
        if (!v || v.m.by === c.by) continue;
        if (!this.muted) {
          counts.g++;
          live.set("g:" + id, "g");
        }
        if (!v.hud && (this.muted || (on && ready))) {
          groupIds.push(id);
          if (!this.muted) fresh.push(["g:" + id, "g"]);
        }
      }
      // 1.6.5 · La proyección del buzón sólo devuelve texto entrante sin leer de una pareja.
      for (const h of box?.hudHints() || []) {
        counts[h.kind]++;
        live.set(h.key, h.kind);
        if (on && ready && !h.ack) {
          fresh.push([h.key, h.kind]);
          privateRows.push(h.key);
        }
      }
      for (const id of this.pending.keys())
        if (!live.has(id)) this.pending.delete(id);
      if (!on || now >= this.until) {
        this.pending.clear();
        this.batchSummary = false;
      }
      if (fresh.length) {
        for (const [id, k] of fresh) this.pending.set(id, k);
        this.batchSummary = !!(this.summary || this.batchSummary);
        this.until = now + 4000;
      }
      if (groupIds.length) b.ackHud(groupIds);
      if (privateRows.length) box.ackHud(privateRows);
      if (on && ready) this.summary = false;
      this.counts = counts;
    }
    if (now >= this.until && this.pending.size) {
      this.pending.clear();
      this.batchSummary = false;
    }
    const n = this.counts || tallies(),
      flashOn = on && this.pending.size > 0;
    const vis = [
      on,
      special,
      en,
      c.g.cajaW,
      this.muted,
      flashOn ? this.until : 0,
      flashOn ? this.pending.size : 0,
      n.p,
      n.r,
      n.g,
      this.batchSummary,
    ].join("/");
    if (vis === this.output || !this.root) return;
    this.output = vis;
    const t = tallies();
    if (flashOn) for (const k of this.pending.values()) t[k]++;
    const label = noticeWords(t, this.batchSummary, en);
    if (this.flash.textContent !== label) this.flash.textContent = label;
    this.flash.hidden = !label;
    this.root.dataset.phase = !on
      ? "off"
      : label
        ? "flash"
        : types.some((k) => n[k])
          ? "marks"
          : "idle";
    this.marks.hidden = !on || !!label || !types.some((k) => n[k]);
    for (const k of types) {
      const chip = this.chips[k];
      chip.hidden = !n[k];
      chip.lastElementChild.textContent = n[k] > 99 ? "99+" : String(n[k]);
      chip.setAttribute(
        "aria-label",
        (en
          ? {
              p: "Personal messages",
              g: "Group messages",
            }
          : {
              p: "Mensajes personales",
              g: "Mensajes de grupo",
            })[k] +
          ": " +
          n[k],
      );
    }
    if (this.status.textContent !== label) this.status.textContent = label;
    this.extra.hidden = !special;
    this.extra.title = en ? "Expedition pause menu" : "Pausa de la expedición";
    this.extra.setAttribute("aria-label", this.extra.title);
    this.extra.lastElementChild.textContent = en ? "Pause" : "Pausa";
    // En un marco extremadamente corto de ancho no truncar una categoría: mismo resumen, con pictogramas.
    if (label && this.flash.scrollWidth > this.flash.clientWidth + 1) {
      this.flash.textContent = this.batchSummary
        ? en
          ? "While away"
          : "Al volver"
        : en
          ? "New"
          : "Nuevo";
      this.marks.hidden = false;
      for (const k of types) {
        const chip = this.chips[k];
        chip.hidden = !t[k];
        chip.lastElementChild.textContent = t[k] > 99 ? "99+" : String(t[k]);
        chip.setAttribute("aria-label", noticeWords({ [k]: t[k] }, false, en));
      }
    }
  }
}
