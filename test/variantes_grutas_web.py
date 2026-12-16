#!/usr/bin/env python3
"""Cuatro cuadernos de campo desde sus rumbos. Caminar/jet y broca reales, sin colocar actores ni decorados."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from agua_web import raw
from inmersion_web import route, axes
from baliza_web import ready, go
from grutas_web import aim


def march(q, tx):
    r = q.r
    r("x=>window.rem=()=>dist(s.player.x,x)", (tx + 0.5) * 16)
    for lap in range(45):
        diff = r("rem()")
        if abs(diff) <= 8:
            break
        d = 1 if diff > 0 else -1
        axes(q, d)
        r("d=>{let i=0;runUntil(()=>d*rem()<3||++i>45,48)}", d)
        if d * r("rem()") <= 3:
            axes(q)
            r("phys(35)")
            continue
        if abs(diff - r("rem()")) < 3:
            axes(q, d, -1)
            r("d=>{let i=0;runUntil(()=>d*rem()<3||++i>80,83)}", d)
            axes(q)
            r("phys(55)")
    axes(q)
    assert abs(r("rem()")) <= 14, (tx, r("rem()"))
    r("phys(34)")


def visit(q, code, kind, x, entry):
    r = q.r
    route(q, "V1-" + code + "-G00")
    ready(q)
    r("v=>window.sp=s.planet.grotto.forms.find(q=>q.k===v[0]&&q.x===v[1])", [kind, x])
    q.ok("!!sp")
    march(q, entry)
    starts = r(
        "ex=>[ex-1,ex,ex+1].map(x=>{const p=s.planet,w=p.widthTiles;x=(x+w)%w;const y=p.crustY[x]/16;let a=y;while(p.tileAt(x,a))a++;return [x,y,a]})",
        entry,
    )
    n = 0
    for y in range(min(a[1] for a in starts), max(a[2] for a in starts)):
        for j in [0, 2, 1]:
            col, top, roof = starts[j]
            if r("s.player.y>=(sp.b-1)*16"):
                break
            if top <= y < roof and r(f"s.planet.tileAt({col},{y})"):
                aim(q, col, y, or_floor=True)
                n += int(not r(f"s.planet.tileAt({col},{y})"))
    march(q, entry)
    go(q, "s.player.y>=(sp.b-1)*16 && s.player.onGround", 470)
    # Girar de cara al ejemplar, sin mover la cámara artificialmente ni alimentarla con una ruta prefabricada.
    dx = r("dist(s.player.x,(sp.x+.5)*16)")
    axes(q, 1 if dx > 0 else -1)
    r("phys(5)")
    axes(q)
    r("phys(25)")
    q.key("t")
    q.ok("s.lampOn")
    r("phys(230)")
    q.ok(
        "m('grotto_drip').formationAlive(s.planet,sp) && m('grotto_drip').seesStone(s.planet,m('grotto_drip').grottoEyes(s),(sp.x+.5)*16,(sp.k==='roots'?sp.a*16+8:sp.b*16-2))"
    )
    q.photo(kind)
    print(
        code,
        r("s.planet.name"),
        kind,
        "·",
        n,
        "cortes de acceso, ancla visible",
        r("[sp.x,sp.a,sp.b]"),
        flush=True,
    )


def main():
    a = ArgumentParser()
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--shots", type=Path)
    a.add_argument("--only")
    v = a.parse_args()
    err = []
    if v.shots:
        v.shots.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.write_bytes(raw(v.xdc))
        f.with_name("webxdc.js").touch()
        b = pw.chromium.launch()
        for row in [
            ("37", "bubbles", 30, 32),
            ("31", "tube", 413, 411),
            ("6R", "roots", 291, 293),
            ("4P", "fossil", 176, 174),
        ]:
            if v.only and row[1] != v.only:
                continue
            q = Run(b, f, "keys", err, v.shots)
            visit(q, *row)
            q.ctx.close()
        b.close()
    assert not err, err


if __name__ == "__main__":
    main()
