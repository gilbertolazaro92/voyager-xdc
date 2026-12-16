/** Música ambiental procedural por bioma. Todos los tonos se sintetizan en Web Audio;
 * el módulo es independiente de los relojes aleatorios del mundo y de los efectos. */
import { makeRng } from "./util.js";
import { AIR, TILE } from "./world.js";
import { getMidiMusicEngine } from "./midi_music.js";

export const BIOME_MUSIC = Object.freeze({
  PRAIRIE:    { style: "A", instruments: ["strings", "flute", "marimba"], root: 146.83, density: 0.78 },
  HOT_WASTE:  { style: "A", instruments: ["strings", "percussion"], root: 110, density: 0.54 },
  ICE_WASTE:  { style: "B", instruments: ["pad", "crystal"], root: 130.81, density: 0.48 },
  REGOLITH:   { style: "A", instruments: ["strings", "percussion"], root: 98, density: 0.38 },
  TEMPLATE:   { style: "A", instruments: ["marimba", "flute", "strings"], root: 164.81, density: 0.7 },
  DESERT:     { style: "B", instruments: ["pad", "crystal"], root: 123.47, density: 0.46 },
  TUNDRA:     { style: "B", instruments: ["pad", "crystal"], root: 110, density: 0.4 },
  VOLCANIC:   { style: "A", instruments: ["strings", "percussion"], root: 103.83, density: 0.56 },
  CRYSTAL:    { style: "B", instruments: ["crystal", "pad"], root: 155.56, density: 0.68 },
  BARREN:     { style: "B", instruments: ["pad", "crystal"], root: 82.41, density: 0.25 },
});
export const CAVE_MUSIC = Object.freeze({ style: "CAVE", instruments: ["pad", "crystal"], root: 65.41, density: 0.27 });
export const COMBAT_MUSIC = Object.freeze({ style: "COMBAT", instruments: ["strings", "percussion", "crystal"], root: 146.83, density: 0.94 });
export const BIOME_MUSIC_FADE_SECONDS = 3;
const BEAT = 0.72;
const COMBAT_BEAT = 0.40;
const SCALE = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19];
const CAVE_SCALE = [0, 1, 3, 5, 6, 8, 10, 12, 13, 15, 17];
const COMBAT_SCALE = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 17];
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function seedOf(key) {
  let n = 2166136261;
  for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 16777619);
  return n >>> 0;
}

/** Escoge un bioma solo al cruzar el centro de su frontera difuminada. */
export function dominantBiome(blend) {
  if (!blend) return null;
  return (blend.t ?? 0) >= 0.25 ? blend.b : blend.a;
}

function automate(param, value, start, duration) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(start);
  else {
    const old = param.value;
    param.cancelScheduledValues(start);
    param.setValueAtTime(old, start);
  }
  if (duration <= 0) param.setValueAtTime(value, start);
  else param.linearRampToValueAtTime(value, start + duration);
}

function envelope(ctx, gain, now, attack, sustain, release) {
  const g = gain.gain;
  g.setValueAtTime(0.0001, now);
  g.linearRampToValueAtTime(sustain, now + attack);
  g.setValueAtTime(sustain, now + attack + Math.max(0.015, release * 0.35));
  g.exponentialRampToValueAtTime(0.0001, now + attack + release);
}

function tone(lane, freq, instrument, duration, amp = 0.34) {
  const ctx = lane.ctx, now = ctx.currentTime + 0.012;
  try {
    const ampNode = ctx.createGain();
    ampNode.gain.value = 0.0001;
    ampNode.connect(lane.gain);
    let sources = [], filter = null;
    const osc = (type, hz, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(hz, now); o.detune.value = detune;
      o.connect(filter || ampNode); o.start(now); o.stop(now + duration + 0.08);
      sources.push(o);
    };
    if (instrument === "flute") {
      filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 2100; filter.Q.value = 0.5; filter.connect(ampNode);
      osc("sine", freq); osc("triangle", freq * 2, -4);
      envelope(ctx, ampNode, now, 0.055, amp * 0.54, duration * 0.74);
    } else if (instrument === "strings") {
      filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 1180; filter.Q.value = 0.7; filter.connect(ampNode);
      osc("sawtooth", freq, -5); osc("sawtooth", freq, 5);
      envelope(ctx, ampNode, now, 0.16, amp * 0.23, duration * 0.95);
    } else if (instrument === "marimba") {
      osc("sine", freq); osc("sine", freq * 3.01, -2);
      envelope(ctx, ampNode, now, 0.008, amp * 0.68, Math.max(0.16, duration * 0.62));
    } else if (instrument === "percussion") {
      const o = ctx.createOscillator(); o.type = "triangle";
      o.frequency.setValueAtTime(freq * 1.35, now); o.frequency.exponentialRampToValueAtTime(Math.max(38, freq * 0.48), now + Math.min(0.2, duration * 0.55));
      o.connect(ampNode); o.start(now); o.stop(now + Math.min(0.34, duration + 0.06)); sources.push(o);
      envelope(ctx, ampNode, now, 0.004, amp * 0.6, Math.min(0.28, duration * 0.72));
    } else if (instrument === "crystal") {
      osc("sine", freq); osc("sine", freq * 2.76, 3);
      envelope(ctx, ampNode, now, 0.01, amp * 0.4, Math.max(0.28, duration * 1.1));
    } else if (instrument === "drip") {
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(freq * 1.12, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(90, freq * 0.68), now + 0.13);
      o.connect(ampNode); o.start(now); o.stop(now + duration + 0.08); sources.push(o);
      envelope(ctx, ampNode, now, 0.004, amp * 0.35, Math.max(0.22, duration * 0.82));
    } else { // colchón sintético y atmosférico
      filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 760; filter.Q.value = 0.55; filter.connect(ampNode);
      osc("sawtooth", freq, -7); osc("triangle", freq * 1.005, 7);
      envelope(ctx, ampNode, now, 0.25, amp * 0.16, duration * 0.9);
    }
    for (const source of sources) source.onended = () => { try { source.disconnect(); } catch {} };
    // Envolvente liberada: los nodos auxiliares se desconectan junto al oscilador más largo.
    const last = sources[sources.length - 1];
    if (last) {
      const old = last.onended;
      last.onended = () => { old?.(); try { ampNode.disconnect(); filter?.disconnect(); } catch {} };
    }
  } catch {}
}

function playBeat(lane) {
  const profile = lane.profile, step = lane.step, rng = lane.rng;
  if (lane.theme === "COMBAT") {
    const bassProg = [0, 0, 0, 1, 0, 0, 3, 1, 5, 5, 3, 1, -2, -2, -1, 0];
    const barStep = (lane.bar * 8 + step) % bassProg.length;
    const semi = bassProg[barStep];
    const bassHz = profile.root * 0.5 * Math.pow(2, semi / 12);
    // Pulso de guerra (percusión + bajo + staccato de cuerdas en Frigio de Re)
    if (step % 2 === 0) tone(lane, 68, "percussion", 0.24, step === 0 || step === 4 ? 0.52 : 0.34);
    else if (step === 7) tone(lane, 92, "percussion", 0.16, 0.30);
    tone(lane, bassHz, "strings", 0.24, 0.34);
    const melSemi = COMBAT_SCALE[(step * 3 + (lane.bar & 3)) % COMBAT_SCALE.length];
    if (step % 2 === 0 || rng() < 0.55) {
      tone(lane, profile.root * Math.pow(2, melSemi / 12), step % 4 === 2 ? "crystal" : "strings", 0.28, 0.24);
    }
    lane.step = (step + 1) % 8;
    if (lane.step === 0) { lane.bar++; lane.rng = makeRng(seedOf(`${lane.key}:${lane.bar}`)); }
    return;
  }
  const scale = lane.theme === "CAVE" ? CAVE_SCALE : SCALE;
  const degree = scale[(step * 2 + Math.floor(rng() * 4)) % scale.length];
  const octave = step % 8 === 0 ? 0.5 : 1;
  const root = profile.root;
  const main = profile.instruments[(step + (rng() < 0.28 ? 1 : 0)) % profile.instruments.length];
  const melodic = root * Math.pow(2, degree / 12) * octave;
  if (lane.theme === "CAVE") {
    if (step % 4 === 0) tone(lane, root * 0.5, "pad", 1.05, 0.2);
    if (step % 2 === 1 && rng() < profile.density) tone(lane, melodic, main, 0.92, 0.22);
    const now = lane.ctx.currentTime;
    if (now >= lane.nextDrip) {
      tone(lane, 440 + rng() * 180, "drip", 0.4, 0.16);
      lane.nextDrip = now + 4.8 + rng() * 5.8;
    }
  } else {
    if (step % 4 === 0) tone(lane, root * 0.5, profile.style === "B" ? "pad" : "strings", 0.76, 0.24);
    if (rng() < profile.density) tone(lane, melodic, main, step % 8 === 7 ? 0.62 : 0.48, 0.32);
    if (step % 4 === 2 && rng() < profile.density * 0.68) {
      const color = profile.instruments.includes("marimba") ? "marimba" : profile.instruments.includes("crystal") ? "crystal" : "percussion";
      tone(lane, root * Math.pow(2, scale[(degree + 4) % scale.length] / 12), color, 0.32, 0.19);
    }
  }
  lane.step = (step + 1) % 8;
  if (lane.step === 0) lane.rng = makeRng(seedOf(`${lane.key}:${lane.bar++}`));
}

export class BiomeMusic {
  constructor(bus) {
    this.bus = bus;
    this.lanes = new Set();
    this.current = null;
    this.midi = getMidiMusicEngine(bus);
  }
  lane(key, profile, seed) {
    const ctx = this.bus.context, gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.bus.channel("music"));
    const rng = makeRng(seed), theme = key.slice(key.lastIndexOf(":") + 1);
    const lane = { key, theme, profile, ctx, gain, step: 0, bar: 0, rng, nextBeat: ctx.currentTime + 0.08,
      nextDrip: ctx.currentTime + 2.8 + rng() * 3.5, retireTimer: null };
    this.lanes.add(lane);
    return lane;
  }
  crossfade(key, profile, seed, seconds = BIOME_MUSIC_FADE_SECONDS) {
    const ctx = this.bus.context, now = ctx.currentTime;
    if (this.current?.key === key) return;
    if (this.current) {
      const old = this.current;
      automate(old.gain.gain, 0, now, seconds);
      old.retireTimer = globalThis.setTimeout(() => this.dispose(old), seconds * 1000 + 80);
    }
    const next = this.lane(key, profile, seed);
    automate(next.gain.gain, 0.16, now, seconds);
    this.current = next;
  }
  dispose(lane) {
    if (!lane || !this.lanes.has(lane)) return;
    if (lane.retireTimer) globalThis.clearTimeout(lane.retireTimer);
    try { lane.gain.disconnect(); } catch {}
    this.lanes.delete(lane);
    if (this.current === lane) this.current = null;
  }
  stop(seconds = 0.22) {
    this.midi?.stop("biome", seconds);
    if (!this.lanes.size || (!this.current && [...this.lanes].every((lane) => lane.retireTimer))) return;
    const now = this.bus.context?.currentTime ?? 0;
    for (const lane of this.lanes) {
      automate(lane.gain.gain, 0, now, seconds);
      lane.retireTimer = globalThis.setTimeout(() => this.dispose(lane), seconds * 1000 + 80);
    }
    this.current = null;
  }
  step(dt, biome, seed, opts = {}) {
    const ctx = this.bus.context;
    const group = opts.group || "world";
    const fade = opts.fade ?? (biome === "COMBAT" ? 0.65 : BIOME_MUSIC_FADE_SECONDS);
    if (!biome || !this.bus.usable(group) || !this.bus.hasLevel("music") || !ctx || ctx.state !== "running") {
      this.stop(opts.stopFade ?? 0.18);
      return;
    }
    const profile = biome === "CAVE" ? CAVE_MUSIC : biome === "COMBAT" ? COMBAT_MUSIC : BIOME_MUSIC[biome];
    if (!profile) { this.stop(0.18); return; }
    const key = `${seed ?? 1}:${biome}`;
    if (this.midi) {
      this.midi.ensureReady(ctx);
      if (this.midi.isReadyFor(ctx) && this.midi.hasTrack(biome)) {
        // Si veníamos del respaldo procedural, se apaga con el mismo fundido.
        if (this.current) {
          const old = this.current;
          automate(old.gain.gain, 0, ctx.currentTime, fade);
          old.retireTimer = globalThis.setTimeout(() => this.dispose(old), fade * 1000 + 80);
          this.current = null;
        }
        this.midi.playBiome(key, biome, fade, opts.gain);
        return;
      }
    }
    if (this.current?.key !== key) this.crossfade(key, profile, seedOf(key), fade);
    const now = ctx.currentTime;
    const beatLen = biome === "COMBAT" ? COMBAT_BEAT : BEAT;
    for (const lane of this.lanes) {
      if (lane !== this.current && lane.retireTimer) continue;
      if (now >= lane.nextBeat) {
        // No acumula compases si la pestaña estuvo dormida: reinicia el reloj al tiempo real.
        lane.nextBeat = now + beatLen;
        playBeat(lane);
      }
    }
  }
}


/** El jugador debe estar dentro del espacio de aire de una cavidad generada, no en un túnel excavado. */
export function inNaturalCave(planet, actor) {
  if (!planet || !actor || typeof planet.naturalCaveAt !== "function" || typeof planet.tileAt !== "function") return false;
  const tx = Math.floor(actor.x / TILE), ty = Math.floor((actor.y - actor.h * 0.55) / TILE);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = tx + dx, y = ty + dy;
    if (planet.tileAt(x, y) === AIR && planet.naturalCaveAt(x, y)) return true;
  }
  return false;
}
