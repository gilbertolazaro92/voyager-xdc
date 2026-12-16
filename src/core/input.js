/** Keyboard and pointer input with per-frame pressed/released edges. */
export class InputController {
  constructor(target = window, pointerTarget = target) {
    this.target = target;
    this.pointerTarget = pointerTarget;
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.pointer = { x: 0, y: 0, dx: 0, dy: 0, down: false, pressed: false, released: false };
    this.keydown = (event) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
      if (event.repeat && !this.down.has(key)) return; // no rearmar una tecla cancelada al perder el foco
      if (!this.down.has(key)) this.pressed.add(key);
      this.down.add(key);
    };
    this.keyup = (event) => {
      const key = event.key.toLowerCase();
      this.down.delete(key); this.released.add(key);
    };
    this.pointermove = (event) => this.setPointer(event);
    this.pointerdown = (event) => { this.setPointer(event); this.pointer.dx = 0; this.pointer.dy = 0; this.pointer.down = true; this.pointer.pressed = true; };
    this.pointerup = (event) => { this.setPointer(event); this.pointer.down = false; this.pointer.released = true; };
    target.addEventListener("keydown", this.keydown, { passive: false });
    target.addEventListener("keyup", this.keyup);
    pointerTarget.addEventListener("pointermove", this.pointermove);
    pointerTarget.addEventListener("pointerdown", this.pointerdown);
    pointerTarget.addEventListener("pointerup", this.pointerup);
    pointerTarget.addEventListener("pointercancel", this.pointerup);
  }

  setPointer(event) {
    const rect = this.pointerTarget.getBoundingClientRect?.();
    const nextX = rect ? event.clientX - rect.left : event.clientX;
    const nextY = rect ? event.clientY - rect.top : event.clientY;
    this.pointer.dx += nextX - this.pointer.x;
    this.pointer.dy += nextY - this.pointer.y;
    this.pointer.x = nextX; this.pointer.y = nextY;
  }
  isDown(key) { return this.down.has(String(key).toLowerCase()); }
  wasPressed(key) { return this.pressed.has(String(key).toLowerCase()); }
  wasReleased(key) { return this.released.has(String(key).toLowerCase()); }
  endStep() {
    this.pressed.clear(); this.released.clear();
    this.pointer.dx = 0; this.pointer.dy = 0;
    this.pointer.pressed = false; this.pointer.released = false;
  }
  cancelHeld() {
    this.down.clear();
    this.pointer.down = false;
    this.endStep();
  }
  destroy() {
    this.target.removeEventListener("keydown", this.keydown);
    this.target.removeEventListener("keyup", this.keyup);
    this.pointerTarget.removeEventListener("pointermove", this.pointermove);
    this.pointerTarget.removeEventListener("pointerdown", this.pointerdown);
    this.pointerTarget.removeEventListener("pointerup", this.pointerup);
    this.pointerTarget.removeEventListener("pointercancel", this.pointerup);
  }
}
