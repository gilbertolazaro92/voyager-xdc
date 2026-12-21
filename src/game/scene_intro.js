/** Primera apertura y repetición desde Créditos. Esta escena no entra en GameScene,
 * no elige una semilla y no llama a ningún método de escritura de SaveSystem. */
import { FirstOpening } from "./intro_state.js";
import { FILM_SECONDS, IntroMusic } from "./intro_score.js";
import { showCabin, cabinLayout, filmKeys } from "./intro_cabin.js";
import { FilmProjection, captionAt } from "./intro_film.js";
const now = () => performance.now() / 1000;
const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
export class IntroScene {
  constructor(game, storage) {
    this.game = game;
    this.opening = new FirstOpening(storage);
    this.music = new IntroMusic(game.audio);
    this.nav = document.getElementById?.("introActions");
    this.status = document.getElementById?.("introCaption");
    this.buttons = new Map();
    this.phase = "off";
    this.onHide = () => this.visibility(true);
    this.onShow = () => this.visibility();
    this.onBlur = () => this.cancelHold();
    this.gesture = () => {
      if (this.active && this.game.worldVisible && this.phase === "film" && !this.game.audio.muted)
        this.music.unlock();
    };
  }
  get soundWaiting() {
    const a = this.game.audio;
    return this.phase === "film" && a.hasLevel("music") && !!a.context && a.context.state !== "running";
  }
  get es() {
    return this.game.i18n.language === "es";
  }
  get active() {
    return this.game.engine?.scene === this;
  }
  automatic() {
    this.next = this.opening.gate(this.game.saves);
    if (this.next === "ready") this.game.i18n.language = this.opening.pending;
    return this.next !== "title";
  }
  replay() {
    this.next = "repeat";
    this.game.engine.setScene("intro");
  }
  enter() {
    this.phase = this.next || "choose";
    this.repeating = this.phase === "repeat";
    this.t = 0;
    this.index = 0;
    this.hold = 0;
    this.heldBy = null;
    this.visible = this.game.worldVisible;
    this.last = now();
    this.F = null;
    this.spoken = null;
    this.hoverX = this.game.mouse.x;
    this.hoverY = this.game.mouse.y;
    this.game.touch.setActive(false);
    window.addEventListener("pagehide", this.onHide);
    window.addEventListener("pageshow", this.onShow);
    window.addEventListener("blur", this.onBlur);
    this.game.canvas.addEventListener("pointerup", this.gesture);
    window.addEventListener("keydown", this.gesture);
    if (this.repeating) this.startFilm();
    else this.sync();
  }
  exit() {
    this.music.stop();
    this.cancelHold();
    window.removeEventListener("pagehide", this.onHide);
    window.removeEventListener("pageshow", this.onShow);
    window.removeEventListener("blur", this.onBlur);
    this.game.canvas.removeEventListener("pointerup", this.gesture);
    window.removeEventListener("keydown", this.gesture);
    if (this.nav) {
      if (this.nav.contains(document.activeElement)) this.game.canvas.focus({ preventScroll: true });
      this.nav.hidden = true;
      this.nav.replaceChildren();
    }
    this.buttons.clear();
    if (this.status) this.status.textContent = "";
    this.phase = "off";
    this.F = this.film = this.cabin = null;
  }
  visibility(force = false) {
    if (!this.active) return;
    const visible = !force && this.game.worldVisible;
    if (this.visible === visible) return;
    if (!visible) {
      if (this.phase === "film") this.advance();
      this.music.stop();
      this.cancelHold();
    }
    this.visible = visible;
    this.last = now();
    if (this.nav) this.nav.hidden = !visible;
  }
  cancelHold() {
    this.heldBy = null;
    this.hold = 0;
  }
  startHold(id) {
    if (this.phase === "film" && this.visible && !this.heldBy) {
      this.heldBy = id;
      this.heldAt = now();
      this.hold = 0;
    }
  }
  startFilm() {
    this.music.reset();
    this.phase = "film";
    this.index = 0;
    this.t = 0;
    this.cancelHold();
    this.last = now();
    this.film = new FilmProjection(this);
    this.cabin = null;
    this.F = null;
    if (!this.game.audio.muted) this.music.unlock();
    if (this.visible) this.advance();
    this.sync();
  }
  activate(id) {
    if (!this.visible || !this.active) return;
    if (id === "sound") {
      if (this.phase === "film") this.advance();
      const a = this.game.audio;
      if (this.soundWaiting) {
        this.music.unlock();
      } else {
        a.toggleMute();
        if (a.muted) this.music.stop();
        else this.music.unlock();
      }
      this.sync();
      return;
    }
    if (this.phase === "choose" && (id === "es" || id === "en")) {
      this.opening.begin(id);
      this.game.i18n.setLanguage(id);this.game.editionTitle();
      this.startFilm();
    } else if (this.phase === "ready" && id === "begin") {
      this.game.i18n.setLanguage(this.opening.pending);this.game.editionTitle();
      this.startFilm();
    }
  }
  finish() {
    if (!this.active) return;
    if (!this.repeating) this.opening.finish();
    this.game.engine.setScene("title");
  }
  advance() {
    const stamp = now(),
      dt = Math.max(0, stamp - this.last);
    this.last = stamp;
    this.t = this.music.tick(this.t, dt, this.game.audio.muted);
  }
  actions() {
    return this.phase === "film"
      ? ["skip", "sound"]
      : this.phase === "ready"
        ? ["begin", "sound"]
        : ["es", "en", "sound"];
  }
  layout() {
    const r = this.game.renderer;
    return this.phase === "film"
      ? filmKeys(r.width, r.height, this)
      : cabinLayout(r.width, r.height, this.phase === "ready");
  }
  labels() {
    return {
      es: "Español",
      en: "English",
      begin: this.es ? "Comenzar" : "Begin",
      skip: this.es ? "Mantén un segundo para saltar" : "Hold for one second to skip",
      sound:
        this.phase === "choose"
          ? this.game.audio.muted
            ? "Activar sonido / Unmute"
            : "Silenciar / Mute"
          : this.game.audio.muted || this.soundWaiting
            ? this.es
              ? "Activar sonido"
              : "Unmute"
            : this.es
              ? "Silenciar"
              : "Mute",
    };
  }
  move(delta, focus = false) {
    const ids = this.actions();
    this.index = (this.index + delta + ids.length) % ids.length;
    if (focus) this.buttons.get(ids[this.index])?.focus({ preventScroll: true });
  }
  makeButton(id) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.intro = id;
    if (id === "es" || id === "en") b.lang = id;
    const select = () => {
      const n = this.actions().indexOf(id);
      if (n >= 0) this.index = n;
    };
    b.addEventListener("focus", select);
    b.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "touch") select();
      if (id === "skip" && this.heldBy === "p" + e.pointerId) {
        const r = b.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom)
          this.cancelHold();
      }
    });
    b.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      select();
      if (e.pointerType === "touch") {
        this.game.touchDetected = true;
        this.game.touch.enabled = true;
      }
      if (id === "skip") {
        this.startHold("p" + e.pointerId);
        try {
          b.setPointerCapture(e.pointerId);
        } catch {}
      }
    });
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(ev, (e) => {
        if (this.heldBy === "p" + e.pointerId) this.cancelHold();
      });
    b.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"].includes(e.key)) {
        e.stopPropagation();
        e.preventDefault();
        this.move(["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1, true);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.stopPropagation();
        if (e.repeat || id === "skip") e.preventDefault();
        if (!e.repeat && id === "skip") this.startHold("dom:" + e.key);
      }
    });
    b.addEventListener("keyup", (e) => {
      if (this.heldBy === "dom:" + e.key) this.cancelHold();
    });
    b.addEventListener("blur", () => {
      if (this.heldBy?.startsWith("dom:")) this.cancelHold();
    });
    b.addEventListener("click", () => {
      if (id !== "skip") this.activate(id);
    });
    return b;
  }
  sync() {
    const nav = this.nav;
    if (!nav) return;
    const ids = this.actions(),
      labels = this.labels(),
      g = this.game,
      F = this.F || this.layout();
    nav.hidden = !this.visible;
    nav.setAttribute(
      "aria-label",
      this.phase === "choose" ? "Idioma / Language" : this.es ? "Presentación" : "Presentation",
    );
    if (document.documentElement.lang !== g.i18n.language) document.documentElement.lang = g.i18n.language;
    for (const [id, b] of this.buttons)
      if (!ids.includes(id)) {
        if (b === document.activeElement) g.canvas.focus({ preventScroll: true });
        b.remove();
        this.buttons.delete(id);
      }
    ids.forEach((id, i) => {
      let b = this.buttons.get(id);
      if (!b) {
        b = this.makeButton(id);
        nav.insertBefore(b, nav.children[i] || null);
        this.buttons.set(id, b);
      }
      if (b.textContent !== labels[id]) b.textContent = labels[id];
      if (id === "sound") b.setAttribute("aria-pressed", String(!g.audio.muted));
      const r = id === "sound" ? F.sound : id === "skip" ? F.skip : F.keys[i],
        sx = g.cajaW / g.renderer.width,
        sy = g.cajaH / g.renderer.height;
      const pos = [g.cajaX + r.x * sx, g.cajaY + r.y * sy, r.w * sx, r.h * sy].map((v) => v.toFixed(2) + "px");
      const key = pos.join(";");
      if (b.dataset.pos !== key) {
        [b.style.left, b.style.top, b.style.width, b.style.height] = pos;
        b.dataset.pos = key;
      }
    });
    const text = this.phase === "film" ? captionAt(this.t, g.i18n.language).join(" ") : "";
    if (text !== this.spoken) {
      this.spoken = text;
      if (this.status) this.status.textContent = text;
    }
  }
  update(dt, input) {
    this.visibility();
    if (!this.visible) return;
    const c = this.game.controls,
      ids = this.actions(),
      F = this.layout();
    if (input.wasPressed("m")) {
      this.activate("sound");
      return;
    }
    const neg = c.nav === "left" || c.nav === "up" || c.anyPressed(["arrowup", "arrowleft", "w", "a"]),
      pos = c.nav === "right" || c.nav === "down" || c.anyPressed(["arrowright", "arrowdown", "s", "d"]);
    if (neg || pos) this.move(neg ? -1 : 1);
    const moved = this.hoverX !== c.mouse.x || this.hoverY !== c.mouse.y;
    this.hoverX = c.mouse.x;
    this.hoverY = c.mouse.y;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i],
        r = id === "sound" ? F.sound : id === "skip" ? F.skip : F.keys[i];
      if (moved && c.hovering(r)) this.index = i;
      if (c.clicked(r)) {
        this.index = i;
        if (id === "skip") {
          if (c.touch.tap.down) this.startHold("touch");
          else if (c.mouse.down) this.startHold("mouse");
        } else {
          this.activate(id);
          return;
        }
      }
    }
    if (this.phase !== "film") {
      if (c.confirmPressed()) this.activate(ids[this.index]);
      return;
    }
    if (c.confirmPressed() && this.index === 1) {
      this.activate("sound");
      return;
    }
    if (input.wasPressed("escape")) this.startHold("key:escape");
    if (c.padEdge(1)) this.startHold("pad:1");
    if (this.index === 0) {
      for (const k of [" ", "enter"]) if (input.wasPressed(k)) this.startHold("key:" + k);
      if (c.padEdge(0)) this.startHold("pad:0");
    }
    if (this.heldBy) {
      const id = this.heldBy;
      if (
        (id.startsWith("key:") && !input.isDown(id.slice(4))) ||
        (id.startsWith("pad:") && !c.pad()?.buttons[+id.slice(4)]?.pressed) ||
        (id === "mouse" && (!c.mouse.down || !c.mouse.overRect(F.skip))) ||
        (id === "touch" && (!c.touch.tap.down || !inside(c.touch.tap, F.skip)))
      )
        this.cancelHold();
      else this.hold = Math.min(1, now() - this.heldAt);
    }
    this.advance();
    if (this.t >= FILM_SECONDS || this.hold >= 1) this.finish();
  }
  render(r) {
    this.visibility();
    if (!this.visible) return;
    const c = r.ctx,
      w = r.width,
      h = r.height;
    this.F =
      this.phase === "film" ? this.film.render(c, w, h, this.t) : showCabin(c, w, h, this, this.phase === "ready");
    this.sync();
  }
}
