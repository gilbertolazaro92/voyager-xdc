#!/usr/bin/env python3
"""Reproduce los recursos de audio licenciados desde los ZIP originales.

No inventa ni descarga fuentes; sólo procesa entradas fijadas en
assets/audio/manifest.json y en los ZIP de assets/audio/source/:
- Efectos y tonos: mezcla a mono, recorte opcional de silencios/duración,
  fundidos, filtros y normalización de RMS activo hacia targetRms con techo de pico.
- Beds: fundido cruzado circular (loopCrossfadeMs) y normalización opcional
  con techo de pico o soft-limit explícito.
- El formato final lo determina record.path: MP3, WAV PCM16 u OGG Vorbis.
  El lote actual usa 144 MP3 y dos WAV (uiTick y jetOff); --verify no reescribe nada.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
import zipfile
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "assets/audio/manifest.json"
DEFAULT_PEAK_CEILING = 0.90
MIN_GAIN = 0.15
MAX_GAIN = 4.0


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def active_bounds(data: np.ndarray, threshold_ratio: float = 0.02) -> tuple[int, int]:
    peak = float(np.max(np.abs(data)))
    if peak <= 0.0:
        return 0, len(data)
    env = np.max(np.abs(data), axis=1)
    nz = np.where(env > max(peak * threshold_ratio, 1e-4))[0]
    if not len(nz):
        return 0, len(data)
    return int(nz[0]), int(nz[-1]) + 1


def active_rms(data: np.ndarray, threshold_ratio: float = 0.02) -> float:
    mono = data.mean(axis=1)
    s, e = active_bounds(data, threshold_ratio)
    act = mono[s:e] if e > s else mono
    return float(np.sqrt(np.mean(act ** 2)))


def apply_fades(data: np.ndarray, sample_rate: int, fade_in_ms: float, fade_out_ms: float) -> np.ndarray:
    out = data.copy()
    if fade_in_ms > 0:
        n = min(len(out), max(1, round(sample_rate * fade_in_ms / 1000)))
        t = (np.arange(n, dtype=np.float32) + 0.5) / n
        out[:n] *= np.sin(t * np.pi / 2)[:, None]
    if fade_out_ms > 0:
        n = min(len(out), max(1, round(sample_rate * fade_out_ms / 1000)))
        t = (np.arange(n, dtype=np.float32) + 0.5) / n
        out[-n:] *= np.cos(t * np.pi / 2)[:, None]
    return out


def soft_limit(data: np.ndarray, ceiling: float) -> tuple[np.ndarray, float]:
    knee = ceiling * 0.75
    abs_x = np.abs(data)
    over = abs_x > knee
    pct = round(float(np.mean(over)) * 100.0, 3)
    if not np.any(over):
        return data, 0.0
    out = data.copy()
    span = ceiling - knee
    excess = (abs_x[over] - knee) / span
    out[over] = np.sign(data[over]) * (knee + span * np.tanh(excess))
    return out, pct


def crossfade_loop(data: np.ndarray, frames: int) -> np.ndarray:
    """Overlap tail onto head; the new loop has a continuous wrap seam."""
    frames = min(frames, max(1, len(data) // 8))
    t = (np.arange(frames, dtype=np.float32) + 0.5) / frames
    fade_out = np.cos(t * np.pi / 2)[:, None]
    fade_in = np.sin(t * np.pi / 2)[:, None]
    seam = data[-frames:] * fade_out + data[:frames] * fade_in
    return np.concatenate((data[frames:-frames], seam), axis=0)


def highpass(audio: np.ndarray, sample_rate: int, cutoff_hz: float) -> np.ndarray:
    """Pasa-altos suave de fase cero en el dominio de la frecuencia para quitar retumbo grave."""
    if cutoff_hz <= 0 or len(audio) < 8:
        return audio
    freqs = np.fft.rfftfreq(len(audio), 1.0 / sample_rate)
    t0 = cutoff_hz * 0.7
    gain = np.clip((freqs - t0) / max(cutoff_hz - t0, 1.0), 0.0, 1.0)
    gain = 0.5 - 0.5 * np.cos(np.pi * gain)
    spec = np.fft.rfft(audio, axis=0) * gain[:, None]
    return np.fft.irfft(spec, n=len(audio), axis=0).astype(np.float32)


def process(kind: str, key: str, record: dict) -> dict:
    zip_path = ROOT / record["archive"]
    if not zip_path.is_file():
        raise SystemExit(f"Falta el archivo fuente: {zip_path}")
    with zipfile.ZipFile(zip_path) as archive:
        names = set(archive.namelist())
        if record["source"] not in names:
            raise SystemExit(f"{record['source']} no está en {record['archive']}")
        source_bytes = archive.read(record["source"])
    audio, sample_rate = sf.read(io.BytesIO(source_bytes), dtype="float32", always_2d=True)
    orig_len = len(audio)
    notes: list[str] = []
    trimmed_lead_ms = 0.0
    trimmed_trail_ms = 0.0
    soft_limited_pct = 0.0
    applied_gain_db = 0.0
    residual_db: float | None = None

    is_effect = kind in ("effects", "tones")
    if is_effect:
        if record.get("mono", True) and audio.shape[1] > 1:
            audio = audio.mean(axis=1, keepdims=True).astype(np.float32)
            notes.append("mezcla a mono")
        start_ms = float(record.get("startMs", 0.0))
        if start_ms > 0:
            off = min(max(0, len(audio) - 1), round(sample_rate * start_ms / 1000))
            trimmed_lead_ms += round(off * 1000 / sample_rate, 1)
            audio = audio[off:]
            notes.append(f"inicio en {start_ms:g} ms")
        if record.get("trim", False):
            s, e = active_bounds(audio)
            lead_pad = round(sample_rate * 2 / 1000)
            trail_pad = round(sample_rate * 15 / 1000)
            new_s = max(0, s - lead_pad)
            new_e = min(len(audio), e + trail_pad)
            if new_s > 0 or new_e < len(audio):
                trimmed_lead_ms += round(new_s * 1000 / sample_rate, 1)
                trimmed_trail_ms += round((len(audio) - new_e) * 1000 / sample_rate, 1)
                audio = audio[new_s:new_e]
                notes.append(f"recorte de silencios (-{trimmed_lead_ms:.1f} ms inicio, -{trimmed_trail_ms:.1f} ms final)")
        max_ms = record.get("maxMs")
        if max_ms is not None:
            cap = max(1, round(sample_rate * float(max_ms) / 1000))
            if cap < len(audio):
                trimmed_trail_ms += round((len(audio) - cap) * 1000 / sample_rate, 1)
                audio = audio[:cap]
                notes.append(f"duración limitada a {max_ms} ms")
        hp_hz = float(record.get("highpassHz", 0.0))
        if hp_hz > 0:
            audio = highpass(audio, sample_rate, hp_hz)
            notes.append(f"pasa-altos suave {hp_hz:g} Hz")
        fade_in_ms = float(record.get("fadeInMs", 2.0 if trimmed_lead_ms > 0 else 0.0))
        fade_out_ms = float(record.get("fadeOutMs", 12.0 if trimmed_trail_ms > 0 or max_ms is not None else 4.0))
        if fade_in_ms > 0 or fade_out_ms > 0:
            audio = apply_fades(audio, sample_rate, fade_in_ms, fade_out_ms)
            notes.append(f"fundidos {fade_in_ms:g}/{fade_out_ms:g} ms")
    elif kind == "beds":
        if record.get("mono", False) and audio.shape[1] > 1:
            audio = audio.mean(axis=1, keepdims=True).astype(np.float32)
            notes.append("mezcla a mono")
        loop_ms = record.get("loopCrossfadeMs", 80)
        fade_frames = max(1, round(sample_rate * loop_ms / 1000))
        audio = crossfade_loop(audio, fade_frames)
        notes.append(f"loop circular con fundido cruzado de {loop_ms} ms")
    else:
        raise SystemExit(f"Tipo desconocido: {kind}")

    target_rms = record.get("targetRms")
    output = ROOT / record["path"]
    is_mp3 = output.suffix.lower() == ".mp3"
    ceiling = float(record.get("peakCeiling", 0.82 if is_mp3 else DEFAULT_PEAK_CEILING))
    if target_rms is not None:
        cur_rms = active_rms(audio) if is_effect else float(np.sqrt(np.mean(audio.mean(axis=1) ** 2)))
        peak = float(np.max(np.abs(audio)))
        if cur_rms > 1e-6 and peak > 1e-6:
            max_gain = float(record.get("maxGain", MAX_GAIN))
            desired = max(MIN_GAIN, min(max_gain, float(target_rms) / cur_rms))
            if record.get("softLimit", False):
                # Aplicar soft-limit suave sobre la ganancia deseada (tope opcional maxGain)
                audio = audio * desired
                audio, soft_limited_pct = soft_limit(audio, ceiling)
                notes.append(f"RMS→{target_rms} con soft-limit ({soft_limited_pct:.2f}% muestras)")
            else:
                gain = min(desired, ceiling / peak)
                audio = audio * gain
                desired = gain
                notes.append(f"normalización RMS→{target_rms} (techo pico {ceiling:.2f})")
            applied_gain_db = round(20.0 * math.log10(max(desired, 1e-6)), 2)

    output.parent.mkdir(parents=True, exist_ok=True)
    if is_mp3:
        q = float(record.get("mp3Quality", 0.5))
        sf.write(output, audio, sample_rate, format="MP3", subtype="MPEG_LAYER_III", compression_level=q)
        final_metrics = inspect_audio(output)
        if final_metrics["peak"] > 0.94 or final_metrics["clip"] > 0:
            trim_gain = 0.88 / max(final_metrics["peak"], 0.95)
            audio = audio * trim_gain
            applied_gain_db = round(applied_gain_db + 20.0 * math.log10(trim_gain), 2)
            sf.write(output, audio, sample_rate, format="MP3", subtype="MPEG_LAYER_III", compression_level=q)
            notes.append(f"atenuación pico MP3 ({trim_gain:.2f}x)")
        notes.append(f"MP3 (q={q:g})")
    elif is_effect:
        sf.write(output, audio, sample_rate, format="WAV", subtype="PCM_16")
        notes.append("WAV PCM16")
    else:
        sf.write(output, audio, sample_rate, format="OGG", subtype="VORBIS")
        notes.append("OGG Vorbis")

    # Medir sobre el archivo realmente escrito (incluye pérdida Vorbis/MP3 o cuantización PCM16)
    final_metrics = inspect_audio(output)
    if target_rms is not None and final_metrics["active_rms"] > 1e-6:
        measured = final_metrics["active_rms"] if is_effect else final_metrics["rms"]
        if measured > 1e-6:
            residual_db = round(20.0 * math.log10(measured / float(target_rms)), 2)

    output_bytes = output.read_bytes()
    return {
        "id": key,
        "kind": kind,
        "path": record["path"],
        "source_archive": record["archive"],
        "source_file": record["source"],
        "creator": record["creator"],
        "license": record["license"],
        "source_sha256": sha256(source_bytes),
        "output_sha256": sha256(output_bytes),
        "sample_rate": sample_rate,
        "channels": int(audio.shape[1]),
        "source_duration_seconds": round(orig_len / sample_rate, 4),
        "duration_seconds": round(final_metrics["full_ms"] / 1000.0, 4),
        "applied_gain_db": applied_gain_db,
        "target_rms": target_rms,
        "achieved_active_rms": final_metrics["active_rms"] if is_effect else final_metrics["rms"],
        "residual_db": residual_db,
        "peak": final_metrics["peak"],
        "trimmed_lead_ms": round(trimmed_lead_ms, 1),
        "trimmed_trail_ms": round(trimmed_trail_ms, 1),
        "soft_limited_pct": soft_limited_pct,
        "processing": "; ".join(notes),
        "source_page": record["page"],
    }


def inspect_audio(path: Path) -> dict:
    data, sr = sf.read(path, dtype="float32", always_2d=True)
    mono = data.mean(axis=1)
    peak = float(np.max(np.abs(data)))
    full_rms = float(np.sqrt(np.mean(mono ** 2)))
    s, e = active_bounds(data)
    active = mono[s:e] if e > s else mono
    return {
        "sr": sr,
        "ch": int(data.shape[1]),
        "full_ms": round(len(mono) * 1000 / sr, 1),
        "active_ms": round(len(active) * 1000 / sr, 1),
        "lead_ms": round(s * 1000 / sr, 1),
        "trail_ms": round((len(mono) - e) * 1000 / sr, 1),
        "peak": round(peak, 3),
        "rms": round(full_rms, 3),
        "active_rms": round(float(np.sqrt(np.mean(active ** 2))), 3),
        "clip": int(np.sum(np.abs(data) >= 0.999)),
    }


def verify(manifest: dict, provenance_path: Path) -> None:
    if not provenance_path.is_file():
        raise SystemExit(f"Falta procedencia: {provenance_path}")
    prov_records = json.loads(provenance_path.read_text(encoding="utf-8"))
    prov_by_id = {r["id"]: r for r in prov_records}
    if len(prov_by_id) != len(prov_records):
        raise SystemExit("Hay IDs duplicados en provenance.json")
    expected_ids = set()
    total_bytes = 0
    for kind in ("effects", "beds", "tones"):
        for key, record in manifest.get(kind, {}).items():
            if key in expected_ids:
                raise SystemExit(f"ID duplicado en manifiesto: {key}")
            expected_ids.add(key)
            pr = prov_by_id.get(key)
            if not pr:
                raise SystemExit(f"Falta procedencia para {kind}.{key}")
            zip_path = ROOT / record["archive"]
            with zipfile.ZipFile(zip_path) as archive:
                src_bytes = archive.read(record["source"])
            if sha256(src_bytes) != pr.get("source_sha256"):
                raise SystemExit(f"source_sha256 no coincide para {key}")
            out_path = ROOT / record["path"]
            if not out_path.is_file():
                raise SystemExit(f"Falta archivo runtime para {key}: {out_path}")
            out_bytes = out_path.read_bytes()
            total_bytes += len(out_bytes)
            if sha256(out_bytes) != pr.get("output_sha256"):
                raise SystemExit(f"output_sha256 no coincide para {key}")
            m = inspect_audio(out_path)
            target = record.get("targetRms")
            res = ""
            if target:
                meas = m["active_rms"] if kind in ("effects", "tones") else m["rms"]
                if meas > 1e-6:
                    res = f" diff={20.0 * math.log10(meas / float(target)):+5.1f}dB"
            print(
                f"{kind[:3]} {key:14s} sr={m['sr']} ch={m['ch']} "
                f"full={m['full_ms']:6.1f}ms act={m['active_ms']:6.1f}ms "
                f"trail={m['trail_ms']:5.1f}ms peak={m['peak']:.3f} "
                f"rms={m['rms']:.3f} act_rms={m['active_rms']:.3f}{res} clip={m['clip']}"
            )
    extra = sorted(set(prov_by_id) - expected_ids)
    if extra:
        raise SystemExit(f"Entradas huérfanas en provenance.json: {', '.join(extra)}")
    print(f"Verificados {len(expected_ids)} recursos; {total_bytes:,} bytes (source_sha256 y output_sha256 OK).")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="Verifica hashes y muestra métricas sin reescribir archivos.")
    args = parser.parse_args()
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    provenance = ROOT / "assets/audio/provenance.json"
    if args.verify:
        verify(manifest, provenance)
        return
    records = []
    seen_paths = set()
    seen_sources = set()
    seen_ids = set()
    for kind in ("effects", "beds", "tones"):
        for key, record in manifest.get(kind, {}).items():
            if key in seen_ids:
                raise SystemExit(f"ID duplicado en manifiesto: {key}")
            if record.get("license") not in {"CC0-1.0", "CC-BY-4.0"}:
                raise SystemExit(f"Licencia no permitida: {kind}.{key}: {record.get('license')}")
            if record["path"] in seen_paths:
                raise SystemExit(f"Ruta duplicada: {record['path']}")
            source_id = (record["archive"], record["source"])
            if source_id in seen_sources:
                raise SystemExit(f"El origen se reutiliza; requiere decisión explícita: {source_id}")
            seen_ids.add(key)
            seen_paths.add(record["path"])
            seen_sources.add(source_id)
            records.append(process(kind, key, record))
    provenance.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Preparados {len(records)} recursos; {sum((ROOT / r['path']).stat().st_size for r in records):,} bytes")
    print(f"Procedencia: {provenance.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
