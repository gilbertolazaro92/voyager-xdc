#!/usr/bin/env python3
"""Recorrido LR-01 sobre el XDC sin red. Entra por la pasarela y obtiene la carga del
cofre normal de Nácar. La muerte la provoca el custodio: no se inyectan daño, llaves,
coordenadas, teletransportes ni guardados. Prueba además el archivo en un perfil vacío.
"""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from agua_web import raw
from inmersion_web import route, axes
from baliza_web import ready, go
from partidas_web import transfer, task, end, commit_ready, press, home, play, settle


def walk(q, x):
    d = 1 if x > q.r("s.inside.x") else -1
    axes(q, d)
    go(q, f"{d}*({x}-s.inside.x)<2", 550)
    axes(q)
    q.tick(3)
    assert abs(q.r("s.inside.x") - x) < 9


def doors(q, to):
    walk(
        q,
        q.r("m('habitat').ROOMS[s.inside.room].items.find(v=>v[0]==='" + to + "')[1]"),
    )
    q.act("B")
    q.ok(f"s.inside.room==='{to}'")
    q.tick(18)


def open_keys(q):
    if q.mode == "keys":
        q.key("i")
        q.key("k")
    elif q.mode == "pad":
        q.pad(8)
        q.pad(10)
    else:
        q.hit("g.touch.buttons.M")
        q.hit("s.invUi.returnKeys")
    q.ok("s.supplyModal?.kind==='returnKeys' && !s.invOpen")


def voyage(q, visit=None):
    route(q, "V1-2A-G00")
    ready(q)
    if q.mode == "pad":
        q.r("g.i18n.setLanguage('en')")
    if q.mode == "touch":
        q.p.emulate_media(reduced_motion="reduce")
    q.ok("s.cuerpo.name==='HELEDA-580'&&!s.returns.rows.length")
    q.act("B")
    go(q, "s.ship.phase==='ready'")
    q.act("A")
    go(q, "s.ship.phase==='flight'")
    axes(q, 0, -1)
    go(q, "s.ship.canNavigate")
    axes(q)
    q.tick(15)
    q.act("B")
    q.ok("s.supplyModal?.kind==='receiver'")
    q.hit("ch('dock')")
    go(q, "!s.inside.moor")
    q.tick(24)
    doors(q, "loom")
    doors(q, "spool")
    walk(q, 279)
    q.act("B")
    q.ok("s.supplyModal?.kind==='chest'")
    q.hit("ch('stack')")
    q.hit("ch('back')")
    load = q.r("s.inventario.toJSON()")
    n = q.r("s.inventario.total()")
    assert n > 0
    normal = q.r("s.wreck.box.bag.toJSON()")
    fuel = q.r("s.ship.fuel")
    slots = q.r("localStorage.getItem(g.saves.key)")
    walk(q, 205)
    go(q, "s.returning?.phase==='lost'", 2400)
    q.ok(
        "s.inside.room==='spool' && s.player.health===0 && s.returns.rows.length===1 && !s.inventario.total()"
    )
    assert q.r("s.returning.reduced") == (q.mode == "touch")
    q.tick(18)
    q.photo("01-desconexion-" + q.mode)
    go(q, "s.returning?.phase==='sync'")
    q.tick(19)
    q.photo("02-enlace-" + q.mode)
    go(q, "!s.returning")
    q.ok("s.inside.room==='collar'&&s.ship.mooredWreck&&s.player.returnGrace>2.9")
    assert (
        q.r("s.ship.fuel") == fuel and q.r("localStorage.getItem(g.saves.key)") == slots
    )
    open_keys(q)
    q.photo("03-llave-" + q.mode)
    if q.mode == "pad":
        q.pad(13)
        q.pad(0)
        q.ok("s.returns.selected===null")
        q.pad(12)
        q.pad(0)
        q.ok("s.returns.selected===1")
        q.pad(1)
    else:
        q.hit("ch('off')")
        q.ok("s.returns.selected===null")
        q.hit("ch('guide')")
        q.ok("s.returns.selected===1")
        q.hit("ch('back')")
    q.ok("s.invOpen && s.invUi.returnKeys && s.inventario.slots.length===16")
    q.hit("s.invUi.close")
    q.tick(4)
    if visit:
        # La visita se guarda por decisión expresa, nunca por morir.
        q.r(
            """()=>{const D=Date;window.Date=class extends D{constructor(...xs){super(...(xs.length?xs:[D.UTC(2026,10,18,17)]));}};}"""
        )
        q.key("Escape")
        q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]")
        q.hit("s.slotRects[2]")
        q.ok("g.saves.get(2).returns.rows.length===1")
        transfer(q, "export")
        q.p.locator('[data-slot="2"]').check()
        with q.p.expect_download() as ev:
            task(q, "download").click()
        ev.value.save_as(visit)
        end(q)
        home(q)
        play(q, "continue")
        settle(q)
        ready(q)
        q.ok("s.inside.room==='collar'&&s.returns.rows[0].room==='spool'")
    doors(q, "loom")
    doors(q, "spool")
    x = q.r("s.returns.rows[0].anchor.x")
    walk(q, x - 18)
    q.photo("04-caja-" + q.mode)
    slots = q.r("localStorage.getItem(g.saves.key)")
    q.act("B")
    q.ok("!s.returns.rows.length && s.returnEchoes.length===1 && !s.supplyModal")
    q.tick(12)
    q.photo("05-retiro-" + q.mode)
    assert (
        q.r("s.inventario.toJSON()") == load
        and q.r("s.wreck.box.bag.toJSON()") == normal
        and q.r("localStorage.getItem(g.saves.key)") == slots
    )
    q.ok("s.wreck.guards.spool.hp>0 && s.wreck.guards.loom.hp>0")
    q.tick(30)
    q.ok("!s.returnEchoes.length")
    q.act("B")
    assert q.r("s.inventario.total()") == n
    print(
        q.mode,
        "pasarela → Nácar → cofre normal → pulso letal → esclusa → LR-01 → misma sala. Recuperadas",
        n,
        "unidades, sin vencer al custodio ni modificar la ranura.",
        flush=True,
    )


def imported(q, file):
    transfer(q, "import")
    q.p.locator("#sdFile").set_input_files(str(file.resolve()))
    commit_ready(q)
    press(q, "commit")
    end(q)
    home(q)
    play(q, "load")
    q.hit("g.title.slotButtons.keys.imported")
    q.hit("g.title.slotRects[0]")
    settle(q)
    ready(q)
    q.ok(
        "s.loadedImport===0 && !g.saves.get(2) && s.inside.room==='collar' && s.returns.rows[0].room==='spool'"
    )
    doors(q, "loom")
    doors(q, "spool")
    walk(q, q.r("s.returns.rows[0].anchor.x"))
    q.act("B")
    q.ok(
        "!s.returns.rows.length && s.inventario.total()>0 && g.saves.get(3).returns.rows.length===1"
    )
    print(
        "Visita importable: carga recuperada desde perfil vacío; el banco importado sigue intacto.",
        flush=True,
    )


def main():
    a = ArgumentParser()
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--shots", type=Path)
    a.add_argument("--visit", type=Path)
    a.add_argument("--mode", choices=["keys", "pad", "touch"])
    v = a.parse_args()
    err = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.write_bytes(raw(v.xdc))
        f.with_name("webxdc.js").touch()
        for eng, mode in [
            (pw.chromium, "keys"),
            (pw.webkit, "touch"),
            (pw.chromium, "pad"),
        ]:
            if v.mode and v.mode != mode:
                continue
            b = eng.launch()
            q = Run(b, f, mode, err, v.shots, stable_origin=True)
            visit = v.visit if mode == "keys" else None
            voyage(q, visit)
            q.ctx.close()
            if visit:
                q = Run(b, f, mode, err, None, stable_origin=True)
                imported(q, visit)
                q.ctx.close()
            b.close()
    assert not err, err


if __name__ == "__main__":
    main()
