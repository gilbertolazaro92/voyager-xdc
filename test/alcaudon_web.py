#!/usr/bin/env python3
"""AC-01: del mostrador M-01 a la cabina, sobre el XDC sin red. Sólo la mochila inicial de la visita es de muestra."""

import argparse
import json
import tempfile
import tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import Run, ROOT, INIT
from canje_web import save, load
from reactor_web import bag, clickpack, dialog
from vestigios_web import raw


def fixture():
    q = json.loads((ROOT / "test/fixtures/ruta/44.json").read_text())
    q["inventory"]["slots"] = ["iron:6", "copper:4", "scrap:2", "iron:1", "copper:2"] + [None] * 11
    q["inventory"]["favorites"] = [3, 4]
    q["workshop"]["credits"] = 20
    return q


def tour(browser, f, mode, lang, errors, shots, out, full):
    q = Run(browser, f, mode, errors, shots, stable_origin=True)
    r = q.r
    if mode == "touch":
        q.p.set_viewport_size({"width": 480, "height": 255})
        r("g.resizeForViewport()")
    r("v=>{g.startGame(v);steps(5)}", fixture())
    r("l=>g.setLanguage(l)", lang)
    q.tick(4)
    assert r("s.yard.near()?.to") == "coreCradle"
    assert r("s.inventario.slots.filter(q=>q?.fav).length") == 2

    def rec(name):
        if out and full:
            (out / (name + ".json")).write_text(
                json.dumps(r("s.captureState()"), ensure_ascii=False, separators=(",", ":")) + "\n"
            )

    def press(key, i):
        q.pad(i) if mode == "pad" else q.key(key)

    def accept():
        press("Enter", 0)

    def tab(name):
        if mode == "touch":
            dialog(q, "page:" + name)
        else:
            press("ArrowDown", 13)
        q.ok(f's.supplyModal.page==="{name}"')

    def close():
        if mode == "touch":
            dialog(q, "back")
        else:
            press("Escape", 1)

    def closepack():
        if mode == "touch":
            clickpack(q, "close")
        else:
            press("i", 8)
        q.ok("!s.invOpen")

    def install():
        i = r("s.inventario.slots.findIndex(q=>q?.id==='shrikeModule')")
        assert i == 0
        if mode == "touch":
            clickpack(q, "slot:0")
            clickpack(q, "install")
        else:
            press("f", 2)
            press("ArrowRight", 15)
            accept()

    rec("mostrador")
    q.act("B")
    q.ok("s.supplyModal.kind==='shipyard'")
    tab("shrike")
    q.ok("!s.alcaudon.issued&&!s.alcaudon.installed&&!s.alcaudon.laser&&s.workshop.credits===20")
    q.photo("taller-" + lang)

    def buy():
        dialog(q, "buyShrike") if mode == "touch" else accept()

    buy()
    q.ok(
        "s.alcaudon.issued&&!s.alcaudon.installed&&!s.alcaudon.laser&&!s.alcaudon.missiles&&!s.workshop.credits&&s.inventario.count('shrikeModule')===1"
    )
    q.ok(
        "s.inventario.count('iron')===1&&s.inventario.count('copper')===2&&s.inventario.count('scrap')===2&&s.inventario.slots[3].fav&&s.inventario.slots[4].fav"
    )
    buy()
    q.ok("s.supplyModal.msg==='acIssued'&&!s.reactor.installed")
    close()
    bag(q)
    install()
    q.ok("!s.alcaudon.installed&&s.inventario.has('shrikeModule')")
    closepack()
    q.door("D0")
    q.advance("s.ship.doorFoot")
    q.act("B")
    q.wait("s.yard.stage==='berth'")
    bag(q)
    install()
    q.ok("s.alcaudon.installed&&!s.inventario.has('shrikeModule')&&!s.reactor.installed")
    assert r("[s.alcaudon.hull,s.alcaudon.shield,s.alcaudon.laser,s.alcaudon.missiles]") == [100, 50, 18, 3]
    if mode == "touch":
        clickpack(q, "tab:ship")
        clickpack(q, "systems")
    else:
        press("r", 5)
        press("f", 2)
        press("ArrowLeft", 14)
        accept()
    q.ok("s.supplyModal.kind==='systems'&&s.supplyModal.page==='shrike'")
    a = r("s.alcaudon")
    q.photo("sistemas-" + lang)
    tab("reactor")
    tab("shrike")
    assert r("s.alcaudon") == a
    close()
    q.ok("s.invOpen&&s.pack.bank==='ship'")
    closepack()
    rec("cabina")
    if full:
        save(q, 1)
        stored = r("localStorage.getItem(g.saves.key)")
        load(q)
        assert r("s.alcaudon") == a and stored == r("localStorage.getItem(g.saves.key)")
        q.act("A")
        q.wait("s.ship.canNavigate")
        q.act("S")
        q.travel("P0")
        q.ok("!s.yard&&s.cuerpo.id==='P0'&&s.ship.canNavigate")
        assert r("s.alcaudon") == a
    print(
        browser.browser_type.name,
        mode,
        lang,
        ": compra única, favoritos intactos, a pie no instala; subida por la rampa → AC-01 100/50 y reservas 18/90, 3/12."
        + (" Ranura recargada y viaje a P0 intactos." if full else ""),
        flush=True,
    )
    q.ctx.close()


def migration(browser, f, base, current, errors):
    f.write_bytes(base)
    q = Run(browser, f, "keys", errors, None, stable_origin=True)
    r = q.r
    r("v=>{g.startGame(v);steps(4)}", json.loads((ROOT / "test/fixtures/vestigios/mesa-orbe.json").read_text()))
    q.ok("g.version==='0.51.4' && s.yard.node==='A-01'")
    save(q, 2)
    old = r("localStorage.getItem(g.saves.key)")
    prior = json.loads(old)[2]
    f.write_bytes(current)
    q.p.goto("about:blank")
    q.p.goto(q.url)
    load(q)
    now = r("s.captureState()")
    q.ok(
        "(g.version.startsWith('0.52.')||g.version.startsWith('0.53.')||g.version==='0.54.0')&&!s.alcaudon.installed&&!s.alcaudon.issued&&s.alcaudon.hull===100&&s.alcaudon.shield===50&&!s.alcaudon.laser&&!s.alcaudon.missiles"
    )
    for key in ("seed", "galaxy", "cuerpo", "inventory", "cargo", "workshop", "reactor"):
        assert now[key] == prior[key], key
    assert now["progreso"]["P4"] == prior["progreso"]["P4"] and now["yard"]["node"] == prior["yard"]["node"]
    assert old == r("localStorage.getItem(g.saves.key)")
    q.ctx.close()
    print(
        browser.browser_type.name,
        ": ranura escrita por Vestigios 0.51.4 sin reescritura; A-01, mochila, guardias y cofres de P4, saldo y reactor intactos.",
        flush=True,
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--base", type=Path)
    ap.add_argument("--shots", type=Path)
    ap.add_argument("--visitas", type=Path)
    ap.add_argument("--motor", choices=["ambos", "chromium", "webkit"], default="ambos")
    a = ap.parse_args()
    errors = []
    cur = raw(a.xdc)
    with ZipFile(a.xdc) as z:
        m = tomllib.loads(z.read("manifest.toml").decode())
        assert (
            (m["name"] == "Voyager: Alcaudón" and m["version"].startswith("0.52.") or m["name"] == "Voyager: Una canción de hielo y fuego" and m["version"].startswith("0.53."))
            and ("<title>"+m["name"]+"</title>").encode() in cur
        )
    for d in (a.shots, a.visitas):
        if d:
            d.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        for name in ["chromium", "webkit"] if a.motor == "ambos" else [a.motor]:
            f.write_bytes(cur)
            b = getattr(pw, name).launch()
            for mode, lang in ([("keys", "es"), ("pad", "en")] if name == "chromium" else [("touch", "en")]):
                tour(b, f, mode, lang, errors, a.shots if mode != "pad" else None, a.visitas, mode == "keys")
            if a.base:
                migration(b, f, raw(a.base), cur, errors)
            b.close()
    assert not errors, errors
    print("Sin red ni excepciones JavaScript.")


if __name__ == "__main__":
    main()
