#!/usr/bin/env python3
"""Control A/B de Rastros cruzados y Equipo frente al XDC anterior a los enlaces (.54.2)."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from subprocess import run
from concurrent.futures import ThreadPoolExecutor
import json

ROOT = Path(__file__).resolve().parents[1]


def main():
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("--base", type=Path, required=True)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--n", type=int, default=96)
    args = ap.parse_args()
    with TemporaryDirectory() as d:

        def census(pair):
            path, tag = pair
            f = Path(d) / (tag + ".html")
            out = f.with_suffix(".json")
            with ZipFile(path) as z:
                f.write_bytes(z.read("index.html"))
            run(
                ["node", str(ROOT / "test/censo_horizontes.js"), str(f), str(out), str(args.n), "rastros"],
                check=True,
            )
            return json.loads(out.read_bytes())

        with ThreadPoolExecutor(2) as ex:
            old, new = ex.map(census, [(args.base, "antes"), (args.xdc, "despues")])
            a = b = c = total = 0
        for p, q in zip(old, new, strict=True):
            assert not p.pop("links")
            links = q.pop("links")
            assert p == q, (q["root"], q["star"], q["id"])
            total += len(links)
            a += bool(links)
            src = {fr for fr, to, _ in links if to == "beacon"}
            b += src == {"lab", "dome"}
            c += len(src) == 1
        print(
            f"{len(new)} superficies equivalentes en {args.n} sistemas. {a} mundos con {total} enlaces comprobados contra destinos reales. Balizas con dos tipos de fuente: {b}; con uno solo: {c}. Mismas rampas, terrenos, cofres, población, líquidos, hielo y balizas que en .54.2."
        )


if __name__ == "__main__":
    main()
