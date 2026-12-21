import assert from "node:assert/strict";
import { IntroMusic } from "../src/game/intro_score.js";
import { IntroScene } from "../src/game/scene_intro.js";

class Param {
  constructor() { this.value = 0; }
  setValueAtTime(value) { this.value = value; }
  linearRampToValueAtTime(value) { this.value = value; }
}
class Node {
  connect() { return this; }
  disconnect() {}
}
class Gain extends Node {
  constructor() { super(); this.gain = new Param(); }
}
class Oscillator extends Node {
  constructor() { super(); this.frequency = new Param(); this.detune = new Param(); }
  start() {}
  stop() {}
}
class Context {
  constructor() {
    this.state = "running";
    this.currentTime = 0;
    this.destination = new Node();
    this.oscillators = 0;
  }
  createGain() { return new Gain(); }
  createOscillator() { this.oscillators++; return new Oscillator(); }
  createStereoPanner() { const node = new Node(); node.pan = new Param(); return node; }
}

function audio() {
  const context = new Context();
  return { context, hasLevel: () => true, channel: () => new Gain(), unlock() {} };
}

function midi(overrides = {}) {
  return {
    ensureReady() {},
    isReadyFor: () => false,
    loadMidi() {},
    startIntro: () => null,
    stop() {},
    ...overrides,
  };
}

function musicWith(midiEngine) {
  const bus = audio();
  const music = new IntroMusic(bus);
  music.midi = midiEngine;
  return { bus, music };
}

// Un MIDI sano conserva la prioridad y no crea osciladores de respaldo.
{
  const handle = { position: () => 7, stop() {} };
  const { bus, music } = musicWith(midi({ isReadyFor: () => true, startIntro: () => handle }));
  assert.equal(music.tick(6, 0.1, false), 7);
  assert.equal(music.track, handle);
  assert.equal(bus.context.oscillators, 0);
}

// Sin MIDI, o si su inicialización falla, la partitura procedural sigue sonando.
{
  const { bus, music } = musicWith(null);
  music.tick(0, 0.016, false);
  assert.ok(music.track);
  assert.ok(bus.context.oscillators > 0);
}
{
  const { bus, music } = musicWith(midi({ ensureReady() { throw Error("init"); } }));
  assert.doesNotThrow(() => music.tick(0, 0.016, false));
  assert.ok(music.track);
  assert.ok(bus.context.oscillators > 0);
}
{
  const { bus, music } = musicWith(midi({ startIntro() { throw Error("play"); } }));
  assert.doesNotThrow(() => music.tick(0, 0.016, false));
  assert.ok(music.track);
  assert.ok(bus.context.oscillators > 0);
}

// Una carga asíncrona rechazada no debe quedar como unhandledRejection ni
// impedir que la alternativa procedural arranque en el mismo tick.
{
  const unhandled = [];
  const listener = (reason) => unhandled.push(reason);
  process.on("unhandledRejection", listener);
  try {
    const { bus, music } = musicWith(midi({
      ensureReady: () => Promise.reject(Error("ready")),
      isReadyFor: () => true,
      loadMidi: () => Promise.reject(Error("midi")),
    }));
    assert.equal(music.tick(0, 0.016, false), 0);
    assert.equal(music.track, null);
    await new Promise((resolve) => setImmediate(resolve));
    music.tick(0, 0.016, false);
    assert.ok(music.track);
    assert.ok(bus.context.oscillators > 0);
    assert.deepEqual(unhandled, []);
  } finally {
    process.off("unhandledRejection", listener);
  }
}

// Un handle MIDI con un reloj inválido tampoco congela el avance del filme;
// se descarta y el tick siguiente usa la alternativa procedural.
{
  const { bus, music } = musicWith(midi({
    startIntro: () => ({ engine: "midi", position() { throw Error("clock"); }, stop() {} }),
  }));
  assert.equal(music.tick(2, 0.5, false), 2.5);
  assert.equal(music.track, null);
  music.tick(2.5, 0.5, false);
  assert.ok(music.track);
  assert.ok(bus.context.oscillators > 0);
}

// Si ni siquiera Web Audio puede crear la síntesis, la película avanza con dt.
{
  const { bus, music } = musicWith(null);
  bus.context.createGain = () => { throw Error("sin audio"); };
  assert.doesNotThrow(() => music.tick(4, 0.25, false));
  assert.equal(music.track, null);
  assert.equal(music.tick(4.25, 0.25, false), 4.5);
}

// Si AudioBus reemplaza el contexto durante la carga, la promesa antigua no
// puede marcar como listo el nuevo ni dejar la película bloqueada para siempre.
{
  let releaseOld;
  const oldReady = new Promise((resolve) => { releaseOld = resolve; });
  const { bus, music } = musicWith(midi({
    ensureReady: (ctx) => ctx === oldContext ? oldReady : Promise.resolve(false),
    isReadyFor: () => false,
    loadMidi: () => Promise.resolve(new ArrayBuffer(16)),
  }));
  const oldContext = bus.context;
  music.tick(0, 0.25, false);
  assert.equal(music.pendingContext, oldContext);
  bus.context = new Context();
  assert.equal(music.tick(0, 0.25, false), 0, "el contexto nuevo inicia su propia carga");
  assert.equal(music.pendingContext, bus.context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(music.midiFailed, true, "el contexto nuevo sin Worklet usa el respaldo");
  releaseOld(true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(music.pending, null);
  assert.equal(music.midiReady, false, "la carga antigua no reactiva el contexto nuevo");
  assert.equal(music.midiFailed, true);
  assert.equal(music.tick(0, 0.25, false), 0);
  assert.ok(music.track);
  assert.ok(bus.context.oscillators > 0);
  bus.context.currentTime = 0.25;
  const position = music.tick(0, 0.25, false);
  assert.ok(position > 0 && position <= 0.25, "el filme vuelve a avanzar sin retroceder");
  music.stop();
}

// Primera apertura con carga lenta: la película espera al MIDI nuevo en vez de
// avanzar con el tema procedural antiguo. Al estar listo, ambos empiezan en el
// mismo pulso y comparten los 32 segundos, también en una repetición posterior.
{
  let release;
  const ready = new Promise((resolve) => { release = resolve; });
  let readyState = false;
  const starts = [];
  const { bus, music } = musicWith(midi({
    ensureReady: () => ready,
    isReadyFor: () => readyState,
    loadMidi: () => Promise.resolve(new ArrayBuffer(16)),
    startIntro(from, duration) {
      starts.push([from, duration]);
      if (!readyState) return null;
      const at = bus.context.currentTime;
      return {
        engine: "midi",
        from,
        position: () => Math.min(duration, from + Math.max(0, bus.context.currentTime - at)),
        stop() {},
      };
    },
  }));
  assert.equal(music.tick(0, 0.25, false), 0);
  assert.equal(music.track, null, "no debe comenzar el respaldo mientras el MIDI carga");
  assert.equal(bus.context.oscillators, 0, "el primer arranque no debe usar el tema antiguo");
  bus.context.currentTime = 2;
  readyState = true;
  release(true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(music.tick(0, 0.25, false), 0);
  assert.equal(music.track?.engine, "midi");
  assert.deepEqual(starts.at(-1), [0, 32]);
  assert.equal(bus.context.oscillators, 0);
  bus.context.currentTime = 2.5;
  assert.equal(music.tick(0, 0.25, false), 0.5);
  bus.context.currentTime = 34;
  assert.equal(music.tick(0.5, 0.25, false), 32);
  music.stop();
  music.reset();
  bus.context.currentTime = 40;
  assert.equal(music.tick(0, 0.25, false), 0, "la repetición también empieza en el pulso cero");
  assert.equal(music.track?.engine, "midi");
  assert.deepEqual(starts.at(-1), [0, 32]);
  assert.equal(bus.context.oscillators, 0);
  music.stop();
}

// La entrada real de la escena reinicia música y pulso tanto en la primera
// apertura como al repetir desde Créditos.
{
  let resets = 0;
  const scene = {
    music: { reset() { resets++; }, unlock() {} },
    game: { audio: { muted: true } },
    visible: false,
    t: 31,
    index: 4,
    hold: 1,
    cancelHold() { this.hold = 0; },
    sync() {},
  };
  for (let opening = 0; opening < 2; opening++) {
    IntroScene.prototype.startFilm.call(scene);
    assert.equal(scene.phase, "film");
    assert.equal(scene.t, 0);
    assert.equal(scene.index, 0);
    assert.equal(scene.hold, 0);
    assert.equal(resets, opening + 1);
    scene.t = 29;
    scene.index = 3;
    scene.hold = 0.5;
  }
}

// Ocultar/mostrar o silenciar/activar detiene la pista; al reanudar, el MIDI
// vuelve desde el pulso conservado y no desde el principio ni desde otro reloj.
{
  const starts = [];
  const { bus, music } = musicWith(midi({
    isReadyFor: () => true,
    startIntro(from, duration) {
      starts.push([from, duration]);
      const at = bus.context.currentTime;
      return {
        engine: "midi",
        from,
        position: () => Math.min(duration, from + Math.max(0, bus.context.currentTime - at)),
        stop() {},
      };
    },
  }));
  bus.context.currentTime = 10;
  assert.equal(music.tick(4, 0.25, false), 4);
  bus.context.currentTime = 12.5;
  assert.equal(music.tick(4, 0.25, false), 6.5);
  music.stop();
  bus.context.currentTime = 20;
  assert.equal(music.tick(6.5, 0.25, false), 6.5);
  assert.deepEqual(starts.at(-1), [6.5, 32]);
  bus.context.currentTime = 20.75;
  assert.equal(music.tick(6.5, 0.25, false), 7.25);
  music.stop();
}

console.log("IntroMusic: MIDI nuevo desde el primer arranque, reloj compartido y respaldo ante fallos. OK.");
