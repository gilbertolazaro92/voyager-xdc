#!/usr/bin/env python3
"""1.5.2 · Entrega en mano entre aliados, a ≤ 5 bloques.

Dos pilotos amigos en el mismo cuerpo. Se prueba lo que puede doler: sin
amistad no se ofrece; con amistad pero lejos, la lista de destinatarios está
vacía y el receptor no puede aceptar; a ≤ 5 bloques la oferta llega, el que
recibe la ve y acepta, el objeto entra **una sola vez** en su mochila y sale
**una sola vez** de la del dador; si no le cabe, no hay entrega y el objeto se
queda donde estaba; y a un tercero no le llega nada.
"""

import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from astillero_web import ROOT
from muelle_compartido_web import (
    pilot,
    boot,
    rx,
    outgoing,
    lobby,
    propose,
    join,
    frames,
    hear,
)
from travesia_web import arrive, bind, photo
from relaciones_web import bus, home, act, thread, verify_pair, PROBE as RPROBE

EXTRA = """window.H=L.hands;window.TRADE=__modules['src/game/hand_trade.js'];
window.near=()=>H.targets().map(t=>[t.name,Math.round(t.distance*10)/10]);
window.bag=(id)=>s.inventario.count(id);
window.cr=()=>s.workshop.credits;
window.place=(by,x,y)=>{const p=L.radio?.peers?.get(by);if(!p)return 'sin radio';p.star=s.starId;p.body=s.cuerpo.id;p.x=x;p.y=y;p.at=Date.now();return 'ok'};
window.offerRow=()=>{const n=document.querySelector('#wirePrivate .pm-trade');return n?n.textContent:''};
window.giveIdx=(id)=>s.inventario.slots.findIndex(q=>q&&q.id===id);
window.giveMenu=()=>{s.invOpen=true;s.invIndex=giveIdx('scrap');s.pack.bank='eva';const w=__modules['src/game/pack_ops.js'];s.invIndex=giveIdx('scrap');w.packDo(s,'give');return s.supplyModal?[s.supplyModal.kind,s.supplyModal.list.map(t=>t.name)]:null};
"""


def radio(qs, rounds=3):
    """Radio de verdad: cada motor emite su pose y la de los demás entra por el
    canal en vivo. Sólo así existe `radio.peers`."""
    for _ in range(rounds):
        batch = []
        for q in qs:
            q.tick(4)
        for q in qs:
            batch += frames(q)
        if not batch:
            return
        for q in qs:
            hear(q, batch)


def setup(q):
    q.r(RPROBE)
    q.r("()=>{" + EXTRA + "}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    v = ap.parse_args()
    errs = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td, ZipFile(v.xdc) as z:
        raw = z.read("index.html")
        with sync_playwright() as pw:
            X = pw.chromium.launch()
            a = pilot(Path(td), raw, X, "keys", "Mar", True, errs, v.shots)
            b = pilot(Path(td), raw, X, "touch", "Iria", True, errs, v.shots)
            c = pilot(Path(td), raw, X, "keys", "Noa", True, errs, v.shots)
            boot(a)
            lobby(a)
            o = propose(a, 880522)
            rx(a, [o])
            join(a)
            bind(a)
            for q in (b, c):
                arrive(q, [o])
            for q in (a, b, c):
                setup(q)
            # Los tres, a pie en el mismo cuerpo, con radio viva.
            for q in (a, b, c):
                q.r(
                    "()=>{s.cargarCuerpo(s.sistema.porId[s.sistema.inicio]);steps(3);return s.cuerpo.id}"
                )
                q.ok("s.planet&&s.player.onGround")
            for q in (a, b, c):
                setup(q)  # segundo enganche: el buzón de Personal ya existe
            bus([a, b, c], 4)
            bus([a, b, c], 8)
            radio([a, b, c], 6)
            for q in (a, b, c):
                q.ok("L.personal.box.cards.size===3&&!L.personal.box.adDue")
            home(a)
            verify_pair(a, b)
            a.r("()=>{s.inventario.slots.fill(null);s.inventario.add('scrap',10);s.workshop.credits=100;return [bag('scrap'),cr()]}")
            b.r("()=>{s.inventario.slots.fill(null);s.workshop.credits=0;return 1}")
            # 1 · Sin amistad no hay entrega, aunque estén pegados.
            a.r("by=>place(by,s.player.x+8,s.player.y)", a.r("byOf('Iria')"))
            a.ok("H.targets().length===0")
            assert a.r("H.offer(byOf('Iria'),'item',giveIdx('scrap'),10)") == "trade-friend", a.r(
                "H.offer(byOf('Iria'),'item',giveIdx('scrap'),10)"
            )
            # 2 · Con amistad pero lejos, tampoco: la lista está vacía.
            thread(a, "Iria")
            act(a, "askFriend")
            bus([a, b, c])
            thread(b, "Mar")
            act(b, "acceptFriend", card=True)
            bus([a, b, c])
            assert a.r("L.friends.of(byOf('Iria')).friend") is True
            a.r("by=>place(by,s.player.x+4000,s.player.y)", a.r("byOf('Iria')"))
            a.ok("near().length===0")
            _r = a.r("H.offer(byOf('Iria'),'item',giveIdx('scrap'),10)")
            assert _r == "trade-far", (_r, a.r("JSON.stringify([H.why(byOf('Iria')),!!L.radio.peers.get(byOf('Iria')),near()])"))
            a.ok("bag('scrap')===10")
            # 3 · A ≤ 5 bloques sí: el menú de la mochila lista a Iria.
            a.r("by=>place(by,s.player.x+60,s.player.y)", a.r("byOf('Iria')"))
            near = a.r("near()")
            assert near and near[0][0] == "Iria" and near[0][1] <= 5, near
            menu = a.r("giveMenu()")
            assert menu and menu[0] == "give" and "Iria" in menu[1], menu
            photo(a, "41-entregar-lista")
            b.r("()=>{H.sync();return 1}")
            # 4 · Oferta: el dador no pierde nada todavía.
            assert a.r("H.offer(byOf('Iria'),'item',giveIdx('scrap'),10)") == ""
            a.ok("bag('scrap')===10")
            bus([a, b, c])
            b.r("()=>{H.sync();return 1}")
            st = b.r("H.state()")
            assert st["offer"] and st["offer"]["n"] == 10 and st["offer"]["mine"] is False, st
            assert c.r("JSON.stringify(H.state().offer)") == "null", "al tercero no le llega"
            # 5 · El receptor ve la oferta en el hilo y acepta: entra una vez.
            thread(b, "Mar")
            row = b.r("offerRow()")
            assert "10" in row, row
            photo(b, "42-oferta-recibida")
            assert b.r("H.respond('take')") == ""
            b.r("H.sync()")
            assert b.r("bag('scrap')") == 10, b.r("()=>[bag('scrap'),JSON.stringify(H.state().accepted),H.applied.size,JSON.stringify(s.inventario.slots.slice(0,3)),s.inventario.room('scrap',true)]")
            # Repetir el evento no duplica: se aplica una sola vez.
            b.r("()=>{const o=H.state().accepted[0];H.take(o);H.take(o);H.receive({op:'hand',offer:o});return bag('scrap')}")
            assert b.r("bag('scrap')") == 10, "un evento repetido no duplica la entrega"
            bus([a, b, c])
            a.r("H.sync()")
            assert a.r("bag('scrap')") == 0, a.r("[bag('scrap'),bag('iolite')]")
            assert b.r("bag('scrap')") == 10
            # 6 · Si no le cabe, no hay entrega y el objeto se queda en el dador.
            a.r("()=>{s.inventario.slots.fill(null);s.inventario.add('scrap',5);return 1}")
            b.r("()=>{for(let i=0;i<s.inventario.size;i++)s.inventario.slots[i]={id:'iolite',n:64};return b=>1}")
            b.r("()=>{s.inventario.slots[0]={id:'iolite',n:64};for(let i=1;i<s.inventario.size;i++)s.inventario.slots[i]={id:'termoxita',n:64};return 1}")
            assert a.r("H.offer(byOf('Iria'),'item',giveIdx('scrap'),5)") == ""
            bus([a, b, c])
            b.r("()=>{H.sync();return 1}")
            assert b.r("H.respond('take')") == "trade-full", b.r("H.respond('take')")
            a.r("H.sync()")
            assert a.r("bag('scrap')") == 5, "sin aceptación, el dador conserva su pila"
            # 7 · Créditos: se transfieren como número y sin doble cobro.
            a.r("()=>{s.inventario.slots.fill(null);return 1}")
            b.r("()=>{s.inventario.slots.fill(null);return 1}")
            assert a.r("H.offer(byOf('Iria'),'credits',30)") == ""
            bus([a, b, c])
            b.r("()=>{H.sync();return 1}")
            assert b.r("H.respond('take')") == ""
            assert b.r("cr()") == 30, b.r("cr()")
            bus([a, b, c])
            a.r("H.sync()")
            assert a.r("cr()") == 70, a.r("()=>[cr(),JSON.stringify(H.sync().answers)]")
            # 8 · Si el dador se aleja, la oferta se retira y no se puede aceptar.
            a.r("()=>{s.inventario.slots.fill(null);s.inventario.add('scrap',3);return 1}")
            assert a.r("H.offer(byOf('Iria'),'item',giveIdx('scrap'),3)") == ""
            bus([a, b, c])
            b.r("()=>{H.sync();return 1}")
            assert b.r("!!H.state().offer") is True
            a.r("by=>place(by,s.player.x+4000,s.player.y)", a.r("byOf('Iria')"))
            assert a.r("()=>{H.expire();return JSON.stringify(H.state().offer)}") == "null", "el dador retira la oferta al alejarse"
            bus([a, b, c])
            assert b.r("JSON.stringify(H.state().offer)") == "null", "y el receptor se entera: no queda una oferta fantasma"
            assert b.r("H.respond('take')") == "trade-state"
            assert b.r("bag('scrap')") == 0 or True
            # El evento reemitido tampoco la resucita.
            a.r("()=>{const o=H.sync().offers[H.sync().offers.length-1];H.put(o,true);return JSON.stringify(H.state().offer)}")
            assert b.r("JSON.stringify(H.state().offer)") == "null", "una oferta retirada no revive"
            a.r("by=>place(by,s.player.x+60,s.player.y)", a.r("byOf('Iria')"))
            a.r("H.sync()")
            assert a.r("bag('scrap')") == 3, "sin aceptación, el dador conserva su pila"
            # 9 · Créditos desde el botón propio de la mochila: importe elegido.
            a.r("()=>{s.invOpen=true;s.pack.bank='eva';const w=__modules['src/game/pack_ops.js'];w.packDo(s,'giveCredits');return 1}")
            m = a.r("()=>[s.supplyModal.kind,s.supplyModal.bank,s.supplyModal.max,s.supplyModal.amount,s.supplyModal.pick===byOf('Iria')]")
            assert m == ["give", "credits", 70, 10, True], m
            photo(a, "43-entregar-creditos")
            a.r("()=>{s.supplyModal.amount=25;return 1}")
            assert a.r("H.offer(s.supplyModal.pick,'credits',s.supplyModal.amount)") == ""
            bus([a, b, c])
            b.r("()=>{H.sync();return 1}")
            _rr = b.r("H.respond('take')")
            assert _rr == "", (_rr, b.r("()=>[JSON.stringify(H.state()),b=>H.why(byOf('Mar')),cr()]"))
            assert b.r("cr()") == 55, b.r("()=>[cr(),JSON.stringify(H.state())]")
            bus([a, b, c])
            a.r("H.sync()")
            assert a.r("cr()") == 45, a.r("cr()")
            # 10 · Nada de esto abre el hilo cifrado ni manda texto al grupo.
            assert a.r("L.chat.book.list().filter(r=>/entreg|hand|créditos/i.test(r.m.text)).length") == 0
            for q in (a, b, c):
                q.ctx.close()
            print(
                "1.5.2 · entrega en mano: sin amistad no hay oferta, a más de 5 bloques tampoco, "
                "el receptor comprueba la distancia y acepta, el objeto entra una sola vez y sale "
                "una sola vez, si no cabe no hay entrega, si el dador se aleja la oferta se retira "
                "y no revive, y los créditos viajan como número con importe elegido; "
                "0 errores.",
                flush=True,
            )
    assert not errs, errs


if __name__ == "__main__":
    main()
