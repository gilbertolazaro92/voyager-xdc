import assert from "node:assert/strict";
import { IntroMusic } from "../src/game/intro_score.js";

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
    music.tick(0, 0.016, false);
    await new Promise((resolve) => setImmediate(resolve));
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

console.log("IntroMusic: respaldo procedural ante fallos síncronos y asíncronos. OK.");
