/** Pruebas headless de Fase C: integridad de los 12 MIDI, SF2 recortado,
 * bundle Apache-2.0 de spessasynth y respaldo automático en MidiMusicEngine. */
import A from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { BIOME_MUSIC } from "../src/game/biome_music.js";
import { MidiMusicEngine } from "../src/game/midi_music.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function makeGain() {
  return {
    gain: {
      value: 0,
      setValueAtTime(v) { this.value = v; },
      linearRampToValueAtTime(v) { this.value = v; },
      cancelScheduledValues() {},
      cancelAndHoldAtTime() {},
    },
    connect() {},
    disconnect() {},
  };
}

function makeCtx({ worklet = true, addModuleImpl = () => Promise.resolve() } = {}) {
  return {
    state: "running",
    currentTime: 2.0,
    createGain: makeGain,
    ...(worklet ? { audioWorklet: { addModule: addModuleImpl } } : {}),
  };
}

async function run() {
  // 1. Manifiesto, 12 MIDI, SF2 MIT y vendor Apache-2.0 verificados por SHA-256
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/audio/music-manifest.json"), "utf8"));
  const expectedIds = [...Object.keys(BIOME_MUSIC), "CAVE", "COMBAT", "INTRO"].sort();
  A.deepEqual(Object.keys(manifest.tracks).sort(), expectedIds);
  const declaredProgs = new Set(Object.values(manifest.roles).map(r => r.program));
  for (const [id, info] of Object.entries(manifest.tracks)) {
    const buf = fs.readFileSync(path.join(ROOT, info.path));
    A.equal(buf.subarray(0, 4).toString("ascii"), "MThd", `cabecera MIDI inválida: ${id}`);
    A.equal(buf.length, info.bytes, `tamaño distinto: ${id}`);
    A.equal(sha256(buf), info.sha256, `hash SHA-256 inválido: ${id}`);
    A.equal(info.loop, id !== "INTRO");
    A.ok(info.noteCount > 0 && info.durationSeconds > 10);
    for (const p of info.programs) A.ok(declaredProgs.has(p), `programa no declarado en ${id}: ${p}`);
  }
  const sfBuf = fs.readFileSync(path.join(ROOT, manifest.soundfont.path));
  A.equal(sfBuf.subarray(0, 4).toString("ascii"), "RIFF");
  A.equal(sfBuf.subarray(8, 12).toString("ascii"), "sfbk");
  const ifilPos = sfBuf.indexOf("ifil");
  A.ok(ifilPos > 0);
  A.equal(sfBuf.readUInt16LE(ifilPos + 8), 3, "se esperaba SF3 (ifil major=3)");
  A.equal(sha256(sfBuf), manifest.soundfont.outputSha256);
  A.equal(manifest.soundfont.license, "MIT");
  A.equal(manifest.soundfont.presets.length, 10);
  A.ok(fs.readFileSync(path.join(ROOT, manifest.soundfont.licensePath), "utf8").includes("Frank Wen"));

  A.equal(manifest.engine.license, "Apache-2.0");
  const clientBuf = fs.readFileSync(path.join(ROOT, manifest.engine.clientPath));
  const procBuf = fs.readFileSync(path.join(ROOT, manifest.engine.processorPath));
  A.equal(sha256(clientBuf), manifest.engine.clientSha256);
  A.equal(sha256(procBuf), manifest.engine.processorSha256);
  A.ok(fs.readFileSync(path.join(ROOT, manifest.engine.licensePath), "utf8").includes("Apache License"));
  A.ok(fs.readFileSync(path.join(ROOT, manifest.engine.noticePath), "utf8").includes("fflate"));

  // 2. Verificar que src/game/midi_music.js no contiene URLs externas
  const engineSrc = fs.readFileSync(path.join(ROOT, "src/game/midi_music.js"), "utf8");
  A.equal(/https?:\/\/(?!\\)/i.test(engineSrc.replace(/\/\^https\?:\\\/\\\//i, "")), false);

  const musicAssets = {
    engine: { clientPath: manifest.engine.clientPath, processorPath: manifest.engine.processorPath },
    soundfont: { path: manifest.soundfont.path },
    tracks: Object.fromEntries(Object.entries(manifest.tracks).map(([k, v]) => [k, { path: v.path, loop: v.loop }])),
  };
  const bus = { channel: () => makeGain() };

  // 3. Sin AudioWorklet: respaldo instantáneo sin fetch ni import
  let fetches = 0;
  const noWorklet = new MidiMusicEngine(bus, {
    assets: musicAssets,
    fetcher: () => { fetches++; throw new Error("no debe llamarse"); },
    importer: () => { throw new Error("no debe llamarse"); },
  });
  A.equal(await noWorklet.ensureReady(makeCtx({ worklet: false })), false);
  A.equal(fetches, 0);
  A.equal(noWorklet.state, "failed");

  // 4. addModule rechazado o cabecera SF2 corrupta → respaldo seguro
  const badWorklet = new MidiMusicEngine(bus, {
    assets: musicAssets,
    importer: async () => ({ WorkletSynthesizer: class {}, Sequencer: class {} }),
    fetcher: async () => ({ ok: true, arrayBuffer: async () => sfBuf.buffer.slice(sfBuf.byteOffset, sfBuf.byteOffset + sfBuf.byteLength) }),
  });
  A.equal(await badWorklet.ensureReady(makeCtx({ addModuleImpl: () => Promise.reject(new Error("CSP")) })), false);
  A.equal(badWorklet.state, "failed");

  const badSf2 = new MidiMusicEngine(bus, {
    assets: musicAssets,
    importer: async () => ({ WorkletSynthesizer: class {}, Sequencer: class {} }),
    fetcher: async () => ({ ok: true, arrayBuffer: async () => new Uint8Array(32).buffer }),
  });
  A.equal(await badSf2.ensureReady(makeCtx()), false);
  A.equal(badSf2.state, "failed");

  // 5. Ciclo completo con mock de WorkletSynthesizer/Sequencer + fallo de un MIDI + cambio de contexto
  const synthLog = { banks: 0, connected: 0, stopped: 0, destroyed: 0, songs: [], loopCounts: [], played: 0, paused: 0 };
  class MockSynth {
    constructor() {
      this.isReady = Promise.resolve();
      this.soundBankManager = { addSoundBank: async () => { synthLog.banks++; } };
    }
    connect() { synthLog.connected++; }
    disconnect() {}
    stopAll() { synthLog.stopped++; }
    destroy() { synthLog.destroyed++; }
  }
  class MockSeq {
    constructor() { this.loopCount = 0; this.currentTime = 0; this.currentHighResolutionTime = 0; }
    loadNewSongList(list) { synthLog.songs.push(list[0].fileName); }
    play() { synthLog.played++; synthLog.loopCounts.push(this.loopCount); }
    pause() { synthLog.paused++; }
  }
  const fakeMidi = fs.readFileSync(path.join(ROOT, manifest.tracks.PRAIRIE.path));
  const introMidi = fs.readFileSync(path.join(ROOT, manifest.tracks.INTRO.path));
  const eng = new MidiMusicEngine(bus, {
    assets: musicAssets,
    importer: async () => ({ WorkletSynthesizer: MockSynth, Sequencer: MockSeq }),
    fetcher: async (url) => {
      if (url.includes("voyager-gm.sf3") || url.includes("voyager-gm.sf2")) return { ok: true, arrayBuffer: async () => sfBuf.buffer.slice(sfBuf.byteOffset, sfBuf.byteOffset + sfBuf.byteLength) };
      if (url.includes("prairie.mid")) return { ok: true, arrayBuffer: async () => fakeMidi.buffer.slice(fakeMidi.byteOffset, fakeMidi.byteOffset + fakeMidi.byteLength) };
      if (url.includes("intro.mid")) return { ok: true, arrayBuffer: async () => introMidi.buffer.slice(introMidi.byteOffset, introMidi.byteOffset + introMidi.byteLength) };
      return { ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
    },
  });
  const ctx1 = makeCtx();
  A.equal(await eng.ensureReady(ctx1), true);
  A.equal(eng.isReadyFor(ctx1), true);
  A.equal(synthLog.banks, 1);
  A.equal(synthLog.connected, 1);

  A.equal(eng.playBiome("1:PRAIRIE", "PRAIRIE", 0), true);
  await new Promise(r => setTimeout(r, 20));
  A.equal(synthLog.songs.includes("prairie.mid"), true);
  A.equal(synthLog.loopCounts[0], Infinity);

  A.equal(await eng.loadMidi("DESERT"), null);
  A.equal(eng.hasTrack("DESERT"), false); // permite respaldo procedural

  A.ok(await eng.loadMidi("INTRO"));
  const handle = eng.startIntro(4.5);
  A.equal(handle.engine, "midi");
  A.equal(handle.from, 4.5);
  A.equal(eng.seq.loopCount, 0);
  eng.seq.currentHighResolutionTime = 6.2;
  A.equal(handle.position(), 6.2);
  handle.stop();
  await new Promise(r => setTimeout(r, 130));
  A.equal(synthLog.paused >= 1, true);

  // Cambio de AudioContext limpia instancia previa y failedTracks
  const ctx2 = makeCtx();
  eng.syncContext(ctx2);
  A.equal(eng.state, "idle");
  A.equal(eng.hasTrack("DESERT"), true);
  A.equal(synthLog.destroyed, 1);

  console.log("MidiMusic: 13 MIDI (incl. COMBAT), SF3 MIT, spessasynth Apache-2.0 y respaldo OK.");
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
