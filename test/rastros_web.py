#!/usr/bin/env python3
"""Dos notas leídas a pie en el XDC. No coloca actores, no abre la galería ni fuerza la lectura de la placa."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from inmersion_web import route
from baliza_web import ready, go
from horizontes_web import walk, manual
from lava_web import CONT


def tour(q):
    r = q.r
    route(q, "V1-B4-G00")
    ready(q)
    r("g.i18n.setLanguage('en')" if q.mode == "touch" else "g.i18n.setLanguage('es')")
    r("window.note=k=>[...s.planet.notes.values()].find(r=>r.from.kind===k && r.to.kind==='beacon');void 0")
    assert r("s.cuerpo.name==='RADEON-314' && note('lab').to===note('dome').to")
    walk(q, r("note('lab').from.door"))
    q.act("B")
    walk(q, r("bm.LOG_X"), True)
    q.act("B")
    q.ok("s.supplyModal.kind==='iceLog' && note('lab').read && !note('dome').read")
    q.photo("parte-" + q.mode)
    q.hit("s.supplyModal.rects.find(q=>q.key==='back')")
    manual(q, 0)
    expected = r("s.progresoActual().fieldNotes")
    q.p.reload()
    r(INIT)
    r(CONT)
    ready(q)
    assert r("s.progresoActual().fieldNotes") == expected
    walk(q, 34, True)
    q.act("B")
    r(
        "window.d=[...s.planet.notes.values()].find(r=>r.from.kind==='dome'&&r.to.kind==='beacon').from.anchor;void 0"
    )
    walk(q, r("d.doorX"))
    r("phys(24)")
    u, top, bottom = r("[d.tx-1,d.shaftY/16,d.ty]")
    n = 0
    for y in range(top, bottom):
        for x in [u - 1, u + 1, u]:
            if not r(f"s.planet.tileAt({x},{y})"):
                continue
            pt = r(f"screenWorld(({x}+.5)*16,({y}+.5)*16)")
            if q.mode == "touch":
                r("p=>pointEvent(p,'pointerdown')", pt)
            else:
                q.p.mouse.move(*pt)
                q.p.mouse.down()
            go(q, f"!s.planet.tileAt({x},{y})", 100)
            if q.mode == "touch":
                r("p=>pointEvent(p,'pointerup')", pt)
            else:
                q.p.mouse.up()
            r("phys(30)")
            n += 1
    go(q, "s.player.onGround")
    q.ok("m('vestige_sites').ruinNear(s)?.id===d.id")
    q.act("B")
    walk(q, r("bm.LOG_X"), True)
    q.act("B")
    q.ok("s.supplyModal.kind==='trailLog' && m('field_notes').roomNote(s).read")
    q.photo("placa-" + q.mode)
    assert r("s.progresoActual().fieldNotes.links.filter(q=>q[2]).length") == 2
    print(
        q.mode,
        "· RADEON: parte, guardar/continuar,",
        n,
        "bloques retirados y placa real de D-12; dos lecturas independientes para la misma B-03.",
        flush=True,
    )


def previous(pw, base, new, file, err):
    # Visita antigua auténtica, no una edición de su JSON. La fuente local no se reescribe al consultar.
    file.write_bytes(raw(base))
    b = pw.chromium.launch()
    q = Run(b, file, "keys", err, None, stable_origin=True)
    r = q.r
    route(q, "V1-B4-G00")
    ready(q)
    walk(q, r("leg().doorX"))
    q.act("B")
    walk(q, r("bm.LOG_X"), True)
    q.act("B")
    q.ok("s.supplyModal.kind==='iceLog'")
    q.hit("s.supplyModal.rects.find(r=>r.key==='back')")
    manual(q, 1)
    sig = "[s.inside.room,s.inside.site,s.inside.x,s.inventario.toJSON(),s.progresoActual().iceBeacon,s.progresoActual().vestiges,s.encodeExcavated()]"
    before = r(sig)
    base_key,storage = r("[g.saves.key,localStorage.getItem(g.saves.key)]")
    file.write_bytes(raw(new))
    q.p.reload()
    r(INIT)
    r(CONT)
    ready(q)
    assert r(sig) == before and r("k=>localStorage.getItem(k)",base_key)==storage
    q.ok("!s.planet.notes && !s.progresoActual().fieldNotes && bm.logBearing(s)")
    q.wait("s.inside.flash===0 && !g.portal.active")
    q.act("B")
    q.ok("s.supplyModal.kind==='iceLog'")
    q.ctx.close()
    b.close()
    print(
        "RADEON visitado en .54.2 conserva su parte antiguo, el mástil y los cofres; leer después de migrar no reescribe la ranura.",
        flush=True,
    )


def main():
    ap = ArgumentParser()
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    ap.add_argument("--base", type=Path, help="XDC .54.2 auténtico")
    a = ap.parse_args()
    err = []
    if a.shots:
        a.shots.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as dt, sync_playwright() as pw:
        f = Path(dt) / "index.html"
        f.write_bytes(raw(a.xdc))
        f.with_name("webxdc.js").touch()
        for e, mode in [(pw.chromium, "keys"), (pw.webkit, "touch")]:
            b = e.launch()
            q = Run(b, f, mode, err, a.shots, stable_origin=True)
            tour(q)
            q.ctx.close()
            b.close()
        if a.base:
            previous(pw, a.base, a.xdc, f, err)
    assert not err, err


if __name__ == "__main__":
    main()
