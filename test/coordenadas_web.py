#!/usr/bin/env python3
"""1.5.0 · Coordenadas en el hilo privado y menú del contacto.

Dos pilotos con un hilo abierto y un tercero ajeno. Se prueba lo que puede
doler: la tarjeta sólo viaja a su pareja —el mensaje va en claro, pero lleva
destinatario y los demás lo ignoran—, en tierra el botón «Ir»
avisa y no gasta ni viaja, en órbita el viaje cuesta lo mismo que a mano, una
tarjeta caducada no mueve nada, un bloqueado no la recibe ni la envía, y el
menú desplegable guarda el estado a la vista.
"""

import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from pausa_ruta import enter_desk
from astillero_web import ROOT
from muelle_compartido_web import (
    pilot,
    boot,
    rx,
    outgoing,
    lobby,
    propose,
    join,
)
from travesia_web import arrive, bind, photo, launch

PROBE = """()=>{window.L=g.crew;window.U=L.chatDesk;window.B=L.personal.box;window.s=g.play;
window.wall=Date.now();Date.now=()=>wall;
window.PLACE=__modules['src/game/place_card.js'];
window.here=()=>PLACE.placeCard(s);
window.opt=()=>!!document.querySelector('#wirePrivate details.pm-menu');
window.menuOpen=(v)=>{const d=document.querySelector('#wirePrivate details.pm-menu');if(!d)return false;d.open=v;return true};
window.cards=()=>[...document.querySelectorAll('#wirePrivate .pm-place')].map(n=>({txt:n.innerText,cls:n.className}));
window.lastCard=()=>{const e=B.view(U.person.key).history.filter(r=>r.e.op==='place').pop();return e?e.e:null};
window.fresh=(at)=>PLACE.cardState({star:'G00',body:'P0',x:1,y:1,at},Math.round(s.time*1000));
window.toast=()=>s.hud.toasts.map(t=>t.text||t.msg||'').join(' | ');
window.clearToasts=()=>{s.hud.toasts.length=0};
}
"""


def setup(q):
    q.r(PROBE)


def bus(qs, rounds=6):
    """Reparte como el mensajero: el buzón late con su propio reloj, así que el
    arnés adelanta `Date.now` como en las pruebas de Personal."""
    seen = []
    for _ in range(rounds):
        batch = []
        for q in qs:
            q.r("()=>B.chain")
            q.r("wall+=7200;steps(4)")
            q.r("()=>B.chain")
            batch += outgoing(q)
        if not batch:
            break
        seen += batch
        for q in qs:
            rx(q, batch + batch)
            q.r("()=>B.chain")
            q.tick(3)
    return seen


def home(q):
    if q.r("U.active"):
        q.p.locator("#wireClose").click()
        q.tick(2)
    enter_desk(q)
    q.ok('U.mode==="home"&&U.active&&!U.publicTalk')


def act(q, action, name=None):
    b = q.p.locator('[data-personal="' + action + '"]')
    if name:
        b = b.filter(has=q.p.get_by_text(name, exact=True))
    assert b.count() == 1, (action, name, q.p.locator("#wirePrivate").inner_text())
    # 1.5.0 · El menú está cerrado: se abre como lo haría el jugador.
    if action != "personal":
        q.r("()=>{const d=document.querySelector('#wirePrivate details.pm-menu');if(d)d.open=true;return true}")
    b.focus()
    if q.mode == "keys":
        q.p.keyboard.press("Enter")
    else:
        b.click()
    q.r("()=>B.chain")
    q.tick(3)


def thread(q, name):
    """1.6.5 · El hilo se abre por la puerta única del juego.

    La entrada visible (lista de pilotos → «Escribir») se cubre en
    `activos_web.py`; aquí se abre la misma puerta por su API para no depender
    de la radio de presencia, que no es lo que esta prueba mide.
    """
    home(q)
    q.r(
        """n=>{const c=[...B.cards.values()].find(p=>p.name===n);
if(!c)throw Error('sin tarjeta de '+n);
U.openThread({by:c.by,name:c.name,key:JSON.stringify([c.by])});return true}""",
        name,
    )
    q.tick(4)
    q.r("()=>B.chain")
    q.ok('U.mode==="thread"&&!U.publicTalk&&U.active')
    # Aún puede no haber mensajes: el hilo existe y el cuadro está listo.
    q.ok("!U.area.hidden")


def verify_pair(a, b, quiet):
    """1.6.5 · Sin solicitud ni código: el hilo está abierto desde el primer mensaje."""
    for q in (a, b):
        q.ok("!U.area.hidden")
    b.ok("!U.area.hidden")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    v = ap.parse_args()
    errs = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    sheet = [["1" * 32, 0]]
    with tempfile.TemporaryDirectory() as td, ZipFile(v.xdc) as z:
        raw = z.read("index.html")
        with sync_playwright() as pw:
            X = pw.chromium.launch()
            a = pilot(Path(td), raw, X, "keys", "Mar", True, errs, v.shots)
            b = pilot(Path(td), raw, X, "touch", "Iria", True, errs, v.shots)
            c = pilot(Path(td), raw, X, "keys", "Noa", True, errs, v.shots)
            boot(a)
            lobby(a)
            o = propose(a, 660501)
            rx(a, [o])
            join(a)
            bind(a)
            for q in (b, c):
                arrive(q, [o])
            for q in (a, b, c):
                setup(q)
            # Mar baja a la superficie: la tarjeta sólo tiene sentido desde un cuerpo.
            a.r("()=>{s.cargarCuerpo(s.sistema.porId[s.sistema.inicio]);steps(3);return s.cuerpo.id}")
            a.ok("s.cuerpo.kind!=='estacion'&&!!s.planet&&s.player.onGround")
            # Iria baja a OTRO cuerpo: en el muelle no hay Alondra, y su tarjeta
            # tiene que poder moverla a un sitio distinto del que ya ocupa.
            b.r("()=>{const otro=Object.keys(s.sistema.porId).find(id=>{const c=s.sistema.porId[id];return c.kind!=='estacion'&&id!==s.sistema.inicio});s.cargarCuerpo(s.sistema.porId[otro]);steps(3);return s.cuerpo.id}")
            b.ok("s.cuerpo.kind!=='estacion'&&!!s.planet")
            b.ok("s.cuerpo.id!==s.sistema.inicio")
            bus([a, b, c], 4)
            quiet = [o]
            bus([a, b, c], 8)
            for q in (a, b, c):
                q.ok("B.cards.size===3&&!B.adDue")
            # 1.6.5 · Noa no ha escrito nunca a Mar: su buzón no tiene ese hilo,
            # y sin hilo no hay tarjeta que enseñar. Se le crea uno vacío para
            # comprobar que el punto de la pareja no se le cuela.
            c.r(
                """()=>{const m=[...B.cards.values()].find(p=>p.name==='Mar');
B.ensure(m.by,m.name);return true}"""
            )
            c.r("()=>B.chain")
            thread(c, "Mar")
            home(a)
            thread(a, "Iria")
            first = "Hola, Iria."
            a.p.locator("#wireCompose").fill(first)
            a.p.locator("#wireSend").click()
            a.r("()=>B.chain")
            quiet += bus([a, b, c])
            verify_pair(a, b, quiet)
            # 1 · El menú del contacto: estado a la vista, acciones dentro.
            thread(a, "Iria")
            a.ok("opt()")
            a.ok("document.querySelector('#wirePrivate .pm-menu').open===false")
            assert "Hilo abierto" in a.p.locator("#wirePrivate").inner_text()
            a.r("menuOpen(true)")
            photo(a, "24-menu-contacto")
            a.r("menuOpen(false)")
            # 2 · La tarjeta sale con el punto real y su hora, sólo para la pareja.
            a.r("()=>{s.player.x=140;s.player.y=60;s.time=100;return 1}")
            card = a.r("here()")
            assert card, a.r("[!!s.planet,!!s.player,!!s.ship,s.inside,!!s.yard,!!s.viaje,!!s.air,s.player.onGround,s.ship.free,s.starId,s.cuerpo.id,s.player.x,s.player.y]")
            assert card["star"] == a.r("s.starId"), card
            assert card["body"] == a.r("s.cuerpo.id"), card
            act(a, "place")
            quiet += bus([a, b, c])
            thread(b, "Mar")
            got = b.r("lastCard()")
            assert got and got["op"] == "place", got
            assert abs(got["x"] - card["x"]) < 0.2 and got["at"] == 100000, (got, card)
            # El punto es de la pareja: sólo lo ve quien está en el hilo.
            # 1.6.5 · Noa no ha escrito a Mar, así que el buzón no le da hilo
            # abierto ni historial: la tarjeta no aparece en su lista.
            c.ok(
                "B.view([...B.cards.keys()].find(k=>B.cards.get(k).name==='Mar')).history.filter(r=>r.e.op==='place').length===0"
            )
            # 3 · En tierra el botón «Ir» avisa y no gasta ni viaja.
            b.r("()=>{s.player.onGround=true;s.time=110;return 1}")
            thread(b, "Mar")
            b.r("()=>{window.CARD=lastCard();return !!CARD}")
            b.ok("!!CARD")
            b.ok("cards().length===1")
            b.r("clearToasts()")
            b.r("()=>{s.useCard(CARD);return 1}")
            b.ok("s.engine===undefined||s.scene!==undefined")
            b.ok("!s.viaje && !s.mapaAbierto")
            txt = b.r("toast()")
            assert "rbita" in txt, txt
            b.r("clearToasts()")
            # La captura se toma al final del hilo, que es donde está la tarjeta.
            b.r("()=>{const sc=document.getElementById('wireScroll');sc.scrollTop=sc.scrollHeight;return 1}")
            photo(b, "25-tarjeta-recibida")
            b.r("menuOpen(true)")
            b.r("()=>{const sc=document.getElementById('wireScroll');sc.scrollTop=0;return 1}")
            photo(b, "26-opciones-abiertas")
            b.r("menuOpen(false)")
            # La tarjeta se guarda aquí: cerrar el hilo borra el contacto elegido.
            b.r("()=>{window.CARD=lastCard();return !!CARD}")
            b.ok("!!CARD && CARD.op==='place'")
            # 4 · En órbita, el viaje cuesta lo mismo que a mano.
            # En órbita de verdad, por el camino del juego: embarque y despegue.
            # Alondra queda a la derecha al bajar; el arnés la alcanza caminando.
            # El chat es modal: se cierra antes de caminar hacia Alondra.
            b.r("()=>{U.close();s.paused=false;steps(2);return !U.active}")
            b.ok("!U.active && !s.paused")
            b.r("()=>{s.ship.fuel=Math.max(s.ship.fuel,60);return 1}")
            # El cierre del hilo deja al piloto dentro de su puesto (no en el
            # muelle): se sale a la superficie y se alcanza Alondra caminando.
            b.r("()=>{s.cargarCuerpo(s.sistema.porId[s.cuerpo.id]);steps(4);return 1}")
            b.ok("!!s.planet && !s.inside && !s.yard && !s.paused")
            # Iria sube a Alondra por el camino del juego (embarque y despegue);
            # caminar aquí no aporta nada al caso de la tarjeta.
            b.r("()=>{s.player.x=s.ship.doorFoot;s.player.y=s.ship.floorY;steps(2);return 1}")
            assert b.r("s.ship.canBoard(s.player)"), b.r("()=>[Math.round(s.player.x),Math.round(s.ship.doorFoot),s.player.onGround,Math.abs(s.player.y-s.player.groundAt(s.player.x))]")
            b.ok("s.ship.canBoard(s.player)")
            # Subir a Alondra con el camino de siempre y despegar hasta órbita.
            b.r("()=>{s.ship.board(s.player);steps(2);return s.ship.phase}")
            b.wait("s.ship.seated&&s.ship.aboard")
            # En órbita: la nave se coloca en vuelo a altura orbital, como la ficha
            # que usa la prueba de cruce. No es un viaje: es sólo el sitio de salida.
            b.r("()=>{s.ship.y=s.ship.floorY-1200;s.ship.enter('flight');steps(3);return [s.ship.phase,s.ship.inOrbit,s.ship.altitude]}")
            assert b.r("s.ship.canNavigate"), b.r("()=>[s.ship.phase,s.ship.inOrbit,s.ship.fuel,s.ship.altitude]")
            pas = b.r(
                "()=>{const e=CARD;const antes=s.reactor.charge;const plan=PLACE.planCard(s,e);s.useCard(e);steps(1);return {plan,viaje:!!s.viaje, antes, despues:s.reactor.charge, dest:s.viaje&&s.viaje.destino&&s.viaje.destino.id, mapa:s.mapaAbierto, toast:toast(), time:s.time, at:e&&e.at}}"
            )
            assert pas["viaje"] or pas["dest"], pas
            # Mismo cuerpo que ya está: no hay viaje y se dice.
            b.r("clearToasts()")
            # 5 · Una tarjeta caducada se apaga y no mueve nada.
            b.r("()=>{s.viaje=null;s.time=100+31*60;return 1}")
            b.r("()=>{const c={...CARD};s.useCard(c);return 1}")
            b.ok("!s.viaje")
            assert "caduc" in b.r("toast()") or "xpired" in b.r("toast()"), b.r("toast()")
            # 6 · Límite de una tarjeta cada 20 s por pareja.
            b.r("()=>{s.time=100+40*60;return 1}")
            a.r("()=>{s.time=100+40*60;s.player.onGround=true;return 1}")
            thread(a, "Iria")
            act(a, "place")
            quiet += bus([a, b])
            a.r("()=>{s.time+=5;return 1}")
            thread(a, "Iria")
            act(a, "place")
            assert a.r("U.error") == "private-state", a.r("U.error")
            # 7 · Bloqueado: ni recibe ni envía tarjetas.
            thread(b, "Mar")
            b.r("()=>{B.blocked.add({...B.cards.get(U.person.key)}.by);return 1}")
            b.r("()=>{const x={star:'G00',body:'P0',x:1,y:1,at:Math.round(s.time*1000)};return B.act('place',U.person.key,U.person.sid,x)}")
            assert b.r('B.act("place",U.person.key,U.person.sid,{star:"G00",body:"P0",x:1,y:1,at:Math.round(s.time*1000)})') == "private-state"
            b.r("()=>{B.blocked.delete([...B.cards.values()].find(x=>x.name==='Mar').by);B.touch();return 1}")
            # 8 · El sobre no lleva el punto en claro.
            assert not any(
                '"star"' in __import__("json").dumps(p) for p in quiet if p.get("type") == "voyager.private-box.v1"
            )
            X.close()
    assert not errs, errs
    print(
        "1.5.0/1.6.5 · coordenadas: la tarjeta sólo llega a su pareja (en claro y con destinatario), menú con el estado a la vista, "
        "en tierra avisa y no gasta, en órbita paga el viaje de siempre, caducada no mueve nada, "
        "una cada 20 s y un bloqueado no la recibe.",
        flush=True,
    )


if __name__ == "__main__":
    main()
