#!/usr/bin/env python3
"""Reproduce los recursos de audio licenciados desde los ZIP originales.

No inventa ni descarga fuentes; sólo procesa entradas fijadas en
assets/audio/manifest.json. Efectos: transcodificación OGG -> WAV PCM16.
Beds: crossfade circular local de 80 ms y transcodificación OGG Vorbis.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import zipfile
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "assets/audio/manifest.json"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def crossfade_loop(data: np.ndarray, frames: int) -> np.ndarray:
    """Overlap tail onto head; the new loop has a continuous wrap seam."""
    frames = min(frames, max(1, len(data) // 8))
    t = (np.arange(frames, dtype=np.float32) + 0.5) / frames
    fade_out = np.cos(t * np.pi / 2)[:, None]
    fade_in = np.sin(t * np.pi / 2)[:, None]
    seam = data[-frames:] * fade_out + data[:frames] * fade_in
    return np.concatenate((data[frames:-frames], seam), axis=0)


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
    output = ROOT / record["path"]
    output.parent.mkdir(parents=True, exist_ok=True)
    details = "transcodificación directa OGG a WAV PCM16; sin alterar tono, nivel o duración"
    if kind == "effects":
        sf.write(output, audio, sample_rate, format="WAV", subtype="PCM_16")
    elif kind == "beds":
        fade_frames = max(1, round(sample_rate * record.get("loopCrossfadeMs", 80) / 1000))
        audio = crossfade_loop(audio, fade_frames)
        sf.write(output, audio, sample_rate, format="OGG", subtype="VORBIS")
        details = f"loop circular con fundido cruzado de {record.get('loopCrossfadeMs', 80)} ms; OGG Vorbis"
    else:
        raise SystemExit(f"Tipo desconocido: {kind}")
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
        "duration_seconds": round(len(audio) / sample_rate, 4),
        "processing": details,
        "source_page": record["page"],
    }


def inspect_audio(path: Path) -> dict:
    data, sr = sf.read(path, dtype="float32", always_2d=True)
    mono = data.mean(axis=1)
    peak = float(np.max(np.abs(data)))
    full_rms = float(np.sqrt(np.mean(mono ** 2)))
    nz = np.where(np.abs(mono) > max(peak * 0.02, 1e-4))[0]
    active = mono[nz[0]:nz[-1] + 1] if len(nz) else mono
    return {
        "sr": sr,
        "ch": int(data.shape[1]),
        "full_ms": round(len(mono) * 1000 / sr, 1),
        "active_ms": round(len(active) * 1000 / sr, 1),
        "lead_ms": round(nz[0] * 1000 / sr, 1) if len(nz) else -1.0,
        "trail_ms": round((len(mono) - 1 - nz[-1]) * 1000 / sr, 1) if len(nz) else -1.0,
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
    for kind in ("effects", "beds"):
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
            if sha256(out_path.read_bytes()) != pr.get("output_sha256"):
                raise SystemExit(f"output_sha256 no coincide para {key}")
            m = inspect_audio(out_path)
            print(
                f"{kind[:3]} {key:14s} sr={m['sr']} ch={m['ch']} "
                f"full={m['full_ms']:6.1f}ms act={m['active_ms']:6.1f}ms "
                f"lead={m['lead_ms']:5.1f}ms trail={m['trail_ms']:5.1f}ms "
                f"peak={m['peak']:.3f} rms={m['rms']:.3f} act_rms={m['active_rms']:.3f} clip={m['clip']}"
            )
    extra = sorted(set(prov_by_id) - expected_ids)
    if extra:
        raise SystemExit(f"Entradas huérfanas en provenance.json: {', '.join(extra)}")
    print(f"Verificados {len(expected_ids)} recursos (source_sha256 y output_sha256 OK).")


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
    for kind in ("effects", "beds"):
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
