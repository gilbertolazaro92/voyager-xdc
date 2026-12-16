#!/usr/bin/env python3
"""Reproduce los recursos de audio licenciados desde los ZIP originales.

No inventa ni descarga fuentes; sólo procesa entradas fijadas en
assets/audio/manifest.json. Efectos: transcodificación OGG -> WAV PCM16.
Beds: crossfade circular local de 80 ms y transcodificación OGG Vorbis.
"""
from __future__ import annotations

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


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    records = []
    seen_paths = set()
    seen_sources = set()
    for kind in ("effects", "beds"):
        for key, record in manifest.get(kind, {}).items():
            if record.get("license") not in {"CC0-1.0", "CC-BY-4.0"}:
                raise SystemExit(f"Licencia no permitida: {kind}.{key}: {record.get('license')}")
            if record["path"] in seen_paths:
                raise SystemExit(f"Ruta duplicada: {record['path']}")
            source_id = (record["archive"], record["source"])
            if source_id in seen_sources:
                raise SystemExit(f"El origen se reutiliza; requiere decisión explícita: {source_id}")
            seen_paths.add(record["path"])
            seen_sources.add(source_id)
            records.append(process(kind, key, record))
    provenance = ROOT / "assets/audio/provenance.json"
    provenance.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Preparados {len(records)} recursos; {sum((ROOT / r['path']).stat().st_size for r in records):,} bytes")
    print(f"Procedencia: {provenance.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
