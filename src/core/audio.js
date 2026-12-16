/** Una única salida de efectos. La partitura de la presentación conserva su propia mezcla.
 * Ningún reloj de la simulación espera al dispositivo de audio. */
import { CUES, BEDS, FOLEY_RATE, synthFoley } from "./foley_bank.js";
import { MIX_DEFAULTS, MIX_PREF, loadLevels, percent, soundFamily } from "./mixer.js";
export const SOUND_PREF = "voyager.sound.v1";
const ui = new Set([
  "radioCut","linkPair","returnLatch","logEntry","chartStamp","relayReady","boardApproach","boardTransfer","manifestSeal","acRay","acSeeker","acIncoming","acImpact","reactorBurst","boardClamp","gateWake","passAccept","passReject","pageTurn","orePress",
  "portalLatch",
  "packClose",
  "stack",
  "mark",
  "detent",
  "panel",
  "send",
  "receive",
  "partial",
  "deny",
  "switchOn",
  "warpArrive",
  "morphSeal",
  "morphWings",
  "morphDrum",
  "morphRail",
  "morphLock",
  "morphFold",
]);
const alarm = new Set(["acImpact","passAccept","passReject","relayReady","manifestSeal","dry", "reserve", "radarRisk", "shieldBreak", "suitHit", "toolReady"]);
const bound = (x, min, max) => Math.max(min, Math.min(x, max));
const AUDIO_ASSETS = globalThis.VOYAGER_AUDIO_ASSETS || Object.create(null);
// Ningún trozo del jet puede sonar indefinidamente, ni depender de onended/otro fotograma para callarse.
const JET_HOP = 0.100, JET_FADE = 0.015, JET_AHEAD = 0.075;
export class AudioBus {
  constructor(storage = null) {
    this.storage = storage;
    this.muted = false;
    try {
      this.muted = storage?.getItem(SOUND_PREF) === "off";
    } catch {}
    this.levels = loadLevels(storage);
    this.channels = new Map();
    this.previewToken = 0;
    this.context = null;
    this.master = 0.18;
    this.visible = true;
    this.world = false;
    this.cache = new Map();
    this.assetContext = null;
    this.assetBuffers = new Map();
    this.assetLoads = new Map();
    this.assetFailures = new Set();
    this.primedContext = null;
    this.voices = new Set();
    this.loops = new Map();
    this.tails = new Set();
    this.jetRun = null;
    this.jetCommand = false; // encendido físico, distinto de tener muestras pendientes
    this.last = new Map();
    this.serial = 0;
  }
  unlock() {
    if (this.muted || !this.visible) return false;
    try {
      const Type = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Type) return false;
      if (!this.context) {
        this.context = new Type();
        this.context.addEventListener?.("statechange", () => {
          if (this.context.state !== "running") this.clear();
        });
      }
      const c = this.context;
      if (c.state === "suspended" || c.state === "interrupted") c.resume()?.catch?.(() => {});
      this.primeAssets();
      return true;
    } catch {
      return false;
    }
  }
  toggleMute() {
    this.muted = !this.muted;
    try {
      this.storage?.setItem(SOUND_PREF, this.muted ? "off" : "on");
    } catch {}
    this.updateFader("master");
    if (this.muted) this.clear();
    else this.unlock();
    return this.muted;
  }
  setVisible(on) {
    this.visible = !!on;
    if (!on) this.clear();
  }
  setWorld(on) {
    on = !!on;
    if (on === this.world) return;
    this.world = on;
    if (!on) this.clear("world");
  }
  usable(group) {
    return !!(
      this.visible &&
      !this.muted &&
      (group === "ui" || this.world) &&
      this.context?.state === "running"
    );
  }
  level(id) { return this.levels[id]; }
  setLevel(id, value) {
    if (!Object.prototype.hasOwnProperty.call(MIX_DEFAULTS,id) || !Number.isFinite(value)) return false;
    const n=percent(value);
    if (n!==this.levels[id]) {
      this.levels[id]=n; this.updateFader(id); this.storeLevels();
    }
    return true;
  }
  resetLevels() {
    Object.assign(this.levels,MIX_DEFAULTS);
    for (const id of Object.keys(this.levels)) this.updateFader(id);
    this.storeLevels(); // nunca convierte «silenciado» en «activado»
  }
  storeLevels() { try {this.storage?.setItem(MIX_PREF, JSON.stringify(this.levels));} catch {} }
  hasLevel(id) {return !this.muted && this.levels.master>0 && this.levels[id]>0;}
  updateFader(id) {
    const node=id==="master"?this.finalGain:this.channels.get(id);
    if (!node) return;
    const v=node.gain, t=this.context.currentTime, target=id==="master" && this.muted?0:this.levels[id]/100;
    if (v.cancelAndHoldAtTime) v.cancelAndHoldAtTime(t);
    else {const old=v.value;v.cancelScheduledValues(t);v.setValueAtTime(old,t);}
    v.linearRampToValueAtTime(target,t+.015); // 0 significa cero exacto, no un suelo inaudible
  }
  finalOutput() {
    if (!this.finalGain) {
      const n=this.context.createGain();n.gain.value=this.muted?0:this.levels.master/100;
      n.connect(this.context.destination);this.finalGain=n;
    }
    return this.finalGain;
  }
  channel(id) {
    if (!this.channels.has(id)) {
      const n=this.context.createGain();n.gain.value=this.levels[id]/100;
      // La partitura conserva su mezcla original y no pasa por el limitador de efectos.
      n.connect(id==="music" ? this.finalOutput() : this.output());this.channels.set(id,n);
    }
    return this.channels.get(id);
  }
  output() {
    if (this.mix) return this.mix;
    const c = this.context,
      master = c.createGain();
    master.gain.value = 0.47;
    if (c.createDynamicsCompressor) {
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -13;
      comp.knee.value = 8;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.13;
      master.connect(comp);
      comp.connect(this.finalOutput());
      this.limiter = comp;
    } else master.connect(this.finalOutput());
    this.mix = master;
    return master;
  }
  syncAssetContext() {
    if (this.assetContext === this.context) return;
    this.assetContext = this.context;
    this.assetBuffers.clear();
    this.assetLoads.clear();
    this.assetFailures.clear();
    this.primedContext = null;
  }
  primeAssets() {
    if (!this.context) return;
    this.syncAssetContext();
    if (this.primedContext === this.context) return;
    this.primedContext = this.context;
    for (const id of Object.keys(AUDIO_ASSETS)) this.loadAsset(id);
  }
  loadAsset(id) {
    this.syncAssetContext();
    const path = AUDIO_ASSETS[id], ctx = this.context;
    if (!path || !ctx || typeof globalThis.fetch !== "function" || typeof ctx.decodeAudioData !== "function") return null;
    if (this.assetBuffers.has(id)) return Promise.resolve(this.assetBuffers.get(id));
    if (this.assetFailures.has(id)) return null;
    if (this.assetLoads.has(id)) return this.assetLoads.get(id);
    let pending;
    try {
      pending = Promise.resolve(globalThis.fetch(path))
        .then((response) => {
          if (!response?.ok) throw new Error(`audio ${id}: HTTP ${response?.status}`);
          return response.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => {
          if (!buffer || !(buffer.length > 0) || !(buffer.duration > 0) || !Number.isFinite(buffer.duration)) {
            throw new Error(`audio ${id}: invalid decoded buffer`);
          }
          if (this.context === ctx) {
            this.assetBuffers.set(id, buffer);
            this.assetFailures.delete(id);
            this.assetLoads.delete(id);
            return buffer;
          }
          return null;
        })
        .catch(() => {
          if (this.context === ctx) {
            this.assetFailures.add(id);
            this.assetLoads.delete(id);
          }
          return null; // fuente ausente/incompatible: se conserva la síntesis actual
        });
    } catch {
      this.assetFailures.add(id);
      return null;
    }
    this.assetLoads.set(id, pending);
    return pending;
  }
  buffer(id) {
    if (!this.context) return null;
    this.syncAssetContext();
    const external = this.assetBuffers.get(id);
    if (external) return external;
    this.loadAsset(id); // carga local asíncrona; la primera reproducción usa el sintetizador de respaldo
    if (this.cache.has(id)) return this.cache.get(id);
    const pcm = synthFoley(id);
    if (!pcm) return null;
    const b = this.context.createBuffer(1, pcm.length, FOLEY_RATE);
    b.getChannelData(0).set(pcm);
    this.cache.set(id, b);
    return b;
  }
  graph(src, amp, pan, group, rank, family) {
    const c = this.context,
      g = c.createGain();
    g.gain.value = amp;
    src.connect(g);
    const p = c.createStereoPanner?.();
    if (p) {
      p.pan.value = bound(pan, -1, 1);
      g.connect(p);
      p.connect(this.channel(family));
    } else g.connect(this.channel(family));
    const v = { src, g, p, group, rank, family };
    src.onended = () => this.dispose(v, false);
    return v;
  }
  dispose(v, stop = true, fade = false) {
    if (!v || v.disposed) return;
    v.disposed = true;
    if (this.preview===v) this.preview=null;
    const unlink = () => {
      v.src.onended = null;
      v.src.disconnect();
      v.g.disconnect();
      v.p?.disconnect();
    };
    if (v.burn) {
      v.burn.parts.delete(v);
      if (v.burn === this.jetRun && !v.burn.parts.size) this.jetRun = null;
    }
    this.voices.delete(v);
    this.tails.delete(v);
    if (v.slot && this.loops.get(v.slot) === v) this.loops.delete(v.slot);
    if (fade && stop && this.context?.state === "running") {
      try {
        const t = this.context.currentTime,
          g = v.g.gain;
        if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
        else {
          const v = g.value;
          g.cancelScheduledValues(t);
          g.setValueAtTime(v, t);
        }
        g.linearRampToValueAtTime(0, t + 0.01);
        v.src.onended = unlink;
        v.src.stop(t + 0.012);
        return;
      } catch {}
    }
    if (stop)
      try {
        v.src.stop();
      } catch {}
    unlink();
  }
  clear(group) {
    if (!group) this.stopPreview();
    if (!group || group === "world") this.stopJet();
    for (const pool of [this.voices, this.loops.values(), this.tails])
      for (const v of pool)
        if (!group || v.group === group)
          this.dispose(v, true, group === "world" && this.visible && !this.muted);
    this.last.clear();
  }
  seat(rank) {
    if (this.voices.size < 14) return true;
    let least = null;
    for (const v of this.voices) if (!least || v.rank < least.rank) least = v;
    if (!least || least.rank > rank) return false;
    this.dispose(least);
    return true;
  }
  stopPrecipitation() {
    // Un cambio de bioma o de cobertura no corta el viento, un aviso ni el propulsor.
    for (const v of this.voices) if (v.family === "weather") this.dispose(v, true, true);
  }
  stopMorph() {
    for (const v of [...this.voices]) if (v.id?.startsWith("morph")) this.dispose(v, true, true);
  }
  play(id, level = 1, pan = 0, pitch = 1, overlay = false) {
    const family = soundFamily(id), particle = family === "weather";
    if (!CUES[id] || !this.hasLevel(family) || level <= 0.007) return false;
    const group = (ui.has(id) || overlay) ? "ui" : "world",
      rank = particle ? -1 : alarm.has(id) ? 3 : group === "ui" ? 2 : id.startsWith("boot") || id === "hoof" || id === "windPass" ? 0 : 1;
    if (!this.usable(group)) return false;
    try {
      const c = this.context,
        t = c.currentTime;
      const gap = id === "deny" ? 0.21 : id === "hoof" ? 0.075 : id === "ignition" ? 0.024 : 0.028;
      if (t - (this.last.get(id) ?? -5) < gap || !this.seat(rank)) return false;
      const src = c.createBufferSource();
      src.buffer = this.buffer(id);
      // Variación propia del audio: nunca consumir números aleatorios del mundo o del botín.
      // Las gotas tienen su propia variación y no desplazan la secuencia de los demás efectos.
      if (!particle) this.serial = (this.serial + 1) >>> 0;
      const variation = particle || rank === 3 || group === "ui" ? 1 : 1 + (((this.serial * 7) % 13) - 6) * 0.004;
      src.playbackRate.value = bound(pitch * variation, 0.6, 1.65);
      const v = this.graph(src, bound(level, 0, 1.3), pan, group, rank, family);
      v.id = id;
      if (id === "jetOn" && this.jetRun) { // liberar también el arranque, no sólo el ruido sostenido
        v.burn = this.jetRun;
        v.burn.parts.add(v);
      }
      this.voices.add(v);
      src.start();
      this.last.set(id, t);
      return true;
    } catch {
      return false;
    }
  }
  tone(frequency, seconds = 0.08, waveform = "square", volume = 0.3, group = "ui", family = group === "ui" ? "ui" : "field", cue = null) {
    if (!this.usable(group) || !this.hasLevel(family) || !this.seat(1)) return;
    if (cue) {
      this.syncAssetContext();
      const buf = this.assetBuffers.get(cue);
      if (buf) {
        try {
          const src = this.context.createBufferSource();
          src.buffer = buf;
          const v = this.graph(src, bound((this.master * volume) / 0.28, 0, 1.2), 0, group, 1, family);
          this.voices.add(v);
          src.start();
          return;
        } catch {}
      } else {
        this.loadAsset(cue);
      }
    }
    try {
      const c = this.context,
        t = c.currentTime,
        o = c.createOscillator();
      o.type = waveform;
      o.frequency.value = frequency;
      const v = this.graph(o, 0.0001, 0, group, 1, family),
        a = v.g.gain;
      a.setValueAtTime(0.0001, t);
      a.exponentialRampToValueAtTime(Math.max(0.00011, (this.master * volume) / 0.62), t + 0.008);
      a.exponentialRampToValueAtTime(0.0001, t + seconds);
      this.voices.add(v);
      o.start(t);
      o.stop(t + seconds + 0.01);
    } catch {}
  }
  stopPreview() {
    this.previewToken++;
    if (this.preview) this.dispose(this.preview,true,true);
  }
  async previewWind() {
    this.stopPreview();
    const token=this.previewToken;
    if (!this.hasLevel("wind") || !this.unlock()) return false;
    try {
      const c=this.context;
      if (c.state!=="running") await c.resume();
      if (token!==this.previewToken || !this.usable("ui") || !this.hasLevel("wind")) return false;
      const src=c.createBufferSource();src.buffer=this.buffer("windPass");
      const v=this.graph(src,.038,0,"ui",0,"wind");this.preview=v;this.voices.add(v);src.start();
      return true;
    } catch {return false;}
  }
  stopJet(cue = null) {
    this.jetCommand = false;
    const run = this.jetRun;
    if (!run) return;
    this.jetRun = null; // un onended de este encendido nunca toca al siguiente
    const audible = this.usable("world");
    for (const v of run.parts) this.dispose(v, true, audible);
    if (cue && audible && this.context.currentTime < run.end) this.play(cue, 0.65);
  }
  /** Textura continua al oído, pero hecha de muestras FINITAS de 115 ms. No hay bucle
   * que detener ni stop(t) que reprogramar. No se acumula audio al perder fotogramas. */
  driveJet(power, dry = false) {
    if (!this.usable("world") || !(power > 0)) {
      this.stopJet(dry ? "jetDry" : "jetOff");
      return;
    }
    try {
      const c = this.context, now = c.currentTime, pcm = this.buffer("jet");
      if (!pcm || !(pcm.duration > 0) || !Number.isFinite(pcm.duration)) {
        this.stopJet();
        return;
      }
      const ignite = !this.jetCommand;
      let run = this.jetRun;
      // Algunos anfitriones entregan los onended tarde al reanudar. No heredar su cola.
      if (run && now >= run.end) { this.stopJet(); run = null; }
      this.jetCommand = true; // reponer textura tras un tirón no vuelve a disparar el encendido
      if (!run) this.jetRun = run = { parts:new Set(), next:now, end:now, offset:0 };
      run.next = Math.max(run.next, now);
      const speed = 0.77 + 0.42 * power, amp = 0.58 * power, span = JET_HOP + JET_FADE;
      const clip = Math.min(span * speed, pcm.duration);
      // Programación hacia delante muy corta: como máximo 190 ms de audio confirmado.
      while (run.next <= now + JET_AHEAD) {
        const t = run.next, end = t + span, src = c.createBufferSource();
        src.buffer = pcm; // loop=false, con duración intrínseca incluso si falla stop()
        src.playbackRate.value = speed;
        const v = this.graph(src, 0, 0, "world", 0, "jet"), gain = v.g.gain;
        v.burn = run;
        run.parts.add(v);
        gain.setValueAtTime(0, t);
        gain.linearRampToValueAtTime(amp, t + JET_FADE);
        gain.setValueAtTime(amp, t + JET_HOP);
        gain.linearRampToValueAtTime(0, end);
        if (run.offset < 0 || !Number.isFinite(run.offset) || run.offset + clip >= pcm.duration) run.offset = 0;
        src.start(t, run.offset, clip);
        run.offset += JET_HOP * speed;
        run.next = t + JET_HOP;
        run.end = end;
      }
      if (ignite) this.play("jetOn", 0.78);
    } catch { this.stopJet(); }
  }
  release(slot) {
    const v = this.loops.get(slot);
    if (!v) return;
    this.loops.delete(slot);
    this.tails.add(v);
    if (this.tails.size > 7) this.dispose(this.tails.values().next().value);
    try {
      const t = this.context.currentTime,
        a = v.g.gain;
      a.cancelScheduledValues(t);
      a.setTargetAtTime(0, t, 0.025);
      v.src.stop(t + 0.14);
    } catch {
      this.dispose(v);
    }
  }
  bed(slot, id, level = 0, rate = 1, pan = 0, group = "world") {
    let v = this.loops.get(slot);
    if (id === "jet") return; // driveJet es la única ruta al chorro del traje; nunca crear un loop para él
    if (!this.usable(group) || !BEDS[id] || !this.hasLevel(soundFamily(id)) || level < 0.002) {
      if (v) this.release(slot);
      return;
    }
    try {
      const c = this.context,
        t = c.currentTime;
      const externalReady = this.assetBuffers.has(id);
      if (v?.id !== id || (externalReady && !v.externalAsset)) {
        if (v) this.release(slot);
        const buf = this.buffer(id);
        if (!buf || !(buf.duration > 0) || !Number.isFinite(buf.duration)) return;
        const src = c.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        v = this.graph(src, 0, pan, group, 0, soundFamily(id));
        Object.assign(v, { id, slot, externalAsset: externalReady });
        this.loops.set(slot, v);
        src.playbackRate.value = rate;
        src.start(0, slot === "motorR" ? (0.439 % buf.duration) : 0);
      }
      // Reutilizar nodos y no acumular automatizaciones idénticas a 60 Hz.
      const amp = Math.round(bound(level, 0, 1) * 160) / 160,
        speed = Math.round(bound(rate, 0.45, 1.9) * 100) / 100;
      if (amp !== v.amp) {
        v.g.gain.setTargetAtTime(amp, t, 0.065);
        v.amp = amp;
      }
      if (speed !== v.speed) {
        v.src.playbackRate.setTargetAtTime(speed, t, 0.085);
        v.speed = speed;
      }
      if (v.p && Math.abs(v.p.pan.value - pan) > 0.025) v.p.pan.setTargetAtTime(bound(pan, -1, 1), t, 0.08);
    } catch {
      this.dispose(v);
    }
  }
}
