#!/usr/bin/env python3
"""Alfa 6: el mismo bus para 3 pilotos. Se observan el HUD, sus cajas reales, sus temporizadores y el menú. Nunca se inyecta un mensaje en el modelo del visor."""

import argparse, hashlib, tempfile, re
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from personal_web import (
    pilot,
    boot,
    lobby,
    join,
    propose,
    rx,
    outgoing,
    arrive,
    bind,
    setup,
    act,
    home,
    group,
    list_pilots,
    write_to,
    see,
    write,
    frames,
    INIT,
    ROOT,
    SOLO,
)
from travesia_web import photo, board, launch, select, jump
from pausa_ruta import flight_back, enter_desk


def flash(q):
    return (
        q.p.locator("#mailFlash").inner_text()
        if q.p.locator("#mailFlash").is_visible()
        else ""
    )


def wait_mail(q):
    q.r("()=>B.chain")
    q.tick(2)
    q.r("()=>B.chain")
    q.tick(2)


def thread(q, name):
    """1.6.5 · Reabrir un hilo ya existente, sin depender de que el otro emita ahora."""
    home(q)
    q.r(
        """n=>{const c=[...B.cards.values()].find(p=>p.name===n);
if(!c)throw Error('sin tarjeta de '+n);
U.openThread({by:c.by,name:c.name,key:JSON.stringify([c.by])});return true}""",
        name,
    )
    q.tick(4)
    q.r("()=>B.chain")
    q.ok('U.mode==="thread"&&!U.publicTalk')


def expire(q):
    q.r("qa.elapsed(4100);steps(2)")


def geometry(q):
    v = q.r(
        """()=>{const r=document.querySelector('#mailRail').getBoundingClientRect(), game=g.canvas.getBoundingClientRect(), stage=g.stage.getBoundingClientRect(), f=document.querySelector('#mailFlash'), z=document.getElementById('mailPause'),m=document.getElementById('mailMarks');const visible=[f,z,m].filter(x=>!x.hidden), boxes=visible.map(x=>x.getBoundingClientRect());return {h:r.height,w:r.width, gap:game.top-r.bottom,stageGap:stage.top-r.bottom,inline:boxes.every((b,i)=>b.left>=r.left-.5&&b.right<=r.right+.5&&boxes.slice(i+1).every(a=>a.right<=b.left+.5 || b.right<=a.left+.5)),clipped:!f.hidden&&f.scrollWidth>f.clientWidth+1}}"""
    )
    assert (
        v["h"] >= 20
        and v["gap"] >= -0.01
        and v["stageGap"] >= -0.01
        and v["inline"]
        and not v["clipped"]
    ), v
    return v


def test(root, raw, X, W, shots, errs):
    a = pilot(root, raw, X, "keys", "Mar", True, errs, shots)
    # 1.6.5 · Iria es quien recibe el directo y quien lo devuelve: necesita la
    # radio de presencia viva. Noa, sin canal en tiempo real, sigue sirviendo de
    # tercero: ve el grupo, nunca el hilo ajeno.
    b = pilot(root, raw, W, "touch", "Iria", True, errs, shots)
    c = pilot(root, raw, X, "pad", "Noa", False, errs, shots)
    c.r("g.setLanguage('en')")
    allq = [a, b, c]
    solo = [q.r(SOLO) for q in allq]
    boot(a)
    lobby(a)
    o = propose(a, 621734)
    rx(a, [o])
    join(a)
    bind(a)
    for q in [b, c]:
        arrive(q, [o])
    for q in allq:
        setup(q)
    hist = [o]
    live = allq[:]

    def bus():
        packets = []
        for _ in range(9):
            batch = []
            for q in live:
                wait_mail(q)
                q.r("wall+=7200;steps(3)")
                wait_mail(q)
                batch.extend(outgoing(q))
            if not batch:
                break
            for q in live:
                rx(q, batch + batch)
                wait_mail(q)
            hist.extend(batch)
            packets.extend(batch)
        return packets

    def gone(q):
        q.r("hideFlight()")
        q.p.reload()
        q.r(INIT)
        live.remove(q)

    def back(q):
        arrive(q, hist + hist[::-1])
        setup(q)
        live.append(q)
        wait_mail(q)

    bus()
    c.r("()=>{btn(4,1);btn(5,1);steps(2);btn(4,0);btn(5,0);steps(2)}")
    c.ok("!s.paused&&!U.active")
    home(b)
    act(b, "mute")
    b.ok("L.alerts.muted&&!U.publicTalk&&!L.chat.book.unseen.size")
    photo(b, "03-silencio")
    flight_back(b)
    group(a)
    write(a, "Parte uno del hangar")
    write(a, "Parte dos del hangar")
    bus()
    flight_back(a)
    b.ok("L.chat.book.unseen.size===2 && L.alerts.counts.g===0")
    assert not flash(b)
    assert flash(c) == "2 group messages", flash(c)
    assert not flash(a)
    c.ok("L.chat.book.unseen.size===2")
    group(c)
    flight_back(c)
    a.ok("!L.chat.book.unseen.size")
    # 1.6.5 · Sin solicitud ni código: «Escribir» en la lista abre el hilo y el
    # primer mensaje ya avisa. Nada que aceptar ni que cotejar.
    for q in [a, b]:
        q.r("L.radio.last=-Infinity;steps(3);L.radio.tickScene(s)")
    see(a, b)
    see(b, a)
    list_pilots(a)
    a.ok("rows().some(x=>x==='id-Iria')")
    write_to(a, "id-Iria")
    words = ["Cobre en la rampa privada", "Ven por el muelle del este"]
    write(a, words[0])
    bus()
    assert flash(b) == "Mensaje personal", flash(b)
    assert not flash(c)
    b.ok("!s.paused && !U.active && B.count()===1 && L.alerts.counts.p===1")
    geometry(b)
    photo(b, "01-aviso-personal")
    write(a, words[1])
    pending = bus()
    assert flash(b) == "2 mensajes personales", flash(b)
    markup = b.p.locator("#mailRail").inner_html()
    assert all(t not in markup for t in words + ["id-Mar"]) and not re.search(
        r"\bMar\b", markup
    )
    assert not flash(c)
    c.ok("L.alerts.counts.p===0")
    for q in live:
        rx(q, pending * 2)
        wait_mail(q)
    b.ok("L.alerts.counts.p===2&&B.count()===2")
    b.r("qa.elapsed(Math.max(0,L.alerts.until-performance.now()-60));steps(1)")
    assert flash(b) == "2 mensajes personales"
    b.r("qa.elapsed(61);steps(1)")
    assert not flash(b)
    assert (
        b.p.locator("#mail-p").is_visible()
        and b.p.locator("#mail-p b").inner_text() == "2"
        and not b.p.locator("#mail-g").is_visible()
    )
    b.door("H0")
    photo(b, "02-marca-sin-leer")
    geometry(b)
    # Noa recibe cada mensaje dos veces, pero no el directo destinado a Iria.
    gone(b)
    write(a, "Tres: llegada en ausencia")
    bus()
    write(a, "Cuatro: llegada en ausencia")
    bus()
    group(a)
    write(a, "Público durante silencio")
    bus()
    back(b)
    assert flash(b) == "Al volver: 2 personales", flash(b)
    b.ok("L.alerts.muted && B.count()===4 && L.chat.book.unseen.size===3")
    photo(b, "04-resumen")
    geometry(b)
    gone(b)
    back(b)
    assert not flash(b)
    b.ok("L.alerts.counts.p===4")
    assert b.p.locator("#mail-p b").inner_text() == "4"
    home(b)
    act(b, "mute")
    b.ok("!L.alerts.muted && !U.publicTalk && L.chat.book.unseen.size===3")
    flight_back(b)
    assert not flash(b)
    assert b.p.locator("#mail-g b").inner_text() == "3"
    write(a, "Público recién llegado")
    packets = bus()
    assert flash(b) == "Mensaje de grupo", flash(b)
    expire(b)
    rx(b, packets + packets)
    wait_mail(b)
    assert not flash(b)
    see(b, a)
    list_pilots(b)
    write_to(b, "id-Mar")
    wait_mail(b)
    assert b.r("B.count()") == 0
    b.ok("L.chat.book.unseen.size===4")
    flight_back(b)
    assert not b.p.locator("#mail-p").is_visible()
    gone(b)
    write(a, "Dos públicos fuera, uno")
    bus()
    write(a, "Dos públicos fuera, dos")
    bus()
    thread(a, "Iria")
    write(a, "Sólo una novedad personal")
    bus()
    back(b)
    assert flash(b) == "Al volver: 1 personal · 2 de grupo", flash(b)
    b.ok("B.count()===1&&L.chat.book.unseen.size===6")
    geometry(b)
    for w, h in [(320, 200), (480, 270), (844, 390)]:
        b.p.set_viewport_size({"width": w, "height": h})
        b.r("g.resizeForViewport();steps(2)")
        geometry(b)
    group(b)
    wait_mail(b)
    b.ok("!L.chat.book.unseen.size && B.count()===1")
    flight_back(b)
    see(b, a)
    list_pilots(b)
    write_to(b, "id-Mar")
    wait_mail(b)
    flight_back(b)
    # Salto con el menú de pausa táctil: el aviso no tapa Pausa ni el lienzo y coger el menú no gasta dos veces.
    b.p.set_viewport_size({"width": 667, "height": 297})
    b.r("g.resizeForViewport();steps(2)")
    b.door("D0")
    board(b)
    launch(b)
    b.r("s.reactor.installed=true;s.reactor.charge=60")
    select(b, 1)
    jump(b)
    b.tick(3)
    b.ok("!!s.viaje && !s.paused")
    write(a, "Avísame después del salto")
    bus()
    assert flash(b) == "Mensaje personal", flash(b)
    geometry(b)
    photo(b, "05-salto")
    b.p.locator("#mailPause").tap()
    b.tick(3)
    b.ok("s.paused && !U.active")
    point = b.r("[s.viaje.t,s.ship.fuel,s.reactor.charge]")
    home(b)
    b.tick(80)
    assert b.r("[s.viaje.t,s.ship.fuel,s.reactor.charge]") == point
    flight_back(b)
    b.wait("!s.viaje && s.starId==='G01'")
    b.ok("s.reactor.charge===40")
    assert [q.r(SOLO) for q in allq] == solo
    for q in allq:
        q.ctx.close()
    print(
        "3 perfiles (ES/EN, teclado/tacto/mando); sin directo también. Ráfagas y mensajes diferenciados, sin solicitudes: «Escribir» abre el hilo y el primer texto ya avisa. 4 s → iconos; tercero y ecos silenciosos. Silencio durable, reactivación sin avisos antiguos, dos resúmenes exactos y una reapertura sin repetición. Rail separado en 320×200, 480×270, 667×297 y 844×390; Pausa táctil en salto sin coste adicional; Individual intacto.",
        flush=True,
    )


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument("--shots", type=Path)
    v = p.parse_args()
    errs = []
    if v.shots:
        v.shots.mkdir(exist_ok=True, parents=True)
    with ZipFile(v.xdc) as z:
        raw = z.read("index.html")
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        x = pw.chromium.launch()
        w = pw.webkit.launch()
        print(
            hashlib.sha256(v.xdc.read_bytes()).hexdigest(),
            x.version,
            w.version,
            flush=True,
        )
        try:
            test(Path(t), raw, x, w, v.shots, errs)
        finally:
            x.close()
            w.close()
            print("Errores de página/red:", errs, flush=True)
    assert not errs, errs


if __name__ == "__main__":
    main()
