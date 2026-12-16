#!/usr/bin/env python3
"""Cruza el inventario real 0.23 → 0.24 → 0.25 → 0.26 manteniendo la URL del almacenamiento de prueba.
Uso: python3 test/carga_slots.py 23.xdc 24.xdc 25.xdc 26.xdc
"""

import argparse
import tempfile
import tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("xdc", nargs=4, type=Path)
    args = ap.parse_args()
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        root = Path(d)
        path = root / "index.html"
        (root / "webxdc.js").write_text("/* sin puente */")
        browser = pw.chromium.launch()
        ctx = browser.new_context(offline=True)
        ctx.add_init_script("window.requestAnimationFrame=()=>0;")
        pg = ctx.new_page()
        errors = []
        net = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("request", lambda r: net.append(r.url) if r.url.startswith(("https:", "http:")) else None)

        def edition(n):
            with ZipFile(args.xdc[n - 23]) as z:
                assert z.testzip() is None
                assert tomllib.loads(z.read("manifest.toml").decode())["version"] == f"0.{n}.0"
                path.write_bytes(z.read("index.html"))
            pg.goto("about:blank")
            pg.goto(path.as_uri())
            pg.evaluate("window.g=VOYAGER;window.s=g.play;")

        q = pg.evaluate
        read = lambda: q("s.inventario.toJSON()")
        save = lambda: q("s.saveToSlot(0)")
        load = lambda: q("g.startGame(g.saves.get(0))")
        edition(23)
        q(
            "g.state.seed=123456789;g.startGame();s.inventario.add('crystal',1);s.saveToSlot(1);s.inventario.load({slots:[null,'wood:33','stone:64',null,'seeds:6',null,'wood:27']})"
        )
        base = read()["slots"]
        save()
        edition(24)
        load()
        assert read()["slots"] == base
        q("s.inventario.move(1,13,17)")
        base = read()["slots"]
        assert base[1] == "wood:16" and base[13] == "wood:17"
        save()
        edition(25)
        load()
        assert read()["slots"] == base
        q("s.inventario.favorite(13);s.inventario.organize('es')")
        marked = read()
        assert marked["favorites"] == [13] and marked["slots"][13] == "wood:17"
        save()
        edition(26)
        load()
        assert read() == marked
        assert q("s.bodega.total()===0&&s.bodega.slots.length===32")
        q("s.ship.cargo.slots[29]={id:'stone',n:47,fav:true}")
        save()
        q("g.startGame(g.saves.get(1))")
        assert q("s.bodega.total()===0&&s.inventario.count('crystal')===1&&!s.inventario.slots[0].fav")
        pg.reload()
        q("window.g=VOYAGER;window.s=g.play;")
        load()
        assert read() == marked
        assert q("s.ship.cargo===s.bodega&&s.bodega.slots[29].n===47&&s.bodega.slots[29].fav")
        q("g.startGame()")
        assert q("s.inventario.total()===0&&s.bodega.total()===0")
        assert not errors and not net, (errors, net)
        browser.close()
        print(
            "0.23→0.24→0.25→0.26: huecos, pila dividida y favorito fijo en el 14; bodega propia por ranura, incluso al alternar con una sin bodega. Recarga y nueva partida OK; 0 HTTP(S)/errores JS."
        )


if __name__ == "__main__":
    main()
