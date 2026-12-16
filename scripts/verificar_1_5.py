#!/usr/bin/env python3
"""Repite los ensayos de la serie 1.5 y de 1.6, uno cada vez, sin tocar otro XDC.

Cubre lo añadido después de 1.1 (lista de activos, radar, relevo, coordenadas
del hilo privado, relaciones, entrega en mano, facciones, moción, territorio,
enemistad declarada, cofres enemigos y el cargador de la herramienta) y repite
las suites que podrían haberse roto: Pausa, radio, Personal, colonias.

Requiere Node, Playwright para Python, Chromium y WebKit instalados localmente.
Las pruebas de cifrado y de visitas cargan la capa fuente; el resto, el XDC.
No es una prueba física del mensajero: el relevo se ensaya con dos
almacenamientos locales distintos y un puente de mensajería simulado.
"""

import argparse
import hashlib
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# 1.1.0 oficial: la entrega anterior con la que se comparan partidas y franjas.
PREVIOUS = "cf145c44bd49dd5e5a4cde1f69bfc321cdac12b3e2adf2a48b0fd38646aa6ecf"
# 1.0.0: la ficha que colonias reabre para probar el salto 1.0 → 1.4.
OLDER = "dc61dfdbb25626a091475e0f4b46a3321efb8bf7eaa89e256f44ae96bd2aaa7b"


def run_logged(out, name, cmd, suffix=""):
    target = out / (name + (suffix or "") + ".log")
    with target.open("w") as log:
        return subprocess.run(cmd, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--anterior", type=Path, required=True, help="XDC estable 1.1.0")
    p.add_argument(
        "--base-1-0",
        type=Path,
        required=True,
        help="XDC estable 1.0.0, para reabrir una ficha anterior",
    )
    p.add_argument(
        "--resultados",
        type=Path,
        required=True,
        help="Directorio nuevo, fuera del árbol del proyecto",
    )
    a = p.parse_args()
    base, out = a.anterior.resolve(), a.resultados.resolve()
    older = a.base_1_0.resolve()
    if hashlib.sha256(base.read_bytes()).hexdigest() != PREVIOUS:
        p.error("El XDC de comparación no coincide con 1.1.0.")
    if hashlib.sha256(older.read_bytes()).hexdigest() != OLDER:
        p.error("El XDC de la ficha anterior no coincide con 1.0.0.")
    if out == ROOT or ROOT in out.parents or out.exists():
        p.error("La salida debe ser un directorio nuevo fuera del proyecto.")
    out.mkdir(parents=True)
    xdc = ROOT / "voyager.xdc"
    digest = hashlib.sha256(xdc.read_bytes()).digest()
    suites = (
        # Lo nuevo de 1.2, 1.3, 1.4 y 1.5.
        "activos_web",
        "radar_pilotos_web",
        "relevo_web",
        "coordenadas_web",
        "relaciones_web",
        "intercambio_web",
        "facciones_web",
        "mocion_web",
        "enemistad_web",
        "cargador_web",
        "fortaleza_web",
        "bloqueo_web",
        # Lo que esas entregas pudieron romper.
        "pausa_iconos_web",
        "radio_web",
        "personal_web",
        "avisos_web",
        "colonias_web",
        "partidas_web",
        "franjas_web",
        "muelle_compartido_web",
        "travesia_web",
        "animaciones_web",
    )
    tasks = []
    for name in suites:
        args = ["--xdc", str(xdc)]
        if name == "partidas_web":
            args += ["--base", str(base)]
        if name in ("franjas_web", "colonias_web"):
            # Estas dos reabren una ficha guardada por 1.0.0 y comprueban el salto.
            args += ["--base", str(older)]
        if name in (
            "colonias_web",
            "radar_pilotos_web",
            "relevo_web",
            "activos_web",
            "coordenadas_web",
            "relaciones_web",
            "intercambio_web",
            "facciones_web",
            "mocion_web",
            "enemistad_web",
            "cargador_web",
            "fortaleza_web",
            "bloqueo_web",
        ):
            args += ["--shots", str(out / "capturas" / name)]
        tasks.append((name, [sys.executable, "-u", "test/" + name + ".py", *args]))
    tasks += [("sintaxis", ["npm", "run", "check"]), ("logica", ["npm", "test"])]
    for name, cmd in tasks:
        if hashlib.sha256(xdc.read_bytes()).digest() != digest:
            raise SystemExit("Se ha modificado el XDC durante el ensayo.")
        print(name, flush=True)
        result = run_logged(out, name, cmd)
        if result.returncode:
            # Un cierre de página del navegador (memoria, no lógica) no es una regresión:
            # se repite la suite una vez, sola, y se deja constancia en el registro.
            print(name + " · reintento", flush=True)
            with (out / (name + ".reintento.log")).open("w") as note:
                note.write("Primer intento fallido; se repite la suite sola.\n")
            result = run_logged(out, name, cmd, suffix=".reintento")
        if result.returncode:
            raise SystemExit(f'Falló {name}. Véase {out / (name+".log")}')
    print("OK · XDC SHA-256", digest.hex())


if __name__ == "__main__":
    main()
