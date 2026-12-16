#!/usr/bin/env python3
"""Repite los ensayos de la entrega 1.1, uno cada vez, sin tocar otro XDC.
Requiere Node, Playwright para Python, Chromium y WebKit instalados localmente.
La prueba de cifrado carga la capa fuente. No es una prueba física del mensajero.
"""

import argparse
import hashlib
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PREVIOUS = "dc61dfdbb25626a091475e0f4b46a3321efb8bf7eaa89e256f44ae96bd2aaa7b"


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--anterior", type=Path, required=True, help="XDC estable 1.0.0"
    )
    p.add_argument(
        "--resultados",
        type=Path,
        required=True,
        help="Directorio nuevo, fuera del árbol del proyecto",
    )
    a = p.parse_args()
    base, out = a.anterior.resolve(), a.resultados.resolve()
    if hashlib.sha256(base.read_bytes()).hexdigest() != PREVIOUS:
        p.error("El XDC de comparación no coincide con 1.0.0.")
    if out == ROOT or ROOT in out.parents or out.exists():
        p.error("La salida debe ser un directorio nuevo fuera del proyecto.")
    out.mkdir(parents=True)
    xdc = ROOT / "voyager.xdc"
    digest = hashlib.sha256(xdc.read_bytes()).digest()
    suites = (
        "colonias_web",
        "animaciones_web",
        "franjas_web",
        "partidas_web",
        "muelle_compartido_web",
        "travesia_web",
        "radio_web",
        "avisos_web",
        "personal_web",
        "pausa_iconos_web",
        "ajuste_web",
        "visitas_ajuste_web",
    )
    tasks = []
    for name in suites:
        args = (
            []
            if name in ("visitas_ajuste_web",)
            else ["--xdc", str(xdc)]
        )
        if name in ("partidas_web", "franjas_web", "colonias_web"):
            args += ["--base", str(base)]
        if name == "colonias_web":
            args += ["--shots", str(out / "capturas")]
        tasks.append((name, [sys.executable, "-u", "test/" + name + ".py", *args]))
    tasks += [("sintaxis", ["npm", "run", "check"]), ("logica", ["npm", "test"])]
    for name, cmd in tasks:
        if hashlib.sha256(xdc.read_bytes()).digest() != digest:
            raise SystemExit("Se ha modificado el XDC durante el ensayo.")
        print(name, flush=True)
        with (out / (name + ".log")).open("w") as log:
            result = subprocess.run(cmd, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
        if result.returncode:
            raise SystemExit(f'Falló {name}. Véase {out / (name+".log")}')
    print("OK · XDC SHA-256", digest.hex())


if __name__ == "__main__":
    main()
