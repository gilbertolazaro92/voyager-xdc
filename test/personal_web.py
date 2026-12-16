#!/usr/bin/env python3
"""Aceptación del XDC · 1.6.5 · mensaje privado **en claro**, sin claves.

Tres perfiles aislados y un bus grupal simulado: ni el arnés ni webxdc eligen
destinatarios para las actualizaciones. Lo que se comprueba:

1. Escribir desde la lista de pilotos de la pausa: cada fila lleva «Escribir»,
   abre el hilo de esa pareja con el cuadro listo y lo estrena si no existía.
2. El primer mensaje llega sin solicitud, sin aceptación y sin código; el hilo
   lo dice en la cabecera, en la ficha y al pie: **no va cifrado**.
3. No hay bandeja de Personal: el canal sólo tiene Grupo.
4. El historial es de la pareja: cerrar el hilo no lo borra.
5. Bloquear corta la entrada y el historial sigue a la vista.
6. Cuota y transporte caídos: nada sale, el borrador se queda y el eco doble no
   duplica.
7. Nadie más recibe el texto: el directo no se cuela en el grupo ni como aviso.
8. Sin IndexedDB el buzón se declara cerrado y Grupo sigue disponible.
9. 1.6.6 · La solicitud de amistad llega **como mensaje del hilo**, con
   «Aceptar» y «Rechazar» dentro, y avisa como cualquier mensaje sin leer.
"""

from pathlib import Path
from zipfile import ZipFile
import tempfile, argparse, json, hashlib
from playwright.sync_api import sync_playwright
from pausa_ruta import enter_desk, flight_back, pause, choice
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
from travesia_web import arrive, bind, photo, SOLO

WIRE = "voyager.private-line.v1"
CARD = "voyager.private-pilot.v1"


def setup(q):
    q.r(
        """()=>{window.L=g.crew;window.U=L.chatDesk;window.B=L.personal.box;window.wall=Date.now();Date.now=()=>wall;window.full=[];const old=webxdc.sendUpdate;webxdc.sendUpdate=function(v,d){full.push([v,d]);return old.call(this,v,d)};}"""
    )
    q.r("()=>B.chain")
    q.ok('B.state==="ready"')
    q.tick(3)


def act(q, action, name=None):
    """Opciones del contacto: se abre el menú como haría el jugador."""
    q.r(
        "()=>{const d=document.querySelector('#wirePrivate details.pm-menu');if(d)d.open=true;return true}"
    )
    b = q.p.locator('[data-personal="' + action + '"]')
    if name:
        b = b.filter(has=q.p.get_by_text(name, exact=True))
    assert b.count() == 1, (action, name, q.p.locator("#wirePrivate").inner_text())
    if q.mode == "touch":
        b.tap()
    elif q.mode == "pad":
        b.focus()
        q.pad(0)
    else:
        b.focus()
        q.p.keyboard.press("Enter")
    q.r("()=>B.chain")
    q.tick(3)


def home(q):
    if q.r("U.active"):
        q.p.locator("#wireClose").click()
        q.tick(2)
    enter_desk(q)
    q.ok('U.mode==="home"&&U.active&&!U.publicTalk')


def group(q):
    home(q)
    act(q, "group")
    q.ok("U.publicTalk")


def list_pilots(q):
    """La puerta única: pausa → Jugadores activos."""
    if q.r("U.active"):
        q.p.locator("#wireClose").click()
        q.tick(2)
    pause(q)
    choice(q, "active")
    q.ok('g.crew.activeDesk.active && document.querySelector("#activeDesk").open')
    q.r(
        """()=>{window.R=g.crew.activeDesk;
window.rows=()=>[...document.querySelectorAll('#activeDesk button.ad-row')].map(b=>b.dataset.by);
window.writers=()=>[...document.querySelectorAll('#activeDesk [data-active="write"]')].map(b=>b.dataset.by);
window.write=(by)=>{const b=[...document.querySelectorAll('#activeDesk [data-active="write"]')].find(x=>x.dataset.by===by);if(!b)throw Error('sin escribir para '+by);b.click();return true};}"""
    )


def write_to(q, by):
    """Detrás del botón «Escribir»: el hilo queda abierto y el cursor en el cuadro."""
    assert by in q.r("writers()"), (by, q.r("rows()"))
    q.r("window.write('" + by + "')")
    q.tick(4)
    q.ok("U.active&&U.mode==='thread'&&!U.publicTalk&&!U.area.hidden")
    q.r("()=>B.chain")


def see(q, other):
    """El otro piloto da señal para que la lista lo vuelva a nombrar."""
    other.r("L.radio.last=-Infinity;L.radio.tickScene(s)")
    hear(q, frames(other))
    q.tick(4)


def write(q, text):
    q.p.locator("#wireCompose").fill(text)
    if q.mode == "keys":
        q.p.locator("#wireCompose").press("Enter")
    else:
        q.p.locator("#wireSend").click()
    q.r("()=>B.chain")
    q.tick(3)


def test(root, raw, chromium, webkit, shots, errors):
    a = pilot(root, raw, chromium, "keys", "Mar", True, errors, shots)
    b = pilot(root, raw, webkit, "touch", "Iria", True, errors, shots)
    c = pilot(root, raw, chromium, "pad", "Noa", True, errors, shots)
    c.r("g.setLanguage('en')")
    originals = [q.r(SOLO) for q in (a, b, c)]
    boot(a)
    lobby(a)
    o = propose(a, 481502)
    rx(a, [o])
    join(a)
    bind(a)
    for q in (b, c):
        arrive(q, [o])
    for q in (a, b, c):
        setup(q)
    hist = [o]
    allq = [a, b, c]
    live = [a, b, c]
    quiet = []

    def bus(rounds=4):
        acc = []
        for i in range(rounds):
            batch = []
            for q in live:
                q.r("()=>B.chain")
                q.r("wall+=7200;steps(4)")
                q.r("()=>B.chain")
                batch += outgoing(q)
            if not batch:
                break
            hist.extend(batch)
            acc.extend(batch)
            for q in live:
                rx(q, batch + batch)
                q.r("()=>B.chain")
                q.tick(3)
        return acc

    bus(8)
    for q in live:
        q.ok("B.cards.size===3&&!B.adDue")
    # El grupo sigue como estaba; el directo ya no vive en una bandeja aparte.
    group(c)
    write(c, "Parte general de prueba")
    bus()
    home(c)
    assert "Personal" not in c.p.locator("#wirePrivate").inner_text()
    assert "Group" in c.p.locator("#wirePrivate").inner_text()

    # 1 · Escribir desde la lista, sin hilo previo: la tarjeta se estrena ahí.
    pictures = []
    for q in (b, c):
        q.r("L.radio.last=-Infinity;L.radio.tickScene(s)")
        pictures += frames(q)
    hear(a, pictures)
    a.tick(4)
    list_pilots(a)
    a.ok("rows().length===2")
    a.ok("writers().length===2")
    before = a.r("B.cards.size")
    write_to(a, "id-Iria")
    a.ok("U.person.by==='id-Iria'&&U.person.name==='Iria'")
    a.ok("B.cards.size===" + str(before))
    assert "no está cifrado" in a.p.locator("#wirePrivate").inner_text()
    assert "cifrado" in a.p.locator("#wireFoot").inner_text().lower() or "Sin cifrar" in a.p.locator(
        "#wireFoot"
    ).inner_text()
    photo(a, "01-escribir-desde-la-lista")

    # 2 · El primer mensaje abre el hilo de verdad: llega a Iria sin permiso.
    first = "Muelle oeste. Trae dos cargas, Iria. 📡"
    write(a, first)
    a.ok("U.error===''")
    quiet += bus()
    b.ok("B.count()===1&&L.chat.book.unseen.size===1")
    c.ok("B.count()===0||B.count()===1")
    a.r("L.radio.last=-Infinity;L.radio.tickScene(s)")
    hear(b, frames(a))
    b.tick(4)
    list_pilots(b)
    b.ok("rows().some(x=>x==='id-Mar')")
    write_to(b, "id-Mar")
    assert first in b.p.locator("#wirePrivate article").inner_text()
    b.r("()=>B.chain")
    b.tick(3)
    b.ok("B.count()===0")
    photo(b, "02-hilo-en-claro")

    # 3 · Ida y vuelta, con las tres formas de escribir.
    second = "Recibido. Espero en H0."
    write(b, second)
    quiet += bus()
    assert second in a.p.locator("#wirePrivate").inner_text()
    photo(a, "03-conversacion-en-claro")

    # 4 · El texto no viaja como nota ni dentro del grupo: es un mensaje propio.
    for whole, desc in a.r("full"):
        assert set(whole) == {"payload"} and desc == ""
        if whole["payload"]["type"] == WIRE:
            assert set(whole["payload"]) == {
                "type",
                "v",
                "room",
                "seed",
                "id",
                "by",
                "to",
                "body",
            }
            # Sin sobre hay que decir a quién va: el texto es legible, pero no
            # se entrega a quien no es su pareja.
            assert whole["payload"]["to"] and whole["payload"]["to"] != whole["payload"]["by"]
            # En claro: ni sobre, ni clave, ni prueba. El texto va en `body`.
            assert not {"ct", "enc", "pk", "proof"} & set(whole["payload"]["body"])

    # 4 bis · 1.6.6 · La solicitud de amistad llega como mensaje del hilo, con
    # sus dos botones: no hay aviso aparte ni acción escondida en el menú.
    # Se prueba en una pareja nueva (Mar–Noa) para ver el aviso tal como llega:
    # un mensaje sin leer más, sin nombre ni texto en el HUD.
    see(c, a)
    list_pilots(a)
    write_to(a, "id-Noa")
    a.r("()=>{s.time=100;return 1}")
    a.r("()=>{U.friendAct('askFriend');return 1}")
    a.r("()=>B.chain")
    a.tick(4)
    a.ok("L.friends.of('id-Noa').offer==='out'")
    assert a.r(
        "L.personal.box.view(U.person.key).history.filter(r=>r.e.op==='friend').map(r=>[r.e.act,r.own])"
    ) == [["ask", True]]
    bus()
    # En Noa consta como un mensaje sin leer: es lo que enciende el aviso del
    # HUD, y no hay una categoría aparte de «solicitud» que notificar.
    assert c.r("L.personal.box.count()") == 1, c.r("L.personal.box.count()")
    assert c.r("L.personal.box.hudHints().map(h=>h.kind)") == ["p"]
    assert c.p.locator("#mail-r").count() == 0
    see(a, c)
    list_pilots(c)
    write_to(c, "id-Mar")
    c.ok("L.friends.of('id-Mar').offer==='in'")
    assert c.p.locator("#wirePrivate .pm-friend").count() == 1
    yes = c.p.locator('#wirePrivate .pm-friend [data-personal="acceptFriend"]')
    no = c.p.locator('#wirePrivate .pm-friend [data-personal="declineFriend"]')
    assert yes.count() == 1 and no.count() == 1
    # Aceptar o rechazar están **en el mensaje**; el menú del contacto ya no los
    # repite, para que no haya dos sitios donde responder.
    assert c.p.locator('#wirePrivate .pm-menu [data-personal="acceptFriend"]').count() == 0
    card_text = c.p.locator("#wirePrivate .pm-friend").inner_text()
    assert "Friendship request" in card_text, card_text  # Noa juega en inglés
    photo(c, "04-solicitud-en-el-hilo")
    yes.click()
    c.r("()=>B.chain")
    c.tick(4)
    c.ok("L.friends.of('id-Mar').friend===true")
    assert c.p.locator('#wirePrivate .pm-friend [data-personal="acceptFriend"]').count() == 0
    bus()
    a.ok("L.friends.of('id-Noa').friend===true")
    a.tick(3)
    # El hecho queda escrito en el hilo de los dos: propuesta y respuesta (el
    # orden lo pone el reloj del libro, no el orden de llegada).
    see(a, c)
    list_pilots(a)
    write_to(a, "id-Noa")
    assert sorted(
        a.r(
            "L.personal.box.view(U.person.key).history.filter(r=>r.e.op==='friend').map(r=>r.e.act)"
        )
    ) == ["ask", "yes"], a.r("L.personal.box.view(U.person.key).history.map(r=>[r.e.op,r.e.act])")
    assert a.p.locator("#wirePrivate .pm-friend").count() == 2

    # 5 · Cuota: sin almacenamiento confirmado no sale nada y el borrador se queda.
    # Se vuelve al hilo de Iria, que es donde quedó el borrador de la prueba.
    see(a, b)
    list_pilots(a)
    write_to(a, "id-Iria")
    a.r(
        '()=>{window.saveMail=B.db.save;B.db.save=()=>Promise.reject(Error("cuota de prueba"))}'
    )
    bad = "Borrador sólo de Mar"
    write(a, bad)
    a.ok('U.error==="private-storage"&&B.pending.size===0')
    assert a.p.locator("#wireCompose").input_value() == bad
    assert a.p.locator("#wireCompose").input_value() == bad
    a.r("()=>{B.db.save=saveMail}")
    group(a)
    assert a.p.locator("#wireCompose").input_value() == ""
    list_pilots(a)
    write_to(a, "id-Iria")
    assert a.p.locator("#wireCompose").input_value() == bad

    # 6 · Transporte caído: se conserva el mensaje exacto y el eco doble no duplica.
    a.r("qa.reject=true")
    late = "Pendiente: salida por la cubierta B."
    write(a, late)
    bus()
    a.ok("B.pending.size===1")
    queued = a.r("[...B.pending.values()][0].value.p")
    assert queued["type"] == WIRE and queued["body"]["op"] == "say"
    assert a.r('qa.failed.some(p=>p.id==="' + queued["id"] + '")')
    a.r("hideFlight()")
    a.p.reload()
    a.r(INIT)
    arrive(a, hist + hist)
    setup(a)
    a.ok("B.pending.size===1")
    assert a.r("[...B.pending.values()][0].value.p") == queued
    bus()
    a.ok("!B.pending.size")
    see(a, b)
    list_pilots(a)
    write_to(a, "id-Iria")
    assert a.p.locator("#wirePrivate article").count() == 3

    # 7 · Segunda pareja: lo de Noa no se mezcla con lo de Iria.
    see(c, a)
    list_pilots(c)
    c.tick(3)
    if "id-Mar" not in c.r("rows()"):
        a.r("L.radio.last=-Infinity;L.radio.tickScene(s)")
        hear(c, frames(a))
        c.tick(3)
        list_pilots(c)
    write_to(c, "id-Mar")
    mark = "Sólo para Noa: hangar cuatro."
    write(c, mark)
    bus()
    see(a, c)
    list_pilots(a)
    write_to(a, "id-Noa")
    assert mark in a.p.locator("#wirePrivate").inner_text()
    assert first not in a.p.locator("#wirePrivate").inner_text()
    assert mark not in b.p.locator("#wirePrivate").inner_text()
    see(b, a)
    list_pilots(b)
    write_to(b, "id-Mar")
    assert mark not in b.p.locator("#wirePrivate").inner_text()

    # 8 · Cerrar el hilo no borra el historial: se sigue leyendo entero.
    see(a, b)
    list_pilots(a)
    write_to(a, "id-Iria")
    act(a, "end-active")
    act(a, "confirm")
    bus()
    # Cerrar no bloquea el cuadro: escribir otra vez abre hilo nuevo sin pedir nada.
    a.ok("U.person.sid===''&&!U.area.hidden")
    assert a.p.locator("#wirePrivate article").count() == 3
    b.ok("B.view(U.person.key).history.length===3")
    list_pilots(a)
    write_to(a, "id-Iria")
    assert a.p.locator("#wirePrivate article").count() == 3
    reopened = "Hilo nuevo, mismo historial."
    write(a, reopened)
    quiet += bus()
    assert reopened in b.p.locator("#wirePrivate").inner_text()

    # 9 · Bloquear: no entra nada más y el historial sigue a la vista.
    see(b, a)
    list_pilots(b)
    write_to(b, "id-Mar")
    act(b, "block")
    act(b, "confirm")
    b.ok('B.blocked.has("id-Mar")&&U.area.hidden')
    assert b.p.locator("#wirePrivate article").count() == 4
    see(a, b)
    list_pilots(a)
    write_to(a, "id-Iria")
    blocked_msg = "Esto no debe llegar."
    write(a, blocked_msg)
    bus()
    b.ok("!B.view(U.person.key).history.some(r=>r.e.text==='Esto no debe llegar.')")
    # Desbloquear se hace desde la ficha del piloto en la misma lista.
    list_pilots(b)
    b.r("document.querySelector('#activeDesk button.ad-row').click()")
    b.tick(2)
    b.r("document.querySelector('#activeDesk [data-active=\"unblock\"]').click()")
    b.r("()=>B.chain")
    b.tick(3)
    b.ok('!B.blocked.has("id-Mar")')
    b.p.locator('#activeDesk [data-active="close"]').click()
    b.tick(3)
    flight_back(b)

    # 10 · Nadie más recibe esos textos, ni como nota ni en el grupo.
    for q in allq:
        wire = q.r("full")
        for whole, desc in wire:
            if whole["payload"]["type"] == WIRE:
                assert set(whole) == {"payload"} and desc == ""
        # 1.6.5 · Va en claro: el texto **sí** está en el mensaje del mensajero,
        # y sólo dentro de él. Lo que no puede es salir por otro canal ni como
        # nota, nombre o descripción.
        for whole, desc in wire:
            if whole["payload"]["type"] != WIRE:
                assert not any(
                    t in json.dumps([whole, desc], ensure_ascii=False)
                    for t in (first, second, mark, reopened)
                )
            assert desc == ""
    assert [q.r(SOLO) for q in allq] == originals
    for q in allq:
        q.ctx.close()

    # 11 · Sin IndexedDB el buzón se declara cerrado y Grupo sigue disponible.
    q = pilot(root, raw, chromium, "touch", "Sin almacén", False, errors)
    q.r(
        "f=>{Object.defineProperty(window,f,{value:undefined,configurable:true})}",
        "indexedDB",
    )
    arrive(q, [o])
    q.r("()=>{window.B=L.personal.box;window.U=L.chatDesk}")
    q.r("()=>B.chain")
    q.ok('B.state==="off"')
    home(q)
    assert not q.p.locator('[data-personal="peer"]').count()
    group(q)
    write(q, "Prueba explícita del canal grupal")
    q.tick(4)
    packets = outgoing(q)
    assert any(p["type"] == "voyager.group-chat.v1" for p in packets) and all(
        p["type"] not in [WIRE, CARD] for p in packets
    )
    q.ctx.close()
    print(
        "Sin almacén: el buzón se declara cerrado y Grupo sigue usable sin mensajes privados.",
        flush=True,
    )
    print(
        "Tres perfiles del XDC: «Escribir» desde la lista de la pausa abre el hilo sin permiso ni código, "
        "el primer mensaje llega, el aviso de que no va cifrado está a la vista, el historial sobrevive al "
        "cierre, bloquear corta la entrada sin borrar nada y ninguna pareja ve lo de la otra. "
        "Cuota y transporte caídos dejan el borrador intacto y el eco doble no duplica.",
        flush=True,
    )


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument("--shots", type=Path)
    args = p.parse_args()
    errors = []
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with ZipFile(args.xdc) as z:
        raw = z.read("index.html")
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        a = pw.chromium.launch()
        b = pw.webkit.launch()
        print(
            a.version,
            b.version,
            hashlib.sha256(args.xdc.read_bytes()).hexdigest(),
            flush=True,
        )
        try:
            test(Path(t), raw, a, b, args.shots, errors)
        finally:
            a.close()
            b.close()
            print("Errores de página/red:", errors, flush=True)
    assert not errors, errors


if __name__ == "__main__":
    main()
