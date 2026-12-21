/** «Espacio profundo»: ocho compases de 4/4, negra = 60. Notas MIDI y velocidades,
 * interpretadas localmente en Web Audio. No se abre Web MIDI ni se descarga un sonido. */
import { getMidiMusicEngine } from "./midi_music.js";
export const FILM_SECONDS = 32;
export const BEACON_BEAT = 21;
// [pulso, nota MIDI, duración en pulsos, velocidad, instrumento, panorama]
const rows = [];
function note(t, n, d, v, voice, pan = 0) {
  rows.push(Object.freeze([t, n, Math.min(d, FILM_SECONDS - t), v, voice, pan]));
}
// Quinta abierta que se convierte en un acorde extendido. El bajo se mueve sólo al cambiar el plano.
for (const [i, bass, mid, hi] of [
  [0, 38, 57, 64],
  [1, 41, 57, 65],
  [2, 43, 59, 66],
  [3, 34, 53, 62],
  [4, 41, 57, 67],
  [5, 36, 55, 62],
  [6, 38, 57, 64],
  [7, 38, 54, 64],
]) {
  const t = 4 * i,
    vel = i === 0 ? 76 : i === 7 ? 65 : 71;
  note(t, bass, 4.18, vel, "keel", -0.1);
  note(t + 0.06, mid, 4.09, 58, "veil", -0.36);
  note(t + 0.2, hi, 3.93, 53, "veil", 0.39);
}
// Una llamada de tres notas. Primero separadas, después en ascenso con las velarias.
for (const [t, n, d, v, p] of [
  [1, 69, 2.62, 76, 0.15],
  [3, 64, 1.85, 47, -0.22],
  [5, 67, 2.55, 60, 0.12],
  [8, 69, 1.8, 68, -0.3],
  [9.25, 73, 1.85, 66, 0],
  [10.5, 76, 2.05, 71, 0.36],
  [12, 50, 2.9, 69, -0.19],
  [14.5, 53, 1.38, 51, 0.08],
  [16, 62, 2.72, 71, -0.25],
  [18, 69, 2.12, 66, 0.18],
  [19.25, 72, 1.62, 55, 0.33],
  [BEACON_BEAT, 81, 2.88, 84, 0.26],
  [22.75, 76, 2.7, 53, -0.4],
  [24, 69, 3.64, 66, -0.18],
  [26, 73, 3.1, 62, 0.18],
  [28, 76, 3.6, 63, 0.26],
  [30, 69, 1.98, 54, -0.1],
])
  note(t, n, d, v, "glass", p);
export const INTRO_SCORE = Object.freeze(rows.sort((a, b) => a[0] - b[0]));
const patches = {
  keel: {
    a: 0.42,
    r: 0.92,
    level: 0.25,
    layers: [
      [1, "sine", 1, 0],
      [2, "triangle", 0.2, 1],
    ],
  },
  veil: {
    a: 0.8,
    r: 1.25,
    level: 0.15,
    layers: [
      [1, "triangle", 0.7, -4],
      [1, "sine", 0.48, 4],
      [2, "sine", 0.11, 1],
    ],
  },
  glass: {
    a: 0.038,
    r: 0.65,
    level: 0.2,
    layers: [
      [1, "sine", 0.91, 0],
      [2.003, "sine", 0.31, 0],
      [3.012, "sine", 0.12, 0],
    ],
  },
};
function envelope(p, d, type) {
  const a = Math.min(d * 0.18, p.a),
    e = d - Math.min(d * 0.36, p.r);
  return type === "glass"
    ? [
        [0, 0],
        [a, 1],
        [d * 0.32, 0.37],
        [e, 0.14],
        [d, 0],
      ]
    : [
        [0, 0],
        [a, 1],
        [e, 0.76],
        [d, 0],
      ];
}
function levelAt(shape, t) {
  for (let i = 1; i < shape.length; i++) {
    const [b, v] = shape[i],
      [a, u] = shape[i - 1];
    if (t <= b) return u + (v - u) * Math.min(1, Math.max(0, (t - a) / (b - a)));
  }
  return 0;
}
/** Renderizable también en OfflineAudioContext para probar la mezcla, sin sustituir los instrumentos. */
export function performIntro(ctx, from = 0, destination = ctx.destination, lead = 0.015) {
  const at = ctx.currentTime + lead,
    master = ctx.createGain(),
    oscs = [],
    parts = [];
  const end = at + FILM_SECONDS - from;
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.66, Math.min(end, at + 0.025));
  master.gain.setValueAtTime(0.66, Math.max(at + 0.025, end - 0.65));
  master.gain.linearRampToValueAtTime(0, Math.max(at + 0.03, end));
  master.connect(destination);
  for (const [beat, num, d, v, kind, pan] of INTRO_SCORE) {
    if (beat + d <= from) continue;
    const p = patches[kind],
      offset = Math.max(0, from - beat),
      start = at + Math.max(0, beat - from),
      stop = at + beat + d - from;
    const env = ctx.createGain(),
      shape = envelope(p, d, kind),
      volume = p.level * (v / 100) ** 1.45;
    env.gain.setValueAtTime(volume * levelAt(shape, offset), start);
    for (const [point, value] of shape)
      if (point > offset) env.gain.linearRampToValueAtTime(volume * value, start + point - offset);
    let channel = master;
    if (ctx.createStereoPanner) {
      channel = ctx.createStereoPanner();
      channel.pan.value = pan;
      channel.connect(master);
      parts.push(channel);
    }
    env.connect(channel);
    parts.push(env);
    for (const [ratio, w, amp, detune] of p.layers) {
      const o = ctx.createOscillator(),
        weight = ctx.createGain();
      o.type = w;
      o.frequency.value = 440 * Math.pow(2, (num - 69) / 12) * ratio;
      o.detune.value = detune;
      weight.gain.value = amp;
      o.connect(weight);
      weight.connect(env);
      oscs.push(o);
      parts.push(weight);
      o.start(start);
      o.stop(stop);
    }
  }
  let stopped = false;
  return {
    ctx,
    from,
    at,
    master,
    position() {
      return Math.min(FILM_SECONDS, from + Math.max(0, ctx.currentTime - at));
    },
    stop() {
      if (stopped) return;
      stopped = true;
      master.disconnect();
      for (const o of oscs) {
        try {
          o.stop();
        } catch {}
        o.disconnect();
      }
      for (const x of parts) x.disconnect();
      oscs.length = parts.length = 0;
    },
  };
}
export class IntroMusic {
  constructor(audio) {
    this.audio = audio;
    this.track = null;
    this.midi = getMidiMusicEngine(audio);
    this.pending = null;
    this.pendingContext = null;
    this.midiReady = false;
    this.midiFailed = false;
    this.generation = 0;
  }
  unlock() {
    try {
      this.audio.unlock();
    } catch {}
  }
  reset() {
    this.stop();
    this.generation++;
    this.pending = null;
    this.pendingContext = null;
    this.midiReady = false;
    this.midiFailed = false;
    if (!this.midi) this.midi = getMidiMusicEngine(this.audio);
  }
  prepare(ctx) {
    if (this.pending || this.midiReady || this.midiFailed || !this.midi) return;
    const engine = this.midi,
      generation = this.generation,
      loadingContext = ctx;
    try {
      const ready = engine.ensureReady(ctx);
      // La API real es asíncrona. Una implementación síncrona que no pudo
      // iniciar antes usa el respaldo sin dejar la película bloqueada.
      if (!ready || typeof ready.then !== "function") {
        this.midiFailed = true;
        return;
      }
      const loading = Promise.resolve(ready)
        .then((ok) => {
          if (generation !== this.generation || engine !== this.midi || this.audio.context !== ctx) return null;
          if (!ok || !engine.isReadyFor(ctx)) return null;
          return engine.loadMidi("INTRO");
        })
        .then((buf) => !!buf);
      this.pendingContext = loadingContext;
      this.pending = loading.then(
        (ok) => {
          if (generation !== this.generation || engine !== this.midi || this.audio.context !== loadingContext) return;
          this.pending = null;
          this.pendingContext = null;
          this.midiReady = ok;
          this.midiFailed = !ok;
        },
        () => {
          if (generation !== this.generation || engine !== this.midi || this.audio.context !== loadingContext) return;
          this.pending = null;
          this.pendingContext = null;
          this.midiReady = false;
          this.midiFailed = true;
        },
      );
    } catch {
      this.midiReady = false;
      this.midiFailed = true;
    }
  }
  tick(t, dt, muted) {
    const ctx = this.audio.context;
    if (muted || !this.audio.hasLevel("music") || !ctx || ctx.state !== "running") {
      this.stop();
      return Math.min(FILM_SECONDS, t + dt);
    }
    if (this.pending && this.pendingContext !== ctx) {
      // Una carga del contexto anterior no debe congelar ni reactivar el nuevo.
      this.generation++;
      this.pending = null;
      this.pendingContext = null;
      this.midiReady = false;
      this.midiFailed = false;
    }
    if (!this.track && t < FILM_SECONDS - 0.03) {
      let track = null;
      if (this.midi && !this.midiFailed) {
        if (!this.pending) {
          try {
            track = this.midi.startIntro(t, FILM_SECONDS);
            if (track) this.midiReady = true;
            else if (this.midiReady) this.midiFailed = true;
          } catch {
            // No dejar una inicialización MIDI a medias sobre la alternativa.
            try { this.midi.stop?.("intro", 0.05); } catch {}
            this.midiReady = false;
            this.midiFailed = true;
          }
        }
        if (!track && !this.midiFailed) {
          this.prepare(ctx);
          // El video no avanza mientras se prepara el tema nuevo. Así el primer
          // arranque y una repetición empiezan en el mismo pulso musical.
          if (this.pending) return Math.min(FILM_SECONDS, t);
        }
      }
      if (!track) {
        try {
          track = performIntro(ctx, t, this.audio.channel("music"));
        } catch {
          this.stop();
        }
      }
      this.track = track || null;
    }
    if (this.track) {
      try {
        const position = this.track.position();
        if (Number.isFinite(position)) return Math.max(t, Math.min(FILM_SECONDS, position));
      } catch {}
      // Un handle MIDI roto no debe congelar el filme ni repetirse cada frame.
      const broken = this.track;
      this.stop();
      if (broken?.engine === "midi") {
        this.midi = null;
        this.pending = null;
        this.pendingContext = null;
        this.midiReady = false;
        this.midiFailed = true;
      }
    }
    return Math.min(FILM_SECONDS, t + dt);
  }
  stop() {
    try { this.track?.stop(); } catch {}
    this.track = null;
  }
}
