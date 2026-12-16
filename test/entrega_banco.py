#!/usr/bin/env python3
"""Banco de pruebas: entrega en mano por el camino del jugador.

Reproduce lo que hace una persona de verdad, no lo que hace el puerto:

  A · el dador abre la mochila, elige el hueco y pulsa «Entregar en mano».
  B · el destinatario abre el hilo de su amigo y ve la tarjeta de la oferta.

Se juega en dos navegadores distintos con el mensajero de verdad por en medio,
así que la oferta tiene que viajar como evento firmado, no como estado local.

Uso:  python3 test/entrega_banco.py [--xdc voyager.xdc] [--shots DIR]
"""

import argparse
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

import math

from astillero_web import ROOT, Run
from muelle_compartido_web import pilot, boot, rx, outgoing, lobby, propose, join, frames, hear
from travesia_web import arrive, bind
from relaciones_web import bus, home, act, thread, verify_pair, PROBE as RPROBE

EXTRA = """window.H=L.hands;window.PACK=__modules['src/game/pack_ops.js'];
window.bag=(id)=>s.inventario.count(id);
window.giveIdx=(id)=>s.inventario.slots.findIndex(q=>q&&q.id===id);
window.place=(by,x,y)=>{const p=L.radio?.peers?.get(by);if(!p)return 'sin radio';p.star=s.starId;p.body=s.cuerpo.id;p.x=x;p.y=y;p.at=Date.now();return 'ok'};
window.menuScene=()=>{for(let i=0;i<40;i++){if(!g.worldVisible)break;steps(2)}return [g.worldVisible,g.engine.scene]};
window.hiloText=()=>{const n=document.querySelector('#wirePrivate');return n?n.innerText.replace(/\\s+/g,' ').slice(0,600):'(sin hilo)'};
window.openMenu=()=>{s.invOpen=true;s.pack.bank='eva';s.packPointer.reset();s.invIndex=giveIdx('scrap');steps(2);return s.pack.area};
window.pickGive=()=>{PACK.packDo(s,'give');return s.supplyModal?[s.supplyModal.kind,s.supplyModal.bank,s.supplyModal.list.map(t=>t.name)]:null};
window.traceModal=()=>{window.__trace=[];const m=__modules['src/game/supply_ui.js'];
 const step=m.stepSupply;m.stepSupply=(st,dt,cc)=>{const d=st.supplyModal;const before=[d.kind,d.pick,d.focus];
   const r=step(st,dt,cc);if(window.__trace.length<40)window.__trace.push([before,d.kind,d.pick,d.focus,cc.mouse.clicked,cc.mouse.over]);return r};return 'trazado'};
window.drawModal=()=>{const m=__modules['src/game/supply_ui.js'],r=g.renderer;if(!s.supplyModal)return 'sin panel';m.supplyPanel(r.ctx,r.width,r.height,s);return s.supplyModal.rects.length};
window.modalRects=()=>s.supplyModal?JSON.stringify(s.supplyModal.rects.map(r=>[r.key,r.x,r.y,r.w,r.h])):null;
"""


def radio(qs, rounds=4):
    for _ in range(rounds):
        for q in qs:
            # El mensajero de verdad no entrega al instante: adelanta el reloj del
            # buzón para que el carril de expedición suelte lo que tiene en cola.
            q.r("wall+=7200;steps(4)")
            q.tick(4)
        batch = []
        for q in qs:
            batch += frames(q)
        if not batch:
            return
        for q in qs:
            hear(q, batch)


def setup(q):
    q.r(RPROBE)
    q.r("()=>{" + EXTRA + "}")


def click_rect(q, expr, tag=""):
    """Pulsa un rectángulo lógico del lienzo como lo haría el dedo."""
    pt = q.r(
        "e=>{const r=%s;if(!r)return null;const b=g.canvas.getBoundingClientRect();"
        "return [b.left+(r.x+r.w/2)*b.width/g.renderer.width,"
        "b.top+(r.y+r.h/2)*b.height/g.renderer.height]}" % expr
    )
    assert pt, "rectángulo no encontrado: " + tag
    q.r("p=>{const el=document.elementFromPoint(p[0],p[1]);window.__el=el?(el.id||el.tagName):'nada';"
        "window.addEventListener('pointermove',e=>{window.__pm=[e.pointerType,e.clientX,e.clientY]},{once:true});window.addEventListener('pointerdown',e=>{window.__pd=[e.pointerType,e.clientX,e.clientY]},{once:true});window.__probe=(t)=>{window.__pev=(window.__pev||[]);window.__pev.push(t)};const c=g.canvas,bb=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointermove',{pointerId:99,pointerType:'mouse',isPrimary:true,button:0,buttons:0,clientX:bb.left+5,clientY:bb.top+5,bubbles:true}));window.__after=[g.controls.mouse.over,g.controls.mouse.x,g.controls.mouse.y,g.controls.mouse.enabled,bb.width,bb.height]}", pt)
    print("    · foco:", q.r("()=>[window.__el,JSON.stringify(window.__box)]"), flush=True)
    print("    · eventos:", q.r("()=>[JSON.stringify(window.__pm),JSON.stringify(window.__pd),JSON.stringify(window.__after)]"), flush=True)
    if q.mode == "touch":
        q.p.touchscreen.tap(*pt)
        q.tick(3)
    else:
        # Ratón: los mismos eventos que produce el navegador, sobre el lienzo,
        # con un paso entre pulsar y soltar (como la mano que pulsa un botón).
        q.r(
            "p=>{const c=g.canvas;const ev=(t,b)=>c.dispatchEvent(new PointerEvent(t,{pointerId:21,pointerType:'mouse',"
            "isPrimary:true,button:0,buttons:b,clientX:p[0],clientY:p[1],bubbles:true}));"
            "ev('pointermove',0)}",
            pt,
        )
        q.tick(1)
        q.r(
            "p=>{const c=g.canvas;const ev=(t,b)=>c.dispatchEvent(new PointerEvent(t,{pointerId:21,pointerType:'mouse',"
            "isPrimary:true,button:0,buttons:b,clientX:p[0],clientY:p[1],bubbles:true}));"
            "ev('pointerdown',1)}",
            pt,
        )
        q.tick(1)
        q.r(
            "p=>{const c=g.canvas;const ev=(t,b)=>c.dispatchEvent(new PointerEvent(t,{pointerId:21,pointerType:'mouse',"
            "isPrimary:true,button:0,buttons:b,clientX:p[0],clientY:p[1],bubbles:true}));"
            "ev('pointerup',0)}",
            pt,
        )
        for _ in range(3):
            q.tick(1)
            q.r("drawModal()")
            print("    · traza:", q.r("()=>[g.controls.mouse.clicked,JSON.stringify(g.controls.mouse.clickAt),s.supplyModal&&s.supplyModal.pick,g.controls.sampler.mode,g.mouse.w,g.mouse.h]"), flush=True)
    # El panel sólo reparte sus teclas cuando se vuelve a dibujar.
    q.r("drawModal()")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    ap.add_argument("--banco", action="store_true")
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
            boot(a)
            lobby(a)
            o = propose(a, 880522)
            rx(a, [o])
            join(a)
            bind(a)
            arrive(b, [o])
            for q in (a, b):
                setup(q)
                q.r("()=>{s.cargarCuerpo(s.sistema.porId[s.sistema.inicio]);steps(3);return s.cuerpo.id}")
                q.ok("s.planet&&s.player.onGround")
            for q in (a, b):
                setup(q)
            bus([a, b])
            bus([a, b])
            radio([a, b], 6)
            home(a)
            verify_pair(a, b)
            # Amistad de verdad, por el hilo: la propuesta y el botón del mensaje.
            thread(a, "Iria")
            act(a, "askFriend")
            bus([a, b])
            thread(b, "Mar")
            act(b, "acceptFriend", card=True)
            bus([a, b])
            assert a.r("L.friends.of(byOf('Iria')).friend") is True

            # 1.6.6 · El hilo abre una ventana del DOM que **para la escena**: se
            # cierra antes de volver al juego o la mochila no responde al dedo.
            for q in (a, b):
                q.r("()=>{const c=g.crew?.chatDesk;if(c?.active)c.close();g.mouse.down=g.mouse.clicked=false;return 1}")
            a.r("()=>{s.inventario.slots.fill(null);s.inventario.add('scrap',10);s.workshop.credits=100;return [bag('scrap')]}")
            b.r("()=>{s.inventario.slots.fill(null);return 1}")
            print("  · radio de Mar:", a.r("JSON.stringify([...L.radio.peers.keys()])"), flush=True)
            a.r("by=>place(by,s.player.x+60,s.player.y)", a.r("byOf('Iria')"))
            radio([a, b], 3)
            print("  · a ≤ 5 bloques de Iria:", a.r("H.targets().map(t=>t.name)"),
                  "· motivo:", a.r("H.why(byOf('Iria'))"),
                  "· pose:", a.r("JSON.stringify([H.pose(),L.radio.peers.get(byOf('Iria'))&&[L.radio.peers.get(byOf('Iria')).x,L.radio.peers.get(byOf('Iria')).y]])"), flush=True)

            # 1 · Menú de la mochila: el hueco de chatarra y «Entregar en mano».
            assert a.r("openMenu()") == "grid"
            m = a.r("pickGive()")
            print("  · menú de entrega:", m, flush=True)
            assert m and m[0] == "give" and m[2] == ["Iria"], m
            if v.shots:
                a.photo("70-entrega-menu")
            print("  · teclas dibujadas:", a.r("drawModal()"), flush=True)
            a.r("window.MR=modalRects()")
            print("  · teclas del panel:", a.r("MR"), flush=True)

            # 2 · Elegir destinatario y enviar PULSANDO el botón del panel.
            a.r("drawModal()")
            print("  · clic lógico:", a.r("()=>{const c=g.controls,d=s.supplyModal;window.__m=(r)=>[c.mouse.overRect(r),c.clicked,JSON.stringify(c.clickAt)];return __m(d.rects[0])}"), flush=True)
            # 1.6.6 · La pila tiene diez: el panel pregunta cuántas salen.
            print("  · paso del panel:", a.r("()=>[s.supplyModal.step,s.supplyModal.amount,s.supplyModal.max]"), flush=True)
            if v.shots:
                a.photo("70b-entrega-cantidad")
            assert a.r("s.supplyModal.step") == "amount"
            # Se dan cuatro de las diez: el panel baja de uno en uno con el dedo.
            for _ in range(6):
                click_rect(a, "s.supplyModal.rects.find(r=>r.key==='less')", "menos")
            assert a.r("s.supplyModal.amount") == 4, a.r("s.supplyModal.amount")
            click_rect(a, "s.supplyModal.rects.find(r=>r.key==='ok')", "listo")
            assert a.r("()=>[s.supplyModal.step,s.supplyModal.amount]") == ["who", 4]
            a.r("drawModal()")
            click_rect(a, "s.supplyModal.rects.find(r=>r.key==='to:'+byOf('Iria'))", "destinatario")
            print("  · elección:", a.r("()=>[s.supplyModal.pick!=='' ,s.supplyModal.focus]"), flush=True)
            if v.shots:
                a.photo("71-entrega-destinatario")
            print("  · antes de enviar:", a.r("()=>[s.supplyModal&&s.supplyModal.kind,drawModal()]"), flush=True)
            if a.r("s.supplyModal?1:0"):
                click_rect(a, "s.supplyModal.rects.find(r=>r.key==='send')", "enviar")
            print("  · tras enviar: modal =", a.r("s.supplyModal?[s.supplyModal.kind,s.pack.note]:null"),
                  "· ofertas =", len(a.r("H.sync().offers")), flush=True)

            # 3 · El mensajero lleva la oferta a Iria. Va por el **historial**
            # (mensaje duradero), no por la radio, que sólo lleva posiciones.
            bus([a, b], 4)
            b.r("()=>{H.sync();return 1}")
            st = b.r("H.state()")
            print("  · Iria ve la oferta:", st["offer"], flush=True)
            assert st["offer"] and st["offer"]["n"] == 4 and st["offer"]["mine"] is False, st

            # 4 · Tarjeta en el hilo, como la lee el jugador.
            thread(b, "Mar")
            b.tick(2)
            print("  · hilo de Iria:", b.r("hiloText()"), flush=True)
            if v.shots:
                b.photo("72-entrega-oferta-en-hilo")
            assert b.p.locator("#wirePrivate .pm-trade").count() == 1

            # 5 · Aceptar con el botón de la tarjeta.
            b.p.locator('[data-personal="tradeTake"]').first.click()
            b.tick(3)
            print("  · tras aceptar: chatarra en Iria =", b.r("bag('scrap')"),
                  "· estado =", b.r("H.state()")["offer"], flush=True)

            # La respuesta viaja por el historial, como la oferta.
            bus([a, b], 4)
            a.r("H.sync()")
            print("  · chatarra en Mar =", a.r("bag('scrap')"), flush=True)
            if v.shots:
                b.photo("73-entrega-recibida")

            ok = b.r("bag('scrap')") == 4 and a.r("bag('scrap')") == 6
            print("\nRESULTADO:", "LA ENTREGA FUNCIONA" if ok else "LA ENTREGA ESTÁ ROTA", flush=True)
            for q in (a, b):
                q.ctx.close()
    assert not errs, errs




def banco():
    """Banco de pruebas: abrir manteniendo el logo, marcar mejoras y ver que sólo
    tocan la expedición siguiente. Se juega en el menú principal, como el dedo."""
    ap = argparse.ArgumentParser()
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    ap.add_argument("--banco", action="store_true")
    v = ap.parse_args()
    errs = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td, ZipFile(v.xdc) as z:
        raw = z.read("index.html")
        with sync_playwright() as pw:
            X = pw.chromium.launch()
            f = Path(td) / "index.html"
            f.write_bytes(raw)
            f.with_name("webxdc.js").write_text("/* sin red */")
            q = Run(X, f, "keys", errs, None, True)
            q.r("()=>{window.g=VOYAGER;return 1}")
            q.tick(2)
            q.ok("g.engine.scene===g.title")
            # 1 · El logotipo se mantiene pulsado cinco segundos de reloj.
            rect = q.r("JSON.stringify(g.title.logoRect)")
            print("  · logotipo:", rect, flush=True)
            assert rect and rect != "null", rect
            q.r(
                "()=>{const r=g.title.logoRect,m=g.controls.mouse;"
                "m.over=true;m.x=r.x+r.w/2;m.y=r.y+r.h/2;m.down=true;m.enabled=true;return 1}"
            )
            q.r("()=>{for(let i=0;i<304;i++)steps(1);return [g.title.logoHold,g.title.banco?1:0]}")
            assert q.r("g.title.banco?1:0") == 1, "el banco no se abrió"
            q.r("()=>{g.controls.mouse.down=false;steps(2);return 1}")
            print("  · abierto con el logo mantenido; rectángulos:",
                  q.r("g.title.bancoRects.length"), flush=True)
            if v.shots:
                q.p.screenshot(path=str(v.shots / "80-banco.png"))
            # 2 · Se marcan la salud del EVA, los filtros, el Alcaudón y la munición.
            ids = q.r("()=>__modules['src/game/banco.js'].SWITCHES.map(s=>s.id)")
            for want in ("eva:health", "env:cold", "ac", "ammo"):
                i = ids.index(want)
                q.r(
                    "i=>{const b=g.title,c=g.controls,r=b.bancoRects[i];"
                    "c.mouse.over=true;c.mouse.x=r.x+8;c.mouse.y=r.y+r.h/2;"
                    "c.mouse.clicked=true;c.mouse.clickAt={x:c.mouse.x,y:c.mouse.y};c.mouse.clickLeft=6;"
                    "steps(2);return 1}",
                    i,
                )
            flags = q.r("()=>__modules['src/game/banco.js'].bancoFlags()")
            print("  · marcado:", {k: v2 for k, v2 in flags.items() if v2}, flush=True)
            assert flags["eva:health"] and flags["env:cold"] and flags["ac"] and flags["ammo"]
            # 3 · «Listo» cierra el panel y el menú sigue donde estaba.
            foot = q.r("()=>__modules['src/game/banco.js'].bancoFootAt()")
            q.r(
                "i=>{const b=g.title,c=g.controls,r=b.bancoRects[i];"
                "c.mouse.over=true;c.mouse.x=r.x+8;c.mouse.y=r.y+r.h/2;"
                "c.mouse.clicked=true;c.mouse.clickAt={x:c.mouse.x,y:c.mouse.y};c.mouse.clickLeft=6;"
                "steps(2);return 1}",
                foot,
            )
            assert q.r("g.title.banco") is None
            # 4 · La expedición siguiente lo recibe todo; el aviso lo dice.
            q.r("()=>{g.state.seed=424242;g.enterExpedition(null);return 1}")
            q.wait("g.play.player&&g.play.player.onGround")
            got = q.r(
                "()=>{const s=g.play,w=__modules['src/game/eva_upgrades.js'];"
                "return [s.workshop.levels.health,s.workshop.env.cold,!!s.alcaudon.installed,"
                "s.alcaudon.missiles,w.shotLimit(s.workshop.levels)]}"
            )
            print("  · aplicado a la partida nueva: salud, filtro, Alcaudón, misiles, "
                  "cargador =", got, flush=True)
            assert got[0] == 3 and got[1] is True and got[2] is True and got[3] > 0
            # Sin el interruptor del cargador, el techo es el de fábrica.
            assert got[4] == q.r("()=>__modules['src/game/eva_upgrades.js'].SHOT_LIMIT")
            assert q.r("()=>g.play.hud.toasts.some(t=>/Banco/.test(t.text||t.msg||''))")
            # Al volver al menú queda el autoguardado, en su espacio y sin tocar
            # los tres espacios manuales.
            autos = q.r("()=>{const s=g.saves,ok=g.play.autosave();"
                        "return [ok,!!s.autoRecord(),s.slots.filter(Boolean).length]}")
            print("  · autoguardado:", autos, flush=True)
            assert autos[0] is True and autos[1] is True and autos[2] == 0
            print("\nRESULTADO: EL BANCO DE PRUEBAS FUNCIONA", flush=True)
            q.ctx.close()
            X.close()
    assert not errs, errs


if __name__ == "__main__":
    if "--banco" in __import__("sys").argv:
        banco()
    else:
        main()
