import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/audio/manifest.json"), "utf8"));
const assetsMap = {};
for (const kind of ["effects", "beds", "tones"]) {
  for (const [id, rec] of Object.entries(manifest[kind] || {})) assetsMap[id] = rec.path;
}
globalThis.VOYAGER_AUDIO_ASSETS = assetsMap;

const { AudioBus } = await import("../src/core/audio.js");

const makeGain = () => ({
  gain: {
    value: 0,
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {},
    cancelAndHoldAtTime() {},
    setTargetAtTime(v) { this.value = v; },
  },
  connect() {},
  disconnect() {},
});

const makeCtx = (decodeImpl) => {
  const started = [];
  const oscs = [];
  return {
    state: "running",
    currentTime: 1,
    destination: {},
    started,
    oscs,
    addEventListener() {},
    createGain: makeGain,
    createOscillator() {
      const osc = { type: "sine", frequency: { value: 0 }, connect() {}, disconnect() {}, start() { oscs.push(osc); }, stop() {} };
      return osc;
    },
    createStereoPanner: () => ({
      pan: { value: 0, setTargetAtTime(v) { this.value = v; } },
      connect() {},
      disconnect() {},
    }),
    createBuffer: (ch, len, sr) => {
      const data = new Float32Array(len);
      return { numberOfChannels: ch, length: len, sampleRate: sr, duration: len / sr, getChannelData: () => data };
    },
    createBufferSource() {
      const src = {
        buffer: null,
        loop: false,
        playbackRate: { value: 1, setTargetAtTime(v) { this.value = v; } },
        onended: null,
        connect() {},
        disconnect() {},
        stop() {},
        start(when = 0, offset = 0, duration) {
          if (!src.buffer) throw new Error("buffer vacío");
          if (offset < 0 || offset >= src.buffer.duration) {
            throw new RangeError(`offset ${offset} >= ${src.buffer.duration}`);
          }
          started.push({ buffer: src.buffer, when, offset, duration, loop: src.loop });
        },
      };
      return src;
    },
    decodeAudioData: decodeImpl,
  };
};

const prevFetch = globalThis.fetch;
try {
  const goodBuf = { length: 128, duration: 0.2, sampleRate: 44100 };
  const shortBed = { length: 64, duration: 0.15, sampleRate: 44100 };
  let mode = "ok";
  let calls = 0;

  globalThis.fetch = () => {
    calls++;
    if (mode === "throwSync") throw new Error("blocked");
    if (mode === "http") return Promise.resolve({ ok: false, status: 404 });
    if (mode === "reject") return Promise.reject(new Error("offline"));
    return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) });
  };

  const bus = new AudioBus();
  bus.context = makeCtx(() =>
    mode === "empty" ? Promise.resolve({ length: 0, duration: 0 }) : Promise.resolve(goodBuf),
  );
  bus.setWorld(true);

  // 1. Primera reproducción usa síntesis mientras carga el clip externo
  assert.equal(bus.play("bootRock"), true);
  assert.notEqual(bus.context.started[0].buffer, goodBuf);
  const resolved = await bus.loadAsset("bootRock");
  assert.equal(resolved, goodBuf);
  assert.equal(bus.assetBuffers.get("bootRock"), goodBuf);
  assert.equal(bus.assetLoads.has("bootRock"), false);
  bus.context.currentTime = 2;
  assert.equal(bus.play("bootRock"), true);
  assert.equal(bus.context.started[1].buffer, goodBuf);

  // 2. Cambio en caliente de cama sintetizada a cama externa corta en motorR
  bus.context.decodeAudioData = () =>
    mode === "empty"
      ? Promise.resolve({ length: 0, duration: 0 })
      : Promise.resolve(shortBed);
  bus.bed("motorR", "turbine", 0.5, 1, 0.2);
  assert.equal(bus.loops.get("motorR").externalAsset, false);
  await bus.loadAsset("turbine");
  bus.bed("motorR", "turbine", 0.5, 1, 0.2);
  assert.equal(bus.loops.get("motorR").externalAsset, true);
  const motorStart = bus.context.started.at(-1);
  assert.ok(motorStart.offset >= 0 && motorStart.offset < shortBed.duration);

  // 3. driveJet con cambio en mitad del vuelo hacia buffer corto no excede duración
  bus.driveJet(0.8);
  bus.assetBuffers.set("jet", { length: 32, duration: 0.05, sampleRate: 44100 });
  bus.context.currentTime = 2.08;
  bus.driveJet(0.8);
  const shortJet = bus.context.started.find((s) => s.buffer.duration === 0.05);
  assert.ok(shortJet && shortJet.duration <= 0.05 && shortJet.offset === 0);
  bus.stopJet();

  // 4. Fallos HTTP, red rechazada, buffer vacío y throw síncrono degradan a síntesis sin fugas
  for (const [id, m] of [
    ["mineOre", "http"],
    ["acRay", "reject"],
    ["wall", "empty"],
    ["mineStone", "throwSync"],
  ]) {
    mode = m;
    const pending = bus.loadAsset(id);
    if (pending) assert.equal(await pending, null);
    assert.ok(bus.assetFailures.has(id), m);
    assert.equal(bus.assetLoads.has(id), false, m);
    const prevCalls = calls;
    assert.equal(bus.loadAsset(id), null);
    assert.equal(calls, prevCalls);
    assert.ok(bus.buffer(id));
  }

  // 5. Reemplazo de AudioContext descarta buffers/promesas/fallos previos y recarga
  mode = "ok";
  let resolveOld;
  let markDecodeStarted;
  const decodeStarted = new Promise((r) => { markDecodeStarted = r; });
  const staleCtx = makeCtx(() => new Promise((r) => { resolveOld = r; markDecodeStarted(); }));
  bus.context = staleCtx;
  const stalePromise = bus.loadAsset("hatchOpen");
  await decodeStarted;
  const newCtx = makeCtx(() => Promise.resolve(goodBuf));
  bus.context = newCtx;
  bus.primeAssets();
  assert.equal(bus.assetBuffers.size, 0);
  assert.equal(bus.assetFailures.size, 0);
  assert.equal(bus.primedContext, newCtx);
  resolveOld({ length: 10, duration: 0.1 });
  assert.equal(await stalePromise, null);
  assert.equal(await bus.loadAsset("mineOre"), goodBuf);
  assert.equal(bus.assetBuffers.get("mineOre"), goodBuf);

  // 6. tone(..., cue): respaldo a oscilador en frío, BufferSource al cargar, y oscilador intacto sin cue
  assert.ok(assetsMap.robotBeam);
  const toneBus = new AudioBus();
  const toneCtx = makeCtx(() => Promise.resolve(goodBuf));
  toneBus.context = toneCtx;
  toneBus.setWorld(true);
  toneBus.tone(394, 0.12, "triangle", 0.16, "world", "field", "robotBeam");
  assert.equal(toneCtx.oscs.length, 1);
  assert.equal(toneCtx.oscs[0].frequency.value, 394);
  const toneBuf = await toneBus.loadAsset("robotBeam");
  assert.equal(toneBuf, goodBuf);
  const beforeStarted = toneCtx.started.length;
  toneBus.tone(394, 0.12, "triangle", 0.16, "world", "field", "robotBeam");
  assert.equal(toneCtx.oscs.length, 1);
  assert.equal(toneCtx.started.length, beforeStarted + 1);
  assert.equal(toneCtx.started.at(-1).buffer, goodBuf);
  toneBus.tone(407, 0.24, "sine", 0.09, "ui", "ui");
  assert.equal(toneCtx.oscs.length, 2);
  assert.equal(toneCtx.oscs[1].frequency.value, 407);

  // 6b. master scaling on buffered tone matches oscillator mute/gain control
  const prevMaster = toneBus.master;
  toneBus.master = 0.5;
  let capturedGain = null;
  const origGraph = toneBus.graph.bind(toneBus);
  toneBus.graph = (src, amp, pan, group, rank, family) => {
    capturedGain = amp;
    return origGraph(src, amp, pan, group, rank, family);
  };
  toneBus.tone(394, 0.12, "triangle", 0.14, "world", "field", "robotBeam");
  assert.ok(Math.abs(capturedGain - (0.5 * 0.14) / 0.28) < 1e-6);
  toneBus.graph = origGraph;
  toneBus.master = prevMaster;

  // 7. UI-group bed ("warpTravel") survives clear("world") and stops on full clear(),
  //    and "warpArrive" plays cleanly while world audio is paused.
  const warpBus = new AudioBus(null);
  const warpCtx = makeCtx(() => Promise.resolve(goodBuf));
  warpBus.context = warpCtx;
  warpBus.visible = true;
  warpBus.setWorld(false);
  warpBus.bed("warp", "warpTravel", 0.36, 0.85, 0, "ui");
  assert.ok(warpBus.loops.has("warp"));
  assert.equal(warpBus.loops.get("warp").group, "ui");
  warpBus.clear("world");
  assert.ok(warpBus.loops.has("warp"));
  assert.equal(warpBus.play("warpArrive", 0.78), true);
  warpBus.clear();
  assert.equal(warpBus.loops.has("warp"), false);

  // 8. stopMorph() only stops active morph* voices and leaves other UI cues alive.
  const morphBus = new AudioBus(null);
  morphBus.context = makeCtx(() => Promise.resolve(goodBuf));
  morphBus.visible = true;
  morphBus.setWorld(false);
  assert.equal(morphBus.play("morphSeal", 0.8), true);
  assert.equal(morphBus.play("warpArrive", 0.7), true);
  assert.equal(morphBus.voices.size, 2);
  morphBus.stopMorph();
  assert.equal(morphBus.voices.size, 1);
  assert.equal([...morphBus.voices][0].id, "warpArrive");
  morphBus.clear();

  console.log("AudioLoader: carga, respaldo, errores, camas cortas, tonos, viaje ui, morph y cambio de contexto. OK.");
} finally {
  globalThis.fetch = prevFetch;
}
