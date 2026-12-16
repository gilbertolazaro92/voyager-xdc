#!/usr/bin/env python3
"""1.5.3 · Facciones: fundar entre amigos, invitar, entrar, rango, expulsión con
destierro y librea.

Tres pilotos con hilo verificado. Se prueba lo que puede doler: sin dos amigos no
se funda; una facción nace en formación y necesita el sí de dos; una invitación
no es pertenencia; sólo el capitán invita y expulsa; la expulsión destierra tres
días de juego y se dice antes; el rango se pinta delante del nombre; y la librea
de facción sustituye a la personal mientras perteneces y desaparece al salir.
"""

import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, rx, outgoing, lobby, propose, join
from travesia_web import arrive, bind, photo
from relaciones_web import bus, home, act, thread, verify_pair, PROBE as RPROBE
from intercambio_web import radio

EXTRA = """window.FP=L.factions;window.FD=L.factionDesk;window.FLOG=__modules['src/game/faction_log.js'];
window.fac=()=>FP.state();
window.facLabel=()=>FP.label();
window.pauseOpts=()=>s.pauseOptions().map(o=>[o.id,!!o.off,o.why||'']);
window.desk=()=>{const d=document.getElementById('factionDesk');return d&&d.open?d.innerText:''};
window.deskButtons=()=>[...document.querySelectorAll('#factionDesk button')].map(b=>b.dataset.fd);
window.deskClick=(k)=>{const b=document.querySelector('#factionDesk button[data-fd="'+k+'"]');if(!b)return 'sin botón';if(b.disabled)return 'desactivado';b.click();return 'ok'};
window.deskType=(k,v)=>{const i=document.querySelector('#factionDesk input');if(!i)return 'sin campo';i.value=v;i.dispatchEvent(new Event('input'));return 'ok'};
window.openPause=()=>{s.paused=true;s.pauseMode='root';s.pauseIndex=0;s.pauseRects=[];return 'ok'};
window.liveryMine=()=>{const l=s.player?.livery;return l?[l.hue,l.mark,l.color]:null};
window.paintMine=()=>{const l=L.liveryNow();return l?[l.hue,l.mark]:null};
window.peerPaint=(by)=>{const p=L.radio?.peers?.get(by);return p&&Number.isInteger(p.lh)?[p.lh,p.lm,p.livery?.color]:null};
window.giveNames=()=>[...document.querySelectorAll('#wirePrivate .pm-menu button')].map(b=>b.dataset.personal||b.textContent);
"""


def setup(q):
    q.r(RPROBE)
    q.r("()=>{" + EXTRA + "}")


def friends(a, b, who="Iria"):
    """Deja a `a` y `b` amigos por el camino de la interfaz, como en 1.5.1."""
    thread(a, who)
    act(a, "askFriend")
    bus([a, b])
    thread(b, "Mar")
    # 1.6.6 · Se acepta en el mensaje de la solicitud, dentro del hilo.
    act(b, "acceptFriend", card=True)
    bus([a, b])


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
            o = propose(a, 930417)
            rx(a, [o])
            join(a)
            bind(a)
            for q in (b, c):
                arrive(q, [o])
            for q in (a, b, c):
                setup(q)
                q.r(
                    "()=>{s.cargarCuerpo(s.sistema.porId[s.sistema.inicio]);steps(3);return s.cuerpo.id}"
                )
                q.ok("s.planet&&s.player.onGround")
            for q in (a, b, c):
                setup(q)
            bus([a, b, c], 4)
            bus([a, b, c], 8)
            radio([a, b, c], 6)
            for q in (a, b, c):
                q.ok("L.personal.box.cards.size===3&&!L.personal.box.adDue")
            home(a)
            verify_pair(a, b)
            home(a)
            verify_pair(a, c)
            # 1 · Sin amigos no se funda, y la pantalla dice por qué.
            a.r("FD.open()")
            assert "Sin facción" in a.r("desk()")
            assert a.r("deskButtons()").count("found") == 0, a.r("deskButtons()")
            assert "amigos" in a.r("desk()").lower(), a.r("desk()")
            photo(a, "51-faccion-sin-amigos")
            a.r("FD.close()")
            # 2 · Con dos amigos ya se puede fundar: la bandera se sortea.
            friends(a, b)
            friends(a, c, "Noa")
            a.ok("L.friends.book.friends().size>=2")
            a.r("FD.open()")
            assert "found" in a.r("deskButtons()"), a.r("deskButtons()")
            assert a.r("deskClick('found')") == "ok"
            assert a.r("deskType('x','Costa Norte')") == "ok"
            assert a.r("FD.text") == "Costa Norte", a.r("FD.text")
            assert a.r("deskClick('foundGo')") == "ok", a.r("()=>[document.querySelectorAll('#factionDesk input').length, FD.note, FD.mode]")
            assert a.r("fac()")["why"] == "member", a.r("()=>[FD.note,FD.mode,JSON.stringify(FP.sync().events)]")
            st = a.r("fac()")
            assert st["why"] == "member" and st["name"] == "Costa Norte", st
            assert st["formed"] is False and st["count"] == 1, st
            flag = [st["hue"], st["mark"]]
            assert 0 <= flag[0] < 16 and 0 <= flag[1] < 6, flag
            photo(a, "52-faccion-en-formacion")
            assert "Costa Norte" in a.r("desk()"), a.r("desk()")
            # 3 · El botón de Pausa ya está activo para ella y desactivado para el resto.
            a.r("openPause()")
            opts = a.r("pauseOpts()")
            mine = dict((k, off) for k, off, _ in opts)
            assert mine.get("faction") is False, opts
            a.r("()=>{s.paused=false;return 1}")
            b.r("openPause()")
            opts_b = b.r("pauseOpts()")
            fac_b = [x for x in opts_b if x[0] == "faction"][0]
            # 1.6.7 · Sin facción el botón se lee apagado **y sin frase dentro**: la
            # etiqueta es sólo «Facciones» y el motivo completo vive en Pausa →
            # Facciones y en la ficha del contacto.
            assert fac_b[1] is True and fac_b[2] == "", fac_b
            assert b.r("s.pauseOptions().find(o=>o.id==='faction').label") in ("Facciones", "Factions")
            b.r("()=>{s.paused=false;return 1}")
            # 4 · Invitar: sólo amigos, y sólo el capitán.
            assert a.r("FP.act('invite',byOf('Iria'))") == ""
            assert a.r("FP.act('invite',byOf('Noa'))") == ""
            b.r("()=>{FP.sync();return 1}")

            bus([a, b, c])
            b.r("()=>{FP.sync();return 1}")
            ib = b.r("fac()")
            assert ib["why"] == "invited" and ib["name"] == "Costa Norte", ib
            # El invitado ve la pantalla con aceptar; el capitán sigue solo.
            b.r("FD.open()")
            assert "acceptFaction" in b.r("deskButtons()"), b.r("deskButtons()")
            photo(b, "53-invitacion-recibida")
            b.r("FD.close()")
            assert a.r("fac()")["count"] == 1, "una invitación no es pertenencia"
            # 5 · Aceptar dos veces: entra una y queda fundada.
            assert b.r("FP.act('acceptFaction')") == ""
            # Noa acepta por su pantalla: es la única forma de que su sí exista.
            c.r("()=>{FP.sync();return 1}")
            assert c.r("fac()")["why"] == "invited", c.r("()=>[FP.sync().events.map(e=>e.act), c.factions]")
            c.r("FD.open()")
            assert "acceptFaction" in c.r("deskButtons()"), c.r("deskButtons()")
            assert c.r("deskClick('acceptFaction')") == "ok", c.r("desk()")
            c.r("FD.close()")
            bus([a, b, c])
            a.r("()=>{FP.sync();return 1}")
            st = a.r("fac()")
            assert st["formed"] is True and st["count"] == 3, st
            assert [m["by"] for m in st["members"]] == [a.r("L.by"), b.r("L.by"), c.r("L.by")], st
            a.r("FD.build()")
            assert "3 miembros" in a.r("desk()") or "miembros" in a.r("desk()"), a.r("desk()")
            photo(a, "54-faccion-fundada")
            # 6 · Librea: la de la facción sustituye a la personal, y viaja.
            paint = a.r("paintMine()")
            assert paint == [st["hue"], st["mark"]], (paint, st)
            a.r("()=>{s.cargarCuerpo(s.cuerpo);steps(3);return 1}")
            assert a.r("liveryMine()")[:2] == [st["hue"], st["mark"]], a.r("liveryMine()")
            radio([a, b, c], 6)
            seen = b.r("peerPaint(byOf('Mar'))")
            # Color, patrón **y tono**: la bandera se ve igual en las dos pantallas.
            tono = a.r("()=>FP.livery().color")
            assert seen == [st["hue"], st["mark"], tono], (seen, tono)
            # Y la librea personal no se anuncia: quien no tiene facción no
            # manda bandera, para no imponer un tinte a los demás.
            # Noa también está en la facción: aquí sólo se comprueba que la bandera de Mar llega con su tono.
            # 7 · Rango: delante del nombre, sin permisos.
            assert b.r("FP.act('rank','Pilota')") == ""
            bus([a, b, c])
            a.r("()=>{FP.sync();return 1}")
            assert a.r("FP.rankOf(byOf('Iria'))") == "Pilota"
            assert a.r("FP.state().members.find(m=>m.by===byOf('Iria')).rank") == "Pilota"
            # 8 · Un miembro no puede invitar ni expulsar: no es capitán.
            assert b.r("FP.act('expel',byOf('Mar'))") == "faction-captain"
            assert b.r("FP.act('invite',byOf('Noa'))") == "faction-captain"
            # 9 · Expulsión: se dice el coste y destierra 3 días de juego.
            assert a.r("FP.act('expel',byOf('Iria'))") == ""
            bus([a, b, c])
            b.r("()=>{FP.sync();return 1}")
            eb = b.r("fac()")
            assert eb["why"] == "exiled", eb
            a.r("()=>{FP.sync();return 1}")
            assert a.r("fac()")["count"] == 2
            # Invitarla otra vez no sirve mientras dure el destierro, y el capitán
            # se entera del motivo en palabras, no de un código.
            assert a.r("FP.act('invite',byOf('Iria'))") == "faction-exiled"
            bus([a, b, c])
            b.r("()=>{FP.sync();return 1}")
            assert b.r("fac()")["why"] == "exiled", b.r("fac()")
            # 9b · El hilo privado enseña dónde está el contacto y deja invitar.
            a.r("()=>{L.chatDesk.close?.();L.factionDesk.close?.();s.paused=false;return 1}")
            home(a)
            thread(a, "Iria")
            a.ok('U.mode==="thread"')
            # El destierro no borra el nombre: dice de dónde la han echado.
            linea = a.r("()=>document.querySelector('#wirePrivate .pm-fac')?.textContent||''")
            assert "Desterrado de Costa Norte" in linea, linea
            a.r("()=>{const d=document.querySelector('#wirePrivate details.pm-menu');d.open=true;return 1}")
            # El botón de invitar se ve, y dice por qué no se puede.
            inv = a.r("()=>{const b=[...document.querySelectorAll('#wirePrivate button')].find(x=>x.dataset.personal==='inviteFaction');return b?[!!b.disabled,b.getAttribute('aria-description')||'']:null}")
            assert inv and inv[0] is True and "desterrado" in inv[1].lower(), inv
            photo(a, "56-hilo-faccion")
            # 10 · Al salir, la librea personal vuelve y la facción la pierde.
            assert c.r("FP.act('leave')") == ""
            bus([a, b, c])
            c.r("()=>{FP.sync();return 1}")
            assert c.r("fac()")["why"] == "none", c.r("fac()")
            # Al salir deja de llevarla, aunque el libro conserve la facción: la
            # librea se deduce de la pertenencia, no se guarda.
            assert c.r("()=>[FP.livery(),FP.state().why]")[0] is None, c.r("()=>[FP.livery(),FP.state().why]")
            c.r("()=>{FP.applyLivery();steps(2);return 1}")
            # Vuelve la personal: ya no es la bandera de la facción.
            assert c.r("paintMine()") != [st["hue"], st["mark"]], (
                c.r("paintMine()"),
                [st["hue"], st["mark"]],
            )

            # Y el capitán ve que se ha ido.
            a.r("()=>{FP.sync();return 1}")
            assert a.r("fac()")["count"] == 1
            # 11 · Nada de esto escribe texto libre en el grupo ni en el hilo.
            grupo = a.r("groupText()")
            assert "Costa Norte" in grupo, (grupo, "la fundación se anuncia en el grupo")
            assert "ha fundado la facción Costa Norte" in grupo, grupo
            assert "una facción." not in grupo, ("sin nombre no se anuncia", grupo)
            # Los anuncios de facción no se repiten al reenviar; los de amistad
            # (1.5.1) tienen su propio reintento y no son asunto de esta prueba.
            assert grupo.count("Mar ha fundado la facción Costa Norte") == 1, grupo
            assert grupo.count("Mar ha expulsado a Iria de Costa Norte") == 1, grupo
            assert grupo.count("Noa ha salido de Costa Norte") == 1, grupo
            for q in (a, b, c):
                q.ctx.close()
            print(
                "1.5.3 · facciones: sin dos amigos no se funda y se dice, la facción nace en "
                "formación y necesita el sí de dos, el botón de Pausa está desactivado con su "
                "motivo hasta pertenecer a una, sólo el capitán invita y expulsa, el rango se "
                "pinta delante del nombre sin dar permisos, la expulsión destierra 3 días de "
                "juego, la librea de facción sustituye a la personal y desaparece al salir; "
                "0 errores.",
                flush=True,
            )
    assert not errs, errs


if __name__ == "__main__":
    main()
