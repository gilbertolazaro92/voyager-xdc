#!/usr/bin/env python3
"""Voyager 1.0 · Ver al compañero desde otro motor. El arnés separa directo e
historial. Sólo se preparan el origen, las posiciones junto a la veta/rampa y la
hora de las fotos. La herramienta, el vuelo, el atraque y el dibujo son los del XDC.
"""

import argparse, hashlib, json, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from muelle_compartido_web import pilot, boot, join, lobby, hear, frames, rx, outgoing
from travesia_web import bind, board, photo, digsend, place, SOLO
from franjas_web import ORIGIN
from puestos_web import land
from termoxita_web import P as AIM


def packet(raw):
    return json.loads(bytes(raw))


def give(a, b):
    batch = frames(a)
    assert batch and all(len(z) <= 3072 for z in batch), (
        a.mode,
        a.r("[s.yard?.stage,s.ship.phase]"),
    )
    hear(b, batch)
    return [packet(x) for x in batch]


KIT = r"""()=>{window.peer=()=>L.radio.here()[0];window.fx=M('live_motion');
window.contact=()=>peer()&&fx.contactInk(peer(),s.planet);window.hull=()=>fx.hullInk(peer(),s.time,.8);
window.viewSuit=()=>{const p=peer();const make=fresh=>{const v=document.createElement('canvas');v.width=224;v.height=160;const c=v.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;L.radio.fieldSuits(c,s,{feet:[{p:{...p,fresh},x:104,y:92}]});return c.getImageData(0,0,224,160).data};
const live=make(p.fresh),dry=make(false),goal=contact();let diff=0,cracks=0,jet=0,beam=0;
for(let i=0;i<live.length;i+=4){if(live[i]===dry[i]&&live[i+1]===dry[i+1]&&live[i+2]===dry[i+2]&&live[i+3]===dry[i+3])continue;diff++;let x=i/4%224,y=Math.floor(i/4/224);if(goal&&Math.abs(x-104-goal.dx)<9&&Math.abs(y-92-goal.dy)<9&&live[i]===53&&live[i+1]===67&&live[i+2]===69)cracks++;if(live[i]===55&&live[i+1]===137&&live[i+2]===181)jet++;if(live[i]===255&&live[i+1]===255&&live[i+2]===255)beam++;}
return {diff,cracks,jet,beam}};
window.dock=()=>{const p=L.radio.docked()[0];return p?{...fx.deckApproach(p),u:p.u,stage:p.yard}:null};
window.setAge=ms=>{const p=L.radio.peers.values().next().value;const delta=p.at+ms-performance.now();if(delta<-.0001)throw Error('Ya pasó el límite');qa.elapsed(Math.max(0,delta))};
window.stock=()=>[s.ship.fuel,s.player.jetFuel,s.player.health,s.workshop.credits,s.inventario.toJSON(),s.bodega.toJSON()];}"""


def suite(td, raw, X, W, errs, shots):
    a = pilot(td, raw, X, "keys", "Mar", True, errs, shots)
    b = pilot(td, raw, W, "touch", "Iria", True, errs, shots)
    solos = [q.r(SOLO) for q in [a, b]]
    for q in [a, b]:
        boot(q, [ORIGIN])
        lobby(q)
        join(q)
        bind(q)
        q.r(KIT)
    b.r("g.setLanguage('en')")
    board(a)
    a.act("A")
    a.ok("s.yard.stage==='release'")
    a.tick(112)
    give(a, b)
    b.tick(7)
    departing = b.r("dock()")
    assert (
        departing and departing["stage"] == "release" and 0.20 < departing["u"] < 0.85
    ), departing
    photo(b, "01-salida-desde-D0")
    a.wait("s.yard.stage==='hold'")
    a.tick(9)
    give(a, b)
    b.ok("!dock() && s.yard.walk")
    a.act("A")
    a.tick(50)
    give(a, b)
    b.tick(7)
    one = b.r("dock()")
    a.tick(65)
    give(a, b)
    b.tick(7)
    two = b.r("dock()")
    assert (
        one["stage"] == two["stage"] == "capture"
        and one["u"] < two["u"]
        and one["y"] < two["y"]
        and one["scale"] < two["scale"]
    ), (one, two)
    a.wait("s.yard.stage==='berth'")
    a.tick(10)
    give(a, b)
    b.ok("dock().u===1&&hull().gear===1&&hull().engine===0")
    board(b)
    b.act("A")
    b.wait("s.yard.stage==='hold'")
    a.act("A")
    a.tick(65)
    give(a, b)
    b.tick(7)
    b.ok("L.radio.exterior().length===1&&hull().tilt<0&&hull().engine>0")
    photo(b, "02-vista-exterior")
    a.wait("s.yard.stage==='hold'")
    a.act("S")
    a.choose("P0")
    a.key("Enter")
    a.ok("!!s.viaje")
    a.tick(12)
    give(a, b)
    b.ok("!peer()&&!L.radio.exterior().length")
    a.wait("!s.viaje&&s.cuerpo.id==='P0'")
    b.act("S")
    b.travel("P0")
    land(a)
    land(b)
    print(
        "Muelle: salida desde D0, dos muestras de aproximación, atraque en reposo y vista exterior. Oculto en tránsito.",
        one,
        two,
        flush=True,
    )
    for q in [a, b]:
        q.r("g.setZoom(1);s.hora=13")
        q.r(AIM)
        q.ok("!!surf")
        q.r("s.hud.toasts.length=0")
    a.r("stand(surf)")
    b.r("stand({x:surf.x-45})")
    a.tick(12)
    b.tick(12)
    a.r("qa.reject=true")
    a.tick(72)
    give(a, b)
    b.tick(8)
    b.ok("!contact() && peer().kind==='eva'")
    # Entregar también la posición de Iria antes del gesto: el fixture trasladó los pies a la veta.
    b.tick(73)
    give(b, a)
    a.tick(8)
    pt = a.r("point(surf.x,surf.ty*16-6)")
    a.p.mouse.move(*pt)
    a.tick(8)
    a.ok("s.rayo?.cerca&&s.rayo.item==='termoxita'&&!s.rayo.disparando")
    before = b.r("stock()")
    target = a.r("[surf.tx,surf.ty]")
    a.p.mouse.down()
    a.tick(19)
    give(a, b)
    b.tick(7)
    early = b.r("contact()")
    assert early and [early["tx"], early["ty"]] == target, early
    low = b.r("viewSuit()")
    a.tick(43)
    delivered = give(a, b)
    b.tick(7)
    late = b.r("contact()")
    ink = b.r("viewSuit()")
    assert (
        0.08 < early["progress"] < late["progress"] < 1
        and ink["cracks"] > low["cracks"] > 0
        and ink["beam"] > 0
        and ink["diff"] > 40
    ), (early, late, low, ink)
    photo(b, "03-mineria-en-directo")
    b.r("setAge(499)")
    assert b.r("contact().progress") == late["progress"]
    xy = b.r("[peer().x,peer().y]")
    b.r("qa.elapsed(1)")
    b.ok("!contact()&&!peer().fresh&&L.radio.peers.size===1")
    assert b.r("viewSuit()")["diff"] == 0 and b.r("[peer().x,peer().y]") == xy
    assert b.r("stock()") == before
    # La parada gana a cualquier muestra anterior; el reloj del receptor no termina el trabajo.
    a.p.mouse.up()
    a.tick(3)
    stops = give(a, b)
    assert "d" not in stops[-1]["anim"]
    b.ok("!contact() && s.planet.tileAt(surf.tx,surf.ty)===15")
    hear(b, [list(json.dumps(delivered[-1]).encode())])
    b.ok("!contact()")
    a.p.mouse.down()
    a.tick(29)
    give(a, b)
    b.ok("!!contact()")
    a.key("Escape")
    give(a, b)
    b.ok("!contact()")
    a.ok("s.paused")
    a.p.mouse.up()
    a.key("Escape")
    a.tick(3)
    # El último haz no rompe en el observador. Sólo el evento duradero cambia el terreno.
    a.p.mouse.move(*a.r("point(surf.x,surf.ty*16-6)"))
    a.tick(3)
    a.p.mouse.down()
    a.tick(18)
    # Los dos están accionando su propia broca a la vez. Usar un bloque próximo real en el táctil.
    b.r(
        """()=>{const p=s.planet,e=s.player;let pick;for(const dx of [19,25,30,33]){const x=e.x+dx,y=p.surfaceAt(x)+6,v=s.drillPoint(x,y,e);if(v?.clase==='tile'&&v.cerca&&v.tx!==surf.tx){pick=[x,y];break;}}if(!pick)throw Error('sin segundo bloque');const [x,y]=point(...pick);window.touchRock=t=>g.canvas.dispatchEvent(new PointerEvent(t,{pointerId:45,pointerType:'touch',isPrimary:true,button:0,buttons:t==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));touchRock('pointerdown')}"""
    )
    b.tick(13)
    give(b, a)
    give(a, b)
    for q in [a, b]:
        q.tick(5)
        state = q.r(
            "()=>({local:s.minando?.tx,fire:s.rayo?.disparando,remote:contact()?.tx,pose:peer()?.anim?.d,at:[peer()?.x,peer()?.y],aim:s.rayo?.clase})"
        )
        assert (
            state.get("fire")
            and state.get("local") is not None
            and state.get("remote") is not None
            and state["local"] != state["remote"]
        ), (q.mode, state)
        assert q.r("viewSuit()")["beam"] > 0
    photo(b, "07-dos-brocas")
    b.r("touchRock('pointerup')")
    b.tick(3)
    give(b, a)
    a.ok("!contact()&&s.rayo.disparando")
    b.ok("!s.minando&&!D.book.pendingCount")
    print(
        "Dos mineros a la vez: cada pantalla dibuja el haz del otro mientras su propia broca trabaja en otro bloque. Soltar en el táctil no detiene al compañero.",
        flush=True,
    )
    a.wait("s.planet.tileAt(surf.tx,surf.ty)===0")
    a.p.mouse.up()
    a.tick(3)
    give(a, b)
    b.ok("!contact() && s.planet.tileAt(surf.tx,surf.ty)===15")
    a.ok("s.inventario.count('termoxita')===5&&D.book.pendingCount===1")
    dig = digsend(a)
    assert len(dig["cells"]) == 1
    rx(b, [dig, dig])
    rx(a, [dig, dig])
    b.ok("!s.planet.tileAt(surf.tx,surf.ty) && s.inventario.count('termoxita')===0")
    assert b.r("stock()") == before
    print(
        "Broca: progreso",
        early["progress"],
        "→",
        late["progress"],
        "; píxeles de grieta",
        low["cracks"],
        "→",
        ink["cracks"],
        "; núcleo del haz",
        ink["beam"],
        "px. A 499 ms sin avance; a 500 ms apagado; orden viejo y pausa no lo reencienden. Una celda, cinco minerales / cero.",
        flush=True,
    )
    # El WebKit táctil pasa a ser emisor: stick arriba sostenido, no una pose fabricada.
    b.r(
        """()=>{const b=g.touch.stickBase,[x,y]=xy({x:b.x,y:b.y-34});window.lift=t=>g.canvas.dispatchEvent(new PointerEvent(t,{pointerId:47,pointerType:'touch',isPrimary:true,button:0,buttons:t==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));lift('pointerdown')}"""
    )
    b.tick(51)
    b.ok("s.player.power>.3 && !s.player.onGround")
    give(b, a)
    a.tick(7)
    a.ok("peer().anim.e[2]>30&&peer().anim.e[1]>0")
    jets = a.r("viewSuit()")
    assert jets["diff"] > 10 and jets["jet"] > 0, jets
    photo(a, "04-mochila-en-vuelo")
    a.r("setAge(500)")
    assert a.r("viewSuit()")["diff"] == 0
    b.r("lift('pointerup')")
    b.tick(4)
    give(b, a)
    a.ok("peer().fresh&&!peer().anim.e[2]")
    b.wait("s.player.onGround")
    print(
        "Mochila: WebKit → Chromium; empuje real del stick, postura de vuelo y llama con",
        jets["jet"],
        "píxeles azules exclusivos; cese por soltar o a 500 ms.",
        flush=True,
    )
    # Nave real, con observadora a pie en la misma superficie.
    a.r("s.player.putOnSurface(s.ship.doorFoot)")
    a.act("B")
    a.wait("s.ship.phase==='ready'")
    b.p.set_viewport_size({"width": 960, "height": 620})
    b.r("g.setZoom(.75);steps(4);stand({x:s.ship.x-75})")
    b.tick(12)
    a.act("A")
    a.tick(69)
    give(a, b)
    b.tick(7)
    b.ok("peer().kind==='ship' && hull().gear>.98 && hull().leftPower>0")
    photo(b, "05-despegue")
    a.wait("s.ship.phase==='flight'")
    a.p.keyboard.down("ArrowRight")
    a.tick(34)
    sends = give(a, b)
    b.tick(7)
    flight = b.r("hull()")
    assert (
        flight["gear"] == 0
        and flight["tilt"] < -0.01
        and flight["leftPower"] != flight["rightPower"]
        and abs(flight["rcs"]) > 0.05
    ), flight
    photo(b, "06-vuelo-Alondra")
    b.r("setAge(499)")
    b.ok("hull().engine>0")
    b.r("qa.elapsed(1)")
    b.ok("hull().engine===0 && hull().rcs===0")
    a.p.keyboard.up("ArrowRight")
    a.key("Escape")
    a.ok("s.paused")
    give(a, b)
    b.ok("peer().fresh && hull().engine===0")
    fuel = a.r("s.ship.fuel")
    a.tick(50)
    assert a.r("s.ship.fuel") == fuel
    a.key("Escape")
    a.act("A")
    a.wait("s.ship.phase==='landed'")
    a.tick(9)
    landings = give(a, b)
    hs = [m["anim"]["h"] for m in landings if m.get("anim")]
    assert (
        any(0 < h[0] < 100 for h in hs)
        and any(h[3] > 25 and h[0] == 100 for h in hs)
        and b.r("hull().gear") == 1
        and b.r("hull().engine") == 0
    )
    print(
        "Alondra: ignición → tren recogido → vuelo",
        [flight[k] for k in ("tilt", "leftPower", "rightPower", "rcs")],
        "→ frenado, descenso, compresión y posado. Los chorros cesan por pausa y pérdida; combustible del piloto quieto en pausa.",
        flush=True,
    )
    # Una tercera incorporación sólo lee el terreno duradero: ni avatar ni herramientas retrospectivas.
    c = pilot(td, raw, X, "pad", "Noa", False, errs, shots)
    boot(c, [ORIGIN, dig, dig])
    lobby(c)
    join(c)
    bind(c)
    place(c, "P0")
    c.ok("!L.radio.ch&&!L.radio.peers.size&&!qa.rtOpen")
    c.ok(f"!s.planet.tileAt({target[0]},{target[1]})&&!s.inventario.count('termoxita')")
    c.ctx.close()
    assert all(
        "anim" not in x and x.get("op") != "pose" for q in [a, b] for x in outgoing(q)
    )
    assert [a.r(SOLO), b.r(SOLO)] == solos
    a.ctx.close()
    b.ctx.close()
    print(
        "Tercer perfil sin directo e historial repetido: sólo el hueco. Ranuras de Individual intactas.",
        flush=True,
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument("--shots", type=Path)
    o = p.parse_args()
    errs = []
    if o.shots:
        o.shots.mkdir(parents=True, exist_ok=True)
    with ZipFile(o.xdc) as z:
        raw = z.read("index.html")
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        a = pw.chromium.launch()
        b = pw.webkit.launch()
        print(
            "Animaciones 1.0",
            hashlib.sha256(o.xdc.read_bytes()).hexdigest(),
            a.version,
            b.version,
            flush=True,
        )
        try:
            suite(Path(t), raw, a, b, errs, o.shots)
        finally:
            a.close()
            b.close()
            print("Excepciones de página o solicitudes externas:", errs, flush=True)
    assert not errs, errs


if __name__ == "__main__":
    main()
