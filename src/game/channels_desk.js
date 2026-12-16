import { ChatDesk } from "./chat_desk.js";
import { CARD, placeCard, placeEvent, cardState, cardLabel, validCard } from "./place_card.js";
import { PRIVATE_CARD, peerTag } from "./private_journal.js";
import { foeLabel } from "./foe_log.js";
import { relationLabel, friendText } from "./relation_log.js";
import { handLabel } from "./hand_trade.js";
import { ITEMS as ITEM_NAMES } from "./inventory.js";
import { factionReason } from "./faction_log.js";
const el = (t, cls, text) => {
  const e = document.createElement(t);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
function button(action, label, f, cls = "") {
  const b = el("button", cls, label);
  b.type = "button";
  b.dataset.personal = action;
  b.onclick = f;
  return b;
}
export class ChannelsDesk extends ChatDesk {
  constructor(c) {
    super(c);
    this.mode = "home";
    // 1.6.5 · `by` es la dirección de la pareja: con ella se estrena un hilo.
    this.person = { key: "", sid: "", by: "", name: "" };
    this.drafts = new Map();
    this.viewToken = 0;
    this.submitting = false;
    if (!this.n) return;
    const get = (s) => document.getElementById(s);
    this.nav = get("wireNav");
    this.body = get("wirePrivate");
    this.area = this.n.Compose.parentElement;
    this.nav.onclick = () => this.go("home");
  }
  get publicTalk() {
    return this.active && this.mode === "group";
  }
  get B() {
    return this.c.personal?.box;
  }
  open() {
    if (!this.d || !this.c.g.play?.paused || this.active || !this.eligible() || !this.c.chat.book)
      return false;
    this.active = true;
    this.mode = "home";
    this.error = "";
    this.sig = "";
    this.transition();
    this.d.showModal ? this.d.showModal() : this.d.setAttribute("open", "");
    this.refresh(true);
    this.body.querySelector("button")?.focus();
    return true;
  }
  keep() {
    if (this.mode === "group") this.draft = this.n.Compose.value;
    else if (this.mode === "thread" && this.person.sid && !this.area.hidden) {
      const k = this.person.key + "/" + this.person.sid,
        v = this.n.Compose.value;
      if (v) this.drafts.set(k, v);
      else this.drafts.delete(k);
    }
  }
  clearEntry() {
    this.n.Compose.value = "";
    this.error = "";
    this.submitting = false;
    this.confirm = "";
    this.viewToken++;
  }
  close() {
    if (!this.active) return;
    const was = this.publicTalk;
    this.keep();
    this.clearEntry();
    this.active = false;
    this.mode = "home";
    this.person = { key: "", sid: "", by: "", name: "" };
    this.body.replaceChildren();
    this.n.Messages.replaceChildren();
    this.d.close?.();
    this.d.removeAttribute("open");
    this.transition();
    this.c.g.canvas.focus({ preventScroll: true });
    if (was) this.signal();
    this.sig = "";
    this.refresh(true);
  }
  reset() {
    super.reset();
    this.drafts.clear();
    this.person = { key: "", sid: "", by: "", name: "" };
    this.mode = "home";
  }
  go(mode, key = "") {
    if (!this.active) return;
    const card = mode === "thread" ? this.B?.cards.get(key) : null;
    this.enter(mode, {
      key: card ? key : "",
      sid: "",
      by: card?.by || "",
      name: card?.name || "",
    });
  }
  /** 1.6.5 · Puerta única del mensaje privado: desde la lista de pilotos. */
  openThread({ by = "", name = "", key = "" } = {}) {
    if (!this.active || !by) return;
    this.enter("thread", { key, sid: "", by, name });
  }
  enter(mode, person) {
    const was = this.publicTalk;
    this.keep();
    this.clearEntry();
    this.mode = mode;
    this.person = person;
    this.limit = 50;
    this.sig = "";
    this.n.Messages.replaceChildren();
    this.body.replaceChildren();
    if (mode === "group") {
      this.n.Compose.value = this.draft;
      this.c.chat.book.read();
    }
    this.refresh(true);
    if (was !== this.publicTalk) this.signal();
    if (
      mode === "group" &&
      !this.c.g.controls.usingPad &&
      !this.c.g.touchDetected
    )
      this.n.Compose.focus();
    // Escribir a alguien es escribir: el cursor va al cuadro de texto.
    else if (mode === "thread" && !this.area.hidden)
      this.n.Compose.focus();
    else
      (
        this.body.querySelector("button:not(:disabled)") ||
        this.nav ||
        this.n.Close
      ).focus();
    this.n.Scroll.scrollTop = mode === "group" ? this.n.Scroll.scrollHeight : 0;
  }
  /** 1.6.5 · Hilo de la pareja: la tarjeta guardada o una recién estrenada.
   * Escribir desde la lista no necesita presentación previa: la dirección de
   * instalación basta y la tarjeta se guarda en el buzón al abrir el hilo. */
  peer(key, by, name) {
    const box = this.B,
      card = box?.cards.get(key);
    if (card) return card;
    const made = this.c.personal?.ensure?.(by, name);
    if (made) {
      this.person.key = made.key;
      return made.card;
    }
    return { type: PRIVATE_CARD, v: 1, room: box?.o.room, seed: box?.o.seed, by, name };
  }
  async action(op, arg) {
    if (this.submitting || this.mode !== "thread" || !this.active) return;
    const { key, sid } = this.person,
      box = this.B,
      t = this.viewToken;
    if (!box) return;
    this.submitting = true;
    this.confirm = "";
    this.error = "";
    this.refresh(true);
    const err = await box.act(op, key, sid, arg);
    // 1.6.5 · Si el mensaje no se pudo guardar, no se ha enviado: el cuadro
    // conserva el texto y no se marca como pendiente nada que no exista.
    if (!err && op === "say" && this.drafts.get(key + "/" + sid) === arg)
      this.drafts.delete(key + "/" + sid);
    if (t !== this.viewToken) return;
    this.submitting = false;
    this.error = err;
    if (!err && op === "say") {
      if (this.n.Compose.value === arg) {
        this.n.Compose.value = "";
        this.drafts.delete(key + "/" + sid);
      }
    }
    this.refresh(true);
    if (op === "say" && !err)
      this.n.Scroll.scrollTop = this.n.Scroll.scrollHeight;
  }
  submit() {
    if (this.publicTalk) return super.submit();
    if (
      this.active &&
      this.mode === "thread" &&
      !this.area.hidden &&
      !this.n.Send.disabled
    )
      void this.action("say", this.n.Compose.value);
  }
  sendState() {
    if (!this.n || !this.active) return;
    if (this.publicTalk) {
      super.sendState();
      return;
    }
    const n = this.n;
    n.Send.disabled =
      this.area.hidden || this.submitting || !n.Compose.value.trim();
    if (this.error) {
      const msg =
        this.error === "private-size"
          ? this.t(
              "Demasiado largo. Acorta el texto; sigue en el campo.",
              "Too long. Shorten the text; it is still in the field.",
            )
          : this.error === "private-state"
            ? this.t(
                "El contacto cambió. Revisa su estado antes de enviar.",
                "Contact has changed. Review its status before sending.",
              )
            : this.t(
                "No se guardó el envío. No se ha enviado al grupo.",
                "Could not save. Nothing was sent to the group.",
              );
      n.Notice.textContent = msg;
    }
  }
  /** 1.5.0 · «Enviar coordenadas»: manda el punto donde está el piloto, si lo
   * hay. En órbita, en el muelle o dentro de un puesto no hay punto que dar, y
   * se dice sin inventar uno. */
  placeButton() {
    const T = (a, b) => this.t(a, b);
    const b = button(
      "place",
      T("Enviar coordenadas", "Send coordinates"),
      () => void this.sharePlace(),
      "pm-primary",
    );
    b.disabled = this.submitting || !this.here();
    b.setAttribute(
      "aria-description",
      this.here()
        ? T(
            "Envía el punto donde estás, con hora.",
            "Sends the spot where you are, with a time.",
          )
        : T(
            "Sólo desde la superficie: sube o baja de Alondra.",
            "Surface only: leave or board Alondra first.",
          ),
    );
    return b;
  }
  /**
   * 1.6.6 · La solicitud de amistad **es un mensaje del hilo**: el puerto la
   * escribe al proponerla, y aquí se pinta como cualquier mensaje. Quien la
   * recibe ve en ella los dos botones, «Aceptar» y «Rechazar».
   */
  requestCard(r) {
    const T = (a, b) => this.t(a, b),
      e = r.e,
      row = el("article", "wr-row pm-friend" + (r.own ? " mine" : "")),
      head = el("div", "wr-meta"),
      name = r.own ? this.c.name : this.person.name || "EVA",
      text = el("p", "", friendText(!!r.own, e.act, this.c.g.i18n));
    text.dir = "auto";
    head.append(el("bdi", "", name));
    head.append(
      el(
        "span",
        "",
        e.act === "ask"
          ? T("Solicitud de amistad", "Friendship request")
          : e.act === "yes"
            ? T("Amistad aceptada", "Friendship accepted")
            : e.act === "no"
              ? T("Solicitud rechazada", "Request declined")
              : T("Solicitud retirada", "Request withdrawn"),
      ),
    );
    row.append(head, text);
    // Los dos botones sólo en la propuesta que te llega y sigue viva.
    if (!r.own && e.act === "ask") {
      const rel = this.friendState()?.rel,
        // Sólo la propuesta que sigue viva lleva botones: una vieja, ya
        // respondida o de una amistad rota, se lee pero no se pulsa.
        live = rel?.offer === "in" && e.clock === rel.at && !this.submitting,
        actions = el("div", "pm-actions"),
        yes = button("acceptFriend", T("Aceptar", "Accept"), () =>
          void this.friendAct("acceptFriend"), "pm-primary"),
        no = button("declineFriend", T("Rechazar", "Decline"), () =>
          void this.friendAct("declineFriend"));
      if (!live) {
        // Una solicitud ya respondida o caducada deja de ofrecer botones: no se
        // pulsa lo que no puede cambiar nada.
        actions.append(
          el(
            "span",
            "pm-note",
            T("Ya respondida.", "Already answered."),
          ),
        );
        row.append(actions);
        return row;
      }
      yes.setAttribute(
        "aria-description",
        T("Os hacéis amigos en el acto.", "You become friends right away."),
      );
      no.setAttribute(
        "aria-description",
        T(
          "Seguís en neutral; no se anuncia un reproche.",
          "You stay neutral; no reproach is announced.",
        ),
      );
      actions.append(yes, no);
      row.append(actions);
    }
    return row;
  }
  /** 1.5.1 · Relación con este contacto: se muestra siempre y se cambia aquí.
   * Sólo con un contacto verificado: una amistad no se propone por un canal que
   * todavía no está confirmado. La enemistad vive en su propio libro (1.5.5). */
  friendState() {
    const p = this.c.friends;
    if (!p || this.mode !== "thread") return null;
    const by = this.person.by;
    if (!by) return null;
    return { port: p, by, rel: p.of(by) };
  }
  /** 1.5.2 · Oferta de entrega con este contacto: aceptar o dejar pasar. La
   * distancia la comprueba quien recibe, no quien da. */
  tradeRow() {
    const port = this.c.hands,
      by = this.person.by,
      T = (a, b) => this.t(a, b);
    if (!port || this.mode !== "thread" || !by) return null;
    const st = port.state();
    if (!st.offer) return null;
    const o = st.offer;
    if (o.from !== by && o.to !== by) return null;
    const row = el("article", "wr-row pm-trade" + (o.mine ? " mine" : ""));
    row.append(
      el(
        "div",
        "pm-head",
        (o.mine ? T("Entregas: ", "You offer: ") : T("Te ofrece: ", "Offers you: ")) +
          handLabel(o, this.c.g.i18n, ITEM_NAMES),
      ),
    );
    const actions = el("div", "pm-actions");
    if (o.mine)
      actions.append(
        el("span", "pm-note", T("Esperando respuesta.", "Waiting for an answer.")),
      );
    else {
      const near = port.why(o.from);
      const take = button("tradeTake", T("Aceptar", "Accept"), () =>
        this.tradeAct("take"),
      );
      take.disabled = this.submitting || !!near;
      take.setAttribute(
        "aria-description",
        near
          ? T("Acércate a 5 bloques o menos.", "Get within 5 tiles.")
          : T("Se queda en tu mochila al aceptar.", "It goes into your pack."),
      );
      actions.append(
        take,
        button("tradePass", T("Dejar pasar", "Decline"), () => this.tradeAct("pass")),
      );
      if (near) actions.append(el("span", "pm-note", this.tradeWhy(near)));
    }
    row.append(actions);
    return row;
  }
  tradeWhy(why) {
    const en = this.c.g.i18n?.language === "en";
    return (
      {
        friend: en ? "Only between friends." : "Sólo entre amigos.",
        place: en ? "Same body, on foot." : "Mismo cuerpo y a pie.",
        far: en ? "Within 5 tiles." : "A 5 bloques o menos.",
        full: en ? "Your pack is full." : "No te cabe en la mochila.",
      }[why] || (en ? "Cannot hand over now." : "Ahora no se puede entregar.")
    );
  }
  async tradeAct(act) {
    const port = this.c.hands;
    if (!port || this.submitting) return;
    this.submitting = true;
    const err = port.respond(act);
    this.submitting = false;
    this.error = err;
    this.refresh(true);
  }
  /** La relación se lee arriba del menú, antes de cualquier botón: el estado no
   * es una acción. */
  friendLabel() {
    const st = this.friendState();
    if (!st) return null;
    const T = (a, b) => this.t(a, b),
      // 1.5.5 · La enemistad manda sobre la amistad: si son enemigos, eso es lo
      // que se lee, y no hay «amigos» debajo contradiciéndolo.
      foe = this.c.foes?.of(st.by) || null,
      label = foe?.foe
        ? foeLabel(foe, this.c.g.i18n).toLowerCase()
        : relationLabel(st.rel, this.c.g.i18n).toLowerCase();
    return el("span", "pm-rel", T("Relación: ", "Relationship: ") + label);
  }
  /** Línea de enemistad: sólo aparece si lo son, o si hay paz pendiente. */
  foeLine() {
    const st = this.friendState();
    if (!st) return null;
    const foe = this.c.foes?.of(st.by);
    if (!foe?.foe) return null;
    return el(
      "span",
      "pm-foe",
      this.t("Enemistad: ", "Feud: ") + foeLabel(foe, this.c.g.i18n).toLowerCase(),
    );
  }
  friendButtons() {
    const st = this.friendState();
    if (!st) return [];
    const out = [],
      // 1.5.5 · Con un enemigo no se propone amistad: lo que toca es la paz (o
      // nada). El botón de declarar sale de `relationActions` como uno más.
      foe = this.c.foes?.of(st.by) || null;
    if (foe?.foe) {
      const T = (a, b) => this.t(a, b);
      if (foe.why === "peace-in") {
        out.push(
          button("acceptPeace", T("Aceptar la paz", "Accept peace"), () => void this.friendAct("acceptPeace"), "pm-primary"),
          button("refusePeace", T("Seguir en guerra", "Stay at war"), () => void this.friendAct("refusePeace")),
        );
      } else if (foe.why === "peace-out") {
        out.push(
          button("cancelPeace", T("Paz propuesta", "Peace offered"), () => void this.friendAct("noop")),
        );
        out[out.length - 1].disabled = true;
      } else
        out.push(button("offerPeace", T("Proponer la paz", "Offer peace"), () => void this.friendAct("offerPeace")));
      for (const b of out) b.disabled = b.disabled || this.submitting;
      return out;
    }
    for (const a of st.port.actions(st.by)) {
      // 1.6.6 · Aceptar y rechazar viven en el mensaje de la solicitud, no en el
      // menú: una sola respuesta posible, en el mismo sitio donde se lee.
      if (a.act === "acceptFriend" || a.act === "declineFriend") continue;
      const b = button(
        a.act,
        a.label,
        () => void this.friendAct(a.act),
        a.act === "acceptFriend" ? "pm-primary" : "",
      );
      b.disabled = this.submitting;
      b.setAttribute("aria-description", a.hint);
      b.title = a.hint;
      out.push(b);
    }
    return out;
  }
  /** 1.5.3 · Facción vista desde el hilo: estado del contacto y, si soy su
   * capitán y es amigo, «Invitar a mi facción». Lo decide el puerto: aquí sólo
   * se pinta lo que dice `factionActions()`.
   */
  factionLine() {
    const fp = this.c.factions,
      by = this.person.by,
      T = (a, b) => this.t(a, b);
    if (!fp || this.mode !== "thread" || !by) return null;
    const st = fp.state();
    if (!st?.me) return null;
    const row = el("span", "pm-fac", fp.factionLine(by) || "");
    row.dir = "auto";
    if (st.me.captain) {
      const inside = st.members.some((m) => m.by === by);
      if (!inside) {
        // El motivo sale del puerto: si no se puede invitar, el botón se ve y se
        // explica, no se pulsa para descubrirlo.
        const no = fp.canInvite(by);
        const b = button("inviteFaction", T("Invitar a mi facción", "Invite to my faction"), () => {
          const why = fp.act("invite", by);
          if (!why) this.error = "";
          this.refresh(true);
        });
        b.disabled = !!no || this.submitting;
        b.setAttribute(
          "aria-description",
          no
            ? factionReason(no, this.c.g?.i18n)
            : T("Tiene que aceptar en Pausa → Facciones.", "They accept in Pause → Factions."),
        );
        return { row, button: b };
      }
    }
    return { row, button: null };
  }
  async friendAct(act) {
    const st = this.friendState();
    if (!st || this.submitting || act === "noop") return;
    this.submitting = true;
    this.refresh(true);
    // 1.5.5 · La paz la lleva el libro de enemistades; la amistad, el suyo.
    const foes = this.c.foes;
    let err = "";
    if (act === "offerPeace") err = foes ? foes.offerPeace(st.by) : "private-unavailable";
    else if (act === "acceptPeace") err = foes ? foes.answerPeace(st.by, true) : "private-unavailable";
    else if (act === "refusePeace") err = foes ? foes.answerPeace(st.by, false) : "private-unavailable";
    else err = st.port.act(act, st.by, st.rel.at);
    this.submitting = false;
    this.error = err && err.startsWith("foe-") ? this.foeWhy(err) : err;
    this.refresh(true);
  }
  /** Motivo de enemistad en el idioma del jugador. */
  foeWhy(code) {
    const en = this.c.g.i18n?.language === "en",
      table = {
        "foe-self": ["No puedes declararte enemigo de ti mismo.", "You cannot declare yourself an enemy."],
        "foe-target": ["Ya sois enemigos.", "You are already enemies."],
        "foe-state": ["Ahora mismo no hay nada que hacer con ese piloto.", "There is nothing to do with that pilot right now."],
        "foe-peace": ["Sólo se propone la paz a un enemigo.", "Peace can only be offered to an enemy."],
        "foe-pending": ["Ya hay una propuesta de paz esperando.", "A peace offer is already waiting."],
        "foe-private": ["Falta la identidad de instalación.", "The install identity is missing."],
        "foe-storage": ["No se pudo guardar en este aparato.", "It could not be saved on this device."],
        "foe-member": ["Es de tu facción: para eso está la expulsión.", "They are in your faction: use expulsion."],
        "foe-motion": ["Ya hay una moción abierta.", "A motion is already open."],
      }[code];
    return table ? table[en ? 1 : 0] : code;
  }
  here() {
    return !!placeCard(this.c.g.play) && this.mode === "thread";
  }
  async sharePlace() {
    if (this.submitting || this.mode !== "thread" || !this.active) return;
    const card = placeCard(this.c.g.play);
    if (!card) {
      this.error = "private-state";
      this.refresh(true);
      return;
    }
    await this.action("place", card);
  }
  /** Fila de coordenadas: la hora del envío manda; el botón «Ir» se apaga solo. */
  placeCard(r) {
    const T = (a, b) => this.t(a, b),
      e = r.e,
      card = {
        star: e.star,
        body: e.body,
        x: e.x,
        y: e.y,
        at: e.at,
        ...(e.text ? { text: e.text } : {}),
      },
      now = Math.round((this.c.g.play?.time || 0) * 1000),
      st = validCard(card) ? cardState(card, now) : { state: "stale", why: "bad" },
      row = el(
        "article",
        "wr-row pm-place" + (r.own ? " mine" : "") + (st.state === "stale" ? " stale" : ""),
      ),
      head = el("div", "pm-head", "⌖ " + cardLabel(card, this.c.g.i18n, now));
    head.dir = "auto";
    row.append(head);
    if (e.text) {
      const body = el("p", "pm-body", e.text);
      body.dir = "auto";
      row.append(body);
    }
    const actions = el("div", "pm-actions");
    if (!r.own && st.state === "fresh") {
      const go = button("go", T("Ir con la Alondra", "Fly Alondra there"), () =>
        this.flyTo(card),
      );
      go.disabled = this.submitting;
      go.setAttribute(
        "aria-description",
        T(
          "Centra ese cuerpo. El viaje lo pagas tú, con tu combustible.",
          "Centres that body. You pay for the trip with your own fuel.",
        ),
      );
      actions.append(go);
    } else if (!r.own) {
      actions.append(el("span", "pm-note", T("Caducada", "Expired")));
    }
    row.append(actions);
    return row;
  }
  /** Cierra el chat y usa el viaje normal: ni teletransporte ni coste regalado. */
  flyTo(card) {
    const g = this.c.g,
      s = g.play;
    if (!s) return;
    this.close();
    // El chat se abre desde Pausa: al cerrarse hay que devolver el mando al juego
    // antes de trazar el rumbo, o el aviso de «sube a órbita» no se vería.
    s.paused = false;
    s.useCard(card);
    g.canvas.focus?.({ preventScroll: true });
  }
  actionButton(op, label, arg, style = "") {
    const b = button(
      op,
      label,
      () => {
        if (op === "block" || op === "end-active") {
          this.confirm = op;
          this.refresh(true);
        } else void this.action(op, arg);
      },
      style,
    );
    b.disabled = this.submitting;
    return b;
  }
  tile(act, title, desc, count, fn, ix) {
    const b = button(act, "", fn, "pm-tile"),
      a = el("span", "pm-index", ix),
      txt = el("span", "pm-copy"),
      num = el("span", "pm-count", String(count));
    txt.append(el("strong", "", title), el("small", "", desc));
    num.setAttribute("aria-hidden", "true");
    b.append(a, txt, num);
    b.setAttribute("aria-label", `${title} · ${count}`);
    return b;
  }
  drawOther() {
    const box = this.B,
      n = this.n,
      T = (a, b) => this.t(a, b),
      f = document.createDocumentFragment(),
      mode = this.mode;
    let ph = "",
      canWrite = false;
    n.Pilot.textContent =
      this.c.name + " · " + T("piloto en pausa", "pilot paused");
    n.Talk.hidden = true;
    n.Earlier.hidden = true;
    n.Notice.textContent = "";
    n.Send.textContent = T("Enviar", "Send");
    n.Foot.textContent = T("Sólo esta expedición", "This expedition only");
    n.Head.textContent = T(
      "VOYAGER  /  COMUNICACIONES",
      "VOYAGER  /  COMMUNICATIONS",
    );
    n.Close.textContent = T("Volver a pausa", "Back to pause");
    const k = this.person.key,
      who =
        box?.cards.get(k) ||
        (this.person.by ? this.peer(k, this.person.by, this.person.name) : null),
      v = who && box?.view(this.person.key || peerTag(who)),
      s = v?.current;
    if (mode === "home") {
      n.Title.textContent = T("Comunicaciones", "Communications");
      n.Link.textContent = T("Selecciona un canal", "Select a channel");
      f.append(
        el(
          "p",
          "pm-kicker",
          T("CANALES DE LA EXPEDICIÓN", "EXPEDITION CHANNELS"),
        ),
        this.tile(
          "group",
          T("Grupo", "Group"),
          T("Habla con toda la expedición.", "Speak to the whole expedition."),
          this.c.chat.book?.unseen.size || 0,
          () => this.go("group"),
          "01",
        ),
      );
      const a=this.c.alerts;
      if(a){const row=el('div','rx-setting');
        row.append(el('span','',a.storeIssue?T('No se guardó el ajuste; sólo vale en esta sesión.','Setting not saved; this session only.'):T('Sólo afecta a los avisos de grupo de tu HUD.','Only affects group alerts on your HUD.')));
        const toggle=button('mute',a.muted?T('Reactivar avisos de Grupo','Unmute group alerts'):T('Silenciar avisos de Grupo','Mute group alerts'),()=>a.toggle());
        toggle.setAttribute('aria-pressed',String(!!a.muted));row.append(toggle);f.append(row);
      }
      n.Notice.textContent = T(
        "Elegir un canal no envía ningún texto.",
        "Selecting a channel sends no message.",
      );
    } else if (mode !== "thread" || !who) {
      n.Title.textContent = T("Comunicaciones", "Communications");
      n.Link.textContent = T("Select a channel", "Select a channel");
      n.Notice.textContent = T(
        "Los mensajes privados se abren desde la lista de pilotos de la pausa.",
        "Private messages open from the pilot list in the pause menu.",
      );
    } else {
      n.Title.textContent = who.name;
      n.Link.textContent = T("Mensajes privados", "Private messages");
      n.Foot.textContent = T("Sin cifrar", "Not encrypted");
      const card = el("section", "pm-card"),
        actions = el("div", "pm-actions"),
        blocked = box.blocked.has(who.by);
      let caption = "",
        desc = "";
      const next = s?.sid || "";
      if (this.person.sid !== next) {
        this.n.Compose.value = this.drafts.get(k + "/" + next) || "";
        this.person.sid = next;
        this.confirm = "";
      }
      if (blocked) {
        caption = T("Piloto bloqueado", "Pilot blocked");
        desc = T(
          "No se admiten mensajes suyos. El grupo no cambia.",
          "Messages from this pilot are refused. Group chat is unchanged.",
        );
        actions.append(
          this.actionButton("unblock", T("Desbloquear", "Unblock")),
        );
      } else if (box?.state !== "ready") {
        caption = T("Abriendo el buzón…", "Opening the inbox…");
        desc = T(
          "Se guarda en este dispositivo. Mientras tanto no se puede enviar nada.",
          "It is stored on this device. Nothing can be sent until it is ready.",
        );
        actions.append(this.actionButton("block", T("Bloquear", "Block")));
      } else {
        caption = s
          ? T("Hilo abierto", "Thread open")
          : T("Escribir sin más", "Just write");
        desc = T(
          "Va en claro por el canal del juego: no está cifrado, y quien lleve el mensajero puede leerlo. No hace falta pedir permiso ni aceptar nada.",
          "It travels in the clear over the game channel: it is not encrypted, and whoever carries the messenger can read it. No permission or acceptance is needed.",
        );
        canWrite = true;
        ph = T("Sólo para ", "Only to ") + who.name + "…";
        const fac = this.factionLine();
        actions.append(
          ...[
            this.friendLabel(),
            // 1.5.5 · La enemistad declarada se ve en el hilo, con el mismo
            // carril de botones que la amistad.
            this.foeLine(),
            ...(fac ? [fac.row] : []),
            this.placeButton(),
            ...(fac?.button ? [fac.button] : []),
            ...this.friendButtons(),
          ].filter(Boolean),
        );
        actions.append(
          this.actionButton(
            "end-active",
            T("Cerrar el hilo", "Close thread"),
          ),
          this.actionButton("block", T("Bloquear", "Block")),
        );
      }
      card.append(el("strong", "pm-state", caption), el("p", "pm-note", desc));
      if (this.confirm) {
        actions.replaceChildren();
        actions.append(
          el(
            "span",
            "pm-note",
            this.confirm === "block"
              ? T(
                  "¿Bloquear a este piloto? No entrarán más mensajes suyos y el historial no se borra.",
                  "Block this pilot? No more messages will come in, and history is kept.",
                )
              : T(
                  "¿Cerrar el hilo? No se borra nada: se reabre al volver a escribir.",
                  "Close the thread? Nothing is deleted; it reopens when you write again.",
                ),
          ),
          button(
            "confirm",
            T("Confirmar", "Confirm"),
            () => void this.action(this.confirm === "block" ? "block" : "end"),
            "pm-warn",
          ),
          button("cancel", T("Volver", "Back"), () => {
            this.confirm = "";
            this.refresh(true);
          }),
        );
      }
      // 1.5.0 · Las acciones viven en un desplegable: el estado se lee siempre,
      // los botones no ocupan la tarjeta. «Enviar coordenadas» sólo aparece con
      // un contacto verificado: no se manda un punto por un canal sin confirmar.
      if (actions.childElementCount) {
        const menu = el("details", "pm-menu"),
          sum = el("summary", "", T("Opciones del contacto", "Contact options"));
        sum.setAttribute(
          "aria-label",
          T("Opciones del contacto", "Contact options") + " · " + who.name,
        );
        menu.append(sum, actions);
        card.append(menu);
      } else card.append(actions);
      // 1.5.2 · La entrega en mano no es un mensaje del hilo privado: es una
      // oferta del mundo y va **lo primero**, para que no quede debajo de la
      // ficha del contacto ni fuera del marco: se acepta o se deja pasar sin
      // buscar. Se pinta una sola vez.
      const trade = this.tradeRow();
      if (trade) f.append(trade);
      f.append(card);
      if (v.history.length > this.limit)
        f.append(
          button("earlier", T("Ver anteriores", "Show earlier"), () => {
            this.limit += 50;
            this.refresh(true);
          }),
        );
      const rows = v.history.slice(-this.limit);
      for (const r of rows) {
        if (r.e.op === "place") {
          f.append(this.placeCard(r));
          continue;
        }
        // 1.6.6 · La solicitud de amistad, dentro del hilo y con sus botones.
        if (r.e.op === "friend") {
          f.append(this.requestCard(r));
          continue;
        }
        const row = el("article", "wr-row" + (r.own ? " mine" : "")),
          head = el("div", "wr-meta"),
          text = el("p", "", r.e.text);
        text.dir = "auto";
        head.append(el("bdi", "", r.own ? this.c.name : who.name));
        // El mensaje propio se marca mientras espera salir y cuando el hilo
        // se cierra sin que conste el envío: aquí no hay recibos de lectura.
        if (r.own)
          head.append(
            el(
              "span",
              r.out ? "waiting" : "",
              r.out
                ? v.sessions.get(r.e.sid)?.ended
                  ? T("Sin confirmar · hilo cerrado", "Unconfirmed · thread closed")
                  : T("Por enviar", "To send")
                : T("Enviado", "Sent"),
            ),
          );
        row.append(head, text);
        f.append(row);
      }
      n.Notice.textContent = T(
        "Este hilo no va cifrado. No hay recibo de lectura.",
        "This thread is not encrypted. There is no read receipt.",
      );
    }
    if (box?.issue === "store")
      n.Notice.textContent = T(
        "No se ha podido guardar todo en este dispositivo.",
        "Not everything could be saved on this device.",
      );
    this.area.hidden = !canWrite;
    n.Compose.disabled = !canWrite;
    if (!canWrite) n.Compose.value = "";
    n.Compose.placeholder = ph;
    n.Compose.setAttribute(
      "aria-label",
      ph || T("Mensaje personal", "Personal message"),
    );
    const prev = document.activeElement,
      act = prev?.dataset?.personal,
      key = prev?.dataset?.key,
      sc = n.Scroll,
      atEnd = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 24,
      top = sc.scrollTop;
    this.body.replaceChildren(f);
    if (act && this.d.open) {
      const repl = [...this.body.querySelectorAll("button")].find(
        (b) =>
          b.dataset.personal === act &&
          (!key || b.dataset.key === key) &&
          !b.disabled,
      );
      repl?.focus({ preventScroll: true });
    }
    sc.scrollTop =
      mode === "thread" && v?.history.length && atEnd ? sc.scrollHeight : top;
    this.sendState();
  }
  refresh(force = false) {
    if (!this.n) return;
    const c = this.c,
      b = c.chat.book,
      box = this.B;
    if (this.publicTalk) {
      this.nav.hidden = false;
      this.nav.textContent = this.t("Canales", "Channels");
      this.body.hidden = true;
      this.n.Messages.hidden = false;
      this.area.hidden = false;
      this.n.Compose.disabled = false;
      super.refresh(force);
      return;
    }
    const sig = [
      this.active,
      this.mode,
      this.eligible(),
      b?.rev,
      box?.rev,
      box?.state,
      this.person.by,
      this.en(),
      c.alerts?.rev,
      this.confirm,
      this.submitting,
      this.error,
      this.limit,
    ].join("/");
    if (!force && sig === this.sig) return;
    this.sig = sig;
    if (!this.active) return;
    this.nav.hidden = this.mode === "home";
    // 1.6.5 · No hay bandeja de Personal a la que volver: la salida es Canales.
    this.nav.textContent = this.t("Canales", "Channels");
    this.n.Messages.hidden = true;
    this.body.hidden = false;
    this.drawOther();
  }
  tick() {
    if (
      this.publicTalk &&
      this.c.g.worldVisible &&
      this.c.chat.book?.unseen.size
    )
      this.c.chat.book.read();
    if (this.active && this.mode === "thread" && this.c.g.worldVisible)
      this.B?.read(this.person.key);
    this.refresh();
    this.showNotes(performance.now());
  }
  pad(c) {
    if (this.vkeys) return super.pad(c);
    if (c.padBack()) {
      this.close();
      return;
    }
    if (!c.nav && !c.padEdge(0) && !c.padEdge(4) && !c.padEdge(5)) return;
    const opts = [...this.d.querySelectorAll("button,textarea")].filter(
      (x) => !x.disabled && !x.closest("[hidden]") && !x.closest("#wireKeys"),
    );
    if (c.nav && opts.length) {
      const j = opts.indexOf(document.activeElement);
      opts[
        (j + (["left", "up"].includes(c.nav) ? -1 : 1) + opts.length) %
          opts.length
      ].focus();
    }
    if (c.padEdge(0)) {
      // El teclado de mando sirve para escribir en cualquier canal: también aquí.
      if (document.activeElement === this.n.Compose && !this.area.hidden)
        this.showKeys();
      else if (opts.includes(document.activeElement))
        document.activeElement.click();
    }
    if (c.padEdge(4))
      this.n.Scroll.scrollTop -= this.n.Scroll.clientHeight * 0.72;
    if (c.padEdge(5))
      this.n.Scroll.scrollTop += this.n.Scroll.clientHeight * 0.72;
  }
}
