#!/usr/bin/env python3
"""B-03 en el XDC sin red. Recorrido desde el menú: ninguna colocación de EVA, del sensor ni del clima.
--base compara una visita real de .54.1 con la misma semilla abierta por primera vez en la nueva edición.
"""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from vestigios_web import bind
from inmersion_web import route, axes, HELP
from horizontes_web import walk, manual, FIELD
from partidas_web import transfer, press, task, end, commit_ready, home, play, settle
from lava_web import CONT

BIND = """()=>{window.be=()=>s.planet.beacon;window.bm=m('ice_beacon');window.leg=()=>s.ruins.find(q=>q.id===be().lab);window.mark=()=>bm.beaconNear(s);window.proof=()=>JSON.stringify([s.inventario.toJSON(),s.bodega.toJSON(),s.workshop.credits,s.encodeExcavated(),s.progresoActual().iceBeacon]);window.pointEvent=(pt,name)=>g.canvas.dispatchEvent(new PointerEvent(name,{pointerId:624,pointerType:'touch',button:0,buttons:name==='pointerup'?0:1,clientX:pt[0],clientY:pt[1],bubbles:true,cancelable:true}));window.heard=[];const hud=s.hud,old=hud.toast;hud.toast=function(v,...a){if(v===g.i18n.t('bSnow'))heard.push({left:s.clima.proximo-s.clima.t,wet:s.clima.activo,kind:s.clima.tipo});return old.call(this,v,...a)}; }"""


def ready(q):
    bind(q.p)
    q.r(BIND)
    q.r(HELP)


def go(q, expr, maxn=3500):
    return q.r("n=>runUntil(()=>(" + expr + "),n)", maxn)


def load(q):
    q.p.reload()
    q.r(INIT)
    q.r(CONT)
    ready(q)


def local_slot(q, slot):
    q.key("Escape") if q.mode == "keys" else q.hit("g.touch.buttons.P")
    q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]")
    if q.r("s.slotIndex>=3"):
        q.hit("s.slotButtons.keys.local")
    q.hit("s.slotRects[%d]" % slot)
    q.ok("!!g.saves.get(%d)" % slot)


def pulse(q):
    # El gatillo actúa de verdad sobre el racor. Un pulso de combate no puede sustituir la broca.
    toggle = lambda: q.key("v") if q.mode == "keys" else q.hit("s.hud.toolRect")
    toggle()
    q.ok("s.sia.mode==='fuego'")
    pt = q.r("screenWorld(be().ex,(be().row-.5)*16)")
    q.tick(4)
    if q.mode == "touch":
        q.r("p=>pointEvent(p,'pointerdown')", pt)
    else:
        q.p.mouse.move(*pt)
        q.p.mouse.down()
    q.tick(10)
    q.ok("s.sia.heat>0 && s.planet.tileAt(be().end,be().row-1)>0 && mark()==='bDig'")
    if q.mode == "touch":
        q.r("p=>pointEvent(p,'pointerup')", pt)
    else:
        q.p.mouse.up()
    q.tick(4)
    toggle()
    q.ok("s.sia.mode==='broca'")


def cut(q, row):
    r = q.r
    pt = r("y=>screenWorld(be().ex,(y+.5)*16)", row)
    tx = r("be().end")
    q.ok(f"s.planet.tileAt({tx},{row})>0")
    if q.mode == "touch":
        r("p=>pointEvent(p,'pointerdown')", pt)
    else:
        q.p.mouse.move(*pt)
        q.p.mouse.down()
    q.tick(2)
    q.ok(f"s.minando?.tx==={tx}&&s.minando.ty==={row}")
    go(q, f"s.planet.tileAt({tx},{row})===0", 80)
    if q.mode == "touch":
        r("p=>pointEvent(p,'pointerup')", pt)
    else:
        q.p.mouse.up()
    q.tick(4)


def field(q):
    r = q.r
    route(q, "V1-4-G00")
    r("g.i18n.setLanguage('es')")
    ready(q)
    q.ok(
        "s.cuerpo.name==='MIROSS-831' && s.cuerpo.id==='P3' && be().stage==='field' && be().lead===5 && !!leg() && !s.inventario.total()"
    )
    dx = r("[dist(s.player.x,be().x)/16,dist(s.player.x,leg().doorX)/16]")
    assert 19 < dx[0] < 21 and 32 < dx[1] < 34, dx
    walk(q, r("leg().doorX"))
    q.act("B")
    q.ok("s.inside?.site===be().lab")
    walk(q, r("bm.LOG_X"), True)
    q.act("B")
    q.ok("s.supplyModal?.kind==='iceLog' && bm.logBearing(s)==='bWest'")
    q.photo("01-parte-" + q.mode)
    q.hit("s.supplyModal.rects.find(x=>x.key==='back')")
    walk(q, 34, True)
    q.act("B")
    q.ok("!s.inside")
    walk(q, r("be().x+18"))
    q.ok("mark()==='bMast'")
    q.act("B")
    q.ok("s.hud.toasts.some(t=>t.text===g.i18n.t('bFollow')) && be().stage==='field'")
    q.photo("02-veleta-" + q.mode)
    # Pasar al otro lado del pozo, sin quitar el suelo bajo las botas ni cambiar la cámara.
    walk(q, r("be().ex-19"))
    q.ok("mark()==='bDig'")
    pulse(q)
    row = r("be().row")
    cut(q, row - 1)
    q.ok("!bm.uncovered(s.planet) && mark()==='bDig'")
    cut(q, row)
    q.ok("bm.uncovered(s.planet) && mark()==='bLift' && s.inventario.total()===2")
    q.photo("03-sonda-" + q.mode)
    manual(q, 0)
    old = r("proof()")
    load(q)
    assert r("proof()") == old
    q.ok("mark()==='bLift'")
    q.act("B")
    q.ok("be().stage==='carried' && !mark() && s.workshop.credits===0 && s.inventario.total()===2")
    q.photo("04-sensor-" + q.mode)
    manual(q, 1)
    carry = r("proof()")
    load(q)
    assert r("proof()") == carry
    transfer(q, "export")
    q.p.locator('[data-slot="1"]').check()
    with q.p.expect_download(timeout=10000) as ev:
        task(q, "download").click()
    archive = ev.value.path().read_bytes()
    end(q)
    print(
        q.mode,
        "· MIROSS-831: laboratorio a",
        round(dx[1]),
        "bloques al este; parte indica oeste. Veleta a",
        round(dx[0]),
        "del pie de rampa y cable de cinco. Dos bloques reales extraídos. Ranuras con sensor al descubierto y sujeto al traje; recarga y exportación.",
        flush=True,
    )
    return archive, carry


def finish(q, archive, carry):
    r = q.r
    transfer(q, "import")
    q.p.locator("#sdFile").set_input_files(
        {"name": "miross.voyager.json", "mimeType": "application/json", "buffer": archive}
    )
    commit_ready(q)
    press(q, "commit")
    end(q)
    home(q)
    play(q, "load")
    q.hit("g.title.slotButtons.keys.imported")
    q.hit("g.title.slotRects[0]")
    settle(q)
    ready(q)
    assert r("proof()") == carry
    q.ok("s.loadedImport===0 && !g.saves.get(0)")
    r("g.i18n.setLanguage('es')")
    walk(q, r("s.ship.doorFoot-25"))
    go(q, "s.ship.canBoard(s.player)", 140)
    q.act("B")
    q.ok("s.ship.phase!=='outside'")
    go(q, "s.ship.phase==='ready'")
    q.act("A")
    go(q, "s.ship.phase==='flight'")
    axes(q, 0, -1)
    go(q, "s.ship.canNavigate")
    axes(q)
    q.tick(3)
    q.act("S")
    moon = r("s.sistema.bodies.find(b=>b.kind==='luna').id")
    q.travel(moon)
    q.ok("!be() && s.progreso.P3.iceBeacon.stage==='carried' && !s.progresoActual().iceBeacon")
    q.act("S")
    q.travel("P3")
    q.ok("be().stage==='carried' && dist(be().ex,be().x)===-80")
    assert r("proof()") == carry
    q.act("A")
    go(q, "s.ship.seated", 3500)
    q.act("B")
    go(q, "s.ship.free")
    walk(q, r("be().x"))
    q.ok("mark()==='bFit'")
    # Reparar durante una nevada ya presente: jamás debe avisar con carácter retroactivo.
    go(q, "s.clima.activo", 1600)
    q.act("B")
    q.ok("be().stage==='online' && mark()==='bRead' && heard.length===0")
    q.act("B")
    q.ok("be().stage==='online' && s.inventario.total()===2 && !s.workshop.credits")
    walk(q, r("be().x+49"))
    q.ok("!mark()")
    go(q, "!s.clima.activo", 5800)
    go(q, "heard.length===1", 5500)
    q.ok(
        "heard[0].kind==='nieve' && !heard[0].wet && heard[0].left<=20 && heard[0].left>=19.98 && s.hud.noticeRects.some(n=>n.lines.join(' ')===g.i18n.t('bSnow'))"
    )
    q.photo("05-preaviso-" + q.mode)
    lead = r("heard[0].left")
    local_slot(q, 2)
    sky = r("g.saves.get(2).progreso.P3.iceBeacon.sky")
    q.tick(95)
    assert r("s.progresoActual().iceBeacon.sky") == sky
    load(q)
    q.ok("be().said && !s.clima.activo && !heard.length")
    assert abs(r("s.clima.proximo-s.clima.t") - (sky["next"] - sky["at"])) < 0.1
    go(q, "s.clima.activo", 1250)
    q.ok("!heard.length && s.clima.tipo==='nieve'")
    r("phys(120)")
    q.ok("s.clima.intensidad>.4 && s.clima.particulas.some(p=>p.vivo)")
    q.photo("06-nevada-" + q.mode)
    walk(q, r("s.ship.doorFoot-20"))
    q.ok("Math.abs(dist(s.player.x,be().x))>18*16")
    go(q, "!s.clima.activo", 5800)
    go(q, "heard.length===1", 5500)
    q.ok("heard[0].left>19.98 && heard[0].left<=20")
    go(q, "s.clima.activo", 1250)
    q.ok("heard.length===1 && !s.workshop.credits && s.inventario.total()===2")
    print(
        q.mode,
        "· Perfil vacío importado, salida en Alondra, luna, regreso y reinstalación sin cobro. Aviso visible a %.3f s; pausa y recarga a mitad del mismo frente sin repetirlo. Dos nevadas reales y ningún material duplicado."
        % lead,
        flush=True,
    )


def historical(q, f, new):
    r = q.r
    route(q, "V1-4-G00")
    q.ok("g.version==='0.54.1' && s.cuerpo.name==='MIROSS-831'")
    manual(q, 0)
    before = r(FIELD)
    base_key,slot = r("[g.saves.key,localStorage.getItem(g.saves.key)]")
    f.write_bytes(new)
    load(q)
    assert r(FIELD) == before
    q.ok("!be()")
    assert r("k=>localStorage.getItem(k)",base_key)==slot
    home(q)
    route(q, "V1-4-G00")
    q.ok("s.planet.beacon && s.planet.beacon.stage==='field'")
    assert r(FIELD) == before
    assert r("k=>localStorage.getItem(k)",base_key)==slot
    print(
        q.mode,
        "· Visita guardada en .54.1: sin baliza. Primera llegada nueva a la misma semilla: baliza presente. Tiles, relieves, recursos, cubetas, ruinas y ranura histórica sin cambios.",
        flush=True,
    )


def main():
    a = ArgumentParser(description=__doc__)
    a.add_argument("--base", type=Path)
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--shots", type=Path)
    a.add_argument("--mode", choices=["keys", "touch"])
    v = a.parse_args()
    errors = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        new = raw(v.xdc)
        for mode, engine in [("keys", pw.chromium), ("touch", pw.webkit)]:
            if v.mode and mode != v.mode:
                continue
            b = engine.launch()
            f.write_bytes(new)
            page = lambda: Run(b, f, mode, errors, v.shots, stable_origin=True)
            q = page()
            a = field(q)
            q.ctx.close()
            q = page()
            finish(q, *a)
            q.ctx.close()
            if v.base:
                f.write_bytes(raw(v.base))
                q = page()
                historical(q, f, new)
                q.ctx.close()
            b.close()
        assert not errors, errors


if __name__ == "__main__":
    main()
