/** Alternativa semántica al lienzo. Usa las mismas opciones y la misma activación que sus teclas dibujadas. */
export class TitleAccess {
  constructor(scene) {
    this.scene = scene;
    this.nav = globalThis.document?.getElementById?.("titleActions");
    this.live = globalThis.document?.getElementById?.("titleStatus");
    this.buttons = new Map();
    if (!this.nav) return;
    this.nav.addEventListener("keydown", (e) => {
      const id = e.target?.dataset?.action;
      if (!id) return;
      if (["Enter", " ", "Tab"].includes(e.key)) {
        e.stopPropagation();
        if (e.repeat && e.key !== "Tab") e.preventDefault();
        return;
      }
      const opts = this.scene.options(),
        idx = opts.findIndex((o) => o.id === id);
      if (idx < 0) return;
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        const next = (idx + (e.key === "ArrowUp" ? -1 : 1) + opts.length) % opts.length;
        this.buttons.get(opts[next].id)?.focus();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        this.scene.adjust(opts[idx], e.key === "ArrowLeft" ? -1 : 1);
      }
    });
  }
  sync(opts) {
    const n = this.nav;
    if (!n) return;
    const scene = this.scene,
      lang = scene.game.i18n.language;
    if (document.documentElement.lang !== lang) document.documentElement.lang = lang;
    if (n.hidden) n.hidden = false;
    const title = scene.game.i18n.t(scene.mode==="play"?"soloMenu":"flightConsole");
    const edition=scene.game.i18n.t('editionName') + ' · ' + scene.game.version;if(edition&&n.getAttribute("aria-description")!==edition)n.setAttribute("aria-description",edition);
    if (n.getAttribute("aria-label") !== title) n.setAttribute("aria-label", title);
    for (const [id, b] of this.buttons)
      if (!opts.some((o) => o.id === id)) {
        b.remove();
        this.buttons.delete(id);
      }
    opts.forEach((o, k) => {
      let b = this.buttons.get(o.id);
      if (!b) {
        b = document.createElement("button");
        b.type = "button";
        b.dataset.action = o.id;
        const current = () => scene.options().findIndex((opt) => opt.id === o.id);
        b.addEventListener("focus", () => {
          const idx = current();
          if (idx >= 0) scene.index = idx;
        });
        b.addEventListener("click", () => {
          const idx = current();
          if (["root","play"].includes(scene.mode) && !scene.game.crewPanel?.active && !scene.game.desk?.active && !scene.game.settings?.active && scene.game.engine.scene === scene && idx >= 0) {
            scene.index = idx;
            scene.activate(scene.options()[idx]);
          }
        });
        n.insertBefore(b, n.children[k] || null);
        this.buttons.set(o.id, b);
      }
      const disabled=String(!!o.disabled);if(b.getAttribute('aria-disabled')!==disabled)b.setAttribute('aria-disabled',disabled);
      if (b.textContent !== o.label) b.textContent = o.label;
    });
  }
  hide() {
    if (this.nav && !this.nav.hidden) {
      if (this.nav.contains(document.activeElement)) this.scene.game.canvas.focus({ preventScroll: true });
      this.nav.hidden = true;
    }
    if (this.live) this.live.textContent = "";
  }
  notice(text) {
    if (this.live) this.live.textContent = text;
  }
}
