/** Panel «Continuar aquí»: relevo entre aparatos de la misma cuenta.
 *
 * No es un segundo control: el aparato que pilota tiene que confirmar que deja
 * de hacerlo. Mientras no llegue esa confirmación, este panel no toca la
 * partida y ofrece el camino manual (exportar/importar) sin descartar nada.
 */

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export class HandoffDesk {
  constructor(c) {
    this.c = c;
    this.active = false;
    this.confirm = false;
    this.d = globalThis.document?.getElementById?.("handoffDesk") || null;
  }
  get h() {
    return this.c.handoff;
  }
  en() {
    return this.c.g.i18n.language === "en";
  }
  t(es, en) {
    return this.en() ? en : es;
  }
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
      !this.c.chatDesk?.active &&
      !g.crew?.activeDesk?.active &&
      !s.supplyModal &&
      !s.invOpen
    );
  }
  open() {
    if (!this.d || this.active || !this.c.g.play?.paused || !this.eligible()) return false;
    this.active = true;
    this.confirm = false;
    const g = this.c.g;
    g.cancelHeld();
    g.input.endStep();
    g.play.gesture?.reset();
    g.controls.sampler.requireRelease(g.controls.pad());
    g.mouse.down = g.mouse.clicked = false;
    this.h.load();
    this.d.showModal ? this.d.showModal() : this.d.setAttribute("open", "");
    this.draw();
    this.focusFirst();
    return true;
  }
  close() {
    if (!this.active) return;
    this.active = false;
    this.body?.replaceChildren();
    this.d?.close?.();
    this.d?.removeAttribute("open");
    this.c.g.canvas?.focus?.({ preventScroll: true });
    this.c.g.input.endStep();
  }
  draw() {
    if (!this.active || !this.d) return;
    const T = (a, b) => this.t(a, b),
      h = this.h,
      d = this.d,
      box = h.snapshot();
    d.replaceChildren();
    d.lang = this.c.g.i18n.language;
    const head = el("header", "hd-head"),
      title = el("div"),
      close = el("button", "", T("Volver a pausa", "Back to pause"));
    close.type = "button";
    close.dataset.handoff = "close";
    close.onclick = () => this.close();
    title.append(
      el("small", "hd-code", "VOYAGER  /  " + T("RELEVO", "HANDOFF")),
      el("h2", "", T("Continuar en este aparato", "Continue on this device")),
    );
    head.append(title, close);
    const body = el("div", "hd-body"),
      foot = el("p", "hd-foot");
    this.body = body;
    const state = box.state;
    if (state === "waiting") {
      body.append(
        el(
          "p",
          "hd-lead",
          T(
            "Petición enviada. El otro aparato tiene que confirmar que deja de pilotar. Mientras tanto, aquí no se ha cambiado nada.",
            "Request sent. The other device must confirm it stops piloting. Nothing has changed here meanwhile.",
          ),
        ),
        el(
          "p",
          "hd-note",
          T(
            "Si no hay respuesta (cerrado, sin red o sin mensajero), el relevo no se concede: al volver a jugar seguirás donde estabas.",
            "If there is no answer (closed, offline or no messenger), the handoff is not granted: playing again resumes where you were.",
          ),
        ),
      );
      const cancel = el("button", "", T("Cancelar petición", "Cancel request"));
      cancel.type = "button";
      cancel.dataset.handoff = "cancel";
      cancel.onclick = () => {
        h.cancel();
        this.draw();
        this.focusFirst();
      };
      body.append(cancel);
    } else if (state === "confirmed") {
      body.append(
        el(
          "p",
          "hd-lead",
          T(
            "El otro aparato ha confirmado: ya no pilota y ha enviado su avance.",
            "The other device has confirmed: it is no longer piloting and has sent its progress.",
          ),
        ),
        el(
          "p",
          "hd-note",
          T(
            "Al continuar se restaura exactamente ese avance: posición, nave, EVA, recursos y mejoras. Personal sigue siendo el de este aparato.",
            "Continuing restores exactly that progress: position, ship, EVA, resources and upgrades. Personal stays with this device.",
          ),
        ),
      );
      const go = el("button", "hd-primary", T("Continuar aquí", "Continue here"));
      go.type = "button";
      go.dataset.handoff = "take";
      go.onclick = () => {
        if (!h.take()) return;
        this.close();
      };
      const drop = el("button", "", T("Descartar el avance recibido", "Discard received progress"));
      drop.type = "button";
      drop.dataset.handoff = "drop";
      drop.onclick = () => {
        h.cancel();
        h.state = "idle";
        h.record = null;
        h.save();
        this.draw();
        this.focusFirst();
      };
      body.append(go, drop);
      foot.textContent = T(
        "Un solo piloto: el otro aparato ya no puede seguir jugando esta expedición.",
        "One pilot only: the other device can no longer keep playing this expedition.",
      );
    } else if (state === "yielded") {
      body.append(
        el(
          "p",
          "hd-lead",
          T(
            "Este aparato ha cedido el mando. El progreso local queda guardado y a la vista; no se ha borrado nada.",
            "This device has handed over control. Local progress is saved and visible; nothing was deleted.",
          ),
        ),
      );
      const back = el("button", "hd-primary", T("Mi partida está aquí", "My progress is here"));
      back.type = "button";
      back.dataset.handoff = "resume";
      back.onclick = () => {
        h.state = "idle";
        h.token = "";
        h.save();
        this.close();
      };
      body.append(back);
    } else if (state === "blocked") {
      body.append(
        el(
          "p",
          "hd-lead",
          T(
            box.note === "size"
              ? "El avance no cabe en un mensaje del mensajero, así que no se ha concedido el relevo."
              : "El relevo no llegó a enviarse. No se ha perdido nada.",
            box.note === "size"
              ? "The progress does not fit in one messenger message, so the handoff was not granted."
              : "The handoff could not be sent. Nothing has been lost.",
          ),
        ),
        el(
          "p",
          "hd-note",
          T(
            "Alternativa sin mensajero: Exportar partidas en este aparato y Importar partidas en el otro. No se suman dos avances: se elige una copia.",
            "Alternative without the messenger: Export saves on this device and Import saves on the other. Two progress lines are never added: you choose one copy.",
          ),
        ),
      );
      const cancel = el("button", "", T("Volver", "Back"));
      cancel.type = "button";
      cancel.dataset.handoff = "cancel";
      cancel.onclick = () => {
        h.cancel();
        this.draw();
        this.focusFirst();
      };
      body.append(cancel);
    } else if (this.confirm) {
      body.append(
        el(
          "p",
          "hd-lead",
          T(
            "¿Pedir el mando a tu otro aparato? Si no contesta, no habrá un segundo control y esta partida sigue igual.",
            "Request control from your other device? If it does not answer, there will be no second control and this game stays as it is.",
          ),
        ),
      );
      const yes = el("button", "hd-primary", T("Pedir el relevo", "Request handoff"));
      yes.type = "button";
      yes.dataset.handoff = "send";
      yes.onclick = () => {
        this.confirm = false;
        h.ask();
        this.draw();
        this.focusFirst();
      };
      const no = el("button", "", T("Cancelar", "Cancel"));
      no.type = "button";
      no.dataset.handoff = "close";
      no.onclick = () => this.close();
      body.append(yes, no);
    } else {
      body.append(
        el(
          "p",
          "hd-lead",
          T(
            "Un piloto, un aparato a la vez. Este avance está guardado en este aparato; el relevo pide permiso, no copia a ciegas.",
            "One pilot, one device at a time. This progress is saved on this device; the handoff asks permission instead of copying blindly.",
          ),
        ),
        el("p", "hd-note", T("Expedición: ", "Expedition: ") + (this.c.active?.seed ?? "")),
      );
      const ask = el("button", "hd-primary", T("Continuar aquí", "Continue here"));
      ask.type = "button";
      ask.dataset.handoff = "ask";
      ask.onclick = () => {
        this.confirm = true;
        this.draw();
        this.focusFirst();
      };
      body.append(ask);
    }
    if (!foot.textContent)
      foot.textContent = T(
        "Este panel no envía texto al grupo ni transfiere los mensajes privados.",
        "This panel never posts to the group and never transfers private messages.",
      );
    body.append(foot);
    d.append(head, body);
    d.oncancel = (e) => {
      e.preventDefault();
      this.close();
    };
    d.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      } else if (e.repeat && e.key === "Enter") e.preventDefault();
    };
    d.onkeyup = (e) => e.stopPropagation();
  }
  focusFirst() {
    this.d?.querySelector("button.hd-primary, button[data-handoff=close]")?.focus({
      preventScroll: true,
    });
  }
  refresh() {
    if (this.active) this.draw();
  }
  pad(c) {
    if (!this.active) return;
    if (c.padBack()) {
      this.close();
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
}
