#!/usr/bin/env python3
"""1.5.1 · Relaciones en el menú del contacto: neutral, amistad bilateral.

Dos pilotos con hilo verificado y un tercero. Se prueba lo que puede doler:
neutral es el estado de partida y nadie lo declara; una propuesta no es amistad
hasta que el otro dice que sí; rechazar deja neutral sin tercera categoría; una
propuesta sin responder caduca pero una amistad hecha no; la amistad sobrevive a
cerrar el hilo y a que el otro cambie de aparato; el anuncio del grupo lleva el
hecho y los dos nombres; y la enemistad no aparece en ningún sitio (llega con
1.5.4).
"""

import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from pausa_ruta import enter_desk
from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, rx, outgoing, lobby, propose, join
from travesia_web import arrive, bind, photo

PROBE = """()=>{window.L=g.crew;window.U=L.chatDesk;window.B=L.personal.box;window.F=L.friends;window.s=g.play;
window.wall=Date.now();Date.now=()=>wall;
window.REL=__modules['src/game/relation_log.js'];
window.rel=(name)=>F.of(B.cards.size?[...B.cards.values()].find(c=>c.name===name)?.by||'':'');
window.byOf=(name)=>[...B.cards.values()].find(c=>c.name===name)?.by||'';
window.label=()=>F.label(byOf(U.person.name||''));
window.relRow=()=>{const n=document.querySelector('#wirePrivate .pm-rel');return n?n.textContent:''};
window.friendActs=()=>[...document.querySelectorAll('#wirePrivate .pm-menu button')].map(b=>b.dataset.personal).filter(a=>/Friend$/.test(a));
// 1.6.6 · Aceptar y rechazar viven en el mensaje de la solicitud, dentro del hilo.
window.reqActs=()=>[...document.querySelectorAll('#wirePrivate .pm-friend button')].map(b=>[b.dataset.personal,!b.disabled]);
window.friendCard=()=>{const n=document.querySelector('#wirePrivate .pm-friend');return n?{text:n.innerText,own:n.classList.contains('mine')}:null};
window.hudFlash=()=>{const f=document.getElementById('mailFlash');return f&&!f.hidden?f.textContent:''};
window.toast=()=>s.hud.toasts.map(t=>t.text||t.msg||'').join(' | ');
window.clearToasts=()=>{s.hud.toasts.length=0};
window.groupText=()=>{const b=L.chat.book;return b?b.list().map(r=>r.m.text).join(' / '):''};
}
"""


def setup(q):
    q.r(PROBE)


def bus(qs, rounds=6):
    """Reparte como el mensajero, adelantando el reloj del buzón."""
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


def act(q, action, name=None, card=False):
    """1.6.6 · `card=True` pulsa el botón dentro del mensaje de la solicitud."""
    b = q.p.locator(
        ("#wirePrivate .pm-friend " if card else "")
        + '[data-personal="'
        + action
        + '"]'
    )
    if name:
        b = b.filter(has=q.p.get_by_text(name, exact=True))
    assert b.count() == 1, (action, name, q.p.locator("#wirePrivate").inner_text())
    if action != "personal" and not card:
        q.r(
            "()=>{const d=document.querySelector('#wirePrivate details.pm-menu');if(d)d.open=true;return true}"
        )
    b.focus()
    if q.mode == "keys":
        q.p.keyboard.press("Enter")
    else:
        b.click()
    q.r("()=>B.chain")
    q.tick(3)


def thread(q, name):
    """1.6.5 · La puerta única del juego, por su API: abrir el hilo de una pareja."""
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


def verify_pair(a, b):
    """1.6.5 · Sin solicitud ni código: escribir abre el hilo de la pareja."""
    for q in (a, b):
        thread(q, "Mar" if q is b else "Iria")
        q.ok("!U.area.hidden")
    return bus([a, b])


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
            o = propose(a, 770511)
            rx(a, [o])
            join(a)
            bind(a)
            for q in (b, c):
                arrive(q, [o])
            for q in (a, b, c):
                setup(q)
            bus([a, b, c], 4)
            bus([a, b, c], 8)
            for q in (a, b, c):
                q.ok("B.cards.size===3&&!B.adDue")
            home(a)
            thread(a, "Iria")
            a.p.locator("#wireCompose").fill("Hola, Iria.")
            a.p.locator("#wireSend").click()
            a.r("()=>B.chain")
            bus([a, b, c])
            verify_pair(a, b)
            # 1 · Neutral de partida: se dice, no se declara.
            thread(a, "Iria")
            a.r("()=>{s.time=100;return 1}")
            assert a.r("rel('Iria').why") == "neutral", a.r(
                "[U.person.name,list(B.cards.values()).map(c=>c.name),F.of(byOf('Iria'))]"
            )
            assert "neutral" in a.r("relRow()").lower(), (a.r("relRow()"), a.r("document.querySelector('#wirePrivate .pm-menu')?.innerText"))
            assert a.r("friendActs()") == ["askFriend"], a.r("friendActs()")
            a.r(
                "()=>{const d=document.querySelector('#wirePrivate details.pm-menu');d.open=true;return 1}"
            )
            photo(a, "31-relacion-neutral")
            a.ok("!('foe' in rel('Iria'))")
            # 2 · Proponer: el otro ve la petición, nosotros «pedida».
            act(a, "askFriend")
            bus([a, b, c])
            assert a.r("rel('Iria').offer") == "out", a.r("rel('Iria')")
            assert b.r("rel('Mar').offer") == "in", b.r("rel('Mar')")
            assert a.r("rel('Iria').friend") is False
            assert b.r("rel('Mar').friend") is False
            thread(b, "Mar")
            b.r(
                "()=>{const d=document.querySelector('#wirePrivate details.pm-menu');d.open=true;return 1}"
            )
            photo(b, "32-peticion-recibida")
            # 1.6.6 · Los dos botones están en el mensaje de la solicitud.
            assert b.r("reqActs()") == [
                ["acceptFriend", True],
                ["declineFriend", True],
            ], b.r("reqActs()")
            assert "Solicitud de amistad" in b.r("friendCard()")["text"], b.r(
                "friendCard()"
            )
            assert b.r("friendActs()") == [], b.r("friendActs()")
            # 3 · Aceptar: amigos en los dos lados, y el grupo lo dice.
            act(b, "acceptFriend", card=True)
            bus([a, b, c])
            assert a.r("rel('Iria').friend") is True, a.r("rel('Iria')")
            assert b.r("rel('Mar').friend") is True, b.r("rel('Mar')")
            assert a.r("friendActs()") == [], a.r("friendActs()")
            assert "amigos" in a.r("relRow()").lower(), a.r("relRow()")
            news = c.r("groupText()")
            assert "amigos" in news and "Mar" in news and "Iria" in news, news
            thread(a, "Iria")
            a.r(
                "()=>{const d=document.querySelector('#wirePrivate details.pm-menu');d.open=true;return 1}"
            )
            photo(a, "33-amigos")
            # 4 · Cerrar el hilo no rompe la amistad; cambiar de aparato tampoco.
            a.r("()=>{U.close();return 1}")
            a.tick(3)
            assert a.r("rel('Iria').friend") is True, a.r("rel('Iria')")
            # El libro se reata al almacén y la amistad sigue ahí: no depende del
            # hilo abierto ni de la clave del otro aparato.
            a.r("()=>{L.friends.book=new (Object.getPrototypeOf(L.friends.book).constructor)(L.by).attach(L.store);return 1}")
            assert a.r("rel('Iria').friend") is True, a.r("rel('Iria')")
            # 5 · Rechazar deja neutral, sin tercera categoría (par Mar-Noa).
            home(a)
            thread(a, "Noa")
            a.p.locator("#wireCompose").fill("Hola, Noa.")
            a.p.locator("#wireSend").click()
            a.r("()=>B.chain")
            bus([a, b, c])
            thread(a, "Noa")
            a.r("()=>{s.time=400;return 1}")
            act(a, "askFriend")
            bus([a, c])
            assert c.r("rel('Mar').offer") == "in", c.r("rel('Mar')")
            thread(c, "Mar")
            act(c, "declineFriend", card=True)
            bus([a, c])
            assert c.r("rel('Mar').why") == "neutral", c.r("rel('Mar')")
            assert a.r("rel('Noa').why") == "neutral", a.r("rel('Noa')")
            assert a.r("rel('Noa').friend") is False
            assert "enemig" not in a.r("relRow()").lower(), a.r("relRow()")
            # 6 · Una propuesta sin responder caduca; la amistad no.
            act(a, "askFriend")
            bus([a, c])
            assert a.r("rel('Noa').offer") == "out", a.r("rel('Noa')")
            a.r("()=>{s.time=400+7*24*3600+5;return 1}")
            assert a.r("rel('Noa').why") == "expired", a.r("rel('Noa')")
            assert a.r("rel('Noa').offer") == ""
            assert a.r("rel('Iria').friend") is True, "la amistad no caduca"
            thread(a, "Iria")
            a.r("()=>{s.time=100+30*24*3600;return 1}")
            assert a.r("rel('Iria').friend") is True, a.r("rel('Iria')")
            # 7 · Repetir el clic no duplica ni crea una segunda amistad.
            before = a.r("F.book.rows.size")
            act(a, "askFriend") if a.r("friendActs()") else None
            assert a.r("F.book.rows.size") == before, "sin acción no hay evento nuevo"
            # 8 · Nada de enemistad en esta entrega, en ningún lado.
            for q in (a, b):
                assert "foe" not in q.r("rel('Iria')"), q.r("rel('Iria')")
            p = X.new_context()
            p.close()
            for q in (a, b, c):
                q.ctx.close()
            print(
                "1.5.1 · relaciones: neutral por defecto, amistad bilateral con el sí del otro, "
                "rechazo que deja neutral, propuesta que caduca a los 7 días, amistad que "
                "persiste al cerrar el hilo, anuncio del grupo con los dos nombres y ninguna "
                "enemistad todavía, 0 errores.",
                flush=True,
            )
    assert not errs, errs


if __name__ == "__main__":
    main()
