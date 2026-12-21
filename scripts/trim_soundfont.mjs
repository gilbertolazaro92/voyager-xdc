#!/usr/bin/env node
/** Recorta FluidR3_GM.sf3 (MIT) a un sub-banco SF2 PCM16 INTERMEDIO con únicamente
 * los presets y teclas usados por los 13 archivos MIDI de VOYAGER. Después debe
 * ejecutarse scripts/compress_sf3.py para generar y registrar el SF3 empaquetado.
 *
 * Uso:
 *   node scripts/trim_soundfont.mjs /ruta/FluidR3_GM.sf3 \
 *     --spessa-core=/ruta/spessasynth_core/dist/index.js --python=/ruta/python
 *   python3 scripts/compress_sf3.py
 * La fuente FluidR3 y spessasynth_core 4.4.16 son dependencias externas.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = path.join(ROOT, "assets/audio/music-manifest.json");
const OUT_SF2 = path.join(ROOT, "assets/audio/runtime/music/voyager-gm.sf2");
const EXPECTED_SOURCE_SHA256 = "9ab144686de1ac2e731fe3a385cdcf22f81d910862188168c51cc082d087e542";

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function parseArgs(argv) {
  const opts = { src: null, corePath: null, python: null };
  for (const arg of argv) {
    if (arg.startsWith("--spessa-core=")) opts.corePath = arg.slice("--spessa-core=".length);
    else if (arg.startsWith("--python=")) opts.python = arg.slice("--python=".length);
    else if (!opts.src) opts.src = arg;
  }
  if (!opts.src) throw new Error("Uso: node scripts/trim_soundfont.mjs <ruta-FluidR3_GM.sf3> [--spessa-core=...] [--python=...]");
  return opts;
}

async function loadCore(corePath) {
  if (corePath) return import(pathToFileURL(path.resolve(corePath)).href);
  try {
    return await import("spessasynth_core");
  } catch {
    return import(pathToFileURL("/tmp/spessa_probe/node_modules/spessasynth_core/dist/index.js").href);
  }
}

function findPython(explicit) {
  if (explicit) return explicit;
  const venvPy = path.join(ROOT, ".venv/bin/python");
  return fs.existsSync(venvPy) ? venvPy : "python3";
}

function decodeOggSamples(pythonBin, oggBlobs) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "voyager-sf2-"));
  try {
    const meta = [];
    for (let i = 0; i < oggBlobs.length; i++) {
      const inPath = path.join(tmpDir, `s_${i}.ogg`);
      const outPath = path.join(tmpDir, `s_${i}.pcm`);
      fs.writeFileSync(inPath, oggBlobs[i]);
      meta.push([inPath, outPath]);
    }
    const listPath = path.join(tmpDir, "jobs.json");
    fs.writeFileSync(listPath, JSON.stringify(meta));
    const py = `
import json, numpy as np, soundfile as sf
jobs = json.loads(open(${JSON.stringify(listPath)}, encoding="utf-8").read())
out = []
for src, dst in jobs:
    d, sr = sf.read(src, dtype="float32", always_2d=True)
    mono = d.mean(axis=1)
    pcm = np.clip(np.rint(mono * 32767.0), -32768, 32767).astype("<i2")
    open(dst, "wb").write(pcm.tobytes())
    out.append({"sr": int(sr), "len": int(len(pcm)), "rms": float(np.sqrt(np.mean((pcm.astype(np.float32)/32768.0)**2)))})
print(json.dumps(out))
`;
    const stdout = execFileSync(pythonBin, ["-c", py], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    const stats = JSON.parse(stdout.trim());
    return meta.map(([, outPath], i) => {
      const raw = fs.readFileSync(outPath);
      const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
      return { pcm: new Int16Array(ab), ...stats[i] };
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const srcPath = path.resolve(opts.src);
  const srcBuf = fs.readFileSync(srcPath);
  const srcHash = sha256(srcBuf);
  if (srcHash !== EXPECTED_SOURCE_SHA256) {
    throw new Error(`SHA-256 inesperado para ${srcPath}: ${srcHash} (esperado ${EXPECTED_SOURCE_SHA256})`);
  }
  const core = await loadCore(opts.corePath);
  const { BasicMIDI, SoundBankLoader, AudioFiles } = core;
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const bank = SoundBankLoader.fromArrayBuffer(srcBuf.buffer.slice(srcBuf.byteOffset, srcBuf.byteOffset + srcBuf.byteLength));
  const merged = new Map();
  for (const [id, info] of Object.entries(manifest.tracks)) {
    const midBuf = fs.readFileSync(path.join(ROOT, info.path));
    const midi = BasicMIDI.fromArrayBuffer(midBuf.buffer.slice(midBuf.byteOffset, midBuf.byteOffset + midBuf.byteLength));
    for (const [preset, keys] of midi.getUsedProgramsAndKeys(bank).entries()) {
      if (!merged.has(preset)) merged.set(preset, new Set());
      const dst = merged.get(preset);
      for (const k of keys) dst.add(k);
    }
    console.log(`MIDI ${id.padEnd(10)} analizado (${midi.duration.toFixed(2)}s)`);
  }
  bank.trim(merged);
  console.log(`Recortado a ${bank.presets.length} presets, ${bank.instruments.length} instrumentos, ${bank.samples.length} muestras.`);

  const toDecode = [];
  const sampleRefs = [];
  for (const s of bank.samples) {
    const raw = s.getRawData();
    if (raw && AudioFiles.isCompressed(raw)) {
      toDecode.push(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength));
      sampleRefs.push(s);
    }
  }
  let maxDelta = 0;
  if (toDecode.length > 0) {
    const decoded = decodeOggSamples(findPython(opts.python), toDecode);
    for (let i = 0; i < sampleRefs.length; i++) {
      const s = sampleRefs[i];
      const { pcm, sr, rms } = decoded[i];
      if (sr !== s.sampleRate) throw new Error(`Sample rate distinto en ${s.name}: ${sr} != ${s.sampleRate}`);
      if (rms <= 1e-6) throw new Error(`Muestra decodificada silenciosa: ${s.name}`);
      const delta = Math.abs(pcm.length - s.sampleLength);
      if (delta > maxDelta) maxDelta = delta;
      // Ajusta exactamente a sampleLength cuando Vorbis añade/recorta pocos frames, preservando loopStart/loopEnd.
      let finalPcm = pcm;
      if (pcm.length !== s.sampleLength && delta <= 64) {
        finalPcm = new Int16Array(s.sampleLength);
        finalPcm.set(pcm.subarray(0, Math.min(pcm.length, s.sampleLength)));
      }
      s.setRawData(finalPcm);
      if (s.loopEnd > s.sampleLength) s.loopEnd = s.sampleLength;
      if (s.loopStart > s.loopEnd) s.loopStart = Math.max(0, s.loopEnd - 1);
    }
  }
  console.log(`Decodificadas ${toDecode.length} muestras Ogg Vorbis a PCM16 (delta máx. ${maxDelta} frames).`);

  const sf2Buf = bank.writeSF2();
  const outBytes = Buffer.from(sf2Buf);
  if (outBytes.subarray(0, 4).toString("ascii") !== "RIFF" || outBytes.subarray(8, 12).toString("ascii") !== "sfbk") {
    throw new Error("El archivo SF2 generado no tiene cabecera RIFF/sfbk válida.");
  }
  fs.mkdirSync(path.dirname(OUT_SF2), { recursive: true });
  fs.writeFileSync(OUT_SF2, outBytes);

  // Re-lectura de verificación: ninguna muestra comprimida ni muda.
  const verifyBank = SoundBankLoader.fromArrayBuffer(outBytes.buffer.slice(outBytes.byteOffset, outBytes.byteOffset + outBytes.byteLength));
  let silentCount = 0;
  let compLeft = 0;
  for (const s of verifyBank.samples) {
    const raw = s.getRawData();
    if (!raw || raw.length === 0) { silentCount++; continue; }
    if (AudioFiles.isCompressed(raw)) compLeft++;
    const view = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 2));
    let sum = 0;
    for (let i = 0; i < view.length; i++) sum += (view[i] / 32768) ** 2;
    if (Math.sqrt(sum / Math.max(1, view.length)) <= 1e-6) silentCount++;
  }
  if (compLeft > 0 || silentCount > 0) {
    throw new Error(`Verificación SF2 fallida: comprimidas=${compLeft}, silenciosas=${silentCount}`);
  }
  const presets = verifyBank.presets
    .map(p => ({ bank: p.bankMSB, program: p.program, name: p.name }))
    .sort((a, b) => a.bank - b.bank || a.program - b.program);

  const vendorDir = path.join(ROOT, "assets/audio/vendor/spessasynth");
  const clientPath = "assets/audio/vendor/spessasynth/spessasynth_client.min.js";
  const procPath = "assets/audio/vendor/spessasynth/spessasynth_processor.min.js";
  manifest.soundfont = {
    path: "assets/audio/runtime/music/voyager-gm.sf2",
    licensePath: "assets/audio/runtime/music/FLUIDR3-LICENSE.txt",
    license: "MIT",
    creator: "Frank Wen (FluidR3 GM 3.1-6)",
    sourceRepo: "https://github.com/mineevgleb/data",
    sourceFile: "FluidR3_GM.sf3",
    sourceSha256: srcHash,
    outputSha256: sha256(outBytes),
    bytes: outBytes.length,
    sampleCount: verifyBank.samples.length,
    presets,
    processing: `Recortado a los ${presets.length} presets y teclas usadas por los ${Object.keys(manifest.tracks).length} MIDIs; muestras Ogg Vorbis decodificadas a PCM16 plano en un SF2 intermedio pendiente de compresión SF3.`,
    format: "sf2",
  };
  manifest.engine = {
    name: "spessasynth_lib",
    version: "4.4.13",
    coreVersion: "4.4.16",
    license: "Apache-2.0",
    licensePath: "assets/audio/vendor/spessasynth/LICENSE",
    noticePath: "assets/audio/vendor/spessasynth/NOTICE.txt",
    clientPath,
    clientSha256: sha256(fs.readFileSync(path.join(ROOT, clientPath))),
    clientBytes: fs.statSync(path.join(ROOT, clientPath)).size,
    processorPath: procPath,
    processorSha256: sha256(fs.readFileSync(path.join(ROOT, procPath))),
    processorBytes: fs.statSync(path.join(ROOT, procPath)).size,
  };
  // Asegura la presencia de NOTICE si aún no se creó antes
  if (!fs.existsSync(path.join(vendorDir, "NOTICE.txt"))) {
    console.warn("Aviso: falta assets/audio/vendor/spessasynth/NOTICE.txt");
  }
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Generado y verificado ${manifest.soundfont.path}: ${outBytes.length.toLocaleString()} bytes (${(outBytes.length / 1024 / 1024).toFixed(2)} MiB), ${presets.length} presets, ${verifyBank.samples.length} muestras PCM16.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
