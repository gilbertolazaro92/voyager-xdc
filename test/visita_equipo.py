#!/usr/bin/env python3
"""Genera la visita opcional B-01 con la exportación real del juego. Reabre el archivo en un perfil sin ranuras."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from equipo_expedicion_web import (
    ROOT,
    Run,
    raw,
    seed44,
    lang,
    transfer,
    task,
    commit_ready,
    press,
    end,
    play,
    settle,
    bag,
    book,
    sheet,
)
from partidas_web import home


def main():
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("salida", type=Path)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    v = ap.parse_args()
    err = []
    with TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.write_bytes(raw(v.xdc))
        f.with_name("webxdc.js").touch()
        b = pw.chromium.launch()
        q = Run(b, f, "keys", err, None, stable_origin=True)
        # Fecha reproducible de la visita de muestra, no del reloj meteorológico de la partida.
        q.r("""()=>{const D=Date;window.Date=class extends D{constructor(...args){super(...(args.length?args:[D.UTC(2026,10,18,17)]));}};}""")
        lang(q, "es")
        r = seed44(q)
        assert r["date"] == "2026-11-18"
        assert not any(r["workshop"]["env"].values())
        transfer(q, "export")
        q.p.locator('[data-slot="0"]').check()
        with q.p.expect_download(timeout=10000) as ev:
            task(q, "download").click()
        data = ev.value.path().read_bytes()
        q.ctx.close()
        q = Run(b, f, "keys", err, None, stable_origin=True)
        transfer(q, "import")
        q.p.locator("#sdFile").set_input_files(
            {"name": "B-01.voyager.json", "mimeType": "application/json", "buffer": data}
        )
        commit_ready(q)
        press(q, "commit")
        end(q)
        home(q)
        play(q, "load")
        q.hit("g.title.slotButtons.keys.imported")
        q.hit("g.title.slotRects[0]")
        if q.r("g.desk?.active"):
            press(q, "accept")
        settle(q)
        q.tick(16)
        q.ok(
            "s.yard.node==='B-01' && s.yard.near().to==='bench' && s.workshop.credits===27 && s.workshop.levels.health===1 && !Object.values(s.workshop.env).some(Boolean) && !g.saves.get(0)"
        )
        bag(q)
        book(q, "eva")
        sheet(q, "rad", "12 CR")
        assert q.r("g.saves.get(3)") == r
        assert not err, err
        q.ctx.close()
        b.close()
        v.salida.parent.mkdir(parents=True, exist_ok=True)
        v.salida.write_bytes(data)
        print(
            "Visita comprobada: 27 CR, Vida I, banco a un paso, tres módulos pendientes; no toca ranuras locales."
        )


if __name__ == "__main__":
    main()
