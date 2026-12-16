/** Un solo muestreo de Gamepad API por paso fijo. Los botones son POSICIONES estándar W3C,
 * no cadenas de fabricante. La fuente de entrada cambia por actividad, no por conexión. */
export class PadSampler {
  constructor() {
    this.device = null;
    this.ever = false;
    this.blocked = new Set();
    this.blockedAxes = new Set();
    this.denied = false;
    this.previousAxes = [];
    this.mode = "keys";
    this.preferred = null;
    const pointer = (e) => {
      this.mode = e.pointerType === "touch" ? "touch" : "mouse";
    };
    window.addEventListener("pointerdown", pointer, true);
    window.addEventListener("pointermove", pointer, true);
    window.addEventListener(
      "keydown",
      () => {
        this.mode = "keys";
      },
      true,
    );
    window.addEventListener("gamepadconnected", (e) => {
      this.preferred = e.gamepad.index;
      this.denied = false;
    });
    window.addEventListener("gamepaddisconnected", (e) => {
      if (e.gamepad.index === this.preferred) this.preferred = null;
    });
    window.addEventListener("focus", () => {
      this.denied = false;
    });
  }
  read() {
    if (this.denied) return null;
    let list;
    try {
      list = Array.from(globalThis.navigator?.getGamepads?.() || []).filter((p) => p?.connected);
    } catch {
      this.denied = true;
      return null;
    }
    return (
      list.find((p) => p.index === this.preferred) ||
      list.find((p) => p.mapping === "standard") ||
      list[0] ||
      null
    );
  }
  // Si el jugador sostuvo A, un gatillo o un stick durante la transición, pedir una
  // suelta real antes de usar ESA entrada en la escena nueva; los demás mandos siguen libres.
  requireRelease(p) {
    if (!p) return;
    Array.from(p.buttons || []).forEach((b,i)=>{if(b?.pressed || b?.value>.55)this.blocked.add(i);});
    Array.from(p.axes || []).forEach((v,i)=>{if(Math.abs(v)>.18)this.blockedAxes.add(i);});
  }
  take(previousButtons, touch) {
    const p = this.read(),
      id = p ? (p.index ?? 0) + ":" + (p.id || "std") : null;
    this.lost = this.device !== null && !p && this.mode === "pad";
    if (!p) {
      this.device = null;
      this.blockedAxes.clear();
      this.blocked.clear();
      this.previousAxes = [];
      if (this.mode === "pad") this.mode = touch?.enabled ? "touch" : "keys";
      return null;
    }
    const buttons = Array.from(p.buttons || [], (b) => ({ pressed: !!b?.pressed || (b?.value || 0) > 0.55 }));
    const axes = Array.from(p.axes || [], (n) => (Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0));
    if (id !== this.device) {
      this.blockedAxes.clear();
      this.blocked.clear();
      if (this.ever)
        buttons.forEach((b, i) => {
          if (b.pressed) this.blocked.add(i);
        });
      this.previousAxes = [];
      previousButtons.length = 0;
      this.device = id;
      this.ever = true;
    }
    for (const i of this.blockedAxes) {
      if (Math.abs(axes[i] || 0) <= .18) this.blockedAxes.delete(i);
      else axes[i] = 0;
    }
    for (const i of this.blocked) {
      if (!buttons[i]?.pressed) this.blocked.delete(i);
      else buttons[i].pressed = false;
    }
    if (
      buttons.some((b, i) => b.pressed && !previousButtons[i]) ||
      axes.some((a, i) => Math.abs(a) > 0.23 && Math.abs(a - (this.previousAxes[i] || 0)) > 0.045)
    )
      this.mode = "pad";
    this.previousAxes = axes;
    return { buttons, axes, index: p.index, mapping: p.mapping };
  }
}
export function menuAxis(p) {
  if (!p) return "";
  const ax = (p.axes[0] || 0) + Number(!!p.buttons[15]?.pressed) - Number(!!p.buttons[14]?.pressed);
  const ay = (p.axes[1] || 0) + Number(!!p.buttons[13]?.pressed) - Number(!!p.buttons[12]?.pressed);
  return Math.max(Math.abs(ax), Math.abs(ay)) < 0.55
    ? ""
    : Math.abs(ax) > Math.abs(ay)
      ? ax < 0
        ? "left"
        : "right"
      : ay < 0
        ? "up"
        : "down";
}
