#!/usr/bin/env python3
"""Excursión a ARCIRA-441 desde el menú, sin situar a EVA, añadir agua o abrir el paso por código.
El regreso orbital sí adelanta la nave hasta órbita para aislar la persistencia por cuerpo. Con
--base se repite la excavación inicial en una ranura auténtica 0.54.4 antes de cambiar de XDC.
"""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from inmersion_web import route, axes
from baliza_web import ready, go
from horizontes_web import walk, FIELD
from agua_web import raw
from lava_web import CONT, HOME
from partidas_web import transfer, task, end, commit_ready, press, home, play, settle

DIG = """()=>{window.gro=()=>s.planet.grotto;window.fl=()=>s.planet.water.snapshot();window.sig=()=>[m('grotto_field').grottoRecord(gro()),fl(),s.encodeExcavated()];window.vol=q=>{let n=0;for(let j=0;j<q.n;j++)for(let y=q.y-1;y<=q.y+3;y++)n+=s.planet.water.at(y*s.planet.widthTiles+(q.x+j)%s.planet.widthTiles);return n;};window.levels=()=>gro().beds.map(vol);window.plinks=[];const a=g.audio,play=a.play;a.play=function(id,level,pan,...rest){const ok=play.call(this,id,level,pan,...rest);if(id.startsWith('cave')&&ok)plinks.push([id,level,pan,s.player.y]);return ok};}"""


def aim(q, x, y, release=True, or_floor=False):
    r = q.r
    assert r(f"m('mining').tileAlAlcance(s.planet,s.player.x,s.player.y,{x},{y})"), (
        x,
        y,
        r("[s.player.x/16,s.player.y/16]"),
    )
    point = r(f"screenWorld(({x}+.5)*16,({y}+.5)*16)")
    if q.mode == "touch":
        r("p=>pointEvent(p,'pointerdown')", point)
    else:
        q.p.mouse.move(*point)
        q.p.mouse.down()
    q.tick(2)
    assert r(f"s.minando?.tx==={x}&&s.minando.ty==={y}"), (
        q.mode,
        x,
        y,
        r("[s.minando,s.rayo,s.player.x/16,s.player.y/16]"),
    )
    go(
        q,
        f"s.planet.tileAt({x},{y})===0"
        + (" || s.player.y>=(sp.b-1)*16" if or_floor else ""),
        100,
    )
    if q.mode == "touch":
        r("p=>pointEvent(p,'pointerup')", point)
    else:
        q.p.mouse.up()
    if release:
        r("phys(33)")


def shaft(q, old=False):
    route(q, "V1-WY-G00")
    ready(q)
    r = q.r
    q.ok("s.cuerpo.name==='ARCIRA-441'")
    axes(q, -1, -1)
    go(q, "s.player.x<77.1*16", 800)
    axes(q)
    go(q, "s.player.onGround", 380)
    walk(q, 76.5 * 16)
    go(q, "s.player.onGround", 400)
    print(
        q.mode,
        "boca del pozo",
        r("[s.player.x/16,s.player.y/16,s.player.h,s.player.health]"),
        flush=True,
    )
    if not old:
        r(DIG)
        q.ok("gro().lips[0].x===74 && gro().lips[0].y===167")
        q.tick(200)
        q.ok("plinks.length===0")
    n = 0
    for y in range(153, 159):
        for x in [75, 77, 76]:
            if r(f"s.planet.tileAt({x},{y})"):
                aim(q, x, y)
                n += 1
        if y == 156 and not old:
            r("phys(260)")
            print(
                q.mode,
                "escucha",
                r(
                    "[s.player.x/16,s.player.y/16,m('headlamp').lampArea(s),plinks.length,g.audio.usable('world')]"
                ),
                flush=True,
            )
            q.ok(
                "m('headlamp').lampArea(s)==='cave' && plinks.some(a=>a[0]==='cavePlink') && s.planet.tileAt(76,158) && !m('grotto_drip').seesStone(s.planet,m('grotto_drip').grottoEyes(s),72.5*16,167*16+4)"
            )
            q.photo("01-escucha-" + q.mode)
    walk(q, 75.9 * 16)
    go(q, "s.player.y>=166.9*16 && s.player.onGround", 500)
    return n


def tour(q, visit=None):
    r = q.r
    n = shaft(q)
    first = r("sig()")
    levels = r("levels()")
    q.ok("!s.planet.water.active.size")
    # Subir al banco seco para ver el labio de frente sin que el agua oculte la cota antigua.
    if q.mode == "keys":
        axes(q, -1, -1)
        go(q, "s.player.x<71.8*16", 450)
        axes(q)
        go(q, "s.player.onGround", 460)
        axes(q, 1)
        go(q, "s.player.x>=71.8*16", 260)
        axes(q)
        r("phys(80)")
    if q.mode == "touch":
        q.hit("s.hud.lampRect")
    else:
        q.key("t")
    q.ok("s.lampOn")
    r("phys(200)")
    q.photo("02-terrazas-" + q.mode)
    # La muestra exportable es la ranura anterior al corte, sin cambiar inventario, clima ni depósito.
    if visit:
        r(
            """()=>{const D=Date;window.Date=class extends D{constructor(...a){super(...(a.length?a:[D.UTC(2026,10,18,17)]));}};}"""
        )
        r("s.saveToSlot(2)")
        before = r("sig()")
        transfer(q, "export")
        q.p.locator('[data-slot="2"]').check()
        with q.p.expect_download() as ev:
            task(q, "download").click()
        ev.value.save_as(visit)
        end(q)
        q.p.reload()
        r(INIT)
        r(CONT)
        ready(q)
        r(DIG)
        assert r("sig()") == before
        q.tick(35)
    aim(q, 74, 167, False)
    go(q, "fl().q.length>0 && levels()[0]<" + str(levels[0]), 30)
    q.key("Escape") if q.mode == "keys" else q.hit("g.touch.buttons.P")
    q.ok("s.paused")
    mid = r("sig()")
    assert mid[1]["q"] and mid[1]["mass"] == first[1]["mass"]
    q.tick(180)
    assert r("sig()") == mid
    r("s.saveToSlot(0)")
    q.ok("g.saves.get(0).progreso.P1.water.mass===fl().mass")
    q.p.reload()
    r(INIT)
    r(CONT)
    ready(q)
    r(DIG)
    assert r("sig()") == mid
    go(q, "!s.planet.water.active.size")
    after = r("levels()")
    assert (
        after[0] < levels[0]
        and after[1] > levels[1]
        and r("fl().mass") == first[1]["mass"]
    ), (levels, after)
    q.tick(290)
    q.photo("03-cota-seca-" + q.mode)
    endwater = r("fl()")
    ends = r("sig()")
    q.tick(360)
    assert r("fl()") == endwater
    r(HOME)
    assert (
        r("fl()") == endwater
        and r("sig()[0].beds") == ends[0]["beds"]
        and r("sig()[0].forms") == ends[0]["forms"]
    )
    q.ok("s.planet.tileAt(74,167)===0")
    print(
        q.mode,
        "· rampa → pozo por broca:",
        n,
        "bloques; impacto audible tras roca. ARCIRA terrazas",
        levels[:2],
        "→",
        after[:2],
        "; masa total",
        endwater["mass"],
        "; pausa, continuar en pleno trasvase y vuelta sin rellenar.",
        flush=True,
    )


def previous(q, html, new):
    n = shaft(q, True)
    r = q.r
    q.ok("!s.planet.grotto")
    r("s.saveToSlot(0)")
    old = r(FIELD)
    base_key,storage = r("[g.saves.key,localStorage.getItem(g.saves.key)]")
    html.write_bytes(raw(new))
    q.p.reload()
    r(INIT)
    r(CONT)
    assert r(FIELD) == old and r("k=>localStorage.getItem(k)",base_key)==storage
    q.ok("!s.planet.grotto && !s.progresoActual().grotto && !s.planet.tileAt(74,167)")
    r(HOME)
    q.ok("!s.planet.grotto")
    print(
        "0.54.4 real: mismo ARCIRA con",
        n,
        "cortes, sin dique nuevo; terreno, cofre, agua previa y ranura intactos.",
        flush=True,
    )


def main():
    a = ArgumentParser()
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--base", type=Path)
    a.add_argument("--shots", type=Path)
    a.add_argument("--visit", type=Path)
    a.add_argument("--mode", choices=["keys", "touch"])
    v = a.parse_args()
    err = []
    if v.shots:
        v.shots.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        for e, mode in [(pw.chromium, "keys"), (pw.webkit, "touch")]:
            if v.mode and mode != v.mode:
                continue
            b = e.launch()
            f.write_bytes(raw(v.xdc))
            q = Run(b, f, mode, err, v.shots, stable_origin=True)
            tour(q, v.visit if mode == "keys" else None)
            q.ctx.close()
            if v.visit and mode == "keys":
                q = Run(b, f, mode, err, None, stable_origin=True)
                transfer(q, "import")
                q.p.locator("#sdFile").set_input_files(str(v.visit.resolve()))
                commit_ready(q)
                press(q, "commit")
                end(q)
                home(q)
                play(q, "load")
                q.hit("g.title.slotButtons.keys.imported")
                q.hit("g.title.slotRects[0]")
                settle(q)
                q.ok(
                    "s.loadedImport===0 && s.lampOn && s.planet.name==='ARCIRA-441' && s.planet.water.at(167*416+72)===11 && s.planet.water.at(168*416+78)===11 && s.planet.tileAt(74,167)===3 && !g.saves.get(0)"
                )
                q.ctx.close()
                print(
                    "Muestra importada de archivo en un perfil vacío, sin ocupar las ranuras locales.",
                    flush=True,
                )
            if v.base and mode == "keys":
                f.write_bytes(raw(v.base))
                q = Run(b, f, mode, err, None, stable_origin=True)
                previous(q, f, v.xdc)
                q.ctx.close()
            b.close()
    assert not err, err


if __name__ == "__main__":
    main()
