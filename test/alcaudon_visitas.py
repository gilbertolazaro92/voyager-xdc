#!/usr/bin/env python3
"""Cuaderno Alcaudón: enlaces locales y perfiles de muestra. Ni las ranuras ni el diario de ruta reales cambian."""

import argparse
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from equipo_web import CLOCK
from vestigios_web import bind, key, tap, check

sys.path.insert(0, str(ROOT / "scripts"))
from probar_alcaudon import files


def trial(b, d, lang):
    errors = []
    c = b.new_context(
        offline=True, is_mobile=True, has_touch=True, viewport={"width": 480, "height": 255}
    )
    c.add_init_script(
        CLOCK + ";window.realVault=localStorage;realVault.setItem('voyager.atlas.saves.v1','[]');"
    )
    p = c.new_page()
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda q: errors.append(q.url) if q.url.startswith(("https:", "http:")) else None)
    p.goto((d / ("en.html" if lang == "en" else "index.html")).as_uri())
    assert (
        p.locator("html").get_attribute("lang") == lang and p.locator("h1").inner_text() == "Alcaudón"
    )
    assert p.locator("img").evaluate_all("a=>a.every(i=>i.complete&&i.naturalWidth)")
    assert all(
        (d / x).is_file()
        for x in p.locator("[href]").evaluate_all('a=>a.map(e=>e.getAttribute("href").split("?")[0])')
    )
    for page in ("taller", "cabina", "armeria", "contacto", "reparacion", "materiales"):
        if not (d / (page + ".html")).exists():
            continue
        p.goto((d / (page + ".html")).as_uri() + "?idioma=" + lang)
        p.evaluate("steps(22)")
        bind(p)
        p.evaluate(
            "window.xy=q=>{const b=g.canvas.getBoundingClientRect();return [b.x+(q.x+(q.w||0)/2)*b.width/g.renderer.width,b.y+(q.y+(q.h||0)/2)*b.height/g.renderer.height]};void 0"
        )
        assert p.evaluate("fieldVisitIsolated && g.i18n.language") == lang
        if page == "taller":
            check(
                p,
                "s.yard.node==='M-01'&&s.yard.near()?.to==='coreCradle'&&s.workshop.credits===20&&!s.alcaudon.issued",
            )
            tap(p, "g.touch.buttons.B")
            tap(p, "ch('page:shrike')")
            check(p, "s.workshop.credits===20")
            tap(p, "ch('buyShrike')")
            check(p, "!s.workshop.credits&&!s.alcaudon.installed&&s.inventario.has('shrikeModule')")
            tap(p, "ch('back')")
        elif page == "cabina":
            check(
                p, "s.ship.aboard&&s.yard.stage==='berth'&&s.alcaudon.installed&&s.alcaudon.laser===18"
            )
            tap(p, "g.touch.buttons.M")
            tap(p, "s.invUi.tabs.ship")
            tap(p, "s.invUi.targets.find(q=>q.key==='systems')")
            check(
                p,
                "s.supplyModal?.kind==='systems'&&s.supplyModal.page==='shrike'&&!s.reactor.installed",
            )
            tap(p, "ch('back')")
        elif page == "materiales":
            check(p,"s.yard.node==='A-01'&&s.workshop.credits===4&&!s.supplyModal")
            tap(p,"g.touch.buttons.B");tap(p,"ch('metals')");tap(p,"ch('metal:iron')")
            check(p,"s.workshop.credits===4&&s.inventario.count('iron')===2")
            tap(p,"ch('metalBuy')");tap(p,"ch('metal:copper')");tap(p,"ch('metalBuy')")
            check(p,"s.workshop.credits===1&&s.inventario.count('iron')===3&&s.inventario.count('copper')===4")
            tap(p,"ch('back')");tap(p,"ch('back')")
        elif page == "armeria":
            check(p, "s.yard.node==='M-02' && s.supplyModal===null && s.workshop.credits===12")
            tap(p, "g.touch.buttons.B")
            tap(p, "ch('one')")
            check(p, "s.alcaudon.laser===21 && s.workshop.credits===11")
        elif page == "reparacion":
            check(p,"s.yard.node==='M-01'&&s.alcaudon.hull===76")
            tap(p,"g.touch.buttons.B");tap(p,"ch('page:shrike')");tap(p,"ch('repair')")
            check(p,"s.workshop.credits===12 && s.inventario.count('iron')===4 && s.inventario.count('copper')===5")
            tap(p,"ch('all')");check(p,"s.alcaudon.hull===100 && s.workshop.credits===9 && s.inventario.count('iron')===1 && s.inventario.count('copper')===2")
            tap(p,"ch('back')");tap(p,"ch('back')")
        else:
            check(p, "s.air.phase==='alert' && !s.air.sim && s.flightLog.serial===2")
            tap(p, "s.air.rects.find(r=>r.key==='retire')")
            p.evaluate("steps(85)")
            check(p, "!s.air && !s.viaje && s.cuerpo.id==='P3' && s.inventario.count('scrap')===2")
            check(
                p,
                "realVault.getItem(g.saves.key+'.cross.1')===null && !!localStorage.getItem(g.saves.key+'.cross.1')",
            )
        p.evaluate("s.saveToSlot(0)")
        check(p, 'realVault.getItem(g.saves.key)==="[]" && localStorage.getItem(g.saves.key)!=="[]"')
    c.close()
    assert not errors, errors
    print(
        lang,
        "480 × 255: todas las visitas del cuaderno son jugables; sin tocar ranuras ni diario reales ni acceder a la red.",
        flush=True,
    )


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    args = a.parse_args()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        d = Path(tmp)
        files(args.xdc, d)
        with ZipFile(args.xdc) as z:
            assert z.read("index.html") == (d / "juego.html").read_bytes()
        b = pw.chromium.launch()
        trial(b, d, "es")
        trial(b, d, "en")
        b.close()
