#!/usr/bin/env python3
"""Impacto por gravedad sobre una ranura escrita por el XDC .54.6 real. Fixture:
altura de suelta, vida inicial y materiales; el aterrizaje, la caja, el regreso,
las acciones a pie, la descarga a bodega y el guardado son los de producción."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from inmersion_web import route
from baliza_web import ready, go
from variantes_grutas_web import march
from horizontes_web import FIELD
from lava_web import CONT
from partidas_web import play, press, settle


def trace(q, f, current):
    route(q, "V1-2A-G00")
    ready(q)
    q.ok("g.version==='0.54.6'")
    q.r(
        """()=>{const p=s.player,x=(Math.floor(s.ship.doorFoot/16)+7.5)*16;p.putOnSurface(x);p.health=8;p.y-=15*16;p.fallStartY=p.y;p.onGround=false;p.vx=p.vy=0;s.inventario.add('gold',64);s.inventario.favorite(0);s.inventario.add('reactorCore',1);s.reactor.issued=true;s.workshop.credits=13;s.ship.fuel=27;s.bodega.add('copper',3);s.saveToSlot(0)}"""
    )
    orig = q.r("g.saves.get(0)")
    legacy_key, old = q.r("[g.saves.key,localStorage.getItem(g.saves.key)]")
    field = q.r(FIELD)
    f.write_bytes(current)
    q.p.reload()
    q.r(INIT)
    play(q, "continue")
    q.ok("g.desk.mode==='version'")
    press(q, "accept")
    settle(q)
    ready(q)
    q.ok("s.createdWith==='0.54.6' && s.returns.rows.length===0 && !s.returning")
    assert q.r("s.inventario.toJSON()") == orig["inventory"] and q.r(FIELD) == field
    go(q, "s.returning?.phase==='lost'", 500)
    q.ok("s.player.health===0 && s.player.onGround && s.returns.rows[0].load[0].fav")
    fuel = q.r("s.ship.fuel")
    q.tick(22)
    q.photo("06-impacto-" + q.mode)
    go(q, "s.returning?.phase==='sync'")
    q.tick(24)
    q.photo("07-pasarela-" + q.mode)
    q.r("for(let i=0;i<64&&s.returning;i++)steps(1)")
    assert q.r("s.ship.fuel") == fuel
    q.ok("s.player.returnGrace>2.9 && s.workshop.credits===13 && !s.inventario.total()")
    q.ok("m('return_field').visorReturn(s).includes('Prof.') && !!s.hud.returnRect")
    tx = q.r("Math.floor(s.returns.rows[0].anchor.x/16)")
    march(q, tx)
    q.ok("m('return_field').nearReturns(s).length===1")
    q.photo("08-repisa-" + q.mode)
    q.r("s.inventario.add('iron',16*64)")
    q.act("B")
    q.ok(
        "s.supplyModal?.kind==='returnBox' && s.supplyModal.notice===2 && s.inventario.total()===1024 && s.returns.rows.length===1"
    )
    q.photo("09-faltan-huecos-" + q.mode)
    q.hit("ch('back')")
    if q.mode == "touch":
        q.hit("g.touch.buttons.M")
    else:
        q.key("i")
    q.hit("s.invUi.actions.send")
    q.hit("s.invUi.huecos[1]")
    q.hit("s.invUi.actions.send")
    q.ok("s.bodega.count('iron')===128 && s.inventario.usados()===14")
    q.hit("s.invUi.close")
    q.act("B")
    q.ok(
        "s.inventario.has('reactorCore') && s.inventario.slots.some(v=>v?.id==='gold'&&v.fav&&v.n===64) && !s.returns.rows.length && s.returnEchoes.length===1"
    )
    assert q.r("k=>localStorage.getItem(k)",legacy_key) == old
    q.p.reload()
    q.r(INIT)
    q.r(CONT)
    ready(q)
    q.ok(
        "!s.returns.rows.length && s.inventario.slots[0].fav && s.inventario.has('reactorCore') && s.bodega.count('iron')===0"
    )
    assert q.r("g.saves.get(0)") == orig
    print(
        q.mode,
        "0.54.6 → caída exterior real; cofre cerrado por 2 huecos, envío de 128 a bodega, oro favorito + RI-01 recuperados. Ranura antigua y terreno iguales.",
        flush=True,
    )


def main():
    a = ArgumentParser()
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--base", type=Path, required=True)
    a.add_argument("--shots", type=Path)
    v = a.parse_args()
    err = []
    if v.shots:
        v.shots.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        new = raw(v.xdc)
        for eng, mode in [(pw.chromium, "keys"), (pw.webkit, "touch")]:
            f.write_bytes(raw(v.base))
            b = eng.launch()
            q = Run(b, f, mode, err, v.shots, stable_origin=True)
            trace(q, f, new)
            q.ctx.close()
            b.close()
    assert not err, err


if __name__ == "__main__":
    main()
