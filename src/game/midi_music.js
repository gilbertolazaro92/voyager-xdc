/** Motor MIDI/SF3 offline opcional basado en spessasynth_lib (Apache-2.0) y un
 * sub-banco SF3 recortado (MIT). Carga perezosamente recursos locales del XDC;
 * si no hay AudioWorklet, manifiesto o algún archivo falla, devuelve false y
 * BiomeMusic / IntroMusic continúan con la síntesis procedural como respaldo. */

const BIOME_MIDI_GAIN = 1.05;
const INTRO_MIDI_GAIN = 1.55;
const engines = new WeakMap();

function resolveUrl(rel) {
  if (typeof rel !== "string" || !rel || /^https?:\/\//i.test(rel) || rel.includes("..")) return null;
  try {
    if (globalThis.location?.href) return new URL(rel, globalThis.location.href).href;
  } catch {}
  return `./${rel}`;
}

// SF2 y SF3 comparten el contenedor RIFF/sfbk; la versión ifil se comprueba en las pruebas.
function isRiffSf2(buf) {
  if (!buf || buf.byteLength < 12) return false;
  const b = new Uint8Array(buf, 0, 12);
  return b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x73 && b[9] === 0x66 && b[10] === 0x62 && b[11] === 0x6b;
}

function isMidiHeader(buf) {
  if (!buf || buf.byteLength < 14) return false;
  const b = new Uint8Array(buf, 0, 4);
  return b[0] === 0x4d && b[1] === 0x54 && b[2] === 0x68 && b[3] === 0x64;
}

function ramp(param, target, now, duration) {
  if (!param) return;
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
  else {
    const prev = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(prev, now);
  }
  if (duration <= 0) param.setValueAtTime(target, now);
  else param.linearRampToValueAtTime(target, now + duration);
}

/** Instancia compartida por AudioBus (un solo WorkletSynthesizer en memoria). */
export class MidiMusicEngine {
  constructor(bus, opts = {}) {
    this.bus = bus;
    this.assets = opts.assets ?? globalThis.VOYAGER_MUSIC_ASSETS ?? null;
    this.fetcher = opts.fetcher ?? (typeof globalThis.fetch === "function" ? globalThis.fetch.bind(globalThis) : null);
    this.importer = opts.importer ?? ((url) => import(url));
    this.context = null;
    this.state = "idle"; // idle | loading | ready | failed
    this.initPromise = null;
    this.synth = null;
    this.seq = null;
    this.gain = null;
    this.midiCache = new Map();
    this.midiLoads = new Map();
    this.failedTracks = new Set();
    this.activeOwner = null; // null | "biome" | "intro"
    this.activeKey = null;
    this.activeTrackId = null;
    this.swapTimer = null;
    this.stopTimer = null;
    this.seqGen = 0;
  }

  syncContext(ctx) {
    if (this.context === ctx) return;
    this.teardown();
    this.context = ctx || null;
    this.state = "idle";
    this.initPromise = null;
    this.midiCache.clear();
    this.midiLoads.clear();
    this.failedTracks.clear();
  }

  teardown() {
    this.seqGen++;
    if (this.swapTimer) { globalThis.clearTimeout(this.swapTimer); this.swapTimer = null; }
    if (this.stopTimer) { globalThis.clearTimeout(this.stopTimer); this.stopTimer = null; }
    try { this.seq?.pause?.(); } catch {}
    try { this.synth?.stopAll?.(true); } catch {}
    try { this.synth?.disconnect?.(); } catch {}
    try { this.synth?.destroy?.(); } catch {}
    try { this.gain?.disconnect?.(); } catch {}
    this.synth = null;
    this.seq = null;
    this.gain = null;
    this.activeOwner = null;
    this.activeKey = null;
    this.activeTrackId = null;
  }

  canAttempt(ctx) {
    if (!ctx || !this.assets || !this.assets.engine || !this.assets.soundfont || !this.assets.tracks) return false;
    if (!this.fetcher || !ctx.audioWorklet || typeof ctx.audioWorklet.addModule !== "function") return false;
    return true;
  }

  isReadyFor(ctx) {
    this.syncContext(ctx);
    return this.state === "ready" && !!this.synth && !!this.seq && !!this.gain;
  }

  ensureReady(ctx) {
    this.syncContext(ctx);
    if (this.state === "ready") return Promise.resolve(true);
    if (this.state === "failed") return Promise.resolve(false);
    if (!this.canAttempt(ctx)) {
      this.state = "failed";
      return Promise.resolve(false);
    }
    if (this.initPromise) return this.initPromise;
    this.state = "loading";
    const expectedCtx = ctx;
    this.initPromise = (async () => {
      try {
        const clientUrl = resolveUrl(this.assets.engine.clientPath);
        const procUrl = resolveUrl(this.assets.engine.processorPath);
        const sfUrl = resolveUrl(this.assets.soundfont.path);
        if (!clientUrl || !procUrl || !sfUrl) throw new Error("rutas de música inválidas");
        const mod = await this.importer(clientUrl);
        if (!mod?.WorkletSynthesizer || !mod?.Sequencer) throw new Error("spessasynth incompleto");
        if (this.context !== expectedCtx) return false;
        await expectedCtx.audioWorklet.addModule(procUrl);
        if (this.context !== expectedCtx) return false;
        const sfRes = await this.fetcher(sfUrl);
        if (!sfRes?.ok) throw new Error("no se pudo leer el banco SF3");
        const sfBuf = await sfRes.arrayBuffer();
        if (!isRiffSf2(sfBuf)) throw new Error("cabecera RIFF/sfbk inválida");
        if (this.context !== expectedCtx) return false;
        const synth = new mod.WorkletSynthesizer(expectedCtx);
        await synth.soundBankManager.addSoundBank(sfBuf.slice(0), "main");
        await synth.isReady;
        if (this.context !== expectedCtx) {
          try { synth.destroy?.(); } catch {}
          return false;
        }
        const gain = expectedCtx.createGain();
        gain.gain.value = 0;
        gain.connect(this.bus.channel("music"));
        synth.connect(gain);
        const seq = new mod.Sequencer(synth);
        this.synth = synth;
        this.seq = seq;
        this.gain = gain;
        this.state = "ready";
        return true;
      } catch {
        if (this.context === expectedCtx) {
          this.teardown();
          this.state = "failed";
        }
        return false;
      } finally {
        if (this.context === expectedCtx && this.state !== "loading") this.initPromise = null;
      }
    })();
    return this.initPromise;
  }

  loadMidi(trackId) {
    if (this.failedTracks.has(trackId)) return Promise.resolve(null);
    if (this.midiCache.has(trackId)) return Promise.resolve(this.midiCache.get(trackId));
    if (this.midiLoads.has(trackId)) return this.midiLoads.get(trackId);
    const entry = this.assets?.tracks?.[trackId];
    const url = entry && resolveUrl(entry.path);
    if (!url || !this.fetcher) return Promise.resolve(null);
    const expectedCtx = this.context;
    const p = (async () => {
      try {
        const res = await this.fetcher(url);
        if (!res?.ok) {
          if (this.context === expectedCtx) this.failedTracks.add(trackId);
          return null;
        }
        const buf = await res.arrayBuffer();
        if (!isMidiHeader(buf)) {
          if (this.context === expectedCtx) this.failedTracks.add(trackId);
          return null;
        }
        if (this.context === expectedCtx) this.midiCache.set(trackId, buf);
        return buf;
      } catch {
        if (this.context === expectedCtx) this.failedTracks.add(trackId);
        return null;
      } finally {
        if (this.context === expectedCtx) this.midiLoads.delete(trackId);
      }
    })();
    this.midiLoads.set(trackId, p);
    return p;
  }

  hasTrack(trackId) {
    return !!this.assets?.tracks?.[trackId] && !this.failedTracks.has(trackId);
  }

  playBiome(key, trackId, seconds = 3, gainLevel = BIOME_MIDI_GAIN) {
    const ctx = this.context;
    if (!this.isReadyFor(ctx) || !this.hasTrack(trackId)) return false;
    if (this.activeOwner === "biome" && this.activeKey === key) return true;
    if (this.stopTimer) { globalThis.clearTimeout(this.stopTimer); this.stopTimer = null; }
    if (this.swapTimer) { globalThis.clearTimeout(this.swapTimer); this.swapTimer = null; }
    const gen = ++this.seqGen;
    const halfMs = Math.max(0, (seconds * 1000) / 2);
    const halfSec = halfMs / 1000;
    const fadeNow = ctx.currentTime;
    const wasPlaying = this.activeOwner !== null;
    this.activeOwner = "biome";
    this.activeKey = key;
    this.activeTrackId = trackId;
    if (wasPlaying) ramp(this.gain.gain, 0, fadeNow, halfSec);
    const startNext = async () => {
      const buf = await this.loadMidi(trackId);
      if (gen !== this.seqGen || this.context !== ctx || !this.isReadyFor(ctx)) return;
      if (!buf) {
        this.activeOwner = null;
        this.activeKey = null;
        this.activeTrackId = null;
        return;
      }
      try {
        this.seq.loadNewSongList([{ binary: buf.slice(0), fileName: `${trackId.toLowerCase()}.mid` }]);
        this.seq.loopCount = Infinity;
        this.seq.currentTime = 0;
        this.seq.play();
        const t = ctx.currentTime;
        this.gain.gain.setValueAtTime(0, t);
        ramp(this.gain.gain, gainLevel, t, wasPlaying ? halfSec : seconds);
      } catch {
        this.stop("biome", 0.1);
      }
    };
    if (wasPlaying && halfMs > 20) this.swapTimer = globalThis.setTimeout(startNext, halfMs);
    else startNext();
    return true;
  }

  /** Inicia «Espacio profundo» con el mismo origen y duración que la película. */
  startIntro(from = 0, duration = 32) {
    const ctx = this.bus.context ?? this.context;
    if (!this.isReadyFor(ctx)) return null;
    const buf = this.midiCache.get("INTRO");
    if (!buf) {
      this.loadMidi("INTRO");
      return null;
    }
    const length = Number.isFinite(duration) && duration > 0 ? duration : 32,
      offset = Math.max(0, Math.min(length, Number.isFinite(from) ? from : 0));
    if (this.stopTimer) { globalThis.clearTimeout(this.stopTimer); this.stopTimer = null; }
    if (this.swapTimer) { globalThis.clearTimeout(this.swapTimer); this.swapTimer = null; }
    const gen = ++this.seqGen,
      at = ctx.currentTime;
    try {
      this.seq.loadNewSongList([{ binary: buf.slice(0), fileName: "intro.mid" }]);
      this.seq.loopCount = 0;
      this.seq.currentTime = Math.max(0, Math.min(Math.max(0, length - 0.05), offset));
      this.seq.play();
      const remaining = Math.max(0, length - offset),
        end = at + remaining,
        attack = Math.min(0.04, remaining),
        fadeStart = Math.max(at + attack, end - 0.65);
      ramp(this.gain.gain, INTRO_MIDI_GAIN, at, attack);
      this.gain.gain.setValueAtTime(INTRO_MIDI_GAIN, fadeStart);
      this.gain.gain.linearRampToValueAtTime(0, end);
      this.activeOwner = "intro";
      this.activeKey = "INTRO";
      this.activeTrackId = "INTRO";
    } catch {
      return null;
    }
    let stopped = false;
    return {
      ctx,
      from: offset,
      duration: length,
      at,
      master: this.gain,
      engine: "midi",
      position: () => {
        if (stopped || this.activeOwner !== "intro") return Math.min(length, offset);
        // synth.currentTime y AudioContext comparten reloj. No usar
        // currentHighResolutionTime: mezclar performance.now() puede desfasar el filme.
        return Math.min(length, offset + Math.max(0, ctx.currentTime - at));
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        if (gen === this.seqGen) this.stop("intro", 0.05);
      },
    };
  }

  stop(owner = null, seconds = 0.22) {
    if (owner && this.activeOwner && this.activeOwner !== owner) return;
    this.seqGen++;
    if (this.swapTimer) { globalThis.clearTimeout(this.swapTimer); this.swapTimer = null; }
    if (this.stopTimer) { globalThis.clearTimeout(this.stopTimer); this.stopTimer = null; }
    if (!this.activeOwner && !this.seq) return;
    this.activeOwner = null;
    this.activeKey = null;
    this.activeTrackId = null;
    const ctx = this.context;
    if (ctx && this.gain) {
      ramp(this.gain.gain, 0, ctx.currentTime, seconds);
    }
    const pauseMs = Math.max(0, Math.round(seconds * 1000) + 40);
    const seq = this.seq;
    const synth = this.synth;
    const finish = () => {
      this.stopTimer = null;
      if (this.activeOwner) return;
      try { seq?.pause?.(); } catch {}
      try { synth?.stopAll?.(true); } catch {}
    };
    if (pauseMs <= 50) finish();
    else this.stopTimer = globalThis.setTimeout(finish, pauseMs);
  }
}

export function getMidiMusicEngine(bus) {
  if (!bus || typeof bus !== "object") return null;
  let eng = engines.get(bus);
  if (!eng) {
    eng = new MidiMusicEngine(bus);
    engines.set(bus, eng);
  }
  return eng;
}
