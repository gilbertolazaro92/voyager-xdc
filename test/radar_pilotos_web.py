#!/usr/bin/env python3
"""1.3.0 · Radar de pilotos en los dos mapas.

Dos pilotos reales. La señal que se dibuja es la que trae la radio de
presencia: ni rumbo guardado, ni colonia con nombre, ni historial. Durante el
tránsito no hay cuerpo y el mapa lo dice; no se dibuja una trayectoria
inventada.
"""

import argparse, json, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from pausa_ruta import pause, choice
from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, rx, frames, hear, lobby, propose, join
from travesia_web import arrive, bind, photo, launch, board
from activos_web import bus

PROBE = """()=>{window.A=g.crew;window.P=__modules['src/game/pilot_radar.js'];
window.pins=()=>P.pins(A).map(p=>[p.name,p.star,p.body,p.transit]);
window.chartPins=()=>((s.chartUi&&s.chartUi.pilotPins)||[]).map(p=>[p.name,p.id,p.transit]);
window.starPins=()=>[...P.starPins(A).values()].map(r=>[r.star,r.names.length]);
window.map=()=>({open:s.mapaAbierto,gal:!!s.galView,index:s.mapIndex,focus:s.mapFocus&&s.mapFocus.name});
}"""


def pulse(src, dst):
    """Un pulso de presencia real: la otra EVA sigue emitiendo poses aunque el
    arnés avance el reloj para despegar. Sin esto, el pin caducaría por TTL."""
    src.r("A.radio.last=-Infinity;A.radio.tickScene(s)")
    out = frames(src)
    hear(dst, out)
    dst.tick(3)
    return out


def fly(q):
    """Salir del muelle a la órbita para tener carta estelar de verdad."""
    board(q)
    launch(q)
    q.ok("s.mapaAbierto")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument("--shots", type=Path)
    a = p.parse_args()
    shots = a.shots
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    errs = []
    with tempfile.TemporaryDirectory() as td, ZipFile(a.xdc) as z:
        raw = z.read("index.html")
        with sync_playwright() as pw:
            X, W = pw.chromium.launch(), pw.webkit.launch()
            mar = pilot(Path(td), raw, X, "keys", "Mar", True, errs, shots)
            iria = pilot(Path(td), raw, W, "touch", "Iria", True, errs, shots)
            boot(mar)
            lobby(mar)
            o = propose(mar, 314159)
            rx(mar, [o])
            join(mar)
            bind(mar)
            arrive(iria, [o])
            for q in (mar, iria):
                q.r(PROBE)
            bus([mar, iria], 6)
            # 1 · Los dos en el muelle: hay señal con cuerpo, pero sin carta no hay pin.
            posed = pulse(iria, mar)
            mar.ok("pins().length===1 && pins()[0][0]==='Iria'")
            mar.ok("pins()[0][3]===false")
            mar.ok("!s.mapaAbierto")
            # 2 · Atlas galáctico: la estrella con piloto queda marcada.
            fly(mar)
            pulse(iria, mar)
            mar.r("()=>{const m=__modules['src/game/galaxy_ui.js'];m.showGalaxy(s);steps(2)}")
            mar.ok("s.galView")
            mar.ok("starPins().length===1 && starPins()[0][0]==='G00' && starPins()[0][1]===1")
            photo(mar, "17-atlas-piloto")
            # 3 · Carta del sistema: el pin cae en el cuerpo real del piloto.
            mar.r("()=>{s.galView=null;steps(2)}")
            mar.ok("s.mapaAbierto&&!s.galView")
            pulse(iria, mar)
            mar.ok("chartPins().length===1 && chartPins()[0][0]==='Iria'")
            mar.ok("chartPins()[0][1]===s.sistema.yard.id")
            photo(mar, "18-carta-piloto")
            # 4 · Tocar el pin selecciona su cuerpo; no viaja ni abre un salto.
            body = mar.r("chartPins()[0][1]")
            mar.r("()=>{const p=s.chartUi.pilotPins[0];s.chartHit(p.x,p.y);steps(1)}")
            mar.ok(
                "s.chartHit(s.chartUi.pilotPins[0].x,s.chartUi.pilotPins[0].y)"
                "==='pilot:'+g.crew.radio.peers.keys().next().value"
            )
            mar.r("()=>{s.updateStarMap(g.controls,0.016);steps(1)}")
            mar.ok("!s.viaje")
            # 5 · «Ver en el mapa» desde la pausa centra la carta sin mover a nadie.
            mar.r("()=>{s.mapaAbierto=false;steps(2)}")
            pulse(iria, mar)
            pause(mar)
            choice(mar, "active")
            mar.ok("g.crew.activeDesk.active")
            mar.r("()=>document.querySelector('#activeDesk button.ad-row').click()")
            mar.tick(2)
            mar.ok("!!g.crew.activeDesk.person")
            mar.r(
                "()=>{document.querySelector('#activeDesk [data-active=\"map\"]').click();steps(3)}"
            )
            mar.ok("!g.crew.activeDesk.active")
            mar.ok("s.mapaAbierto && !s.viaje")
            mar.ok("s.mapFocus && s.mapFocus.name==='Iria'")
            mar.ok("s.chartUi.lista[s.mapIndex].id===" + repr(body))
            photo(mar, "19-ver-en-mapa")
            # 6 · En tránsito no se inventa trayectoria: se marca la estrella.
            # El estado «hidden / transit» es el que emite el juego al despegar;
            # aquí se aplica sobre la última pose real de Iria para no depender
            # de la duración exacta del despegue. Sin anim: el receptor rechaza
            # efectos de motor en una pose sin cuerpo.
            mar.r("()=>{s.mapaAbierto=false;steps(2)}")
            pose = json.loads(bytes(posed[-1]))
            pose["kind"], pose["node"] = "hidden", "transit"
            pose["n"] = int(pose["n"]) + 100  # un paquete nuevo, no una repetición
            pose.pop("anim", None)
            hear(mar, [json.dumps(pose).encode()])
            mar.tick(3)
            mar.ok("pins().length===1 && pins()[0][3]===true")
            mar.r("()=>{if(!s.mapaAbierto)s.mapaAbierto=true;if(!s.ship.canNavigate)s.ship.canNavigate=true;steps(2)}")
            mar.r("()=>{const m=__modules['src/game/galaxy_ui.js'];m.showGalaxy(s);steps(2)}")
            mar.ok("s.galView && starPins().length===1 && starPins()[0][0]==='G00'")
            mar.r("()=>{s.galView=null;steps(2)}")
            mar.tick(2)
            mar.ok("chartPins().length===1 && chartPins()[0][2]===true")
            photo(mar, "20-transito-sin-cuerpo")
            # 7 · Sin señal no queda ningún pin en ninguno de los dos mapas.
            mar.r("()=>{s.mapaAbierto=false;A.radio.close(false);steps(2)}")
            mar.ok("pins().length===0 && starPins().length===0")
            assert not errs, errs
            print(
                "1.3.0 · radar en atlas y carta: estrella y cuerpo correctos, toque sin viaje, tránsito sin trayectoria, 0 errores.",
                flush=True,
            )
            X.close()
            W.close()


if __name__ == "__main__":
    main()
