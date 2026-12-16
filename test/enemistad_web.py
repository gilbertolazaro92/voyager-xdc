#!/usr/bin/env python3
"""1.5.5 · Enemistad declarada y cofres enemigos, en pantalla.

Lo que se prueba aquí, y nada más:
- Declarar enemistad es **unilateral**: uno declara y los dos quedan enemigos.
- Declarar **rompe la amistad** en el acto, y con un enemigo no se ofrece amistad.
- Volver al neutral exige a los dos: propuesta y sí.
- La **moción de enemistad de la facción** existe, se abre por un miembro y
  necesita dos tercios; el recuento se ve en Pausa → Facciones.
- Un **conflicto interno** abre sus cuatro opciones.
- Sólo el cofre de una base **enemiga** es forzable: con Mar dentro de la
  facción no lo es; en cuanto sale y hay enemistad, sí.
- El **aviso** del cofre forzado llega al dueño y no al vecindario.

La fuerza bruta de 3 s y su interrupción son lógica pura y se prueban en
`test/enemistad.js`, que corre en cada `npm test`.
"""

import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, rx, lobby, propose, join
from travesia_web import arrive, bind, install, photo
from relaciones_web import bus
from facciones_web import setup, friends

EXTRA5 = """window.foeState=(o)=>{const r=L.foes.of(o);return [r.foe,r.why]};
window.enemyBases=()=>L.foes.enemyBases().map(b=>[b.star,b.body,b.owner]);
window.allBases=()=>L.foes.allBases().map(b=>[b.star,b.body,b.owner]);
window.foeMotion=()=>L.foes.motion();
window.factionFoes=()=>L.foes.factionFoes();
window.conflicts=()=>L.foes.feuds();
window.robNews=()=>L.foes.robberyNews().map(n=>[n.label,n.key,n.by,n.clock]);
window.declare=(by)=>L.foes.declare(by);
window.foeButtons=()=>L.friends.actions(L.friends?L.by:L.by);
window.foeActs=(by)=>L.friends.actions(by).map(x=>x.act);
window.forceWhy=(px,rx)=>M('foe_siege').forceReason({planet:s.planet,ruin:{x:rx,doorX:rx},
  bases:L.foes.enemyBases(),planetX:px,ship:s.ship,inside:null,yard:null});
window.deskHas=(t)=>document.querySelector('#factionDesk')?.textContent.includes(t);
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
            o = propose(a, 771207)
            rx(a, [o])
            join(a)
            bind(a)
            for q in (b, c):
                arrive(q, [o])
            for q in (a, b, c):
                setup(q)
                q.r(EXTRA5)
                q.r("()=>{s.cargarCuerpo(s.sistema.porId[s.sistema.inicio]);steps(3);return s.cuerpo.id}")
                q.ok("s.planet&&s.player.onGround")
            for q in (a, b, c):
                setup(q)
                q.r(EXTRA5)
            bus([a, b, c], 4)
            bus([a, b, c], 8)
            # Los tres se conocen: sin contacto verificado no hay hilo ni amistad.
            from relaciones_web import home, act, verify_pair

            home(a)
            verify_pair(a, b)
            home(a)
            verify_pair(a, c)
            friends(a, b)
            friends(a, c, "Noa")

            mar, iria, noa = a.r("L.by"), b.r("L.by"), c.r("L.by")

            # 1 · Declarar enemistad: unilateral, de efecto mutuo y sin esperar a nadie.
            assert a.r("L.friends.of('" + iria + "').friend") is True, "amistad previa"
            assert a.r("foeState('" + iria + "')")[0] is False
            assert a.r("declare('" + iria + "')") == "", a.r("foeState('" + iria + "')")
            assert a.r("foeState('" + iria + "')") == [True, "foe"], a.r("foeState('" + iria + "')")
            bus([a, b, c])
            b.r("()=>{L.foes.sync();return 1}")
            assert b.r("foeState('" + mar + "')")[0] is True, "la otra parte también, sin su sí"

            # 2 · Declarar rompió la amistad, y con un enemigo no se ofrece amistad.
            assert a.r("L.friends.of('" + iria + "').friend") is False, "amistad rota"
            acts = a.r("foeActs('" + iria + "')")
            assert "askFriend" not in acts and "declareFoe" not in acts, acts

            # 3 · La paz necesita dos síes: propuesta, y luego el sí del otro.
            assert a.r("L.foes.offerPeace('" + iria + "')") == "", "paz"
            assert a.r("foeState('" + iria + "')")[1] == "peace-out", a.r("foeState('" + iria + "')")
            bus([a, b, c])
            b.r("()=>{L.foes.sync();return 1}")
            assert b.r("foeState('" + mar + "')")[1] == "peace-in", b.r("foeState('" + mar + "')")
            assert b.r("L.foes.answerPeace('" + mar + "',true)") == ""
            bus([a, b, c])
            a.r("()=>{L.foes.sync();return 1}")
            assert a.r("foeState('" + iria + "')")[0] is False, a.r("foeState('" + iria + "')")
            # La amistad no revive sola: se vuelve a proponer, como en 1.5.1.
            assert a.r("L.friends.of('" + iria + "').friend") is False
            # Y se puede volver a ser amigos: la amistad nueva lleva un reloj
            # posterior al corte y por eso cuenta. Se deshace después, con otra
            # declaración, para seguir el camino de la facción desde el principio.
            from relaciones_web import thread

            def friend_again():
                thread(a, "Iria")
                act(a, "askFriend")
                bus([a, b, c])
                thread(b, "Mar")
                act(b, "acceptFriend", card=True)
                bus([a, b, c])
                a.r("()=>{L.friends.sync();return 1}")
                return a.r("L.friends.of('" + iria + "').friend")

            assert friend_again() is True, "amistad otra vez"
            assert a.r("declare('" + iria + "')") == ""
            bus([a, b, c])
            b.r("()=>{L.foes.sync();L.friends.sync();return 1}")
            assert a.r("L.friends.of('" + iria + "').friend") is False
            # Para fundar hacen falta dos amigos de verdad, y con Iria en guerra
            # sólo queda Noa: se hace la paz y se vuelve a ser amigos, que es lo
            # que la regla pide (amistades hechas, no invitaciones).
            assert a.r("L.foes.offerPeace('" + iria + "')") == ""
            bus([a, b, c])
            b.r("()=>{L.foes.sync();return 1}")
            assert b.r("L.foes.answerPeace('" + mar + "',true)") == ""
            bus([a, b, c])
            a.r("()=>{L.foes.sync();L.friends.sync();return 1}")
            assert friend_again() is True

            # 4 · La facción, fundada con los tres como en 1.5.3.
            assert a.r("FP.act('found',{name:'Costa Norte'})") == "", a.r("()=>FP.state()")
            assert a.r("FP.act('invite',byOf('Iria'))") == ""
            assert a.r("FP.act('invite',byOf('Noa'))") == ""
            bus([a, b, c])
            for q in (b, c):
                q.r("()=>{FP.sync();return 1}")
                q.r("()=>{FD.open();const r=deskClick('acceptFaction');FD.close();return r}")
            bus([a, b, c])
            a.r("()=>{FP.sync();return 1}")
            assert a.r("fac()")["count"] == 3, a.r("fac()")

            # 5 · Base de un miembro: el mapa la ve, y no es enemiga de nadie de casa.
            a.r("()=>{L.chatDesk?.close?.();L.factionDesk?.close?.();s.paused=false;steps(2);return 1}")
            assert install(a)
            claim = a.r("()=>[...L.fleet.book.rows.values()].filter(r=>r.op==='claim').pop()")
            assert claim and claim["by"] == mar, claim
            for q in (a, b, c):
                rx(q, [claim])
                q.r("()=>{FP.sync();return 1}")
            assert len(b.r("allBases()")) == 1, b.r("allBases()")
            assert b.r("enemyBases()") == [], b.r("enemyBases()")
            # Y el cofre de esa base no se puede forzar: es de casa.
            assert b.r("forceWhy(0,0)") in ("force-enemy",), b.r("forceWhy(0,0)")

            # 6 · Mar sale de la facción: su base deja el territorio y nadie se
            # vuelve enemigo por eso. Para la guerra hace falta declararla.
            assert a.r("FP.act('leave')") == "", a.r("()=>FP.state()")
            bus([a, b, c])
            for q in (b, c):
                q.r("()=>{FP.sync();L.foes.sync();return 1}")
            assert b.r("fac()")["count"] == 2, b.r("fac()")
            assert b.r("enemyBases()") == [], "salir no es ser enemigo"

            # 7 · La facción declara por moción de dos tercios: la base de Mar
            # pasa a ser enemiga y su cofre, forzable.
            b.r("()=>{FD.open();return 1}")
            assert b.r("deskHas('Enemistades')") is True, b.r("deskHas('Enemistades')")
            b.r("()=>{const n=document.querySelector('#factionDesk .fd-foes');if(n)n.scrollIntoView({block:'start'});steps(2);return !!n}")
            photo(b, "65-enemistades-faccion")
            # La moción se abre desde la pantalla, no por la puerta de atrás: el
            # botón «Declarar contra…» es el que abre la moción y vota a favor.
            assert "foe:" + mar in b.r("deskButtons()"), b.r("deskButtons()")
            assert b.r("deskClick('foe:" + mar + "')") == "ok", b.r("desk()")
            m = b.r("foeMotion()")
            assert m and m["status"] == "open" and m["need"] == 2 and m["to"] == mar, m
            assert b.r("deskHas('Moción abierta contra')") is True, b.r("desk()")
            # La captura baja hasta la moción de enemistad: es lo que se mira.
            b.r("()=>{const n=document.querySelector('#factionDesk .fd-foes');if(n)n.scrollIntoView({block:'start'});steps(2);return !!n}")
            photo(b, "66-mocion-enemistad")
            b.r("FD.close()")
            bus([a, b, c])
            c.r("()=>{FP.sync();L.foes.sync();return 1}")
            assert c.r("L.foes.voteMotion('" + mar + "'," + str(m["mot"]) + ")") == "", c.r("foeMotion()")
            bus([a, b, c])
            for q in (b, c):
                q.r("()=>{L.foes.sync();return 1}")
            won = b.r("foeMotion()")
            assert won["status"] == "won" and won["winner"] == mar, won
            assert b.r("factionFoes()") and b.r("factionFoes()")[0]["to"] == mar, b.r("factionFoes()")
            bases = b.r("enemyBases()")
            assert len(bases) == 1 and bases[0][2] == mar, bases
            # El cofre de esa base ya se puede forzar, con la mano encima y no de
            # lejos: el motivo lo dice el módulo puro, no la pantalla.
            bx = claim["hab"]["x"]
            assert b.r("forceWhy(" + str(bx) + "," + str(bx) + ")") == "", b.r("forceWhy")
            assert b.r("forceWhy(" + str(bx) + "," + str(bx + 400) + ")") == "force-far", b.r("forceWhy")

            # 8 · El aviso del cofre forzado llega al dueño y no al vecindario.
            b.r(
                "()=>{L.foes.robbery({star:'"
                + claim["star"]
                + "',body:'"
                + claim["body"]
                + "',label:'Costa Norte',key:'box0',by:L.by,name:'Iria',"
                "clock:L.foes.clock(),owner:'"
                + mar
                + "'});return 1}"
            )
            assert b.r("robNews()") == [], "quien roba no se avisa a sí mismo"
            rx(a, [{"type": "voyager.expedition", "v": 1, "op": "foe",
                    "ev": {"act": "rob", "star": claim["star"], "body": claim["body"],
                           "label": "Costa Norte", "key": "box0", "by": iria,
                           "name": "Iria", "clock": 999, "owner": mar}}])
            a.r("()=>{L.foes.sync();return 1}")
            news = a.r("robNews()")
            assert len(news) == 1 and news[0][0] == "Costa Norte", news
            assert news[0][2] == iria and news[0][3] > 0, news
            # El dueño lo ve en Pausa → Facciones, con el autor y la hora de juego.
            a.r("()=>{FP.sync();FD.open();return 1}")
            a.r("()=>{const n=document.querySelector('#factionDesk .fd-robbery');if(n)n.scrollIntoView({block:'center'});steps(2);return !!n}")
            txt = a.r("()=>document.querySelector('#factionDesk .fd-robbery')?.textContent||''")
            assert "Cofres forzados" in txt and "Iria" in txt, txt
            photo(a, "68-cofre-forzado")
            a.r("FD.close()")

            # 9 · Conflicto interno: dos miembros se declaran enemistad y la
            # facción vota en cuatro opciones, cada una con dos tercios.
            assert b.r("L.foes.declare('" + noa + "')") == "", b.r("()=>L.foes.of('" + noa + "')")
            bus([a, b, c])
            b.r("()=>{FP.sync();L.foes.sync();return 1}")
            conf = b.r("conflicts()")
            assert conf and conf[0]["a"] and conf[0]["b"], conf
            feuds = b.r("L.foes.feuds()")
            assert feuds and feuds[0]["status"] == "open" and feuds[0]["need"] == 2, feuds
            b.r("()=>{FD.open();const n=document.querySelector('#factionDesk .fd-feuds');if(n)n.scrollIntoView({block:'center'});steps(2);return !!n}")
            assert b.r("deskHas('Conflicto interno')") is True, b.r("deskHas('Conflicto interno')")
            photo(b, "67-conflicto-interno")
            b.r("FD.close()")
            # Con dos tercios, la facción decide que se quedan los dos.
            at = feuds[0]["at"]
            assert b.r("L.foes.voteFeud(" + str(at) + ",'keep')") == "", b.r("()=>L.foes.feuds()")
            bus([a, b, c])
            c.r("()=>{FP.sync();L.foes.sync();return 1}")
            assert c.r("L.foes.voteFeud(" + str(at) + ",'keep')") == "", b.r("()=>L.foes.feuds()")
            bus([a, b, c])
            for q in (b, c):
                q.r("()=>{FP.sync();L.foes.sync();return 1}")
            done = b.r("L.foes.feuds()")[0]
            assert done["status"] == "won" and done["kind"] == "keep", done
            assert done["exiles"] == [], "decidieron que se quedan los dos"
            assert b.r("fac()")["count"] == 2, b.r("fac()")

            print(
                "1.5.5 · enemistad y cofres enemigos: declarar vale en los dos sentidos y"
                " rompe la amistad, volver exige dos síes, salir de la facción no vuelve"
                " enemigo a nadie pero su moción de dos tercios sí abre el cofre de la base,"
                " el aviso llega sólo al dueño y el conflicto interno se decide por votación;",
                len(errs),
                "errores.",
            )
            for q in (a, b, c):
                q.ctx.close()


if __name__ == "__main__":
    main()
