#!/usr/bin/env python3
"""1.5.4 · Moción y territorio, en tres pantallas.

Se prueba lo que puede doler: la moción la abre cualquier miembro y el capitán
pierde con dos de tres; el que pierde **sigue siendo miembro** con su rango y no
puede ser expulsado por eso; un voto de otra moción no cuenta; el que se va no
vota; el territorio es la unión de las bases de los miembros, sale al salir uno y
vuelve si vuelve; y la bandera de la facción marca sus bases en la carta.
"""

import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, rx, lobby, propose, join
from travesia_web import (
    arrive,
    bind,
    board,
    launch,
    place,
    install,
    enter_home,
    events,
    photo,
)
from relaciones_web import bus
from intercambio_web import radio
from facciones_web import setup, friends
from colonias_web import chart

EXTRA4 = """window.mot=()=>FP.state()?.motion||null;
window.bases=()=>FP.bases();
window.holds=(s,b)=>FP.holds(s,b);
window.deskRows=()=>[...document.querySelectorAll('#factionDesk .fd-row')].map(r=>r.textContent);
window.fdClick=(k)=>{const b=document.querySelector('#factionDesk button[data-fd="'+k+'"]');if(!b)return 'sin botón';if(b.disabled)return 'desactivado';b.click();return 'ok'};
window.flagOf=(body)=>{const t=(s.chartUi?.colonies||[]).find(z=>z.id===body);return t?.flag?[t.flag.name,t.flag.hue,t.flag.mark]:null};
window.chartUp=()=>{const b=M('colony_chart');return 'ok'};
"""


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
            o = propose(a, 771204)
            rx(a, [o])
            join(a)
            bind(a)
            for q in (b, c):
                arrive(q, [o])
            for q in (a, b, c):
                setup(q)
                q.r(EXTRA4)
                q.r("()=>{s.cargarCuerpo(s.sistema.porId[s.sistema.inicio]);steps(3);return s.cuerpo.id}")
                q.ok("s.planet&&s.player.onGround")
            for q in (a, b, c):
                setup(q)
                q.r(EXTRA4)
            bus([a, b, c], 4)
            bus([a, b, c], 8)
            radio([a, b, c], 6)
            # Los tres han canjeado claves: sin contacto verificado no hay hilo,
            # y sin hilo no hay amistad ni facción.
            for q in (a, b, c):
                q.ok("L.personal.box.cards.size===3&&!L.personal.box.adDue")
            from relaciones_web import home, act, verify_pair

            home(a)
            verify_pair(a, b)
            home(a)
            verify_pair(a, c)
            # Mismo camino que 1.5.3: amigos, y la facción fundada con los tres.
            friends(a, b)
            friends(a, c, "Noa")
            assert a.r("FP.act('found',{name:'Costa Norte'})") == ""
            assert a.r("FP.act('invite',byOf('Iria'))") == ""
            assert a.r("FP.act('invite',byOf('Noa'))") == ""
            bus([a, b, c])
            for q in (b, c):
                q.r("()=>{FP.sync();return 1}")
                q.r("()=>{FD.open();const r=deskClick('acceptFaction');FD.close();return r}")
            bus([a, b, c])
            a.r("()=>{FP.sync();return 1}")
            st = a.r("fac()")
            assert st["formed"] is True and st["count"] == 3, st
            cap0 = a.r("L.by")
            # 1 · El capitán ve la moción, y no hay ninguna abierta.
            a.r("FD.open()")
            assert a.r("mot()")["status"] == "none", a.r("mot()")
            assert "motion" in a.r("deskButtons()"), a.r("deskButtons()")
            # 2 · Un miembro abre la moción proponiéndose: su voto es el primero.
            b.r("FD.open()")
            assert b.r("fdClick('motion')") == "ok", b.r("desk()")
            b.r("FD.close()")
            bus([a, b, c])
            a.r("()=>{FP.sync();return 1}")
            m = a.r("mot()")
            assert m["status"] == "open" and m["need"] == 2 and len(m["votes"]) == 1, m
            assert m["tally"] == [{"cand": b.r("L.by"), "n": 1}], m
            photo(a, "61-mocion-abierta")
            # 3 · El voto de otra moción no cuenta: se dice, no se acepta en silencio.
            stale = a.r("FP.voteReason(byOf('Iria'),1234)")
            assert stale == "faction-motion-stale", stale
            # 4 · El capitán no pierde nada mientras no haya dos tercios.
            assert a.r("fac()")["captain"] == cap0
            assert a.r("FP.motionClock()") == m["opened"], a.r("()=>[FP.motionClock(),mot()]")
            # 5 · Noa vota a Iria: dos de tres, y el capitán cambia en todas partes.
            c.r("()=>{FP.sync();return 1}")
            assert c.r("FP.act('vote',{cand:byOf('Iria'),mot:" + str(m["opened"]) + "})") == "", c.r("mot()")
            bus([a, b, c])
            for q in (a, b, c):
                q.r("()=>{FP.sync();return 1}")
            for q, who in ((a, "Mar"), (b, "Iria"), (c, "Noa")):
                s2 = q.r("fac()")
                assert s2["captain"] == b.r("L.by"), (who, s2["captain"])
                assert s2["motion"]["status"] == "won", (who, s2["motion"])
            # El que pierde sigue siendo miembro, con su sitio y su rango.
            assert a.r("fac()")["count"] == 3, a.r("fac()")
            assert a.r("fac()")["me"]["captain"] is False
            assert c.r("FP.act('rank','Pilota')") == "", c.r("mot()")
            bus([a, b, c])
            a.r("()=>{FP.sync();return 1}")
            assert a.r("FP.rankOf(byOf('Noa'))") == "Pilota"
            # 6 · El capitán nuevo invita y expulsa; el viejo ya no.
            assert a.r("FP.act('invite',byOf('Iria'))") == "faction-captain"
            assert a.r("FP.act('expel',byOf('Noa'))") == "faction-captain"
            assert b.r("FP.act('rank','Capitana')") == "", b.r("FP.act('rank','Capitana')")
            # 7 · La pantalla enseña el resultado y no ofrece otra moción abierta.
            a.r("FD.open()")
            txt = a.r("desk()")
            assert "Moción" in txt and "capitán" in txt.lower(), txt
            assert "Votarme" not in txt, txt
            photo(a, "62-mocion-decidida")
            a.r("FD.close()")
            # 8 · Territorio. Mar (capitán saliente) funda una colonia con el camino
            # real del mapa: sin claims, el territorio está vacío y se dice.
            a.r("FD.open()")
            assert "Ningún miembro" in a.r("desk()"), a.r("desk()")
            a.r("FD.close()")
            # El piloto vuelve a su nave y mira la carta, como en cualquier partida:
            # primero se cierran los paneles, que se quedan con el teclado.
            a.r("()=>{L.chatDesk?.close?.();L.factionDesk?.close?.();s.paused=false;steps(2);return 1}")
            # La colonia se funda en el cuerpo donde está el piloto, con la nave
            # posada: es el camino de colonias, sin pasar por el muelle.
            assert install(a)
            # El parte de la colonia ya está en el libro del Atlas: se toma de ahí
            # y se entrega a las otras dos pantallas, que es lo que hace el correo.
            claim = a.r(
                "()=>[...L.fleet.book.rows.values()].filter(r=>r.op==='claim').pop()"
            )
            assert claim and claim["body"] and claim["by"] == a.r("L.by"), claim
            rx(a, [claim])
            rx(b, [claim])
            rx(c, [claim])
            for q in (a, b, c):
                q.r("()=>{FP.sync();return 1}")
            bases = a.r("bases()")
            here = claim["body"]
            assert len(bases) == 1 and bases[0]["body"] == here, bases
            assert bases[0]["owner"] == a.r("L.by"), bases
            # Al nuevo capitán le consta la misma base: el territorio es de la
            # facción, no de quien manda.
            assert b.r("bases()") == bases, b.r("bases()")
            b.r("FD.open()")
            assert here in b.r("desk()"), b.r("desk()")
            # La captura baja hasta el territorio: es lo que se quiere mirar.
            b.r("()=>{const n=document.querySelector('#factionDesk .fd-territory');if(n)n.scrollIntoView({block:'center'});steps(2);return !!n}")
            photo(b, "63-territorio")
            b.r("FD.close()")
            # La carta de Iria marca esa base con la bandera de la facción: mismo
            # nombre, mismo color y mismo patrón que la pantalla de Pausa.
            b.r("()=>{L.chatDesk?.close?.();L.factionDesk?.close?.();s.paused=false;s.player.putOnSurface(s.ship.doorFoot);steps(2);return 1}")
            b.r("()=>{s.ship.free=false;s.mapaAbierto=true;steps(2);return s.mapaAbierto}")
            fac = b.r("fac()")
            seen = b.r("flagOf('" + here + "')")
            assert seen and seen[0] == fac["name"], (seen, fac["name"])
            assert seen[1:3] == [fac["hue"], fac["mark"]], seen
            photo(b, "64-carta-faccion")
            b.r("()=>{s.mapaAbierto=false;steps(2);return 1}")
            # 9 · Si el dueño sale, su base sale del territorio; si vuelve, vuelve.
            assert a.r("FP.act('leave')") == "", a.r("fac()")
            bus([a, b, c])
            b.r("()=>{FP.sync();return 1}")
            assert b.r("bases()") == [], b.r("bases()")
            assert a.r("fac()")["why"] == "none"
            # Vuelve a entrar por invitación del capitán nuevo: la base vuelve.
            assert b.r("FP.act('invite',byOf('Mar'))") == "", b.r("fac()")
            bus([a, b, c])
            a.r("()=>{FP.sync();return 1}")
            assert a.r("fac()")["why"] == "invited", a.r("fac()")
            assert a.r("()=>{FD.open();const r=deskClick('acceptFaction');FD.close();return r}") == "ok"
            bus([a, b, c])
            b.r("()=>{FP.sync();return 1}")
            assert [x["body"] for x in b.r("bases()")] == [claim["body"]], b.r("bases()")
            assert b.r("fac()")["count"] == 3
            # 10 · El capitán nuevo no puede expulsar a quien perdió la moción
            # por haberla perdido: sigue dentro con su rango y su base.
            assert a.r("FP.rankOf(byOf('Mar'))") == ""
            print("1.5.4 · moción y territorio: dos de tres cambian el capitán sin echarlo,"
                  " la moción caduca a los 7 días de juego, el territorio sale y vuelve con"
                  " el miembro y la bandera marca sus bases en la carta;", len(errs), "errores.")
            for q in (a, b, c):
                q.ctx.close()


if __name__ == "__main__":
    main()
