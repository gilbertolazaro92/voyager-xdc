#!/usr/bin/env python3
"""Del muelle a una luna con los controles del juego. Victoria y recarga desde el título; retirada y remolque sin fabricación de impactos ni de premios."""

import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import Run, ROOT, INIT
from portal_web import title
from vestigios_web import raw


def choose(q, k):
    if q.mode == "touch":
        q.hit(f"s.air.rects.find(r=>r.key==='{k}')")
        return
    for _ in range(3):
        if q.r(f"s.air.rects[s.air.focus]?.key==='{k}'"):
            break
        if q.mode == "pad":
            q.pad(15)
        else:
            q.key("ArrowRight")
    q.ok(f"s.air.rects[s.air.focus]?.key==='{k}'")
    if q.mode == "pad":
        q.pad(0)
    else:
        q.key("Enter")


def resume(q):
    q.p.reload()
    q.r(INIT)
    q.p.wait_for_function("__modules['src/game/assets.js'].logoReady()", polling=25)
    q.tick(8)
    if q.r("g.title.options().some(x=>x.id==='play')"):
        q.hit(title("play"))
    q.hit(title("continue"))
    if q.r("!!g.desk?.active"):
        before = q.r("JSON.stringify(localStorage)")
        q.ok("g.desk.mode==='version' && !g.portal.active")
        q.p.locator("#saveDesk [data-task=cancel]").click()
        q.tick(2)
        q.ok("g.engine.scene===g.title")
        assert q.r("JSON.stringify(localStorage)") == before
        q.hit(title("continue"))
        q.p.locator("#saveDesk [data-task=accept]").click()
    q.settled(67)


def start(q, lang, rec):
    q.r("([l,v])=>{g.setLanguage(l);g.startGame(v);steps(4)}", [lang, rec])
    q.tick(12)


def flight(q):
    choose(q, "start")
    q.ok("s.air.phase==='morph'")
    q.wait("s.air?.phase==='fly'")
    q.tick(4)


def launch(q):
    q.wait(
        "s.air.foes.some(e=>e.x<369)&&!s.air.bolts.some(b=>b.k==='m')&&s.air.rail<=0"
    )
    q.key("x")


def route(b, f, pics, errors, bench=None):
    q = Run(b, f, "keys", errors, pics, stable_origin=True)
    r = q.r
    start(q, "es", json.loads((ROOT / "test/fixtures/alcaudon/armeria.json").read_text()))
    pair = r(
        """()=>{const {legNoise}=__modules['src/game/flight_route.js'];for(const pre of s.sistema.bodies.filter(o=>o.kind==='planeta'))for(const a of s.sistema.bodies.filter(o=>o.kind==='planeta'&&o!==pre))for(const b of s.sistema.bodies.filter(o=>o.kind==='luna'))if(legNoise(s.sistema.seed,1,pre.id,a.id)>=.25&&legNoise(s.sistema.seed,2,a.id,b.id)<.25)return [pre.id,a.id,b.id]}"""
    )
    assert pair, pair
    pre, orig, dest = pair
    q.board_again()
    q.act("S")
    q.travel(pre)
    q.ok("!s.air && s.flightLog.serial===0")
    q.act("S")
    q.travel(orig)
    q.ok("!s.air && s.flightLog.serial===1")
    q.act("S")
    q.choose(dest)
    q.key("Enter")
    q.wait("s.air?.phase==='alert'")
    q.tick(18)
    q.ok("!s.air.foes.length && s.flightLog.serial===2")
    q.photo("contacto-es")
    fixture = r("s.captureState()")
    assert fixture["leg"]["to"] == dest
    before = r(
        '[s.alcaudon.laser,s.alcaudon.missiles,s.inventario.count("scrap"),s.workshop.credits]'
    )
    metals = "[s.inventario.count('iron'),s.inventario.count('copper')]"
    pair0 = r(metals)
    slots = r("localStorage.getItem(g.saves.key)")
    flight(q)
    q.wait("s.air.foes.some(o=>o.x<372)")
    q.key("Space", 8)
    launch(q)
    left = r("[s.alcaudon.laser,s.alcaudon.missiles]")
    assert left[0] < before[0] and left[1] == 2
    q.photo("intercepcion-es")
    resume(q)
    q.ok("s.air?.phase==='hold'&&s.air.bolts.some(b=>b.k==='m')")
    assert r("[s.alcaudon.laser,s.alcaudon.missiles]") == left
    choose(q, "resume")
    q.tick(4)
    # Apunta con las teclas de vuelo al blanco enganchado. Conserva la salva que estaba en el diario.
    for _ in range(460):
        if r("s.air.phase==='result'"):
            break
        dy, fire, missile = r(
            "(()=>{const f=s.air,e=f.foes.find(a=>a.id===f.lock)||f.foes[0],d=e?e.y+5-f.y:0;return [d,!!e&&Math.abs(d)<7,!!e&&e.x<370&&!f.rail&&!f.bolts.some(b=>b.k==='m')&&f.stock.missiles>0]})()"
        )
        for key, on in [("ArrowDown", dy > 3), ("ArrowUp", dy < -3), ("Space", fire)]:
            (q.p.keyboard.down if on else q.p.keyboard.up)(key)
        if missile:
            q.key("x")
        else:
            q.tick(3)
    for key in ["Space", "ArrowUp", "ArrowDown"]:
        q.p.keyboard.up(key)

    q.ok("s.air.result==='won'&&s.air.down===3&&s.inventario.count('scrap')===2")
    q.tick(16)
    q.photo("salvamento-es")
    assert r(metals) == pair0 and r("s.air.metalKills") == 3
    choose(q, "finish")
    q.wait("!s.viaje&&!s.air")
    q.ok(
        f"s.cuerpo.id==='{dest}'&&s.ship.canNavigate&&s.inventario.count('scrap')===5&&s.flightLog.serial===2&&!g.touch.yardButtons"
    )
    q.act("S")
    q.ok("s.mapaAbierto")
    q.key("Escape")
    assert r("localStorage.getItem(g.saves.key)") == slots
    resume(q)
    q.ok(
        f"s.cuerpo.id==='{dest}'&&!s.viaje&&s.inventario.count('scrap')===5&&s.alcaudon.missiles===0"
    )
    assert r("s.workshop.credits") == before[3]
    assert r(metals) == [n + 3 for n in pair0]
    if bench:
        q.act("S")
        q.travel("S0")
        q.tick(80)
        q.act("A")
        q.wait("s.yard.stage==='berth'")
        q.act("B")
        q.wait("s.yard.walk")
        q.door("M-01")
        q.advance("s.yard.cell.anchors[1].x-8")
        q.ok("s.yard.near()?.to==='coreCradle'")
        bench.write_text(
            json.dumps(r("s.captureState()"), separators=(",", ":"), ensure_ascii=False)
            + "\n"
        )
    q.ctx.close()
    print(
        "Chromium · teclado: M-02 → "
        + pre
        + " → "
        + orig
        + " → "
        + dest
        + "; un aviso, tres interceptores, recarga con el misil aún en vuelo, una sola entrega de 3 chatarras, 3 hierros y 3 cobres y retorno al mapa.",
        flush=True,
    )
    return fixture


def withdraw(b, f, pics, errors, fixture):
    q = Run(b, f, "pad", errors, pics, stable_origin=True)
    r = q.r
    rec = json.loads(json.dumps(fixture))
    rec["alcaudon"].update(laser=1, missiles=0, hull=64, shield=22, delay=5)
    start(q, "en", rec)
    q.photo("contacto-en")
    flight(q)
    q.pad(0)
    q.wait("s.air.phase==='boarding'")
    q.wait("s.air.rects.some(r=>r.key==='return')")
    q.ok("!s.alcaudon.laser&&!s.alcaudon.missiles&&s.air.board.pack.scrap===1")
    wear = r("JSON.stringify(s.alcaudon)")
    choose(q, "return")
    q.wait("!s.viaje")
    assert r("JSON.stringify(g.saves.resumeRecord().alcaudon)") == wear
    q.ok(
        "s.ship.canNavigate&&s.inventario.count('scrap')===1&&!s.air&&s.flightLog.serial===2"
    )
    assert r("s.cuerpo.id") == rec["cuerpo"]
    q.act("S")
    q.ok("s.mapaAbierto")
    q.ctx.close()
    print(
        "Chromium · mando: se consume el último láser. Última salva, abordaje y recibo. Vuelve al origen, sin rearmar ni entregar salvamento.",
        flush=True,
    )


def tow(b, f, pics, errors, fixture):
    q = Run(b, f, "touch", errors, pics, stable_origin=True)
    r = q.r
    q.p.set_viewport_size({"width": 480, "height": 255})
    r("g.resizeForViewport()")
    rec = json.loads(json.dumps(fixture))
    rec["alcaudon"].update(hull=1, shield=0, delay=5, laser=1, missiles=0)
    start(q, "en", rec)
    flight(q)
    q.wait("s.air.foes.some(o=>o.x<360)")
    q.photo("intercepcion-en")
    q.wait("s.air.phase==='result'")
    q.ok("s.air.result==='lost'&&s.alcaudon.hull===0")
    q.tick(18)
    q.photo("remolque-en")
    choose(q, "finish")
    q.wait("!s.viaje&&s.yard?.stage==='berth'")
    q.ok(
        "s.alcaudon.hull===0 && !s.alcaudon.shield && s.inventario.count('scrap')===2 && s.workshop.credits===12 && s.ship.aboard && !s.air"
    )
    q.act("B")
    q.wait("s.yard.walk")
    q.door("M-01")
    q.advance("s.yard.cell.anchors[1].x-8")
    q.act("B")
    q.hit("s.supplyModal.rects.find(r=>r.key==='page:shrike')")
    q.hit("s.supplyModal.rects.find(r=>r.key==='repair')")
    q.ok("s.alcaudon.hull===0 && s.workshop.credits===12")
    q.hit("s.supplyModal.rects.find(r=>r.key==='one')")
    q.ok(
        "s.alcaudon.hull===0 && s.workshop.credits===12 && s.alcaudon.laser===1 && !s.supplyModal.receipt"
    )
    assert r("s.inventario.toJSON()") == rec["inventory"]
    q.ctx.close()
    print(
        "WebKit · táctil 480 × 255: derrota por impacto, remolque a D0 con casco 0 y visita a M-01. Sin metales libres, no cobra ni regala casco tras el remolque.",
        flush=True,
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    ap.add_argument("--fixture", type=Path)
    ap.add_argument(
        "--taller",
        type=Path,
        help="Capturar el regreso real a M-01 con los metales de los tres derribos.",
    )
    args = ap.parse_args()
    errors = []
    if args.shots:
        args.shots.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        f = Path(td) / "index.html"
        f.write_bytes(raw(args.xdc))
        f.with_name("webxdc.js").touch()
        b = pw.chromium.launch()
        rec = route(b, f, args.shots, errors, args.taller)
        if args.fixture:
            args.fixture.write_text(
                json.dumps(rec, separators=(",", ":"), ensure_ascii=False) + "\n"
            )
        withdraw(b, f, args.shots, errors, rec)
        b.close()
        b = pw.webkit.launch()
        tow(b, f, args.shots, errors, rec)
        b.close()
    assert not errors, errors
    print("Sin red ni excepciones JS. El perfil de pruebas es local.", flush=True)


if __name__ == "__main__":
    main()
