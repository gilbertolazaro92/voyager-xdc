/** Panel de pausa: «Jugadores activos».
 *
 * Es una lista, no un registro. Cada fila se apoya en la radio de presencia y
 * en el buzón privado; ninguna de las dos cosas se escribe en el historial del
 * adjunto. 1.6.5 · Cada fila lleva **«Escribir»**, que abre el hilo de esa
 * pareja con el cuadro de texto listo —y lo estrena si todavía no existía—, y
 * la ficha sigue ofreciendo el mapa (1.3.0) y el bloqueo. No hay bandeja de
 * Personal a la que ir primero, ni solicitud que aceptar.
 */
import {
  roster,
  personalState,
  personalLabel,
  canMessage,
  presenceLabel,
  PRESENCE,
} from "./pilot_roster.js";

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export class ActiveDesk {
  constructor(c) {
    this.c = c;
    this.active = false;
    this.person = null;
    this.confirm = "";
    this.d = globalThis.document?.getElementById?.("activeDesk") || null;
  }
  en() {
    return this.c.g.i18n.language === "en";
  }
  t(es, en) {
    return this.en() ? en : es;
  }
  get list() {
    const radio = this.c.radio;
    return roster(this.c, typeof radio?.now === "function" ? radio.now() : null);
  }
  /** Sólo se abre desde la pausa del multijugador, como el resto de canales. */
  eligible() {
    const g = this.c.g,
      s = g.play;
    return !!(
      this.c.active &&
      s?.cuerpo &&
      g.engine?.scene === s &&
      g.worldVisible &&
      !g.settings?.active &&
      !g.portal?.active &&
      !g.desk?.active &&
      !this.c.console?.active &&
      // El propio panel abierto no se estorba a sí mismo al repintarse.
      (!this.c.chatDesk?.active || this.active) &&
      !s.supplyModal &&
      !s.invOpen
    );
  }
  open() {
    if (!this.d || this.active || !this.c.g.play?.paused || !this.eligible())
      return false;
    this.active = true;
    this.person = null;
    this.confirm = "";
    const g = this.c.g;
    g.cancelHeld();
    g.input.endStep();
    g.play.gesture?.reset();
    g.controls.sampler.requireRelease(g.controls.pad());
    g.mouse.down = g.mouse.clicked = false;
    this.d.showModal ? this.d.showModal() : this.d.setAttribute("open", "");
    this.draw();
    this.focusFirst();
    return true;
  }
  close() {
    if (!this.active) return;
    this.active = false;
    this.person = null;
    this.confirm = "";
    this.body?.replaceChildren();
    this.d?.close?.();
    this.d?.removeAttribute("open");
    const g = this.c.g;
    g.canvas?.focus?.({ preventScroll: true });
    g.input.endStep();
  }
  /** Un piloto desaparece de la radio: la ficha abierta vuelve a la lista. */
  prune() {
    if (!this.active || !this.person) return;
    if (!this.list.total) return;
    const here = [...this.list.here, ...this.list.away, ...this.list.quiet];
    if (!here.some((p) => p.by === this.person.by)) this.person = null;
  }
  draw() {
    if (!this.active || !this.d) return;
    const T = (a, b) => this.t(a, b),
      L = this.list,
      d = this.d,
      focus = document.activeElement?.dataset?.active,
      old = d.querySelector(".ad-body")?.scrollTop || 0;
    d.replaceChildren();
    d.lang = this.c.g.i18n.language;
    const head = el("header", "ad-head"),
      title = el("div"),
      close = el("button", "", T("Volver a pausa", "Back to pause"));
    close.type = "button";
    close.dataset.active = "close";
    close.onclick = () => this.close();
    title.append(
      el("small", "ad-code", "VOYAGER  /  " + T("PAUSA", "PAUSE")),
      el("h2", "", this.person ? this.person.name : T("Jugadores activos", "Active pilots")),
    );
    head.append(title, close);
    const body = el("div", "ad-body");
    this.body = body;
    if (this.person) this.personView(body);
    else this.listView(body, L);
    const foot = el("p", "ad-foot");
    foot.setAttribute("role", "status");
    foot.textContent = this.person
      ? T(
          "El hilo va en claro por el canal del juego: lo puede leer quien lleve el mensajero.",
          "The thread travels in the clear over the game channel: anyone carrying the messenger can read it.",
        )
      : T(
          "Sólo aparece quien tiene señal reciente del adjunto. No es un historial.",
          "Only pilots with a recent signal from this attachment appear. This is not a log.",
        );
    d.append(head, body, foot);
    body.scrollTop = old;
    d.oncancel = (e) => {
      e.preventDefault();
      this.close();
    };
    d.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      } else if (e.key === "Enter" && e.repeat) e.preventDefault();
    };
    d.onkeyup = (e) => e.stopPropagation();
    if (focus) {
      const again = [...d.querySelectorAll("button")].find(
        (b) => b.dataset.active === focus,
      );
      again?.focus({ preventScroll: true });
    }
  }
  listView(body, L) {
    const T = (a, b) => this.t(a, b);
    const total = L.total;
    body.append(
      el(
        "p",
        "ad-lead",
        total
          ? T(
              `${total} piloto(s) con señal en este adjunto.`,
              `${total} pilot(s) with a signal in this attachment.`,
            )
          : T(
              "Nadie más está dando señal ahora mismo. Puedes seguir jugando: la lista se actualiza sola.",
              "Nobody else is sending a signal right now. Keep playing: this list updates itself.",
            ),
      ),
    );
    const groups = [
      [T("Aquí ahora", "Here now"), L.here, PRESENCE.HERE],
      [T("En pausa", "Paused"), L.away, PRESENCE.AWAY],
      [T("Sin señal", "No signal"), L.quiet, PRESENCE.LOST],
    ];
    const box = this.c.personal?.box;
    for (const [name, rows] of groups) {
      if (!rows.length) continue;
      const sec = el("section", "ad-group"),
        list = el("ul", "ad-rows");
      sec.append(el("h3", "", name + "  ·  " + rows.length));
      for (const p of rows) list.append(this.row(p, box));
      sec.append(list);
      body.append(sec);
    }
  }
  row(p, box) {
    const T = (a, b) => this.t(a, b),
      info = personalState(box, p.by),
      li = el("li", "ad-item"),
      b = el("button", "ad-row"),
      copy = el("span", "ad-copy"),
      state = el("small", "ad-state"),
      dots = el("span", "ad-dots");
    b.type = "button";
    b.dataset.active = "pilot";
    b.dataset.by = p.by;
    dots.setAttribute("aria-hidden", "true");
    dots.textContent =
      p.state === PRESENCE.HERE ? "●●●" : p.state === PRESENCE.AWAY ? "●●○" : "●○○";
    state.textContent =
      presenceLabel(p.state, this.en()) +
      (p.talk ? " · " + T("chateando", "chatting") : "") +
      "  ·  " +
      personalLabel(info, this.en());
    copy.append(el("strong", "", p.name), state);
    b.append(dots, copy);
    if (info.unread) {
      const n = el("span", "ad-badge", String(info.unread));
      n.setAttribute("aria-label", T("sin leer", "unread"));
      b.append(n);
    }
    b.onclick = () => this.openPerson(p.by);
    li.append(b);
    // 1.6.5 · La puerta única: escribir se hace aquí, no en otra bandeja.
    if (canMessage(info)) {
      const w = el(
        "button",
        "ad-write",
        info.unread ? T("Leer", "Read") : T("Escribir", "Write"),
      );
      w.type = "button";
      w.dataset.active = "write";
      w.dataset.by = p.by;
      w.setAttribute(
        "aria-description",
        T(
          "Abre el hilo de " + p.name + " con el cuadro de texto listo.",
          "Opens the thread with " + p.name + ", text box ready.",
        ),
      );
      w.onclick = () => this.toThread(p.by);
      li.append(w);
    }
    return li;
  }
  openPerson(by) {
    const p = [...this.list.here, ...this.list.away, ...this.list.quiet].find(
      (x) => x.by === by,
    );
    if (!p) return;
    this.person = p;
    this.confirm = "";
    this.draw();
    this.focusFirst();
  }
  personView(body) {
    const T = (a, b) => this.t(a, b),
      p = this.person,
      info = personalState(this.c.personal?.box, p.by);
    const back = el("button", "", T("Lista", "List"));
    back.type = "button";
    back.dataset.active = "back";
    back.onclick = () => {
      this.person = null;
      this.confirm = "";
      this.draw();
      this.focusFirst();
    };
    body.append(
      el(
        "p",
        "ad-kicker",
        T("PILOTO DE ESTA EXPEDICIÓN", "PILOT IN THIS EXPEDITION"),
      ),
      el(
        "p",
        "ad-lead",
        presenceLabel(p.state, this.en()) +
          (p.talk ? " · " + T("chateando", "chatting") : ""),
      ),
    );
    const card = el("section", "ad-card");
    card.append(
      el("strong", "", personalLabel(info, this.en())),
      el(
        "p",
        "",
        info.kind === "blocked"
          ? T(
              "No admitirás mensajes suyos mientras siga bloqueado. El grupo no cambia.",
              "You will not take messages from this pilot while they stay blocked. Group chat is unchanged.",
            )
          : info.kind === "open"
            ? T(
                "El hilo sigue abierto. Va en claro: no está cifrado.",
                "The thread is open. It travels in the clear: it is not encrypted.",
              )
            : T(
                "Todavía no hay hilo. «Escribir» lo abre y el primer mensaje ya le llega.",
                "No thread yet. Write opens it and your first message reaches them.",
              ),
      ),
    );
    const actions = el("div", "ad-actions");
    if (canMessage(info)) {
      const go = el(
        "button",
        "ad-primary",
        T("Escribir", "Write"),
      );
      go.type = "button";
      go.dataset.active = "write";
      go.onclick = () => this.toThread(p.by);
      actions.append(go);
    }
    // 1.6.5 · Un piloto bloqueado se desbloquea desde su ficha: la lista no
    // ofrece escribirle, pero la ficha no puede ser un callejón sin salida.
    if (info.kind === "blocked" && info.key) {
      const un = el("button", "", T("Desbloquear", "Unblock"));
      un.type = "button";
      un.dataset.active = "unblock";
      un.onclick = () => {
        void this.c.personal?.box?.act("unblock", info.key).then(() => this.draw());
      };
      actions.append(un);
    }
    if (this.canMap(p)) {
      const map = el("button", "", T("Ver en el mapa", "Show on map"));
      map.type = "button";
      map.dataset.active = "map";
      map.onclick = () => this.toMap();
      actions.append(map);
    }
    actions.append(back);
    body.append(card, actions);
  }
  /** «Ver en el mapa» sólo cuando la señal ya está en este sistema. */
  canMap(p = this.person) {
    const s = this.c.g.play;
    return !!(p && !p.transit && s && p.star === s.starId);
  }
  /** 1.6.5 · Abre el hilo de esa pareja con el cuadro de texto listo. */
  toThread(by) {
    const desk = this.c.chatDesk,
      p = [...this.list.here, ...this.list.away, ...this.list.quiet].find(
        (x) => x.by === by,
      ) || this.person;
    if (!p || !desk) return;
    const info = personalState(this.c.personal?.box, p.by);
    if (info.kind === "blocked") return;
    this.close();
    if (!desk.open()) return;
    desk.openThread({ by: p.by, name: p.name, key: info.key });
  }
  toMap() {
    const p = this.person,
      s = this.c.g.play;
    if (!p || !this.canMap(p)) return;
    this.close();
    // Cerrar la pausa y centrar la carta: no se mueve a nadie ni se viaja.
    if (s.paused) s.paused = false;
    s.focusPilot(p);
  }
  focusFirst() {
    const b = this.d?.querySelector(
      "button.ad-primary, button.ad-row, button[data-active=back], button[data-active=close]",
    );
    b?.focus({ preventScroll: true });
  }
  /** Mando: mismo comportamiento que los demás diálogos nativos del juego. */
  pad(c) {
    if (!this.active) return;
    if (c.padBack()) {
      if (this.person) {
        this.person = null;
        this.confirm = "";
        this.draw();
        this.focusFirst();
      } else this.close();
      return;
    }
    const all = [...this.d.querySelectorAll("button:not(:disabled)")].filter(
      (x) => x.getClientRects().length,
    );
    if (!all.length) return;
    let i = all.indexOf(document.activeElement);
    if (c.nav) {
      const back = c.nav === "up" || c.nav === "left";
      i = (Math.max(0, i) + (back ? all.length - 1 : 1)) % all.length;
      all[i].focus({ preventScroll: true });
    }
    if (c.padEdge(0)) all[Math.max(0, i)]?.click();
  }
  /** Repintado desde el bucle: la radio cambia sin que el jugador toque nada. */
  tick() {
    if (!this.active) return;
    // Con la conexión caída el panel de pausa no se toca: el botón que el
    // jugador está pulsando no puede desaparecer bajo el dedo.
    if (!this.c.g.worldVisible) return;
    const box = this.c.personal?.box;
    const sig = [
      this.person?.by || "",
      box?.rev,
      box?.state,
      this.list.here.map((p) => p.by + ":" + p.name + ":" + p.talk).join(","),
      this.list.away.map((p) => p.by).join(","),
      this.list.quiet.map((p) => p.by + ":" + p.state).join(","),
    ].join("|");
    if (sig === this.sig) return;
    this.sig = sig;
    if (this.person) this.prune();
    this.draw();
  }
}
