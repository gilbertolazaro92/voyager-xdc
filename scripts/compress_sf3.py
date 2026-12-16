#!/usr/bin/env python3
"""Comprime un SoundFont SF2 PCM16 a SF3 (Ogg Vorbis) sin dependencias externas.

Preserva íntegramente INFO, pdta (presets, instrumentos, moduladores, zonas),
puntos de loop relativos a la muestra y enlaces estéreo; solo codifica cada
muestra de `smpl` a Ogg Vorbis mono y marca `sampleType |= 0x10` con `ifil = 3.0`.
"""
import hashlib
import os
import pathlib
import struct
import sys
import tempfile

import numpy as np
import soundfile as sf


def parse_chunks(buf: bytes, start: int, end: int):
    chunks = []
    pos = start
    while pos + 8 <= end:
        cid = buf[pos : pos + 4].decode("ascii")
        csz = struct.unpack_from("<I", buf, pos + 4)[0]
        data_start = pos + 8
        data_end = data_start + csz
        if cid == "LIST":
            sub = buf[data_start : data_start + 4].decode("ascii")
            chunks.append((cid, sub, parse_chunks(buf, data_start + 4, data_end)))
        else:
            chunks.append((cid, None, buf[data_start:data_end]))
        pos = data_end + (csz & 1)
    return chunks


def encode_chunk(cid: str, payload: bytes) -> bytes:
    pad = b"\x00" if (len(payload) & 1) else b""
    return cid.encode("ascii") + struct.pack("<I", len(payload)) + payload + pad


def encode_list(sub: str, children) -> bytes:
    body = sub.encode("ascii") + b"".join(
        encode_list(csub, cval) if cid == "LIST" else encode_chunk(cid, cval)
        for cid, csub, cval in children
    )
    return encode_chunk("LIST", body)


def compress_sf2_to_sf3(sf2_path: pathlib.Path, sf3_path: pathlib.Path, quality: float = 0.45):
    raw = sf2_path.read_bytes()
    assert raw[:4] == b"RIFF" and raw[8:12] == b"sfbk", "No es un archivo SF2 válido"
    top = parse_chunks(raw, 12, len(raw))

    info_list = next(c for c in top if c[0] == "LIST" and c[1] == "INFO")
    sdta_list = next(c for c in top if c[0] == "LIST" and c[1] == "sdta")
    pdta_list = next(c for c in top if c[0] == "LIST" and c[1] == "pdta")

    smpl_bytes = next(val for cid, _, val in sdta_list[2] if cid == "smpl")
    smpl_pcm = np.frombuffer(smpl_bytes, dtype="<i2").astype(np.float32) / 32768.0
    shdr_raw = bytearray(next(val for cid, _, val in pdta_list[2] if cid == "shdr"))
    assert len(shdr_raw) % 46 == 0
    num_samples = len(shdr_raw) // 46 - 1

    new_smpl = bytearray()
    with tempfile.NamedTemporaryFile(suffix=".ogg", delete=False) as tf:
        tmp_ogg = tf.name
    try:
        for i in range(num_samples):
            o = i * 46
            s_idx, e_idx, ls_idx, le_idx, sr = struct.unpack_from("<IIIII", shdr_raw, o + 20)
            sample_type = struct.unpack_from("<H", shdr_raw, o + 44)[0]
            seg = smpl_pcm[s_idx:e_idx]
            if len(seg) < 16 or (sample_type & 0x8000):
                raise ValueError(f"Muestra no soportada en índice {i}: len={len(seg)} type={sample_type}")
            # Codificar cada muestra como Ogg Vorbis mono con la misma tasa de muestreo
            sf.write(tmp_ogg, seg.reshape(-1, 1), sr, format="OGG", subtype="VORBIS", compression_level=quality)
            ogg_bytes = pathlib.Path(tmp_ogg).read_bytes()
            assert ogg_bytes[:4] == b"OggS"

            byte_start = len(new_smpl)
            byte_end = byte_start + len(ogg_bytes)
            new_smpl.extend(ogg_bytes)
            if len(ogg_bytes) & 1:
                new_smpl.append(0)

            # SF3: start/end en bytes, loopStart/loopEnd relativos a 0 en muestras, bit 0x10 (Vorbis)
            rel_ls = max(0, ls_idx - s_idx)
            rel_le = max(0, le_idx - s_idx)
            struct.pack_into("<IIII", shdr_raw, o + 20, byte_start, byte_end, rel_ls, rel_le)
            struct.pack_into("<H", shdr_raw, o + 44, sample_type | 0x10)
    finally:
        if os.path.exists(tmp_ogg):
            os.remove(tmp_ogg)

    # Actualizar ifil -> 3.0 (SF3)
    new_info = []
    for cid, csub, cval in info_list[2]:
        if cid == "ifil":
            new_info.append((cid, None, struct.pack("<HH", 3, 0)))
        else:
            new_info.append((cid, csub, cval))

    new_sdta = [("smpl", None, bytes(new_smpl))]
    new_pdta = [
        (cid, None, bytes(shdr_raw)) if cid == "shdr" else (cid, csub, cval)
        for cid, csub, cval in pdta_list[2]
    ]

    body = b"sfbk" + encode_list("INFO", new_info) + encode_list("sdta", new_sdta) + encode_list("pdta", new_pdta)
    out = b"RIFF" + struct.pack("<I", len(body)) + body
    sf3_path.write_bytes(out)
    print(
        f"SF3 listo: {sf3_path} ({len(out):,} B vs {len(raw):,} B, "
        f"{100.0 * len(out) / len(raw):.1f}%, {num_samples} muestras, "
        f"sha256={hashlib.sha256(out).hexdigest()})"
    )


if __name__ == "__main__":
    src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "assets/audio/runtime/music/voyager-gm.sf2")
    dst = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "assets/audio/runtime/music/voyager-gm.sf3")
    q = float(sys.argv[3]) if len(sys.argv) > 3 else 0.45
    compress_sf2_to_sf3(src, dst, q)
