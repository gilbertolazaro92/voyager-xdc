/** El gesto sólo compromete una operación al soltar. Un arrastre fuera del panel,
 * segundo dedo, pérdida de foco/captura o cambio de página no suelta objetos al mundo. */
export class PackPointer {
  constructor(canvas, layout, size) {
    this.reset();
    const point = (e) => {
      const r = canvas.getBoundingClientRect(),
        g = size();
      return {
        x: ((e.clientX - r.left) * g.width) / r.width,
        y: ((e.clientY - r.top) * g.height) / r.height,
      };
    };
    const hit = (p, ui) =>
      ui?.targets.find((r) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h)?.key;
    canvas.addEventListener("pointerdown", (e) => {
      const ui = layout();
      if (!ui || (e.button != null && e.button !== 0)) return;
      if (this.hold || e.isPrimary === false) {
        this.reset();
        return;
      }
      const p = point(e),
        key = hit(p, ui);
      if (!key) return;
      this.hold = { id: e.pointerId, key, stamp: ui.stamp, over: key, start: p, drag: false };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    });
    const move = (e) => {
      const h = this.hold;
      if (!h || h.id !== e.pointerId) return;
      const p = point(e);
      h.p = p;
      h.over = hit(p, layout());
      h.drag ||= Math.hypot(p.x - h.start.x, p.y - h.start.y) > 4;
    };
    const up = (e) => {
      const h = this.hold;
      if (!h || h.id !== e.pointerId) return;
      move(e);
      this.hold = null;
      const ui = layout();
      if (!ui || ui.stamp !== h.stamp || !h.over) return;
      // Se apunta también el punto: el fotograma que recoja el gesto puede llegar
      // después de que el dedo se haya movido, y un botón de la ficha —«Sistemas»,
      // «A favorito», ordenar— sólo responde si el gesto fue sobre él.
      const at = h.start;
      if (h.key === h.over && !h.drag) this.events.push({ key: h.key, stamp: h.stamp, at });
      else if (h.key !== h.over && h.key.startsWith("slot:") && h.over.startsWith("slot:"))
        this.events.push({ from: h.key, key: h.over, stamp: h.stamp, at });
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    window.addEventListener("pointerup", up);
    const cancel = (e) => {
      if (e.pointerId === this.hold?.id) this.reset();
    };
    canvas.addEventListener("lostpointercapture", cancel);
    canvas.addEventListener("pointercancel", cancel);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", () => this.reset());
  }
  reset() {
    this.hold = null;
    this.events = [];
  }
}
