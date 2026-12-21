#!/usr/bin/env node
/** Genera los 13 archivos Standard MIDI (SMF formato 1) de VOYAGER de forma
 * determinista a partir de src/game/biome_music.js y src/game/intro_score.js.
 *
 * Sin dependencias npm externas. Salida:
 * - assets/audio/runtime/music/<id>.mid (10 biomas, cave, combat, intro)
 * - assets/audio/music-manifest.json (mapa GM, duraciones y hashes SHA-256;
 *   conserva los metadatos existentes del motor y del SoundFont)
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

/** Programas GM (base 0, banco 0) usados por las 13 piezas. */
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

function generateCombatMidi() {
  // Tema de combate Alcaudón: 150 BPM, 16 compases × 4 tiempos = 64 tiempos (25.6 s loop),
  // Frigio / Menor Armónica de Re (D, Eb, F, G, A, Bb, C#), reutilizando sólo los GM ya en voyager-gm.sf3.
  const roles = ["percussion", "keel", "strings", "pad", "veil", "crystal", "glass"];
  const chByRole = new Map();
  const tracksByRole = new Map();
  roles.forEach((role, idx) => {
    const ch = idx >= 9 ? idx + 1 : idx;
    chByRole.set(role, ch);
    tracksByRole.set(role, initChannel(role, ch, `COMBAT:${role}`));
  });
  const beatSec = 0.40; // 150 BPM
  const totalBeats = 64; // 16 bars × 4 beats
  const totalTicks = totalBeats * PPQ;
  let noteCount = 0;

  const add = (role, startBeat, durBeats, midiKey, vel) => {
    const sTick = startBeat * PPQ;
    const eTick = Math.min(totalTicks - 8, (startBeat + durBeats) * PPQ);
    if (eTick <= sTick + 12) return;
    pushNote(tracksByRole.get(role), chByRole.get(role), sTick, eTick, midiKey, vel);
    noteCount++;
  };

  // Progresión armónica por compás (16 compases): Dm Dm Eb Dm | Gm Gm Eb A | Bb Bb C Dm | Gm Eb A A
  const barRoots = [38, 38, 39, 38, 43, 43, 39, 45, 46, 46, 48, 50, 43, 39, 45, 45];
  const barThird = [ 3,  3,  4,  3,  3,  3,  4,  4,  4,  4,  4,  3,  3,  4,  4,  4]; // m / M
  // Melodía heroica en cuerdas (compases 5–16, relativa a D4=62)
  const leadPhrase = [
    // bars 5-8
    [16, 62, 1.5, 96], [17.5, 65, 0.5, 88], [18, 69, 2.0, 102],
    [20, 67, 1.0, 94], [21, 65, 1.0, 92], [22, 63, 1.5, 98], [23.5, 62, 0.5, 84],
    [24, 63, 1.5, 98], [25.5, 62, 0.5, 88], [26, 67, 1.5, 100], [27.5, 65, 0.5, 90],
    [28, 69, 1.5, 106], [29.5, 70, 0.5, 94], [30, 61, 1.8, 104],
    // bars 9-12
    [32, 70, 1.5, 106], [33.5, 69, 0.5, 96], [34, 67, 1.0, 98], [35, 65, 1.0, 96],
    [36, 70, 1.0, 104], [37, 72, 1.0, 108], [38, 69, 1.8, 104],
    [40, 72, 1.5, 110], [41.5, 70, 0.5, 96], [42, 69, 1.0, 102], [43, 67, 1.0, 98],
    [44, 74, 2.0, 114], [46, 72, 1.0, 102], [47, 69, 0.9, 100],
    // bars 13-16 (clímax en octava)
    [48, 74, 1.0, 114], [49, 75, 0.5, 104], [49.5, 74, 0.5, 100], [50, 79, 2.0, 116],
    [52, 75, 1.5, 112], [53.5, 74, 0.5, 100], [54, 70, 1.5, 106], [55.5, 69, 0.5, 96],
    [56, 73, 1.5, 112], [57.5, 74, 0.5, 104], [58, 76, 1.5, 114], [59.5, 73, 0.5, 100],
    [60, 69, 1.5, 110], [61.5, 67, 0.5, 96], [62, 65, 0.75, 98], [62.75, 61, 1.1, 108],
  ];

  for (let bar = 0; bar < 16; bar++) {
    const b0 = bar * 4;
    const root = barRoots[bar];
    const third = root + barThird[bar];
    const fifth = root + 7;
    const intense = bar >= 8;
    const climax = bar >= 12;

    // Colchón oscuro (pad / veil)
    add("pad", b0, 3.85, root + 12, intense ? 84 : 68);
    add("pad", b0, 3.85, fifth + 12, intense ? 74 : 58);
    if (bar >= 4) add("veil", b0, 3.85, third + 12, climax ? 78 : 60);

    // Contrabajo motorizado en corcheas
    for (let e = 0; e < 8; e++) {
      const k = e === 3 ? root + 1 : e === 6 ? fifth : e === 7 ? third : root;
      const v = e % 2 === 0 ? (intense ? 114 : 102) : (intense ? 92 : 80);
      add("keel", b0 + e * 0.5, 0.44, k, v);
    }

    // Ostinato rítmico de cuerdas
    const osti = [0, 0.5, 1.5, 2, 2.5, 3.5];
    for (const off of osti) {
      add("strings", b0 + off, 0.36, root + 12, intense ? 92 : 78);
      if (climax || off === 0 || off === 2) add("strings", b0 + off, 0.36, fifth + 12, intense ? 86 : 70);
    }

    // Taiko: patrón de guerra con redobles cada 4 compases
    add("percussion", b0 + 0, 0.5, 38, climax ? 122 : 112);
    add("percussion", b0 + 1.5, 0.35, 45, 96);
    add("percussion", b0 + 2, 0.5, 38, 108);
    add("percussion", b0 + 3, 0.4, 43, 98);
    if (intense) add("percussion", b0 + 0.75, 0.25, 45, 76);
    if (bar % 4 === 3) {
      add("percussion", b0 + 2.5, 0.22, 43, 92);
      add("percussion", b0 + 3.0, 0.22, 45, 104);
      add("percussion", b0 + 3.25, 0.22, 45, 108);
      add("percussion", b0 + 3.5, 0.22, 48, 114);
      add("percussion", b0 + 3.75, 0.22, 50, 120);
    }

    // Acentos metálicos de cristal y glockenspiel en compases 9–16
    if (intense) {
      const arp = [root + 24, fifth + 24, third + 24, root + 36];
      for (let i = 0; i < 4; i++) {
        add("crystal", b0 + i + 0.5, 0.36, arp[i], climax ? 90 : 72);
      }
    }
    if (climax) {
      add("glass", b0 + 0, 0.45, root + 36, 92);
      add("glass", b0 + 2, 0.45, fifth + 36, 86);
    }
  }

  for (const [at, key, dur, vel] of leadPhrase) {
    add("strings", at, dur, key, vel);
    if (at >= 48) add("strings", at, dur, key - 12, Math.round(vel * 0.8));
  }

  const mpqn = Math.round(beatSec * 1_000_000);
  const bytes = buildSmf({ name: "VOYAGER COMBAT", mpqn, totalTicks, tracks: [...tracksByRole.values()] });
  return {
    bytes,
    durationSeconds: Number((totalBeats * beatSec).toFixed(4)),
    roles,
    noteCount,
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
      id: "COMBAT",
      file: "combat.mid",
      loop: true,
      gen: generateCombatMidi,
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
