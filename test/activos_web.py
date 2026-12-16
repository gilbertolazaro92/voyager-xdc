#!/usr/bin/env python3
"""1.2.0 · «Jugadores activos» en la pausa, con el mensaje privado real.

Dos pilotos de verdad en dos WebViews aislados. La lista sale de la radio de
presencia (poses y avisos), nunca del historial del adjunto: si alguien deja de
tener señal, desaparece; si vuelve, reaparece.

1.6.5 · La lista es la **puerta única** del mensaje privado: cada fila lleva
«Escribir», que abre el hilo de esa pareja con el cuadro de texto listo y lo
estrena si no existía. No hay bandeja de Personal ni código que comparar.
"""

import argparse, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from pausa_ruta import pause, choice, flight_back
from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, rx, outgoing, frames, hear, lobby, propose, join
from travesia_web import arrive, bind, photo
from personal_web import setup as psetup

PROBE = """()=>{window.R=g.crew.activeDesk;window.A=g.crew;window.B=A.personal.box;
window.act=(id)=>{const b=document.querySelector('#activeDesk [data-active="'+id+'"]');if(!b)throw Error('sin '+id);b.click();return true};
window.rows=()=>[...document.querySelectorAll('#activeDesk button.ad-row')].map(b=>b.dataset.by);
window.names=()=>[...document.querySelectorAll('#activeDesk button.ad-row .ad-copy strong')].map(b=>b.textContent);
window.states=()=>[...document.querySelectorAll('#activeDesk button.ad-row .ad-state')].map(b=>b.textContent);
window.writers=()=>[...document.querySelectorAll('#activeDesk [data-active="write"]')].map(b=>b.dataset.by);
window.write=(by)=>{const b=[...document.querySelectorAll('#activeDesk [data-active="write"]')].find(x=>x.dataset.by===by);if(!b)throw Error('sin escribir para '+by);b.click();return true};
window.heading=()=>document.querySelector('#activeDesk h2')?.textContent||'';
window.foot=()=>document.querySelector('#activeDesk .ad-foot')?.textContent||'';
window.swap=N=>{window.steps=N;};
}"""


def open_list(q):
    pause(q)
    choice(q, "active")
    q.ok('R.active && document.querySelector("#activeDesk").open')
    q.r(PROBE)


def close_list(q):
    if q.r("R.active"):
        q.p.locator('#activeDesk [data-active="close"]').click()
        q.tick(3)
    q.ok("!R.active && s.paused")


def bus(qs, rounds=4):
    """Carril de actualizaciones: cada ronda recoge lo que cada perfil envía y lo
    reparte a todos, incluido el eco. Sin esto, una tarjeta o una solicitud
    pueden quedarse en la bandeja de salida y el test mentiría."""
    seen = []
    for _ in range(rounds):
        batch = []
        for q in qs:
            q.r("()=>steps(4)")
            batch += outgoing(q)
        if not batch:
            break
        seen += batch
        for q in qs:
            rx(q, batch)
            q.tick(2)
    return seen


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
            o = propose(mar, 771002)
            rx(mar, [o])
            join(mar)
            bind(mar)
            arrive(iria, [o])
            for q in (mar, iria):
                psetup(q)
                q.r(PROBE)
            # 1 · Sin señal ajena no se inventa a nadie.
            open_list(mar)
            mar.ok("rows().length===0")
            mar.ok('heading().includes("Jugadores activos")')
            mar.ok('g.crew.activeDesk.list.total===0')
            mar.ok("!s.pauseOptions().some(o=>o.id==='save')")
            mar.ok("s.pauseOptions().some(o=>o.id==='active')")
            photo(mar, "12-lista-vacia")
            close_list(mar)
            # 2 · Iria da señal: la lista la nombra sin abrir ningún hilo.
            frames(iria)
            iria.r("A.radio.last=-Infinity;A.radio.tickScene(s)")
            hear(mar, frames(iria))
            mar.tick(4)
            open_list(mar)
            mar.ok("names().includes('Iria')")
            mar.ok("states().some(t=>t.includes('Señal reciente'))")
            mar.ok("states().some(t=>t.includes('Sin hilo'))")
            mar.ok("B.cards.size<=1")
            photo(mar, "13-lista-con-piloto")
            # 3 · La fila lleva «Escribir»: abre el hilo de Iria con el cuadro listo.
            bus([iria, mar], 4)
            for q in (iria, mar):
                q.r(PROBE)
                q.tick(3)
            before = mar.r("B.cards.size")
            target = mar.r("rows()[0]")
            mar.ok("writers().length===1")
            mar.r("window.write('" + target + "')")
            mar.tick(4)
            mar.ok("!R.active && A.chatDesk.active")
            mar.ok("A.chatDesk.mode==='thread'")
            mar.ok("!A.chatDesk.publicTalk")
            mar.ok("A.chatDesk.person.by==='" + target + "'")
            mar.ok("A.chatDesk.person.name==='Iria'")
            mar.ok("!A.chatDesk.area.hidden")
            mar.ok("B.cards.size===" + str(before))
            assert "no está cifrado" in mar.p.locator("#wirePrivate").inner_text()
            photo(mar, "15-ficha-a-personal")
            # 4 · El primer mensaje abre el hilo de verdad: llega a Iria sin permiso que aceptar.
            hello = "Sonda en el muelle oeste."
            mar.p.locator("#wireCompose").fill(hello)
            mar.p.locator("#wireSend").click()
            mar.r("()=>B.chain")
            mar.tick(3)
            bus([iria, mar], 4)
            for q in (iria, mar):
                q.r(PROBE)
                q.tick(3)
            # El canal quedó abierto tras escribir: se vuelve a la pausa por la ruta normal.
            if mar.r("A.chatDesk.active"):
                flight_back(mar)
            open_list(mar)
            mar.ok("states().some(t=>t.includes('Hilo abierto'))")
            mar.ok("writers().length===1")
            photo(mar, "16-lista-hilo")
            close_list(mar)
            flight_back(mar)
            # 5 · Silencio: al dejar de oír la radio, la lista se vacía sola.
            iria.r("A.radio.close(false)")
            iria.r("qa.elapsed(90000)")
            mar.r("qa.elapsed(90000)")
            mar.r("()=>steps(4)")
            open_list(mar)
            mar.ok("rows().length===1")
            mar.ok("states().some(t=>t.includes('Sin señal'))")
            photo(mar, "17-lista-sin-senal")
            close_list(mar)
            # 6 · Pasado el silencio largo, la lista lo olvida: no es un historial.
            mar.r("qa.elapsed(360000)")
            mar.r("()=>steps(4)")
            close_list(mar)
            open_list(mar)
            mar.ok("rows().length===0")
            mar.ok('document.body.innerText.includes("Nadie")')
            close_list(mar)
            # 7 · Al salir de la expedición no queda panel abierto ni estado suelto.
            mar.r("g.leaveExpedition()")
            mar.tick(6)
            mar.ok("!g.crew.active && !g.crew.activeDesk.active")
            assert not errs, errs
            print(
                "1.2.0 · lista de activos en Pausa: señal viva sin historial; «Escribir» abre el hilo de la pareja con el cuadro listo y el primer mensaje llega sin permiso; 0 errores.",
                flush=True,
            )
            X.close()
            W.close()


if __name__ == "__main__":
    main()
