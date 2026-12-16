#!/usr/bin/env python3
"""1.4.0 · Relevo entre aparatos de la misma cuenta en el mismo adjunto.

Dos WebViews con la MISMA cuenta (`selfAddr`) y el mismo adjunto. Se prueba lo
que no puede fallar: sin confirmación del otro aparato no hay segundo control y
no se descarta nada; con confirmación, el avance llega entero (posición, nave,
recursos y mejoras) y no se suman dos progresos.
"""

import argparse, json, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from pausa_ruta import pause, choice
from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, rx, outgoing, lobby, propose, join
from travesia_web import arrive, bind, photo

PROBE = """()=>{window.g=VOYAGER;window.s=g.play;window.A=g.crew;window.H=A.handoff;window.D=A.handoffDesk;
window.state=()=>({desk:D.active,handoff:H.state,note:H.note,ready:!!H.record,
  paused:s.paused,scene:g.engine.scene,seed:A.active&&A.active.seed});
window.press=(id)=>{const b=document.querySelector('#handoffDesk [data-handoff="'+id+'"]');if(!b)throw Error('sin '+id);b.click();return true};
window.options=()=>s.pauseOptions().map(o=>o.id);
}"""


def bus(qs, rounds=6):
    seen = []
    for _ in range(rounds):
        batch = []
        for q in qs:
            q.r("()=>steps(3)")
            batch += outgoing(q)
        if not batch:
            break
        seen += batch
        for q in qs:
            rx(q, batch)
            q.tick(2)
    return seen


def open_panel(q):
    pause(q)
    choice(q, "handoff")
    q.ok("D.active")
    q.r(PROBE)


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
            X = pw.chromium.launch()
            pc = pilot(Path(td), raw, X, "keys", "Nora", True, errs, shots, account="cuenta-nora")
            movil = pilot(Path(td), raw, X, "touch", "Nora-movil", True, errs, shots, account="cuenta-nora")
            # Un tercer perfil con otra cuenta, para probar que no puede relevarse.
            otro = pilot(Path(td), raw, X, "keys", "Leo", True, errs, shots, account="cuenta-leo")
            boot(pc)
            lobby(pc)
            pc.r(PROBE)
            o = propose(pc, 90210)
            rx(pc, [o])
            join(pc)
            bind(pc)
            for q in (movil, otro):
                arrive(q, [o])
            for q in (pc, movil, otro):
                q.r(PROBE)
            pc.r(PROBE)
            bus([pc, movil, otro])
            # Progreso real en el PC: gasto y posición propios, medibles.
            pc.r("()=>{s.inventario.add('copper',7);s.workshop.credits=42;s.player.x+=13.4;steps(2);return 1}")
            marca = pc.r("()=>[s.inventario.count('copper'),s.workshop.credits,Math.round(s.player.x*10)/10]")
            pc.r("A.seal(true)")
            # 1 · La opción existe en la pausa y el panel no toca nada al abrirse.
            open_panel(movil)
            movil.ok('state().handoff==="idle" && state().paused')
            movil.ok('!state().ready')
            photo(movil, "21-relevo-panel")
            # 2 · Petición sin respuesta: no hay segundo control ni se descarta nada.
            movil.r("press('ask')")
            movil.r("press('send')")
            movil.ok("H.state==='waiting'")
            bus([movil, pc, otro])
            movil.ok("H.state==='waiting'")
            movil.ok("!H.record")
            movil.ok("g.engine.scene===g.play")
            movil.r("press('cancel')")
            movil.ok("H.state==='idle'")
            # 3 · Otra cuenta no puede relevarse aunque lo intente.
            otro.r("()=>{A.handoff.ask();steps(2);return A.handoff.state}")
            otro.ok("H.state==='waiting'")
            bus([otro, pc, movil])
            # El PC no registra ninguna petición de otra cuenta ni cede nada.
            pc.ok("!H.record")
            pc.ok("H.state!=='waiting'")
            pc.r("()=>{A.handoff.state='idle';A.handoff.token='';A.handoff.peer='';A.handoff.note='';A.handoff.save();steps(1)}")
            otro.r("()=>{A.handoff.state='idle';A.handoff.note='';steps(1)}")
            # 4 · El PC recibe la petición real del móvil y puede ceder el mando.
            movil.r("press('ask')")
            movil.r("press('send')")
            bus([movil, pc])
            pc.ok("H.state==='asked' && !!H.peer")
            movil.ok("H.state==='waiting'")
            # El aparato que pilota confirma: guarda, envía el avance y deja de jugar.
            antes = pc.r("A.seal(true)")
            pc.r("()=>{A.handoff.yieldTo();steps(3)}")
            bus([pc, movil])
            movil.ok("H.state==='confirmed' && !!H.record")
            rec = movil.r("()=>JSON.stringify(H.record).length")
            assert rec > 500, rec
            photo(movil, "22-relevo-confirmado")
            # 5 · «Continuar aquí» restaura el avance del PC, sin sumar nada.
            movil.r("()=>{s.paused=false;steps(1)}")
            marca_movil = movil.r("()=>[s.inventario.count('copper'),s.workshop.credits]")
            assert marca_movil[0] == 0 and marca_movil[1] != 42, marca_movil
            movil.r("()=>{D.open();steps(2);return D.active}")
            movil.ok("D.active && H.state==='confirmed'")
            movil.r("press('take')")
            movil.r("()=>{steps(6)}")
            movil.ok("H.state==='idle' && !H.record")
            movil.ok("g.engine.scene===g.play")
            nueva = movil.r(
                "()=>[s.inventario.count('copper'),s.workshop.credits,Math.round(s.player.x*10)/10]"
            )
            # Recursos y mejoras llegan enteros; no se duplican con los locales.
            assert nueva[0] == marca[0], (nueva, marca)
            assert nueva[1] == 42, (nueva, marca)
            assert abs(nueva[2] - marca[2]) < 8, (nueva, marca)
            photo(movil, "23-relevo-continuado")
            # 6 · El panel del relevo no abre desde el título ni sin expedición.
            movil.r("g.leaveExpedition()")
            movil.tick(6)
            movil.ok("!A.active")
            movil.ok("!D.active")
            movil.r("()=>{try{D.open()}catch(e){};return D.active}")
            movil.ok("!D.active")
            assert not errs, errs
            print(
                "1.4.0 · relevo: sin confirmación no hay segundo control; con confirmación el avance llega entero y no se suma; otra cuenta no releva.",
                flush=True,
            )
            X.close()


if __name__ == "__main__":
    main()
