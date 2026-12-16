/**
 * Terminator 2D Engine — lifecycle and deterministic fixed-step loop.
 * A scene implements enter(engine), update(dt, input), render(renderer), exit().
 */
import { diagnostics } from "./diagnostics.js";

export class GameEngine {
  constructor({ canvas, input, renderer, step = 1 / 60, maxFrame = 0.1, graphics = null }) {
    if (!canvas || !input || !renderer) throw new Error("Engine needs canvas, input, and renderer");
    this.canvas = canvas;
    this.input = input;
    this.renderer = renderer;
    this.graphics = graphics;
    this.fixedStep = step;
    this.maxFrame = maxFrame;
    this.scenes = new Map();
    this.scene = null;
    /**
     * Se llama despues de cada paso de simulacion (puede haber varios por
     * fotograma). Los mandos lo usan para cerrar su paso: si solo se cerrara
     * una vez por fotograma, un fotograma largo con dos pasos repetiria la
     * misma pulsacion dos veces (entrar y salir de la nave de golpe).
     */
    this.onStep = null;
    this.running = false;
    this.previousTime = 0;
    this.accumulator = 0;
    this.frame = this.frame.bind(this);
  }

  registerScene(name, scene) {
    if (!name || !scene || typeof scene.update !== "function" || typeof scene.render !== "function") {
      throw new TypeError("Scene requires a name, update(dt,input), and render(renderer)");
    }
    this.scenes.set(name, scene);
    return this;
  }

  // Una cubierta temporal recibe los pasos y el dibujo. La escena ya preparada no sale
  // ni vuelve a entrar al descubrirse: una carga o recuperación no puede aplicarse dos veces.
  cover(layer) {
    if (this.covered || !this.scene) throw new Error("Scene is already covered or missing");
    this.covered = this.scene;
    this.scene = layer;
  }
  uncover(layer) {
    if (layer !== this.scene || !this.covered) return;
    this.scene = this.covered;
    this.covered = null;
    layer.exit?.(this);
  }
  setScene(name) {
    const next = this.scenes.get(name);
    if (!next) throw new Error(`Unknown scene: ${name}`);
    if (this.covered) this.uncover(this.scene);
    this.scene?.exit?.();
    this.scene = next;
    this.scene.enter?.(this);
  }

  start(sceneName) {
    if (sceneName) this.setScene(sceneName);
    if (!this.scene) throw new Error("Register and select a scene before start()");
    if (this.running) return;
    this.running = true;
    this.previousTime = 0;
    requestAnimationFrame(this.frame);
  }

  stop() { this.running = false; }

  frame(timestamp) {
    if (!this.running) return;
    if (!this.previousTime) this.previousTime = timestamp;
    const elapsed = Math.min(this.maxFrame, Math.max(0, (timestamp - this.previousTime) / 1000));
    this.previousTime = timestamp;
    this.accumulator += elapsed;
    let iterations = 0;
    while (this.accumulator >= this.fixedStep && iterations < 6) {
      this.beforeStep?.(this.fixedStep);
      if(diagnostics.enabled){
        const end=diagnostics.start("simulation.update");
        try{this.scene.update(this.fixedStep,this.input);}finally{end();}
        diagnostics.add("simulation.steps");
      }else this.scene.update(this.fixedStep,this.input);
      // Edge-triggered inputs belong to the first simulation step only.
      this.input.endStep();
      this.onStep?.();
      this.accumulator -= this.fixedStep;
      iterations++;
    }
    // La limitación afecta sólo a la presentación: la simulación fija y la entrada siguen a 60 Hz.
    if (this.graphics?.shouldRender && !this.graphics.shouldRender(timestamp)) {
      requestAnimationFrame(this.frame);
      return;
    }
    this.graphics?.prepareRender?.();
    if(diagnostics.enabled){
      const end=diagnostics.start("engine.render");
      try{
        this.renderer.beginFrame();
        this.scene.render(this.renderer,this.accumulator/this.fixedStep);
        this.renderer.endFrame();
      }finally{end();}
      diagnostics.add("render.frames");
    }else{
      this.renderer.beginFrame();
      this.scene.render(this.renderer,this.accumulator/this.fixedStep);
      this.renderer.endFrame();
    }
    this.graphics?.recordRender?.(timestamp);
    requestAnimationFrame(this.frame);
  }
}
