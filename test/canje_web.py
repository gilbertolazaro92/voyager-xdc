#!/usr/bin/env python3
"""De los cofres y la baja real al mostrador de ORBE. No inyecta materiales, saldos, derrotas ni llamadas de venta."""

import argparse
import json
import tempfile
import tomllib
from edition_order import edition_order
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from puestos_web import setup as terrain, rect
from portal_web import pause, title
from vestigios_web import bind, walk, raw
from linterna_web import point


def gear(q):
    bind(q.p)
    terrain(q)
    q.r("window.guard=()=>m('watch_room').guardOf(s);window.units=k=>s.inventario.count(k);void 0")


def load(q):
    q.p.reload()
    q.r(INIT)
    gear(q)
    q.p.wait_for_function("m('assets').logoReady()", polling=25)
    q.tick(15)
    assert q.r("g.saves.hasAny() && g.title.rects.length>0"), q.r(
        "[g.saves.latest(),g.title.rects.length,g.engine.scene===g.title,g.saves.available,g.title.options().map(v=>v.id)]"
    )
    q.hit(title("continue"))
    q.settled(65)
    # Una partida nacida en una edición anterior abre la hoja de compatibilidad
    # antes de cargar: es el camino documentado, así que el arnés la acepta en
    # lugar de quedarse mirando el menú.
    if q.r("g.desk.active"):
        q.p.click("#saveDesk [data-task=accept]")
        q.settled(65)


def save(q, i):
    q.key("Escape")
    q.hit(pause("save"))
    q.ok("s.pauseMode==='save'")
    q.hit(f"s.slotRects[{i}]")
    q.ok(
        f"s.paused&&s.pauseMode==='root'&&g.saves.get({i})?.seed===s.sistema.seed && localStorage.getItem(g.saves.key)!==null"
    )


def fail_gate(q):
    """Falla la contraseña del vigía a propósito: el traje sólo camina con la
    pregunta resuelta (pasa desde 1.6.0) y esta suite mide el combate y el canje,
    no el atajo de acertar que llegó con el triple de chatarra en 1.6.7."""
    q.r("runUntil(()=>s.supplyModal?.kind==='passcode'&&s.supplyModal.armed)")
    q.p.keyboard.press(str((q.r("s.supplyModal.right") + 1) % 3 + 1))
    q.r("runUntil(()=>s.supplyModal===null)")
    q.tick(4)


def fight(q, n, old=False):
    fail_gate(q)
    walk(q.p, 98, True)
    # 1.6.7 · Acertar la contraseña del custodio ya no necesita pelear: se rinde
    # y suelta el triple de chatarra. La prueba conserva el camino de siempre
    # (disparar) porque sigue existiendo; el triple se comprueba aparte.
    _ = old
    q.ok("guard().hp>0 && s.inside.dir===1")
    if q.r("s.sia.mode!=='fuego'"):
        q.key("v")
    q.p.keyboard.down("x")
    q.r("runUntil(()=>guard().hp===0,240)")
    q.p.keyboard.up("x")
    q.tick(30)
    if old:
        q.ok("!guard().drop")
    else:
        q.ok(f"guard().drop?.n==={n} && Math.abs(s.inside.x-guard().drop.x)>40")


def expedition(browser, f, errors, shots, metals=False):
    q = Run(browser, f, "keys", errors, shots,stable_origin=True)
    r = q.r
    gear(q)
    point(q.p, "cupula")
    q.ok("m('vestige_sites').ruinNear(s)?.kind==='dome' && !units('scrap')")
    q.act("B")
    fight(q, 2)
    q.photo("01-restos-d12")
    q.ok("!units('scrap')&&s.workshop.credits===4")
    drop = r("guard().drop")
    save(q, 0)
    old = r("localStorage.getItem(g.saves.key)")
    load(q)
    assert r("guard().drop") == drop and r("localStorage.getItem(g.saves.key)") == old
    walk(q.p, 137, True)
    q.act("B")
    q.hit(rect("cell:1"))
    q.hit(rect("stack"))
    q.hit(rect("back"))
    q.ok("units('iron')===2&&!units('scrap')")
    walk(q.p, drop["x"], True)
    q.ok("units('scrap')===2&&!guard().drop")
    if metals: q.ok("units('iron')===3 && units('copper')===1")
    q.photo("02-recogida")
    walk(q.p, 36, True)
    q.act("B")
    q.ok("!s.inside")
    q.act("B")
    q.ok("s.inside.room==='dome' && !guard().hp && !guard().drop")
    walk(q.p, 36, True)
    q.tick(20)
    q.act("B")
    q.ok("!s.inside")
    # Salir por el mismo pozo ya excavado en la visita. Ladearse sólo al rebasar la boca.
    p = q.p
    p.keyboard.down("ArrowUp")
    r("runUntil(()=>s.player.y<ruin('dome').shaftY-12,260)")
    p.keyboard.down("ArrowLeft")
    r("runUntil(()=>dist(s.player.x,ruin('dome').doorX)>51,130)")
    p.keyboard.up("ArrowUp")
    p.keyboard.up("ArrowLeft")
    r("runUntil(()=>s.player.onGround,300)")
    if r("s.sia.mode==='fuego'"):
        q.key("v")
    vein = r(
        "()=>{const a=s.player.x;return s.veins.filter(v=>diff(v.x,a)>30).sort((a,b)=>diff(a.x,s.player.x)-diff(b.x,s.player.x))[0]}"
    )
    q.r("v=>hike(v.x+16)", vein)
    p.mouse.move(*r("v=>veinPoint(v)", vein))
    q.tick(3)
    q.ok("s.rayo?.item==='iolite'&&s.rayo.cerca")
    p.mouse.down()
    r("runUntil(()=>units('iolite')===4,95)")
    p.mouse.up()
    q.tick(6)
    q.ok("s.workshop.credits===4")
    print(
        "D-12: baja, restos en ranura, 2 chatarras recogidas, 2 hierros del cofre; salida del pozo y 4 iolitas minadas.",
        flush=True,
    )
    r("hike(s.ship.doorFoot-8)")
    q.act("B")
    q.wait("s.ship.phase==='ready'")
    q.act("A")
    q.wait("s.ship.phase==='flight'")
    p.keyboard.down("ArrowUp")
    r("runUntil(()=>s.ship.canNavigate,3000)")
    p.keyboard.up("ArrowUp")
    q.tick(8)
    q.act("B")
    q.hit(rect("dock"))
    q.wait("!s.inside.moor")
    walk(p, 254, True)
    q.act("B")
    fail_gate(q)
    walk(p, 331, True)
    q.act("B")
    q.ok("s.inside.room==='spool'")
    fight(q, 3)
    drop = r("guard().drop")
    q.ok("units('scrap')===2")
    walk(p, 34, True)
    q.act("B")
    q.ok("s.inside.room==='loom' && guard().hp===30")
    q.tick(20)
    q.act("B")
    # Vuelta a la sala del cofre: el vigía sigue caído y los restos, intactos.
    q.ok("s.inside.room==='spool' && guard().hp===0")
    assert r("guard().drop") == drop
    walk(p, drop["x"], True)
    q.ok("units('scrap')===5&&!guard().drop")
    walk(p, 279, True)
    q.act("B")
    q.hit(rect("cell:1"))
    q.hit(rect("stack"))
    q.hit(rect("cell:2"))
    q.hit(rect("stack"))
    q.hit(rect("back"))
    q.ok(f"units('copper')==={5 if metals else 3} && units('crystal')===2 && units('iron')==={4 if metals else 2} && units('iolite')===4")
    for room in ["loom", "collar"]:
        walk(p, 34, True)
        q.act("B")
        q.ok(f's.inside.room==="{room}"')
    walk(p, 34, True)
    q.tick(18)
    q.act("B")
    q.wait("!s.inside&&s.ship.canNavigate")
    q.act("S")
    q.travel("S0")
    q.tick(60)
    q.act("A")
    q.wait("s.yard.stage==='berth'")
    q.act("B")
    q.wait("s.yard.walk")
    for room in ["H0", "A", "A-01"]:
        q.door(room)
    q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-20")
    q.ok("s.yard.near().to==='drum' && s.workshop.credits===4")
    result = r("s.captureState()")
    q.ctx.close()
    print(
        "Nácar → A-01 sin manipular inventario ni saldos. Lote orbital único: 3 chatarras. Cobre y cristal del cofre.",
        flush=True,
    )
    return result


def desk(browser, f, mode, lang, data, errors, shots):
    q = Run(browser, f, mode, errors, shots,stable_origin=True)
    r = q.r
    gear(q)
    r("q=>{g.startGame(q);steps(5)}", data)
    p = q.p
    if mode == "touch":
        p.set_viewport_size({"width": 480, "height": 255})
        r("g.resizeForViewport()")
    r("l=>g.i18n.setLanguage(l)", lang)
    q.tick(3)
    q.act("B")
    q.ok("s.supplyModal.kind==='shop'")
    if mode == "pad":
        q.pad(15)
        q.pad(0)
    elif mode == "keys":
        q.key("ArrowRight")
        q.key("Enter")
    else:
        q.hit(rect("recycle"))
    q.ok("s.supplyModal.kind==='recycle'")
    # 1.6.7 · El canje estrena la tarifa de la termoxita: una fila más (ocho teclas
    # en vez de siete). Sigue sin salirse de la pantalla en ningún tamaño.
    assert r(
        "s.supplyModal.rects.length===8&&s.supplyModal.rects.every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=g.renderer.width&&r.y+r.h<=g.renderer.height)"
    )

    def choose(k):
        i = ["scrap", "iron", "copper", "iolite"].index(k)
        if mode == "touch":
            q.hit(rect("offer:" + k))
        else:
            for _ in range(4):
                if r("(s.supplyModal.row??0)") == i:
                    break
                if mode == "pad":
                    q.pad(13)
                else:
                    q.key("ArrowDown")
        q.ok(f"(s.supplyModal.row??0)==={i}")

    def action(k):
        if mode == "touch":
            q.hit(rect(k))
            return
        j = ["back", "lot", "trade"].index(k)
        for _ in range(3):
            if r("(s.supplyModal.focus??2)") == j:
                break
            if mode == "pad":
                q.pad(15)
            else:
                q.key("ArrowRight")
        if mode == "pad":
            q.pad(0)
        else:
            q.key("Enter")

    def balance(iron, copper, iolite, scrap, credits):
        assert r(
            "[units('iron'),units('copper'),units('iolite'),units('scrap'),s.workshop.credits,units('crystal')]"
        ) == [iron, copper, iolite, scrap, credits, 2]

    # El lote seleccionado se previsualiza sin cobrar; vender y repetir no mezcla los sobrantes 1+1.
    extra = 2 if edition_order(data["version"]) >= (0,52,5) else 0
    choose("copper")
    balance(2+extra, 3+extra, 4, 5, 4)
    q.photo("03-orbe-" + lang)
    action("trade")
    balance(2+extra, 1, 4, 5, 5+extra//2)
    q.ok(f"s.supplyModal.receipt.units==={2+extra}&&s.supplyModal.receipt.credits==={1+extra//2}")
    q.photo("04-cobre-" + lang)
    action("lot")
    balance(2+extra, 1, 4, 5, 5+extra//2)
    choose("iolite")
    action("lot")
    balance(2+extra, 1, 1, 5, 6+extra//2)
    action("trade")
    balance(2+extra, 1, 1, 5, 6+extra//2)
    choose("iron")
    action("lot")
    balance(1+extra, 1, 1, 5, 7+extra//2)
    action("trade")
    balance(0, 1, 1, 5, 8+extra+extra//2)
    choose("scrap")
    action("trade")
    balance(0, 1, 1, 0, 13+extra+extra//2)
    action("trade")
    balance(0, 1, 1, 0, 13+extra+extra//2)
    action("back")
    q.ok("s.supplyModal.kind==='shop'")
    q.hit(rect("back"))
    save(q, 2)
    store = r("localStorage.getItem(g.saves.key)")
    load(q)
    balance(0, 1, 1, 0, 13+extra+extra//2)
    assert r("localStorage.getItem(g.saves.key)") == store and r("s.bodega.toJSON()") == data["cargo"]
    print(
        browser.browser_type.name,
        mode,
        lang,
        f": saldo 4 → {13+extra+extra//2} CR; quedan 1 cobre, 1 iolita y los 2 cristales. Ranura en A-01 recuperada.",
        flush=True,
    )
    q.ctx.close()


def migration(browser, f, base, current, errors, previous):
    f.write_bytes(base)
    q = Run(browser, f, "keys", errors, None,stable_origin=True)
    gear(q)
    point(q.p, "cupula")
    q.act("B")
    fight(q, 2, old=previous < (0,51,4))
    original=q.r("guard().drop || null")
    save(q, 1)
    saved = q.r("localStorage.getItem(g.saves.key)")
    f.write_bytes(current)
    load(q)
    q.ok("s.inside.room==='dome' && guard().hp===0")
    assert q.r("guard().drop || null")==original
    walk(q.p, original["x"] if original else 216, True)
    q.ok(f"units('scrap')==={original['n'] if original else 0} && s.workshop.credits===4")
    q.ok(f"units('iron')==={int(previous>=(0,52,5))} && units('copper')==={int(previous>=(0,52,5))}")
    assert q.r("localStorage.getItem(g.saves.key)") == saved
    q.ctx.close()
    print(
        browser.browser_type.name,
        ": ranura con guardián ya inactivo: se conserva su botín original, sin metales retroactivos ni escrituras al cargar.",
        flush=True,
    )


def webkit_guardian(browser, f, errors):
    # Segundo motor: puntos de la ruta real. El registro ya está a bordo y conserva el cofre completo.
    q = Run(browser, f, "keys", errors, None,stable_origin=True)
    gear(q)
    point(q.p, "rx-puente")
    fight(q, 3)
    parts = q.r("guard().drop")
    walk(q.p, parts["x"], True)
    q.ok("units('scrap')===3&&!guard().drop")
    save(q, 0)
    load(q)
    q.ok("s.inside.room==='spool'&&guard().hp===0&&!guard().drop&&units('scrap')===3")
    q.ctx.close()
    print(
        "webkit: baja del Custodio a bordo, tres chatarras recogidas y ranura sin segunda recompensa.",
        flush=True,
    )


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--base", type=Path)
    a.add_argument("--motor", choices=["ambos", "chromium", "webkit"], default="ambos")
    a.add_argument("--shots", type=Path)
    a.add_argument("--visita", type=Path)
    args = a.parse_args()
    errors = []
    current = raw(args.xdc)
    base = raw(args.base) if args.base else None
    with ZipFile(args.xdc) as z:
        manifest = tomllib.loads(z.read("manifest.toml").decode())
        metals = edition_order(manifest["version"]) >= (0,52,5)
        assert manifest["name"] in ("Voyager: Vestigios","Voyager: Alcaudón","Voyager: Una canción de hielo y fuego","Voyager: Mundos violentos","Voyager: 1.6")
    if args.base:
        with ZipFile(args.base) as z: previous=edition_order(tomllib.loads(z.read("manifest.toml").decode())["version"])
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        d = Path(tmp)
        f = d / "index.html"
        (d / "webxdc.js").touch()
        for name in ["chromium", "webkit"] if args.motor == "ambos" else [args.motor]:
            f.write_bytes(current)
            b = getattr(pw, name).launch()
            shots = args.shots if name == "chromium" else None
            if name == "chromium":
                rec = expedition(b, f, errors, shots, metals)
            else:
                webkit_guardian(b, f, errors)
                rec = json.loads((ROOT / "test/fixtures/vestigios/mesa-orbe.json").read_text())
            if name == "chromium" and args.visita:
                args.visita.write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")) + "\n")
            for mode, lang in (
                [("keys", "es"), ("pad", "en"), ("touch", "es")] if name == "chromium" else [("touch", "en")]
            ):
                desk(b, f, mode, lang, rec, errors, shots)
            if base:
                migration(b, f, base, current, errors, previous)
            b.close()
    assert not errors, errors
    print("Sin red ni excepciones JavaScript.")


if __name__ == "__main__":
    main()
