/** Atlas común accesible también a pie (Pausa). Los botones de rumbo escriben
 * una invitación o una marca, nunca llaman a empezarViaje ni a engageDrive. */
import { chartedSystem } from "./galaxy.js";
import { visitables } from "./starsystem.js";
const el = (t, cl, text) => {
  const n = document.createElement(t);
  if (cl) n.className = cl;
  if (text != null) n.textContent = text;
  return n;
};
export class FleetConsole {
  constructor(c) {
    this.c = c;
    this.active = false;
    this.d = globalThis.document?.getElementById?.("fleetDesk");
    if (!this.d) return;
    this.d.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.close();
    });
    this.d.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      }
    });
    this.d.addEventListener("keyup", (e) => e.stopPropagation());
  }
  t(es, en) {
    return this.c.g.i18n.language === "en" ? en : es;
  }
  open() {
    const c = this.c,
      s = c.g.play;
    if (!this.d || this.active || !c.active || !s.cuerpo) return;
    this.active = true;
    this.sys = null;
    this.star = s.galView ? s.atlas.stars[s.galView.index]?.id : s.starId;
    this.body =
      s.survey?.id ||
      (s.mapaAbierto && !s.galView
        ? visitables(s.sistema)[s.mapIndex]?.id
        : s.cuerpo.id);
    c.g.cancelHeld();
    s.gesture.reset();
    this.refresh();
    if (this.d.showModal) this.d.showModal();
    else this.d.setAttribute("open", "");
    this.d.querySelector('[data-k="back"]')?.focus();
  }
  close() {
    if (!this.active) return;
    this.active = false;
    this.d.close?.();
    this.d.removeAttribute("open");
    this.c.g.cancelHeld();
    this.c.g.input.endStep();
    this.c.g.controls.sampler.requireRelease(this.c.g.controls.pad());
    this.c.g.canvas.focus?.({ preventScroll: true });
  }
  btn(k, text, fn, main = false) {
    const b = el("button", main ? "fc-btn primary" : "fc-btn", text);
    b.type = "button";
    b.dataset.k = k;
    b.onclick = () => {
      if (!this.active) return;
      this.c.g.audio.play("detent", 0.45);
      fn();
    };
    return b;
  }
  selector(k, arr, chosen, set, caption) {
    const g = el("div", "fc-selector"),
      sel = el("select");
    sel.setAttribute("aria-label", caption);
    sel.dataset.k = k;
    for (const a of arr) {
      const opt = el("option", "", a.name + "  /  " + a.id);
      opt.value = a.id;
      sel.append(opt);
    }
    sel.value = chosen;
    sel.onchange = () => {
      set(sel.value);
      this.refresh();
    };
    const advance = (delta) => {
      set(
        arr[
          (arr.findIndex((a) => a.id === chosen) + arr.length + delta) %
            arr.length
        ].id,
      );
      this.refresh();
    };
    g.append(
      el("small", "", caption),
      this.btn(k + "-", "‹", () => advance(-1)),
      sel,
      this.btn(k + "+", "›", () => advance(1)),
    );
    g.children[1].setAttribute("aria-label", caption + " −");
    g.lastChild.setAttribute("aria-label", caption + " +");
    return g;
  }
  catalog(s, id) {
    if (id === s.starId) return s.sistema;
    const star = s.atlas.byId[id];
    if (!star) return null;
    if (this.sys?.id !== id)
      this.sys = { id, def: chartedSystem(star, "normal", s.distant[id]) };
    return this.sys.def;
  }
  destination(s, z) {
    const b = this.catalog(s, z.star)?.porId[z.body];
    return [s.atlas.byId[z.star]?.name || z.star, b?.name || z.body].join(
      "  /  ",
    );
  }
  refresh() {
    if (!this.active) return;
    const l = this.c,
      f = l.fleet,
      s = l.g.play,
      d = this.d,
      T = (a, b) => this.t(a, b),
      focus = d.contains(document.activeElement)
        ? document.activeElement?.dataset?.k
        : null,
      old = d.querySelector("main")?.scrollTop || 0;
    const sys = this.catalog(s, this.star),
      list = visitables(sys);
    if (!sys.porId[this.body]) this.body = sys.inicio;
    const b = sys.porId[this.body],
      v = f.book.site(this.star, this.body);
    d.replaceChildren();
    const head = el("header", "fc-head"),
      top = el("div");
    top.append(
      el("small", "", T("VOYAGER  /  TELEMETRÍA", "VOYAGER  /  TELEMETRY")),
      el("h2", "", T("Atlas de la expedición", "Expedition atlas")),
    );
    head.append(
      top,
      this.btn("back", T("Volver", "Back"), () => this.close()),
    );
    const main = el("main"),
      foot = el("footer");
    d.append(head, main, foot);
    const stat = el("div", "fc-stat"),
      pending = l.ground.book?.pendingCount || 0;
    stat.append(
      el(
        "span",
        "",
        l.radio?.ch
          ? T("Directo disponible", "Live link available")
          : T("Sin directo", "No live link"),
      ),
      el(
        "span",
        pending ? "pending" : "",
        pending
          ? T(
              `${pending} excavaciones pendientes de compartir`,
              `${pending} excavations awaiting sync`,
            )
          : T("Sin excavaciones pendientes", "No pending excavations"),
      ),
    );
    d.insertBefore(stat, main);
    if (l.storageIssue)
      main.append(
        el(
          "p",
          "fc-warn",
          T(
            "Sin guardar en este dispositivo. No cierres todavía.",
            "Local save unavailable. Do not close yet.",
          ),
        ),
      );
    const nav = el("section", "fc-section");
    nav.append(
      el("h3", "", T("01   /   Destino", "01   /   Destination")),
      this.selector(
        "star",
        s.atlas.stars,
        this.star,
        (id) => {
          this.star = id;
          this.body = null;
        },
        T("Estrella", "Star"),
      ),
      this.selector(
        "body",
        list,
        this.body,
        (id) => {
          this.body = id;
        },
        T("Cuerpo", "Body"),
      ),
    );
    const route = f.book.last("route", l.by),
      row = el("div", "fc-actions");
    row.append(
      this.btn(
        "send",
        T("Compartir rumbo", "Share bearing"),
        () => f.route(this.star, this.body),
        true,
      ),
    );
    if (route?.star)
      row.append(
        this.btn("withdraw", T("Retirar mi rumbo", "Withdraw my bearing"), () =>
          f.route(null, null),
        ),
      );
    nav.append(
      row,
      el(
        "p",
        "fc-note",
        T(
          "Quien lo marque no inicia un viaje.",
          "Marking a bearing does not start a journey.",
        ),
      ),
    );
    main.append(nav);
    const world = el("section", "fc-section");
    world.append(
      el("h3", "", T("02   /   Ficha de colonia", "02   /   Colony record")),
      el("b", "", b.name + "  ·  " + this.star + "/" + b.id),
    );
    world.append(
      el(
        "p",
        "fc-line",
        b.kind === "estacion"
          ? T("Estación orbital", "Orbital station")
          : v.owner
            ? T("Fundador: ", "Founder: ") +
              v.owner.name +
              (v.label ? "  ·  " + v.label : "")
            : v.mode === "free"
              ? T("Sin colonia registrada", "No colony recorded")
              : v.mode === "incomplete"
                ? T(
                    "En disputa · faltan antecedentes del acuerdo",
                    "Disputed · waiting for prior records",
                  )
                : T(
                    "En disputa · se necesita acuerdo",
                    "Disputed · agreement required",
                  ),
      ),
    );
    if (v.owner) {
      world.append(el("p", "fc-note", v.owner.by === l.by
        ? T("Puedes nombrar o renombrar tu colonia en la placa del camarote N-01. Pulsa Grabar para actualizar el mapa.",
            "You can name or rename your colony at the plaque in the N-01 cabin. Choose Engrave to update the map.")
        : T("Sólo el fundador puede cambiar el nombre en el camarote N-01.",
            "Only the founder can change the name in the N-01 cabin.")));
    }
    if (v.mode === "dispute") {
      const implicated = f.book.canVote(v, l.by);
      world.append(el("small", "", T("Ronda ", "Ballot ") + (v.turn + 1)));
      for (const a of v.active) {
        const count = v.choices.filter((x) => x?.pick === a.id).length,
          bt = this.btn(
            "vote-" + a.id,
            a.name + " · " + count + "/" + v.active.length,
            () => f.vote(this.star, b.id, a.id),
          );
        bt.disabled = !implicated;
        world.append(bt);
      }
      world.append(
        el(
          "p",
          "fc-note",
          T(
            "Un voto por reclamante y ronda. Si hay desacuerdo, se abre otra. No hay plazo.",
            "One vote per claimant and round. Different choices open a new ballot. No deadline.",
          ),
        ),
      );
    }
    main.append(world);
    const mail = el("section", "fc-section");
    mail.append(
      el("h3", "", T("03   /   Rumbos del grupo", "03   /   Group bearings")),
    );
    const offers = f.book
      .routes()
      .filter(
        (a) =>
          a.by !== l.by &&
          s.atlas.byId[a.star] &&
          this.catalog(s, a.star)?.porId[a.body],
      );
    if (!offers.length)
      mail.append(
        el(
          "p",
          "fc-note",
          T(
            "Nadie más ha compartido un rumbo.",
            "No other pilot has shared a bearing.",
          ),
        ),
      );
    for (const a of offers) {
      const r = el("div", "fc-invite");
      const pinned = f.mark?.star === a.star && f.mark?.body === a.body;
      const bt = this.btn(
        "pin-" + a.id,
        pinned ? T("Marcado", "Marked") : T("Marcar", "Mark"),
        () => f.pin(s, a),
      );
      bt.disabled = pinned;
      r.append(el("span", "", a.name + " · " + this.destination(s, a)), bt);
      mail.append(r);
    }
    if (f.mark) {
      const r = el("div", "fc-invite marked");
      r.append(
        el("b", "", T("Mi marca: ", "My mark: ") + this.destination(s, f.mark)),
        this.btn("clear", T("Quitar marca", "Clear mark"), () =>
          f.pin(s, null),
        ),
      );
      mail.append(r);
    }
    main.append(
      mail,
      el(
        "p",
        "fc-note",
        T(
          "Pendiente significa que el mensajero aún no ha anotado el cambio. Cero no confirma que otro dispositivo ya lo haya recibido.",
          "Pending means the messenger has not logged the change. Zero is not a delivery receipt from another device.",
        ),
      ),
    );
    const n = f.book.pending.size;
    foot.append(
      el(
        "span",
        "",
        n
          ? T(`Avisos pendientes: ${n}`, `Pending notices: ${n}`)
          : T("Avisos al día", "Notices up to date"),
      ),
      el(
        "span",
        "",
        f.refunds.length
          ? T(
              "Devolución pendiente: libera espacio en la mochila.",
              "Refund held: make room in your pack.",
            )
          : T("Archivo personal · " + l.name, "Pilot record · " + l.name),
      ),
    );
    main.scrollTop = old;
    if (focus)
      [...d.querySelectorAll("[data-k]")]
        .find((a) => a.dataset.k === focus)
        ?.focus({ preventScroll: true });
    this.sig = this.status();
  }
  status() {
    const c = this.c;
    return [
      !!c.radio?.ch,
      c.storageIssue,
      c.ground.book?.pendingCount,
      c.fleet.book?.serial,
      c.fleet.refunds.length,
    ].join("/");
  }
  tick() {
    if (this.active && this.sig !== this.status()) this.refresh();
  }
  pad(c) {
    if (c.padBack()) {
      this.close();
      return;
    }
    const a = [...this.d.querySelectorAll("button:not(:disabled)")];
    if (c.nav) {
      const sign = ["up", "left"].includes(c.nav) ? -1 : 1;
      a[
        (a.indexOf(document.activeElement) + sign + a.length) % a.length
      ]?.focus();
    }
    if (c.padEdge(0) && document.activeElement?.tagName === "BUTTON")
      document.activeElement.click();
  }
}
