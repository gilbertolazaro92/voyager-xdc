/** 1.5.3 · Pantalla de facción, dentro de Pausa.
 *
 * Reutiliza el patrón de los paneles de Pausa que ya existen (`<dialog>` con su
 * pie de botones), no una pantalla nueva de cero. Muestra el estado y ofrece
 * sólo lo que se puede hacer: el menú sale de `factionActions()`, así que no hay
 * botones imposibles ni botones sin efecto.
 *
 * Con el estado vacío la pantalla **explica por qué** no se puede fundar
 * (faltan amigos) en lugar de esconderse: el jugador tiene que saber qué le
 * falta, no encontrar un botón gris sin motivo.
 */
import {
  MIN_MEMBERS,
  NAME_MIN,
  NAME_MAX,
  RANK_MIN,
  RANK_MAX,
  factionReason,
} from "./faction_log.js";
import { liveryName, paintBand } from "./pilot_livery.js";

const el = (tag, cl, txt) => {
  const n = document.createElement(tag);
  if (cl) n.className = cl;
  if (txt != null) n.textContent = txt;
  return n;
};

export class FactionDesk {
  constructor(c) {
    this.c = c;
    this.d = globalThis.document?.getElementById?.("factionDesk");
    this.active = false;
    this.mode = "root"; // root | found | invite | expel | rank | rankName | expelNote
    this.target = "";
    this.text = "";
    this.note = "";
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
      } else if (e.key === "Enter" && this.mode !== "root") {
        const b = this.d.querySelector("[data-fd-main]:not(:disabled)");
        if (b) {
          e.preventDefault();
          b.click();
        }
      } else if (e.key !== "Tab") e.stopPropagation();
    });
    this.d.addEventListener("keyup", (e) => e.stopPropagation());
  }
  t(es, en) {
    return this.c.g.i18n.language === "en" ? en : es;
  }
  /** Un rechazo del puerto llega como código: en pantalla se lee en palabras. */
  reason(code) {
    return factionReason(code, this.c.g?.i18n);
  }
  port() {
    return this.c.factions;
  }
  open() {
    if (!this.d || this.active) return;
    this.active = true;
    this.mode = "root";
    this.target = "";
    this.text = "";
    this.note = "";
    this.c.g.title?.access?.hide?.();
    this.c.g.cancelHeld?.();
    this.c.g.audio?.play?.("panel", 0.58);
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
    this.c.g.cancelHeld?.();
    this.c.g.controls?.sampler?.requireRelease?.(this.c.g.controls.pad());
    this.c.g.canvas?.focus?.({ preventScroll: true });
  }
  focusFirst() {
    (
      this.d.querySelector("[data-fd-main]:not(:disabled)") ||
      this.d.querySelector("button:not(:disabled)")
    )?.focus?.({ preventScroll: true });
  }
  refresh() {
    if (!this.active) return;
    const prev = globalThis.document?.activeElement,
      key = prev?.dataset?.fd;
    this.build();
    const back = key
      ? [...this.d.querySelectorAll("[data-fd]")].find((n) => n.dataset.fd === key)
      : null;
    (back || null)?.focus?.({ preventScroll: true });
  }
  /** Un botón del panel: `main` es el de confirmar. */
  button(key, txt, fn, main = false) {
    const b = el("button", main ? "fd-main" : "", txt);
    b.type = "button";
    b.dataset.fd = key;
    if (main) b.dataset.fdMain = "";
    b.onclick = () => {
      if (!this.active || b.disabled) return;
      this.c.g.audio?.play?.("detent", 0.53);
      fn();
    };
    return b;
  }
  /** La bandera: franja con el color y el patrón de verdad, pintada en canvas. */
  flagCanvas(st, w = 132, h = 44) {
    const c = el("canvas", "fd-flag-canvas");
    c.width = w;
    c.height = h;
    c.setAttribute("aria-hidden", "true");
    try {
      const paint = this.port()?.livery?.() || null;
      const x = c.getContext("2d");
      if (x && paint) paintBand(x, paint, 0, 0, w, h);
      else if (x) {
        x.fillStyle = "#2c4649";
        x.fillRect(0, 0, w, h);
      }
    } catch {
      /* sin canvas, la fila de texto sigue diciendo lo mismo */
    }
    return c;
  }
  /** Estado y bandera en una fila. */
  flag(st) {
    const wrap = el("div", "fd-flag");
    wrap.append(this.flagCanvas(st));
    wrap.append(
      el(
        "span",
        "fd-tag",
        (liveryName({ hue: st.hue, mark: st.mark }) || "") +
          " · " +
          (st.formed ? this.t("fundada", "founded") : this.t("en formación", "forming")),
      ),
    );
    return wrap;
  }
  build() {
    const d = this.d,
      port = this.port(),
      st = port?.state?.() || null,
      T = (a, b) => this.t(a, b);
    d.replaceChildren();
    const head = el("header", "fd-head");
    head.append(
      el("small", "", T("VOYAGER · PAUSA / FACCIONES", "VOYAGER · PAUSE / FACTIONS")),
      el("h2", "", st?.why === "member" ? st.name : T("Facciones", "Factions")),
    );
    head.querySelector("h2").id = "factionTitle";
    const body = el("div", "fd-body"),
      foot = el("div", "fd-foot");
    d.append(head, body, foot);

    if (!port) {
      body.append(el("p", "fd-copy", T("Facciones no disponible en este adjunto.", "Factions are not available in this bundle.")));
      foot.append(this.button("close", T("Volver", "Back"), () => this.close()));
      return;
    }

    if (this.mode === "invite") return this.invitePanel(body, foot, st);
    if (this.mode === "expel") return this.expelPanel(body, foot, st);
    if (this.mode === "rank") return this.rankPanel(body, foot, st);
    if (this.mode === "found") return this.foundPanel(body, foot, st);

    // --- Vista de estado -----------------------------------------------------
    if (st?.why === "member") {
      body.append(this.flag(st));
      body.append(
        el(
          "p",
          "fd-copy",
          st.formed
            ? T(
                `${st.count} miembros · capitán: ${this.name(st.captain)}`,
                `${st.count} members · captain: ${this.name(st.captain)}`,
              )
            : T(
                `En formación: hacen falta ${MIN_MEMBERS}. Invita a dos amigos y espera su sí.`,
                `Forming: ${MIN_MEMBERS} needed. Invite two friends and wait for their yes.`,
              ),
        ),
      );
      this.motionBox(body, st);
      this.foeBox(body, st);
      const list = el("ul", "fd-list");
      for (const m of st.members) {
        const row = el("li", "fd-row"),
          left = el("div"),
          right = el("div");
        const tag = el("span", "fd-rank", m.rank || "");
        if (m.rank) left.append(tag);
        left.append(el("b", "", this.name(m.by)));
        const tags = [];
        if (m.by === st.captain) tags.push(T("capitán", "captain"));
        if (m.by === this.c.by) tags.push(T("tú", "you"));
        if (tags.length) right.append(el("span", "fd-tag", tags.join(" · ")));
        row.append(left, right);
        list.append(row);
      }
      body.append(list);
      this.territoryBox(body, st);
      if (!st.formed)
        body.append(
          el(
            "p",
            "fd-copy",
            T(
              "Mientras no esté fundada no hay librea de facción ni territorio; las invitaciones siguen vivas 3 días de juego.",
              "Until it is founded there is no faction livery or territory; invitations stay live for 3 game days.",
            ),
          ),
        );
      // 1.5.5 · El aviso de cofre forzado concierne a la **base propia**, no a la
      // pertenencia: se pinta también para quien no está en ninguna facción.
      this.robberyBox(body);
    } else if (st?.why === "invited") {
      body.append(
        el("h3", "", T("Te han invitado", "You are invited")),
        el(
          "p",
          "fd-copy",
          T(
            `${this.name(st.captain)} te invita a ${st.name}. Si aceptas, tu librea pasa a ser la de la facción.`,
            `${this.name(st.captain)} invites you to ${st.name}. If you accept, your livery becomes the faction's.`,
          ),
        ),
      );
    } else if (st?.why === "exiled") {
      body.append(
        el("h3", "", T("Desterrado", "Exiled")),
        el(
          "p",
          "fd-copy",
          T(
            "Te expulsaron de una facción: no pueden invitarte a ella hasta que pase el destierro (3 días de juego).",
            "You were expelled from a faction: they cannot invite you back until the exile ends (3 game days).",
          ),
        ),
      );
    } else {
      body.append(
        el("h3", "", T("Sin facción", "No faction")),
        el(
          "p",
          "fd-copy",
          T(
            `Una facción se funda entre amigos: tú y ${MIN_MEMBERS - 1} más, con el pacto de amistad ya hecho.`,
            `A faction is founded among friends: you and ${MIN_MEMBERS - 1} more, with the friendship pact already made.`,
          ),
        ),
      );
      this.robberyBox(body);
    }

    // --- Acciones: salen del estado, nunca al revés --------------------------
    const acts = port.actions(),
      box = el("div", "fd-acts");
    for (const a of acts) {
      if (a.act === "none") {
        const p = el("p", "fd-copy", a.label);
        p.append(el("br"), el("span", "fd-tag", a.hint));
        box.append(p);
        continue;
      }
      const b = this.button(
        a.act,
        a.label,
        () => {
          if (a.act === "found") {
            this.mode = "found";
            this.text = "";
            this.build();
          } else if (a.act === "invite") {
            this.mode = "invite";
            this.build();
          } else if (a.act === "expel") {
            this.mode = "expel";
            this.build();
          } else if (a.act === "rank") {
            this.mode = "rank";
            this.text = st.me?.rank || "";
            this.build();
          } else if (a.act === "acceptFaction") {
            const why = port.act("acceptFaction");
            this.note = why ? reason(why) : T("Ya estás dentro.", "You are in.");
            this.build();
          } else if (a.act === "declineFaction") {
            const why = port.act("declineFaction");
            this.note = why ? reason(why) : T("Invitación rechazada.", "Invitation declined.");
            this.build();
          } else if (a.act === "motion") {
            const why = port.openMotion(this.c.by);
            this.note = why
              ? reason(why)
              : T("Moción abierta. Tu voto es el primero.", "Motion opened. Your vote is the first.");
            this.build();
          } else if (a.act === "leave") {
            const why = port.act("leave");
            this.note = why
              ? reason(why)
              : T("Has salido. Tu librea vuelve a ser la tuya.", "You left. Your own livery is back.");
            this.build();
          }
        },
        a.act === "found" || a.act === "acceptFaction",
      );
      b.title = a.hint || "";
      b.setAttribute("aria-description", a.hint || "");
      box.append(b);
    }
    body.append(box);
    if (this.note) body.append(el("p", "fd-copy", this.note));
    foot.append(this.button("close", T("Volver", "Back"), () => this.close()));
  }
  /**
   * 1.5.4 · La moción, con su recuento a la vista. Se vota a un candidato (o se
   * dice que no a todos): el número que manda es 2/3 de los miembros actuales y
   * el plazo, 7 días de juego. Ganar no cambia nada más: el que pierde sigue
   * siendo miembro con su rango y sus bases.
   */
  motionBox(body, st) {
    const T = (a, b) => this.t(a, b),
      port = this.port(),
      m = st.motion || { status: "none" },
      name = (by) => (by === this.c.by ? T("ti", "you") : this.name(by) || by.slice(0, 6));
    if (m.status === "none") return;
    const box = el("section", "fd-motion"),
      tag = {
        open: T("abierta", "open"),
        won: T("decidida", "decided"),
        expired: T("caducada", "expired"),
      }[m.status] || "";
    box.append(el("h3", "", T("Moción de confianza", "Motion of no confidence") + " · " + tag));
    const mine = m.votes.find((v) => v.by === this.c.by);
    if (m.status === "won")
      box.append(
        el(
          "p",
          "fd-copy",
          m.winner === this.c.by
            ? T(
                `Sales capitán con ${m.need} de ${m.count}. Sigues siendo miembro: pierdes el mando, no el sitio.`,
                `You are captain with ${m.need} of ${m.count}. You stay a member: you lose the post, not your place.`,
              )
            : T(
                `${this.name(m.winner)} sale capitán con ${m.need} de ${m.count}. Quien lo era sigue siendo miembro con su rango.`,
                `${this.name(m.winner)} becomes captain with ${m.need} of ${m.count}. The former captain stays a member with their rank.`,
              ),
        ),
      );
    else if (m.status === "expired")
      box.append(
        el(
          "p",
          "fd-copy",
          T(
            "La moción caducó sin dos tercios. No hay otra hasta que pasen 7 días de juego.",
            "The motion expired without two thirds. No new one for 7 game days.",
          ),
        ),
      );
    else {
      box.append(
        el(
          "p",
          "fd-copy",
          T(
            `Hacen falta ${m.need} de ${m.count}. Tu voto: ${
              !mine ? T("nada aún", "nothing yet") : mine.cand ? name(mine.cand) : T("en blanco", "blank")
            }.`,
            `${m.need} of ${m.count} needed. Your vote: ${
              !mine ? "nothing yet" : mine.cand ? name(mine.cand) : "blank"
            }.`,
          ),
        ),
      );
      const ul = el("ul", "fd-votes");
      for (const r of m.tally)
        ul.append(el("li", "fd-row", `${name(r.cand)} · ${r.n}/${m.need}`));
      if (!m.tally.length) ul.append(el("li", "fd-row", T("Sin votos todavía.", "No votes yet.")));
      box.append(ul);
      const acts = el("div", "fd-acts");
      for (const other of st.members) {
        const b = this.button(
          "vote:" + other.by,
          other.by === this.c.by
            ? T("Votarme", "Vote for me")
            : T(`Votar a ${this.name(other.by)}`, `Vote for ${this.name(other.by)}`),
          () => {
            const why = port.act("vote", { cand: other.by, mot: m.opened });
            this.note = why ? reason(why) : T("Voto anotado.", "Vote recorded.");
            this.build();
          },
        );
        if (mine?.cand === other.by) b.dataset.fdOn = "1";
        acts.append(b);
      }
      acts.append(
        this.button("vote:blank", T("En blanco", "Blank"), () => {
          const why = port.act("vote", { cand: "", mot: m.opened });
          this.note = why ? reason(why) : T("Voto en blanco anotado.", "Blank vote recorded.");
          this.build();
        }),
      );
      box.append(acts);
    }
    body.append(box);
  }
  /**
   * 1.5.5 · Enemistades de la facción.
   *
   * Declarar la enemistad de una facción no es cosa de uno: se abre una moción y
   * hacen falta dos tercios de los miembros, igual que para cambiar de capitán.
   * Aquí se ve contra quién somos enemigos ya, la moción abierta con su recuento
   * y los botones para votar. Un miembro de la propia facción no es candidato:
   * para eso está la expulsión del capitán.
   */
  foeBox(body, st) {
    const T = (a, b) => this.t(a, b),
      crew = this.c,
      port = crew.foes,
      name = (by) =>
        by === crew.by ? T("ti", "you") : this.name(by) || String(by).slice(0, 6);
    if (!port || !st?.me) return;
    const box = el("section", "fd-foes");
    box.append(el("h3", "", T("Enemistades", "Feuds")));
    const foes = port.factionFoes ? port.factionFoes() : [];
    if (foes.length) {
      const ul = el("ul", "fd-list");
      for (const f of foes) ul.append(el("li", "fd-row", name(f.to)));
      box.append(ul);
    } else
      box.append(
        el(
          "p",
          "fd-copy",
          T(
            "La facción no ha declarado enemistad a nadie.",
            "The faction has not declared anyone an enemy.",
          ),
        ),
      );
    const m = port.motion ? port.motion() : null;
    if (m && m.status === "open") {
      box.append(
        el(
          "p",
          "fd-copy",
          T(
            `Moción abierta contra ${name(m.to)}: ${m.votes} de ${m.count}, hacen falta ${m.need}.`,
            `Motion open against ${name(m.to)}: ${m.votes} of ${m.count}, ${m.need} needed.`,
          ),
        ),
      );
      const acts = el("div", "fd-acts");
      acts.append(
        this.button("foe:yes", T("Votar a favor", "Vote yes"), () => {
          const why = port.voteMotion(m.to);
          this.note = why ? reason(why) : T("Voto anotado.", "Vote recorded.");
          this.build();
        }),
        this.button("foe:no", T("En contra", "Against"), () => {
          const why = port.voteMotion(null);
          this.note = why ? reason(why) : T("Voto en contra anotado.", "Vote against recorded.");
          this.build();
        }),
      );
      box.append(acts);
    } else {
      const inside = new Set(st.members.map((x) => x.by)),
        seen = new Set(),
        acts = el("div", "fd-acts");
      for (const b of port.allBases ? port.allBases() : []) {
        if (inside.has(b.owner) || seen.has(b.owner)) continue;
        if (foes.some((f) => f.to === b.owner)) continue;
        seen.add(b.owner);
        acts.append(
          this.button(
            "foe:" + b.owner,
            T(`Declarar contra ${name(b.owner)}`, `Declare against ${name(b.owner)}`),
            () => {
              const why = port.openMotion(b.owner);
              this.note = why
                ? reason(why)
                : T("Moción abierta. Tu voto es el primero.", "Motion opened. Your vote is the first.");
              this.build();
            },
          ),
        );
      }
      if (!seen.size)
        acts.append(
          el(
            "p",
            "fd-copy",
            T(
              "No hay ninguna base ajena conocida contra la que declarar: el mapa sólo enseña las que ya están fundadas.",
              "There is no known foreign base to declare against: the map only shows founded ones.",
            ),
          ),
        );
      box.append(acts);
    }
    this.conflictBox(box, st, port, name);
    body.append(box);
  }
  /**
   * 1.5.5 · Conflicto interno: dos miembros que se han declarado enemistad.
   *
   * No se resuelve solo. La facción vota cuatro cosas por separado, cada una con
   * dos tercios: echar a uno, echar al otro, echar a los dos, o no echar a nadie.
   * Gana lo primero que alcanza el umbral; la expulsión usa el destierro de
   * siempre. Si nada gana en 7 días de juego, los dos siguen dentro.
   */
  conflictBox(box, st, port, name) {
    const T = (a, b) => this.t(a, b),
      rows = port.feuds ? port.feuds() : [];
    if (!rows.length) return;
    const sec = el("section", "fd-feuds");
    sec.append(el("h3", "", T("Conflicto interno", "Internal conflict")));
    for (const f of rows) {
      const tag = {
        open: T("votación abierta", "vote open"),
        won: T("decidido", "decided"),
        expired: T("sin acuerdo", "no agreement"),
      }[f.status] || "";
      sec.append(
        el(
          "p",
          "fd-copy",
          T(
            `${name(f.a)} y ${name(f.b)} son enemigos dentro de la facción. ${tag}. Hacen falta ${f.need} de ${f.count}.`,
            `${name(f.a)} and ${name(f.b)} are enemies inside the faction. ${tag}. ${f.need} of ${f.count} needed.`,
          ),
        ),
      );
      if (f.status === "won") {
        const out = f.exiles.map((x) => name(x)).join(T(" y ", " and "));
        sec.append(
          el(
            "p",
            "fd-copy",
            f.kind === "keep"
              ? T("La facción decidió que se quedan los dos.", "The faction chose that both stay.")
              : T(
                  `Sale ${out}, desterrado 3 días de juego.`,
                  `${out} is out, exiled for 3 game days.`,
                ),
          ),
        );
        continue;
      }
      if (f.status === "expired") {
        sec.append(
          el(
            "p",
            "fd-copy",
            T(
              "Sin dos tercios, no se echa a nadie: los dos siguen dentro.",
              "Without two thirds nobody is expelled: both stay in.",
            ),
          ),
        );
        continue;
      }
      const ul = el("ul", "fd-votes");
      for (const r of f.tally)
        ul.append(
          el(
            "li",
            "fd-row",
            `${
              { "expel-a": T("Echar a ", "Expel ") + name(f.a), "expel-b": T("Echar a ", "Expel ") + name(f.b), "expel-both": T("Echar a los dos", "Expel both"), keep: T("Que se queden", "Both stay") }[r.kind]
            } · ${r.n}/${f.need}`,
          ),
        );
      if (!f.tally.length) ul.append(el("li", "fd-row", T("Sin votos todavía.", "No votes yet.")));
      sec.append(ul);
      const acts = el("div", "fd-acts");
      for (const [kind, label] of [
        ["expel-a", T(`Echar a ${name(f.a)}`, `Expel ${name(f.a)}`)],
        ["expel-b", T(`Echar a ${name(f.b)}`, `Expel ${name(f.b)}`)],
        ["expel-both", T("Echar a los dos", "Expel both")],
        ["keep", T("Que se queden", "Both stay")],
      ])
        acts.append(
          this.button("feud:" + kind + ":" + f.at, label, () => {
            const why = port.voteFeud(f.at, kind);
            this.note = why ? reason(why) : T("Voto anotado.", "Vote recorded.");
            this.build();
          }),
        );
      sec.append(acts);
    }
    box.append(sec);
  }
  /** 1.5.4 · Territorio: las bases fundadas por los miembros, tal como las ve el mapa. */
  territoryBox(body, st) {
    const T = (a, b) => this.t(a, b),
      bases = this.port()?.bases?.() || [],
      box = el("section", "fd-territory");
    box.append(el("h3", "", T("Territorio", "Territory")));
    if (!bases.length)
      box.append(
        el(
          "p",
          "fd-copy",
          st.formed
            ? T(
                "Ningún miembro tiene una colonia fundada. El territorio es la unión de las bases de todos.",
                "No member has a founded colony. Territory is the union of everyone's bases.",
              )
            : T(
                "En formación no hay territorio todavía.",
                "While forming there is no territory yet.",
              ),
        ),
      );
    else {
      const ul = el("ul", "fd-list");
      for (const b of bases)
        ul.append(
          el(
            "li",
            "fd-row",
            `${b.star} · ${b.body}${b.label ? " · " + b.label : ""} · ${this.name(b.owner)}`,
          ),
        );
      box.append(ul);
      box.append(
        el(
          "p",
          "fd-copy",
          T(
            "El territorio no bloquea el paso ni da ventaja: dice de quién es cada base.",
            "Territory blocks nothing and gives no advantage: it says whose each base is.",
          ),
        ),
      );
    }
    body.append(box);
  }
  /**
   * 1.5.5 · Avisos de cofres forzados en bases propias.
   *
   * Se ven aquí, en Pausa, y no como notificación: el mensajero no avisa de
   * nada, y un aviso que se pierde por el camino sería una mentira. Con la hora
   * de juego y el autor si consta.
   */
  robberyBox(body) {
    const T = (a, b) => this.t(a, b),
      news = this.c.foes?.robberyNews?.() || [];
    if (!news.length) return;
    const box = el("section", "fd-robbery");
    box.append(el("h3", "", T("Cofres forzados", "Forced chests")));
    const ul = el("ul", "fd-list");
    for (const n of news.slice(0, 8)) {
      const day = Math.floor((n.clock || 0) / 86400000),
        rest = Math.max(0, Math.round(((n.clock || 0) % 86400000) / 1000)),
        hh = String(Math.floor(rest / 3600)).padStart(2, "0"),
        mm = String(Math.floor((rest % 3600) / 60)).padStart(2, "0");
      ul.append(
        el(
          "li",
          "fd-row",
          `${n.label || n.body} · ${T("cofre", "chest")} ${String(n.key).replace("box", "")} · ${
            n.name || (n.by ? String(n.by).slice(0, 8) : T("autor no consta", "author unknown"))
          } · ${T("día", "day")} ${day} ${hh}:${mm}`,
        ),
      );
    }
    box.append(ul);
    box.append(
      el(
        "p",
        "fd-copy",
        T(
          "El aviso llega con el registro: si el mensajero lo perdió, no se inventa.",
          "The notice comes with the record: if the messenger lost it, it is not invented.",
        ),
      ),
    );
    body.append(box);
  }
  name(by) {
    if (!by) return "";
    if (by === this.c.by) return this.c.name || by.slice(0, 8);
    return this.c.friends?.book?.name?.(by) || this.c.chat?.book?.name?.(by) || by.slice(0, 8);
  }
  /** Nombre y bandera: el nombre se escribe, la bandera se sortea. */
  foundPanel(body, foot, st) {
    const T = (a, b) => this.t(a, b),
      port = this.port();
    body.append(
      el("h3", "", T("Fundar una facción", "Found a faction")),
      el(
        "p",
        "fd-copy",
        T(
          `Nombre de ${NAME_MIN} a ${NAME_MAX} caracteres. La bandera se sortea: nadie elige «el rojo con rombo».`,
          `${NAME_MIN} to ${NAME_MAX} characters. The flag is drawn at random: nobody picks «red with a diamond».`,
        ),
      ),
    );
    const input = el("input");
    input.type = "text";
    input.maxLength = NAME_MAX;
    input.value = this.text || "";
    input.spellcheck = false;
    input.autocomplete = "off";
    input.setAttribute("aria-label", T("Nombre de la facción", "Faction name"));
    input.oninput = () => (this.text = input.value);
    body.append(input);
    body.append(el("p", "fd-copy", T("La bandera se sortea al fundar.", "The flag is drawn when you found it.")));
    const acts = el("div", "fd-acts"),
      go = this.button(
        "foundGo",
        T("Fundar y empezar a invitar", "Found and start inviting"),
        () => {
          const why = port.act("found", { name: this.text });
          if (why) {
            this.note = reason(why);
            this.build();
            return;
          }
          // Fundar y ver la facción: la pantalla vuelve al estado, con la
          // bandera y la lista, y desde ahí se invita. Meter al jugador en la
          // lista de invitaciones le esconde lo que acaba de crear.
          this.mode = "root";
          this.note = T(
            "Fundada. Invita a tus amigos desde aquí; queda fundada cuando hayáis aceptado tres.",
            "Founded. Invite your friends from here; it is founded once three of you have accepted.",
          );
          this.build();
          return;
          this.mode = "root";
          this.build();
        },
        true,
      );
    acts.append(go);
    body.append(acts);
    foot.append(
      this.button("back", T("Volver", "Back"), () => {
        this.mode = "root";
        this.build();
      }),
    );
  }
  /** Invitar: sólo amigos que aún no estén dentro. */
  invitePanel(body, foot, st) {
    const T = (a, b) => this.t(a, b),
      port = this.port(),
      list = port.candidates();
    body.append(el("h3", "", T("Invitar a un amigo", "Invite a friend")));
    if (!list.length) {
      body.append(
        el(
          "p",
          "fd-copy",
          T(
            "No queda ningún amigo fuera. Una facción sólo crece con amistades ya hechas.",
            "No friend is left outside. A faction only grows with friendships already made.",
          ),
        ),
      );
    } else {
      const ul = el("ul", "fd-list");
      for (const p of list) {
        const row = el("li", "fd-row"),
          left = el("div"),
          right = el("div");
        left.append(el("b", "", p.name));
        const b = this.button("inv:" + p.by, T("Invitar", "Invite"), () => {
          const why = port.act("invite", p.by);
          this.note = why
            ? reason(why)
            : T(`Invitación enviada a ${p.name}.`, `Invitation sent to ${p.name}.`);
          this.build();
        });
        right.append(b);
        row.append(left, right);
        ul.append(row);
      }
      body.append(ul);
    }
    if (this.note) body.append(el("p", "fd-copy", this.note));
    foot.append(
      this.button("back", T("Volver", "Back"), () => {
        this.note = "";
        this.mode = "root";
        this.build();
      }),
    );
  }
  /** Expulsar: con el coste dicho antes, no después. */
  expelPanel(body, foot, st) {
    const T = (a, b) => this.t(a, b),
      port = this.port(),
      others = (st.members || []).filter((m) => m.by !== this.c.by);
    body.append(
      el("h3", "", T("Expulsar a un miembro", "Expel a member")),
      el(
        "p",
        "fd-copy",
        T(
          "Todos lo verán en el registro. Quien sale no podrá volver a esta facción en 3 días de juego.",
          "Everyone will see it in the log. Whoever leaves cannot come back to this faction for 3 game days.",
        ),
      ),
    );
    const ul = el("ul", "fd-list");
    for (const m of others) {
      const row = el("li", "fd-row"),
        left = el("div");
      left.append(el("b", "", this.name(m.by)));
      const b = this.button("exp:" + m.by, T("Expulsar", "Expel"), () => {
        const why = port.act("expel", m.by);
        this.note = why
          ? reason(why)
          : T(`${this.name(m.by)} ha sido expulsado.`, `${this.name(m.by)} has been expelled.`);
        this.mode = "root";
        this.build();
      });
      row.append(left, b);
      ul.append(row);
    }
    if (!others.length) body.append(el("p", "fd-copy", T("No hay nadie más a quien expulsar.", "There is nobody else to expel.")));
    else body.append(ul);
    foot.append(
      this.button("back", T("Volver", "Back"), () => {
        this.note = "";
        this.mode = "root";
        this.build();
      }),
    );
  }
  /** Rango: texto, sin permisos. */
  rankPanel(body, foot, st) {
    const T = (a, b) => this.t(a, b),
      port = this.port();
    body.append(
      el("h3", "", T("Tu rango", "Your rank")),
      el(
        "p",
        "fd-copy",
        T(
          `De ${RANK_MIN} a ${RANK_MAX} caracteres. Se pinta delante de tu nombre y no da permisos: el capitán manda por serlo, no por la etiqueta.`,
          `${RANK_MIN} to ${RANK_MAX} characters. Shown before your name and grants no permissions: the captain leads for being one, not for the label.`,
        ),
      ),
    );
    const input = el("input");
    input.type = "text";
    input.maxLength = RANK_MAX;
    input.value = this.text || "";
    input.spellcheck = false;
    input.autocomplete = "off";
    input.setAttribute("aria-label", T("Rango", "Rank"));
    input.oninput = () => (this.text = input.value);
    body.append(input);
    body.append(
      this.button(
        "rankGo",
        T("Guardar el rango", "Save rank"),
        () => {
          const why = port.act("rank", this.text);
          this.note = why ? reason(why) : T("Rango guardado.", "Rank saved.");
          this.mode = "root";
          this.build();
        },
        true,
      ),
    );
    if (this.note) body.append(el("p", "fd-copy", this.note));
    foot.append(
      this.button("back", T("Volver", "Back"), () => {
        this.note = "";
        this.mode = "root";
        this.build();
      }),
    );
  }
}
