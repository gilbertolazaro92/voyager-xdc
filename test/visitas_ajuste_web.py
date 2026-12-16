#!/usr/bin/env python3
"""Tres visitas opcionales de la edición activa. --crear sólo para el mantenedor, nunca sobrescribe ranuras de una partida real."""

import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from rumbos_web import html
from partidas_web import transfer, commit_ready, press, end, home, play, settle

VISITS = ["RC08-LOTE-MIXTO", "D12-UMBRAL", "AC01-ULTIMA-SALVA"]


def place(q, i):
    path = ["ruta/46.json", "vestigios/cupula.json", "alcaudon/contacto.json"][i]
    v = json.loads((ROOT / "test/fixtures" / path).read_text())
    v["version"] = v["createdWith"] = q.r("g.version")
    v.pop("wiki", None)
    if i == 0:
        v["inventory"] = {"dirt": 3, "stone": 5}
    if i == 1:
        for place in v["progreso"].values():
            for site in place.get("vestiges", {}).get("sites", []):
                site.pop("guardHP", None)
    if i == 2:
        v["alcaudon"].update(laser=1, missiles=0)
        v["inventory"] = {"v": 3, "favorites": [0], "slots": ["copper:3", "iron:1"]}
        v["cargo"] = {"copper": 5}
    q.r("v=>{g.startGame(v);steps(5)}", v)
    if i == 0:
        q.act("A")
        q.wait("s.yard.stage==='berth'")
        q.act("B")
        q.wait("s.yard.walk")
        room = q.r("__modules['src/game/yard_plan.js'].recyclerRoom(s.yard.def)")
        q.door("H0")
        q.door(room[0])
        q.door(room)
        q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x")
        q.ok("s.yard.near().to==='millHopper'")
    q.r("s.saveToSlot(0)")
    v = q.r("g.saves.get(0)")
    v.update(
        date="2026-11-18",
        time=["17:01", "17:02", "17:03"][i],
        ts=1795039260000 + i * 60000,
    )
    return (
        q.r("v=>__modules['src/game/save_file.js'].writeSaveFile([v],g.version)", v)
        + "\n"
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--crear", action="store_true")
    args = ap.parse_args()
    errors = []
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        f = Path(td) / "index.html"
        f.write_bytes(html(ROOT / "voyager.xdc"))
        f.with_name("webxdc.js").touch()
        b = pw.chromium.launch()
        q = Run(b, f, "keys", errors, None, True)
        if args.crear:
            for i, n in enumerate(VISITS):
                (ROOT / "test/fixtures/ruta" / (n + ".voyager.json")).write_text(place(q, i))
        q.ctx.close()
        b.close()
        b = pw.webkit.launch()
        q = Run(b, f, "touch", errors, None, True)
        r = q.r
        # Conserva una ranura real ya ocupada en el perfil temporal, y verifica los tres importados por separado.
        r("g.startGame();steps(3);s.saveToSlot(0)")
        keep = r("JSON.stringify(g.saves.get(0))")
        for i, n in enumerate(VISITS):
            transfer(q, "import")
            q.p.locator("#sdFile").set_input_files(
                str(ROOT / "test/fixtures/ruta" / (n + ".voyager.json"))
            )
            commit_ready(q)
            press(q, "commit")
            end(q)
            home(q)
            play(q, "load")
            q.hit("g.title.slotButtons.keys.imported")
            q.hit(f"g.title.slotRects[{i}]")
            if r('g.desk.active && g.desk.mode === "version"'):
                press(q, "accept")  # La visita pre-1.0.8 es anterior a la alfa.
            settle(q)
            q.tick(4)
            q.ok("g.engine.scene===s&&!g.desk.active")
            if i == 0:
                q.act("B")
                q.ok(
                    "s.supplyModal.kind==='mineralMill'&&s.inventario.count('dirt')===3"
                )
                q.hit('s.supplyModal.rects.find(r=>r.key==="press")')
                q.ok("s.millCount===1")
            elif i == 1:
                q.act("B")
                q.wait("s.supplyModal?.kind==='passcode'&&s.supplyModal.armed")
                q.ok("s.supplyModal.labels.length===3")
            else:
                q.ok(
                    "s.air.phase==='alert'&&s.alcaudon.laser===1&&!s.alcaudon.missiles&&s.bodega.count('copper')===5"
                )
            assert keep == r("JSON.stringify(g.saves.get(0))")
            print(
                n,
                "→ WebKit, cargada por Importadas, ranura original intacta.",
                flush=True,
            )
        q.ctx.close()
        b.close()
        assert not errors, errors


if __name__ == "__main__":
    main()
