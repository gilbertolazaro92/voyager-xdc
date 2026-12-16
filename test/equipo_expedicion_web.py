#!/usr/bin/env python3
"""B-01 y las dos fichas desde el XDC. Empieza con las 30 iolitas y 20 CR de la visita histórica 0.44: no se regalan créditos ni módulos."""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
import json
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from reactor_web import bag, clickpack, dialog
from horizontes_web import manual
from lava_web import CONT
from partidas_web import transfer, task, press, end, commit_ready, play, settle

FIX = "s.yard.cell.anchors.find(q=>q.kind==='fixture-01').x"
STATE = (
    "JSON.stringify([s.workshop,s.reactor,s.alcaudon,s.inventario.toJSON(),s.bodega.toJSON(),s.ship.fuel])"
)
MOD = "__modules['src/game/gear_book.js']"


def use(q, data):
    q.r("v=>{g.startGame(v);steps(22)}", data)


def lang(q, tag):
    q.r("v=>g.i18n.setLanguage(v)", tag)
    q.tick(2)


def desk(q):
    q.advance(FIX)
    q.act("B")


def seed44(q):
    use(q, json.loads((ROOT / "test/fixtures/ruta/44.json").read_bytes()))
    q.ok("s.yard.node==='M-01' && s.workshop.credits===20 && s.inventario.count('iolite')===30")
    q.door("D0")
    q.door("H0")
    q.door("A")
    q.door("A-01")
    desk(q)
    dialog(q, "recycle")
    dialog(q, "offer:iolite")
    dialog(q, "trade")
    q.ok("s.workshop.credits===30 && !s.inventario.has('iolite')")
    dialog(q, "back")
    dialog(q, "back")
    q.door("A")
    q.door("H0")
    q.door("B")
    q.door("B-01")
    desk(q)
    dialog(q, "fit")
    q.ok("s.workshop.credits===27 && s.workshop.levels.health===1")
    dialog(q, "back")
    manual(q, 0)
    return q.r("g.saves.get(0)")


def book(q, bank):
    if q.mode == "touch":
        clickpack(q, "dossier")
    elif q.mode == "pad":
        q.pad(11)
    else:
        q.key("t")
    q.ok("s.supplyModal.kind==='gearBook'&& s.supplyModal.bank==='" + bank + "' && !s.invOpen")


def sheet(q, id, expect="", name=None):
    snap = q.r(STATE)
    dialog(q, "g:" + id)
    q.ok("s.supplyModal.sheet==='" + id + "'")
    text = q.r(
        "(()=>{const b="
        + MOD
        + ",d=s.supplyModal,row=b.gearRows(s,d.bank).find(q=>q.id===d.sheet);return b.gearGuide(s,row).flat().join(' ')})()"
    )
    assert expect in text, (id, expect, text)
    if name:
        q.photo(name + "-" + q.mode)
    for _ in range(1, q.r("s.supplyModal.pages")):
        dialog(q, "nextPage")
    assert q.r("s.supplyModal.page===s.supplyModal.pages-1")
    dialog(q, "back")
    q.ok("s.supplyModal?.kind==='gearBook' && !s.supplyModal.sheet")
    assert q.r(STATE) == snap


def suits(q):
    r = q.r
    before = r(STATE)
    bag(q)
    book(q, "eva")
    q.ok("s.supplyModal.rects.filter(r=>r.key.startsWith('g:')).length===8")
    q.photo("eva-antes-" + q.mode)
    for id, expect in [
        ("health", "6 CR"),
        ("shield", "3 CR"),
        ("walk", "B-01"),
        ("flight", "B-01"),
        ("tank", "B-01"),
        ("cold", "6 CR"),
        ("heat", "9 CR"),
        ("rad", "12 CR"),
    ]:
        sheet(q, id, expect, "guia-radiacion" if id == "rad" else None)
    dialog(q, "back")
    q.ok("s.invOpen && s.pack.bank==='eva'")
    clickpack(q, "close")
    assert r(STATE) == before
    q.act("B")
    q.ok("s.supplyModal.kind==='workbench' && !s.supplyModal.page")
    q.photo("tienda-" + q.mode)
    if q.mode == "keys":
        q.key("ArrowRight")
        q.key("Enter")
    else:
        dialog(q, "section")
    q.ok("s.supplyModal.page==='env' && s.workshop.credits===27")
    q.photo("proteccion-" + q.mode)
    for i, (id, left) in enumerate([("cold", 21), ("heat", 12), ("rad", 0)]):
        if q.mode == "keys":
            if i:
                q.key("ArrowDown")
            q.key("Enter")
            q.key("Enter")
        else:
            dialog(q, "u" + str(i))
            dialog(q, "fit")
            dialog(q, "fit")
        q.ok(f"s.workshop.env.{id} && s.workshop.credits==={left} && s.supplyModal.notice==='eqAlready'")
    dialog(q, "section")
    q.ok("s.supplyModal.page==='suit' && s.workshop.levels.health===1")
    dialog(q, "back")
    bag(q)
    book(q, "eva")
    q.photo("eva-despues-" + q.mode)
    sheet(q, "rad", "75%")
    dialog(q, "back")
    clickpack(q, "close")
    manual(q, 1)
    new = q.r("g.saves.get(1)")
    q.p.reload()
    r(INIT)
    r(CONT)
    q.tick(14)
    q.ok(
        "s.yard.node==='B-01' && s.workshop.env.cold && s.workshop.env.heat && s.workshop.env.rad && !s.workshop.credits && s.workshop.levels.health===1"
    )
    print(
        q.mode,
        "· visita al banco con 27 CR y vida I; ocho fichas sin cobro. Tres instalaciones 6/9/12, duplicados rechazados, guardar y continuar en B-01.",
        flush=True,
    )
    return new


def field_meter(q, channel, body):
    # Salir del astillero en la misma expedición que acaba de pagar las protecciones.
    # Esperar al frente de Weather: no se fuerza ni su fase ni el bioma ni el filtro.
    from vestigios_web import bind
    from baliza_web import go

    q.door("B")
    q.door("H0")
    q.board_again()
    q.act("S")
    q.travel(body)
    bind(q.p)
    q.act("A")
    go(q, "s.ship.seated", 4000)
    q.act("B")
    go(q, "s.ship.free")
    reading = "__modules['src/game/env_gear.js'].suitReading(s)." + channel
    go(q, reading + ".outside===100", 7000)
    q.ok(reading + ".inside===25")
    world = q.r("s.cuerpo.name")
    bag(q)
    book(q, "eva")
    q.photo("frente-" + q.mode)
    sheet(q, channel, "100%", "lectura")
    q.ok(reading + ".inside===25")
    dialog(q, "back")
    clickpack(q, "close")
    print(q.mode, "·", world, ": frente real con lectura exterior 100% y en el traje 25%.", flush=True)


def ship(q, ac):
    use(q, json.loads((ROOT / ("test/fixtures/alcaudon/mostrador.json" if ac else "test/fixtures/ruta/44.json")).read_bytes()))
    item = "shrikeModule" if ac else "reactorCore"
    id = "shrike" if ac else "core"
    row = f"{MOD}.gearRows(s,'ship').find(r=>r.id==='{id}')"
    q.act("B")
    if ac:
        dialog(q, "page:shrike")
    dialog(q, "buyShrike" if ac else "buyCore")
    q.ok(f"s.inventario.has('{item}') && s.workshop.credits===0 && {row}.state==='pack'")
    dialog(q, "back")
    q.door("D0")
    q.advance("s.ship.doorFoot-12")
    bag(q)
    clickpack(q, "tab:ship")
    q.ok("!s.ship.aboard && s.pack.bank==='ship'")
    book(q, "ship")
    q.ok("s.supplyModal.rects.filter(r=>r.key.startsWith('g:')).length===2")
    q.photo("alondra-pieza-" + q.mode)
    sheet(q, "core", "30 ioli")
    sheet(q, "shrike", "20 CR", "guia-alondra")
    dialog(q, "back")
    clickpack(q, "systems")
    q.ok("s.invOpen && !s.supplyModal")
    clickpack(q, "tab:eva")
    i = q.r(f"s.inventario.slots.findIndex(a=>a?.id==='{item}')")
    clickpack(q, "slot:" + str(i))
    clickpack(q, "install")
    q.ok(f"{row}.state==='pack'")
    clickpack(q, "send")
    q.ok(f"s.bodega.has('{item}') && {row}.state==='hold'")
    clickpack(q, "close")
    q.advance("s.ship.doorFoot")
    q.act("B")
    q.wait("s.yard.stage==='berth'")
    bag(q)
    clickpack(q, "tab:ship")
    book(q, "ship")
    sheet(q, id, "bodega" if q.mode == "keys" else "hold")
    dialog(q, "back")
    j = q.r(f"s.bodega.slots.findIndex(a=>a?.id==='{item}')")
    clickpack(q, "slot:" + str(j))
    clickpack(q, "withdraw")
    clickpack(q, "tab:eva")
    i = q.r(f"s.inventario.slots.findIndex(a=>a?.id==='{item}')")
    clickpack(q, "slot:" + str(i))
    clickpack(q, "install")
    q.ok(f"{row}.state==='on' && !s.inventario.has('{item}')")
    clickpack(q, "tab:ship")
    clickpack(q, "page")
    book(q, "ship")
    q.photo("alondra-instalada-" + q.mode)
    sheet(q, id, "Sistemas" if q.mode == "keys" else "Systems")
    dialog(q, "back")
    q.ok("s.invOpen && s.pack.bank==='ship' && s.pack.page===1")
    clickpack(q, "systems")
    q.ok("s.supplyModal.kind==='systems'")
    dialog(q, "page:shrike" if not ac else "page:reactor")
    dialog(q, "back")
    q.ok("s.invOpen&&s.pack.bank==='ship'")
    print(
        q.mode,
        "· M-01:",
        item,
        "→ mochila → bodega junto a la rampa → cabina → instalar. Estado, página de bodega y Sistemas correctos.",
        flush=True,
    )


def pad_only(q, rec):
    use(q, rec)
    q.act("B")
    q.pad(15)
    q.pad(0)
    q.ok("s.supplyModal.page==='env' && s.workshop.credits===27")
    q.pad(13)
    q.pad(0)
    q.ok("s.workshop.env.heat && s.workshop.credits===18")
    q.pad(1)
    bag(q)
    book(q, "eva")
    q.pad(15)
    q.pad(13)
    q.pad(0)
    q.ok("s.supplyModal.sheet==='heat'")
    q.pad(1)
    q.pad(1)
    q.ok("s.invOpen && !s.supplyModal")
    print(
        "Mando virtual estándar: banco, selector, instalación y consulta con R3 y cruceta; B vuelve al mismo inventario.",
        flush=True,
    )


def archive(q, b, f, err, rec):
    transfer(q, "export")
    q.p.locator('[data-slot="1"]').check()
    with q.p.expect_download(timeout=10000) as ev:
        task(q, "download").click()
    data = ev.value.path().read_bytes()
    assert json.loads(data)["saves"] == [rec]
    end(q)
    p = Run(b, f, "keys", err, None, stable_origin=True)
    transfer(p, "import")
    p.p.locator("#sdFile").set_input_files(
        {"name": "equipo.voyager.json", "mimeType": "application/json", "buffer": data}
    )
    commit_ready(p)
    press(p, "commit")
    end(p)
    from partidas_web import home

    home(p)
    play(p, "load")
    p.hit("g.title.slotButtons.keys.imported")
    p.hit("g.title.slotRects[0]")
    if p.r("g.desk?.active"):
        press(p, "accept")
    settle(p)
    p.tick(14)
    p.ok("s.workshop.env.rad && !s.workshop.credits && s.yard.node==='B-01'")
    bag(p)
    book(p, "eva")
    sheet(p, "rad", "75%")
    assert p.r("g.saves.get(3)") == rec
    p.ctx.close()
    print(
        "Archivo exportado/importado en perfil vacío: filtros, nivel y créditos intactos; la consulta no escribe en la importada.",
        flush=True,
    )


def main():
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--base", required=True, type=Path, help="XDC de la serie 0.54 que escribe la ranura, anterior al candidato")
    ap.add_argument("--shots", type=Path)
    v = ap.parse_args()
    err = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    old, new = raw(v.base), raw(v.xdc)
    with TemporaryDirectory() as dt, sync_playwright() as pw:
        f = Path(dt) / "index.html"
        f.with_name("webxdc.js").touch()
        f.write_bytes(old)
        b = pw.chromium.launch()
        q = Run(b, f, "keys", err, v.shots, stable_origin=True)
        lang(q, "es")
        rec = seed44(q)
        legacy_key, bank = q.r("[g.saves.key,localStorage.getItem(g.saves.key)]")
        f.write_bytes(new)
        q.p.reload()
        q.r(INIT)
        q.r(CONT)
        q.tick(17)
        q.ok(
            "s.yard.node==='B-01' && !Object.values(s.workshop.env).some(Boolean) && s.workshop.credits===27"
        )
        assert q.r("k=>localStorage.getItem(k)",legacy_key) == bank
        fitted = suits(q)
        field_meter(q, "heat", "P1")
        assert q.r("g.saves.get(0)") == rec
        archive(q, b, f, err, fitted)
        ship(q, False)
        q.ctx.close()
        p = Run(b, f, "pad", err, None, stable_origin=True)
        pad_only(p, rec)
        p.ctx.close()
        b.close()
        b = pw.webkit.launch()
        q = Run(b, f, "touch", err, v.shots, stable_origin=True)
        lang(q, "en")
        use(q, rec)
        suits(q)
        field_meter(q, "cold", "P4")
        ship(q, True)
        q.ctx.close()
        b.close()
    assert not err, err


if __name__ == "__main__":
    main()
