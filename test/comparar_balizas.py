#!/usr/bin/env python3
"""Mismos cuerpos en los XDC .54.1 y .54.2. Compara también las ausencias; no estima sitios a partir de probabilidades."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from zipfile import ZipFile
from statistics import median
import json

ROOT = Path(__file__).resolve().parents[1]


def main():
    a = ArgumentParser(description=__doc__)
    a.add_argument("--base", required=True, type=Path)
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--n", type=int, default=96)
    v = a.parse_args()
    with TemporaryDirectory() as t:

        def read(xdc):
            h = Path(t) / "internal"
            out = h.with_suffix(".json")
            z = ZipFile(xdc)
            h.write_bytes(z.read("index.html"))
            z.close()
            run(
                ["node", str(ROOT / "test/censo_horizontes.js"), str(h), str(out), str(v.n), "baliza"],
                check=True,
            )
            return json.loads(out.read_text())

        old = read(v.base)
        new = read(v.xdc)
        assert len(old) == len(new)
        sites = []
        eligible = 0
        for o, n in zip(old, new):
            assert o.pop("beacon") is None
            q = n.pop("beacon")
            assert o == n, (n["root"], n["star"], n["id"])
            ok = n["kind"] == "planeta" and n["extended"] and n["type"] == "frozen"
            eligible += ok
            if q:
                assert ok
                sites.append(q)
        assert sites and 0 < len(sites) < eligible
        print(
            f"{len(old)} superficies en {v.n} sistemas: mismas huellas, rampas, población, recursos, agua, lava y placas de hielo. {eligible} yermos glaciales extensos elegibles; {len(sites)} con baliza y {sum(bool(q['lab']) for q in sites)} con parte en L-07. Mediana desde la rampa al mástil: {median(abs(q['mast']) for q in sites):.1f} bloques."
        )


if __name__ == "__main__":
    main()
