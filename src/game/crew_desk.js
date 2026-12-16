import { pilotLivery, liveryName, paintBand } from "./pilot_livery.js";
import { SpriteEVA } from "./eva_model.js";
import { NaveAlondra } from "./alondra_model.js";
/** Terminal de enlace. Los nombres procedentes del chat se insertan siempre como texto. */
import { parseRoot, radioNonce } from "./expedition_log.js";
import { makeYard } from "./yard_plan.js";
import { hullPlate } from "./yard_hull.js";
const el = (tag, cl, txt) => {
  const n = document.createElement(tag);
  if (cl) n.className = cl;
  if (txt != null) n.textContent = txt;
  return n;
};
export class CrewDesk {
  constructor(g) {
    this.g = g;
    this.d = globalThis.document?.getElementById?.("crewDesk");
    this.active = false;
    this.seedText = "";
    this.hint = "";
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
      } else if (e.key === "Enter" && e.target?.id === "crewSeed") {
        e.preventDefault();
        this.d.querySelector('[data-crew="create"]')?.click();
      } else if (e.key !== "Tab" && e.repeat && e.key === "Enter")
        e.preventDefault();
    });
    this.d.addEventListener("keyup", (e) => e.stopPropagation());
  }
  t(es, en) {
    return this.g.i18n.language === "en" ? en : es;
  }
  open() {
    if (!this.d || this.active) return;
    this.active = true;
    this.g.webxdc?.retry?.();
    this.hint = "";
    this.g.crew.issue = "";
    this.seedText =
      this.g.crew.pending?.op === "offer"
        ? String(this.g.crew.pending.seed)
        : "";
    this.g.title.access.hide();
    this.g.cancelHeld();
    this.g.audio.play("panel", 0.58);
    this.build();
    if (this.d.showModal) this.d.showModal();
    else this.d.setAttribute("open", "");
    this.focusFirst();
  }
  close() {
    if (!this.active) return;
    this.active = false;
    if (this.d.open && this.d.close) this.d.close();
    else this.d.removeAttribute("open");
    this.g.cancelHeld();
    this.g.input.endStep();
    this.g.controls.sampler.requireRelease(this.g.controls.pad());
    this.g.canvas.focus?.({ preventScroll: true });
  }
  focusFirst() {
    (
      this.d.querySelector("[data-main]:not(:disabled)") ||
      this.d.querySelector('[data-crew="dice"]') ||
      this.d.querySelector('[data-crew="back"]')
    )?.focus({ preventScroll: true });
  }
  refresh() {
    if (!this.active) return;
    const prev = document.activeElement,
      key = prev?.dataset?.crew,
      had = this.d.contains(prev);
    this.build();
    if (had) {
      const b = [
        ...this.d.querySelectorAll(
          "button:not(:disabled), input:not(:disabled)",
        ),
      ].find((n) => n.dataset.crew === key);
      if (b) b.focus({ preventScroll: true });
      else this.focusFirst();
    }
  }
  button(key, txt, fn, main = false) {
    const b = el("button", main ? "cd-main" : "cd-btn", txt);
    b.type = "button";
    b.dataset.crew = key;
    if (main) b.dataset.main = "";
    b.onclick = () => {
      if (this.active && !b.disabled) {
        this.g.audio.play("detent", 0.53);
        fn();
      }
    };
    return b;
  }
  stamp(seed, paint = null) {
    const c = el("canvas", "cd-map");
    c.width = 284;
    c.height = 150;
    c.setAttribute("aria-hidden", "true");
    const x = c.getContext("2d");
    if (!x) return c;
    x.imageSmoothingEnabled = false;
    x.fillStyle = "#102730";
    x.fillRect(0, 0, 284, 150);
    x.strokeStyle = "#203b42";
    x.lineWidth = 1;
    for (let j = 10; j < 284; j += 20) {
      x.fillStyle = "#25434a";
      x.fillRect(j, 0, 1, 150);
    }
    for (let j = 10; j < 150; j += 20) x.fillRect(0, j, 284, 1);
    for (let j = 0; j < 34; j++) {
      x.fillStyle = j % 4 ? "#507477" : "#b5ccbc";
      x.fillRect((j * 73 + 21) % 281, (j * j * 19 + 12) % 148, 2, 1);
    }
    if (paint) {
      x.fillStyle = "#345557";
      x.fillRect(12, 119, 260, 1);
      x.fillStyle = "#739791";
      for (let j = 12; j < 274; j += 10)
        x.fillRect(j, 120, 1, j % 20 === 12 ? 5 : 2);
      x.fillStyle = "#0c1b24";
      x.fillRect(26, 116, 35, 2);
      x.fillRect(90, 116, 161, 2);
      NaveAlondra.draw(x, 176, 116, {
        livery: paint,
        time: 1.4,
        scale: 0.85,
        gear: 1,
        ramp: 0.75,
        hatch: 0.8,
        lights: true,
      });
      SpriteEVA.draw(x, 45, 116, { livery: paint, time: 1.4, scale: 1.12 });
      x.font = "bold 9px monospace";
      x.fillStyle = "#a6c1b7";
      x.fillText("EVA–01", 24, 139);
      x.fillText("VT–02  /  ALONDRA", 137, 139);
      paintBand(x, paint, 13, 10, 22, 9);
      x.fillStyle = "#a6c1b7";
      x.fillText("ID  /  04", 42, 18);
    } else if (seed !== null) {
      const a = makeYard(seed);
      x.drawImage(hullPlate(a), 7, 7, 272, 138);
    } else {
      for (const r of [22, 43, 65]) {
        x.beginPath();
        x.ellipse(142, 77, r * 1.75, r * 0.7, -0.22, 0, Math.PI * 2);
        x.strokeStyle = "#456d70";
        x.stroke();
      }
      for (const [px, py, on] of [
        [142, 77, true],
        [192, 56, false],
        [80, 108, false],
        [235, 42, false],
      ]) {
        x.fillStyle = on ? "#f5be73" : "#83cdb7";
        x.fillRect(px - 3, py - 4, 6, 8);
        x.fillRect(px - 5, py - 2, 10, 4);
      }
      x.fillStyle = "#f0c18b";
      x.font = "9px monospace";
      x.fillText("G00   /   SOL", 12, 137);
    }
    return c;
  }
  build() {
    const d = this.d,
      L = this.g.crew,
      v = L.log.view(),
      T = (a, b) => this.t(a, b),
      pending = L.pending;
    const state = !L.available
      ? "outside"
      : L.failed
        ? "error"
        : !L.warm && !L.cached
          ? "reading"
          : L.waiting(v)
            ? "syncing"
            : v.mode;
    d.replaceChildren();
    const head = el("header", "cd-head"),
      title = el("h2", "", T("Punto de encuentro", "Rendezvous"));
    title.id = "crewTitle";
    const h = el("div");
    h.append(
      el(
        "div",
        "cd-kicker",
        T("VOYAGER  /  ENLACE DE EXPEDICIÓN", "VOYAGER  /  EXPEDITION LINK"),
      ),
      title,
    );
    head.append(h, el("span", "cd-ed", T("ALFA / ", "ALPHA / ") + this.g.version.split(".").at(-1).padStart(2, "0")));
    d.append(head);
    const grid = el("div", "cd-grid"),
      card = el("aside", "cd-card"),
      body = el("section", "cd-body"),
      foot = el("footer", "cd-foot");
    d.append(grid, foot);
    grid.append(card, body);
    const seed =
        state === "ready"
          ? v.winner.seed
          : state === "empty"
            ? parseRoot(this.seedText)
            : null,
      def = seed === null ? null : makeYard(seed);
    const paint = state === "ready" ? pilotLivery(v.winner.id, L.by) : null;
    card.append(
      el(
        "div",
        "cd-coord",
        paint
          ? T("IDENTIFICACIÓN DE PILOTO", "PILOT IDENTIFICATION")
          : "G00   /   S0",
      ),
      this.stamp(seed, paint),
      el(
        "div",
        "cd-loc",
        paint ? L.name : def ? def.name : T("Estación solar", "Solar station"),
      ),
      el(
        "div",
        "cd-caption",
        paint
          ? T(
              "EVA Y ALONDRA  /  MISMO DISTINTIVO",
              "EVA & ALONDRA  /  MATCHING MARKS",
            )
          : T("PUERTO DE ORIGEN   ·   MUELLE D0", "HOME PORT   ·   DOCK D0"),
      ),
    );
    const label = {
      outside: T("ABRIR EN UN CHAT", "OPEN IN CHAT"),
      error: T("HISTORIAL NO DISPONIBLE", "HISTORY UNAVAILABLE"),
      reading: T("LEYENDO REGISTRO", "READING LOG"),
      syncing: T("SINCRONIZANDO ORIGEN", "SYNCHRONIZING ORIGIN"),
      empty: T("01   /   CREACIÓN", "01   /   CREATION"),
      ready: T("02   /   EMBARQUE", "02   /   MUSTER"),
      incomplete: T("REGISTRO INCOMPLETO", "INCOMPLETE RECORD"),
      dispute: T("00   /   ACUERDO PENDIENTE", "00   /   AGREEMENT NEEDED"),
      unsupported: T("REGISTRO INCOMPATIBLE", "INCOMPATIBLE LOG"),
    };
    body.append(el("div", "cd-state", label[state]));
    const lead = (t, p) => {
      body.append(el("h3", "", t), el("p", "cd-copy", p));
    };
    foot.append(this.button("back", T("Volver", "Back"), () => this.close()));
    if (state === "outside")
      lead(
        T("Necesitas el adjunto del chat", "Open the chat attachment"),
        T(
          "Envía el XDC a un chat compatible y abrid todos ese mismo mensaje. El modo Individual no necesita mensajero.",
          "Send the XDC to a compatible chat and have everyone open the same message. Single player works without a messenger.",
        ),
      );
    if (state === "error" || state === "reading" || state === "unsupported")
      lead(
        state === "reading"
          ? T("Esperando la ficha…", "Waiting for the record…")
          : T("Entrada bloqueada", "Entry unavailable"),
        state === "reading"
          ? T(
              "Primero se lee el historial del adjunto. No se sorteará otra semilla.",
              "Reading this attachment’s history first. No other seed will be generated.",
            )
          : T(
              "No se ha abierto otra expedición. Reabre el mismo adjunto con un cliente y una edición compatibles.",
              "No second expedition has been opened. Reopen this attachment in a compatible client and edition.",
            ),
      );
    if (state === "empty") {
      lead(
        T("Crear la expedición", "Create the expedition"),
        T(
          "Una expedición por mensaje. Si alguien ya la creó, espera su ficha. Para empezar otra, envía otro XDC.",
          "One expedition per message. If someone already created it, wait for its record. Send a new XDC for a new expedition.",
        ),
      );
      const l = el(
        "label",
        "cd-label",
        T("SEMILLA  /  0–4294967295", "SEED  /  0–4294967295"),
      );
      l.htmlFor = "crewSeed";
      const row = el("div", "cd-entry"),
        field = el("input");
      field.id = "crewSeed";
      field.dataset.crew = "seed";
      field.type = "text";
      field.inputMode = "numeric";
      field.autocomplete = "off";
      field.spellcheck = false;
      field.maxLength = 10;
      field.placeholder = T("Escribir semilla", "Enter a seed");
      field.value =
        pending?.op === "offer" ? String(pending.seed) : this.seedText;
      field.disabled = pending?.op === "offer";
      field.oninput = () => {
        this.seedText = field.value;
        this.hint = "";
        field.removeAttribute("aria-invalid");
        const n = d.querySelector(".cd-notice");
        if (n) n.textContent = "";
      };
      const dice = this.button("dice", T("Sortear", "Roll seed"), () => {
        this.seedText = String(parseInt(radioNonce().slice(0, 8), 16));
        this.hint = "";
        this.build();
        d.querySelector('[data-crew="create"]').focus();
      });
      dice.disabled = field.disabled;
      row.append(field, dice);
      body.append(l, row);
      foot.append(
        this.button(
          "create",
          field.disabled
            ? T("Reenviar propuesta", "Resend proposal")
            : T("Confirmar semilla", "Confirm seed"),
          () => {
            const n = parseRoot(field.value);
            if (n === null) {
              field.setAttribute("aria-invalid", "true");
              this.hint = T(
                "Escribe un entero entre 0 y 4294967295, o pulsa Sortear.",
                "Enter a whole number from 0 to 4294967295, or roll a seed.",
              );
              d.querySelector(".cd-notice").textContent = this.hint;
              field.focus();
              return;
            }
            this.hint = "";
            this.seedText = String(n);
            L.offer(n);
          },
          true,
        ),
      );
    }
    if (state === "incomplete") {
      lead(
        T("Faltan propuestas", "Some proposals are missing"),
        T(
          "Un voto menciona fichas que aún no han llegado. Pide al grupo que use Reenviar ficha en este mismo adjunto. No se elegirá una semilla con el historial a medias.",
          "A vote refers to records that have not arrived. Ask the group to use Relay record in this same attachment. A partial history cannot choose the seed.",
        ),
      );
    }
    if (["dispute", "incomplete"].includes(state) && L.canRelay(v)) {
      foot.append(
        this.button("share", T("Reenviar ficha", "Relay record"), () =>
          L.repeat(),
        ),
      );
    }
    if (state === "syncing") {
      const offer = pending?.op === "offer";
      lead(
        T("Falta confirmar el origen", "Waiting for the origin"),
        offer
          ? T(
              "Ya llegó otra ficha, pero el mensajero todavía no ha devuelto tu propuesta. Reenvíala si hace falta; después podréis elegir el mismo origen.",
              "Another record arrived before the messenger echoed yours. Relay your proposal if needed; then the proposers can agree on one origin.",
            )
          : T(
              "Tu voto sigue pendiente. Espera su eco y la ficha completa de la ronda. Si faltan mensajes, pide al grupo que reenvíe la ficha.",
              "Your vote is still pending. Wait for its echo and the full round. If records are missing, ask the group to relay the record.",
            ),
      );
      foot.append(
        this.button(
          "resend",
          offer
            ? T("Reenviar propuesta", "Resend proposal")
            : T("Reenviar voto", "Resend vote"),
          () => L.resend(),
          true,
        ),
      );
    }
    if (state === "ready") {
      const o = v.winner;
      lead(
        T("Expedición abierta", "Expedition open"),
        T(
          "Primera visita: a pie en D0. Al regresar, retomas tu posición. Embarca en tu propia Alondra o visita la estación.",
          "First visit: on foot in D0. Return to your last position next time. Board your own Alondra or visit the station.",
        ),
      );
      const dl = el("dl", "cd-facts");
      for (const [k, z] of [
        [T("Puerto", "Port"), def.name + " · D0"],
        [T("Semilla", "Seed"), String(o.seed)],
        [T("Creador", "Creator"), o.name],
      ])
        dl.append(el("dt", "", k), el("dd", "", z));
      const id = el("div", "cd-identity"),
        icon = el("canvas");
      icon.width = 22;
      icon.height = 10;
      icon.setAttribute("aria-hidden", "true");
      const ctx = icon.getContext("2d");
      if (ctx) paintBand(ctx, paint, 0, 0, 22, 10);
      const words = el("div", "cd-idcopy");
      words.append(
        el("small", "", T("TU DISTINTIVO", "YOUR MARKINGS")),
        el("strong", "", liveryName(paint, this.g.i18n.language === "en")),
        el(
          "span",
          "",
          T(
            "Automático y fijo en esta expedición.",
            "Automatic and fixed for this expedition.",
          ),
        ),
      );
      id.append(icon, words);
      body.append(dl, id);
      foot.append(
        this.button("share", T("Reenviar ficha", "Relay record"), () =>
          L.repeat(),
        ),
        this.button(
          "join",
          T("Entrar en la expedición", "Enter expedition"),
          () => L.enter(),
          true,
        ),
      );
    }
    if (state === "dispute") {
      lead(
        T("Elegir un solo origen", "Choose one origin"),
        T(
          "Sólo se abrirá una expedición. Quienes propusieron semilla deben elegir la misma ficha. Puedes corregir tu voto hasta que haya acuerdo.",
          "Only one expedition will open. The proposers must select the same record. You may change your vote until you agree.",
        ),
      );
      const list = el("div", "cd-votes");
      for (const o of v.offers) {
        const votes = v.authors.filter((by) => {
          const b = L.log.choice(v.round, by);
          return b?.picks.size === 1 && b.picks.has(o.id);
        }).length;
        const mine = L.log.choice(v.round, L.by),
          chosen = mine?.picks.size === 1 && mine.picks.has(o.id),
          txt =
            o.name + " · " + o.seed + "   " + votes + "/" + v.authors.length;
        const b = this.button("vote-" + o.id, txt, () => L.vote(o.id));
        b.disabled = !v.authors.includes(L.by);
        b.setAttribute("aria-pressed", chosen ? "true" : "false");
        b.title = T("Elegir esta propuesta", "Choose this proposal");
        b.replaceChildren(
          el("span", "", o.name + " · " + o.seed),
          el("small", "cd-count", votes + " / " + v.authors.length),
        );
        list.append(b);
      }
      body.append(list);
    }
    const msg = {
      send: T(
        "No se pudo enviar. Puedes reintentar sin crear otra semilla.",
        "Not sent. You can retry without creating another seed.",
      ),
      queued: T(
        "En cola: respetando el intervalo del mensajero.",
        "Queued: respecting the messenger’s send interval.",
      ),
      await: T(
        "Propuesta enviada; esperando el eco del mensajero.",
        "Submitted; waiting for the messenger to echo the update.",
      ),
      sent: T(
        "Ficha enviada para su sincronización.",
        "Record submitted for synchronization.",
      ),
      record: T(
        "No se puede leer tu regreso local. No se ha sobrescrito.",
        "Your local return record cannot be read. It has not been overwritten.",
      ),
      size: T(
        "La ficha supera el límite del mensajero.",
        "The record is too large for this messenger.",
      ),
    };
    const info =
      this.hint ||
      msg[L.issue] ||
      (state === "dispute"
        ? T(
            "Sin reloj ni desempate automático. Tu posición anterior se conserva.",
            "No timer or automatic tiebreak. Your earlier position is preserved.",
          )
        : null) ||
      (L.available && typeof L.host.joinRealtimeChannel !== "function"
        ? T(
            "Sin directo · puedes entrar; las otras EVA no serán visibles.",
            "No live link · you can enter, but other pilots will not be visible.",
          )
        : T(
            "Un solo origen  /  El creador no necesita seguir conectado.",
            "One shared origin  /  The creator need not stay online.",
          ));
    const note = el("div", "cd-notice", info);
    note.setAttribute("role", "status");
    body.append(note);
  }
  pad(c) {
    if (c.padBack()) {
      this.close();
      return;
    }
    const a = [
      ...this.d.querySelectorAll("button:not(:disabled),input:not(:disabled)"),
    ];
    if (!a.length) return;
    if (c.nav) {
      const sign = c.nav === "up" || c.nav === "left" ? -1 : 1;
      a[
        (a.indexOf(document.activeElement) + sign + a.length) % a.length
      ].focus();
    }
    if (c.padEdge(0) && document.activeElement?.tagName === "BUTTON")
      document.activeElement.click();
  }
}
