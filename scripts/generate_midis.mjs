#!/usr/bin/env node
/** Genera los 12 archivos Standard MIDI (SMF formato 1) de VOYAGER de forma
 * determinista a partir de src/game/biome_music.js y src/game/intro_score.js.
 *
 * Sin dependencias externas. Salida:
 * - assets/audio/runtime/music/<id>.mid (10 biomas, cave, intro)
 * - assets/audio/music-manifest.json (mapa GM, duraciones y hashes SHA-256)
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { BIOME_MUSIC, CAVE_MUSIC } from "../src/game/biome_music.js";
import { FILM_SECONDS, INTRO_SCORE } from "../src/game/intro_score.js";
import { makeRng } from "../src/game/util.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "assets/audio/runtime/music");
const MANIFEST_PATH = path.join(ROOT, "assets/audio/music-manifest.json");

const PPQ = 480;
const BIOME_BEAT_SEC = 0.72; // igual que biome_music.js (BEAT = 0.72)
const BIOME_BARS = 6; // 6 * 8 = 48 tiempos (~34.56 s por loop)
const BIOME_BEATS = BIOME_BARS * 8;
const SCALE = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19];
const CAVE_SCALE = [0, 1, 3, 5, 6, 8, 10, 12, 13, 15, 17];

/** Programas GM (base 0, banco 0) usados por las 12 piezas. */
export const GM_ROLES = Object.freeze({
  glass:      { program: 9,  name: "Glockenspiel",      vol: 94,  pan: 64, reverb: 68 },
  marimba:    { program: 12, name: "Marimba",           vol: 96,  pan: 74, reverb: 42 },
  keel:       { program: 43, name: "Contrabass",        vol: 108, pan: 58, reverb: 48 },
  strings:    { program: 48, name: "String Ensemble 1", vol: 90,  pan: 64, reverb: 62 },
  flute:      { program: 73, name: "Flute",             vol: 88,  pan: 50, reverb: 54 },
  pad:        { program: 89, name: "Warm Pad",          vol: 82,  pan: 64, reverb: 72 },
  veil:       { program: 92, name: "Bowed Pad",         vol: 78,  pan: 64, reverb: 78 },
  crystal:    { program: 98, name: "Crystal (FX 3)",    vol: 86,  pan: 78, reverb: 68 },
  drip:       { program: 115, name: "Woodblock",        vol: 66,  pan: 76, reverb: 76 },
  percussion: { program: 116, name: "Taiko Drum",       vol: 92,  pan: 64, reverb: 38 },
});

function seedOf(key) {
  let n = 2166136261;
  for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 16777619);
  return n >>> 0;
}

function freqToMidi(hz) {
  return Math.max(24, Math.min(96, Math.round(69 + 12 * Math.log2(hz / 440))));
}

function vlq(n) {
  let v = Math.max(0, Math.round(n));
  const bytes = [v & 0x7f];
  v >>>= 7;
  while (v > 0) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  return bytes.reverse();
}

function u16be(n) {
  return [(n >>> 8) & 0xff, n & 0xff];
}

function u32be(n) {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function textBytes(str) {
  return [...Buffer.from(str, "ascii")];
}

function encodeTrack(events) {
  // Orden estable: noteOff antes de noteOn en el mismo tick; meta EOT al final.
  const sorted = events.slice().sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body = [];
  let prev = 0;
  for (const ev of sorted) {
    const dt = Math.max(0, Math.round(ev.tick) - prev);
    prev = Math.round(ev.tick);
    body.push(...vlq(dt), ...ev.data);
  }
  body.push(0x00, 0xff, 0x2f, 0x00);
  return Buffer.from([0x4d, 0x54, 0x72, 0x6b, ...u32be(body.length), ...body]);
}

function buildSmf({ name, mpqn, totalTicks, tracks }) {
  const conductor = [
    { tick: 0, order: 0, data: [0xff, 0x03, ...vlq(name.length), ...textBytes(name)] },
    { tick: 0, order: 1, data: [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08] },
    { tick: 0, order: 2, data: [0xff, 0x51, 0x03, (mpqn >>> 16) & 0xff, (mpqn >>> 8) & 0xff, mpqn & 0xff] },
    // Evento de marcador silencioso en totalTicks para fijar exactamente la duración del loop
    { tick: totalTicks, order: 99, data: [0xff, 0x06, 0x03, ...textBytes("end")] },
  ];
  const chunks = [encodeTrack(conductor)];
  for (const tr of tracks) chunks.push(encodeTrack(tr));
  const header = Buffer.from([
    0x4d, 0x54, 0x68, 0x64,
    ...u32be(6),
    ...u16be(1),
    ...u16be(chunks.length),
    ...u16be(PPQ),
  ]);
  return Buffer.concat([header, ...chunks]);
}

function initChannel(role, ch, trackName) {
  const r = GM_ROLES[role];
  return [
    { tick: 0, order: 0, data: [0xff, 0x03, ...vlq(trackName.length), ...textBytes(trackName)] },
    { tick: 0, order: 1, data: [0xb0 | ch, 0, 0] }, // bank MSB 0
    { tick: 0, order: 2, data: [0xb0 | ch, 32, 0] }, // bank LSB 0
    { tick: 0, order: 3, data: [0xc0 | ch, r.program] },
    { tick: 0, order: 4, data: [0xb0 | ch, 7, r.vol] },
    { tick: 0, order: 5, data: [0xb0 | ch, 10, r.pan] },
    { tick: 0, order: 6, data: [0xb0 | ch, 91, r.reverb] },
    { tick: 0, order: 7, data: [0xb0 | ch, 11, 127] },
  ];
}

function pushNote(events, ch, startTick, endTick, key, vel, panByte = null) {
  const s = Math.max(0, Math.round(startTick));
  const e = Math.max(s + 1, Math.round(endTick));
  const k = Math.max(0, Math.min(127, Math.round(key)));
  const v = Math.max(1, Math.min(127, Math.round(vel)));
  if (panByte !== null) {
    events.push({ tick: s, order: 19, data: [0xb0 | ch, 10, Math.max(0, Math.min(127, Math.round(panByte)))] });
  }
  events.push({ tick: s, order: 20, data: [0x90 | ch, k, v] });
  events.push({ tick: e, order: 10, data: [0x80 | ch, k, 0] });
}

function generateBiomeMidi(themeKey, profile) {
  const isCave = themeKey === "CAVE";
  const roles = [...new Set([
    ...profile.instruments,
    isCave ? "drip" : (profile.style === "B" ? "pad" : "strings"),
    ...(isCave ? ["pad"] : []),
  ])];
  const chByRole = new Map();
  const tracksByRole = new Map();
  roles.forEach((role, idx) => {
    const ch = idx >= 9 ? idx + 1 : idx; // evita canal 9 (batería GM)
    chByRole.set(role, ch);
    tracksByRole.set(role, initChannel(role, ch, `${themeKey}:${role}`));
  });
  const scale = isCave ? CAVE_SCALE : SCALE;
  const totalTicks = BIOME_BEATS * PPQ;
  const noteCount = { total: 0 };
  let bar = 0;
  let rng = makeRng(seedOf(`voyager-midi:${themeKey}:0`));
  let nextDripBeat = 4 + rng() * 5;

  const add = (role, startBeat, durBeats, hz, amp) => {
    const sTick = startBeat * PPQ;
    const eTick = Math.min(totalTicks - 8, (startBeat + durBeats) * PPQ);
    if (eTick <= sTick + 12) return;
    const vel = Math.round(Math.max(24, Math.min(118, amp * 130)));
    pushNote(tracksByRole.get(role), chByRole.get(role), sTick, eTick, freqToMidi(hz), vel);
    noteCount.total++;
  };

  for (let beat = 0; beat < BIOME_BEATS; beat++) {
    const step = beat % 8;
    const degree = scale[(step * 2 + Math.floor(rng() * 4)) % scale.length];
    const octave = step === 0 ? 0.5 : 1;
    const root = profile.root;
    const main = profile.instruments[(step + (rng() < 0.28 ? 1 : 0)) % profile.instruments.length];
    const melodic = root * Math.pow(2, degree / 12) * octave;

    if (isCave) {
      if (step % 4 === 0) add("pad", beat, 3.85, root * 0.5, 0.52);
      if (step % 2 === 1 && rng() < profile.density) add(main, beat, 1.5, melodic, 0.58);
      if (beat >= nextDripBeat) {
        add("drip", beat, 0.35, 440 + rng() * 180, 0.48);
        nextDripBeat = beat + 7 + rng() * 7;
      }
    } else {
      if (step % 4 === 0) {
        add(profile.style === "B" ? "pad" : "strings", beat, 3.8, root * 0.5, 0.56);
      }
      if (rng() < profile.density) {
        add(main, beat, step === 7 ? 0.92 : 0.78, melodic, 0.68);
      }
      if (step % 4 === 2 && rng() < profile.density * 0.68) {
        const color = profile.instruments.includes("marimba")
          ? "marimba"
          : profile.instruments.includes("crystal")
            ? "crystal"
            : "percussion";
        const hz = root * Math.pow(2, scale[(degree + 4) % scale.length] / 12);
        add(color, beat, color === "percussion" ? 0.5 : 0.62, hz, 0.52);
      }
    }
    if (step === 7) {
      bar++;
      rng = makeRng(seedOf(`voyager-midi:${themeKey}:${bar}`));
    }
  }

  const mpqn = Math.round(BIOME_BEAT_SEC * 1_000_000);
  const bytes = buildSmf({ name: `VOYAGER ${themeKey}`, mpqn, totalTicks, tracks: [...tracksByRole.values()] });
  return {
    bytes,
    durationSeconds: Number((BIOME_BEATS * BIOME_BEAT_SEC).toFixed(4)),
    roles,
    noteCount: noteCount.total,
  };
}

function generateIntroMidi() {
  const roles = ["keel", "veil", "glass"];
  const tracksByRole = new Map();
  const chByRole = new Map();
  roles.forEach((role, idx) => {
    chByRole.set(role, idx);
    tracksByRole.set(role, initChannel(role, idx, `INTRO:${role}`));
  });
  const totalTicks = FILM_SECONDS * PPQ;
  for (const [beat, key, dur, vel, role, pan] of INTRO_SCORE) {
    const panByte = Math.round(((pan + 1) * 0.5) * 127);
    const sTick = beat * PPQ;
    const eTick = Math.min(totalTicks - 4, (beat + dur) * PPQ);
    // Ajusta velocidad suavemente por el peso de las voces originales
    const scaledVel = role === "keel" ? Math.round(vel * 1.15) : role === "veil" ? Math.round(vel * 1.05) : Math.round(vel * 1.1);
    pushNote(tracksByRole.get(role), chByRole.get(role), sTick, eTick, key, scaledVel, panByte);
  }
  const bytes = buildSmf({
    name: "VOYAGER Espacio profundo",
    mpqn: 1_000_000, // negra = 60 BPM exacto
    totalTicks,
    tracks: [...tracksByRole.values()],
  });
  return {
    bytes,
    durationSeconds: FILM_SECONDS,
    roles,
    noteCount: INTRO_SCORE.length,
  };
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const specs = [
    ...Object.entries(BIOME_MUSIC).map(([key, profile]) => ({
      id: key,
      file: `${key.toLowerCase()}.mid`,
      loop: true,
      gen: () => generateBiomeMidi(key, profile),
    })),
    {
      id: "CAVE",
      file: "cave.mid",
      loop: true,
      gen: () => generateBiomeMidi("CAVE", CAVE_MUSIC),
    },
    {
      id: "INTRO",
      file: "intro.mid",
      loop: false,
      gen: generateIntroMidi,
    },
  ];
  const tracks = {};
  const programs = {};
  for (const [role, info] of Object.entries(GM_ROLES)) {
    programs[role] = { bank: 0, program: info.program, name: info.name };
  }
  for (const spec of specs) {
    const out = spec.gen();
    const rel = `assets/audio/runtime/music/${spec.file}`;
    fs.writeFileSync(path.join(ROOT, rel), out.bytes);
    tracks[spec.id] = {
      path: rel,
      loop: spec.loop,
      durationSeconds: out.durationSeconds,
      noteCount: out.noteCount,
      bytes: out.bytes.length,
      sha256: sha256(out.bytes),
      roles: out.roles,
      programs: out.roles.map(r => GM_ROLES[r].program),
    };
  }
  const existing = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"))
    : {};
  const manifest = {
    version: 1,
    soundfont: existing.soundfont ?? null,
    engine: existing.engine ?? null,
    roles: programs,
    tracks,
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  const totalBytes = Object.values(tracks).reduce((a, t) => a + t.bytes, 0);
  console.log(`Generados ${specs.length} MIDIs en assets/audio/runtime/music/ (${totalBytes.toLocaleString()} bytes)`);
  for (const [id, t] of Object.entries(tracks)) {
    console.log(`  ${id.padEnd(10)} ${t.bytes.toString().padStart(5)} B  notes=${String(t.noteCount).padStart(3)}  dur=${t.durationSeconds.toFixed(2)}s  progs=[${t.programs.join(",")}]`);
  }
}

main();
