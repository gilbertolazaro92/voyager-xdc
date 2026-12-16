#!/usr/bin/env python3
"""Alfa 3: XDC real, perfiles independientes, mensajero y reloj de radio simulados."""

import argparse, hashlib, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from pausa_ruta import enter_desk, flight_back
from astillero_web import ROOT, INIT
from muelle_compartido_web import (
    pilot,
    boot,
    rx,
    outgoing,
    frames,
    hear,
    lobby,
    propose,
    join,
)
from travesia_web import (
    bind,
    arrive,
    board,
    launch,
    select,
    jump,
    photo,
    current_pose,
    place,
    ore,
    SOLO,
)


def observe(q):
    q.r(
        """()=>{window.C=g.crew;window.R=C.chat;window.U=C.chatDesk;window.eventsSeen=[];const f=U.notice.bind(U);U.notice=(k,n,by)=>{eventsSeen.push(k+':'+n);f(k,n,by)};}"""
    )


def open_chat(q):
    enter_desk(q)
    q.ok('g.crew.chatDesk.active&&document.querySelector("#wireDesk").open')
    if q.r('!!g.crew.personal'):
        q.ok('g.crew.chatDesk.mode==="home"&&!g.crew.chatDesk.publicTalk')
        b=q.p.locator('[data-personal="group"]')
        if q.mode=='pad': b.focus();q.pad(0)
        elif q.mode=='touch': b.tap();q.tick(2)
        else: b.focus();q.p.keyboard.press('Enter');q.tick(2)
        q.ok('g.crew.chatDesk.publicTalk')


def close_chat(q):
    if q.mode == "touch":
        q.p.locator("#wireClose").tap()
        q.tick(2)
    elif q.mode == "pad":
        q.pad(1)
    else:
        q.key("Escape")
    q.ok("!g.crew.chatDesk.active && s.paused")
    flight_back(q)


def send(q, txt):
    q.p.locator("#wireCompose").fill(txt)
    if q.mode == "keys":
        q.p.locator("#wireCompose").press("Enter")
        q.tick(2)
    else:
        q.p.locator("#wireSend").tap()
        q.tick(2)


def chat_out(q):
    return [p for p in outgoing(q) if p.get("type") == "voyager.group-chat.v1"]


def exercise(root, raw, X, W, errs, shots):
    a = pilot(root, raw, X, "keys", "Mar", True, errs, shots)
    b = pilot(root, raw, W, "touch", "Iria", True, errs, shots)
    solos = [a.r(SOLO), b.r(SOLO)]
    boot(a)
    lobby(a)
    o = propose(a, 123456789)
    rx(a, [o])
    join(a)
    bind(a)
    arrive(b, [o])
    observe(a)
    observe(b)
    suit_at_d0 = a.r("L.livery")
    a.ok("L.livery===s.ship.pose().livery && L.livery===s.player.livery")
    f = current_pose(a)
    hear(b, f + f)
    hear(a, current_pose(b))
    b.ok("eventsSeen.join(',')==='join:Mar'")
    a.ok("eventsSeen.join(',')==='join:Iria'")
    b.ok(
        "document.querySelector('#wireToast').textContent.includes('Mar se ha conectado')"
    )
    a.r("qa.reject=true")
    open_chat(a)
    a.p.locator("#wireCompose").fill("borrador privado")
    hear(b, current_pose(a))
    b.ok(
        "eventsSeen.filter(k=>k==='talk:Mar').length===1&&C.radio.watch.talking().length===1"
    )
    b.ok("qa.labels=[];steps(2);qa.labels.includes('Mar · chateando')")
    b.ok("!R.book.rows.size")
    a.ok("!JSON.stringify([qa.dur,qa.failed]).includes('borrador')")
    open_chat(b)
    assert "Mar está chateando" in b.p.locator("#wireTalk").inner_text()
    close_chat(b)
    first = "Túnel listo en P0. ¿Me recibes?"
    send(a, first)
    a.ok(
        "R.book.pending.size===1&&R.book.unseen.size===0&&document.querySelector('#wireCompose').value===''"
    )
    m1 = a.r("R.book.list()[0].m")
    assert a.r("qa.failed.some(z=>z.id===R.book.list()[0].m.id)")
    photo(a, "01-envio-pendiente")
    a.r("hideFlight()")
    old = frames(a)
    hear(b, old)
    b.ok("!eventsSeen.includes('leave:Mar')")
    a.p.reload()
    a.r(INIT)
    a.r("qa.reject=true")
    arrive(a, [o])
    observe(a)
    assert a.r("R.book.list()[0].m") == m1
    a.ok("R.book.pending.size===1")
    # Se recupera el envío. Adelantar sólo el reloj de reintento, no llamar a ChatPort.pump ni inyectar una conversación.
    a.r(
        "()=>{const d=Date.now.bind(Date);Date.now=()=>d()+20000;qa.reject=false;steps(4)}"
    )
    sent = chat_out(a)
    assert [p["id"] for p in sent] == [m1["id"]], sent
    rx(b, [m1, m1])
    rx(a, [m1, m1])
    a.ok("!R.book.pending.size&&!R.book.unseen.size")
    b.ok(
        "R.book.unseen.size===1&&C.alerts.counts.g===1&&!U.active"
    )
    open_chat(b)
    b.ok("!R.book.unseen.size")
    assert b.p.locator("#wireMessages article").count() == 1
    second = "Recibido, Mar. Nos vemos en el muelle."
    send(b, second)
    m2 = chat_out(b)[-1]
    rx(b, [m2])
    rx(a, [m2, m2])
    close_chat(b)
    a.ok("R.book.unseen.size===1")
    # Vuelo en el juego desde D0. Sólo se aprovisiona el RI-01 de esta prueba (su progresión se ensaya en travesia_web).
    board(a)
    launch(a)
    a.r("s.reactor.installed=true;s.reactor.charge=60")
    select(a, 1)
    jump(a)
    a.tick(10)
    a.ok("s.viaje.crewStar==='G01'&&s.reactor.charge===40")
    open_chat(a)
    pre = a.r("[s.viaje.t,s.ship.fuel,s.reactor.charge]")
    a.key("ArrowRight", 120)
    assert a.r("[s.viaje.t,s.ship.fuel,s.reactor.charge]") == pre
    b.door("H0")
    b.ok("s.yard.walk")
    hear(b, current_pose(a))
    b.ok("C.radio.watch.talking().some(p=>p.name==='Mar')")
    assert a.r("[s.viaje.t,s.ship.fuel,s.reactor.charge]") == pre
    if shots:
        open_chat(b)
        b.r("qa.elapsed(4400);steps(2)")
        photo(b, "02-chat-de-la-expedicion")
        close_chat(b)
    # Cuota agotada: no hay un fantasma ni un envío sin guardar. El borrador literal se mantiene.
    a.r(
        "()=>{window.put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(k).startsWith('voyager.radio3/'))throw Error('cuota simulada');return put.call(this,k,v);};}"
    )
    txt = "Desde el salto: <b>no es HTML</b> 🚀"
    send(a, txt)
    a.ok("R.book.rows.size===2&&!R.book.pending.size&&U.error==='store'")
    assert a.p.locator("#wireCompose").input_value() == txt
    a.r("()=>{Storage.prototype.setItem=put}")
    a.p.locator("#wireSend").click()
    a.tick(2)
    m3 = chat_out(a)[-1]
    assert m3["text"] == txt
    rx(b, [m3])
    rx(a, [m3])
    open_chat(b)
    b.ok("!R.book.unseen.size")
    assert (
        b.p.locator("#wireMessages article p b").count() == 0
        and txt in b.p.locator("#wireMessages").inner_text()
    )
    close_chat(b)
    close_chat(a)
    a.wait("s.starId==='G01'&&!s.viaje")
    a.ok("s.reactor.charge===40")
    assert (
        a.r("s.ship.pose().livery") == suit_at_d0
        and a.r("s.player.livery") == suit_at_d0
    )

    hear(b, current_pose(a))
    b.ok("C.radio.here().length===0&&C.radio.watch.talking().length===0")
    # Hay grupo aun en otra estrella; las salas no generan conexiones. Sólo el cronómetro de observación local mide la ausencia.
    open_chat(a)
    hear(b, current_pose(a))
    b.ok("C.radio.watch.talking().some(p=>p.name==='Mar')&&s.starId==='G00'")
    across = "Desde Rigel, ¿se oye en Sol?"
    a.r("()=>{const d=Date.now.bind(Date);Date.now=()=>d()+5000;}")
    send(a, across)
    m4 = chat_out(a)[-1]
    rx(b, [m4, m4])
    rx(a, [m4])
    b.ok("R.book.unseen.size===1")
    open_chat(b)
    assert across in b.p.locator("#wireMessages").inner_text()
    close_chat(b)
    close_chat(a)
    hear(b, current_pose(a))
    a.r("hideFlight()")
    away = frames(a)
    hear(b, away)
    b.ok("!eventsSeen.includes('leave:Mar')")
    b.r("qa.elapsed(58000);steps(3)")
    b.ok("!eventsSeen.includes('lost:Mar')")
    b.r("qa.elapsed(2100);steps(4)")
    b.ok("eventsSeen.filter(x=>x==='lost:Mar').length===1")
    assert "Mar ha perdido el enlace" in b.p.locator("#wireToast").inner_text()
    photo(b, "03-perdida-de-enlace")
    b.tick(3)
    a.r("window.dispatchEvent(new Event('pageshow'));steps(3)")
    f = current_pose(a)
    hear(b, f + f + away)
    b.ok(
        "eventsSeen.filter(x=>x==='back:Mar').length===1&&!eventsSeen.includes('leave:Mar')"
    )
    a.r("g.goToTitle();steps(2)")
    bye = frames(a)
    hear(b, bye + f + bye)
    b.ok("eventsSeen.filter(x=>x==='leave:Mar').length===1&&R.book.rows.size===4")
    a.ok("!document.querySelector('#wireLaunch') && document.querySelector('#mailRail').hidden&&!C.active")
    assert [a.r(SOLO), b.r(SOLO)] == solos
    b.r("hideFlight()")
    b.p.reload()
    b.r(INIT)
    arrive(b, [m4, m3, m2, m1, m1, o])
    observe(b)
    b.ok("R.book.rows.size===4&&!R.book.unseen.size&&!U.notes.length")
    a.ctx.close()
    b.ctx.close()
    # Nuevo integrante sin la radio, historial desordenado antes del origen, y teclado sólo con mando.
    d = pilot(root, raw, X, "pad", "Leo", False, errs, shots)
    d.r("g.setLanguage('en')")
    arrive(d, [m4, m3, m1, m2, m1, {**m3, "room": "f" * 24}, o])
    observe(d)
    d.ok("R.book.rows.size===4&&R.book.unseen.size===4&&!C.radio.ch")
    open_chat(d)
    d.ok("!R.book.unseen.size&&!U.notes.length")
    assert "No live link" in d.p.locator("#wireLink").inner_text()
    assert [e["m"]["text"] for e in d.r("R.book.list()")] == [
        first,
        second,
        txt,
        across,
    ]
    d.p.locator("#wireCompose").focus()
    d.pad(0)
    d.ok("U.vkeys")
    d.pad(0)
    d.pad(15)
    d.pad(0)
    d.pad(2)
    d.pad(9)
    md = chat_out(d)[-1]
    assert md["text"] == "ab"
    rx(d, [md])
    d.pad(1)
    photo(d, "04-sin-directo-en")
    close_chat(d)
    d.ok("R.book.rows.size===5&&!R.book.unseen.size&&!U.notes.length")
    # El botón da acceso al historial completo sin crear miles de nodos de golpe.
    backlog = [
        {**m1, "clock": i + 15, "id": f"{i+200:024x}", "text": f"Parte {i:02d}"}
        for i in range(55)
    ]
    rx(d, backlog[::-1] + backlog[0:2])
    d.ok("R.book.rows.size===60&&R.book.unseen.size===55")
    open_chat(d)
    d.ok("!R.book.unseen.size")
    assert d.p.locator("#wireMessages article").count() == 50
    d.p.locator("#wireEarlier").focus()
    d.pad(0)
    assert d.p.locator("#wireMessages article").count() == 60
    close_chat(d)
    # Mismo presupuesto webxdc para una cola de chat, un rumbo y una mina: no enviar dos veces por intervalo ni bloquear el mundo.
    d.r(
        "()=>{window.wall=Date.now()+50000;Date.now=()=>wall;webxdc.sendUpdateInterval=1600;C.nextPost=wall+1600;}"
    )
    place(d, "P0")
    pt = ore(d)
    assert d.r("([x,y])=>mine(x,y)", pt)
    assert d.r("F.route('G00','P0')")
    d.r(
        "()=>{for(const t of ['uno','dos','tres'])if(R.send(t))throw Error('bandeja');steps(4);}"
    )
    assert not outgoing(d)
    keylane=bool(d.r('!!C.personal?.box'))
    if keylane:
        d.r('()=>C.personal.box.chain'); d.ok('C.personal.box.adDue')
    lanes = []
    for _ in range(4 if keylane else 3):
        d.r("wall+=1600;steps(4)")
        rows = outgoing(d)
        assert len(rows) == 1, rows
        lanes.append(rows[0]["type"])
# El eco de un sobre o una tarjeta también se confirma en disco antes de avanzar el reloj.
        rx(d, rows)
        if keylane: d.r('()=>C.personal.box.chain')
        d.tick(4)
        assert not outgoing(d)
    assert set(lanes) == {
        "voyager.fleet.v1",
        "voyager.group-chat.v1",
        "voyager.excavations.v1",
    } | ({"voyager.private-pilot.v1"} if keylane else set()), lanes
    print(
        "60 mensajes consultables, 55 nuevos una sola vez. Con 1600 ms entre envíos: un rumbo, una excavación y un mensaje y, si está habilitada, la tarjeta personal: un carril por turno.",
        flush=True,
    )
    d.ctx.close()
    print(
        "Dos perfiles: cola offline → mismo ID al reabrir → eco duplicado → 1 copia. Rechazo de cuota conservó borrador y no envió. G01 → G00 sin arrastre. 4 mensajes incluso antes del origen, 4 sin leer para el recién llegado, 0 para quien leyó. Sin directo, mando escribió y envió en EN.",
        flush=True,
    )
    print(
        "Chat abierto en cruce G00 → G01: pausa personal",
        pre,
        "; la otra EVA entró en H0. Distintas estrellas, aviso y estado sin borrador. Fondo ≠ salida; 60 s → enlace perdido → recuperado una vez; salida explícita, sin duplicados ni historial de presencia.",
        flush=True,
    )


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument("--shots", type=Path)
    v = p.parse_args()
    errors = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with ZipFile(v.xdc) as z:
        raw = z.read("index.html")
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        a = pw.chromium.launch()
        b = pw.webkit.launch()
        print(
            "Radio",
            hashlib.sha256(v.xdc.read_bytes()).hexdigest(),
            "·",
            a.version,
            "/",
            b.version,
            flush=True,
        )
        try:
            exercise(Path(t), raw, a, b, errors, v.shots)
        finally:
            a.close()
            b.close()
            print("Errores de página o solicitudes externas:", errors, flush=True)
    assert not errors, errors


if __name__ == "__main__":
    main()
