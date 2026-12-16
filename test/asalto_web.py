#!/usr/bin/env python3
"""Abordaje desde un aviso de AC-01. Se usa la UI del juego incluso para pausar, continuar y cerrar el recibo."""

import json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from rumbos_web import html
from flight_contact_web import start, flight, choose, resume


def test_board(q, empty):
    v = json.loads((ROOT / "test/fixtures/alcaudon/contacto.json").read_text())
    l = "en" if q.mode == "touch" else "es"
    v["alcaudon"].update(laser=0 if empty else 1, missiles=0)
    v["inventory"] = {"v": 3, "favorites": [0], "slots": ["copper:3", "iron:1"]}
    v["cargo"] = {"v": 3, "favorites": [0], "slots": ["copper:5"]}
    start(q, l, v)
    origin = v["cuerpo"]
    dest = v["leg"]["to"]
    r = q.r
    book0 = r("JSON.stringify(s.course)")
    vis = r("JSON.stringify(Object.keys(s.progreso).sort())")
    cr = r("s.workshop.credits")
    if not empty:
        flight(q)
        q.act("A")
        q.ok(
            "s.air.phase==='fly'&&s.alcaudon.laser===0&&s.air.bolts.some(b=>b.k==='l')&&s.inventario.count('copper')===3"
        )
        q.key("Escape")
        q.tick(15)
        q.ok("s.air.phase==='hold'&&!s.air.rects.some(a=>a.key==='retire')")
        choose(q, "resume")
        q.wait("s.air.phase==='boarding'")
    else:
        q.ok("s.air.phase==='boarding'&&!s.air.rects.some(a=>a.key==='retire')")
    q.tick(8)
    q.ok(
        "s.air.board.pack.copper===1 && s.air.board.hold.copper===2 && s.inventario.slots[0].fav && s.bodega.slots[0].fav"
    )
    q.hit('s.air.rects.find(r=>r.key==="pause")')
    q.ok("s.air.boardHold")
    age = r("s.air.age")
    q.tick(100)
    assert age == r("s.air.age")
    q.hit('s.air.rects.find(r=>r.key==="resume")')
    q.wait("s.air.rects.some(r=>r.key==='return')")
    q.ok(
        "s.inventario.count('copper')===2&&s.bodega.count('copper')===3&&s.inventario.count('iron')===1"
    )
    paid = r("s.air.board")
    resume(q)
    if q.mode == "pad":
        q.bind_pad()
    q.wait("s.air?.rects.some(r=>r.key==='return')")
    assert r("s.air.board") == paid
    q.ok("s.inventario.count('copper')===2&&s.bodega.count('copper')===3")
    choose(q, "return")
    q.wait("!s.viaje&&!s.air")
    q.ok("s.ship.canNavigate")
    assert origin == r("s.cuerpo.id") and dest != origin
    assert book0 == r("JSON.stringify(s.course)") and cr == r("s.workshop.credits")
    q.ok(f"!s.progreso[{json.dumps(dest)}]")
    resume(q)
    q.ok(
        f's.cuerpo.id==={json.dumps(origin)}&&!s.viaje&&!s.air&&s.inventario.count("copper")===2&&s.bodega.count("copper")===3'
    )
    print(
        q.mode,
        "aviso sin depósitos" if empty else "último láser y pausa",
        paid,
        "→",
        origin,
        "sin visitar",
        dest,
        flush=True,
    )


if __name__ == "__main__":
    errors = []
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        f = Path(td) / "index.html"
        f.write_bytes(html(ROOT / "voyager.xdc"))
        f.with_name("webxdc.js").touch()
        for eng, mode in [
            (pw.chromium, "keys"),
            (pw.chromium, "pad"),
            (pw.webkit, "touch"),
        ]:
            b = eng.launch()
            q = Run(b, f, mode, errors, None, stable_origin=True)
            test_board(q, mode == "touch")
            q.ctx.close()
            b.close()
    assert not errors, errors
