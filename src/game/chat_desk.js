/** Radio de texto de la expedición. El DOM sólo contiene texto de usuario en
 * textContent/value; las notificaciones de presencia jamás son mensajes. */
const elem = (tag, cls, s) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (s != null) e.textContent = s;
  return e;
};
const copy = {
  join: [" se ha conectado", " has connected"],
  leave: [" se ha desconectado", " has disconnected"],
  lost: [" ha perdido el enlace", " lost the live link"],
  back: [" ha recuperado el enlace", " regained the live link"],
  talk: [" está chateando", " is chatting"],
};
const keyboard = [
  "ABCDEFGHIJ",
  "KLMNÑOPQRS",
  "TUVWXYZÁÉÍ",
  "ÓÚÜ0123456",
  "789.,¿?¡!-",
];
export class ChatDesk {
  constructor(c) {
    this.c = c;
    this.active = false;
    this.notes = [];
    this.draft = "";
    this.sig = "";
    this.listRev = -1;
    const get = (id) => globalThis.document?.getElementById?.(id);
    this.d = get("wireDesk");
    if (!this.d) return;
    this.n = {};
    for (const k of [
      "Notice",
      "Title",
      "Head",
      "Close",
      "Link",
      "Talk",
      "Scroll",
      "Earlier",
      "Messages",
      "Compose",
      "Send",
      "Pilot",
      "Foot",
      "Keys",
      "KeyHint",
      "Toast",
      "PanelToast",
    ])
      this.n[k] = get("wire" + k);
    const n = this.n;
    n.Close.onclick = () => this.close();
    n.Send.onclick = () => this.submit();
    n.Earlier.onclick = () => {
      this.limit += 50;
      this.renderList(true);
    };
    this.d.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.close();
    });
    this.d.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      } else if (e.key === "Enter" && !e.shiftKey && e.target === n.Compose) {
        e.preventDefault();
        this.submit();
      }
    });
    this.d.addEventListener("keyup", (e) => e.stopPropagation());
    n.Compose.oninput = () => {
      this.error = "";
      this.sendState();
    };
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
      !g.bearingPanel &&
      !s.supplyModal &&
      !s.invOpen
    );
  }
  transition() {
    const g = this.c.g;
    g.cancelHeld();
    g.input.endStep();
    g.play.gesture?.reset();
    g.controls.sampler.requireRelease(g.controls.pad());
    g.mouse.down = g.mouse.clicked = false;
  }
  reset() {
    this.close();
    this.notes = [];
    this.draft = "";
    this.sig = "";
    if (this.n) {
      this.n.Toast.hidden = true;
      this.n.PanelToast.hidden = true;
    }
  }
  open() {
    if (!this.d || !this.c.g.play?.paused || this.active || !this.eligible() || !this.c.chat.book)
      return false;
    this.active = true;
    this.limit = 50;
    this.vkeys = false;
    this.listRev = -1;
    this.error = "";
    this.transition();
    this.c.chat.book.read();
    this.n.Compose.value = this.draft;
    this.n.Keys.hidden = this.n.KeyHint.hidden = true;
    this.d.showModal ? this.d.showModal() : this.d.setAttribute("open", "");
    this.refresh(true);
    this.n.Scroll.scrollTop = this.n.Scroll.scrollHeight;
    if (this.c.g.controls.usingPad) this.n.Close.focus();
    else if (this.c.g.touchDetected) this.n.Close.focus();
    else this.n.Compose.focus();
    this.signal();
    return true;
  }
  close() {
    if (!this.active) return;
    this.draft = this.n.Compose.value;
    this.active = false;
    this.vkeys = false;
    this.d.close?.();
    this.d.removeAttribute("open");
    this.transition();
    this.c.g.canvas.focus({ preventScroll: true });
    this.sig = "";
    this.signal();
    this.refresh();
  }
  signal() {
    const r = this.c.radio;
    if (r?.ch && this.c.g.worldVisible) {
      r.last = -Infinity;
      r.tickScene(this.c.g.play);
    }
  }
  submit() {
    if (!this.active) return;
    const n = this.n,
      err = this.c.chat.send(n.Compose.value);
    this.error = err;
    if (!err) {
      n.Compose.value = "";
      this.draft = "";
      this.limit = Math.max(50, this.limit);
      this.renderList(true);
      n.Scroll.scrollTop = n.Scroll.scrollHeight;
    }
    this.sendState();
  }
  sendState() {
    const n = this.n;
    if (!n || !this.active) return;
    n.Send.disabled = !n.Compose.value.trim();
    const p = this.c.chat,
      b = p.book,
      issue = this.error;
    n.Notice.textContent =
      issue === "size"
        ? this.t(
            "Mensaje demasiado largo para el mensajero. Acórtalo antes de enviarlo.",
            "Too long for the messenger. Shorten the message before sending.",
          )
        : issue === "store"
          ? this.t(
              "Sin espacio para guardar el envío. El texto sigue aquí.",
              "Could not save the outgoing message. Your text is still here.",
            )
          : b.loadIssue || b.dirty.size
            ? this.t(
                "No se ha podido guardar todo en este dispositivo.",
                "Not everything could be saved on this device.",
              )
            : b.pending.size
              ? this.t(
                  `${b.pending.size} pendiente(s) de anotar · reintento automático`,
                  `${b.pending.size} awaiting log · automatic retry`,
                )
              : this.t(
                  "Anotado no significa leído por los demás.",
                  "Logged does not mean read by other pilots.",
                );
  }
  renderList(force = false) {
    const b = this.c.chat.book,
      n = this.n;
    if (!this.active || !b || (!force && this.listRev === b.rev)) return;
    const sc = n.Scroll,
      gap = sc.scrollHeight - sc.clientHeight - sc.scrollTop,
      old = sc.scrollHeight,
      rows = b.list(),
      tail = rows.slice(-this.limit),
      frag = document.createDocumentFragment();
    if (!rows.length) {
      const blank = elem("div", "wr-empty");
      blank.append(
        elem("strong", "", this.t("Canal abierto", "Channel open")),
        elem(
          "span",
          "",
          this.t(
            "Aún no hay mensajes. Saluda a la expedición.",
            "No messages yet. Say hello to the expedition.",
          ),
        ),
      );
      frag.append(blank);
    }
    for (const e of tail) {
      const own = e.m.by === this.c.by,
        row = elem("article", "wr-row" + (own ? " mine" : "")),
        head = elem("div", "wr-meta"),
        who = elem("bdi", "", e.m.name);
      head.append(who);
      if (own)
        head.append(
          elem(
            "span",
            e.out ? "waiting" : "",
            e.out
              ? this.t("Pendiente", "Pending")
              : this.t("Anotado", "Logged"),
          ),
        );
      const text = elem("p", "", e.m.text);
      text.dir = "auto";
      row.dataset.mid = e.m.id;
      row.append(head, text);
      frag.append(row);
    }
    n.Messages.replaceChildren(frag);
    n.Earlier.hidden = rows.length <= this.limit;
    n.Earlier.textContent = this.t(
      "Ver mensajes anteriores",
      "Show earlier messages",
    );
    if (gap < 16 || this.listRev === -1) sc.scrollTop = sc.scrollHeight;
    else if (sc.scrollHeight > old && force)
      sc.scrollTop += sc.scrollHeight - old;
    this.listRev = b.rev;
  }
  refresh(force = false) {
    if (!this.n) return;
    const c = this.c,
      b = c.chat.book,
      n = this.n,
      live = c.radio?.ch,
      show = this.eligible(),
      r = c.radio?.watch;
    const sig = [
      this.active,
      show,
      !!live,
      b?.rev,
      b?.dirty.size,
      b?.loadIssue,
      r?.rev,
      this.en(),
      c.name,
    ].join("|");
    if (!force && sig === this.sig) return;
    this.sig = sig;
    if (!this.active || !b) return;
    n.Title.textContent = this.t("Chat de la expedición", "Expedition chat");
    n.Head.textContent = this.t(
      "VOYAGER  /  COMUNICACIONES",
      "VOYAGER  /  COMMUNICATIONS",
    );
    n.Close.textContent = this.t("Volver a pausa", "Back to pause");
    n.Link.textContent = live
      ? this.t("Directo disponible", "Live link available")
      : this.t(
          "Sin directo · chat por historial",
          "No live link · text via history",
        );
    const names = (live ? r?.talking() || [] : []).map(
      (p) => p.name + copy.talk[this.en() ? 1 : 0],
    );
    n.Talk.hidden = !names.length;
    n.Talk.textContent = names.join("  ·  ");
    n.Pilot.textContent =
      c.name + " · " + this.t("piloto en pausa", "pilot paused");
    n.Compose.placeholder = this.t("Escribe al grupo…", "Message the group…");
    n.Compose.setAttribute("aria-label", n.Compose.placeholder);
    n.Send.textContent = this.t("Enviar", "Send");
    n.Foot.textContent = this.t("Solo esta expedición", "This expedition only");
    this.renderList(force);
    this.sendState();
  }
  notice(type, name, by = name) {
    if (!this.n || !this.c.active || !this.c.g.worldVisible) return;
    const now = performance.now();
    this.notes = this.notes.filter(
      (z) => z.until > now && !(z.by === by && z.type === type),
    );
    this.notes.push({ type, name, by, until: now + 4200 });
    if (this.notes.length > 2) this.notes.shift();
    this.showNotes(now);
  }
  clearNotes() {
    this.notes = [];
    this.shown = null;
    if (this.n) this.n.Toast.hidden = this.n.PanelToast.hidden = true;
    if (this.n) this.n.Head.hidden = false;
  }
  showNotes(t) {
    if (!this.n) return;
    while (this.notes.length && this.notes[0].until <= t) this.notes.shift();
    const lines = this.notes
        .map((x) => x.name + copy[x.type][this.en() ? 1 : 0])
        .join("\n"),
      target = this.active ? this.n.PanelToast : this.n.Toast,
      key = Number(this.active) + lines;
    if (this.shown === key) return;
    this.shown = key;
    this.n.Toast.hidden = this.n.PanelToast.hidden = true;
    this.n.Head.hidden = !!(this.active && lines);
    if (lines) {
      target.textContent = this.active ? lines.split("\n").at(-1) : lines;
      target.hidden = false;
    }
  }
  tick() {
    if (this.active && this.c.chat.book?.unseen.size) this.c.chat.book.read();
    this.refresh();
    this.showNotes(performance.now());
  }
  showKeys() {
    this.vkeys = true;
    this.draftKey = 0;
    this.lower = true;
    this.n.Keys.hidden = this.n.KeyHint.hidden = false;
    this.n.KeyHint.textContent = this.t(
      "A: letra · X: espacio · Y: borrar · LB: mayúsculas · Start: enviar · B: volver",
      "A: letter · X: space · Y: delete · LB: case · Start: send · B: back",
    );
    this.paintKeys();
  }
  paintKeys() {
    const k = this.n.Keys;
    k.replaceChildren();
    for (const [i, char] of [...keyboard.join("")].entries()) {
      const b = elem("button", "", this.lower ? char.toLowerCase() : char);
      b.type = "button";
      b.tabIndex = -1;
      b.onclick = () => {
        this.draftKey = i;
        this.addChar(b.textContent);
        this.paintKeys();
      };
      k.append(b);
    }
    k.children[this.draftKey]?.focus({ preventScroll: true });
  }
  addChar(text) {
    this.n.Compose.value += text;
    this.error = "";
    this.sendState();
  }
  pad(c) {
    if (this.vkeys) {
      if (c.padBack()) {
        this.vkeys = false;
        this.n.Keys.hidden = this.n.KeyHint.hidden = true;
        this.n.Compose.focus();
        return;
      }
      if (c.nav) {
        const n = keyboard.join("").length;
        this.draftKey =
          (this.draftKey +
            { up: -10, down: 10, right: 1, left: -1 }[c.nav] +
            n) %
          n;
        this.n.Keys.children[this.draftKey].focus({ preventScroll: true });
      }
      if (c.padEdge(0))
        this.addChar(this.n.Keys.children[this.draftKey].textContent);
      if (c.padEdge(2)) this.addChar(" ");
      if (c.padEdge(3)) {
        this.n.Compose.value = Array.from(this.n.Compose.value)
          .slice(0, -1)
          .join("");
        this.sendState();
      }
      if (c.padEdge(4)) {
        this.lower = !this.lower;
        this.paintKeys();
      }
      if (c.padEdge(9) && !this.n.Send.disabled) this.submit();
      return;
    }
    if (c.padBack()) {
      this.close();
      return;
    }
    const opts = [
        this.n.Close,
        ...(this.n.Earlier.hidden ? [] : [this.n.Earlier]),
        this.n.Compose,
        ...(this.n.Send.disabled ? [] : [this.n.Send]),
      ],
      cur = document.activeElement;
    if (c.nav)
      opts[
        (opts.indexOf(cur) +
          (["left", "up"].includes(c.nav) ? -1 : 1) +
          opts.length) %
          opts.length
      ]?.focus();
    if (c.padEdge(0)) {
      if (document.activeElement === this.n.Compose) this.showKeys();
      else document.activeElement?.click();
    }
    if (c.padEdge(4))
      this.n.Scroll.scrollTop -= this.n.Scroll.clientHeight * 0.72;
    if (c.padEdge(5))
      this.n.Scroll.scrollTop += this.n.Scroll.clientHeight * 0.72;
  }
}
