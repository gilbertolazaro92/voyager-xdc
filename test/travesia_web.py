#!/usr/bin/env python3
"""Candidata real en WebViews independientes. Las provisiones y las posiciones
microscópicas de los ensayos de terreno son fixtures; los trayectos D0/Atlas,
las compras, el impacto, la instalación y el barrido de colisión son los del juego.
El puente no es un cliente de chat ni sustituye dos cuentas/dispositivos reales."""

import argparse, hashlib, json, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, INIT
from muelle_compartido_web import (
    pilot,
    boot,
    rx,
    outgoing,
    frames,
    hear,
    lobby,
    press,
    propose,
    join,
)
from cruce_web import select, jump
from puestos_web import land

BIND = """()=>{window.M=k=>__modules['src/game/'+k+'.js'];window.L=g.crew;window.F=L.fleet;window.D=L.ground;window.mine=(x,y)=>{const tile=s.planet.tileAt(x,y);return s.romperTile({tx:x,ty:y,tile,item:M('mining').tileDrop(tile)},s.player)};window.atlas=()=>F.site(s);window.view=()=>{const v=atlas();return [v.mode,v.owner?.name||null,v.label,v.active.map(z=>z.name)]};window.bag=()=>s.inventario.toJSON();window.matrix=async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',s.planet.tiles)),b=>b.toString(16).padStart(2,'0')).join('');window.hideFlight=()=>window.dispatchEvent(new Event('pagehide'))}"""
SOLO = "JSON.stringify([localStorage.getItem(g.saves.key),localStorage.getItem(g.saves.key+'.cross.1'),localStorage.getItem(g.saves.key+'.imports.1'),localStorage.getItem('voyager.state.v1')])"


def options():
    p = argparse.ArgumentParser()
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument("--shots", type=Path)
    p.add_argument("--suite", choices=["viaje", "colonia", "todo"], default="todo")
    return p.parse_args()


def bind(q):
    q.r(BIND)


def arrive(q, h):
    boot(q, h)
    lobby(q)
    press(q, "join")
    q.ok("g.crew.active&&g.engine.scene===s")
    bind(q)


def reload(q, h=()):
    q.p.reload()
    q.r(INIT)
    q.bind_pad() if q.mode == "pad" else None
    arrive(q, h)


def board(q):
    q.advance("s.ship.doorFoot")
    q.act("B")
    q.ok("s.yard.stage==='board'")
    q.wait("s.yard.stage==='berth'")


def launch(q):
    q.act("A")
    q.ok("s.yard.stage==='release'")
    q.wait("s.ship.canNavigate")
    q.act("S")
    q.ok("s.mapaAbierto")


def regen(q, name):
    q.r("() => { s.supplyModal=null;g.cancelHeld();steps(2); }")
    q.ok("!s.supplyModal")


def facility(q, node, panel):
    q.door(node)
    q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x")
    q.act("B")
    q.ok(f"s.supplyModal.kind==='{panel}'")


def atlasbtn(q, k):
    btn = q.p.locator('#fleetDesk [data-k="' + k + '"]')
    assert btn.is_visible() and btn.is_enabled(), k
    if q.mode == "pad":
        btn.focus()
        q.pad(0)
    elif q.mode == "touch":
        btn.tap()
        q.tick(2)
    else:
        btn.click()
        q.tick(2)


def openpanel(q):
    if q.r("s.mapaAbierto"):
        q.hit("s.fleetRect")
    else:
        if not q.r("s.paused"):
            q.key("Escape")
        q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='fleet')]")
    q.ok("L.console.active")


def closepanel(q):
    atlasbtn(q, "back")
    q.ok("!L.console.active")
    if q.r("s.paused"):
        q.key("Escape")


def photo(q, name):
    if q.shots:
        q.p.screenshot(path=str(q.shots / (name + ".png")))


def kit(s):
    return s.r("s.inventario.count('habkit')")


def ship_state(q):
    return q.r(
        "[s.starId,s.cuerpo.id,s.reactor.charge,s.ship.fuel,s.workshop.credits,s.workshop.levels.health,s.inventario.total()]"
    )


def events(q, op):
    q.r("()=>{F.wait=0;D.waitUntil=0;L.nextPost=0;}")
    q.r("F.pump()")
    return [a for a in outgoing(q) if a.get("op") == op]


def tunnel(q):
    return q.r(
        """()=>{const P=s.planet;for(let x=8;x<P.widthTiles-8;x++){for(let y=P.heightMap[x]+7;y<P.heightTiles-10;y++){let ok=true;for(let j=0;j<5;j++)for(let i=0;i<5;i++){const tile=P.tileAt(x+i,y+j);if(!['stone','dirt'].includes(M('mining').tileDrop(tile))||M('vestige_sites').fixedFoot(s,x+i,y+j)||M('habitat').buriedFoot(s,x+i,y+j))ok=false;}if(ok)return [x,y];}}throw Error('sin galería');}"""
    )


def passage(q, loc):
    return q.r(
        """([x,y])=>{const a=s.player,P=s.planet,m=M('actor_terrain');a.x=(x+.5)*16;a.y=(y+4)*16;a.vx=48;a.vy=0;a.onGround=true;const xx=a.x;if(m.occupied(P,a.x,a.y,a.w,a.h))throw Error('sigue cerrado');for(let i=0;i<75;i++)m.moveSuit(a,1/60);return [xx,a.x,a.onGround,m.occupied(P,(x+5.5)*16,a.y,a.w,a.h)];}""",
        loc,
    )


def departure(td, raw, A, B, errors, shots, invert=False):
    td.mkdir(exist_ok=True, parents=True)
    a = pilot(td, raw, A, "keys", "Ada", True, errors, shots)
    b = pilot(td, raw, B, "touch", "Luz", False, errors, shots)
    solos = [q.r(SOLO) for q in [a, b]]
    maker, visitor = (b, a) if invert else (a, b)
    boot(maker)
    lobby(maker)
    offer = propose(maker, 123456789)
    rx(maker, [offer])
    join(maker)
    bind(maker)
    arrive(visitor, [offer])
    b.ok("!L.radio.ch&&!s.reactor.installed&&s.workshop.credits===0")

    # Sólo se aprovisiona el precio, NO niveles ni reactor equipado. Compra y recarga reales.
    a.r(
        "s.workshop.credits=23;s.inventario.add('iolite',30);s.inventario.add('termoxita',60)"
    )
    a.door("H0")
    a.door("B")
    facility(a, "B-01", "workbench")
    assert a.r("M('supply_logic').fitUpgrade(s,'health')") == ""
    regen(a, "EVA")
    a.door("B")
    a.door("H0")
    a.door("D0")
    facility(a, "M-01", "shipyard")
    assert a.r("M('reactor_model').buyCore(s)") == ""
    regen(a, "RI")
    a.door("D0")
    board(a)
    b.ok(
        "s.yard.walk&&s.player.maxHealth===100&&!s.reactor.installed&&s.ship.fuel===100"
    )
    assert (
        a.r(
            "M('reactor_model').installCore(s,s.inventario.slots.findIndex(o=>o?.id==='reactorCore'))"
        )
        == ""
    )
    a.r("s.supplyModal={kind:'systems'}")
    assert a.r("M('reactor_model').rechargeCore(s).n") == 60
    regen(a, "carga")
    launch(a)
    # Invitación, aceptación, retirada: sólo una marca privada. Selección solar real.
    a.choose("P0")
    openpanel(a)
    atlasbtn(a, "send")
    routes = events(a, "route")
    assert routes and routes[-1]["body"] == "P0"
    route = routes[-1]
    rx(a, [route])
    closepanel(a)
    rx(b, [route])
    before = ship_state(b)
    openpanel(b)
    atlasbtn(b, "pin-" + route["id"])
    assert ship_state(b) == before
    b.ok("!s.viaje&&F.mark.body==='P0'")
    photo(b, "01-rumbo-sin-directo")
    closepanel(b)
    # Se conserva tanto el último aviso como la marca privada, sin que el emisor vuelva a enviarlos.
    b.r("hideFlight()")
    reload(b, [offer, route])
    b.ok(
        "F.book.routes().length===1&&F.mark.star==='G00'&&F.mark.body==='P0'&&s.yard.walk&&!s.viaje"
    )
    assert ship_state(b) == before
    openpanel(a)
    atlasbtn(a, "withdraw")
    withd = events(a, "route")[-1]
    rx(a, [withd])
    rx(b, [withd, route, withd])
    closepanel(a)
    b.ok("!F.book.routes().length&&F.mark.body==='P0'")
    board(b)
    launch(b)
    select(a, 1)
    # El primer intento no se paga si no cabe el diario personal.
    a.r(
        "()=>{window.put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===L.pilotKey)throw Error('cuota');return put.call(this,k,v);};}"
    )
    jump(a)
    a.ok("!s.viaje&&s.reactor.charge===60&&s.galView.detail.error==='storage'")
    a.r("()=>{Storage.prototype.setItem=put;}")
    jump(a)
    a.tick(40)
    pre = a.r(
        "[s.starId,s.viaje.t,s.reactor.charge,s.viaje.paid,s.course.space.length]"
    )
    assert pre[0] == "G00" and 0.3 < pre[1] < 1.45 and pre[2:] == [40, 20, 0], pre
    a.r("hideFlight()")
    a.tick(70)
    assert a.r("s.viaje.t") == pre[1]
    photo(a, "02-salto-en-pausa")
    a.p.reload()
    a.r(INIT)  # todavía no entra
    b.travel("P0")
    land(b)
    w = b.r(
        "[s.starId,s.cuerpo.id,s.cuerpo.name,s.planet.widthTiles,s.planet.heightTiles]"
    )
    pos = tunnel(b)
    b.r("qa.reject=true")
    assert all(
        b.r(
            "([x,y])=>Array.from({length:20},(_,i)=>mine(x+i%5,y+Math.floor(i/5)))", pos
        )
    )
    b.ok("D.book.pendingCount===20")
    openpanel(b)
    panel = b.p.locator("#fleetDesk .fc-stat").inner_text()
    assert "Sin directo" in panel and "20 excavaciones pendientes" in panel
    photo(b, "07-pendientes-sin-directo")
    closepanel(b)
    orig = b.r("matrix()")
    saved = b.r("bag()")
    b.r("localStorage.setItem('qa-reject-history','1');hideFlight()")
    b.p.reload()
    b.r(INIT)
    b.ok("!g.crew.warm&&g.crew.cached")
    lobby(b)
    press(b, "join")
    bind(b)  # sin listener disponible, sólo el origen ya confirmado de este adjunto.
    b.ok(
        "D.book.pendingCount===20&&!L.warm&&F.mark.star==='G00'&&F.mark.body==='P0'&&!F.book.routes().length"
    )
    b.r(
        "localStorage.removeItem('qa-reject-history');window.dispatchEvent(new Event('online'))"
    )
    b.r("()=>qa.boot([])")
    b.ok("L.warm&&qa.nListen===2&&qa.listening")
    b.ok("D.book.pendingCount===20")
    assert b.r("matrix()") == orig and b.r("bag()") == saved
    b.r("qa.reject=false")
    b.r("D.pump(Date.now()+120000)")
    pk = [z for z in outgoing(b) if z.get("cells")][-1]
    assert len(pk["cells"]) == 20
    rx(b, [pk, pk])
    b.ok("!D.book.pendingCount")
    openpanel(b)
    panel = b.p.locator("#fleetDesk .fc-stat").inner_text()
    assert "Sin directo" in panel and "Sin excavaciones pendientes" in panel
    closepanel(b)
    soloB = b.r(SOLO)
    b.ctx.close()
    # A recupera historia con su autor ausente, reanuda desde el origen, no paga en destino.
    arrive(a, [pk, withd, pk, route, offer])
    a.ok("s.starId==='G00'&&s.viaje.crewStar==='G01'&&s.reactor.charge===40")
    after = a.r("s.viaje.t")
    assert pre[1] <= after < pre[1] + 0.12, (pre, after)
    a.wait("s.starId==='G01'&&!s.viaje")
    a.ok(
        "s.reactor.charge===40&&s.course.space.length===1&&s.workshop.levels.health===1"
    )
    a.r("hideFlight()")
    reload(a, [offer, pk, withd, route])
    a.ok("s.starId==='G01'&&!s.viaje&&s.reactor.charge===40")
    select(a, 0)
    jump(a)
    a.wait("s.starId==='G00'&&!s.viaje")
    a.ok("s.reactor.charge===20")
    if a.r("s.cuerpo.id!=='P0'"):
        a.travel("P0")
    elif a.r("s.mapaAbierto"):
        a.key("Escape")
    land(a)
    assert a.r("matrix()") == orig
    trail = passage(a, pos)
    assert trail[1] - trail[0] > 55 and trail[2:] == [True, True], trail
    a.ok("s.inventario.count('stone')===0&&s.inventario.count('dirt')===0")
    if a.shots:
        # El barrido prueba moveSuit a escala real, fuera del bucle de cámara. Mostrar a EVA *en* el hueco, no la imagen anterior de la rampa.
        a.r(
            "s.cam.x=M('util').wrap(s.player.x-g.renderer.worldW/2,s.planet.width);s.cam.y=s.player.y-20-g.renderer.worldH/2;steps(3)"
        )
        photo(a, "03-galeria")
    assert [a.r(SOLO), soloB] == solos
    print(
        "Creadora",
        offer["name"],
        "· D0 → Alondras propias. Mejora EVA 120 / 100. RI-01 comprado/instalado/cargado: 60 → 40 en G01, vuelta separada → 20. Salto",
        pre[1],
        "→",
        after,
        "s. Terreno",
        w,
        "·",
        orig,
        "· barrido",
        trail,
        "· Individual intacto.",
        flush=True,
    )
    a.ctx.close()


def enroll(td, raw, b, mode, name, offer, errors, shots, live=True):
    q = pilot(td, raw, b, mode, name, live, errors, shots)
    arrive(q, [offer])
    return q


def place(q, id):
    q.r("id=>{s.cargarCuerpo(s.sistema.porId[id],false);L.seal(true);steps(2)}", id)
    q.ok("s.ship.free")


def ore(q):
    return q.r(
        "s.heatVeins.filter(v=>s.planet.tileAt(v.tx,v.ty)===15&&!M('vestige_sites').fixedFoot(s,v.tx,v.ty)).map(v=>[v.tx,v.ty])[0]"
    )


def digsend(q):
    q.r("()=>{qa.reject=false;D.waitUntil=0;L.nextPost=0;}")
    q.r("D.pump()")
    return [p for p in outgoing(q) if p.get("cells")][-1]


def install(q, slot=0):
    return q.r(
        """i=>{const h=M('habitat'),p=s.player;s.inventario.add('habkit',1);const slot=s.inventario.slots.findIndex(o=>o?.id==='habkit'),W=s.planet.width;
 for(let d=220+i*190;d<W-150;d+=8){p.putOnSurface((s.ship.x+d)%W);p.facing=1;if(!h.beginPlan(s,slot))throw Error('no plan');if(!s.supplyModal.plan.why&&h.found(s)){s.supplyModal=null;return [s.hab.claim,s.hab.x,s.hab.y];}s.supplyModal=null;}throw Error('sin sitio');}""",
        slot,
    )


def enter_home(q):
    q.r("s.hab.t=1;s.player.putOnSurface(s.hab.x-56);s.player.facing=1;steps(2)")
    q.ok("M('habitat').atHab(s)")
    q.act("B")
    q.ok("s.inside.room==='lock'")
    q.r("s.inside.x=229;s.inside.flash=0")
    q.act("B")
    q.ok("s.inside.room==='bunk'")


def vote(q, pick):
    openpanel(q)
    atlasbtn(q, "vote-" + pick)
    closepanel(q)
    return events(q, "vote")[-1]


def current_pose(q):
    # Muestra real, en binario y por el canal del cliente emisor (no se inserta un actor en la otra escena).
    q.r("L.radio.last=-1e9;L.radio.tickScene(s)")
    return frames(q)


def same_pad(a, b):
    # La primera nave ya posó: la segunda desciende sobre la misma huella viéndola durante toda la maniobra.
    hear(b, current_pose(a))
    b.ok("L.radio.here().some(p=>p.node==='field')")
    b.act("A")
    for _ in range(48):
        hear(b, current_pose(a))
        b.ok("L.radio.here().length===1")
        if b.r("s.ship.phase==='landed'"):
            break
        b.tick(60)
    b.ok(
        "s.ship.phase==='landed'&&Math.abs(L.radio.here()[0].sx-s.ship.x)<.3&&Math.abs(L.radio.here()[0].sy-s.ship.y)<.3"
    )
    b.act("B")
    b.wait("s.ship.free")
    b.tick(12)


def cross_and_board(a, b):
    # Se separan las rampas para que pulsar en la ajena no pueda alcanzar la propia. Preparar sólo las posiciones.
    x = a.r(
        """()=>{const p=s.player,W=s.planet.width;for(let x=80;x<W-120;x+=8){if(Math.abs(M('util').wrapDelta(s.ship.x,x,W))<310)continue;
      if(Array.from({length:81},(_,i)=>p.groundAt(x-32+i)).every(y=>Math.abs(y-p.groundAt(x))<.1))return x;}throw Error('sin tramo llano');}"""
    )
    b.r("x=>{s.ship.x=x;s.ship.y=s.ship.floorY;s.player.putOnSurface(x);}", x)
    a.r("x=>s.player.putOnSurface(x-19)", x)
    hear(a, current_pose(b))
    a.key("ArrowRight", 48)
    crossed = a.r(
        "[s.player.x,L.radio.visible('field')[0]?.x,L.radio.here()[0]?.sx,s.player.onGround,s.ship.free]"
    )
    # La interpolación puede devolver x+una circunferencia: es la misma huella en el planeta cilíndrico.
    width = a.r("s.planet.width")
    assert (
        crossed[0] > x + 8
        and all(
            abs((v - x + width / 2) % width - width / 2) < 0.3 for v in crossed[1:3]
        )
        and crossed[3:] == [True, True]
    ), (x, crossed)
    door = b.r("s.ship.doorFoot")
    a.r("x=>s.player.putOnSurface(x)", door)
    hear(a, current_pose(b))
    a.ok("!s.ship.canBoard(s.player)")
    a.act("B")
    a.ok("s.ship.free&&!s.inside")
    b.ok("s.ship.free")
    a.r("s.player.putOnSurface(s.ship.doorFoot)")
    a.ok("s.ship.canBoard(s.player)")
    a.act("B")
    a.wait("s.ship.phase==='ready'")
    b.ok("s.ship.free")
    a.act("B")
    a.wait("s.ship.free")
    print(
        f"Toma sobre la misma huella, EVA pasó de x={x-19} a {crossed[0]:.1f} por EVA y Alondra en {x}. Sólo embarcó en la rampa propia.",
        flush=True,
    )


def colony(td, raw, A, B, errors, shots):
    a = pilot(td, raw, A, "keys", "Iria", True, errors, shots)
    boot(a)
    lobby(a)
    offer = propose(a, 123456789)
    rx(a, [offer])
    join(a)
    bind(a)
    b = enroll(td, raw, B, "touch", "Mar", offer, errors, shots)
    a.tick(12)
    b.tick(12)
    hear(a, frames(b))
    hear(b, frames(a))
    a.ok("L.radio.visible('D0').some(z=>z.name==='Mar')")
    b.ok("L.radio.visible('D0').some(z=>z.name==='Iria')")
    a.advance("s.ship.doorFoot")
    b.advance("s.ship.doorFoot")
    board(a)
    b.ok("s.yard.walk")
    board(b)
    launch(a)
    launch(b)
    a.travel("P0")
    b.travel("P0")
    land(a)
    same_pad(a, b)
    a.tick(20)
    b.tick(20)
    hear(a, frames(b))
    hear(b, frames(a))
    a.ok("L.radio.visible('field')[0].name==='Mar'&&s.ship.free")
    if a.shots:
        a.key("ArrowLeft", 54)
        hear(a, current_pose(b))
        photo(a, "04-encuentro-en-superficie")
    b.ok("L.radio.here()[0].body==='P0'")
    cross_and_board(a, b)
    pt = ore(a)
    assert pt == ore(b)
    # Sin espacio en el almacenamiento local no se acepta un golpe que vaya a perderse.
    original = a.r("matrix()")
    a.r(
        "()=>{window.put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===L.pilotKey)throw Error('cuota');return put.call(this,k,v);};}"
    )
    assert not a.r("([x,y])=>mine(x,y)", pt)
    a.ok("s.inventario.count('termoxita')===0&&!D.book.pendingCount&&L.storageIssue")
    assert original == a.r("matrix()")
    a.r("()=>{Storage.prototype.setItem=put;L.seal(true);}")
    for q in (a, b):
        q.r("qa.reject=true")
        assert q.r("([x,y])=>mine(x,y)", pt)
        q.ok("s.inventario.count('termoxita')===5&&D.book.pendingCount===1")
    a.r("s.inventario.remove('termoxita',2);hideFlight()")
    reload(a, [offer])
    assert a.r("s.inventario.count('termoxita')") == 3
    da = digsend(a)
    db = digsend(b)
    rx(a, [db, da, db])
    rx(b, [da, da, db])
    assert not a.r("([x,y])=>mine(x,y)", pt)
    # Columna real de roca, puerta y árbol protegidos descartados. La física recibe un hueco de diez bloques justo bajo las botas.
    shaft = a.r(
        """()=>{const P=s.planet,p=s.player;for(let x=12;x<P.widthTiles-12;x++){const xx=(x+.5)*16,yy=p.groundAt(xx),y=Math.round(yy/16);if(Math.abs(yy-16*y)>.02||Math.abs(xx-s.ship.x)<225||P.sheet?.cols.has(x))continue;let ok=true;for(let j=0;j<=10;j++){const it=M('mining').tileDrop(P.tileAt(x,y+j));if(!it||M('vestige_sites').fixedFoot(s,x,y+j))ok=false;}if(ok)return [x,y,xx,yy];}throw Error('sin columna');}"""
    )
    a.r(
        "([x,y,xx,yy])=>{s.player.putOnSurface(xx);s.player.health=100;L.seal(true);if(!L.support(s)?.ids.length)throw Error('sin apoyo');hideFlight();}",
        shaft,
    )
    a.p.reload()
    a.r(INIT)
    b.r("qa.reject=true")
    assert all(b.r("([x,y])=>Array.from({length:10},(_,j)=>mine(x,y+j))", shaft))
    shaftmsg = digsend(b)
    rx(b, [shaftmsg])
    arrive(a, [shaftmsg, offer, db, da])
    a.ok("s.player.crewFall&&!s.player.onGround&&s.player.health===100")
    ys = a.r("s.player.y")
    assert shaft[3] <= ys < shaft[3] + 3
    hp = a.r(
        """([x,y,xx,yy])=>{const p=s.player;for(let i=0;i<600&&!p.onGround;i++)p.stride(1/60,0,false,0);const s1=[p.onGround,p.health,!!p.crewFall,p.y];p.y=p.fallStartY=yy;p.vy=0;p.onGround=false;for(let i=0;i<600&&!p.onGround;i++)p.stride(1/60,0,false,0);return [...s1,p.health];}""",
        shaft,
    )
    assert hp[0] and hp[1] == 100 and not hp[2] and hp[4] < 100, hp
    # Esperar votos es posible desde otro cuerpo. El caso se aísla preparando el lugar, no una colonia prefabricada.
    moon = a.r("s.sistema.bodies.find(b=>b.kind==='luna').id")
    place(a, moon)
    place(b, moon)
    a.r("qa.reject=true")
    b.r("qa.reject=true")
    ca = install(a, 0)
    # B no conoce aún la casa: una excavación auténtica bajo una zapata no se repone al recibir el edificio.
    foot = a.r(
        "()=>{const h=s.hab,x=Math.floor((h.x+M('habitat').FEET[0])/16),y=Math.floor(h.feet[0]/16);return [x,y];}"
    )
    assert not a.r("([x,y])=>mine(x,y)", foot)
    assert b.r("([x,y])=>mine(x,y)", foot)
    foundation = digsend(b)
    rx(a, [foundation])
    rx(b, [foundation])
    a.ok("s.hab&&s.hab.x===" + str(ca[1]))
    assert a.r("([x,y])=>s.planet.tileAt(x,y)", foot) == 0
    b.r("qa.reject=true")
    cb = install(b, 1)
    assert kit(a) == kit(b) == 0
    a.r("qa.reject=false")
    b.r("qa.reject=false")
    pa = events(a, "claim")[-1]
    pb = events(b, "claim")[-1]
    rx(a, [pa])
    rx(b, [pb])
    enter_home(a)
    a.r("s.locker.add('copper',7);s.locker.favorite(0);L.seal(true)")
    rx(a, [pb, pb])
    rx(b, [pa, pa])
    a.ok("!s.inside&&!s.hab")
    b.ok("!s.hab")
    assert a.r("view()[0]") == b.r("view()[0]") == "dispute"
    assert kit(a) == kit(b) == 0
    openpanel(b)
    b.r(
        "document.querySelectorAll('#fleetDesk .fc-section')[1].scrollIntoView({block:'start'})"
    )
    photo(b, "05-acuerdo-lunar")
    closepanel(b)
    v0 = vote(a, ca[0])
    rx(a, [v0])
    rx(b, [v0])
    v1 = vote(b, cb[0])
    rx(a, [v1])
    rx(b, [v1])
    assert a.r("atlas().turn") == b.r("atlas().turn") == 1 and kit(a) == kit(b) == 0
    va = vote(a, cb[0])
    rx(a, [va])
    rx(b, [va])
    b.r("hideFlight()")
    reload(b, [va, v1, pa, v0, pb, offer])
    assert b.r("view()[0]") == "dispute" and kit(b) == 0
    # Se cierra el perfil que cede ANTES de que la otra piloto complete la vuelta. La página ya no tiene receptora activa.
    a.r("s.inventario.add('stone',100000);hideFlight()")
    a.p.reload()
    a.r(INIT)
    a.ok("!g.crew.active")
    vb = vote(b, cb[0])
    rx(b, [vb])
    # Mar puede completar el acuerdo con Iria ausente
    arrive(a, [vb, vb, offer, pa, pb, va, v0, v1])
    assert kit(a) == 0 and a.r("F.refunds.length") == 2
    a.r("hideFlight()")
    reload(a, [vb, va, v0, v1, pb, pa, offer])
    assert kit(a) == 0 and a.r("F.refunds.length") == 2
    a.r("s.inventario.remove('stone',160);steps(2)")
    assert a.r("view()") == b.r("view()")
    assert a.r("view()[1]") == "Mar"
    assert kit(a) == 1 and kit(b) == 0
    a.ok(
        "s.inventario.count('copper')===7&&s.inventario.slots.some(z=>z?.id==='copper'&&z.fav)"
    )
    a.r("hideFlight()")
    reload(a, [vb, v1, pb, va, pa, v0, offer])
    assert kit(a) == 1 and kit(b) == 0
    enter_home(a)
    a.r("s.inside.x=M('vestige_chest').PERSONAL[1];s.inside.flash=0")
    a.act("B")
    a.ok("!s.supplyModal")
    a.r("s.inside.x=247;s.inside.flash=0")
    a.act("B")
    a.ok("!s.supplyModal")
    enter_home(b)
    b.r("s.inside.x=247;s.inside.flash=0")
    b.act("B")
    b.ok("s.supplyModal.kind==='name'")
    b.r("s.supplyModal.text='MAREA SUR'")
    b.key("Enter")
    plate = events(b, "plate")[-1]
    rx(a, [plate, plate])
    rx(b, [plate])
    a.ok("s.hab.name==='MAREA SUR'&&!F.ownerAccess(s)")
    a.ctx.close()
    b.ctx.close()
    c = enroll(td, raw, A, "pad", "Noa", offer, errors, shots, False)
    # simula una tercera instalación offline, todavía sin ninguna noticia de esa luna
    rx(c, [da, shaftmsg, db])
    place(c, "P0")
    c.ok("s.inventario.count('termoxita')===0")
    assert not c.r("([x,y])=>mine(x,y)", pt)
    place(c, moon)
    cc = install(c, 2)
    pc = events(c, "claim")[-1]
    rx(c, [pc, plate, pb, pa, vb, va, v0, v1])
    assert sorted(c.r("view()[3]")) == ["Mar", "Noa"]
    assert kit(c) == 0
    # Visitante tardío aún sin aterrizar: la ficha no se convierte en bandera personal. Noa y Mar son los únicos finalistas.
    h = [plate, va, pb, pa, vb, offer, v1, v0]
    d = pilot(td, raw, B, "touch", "Visitante", False, errors, shots)
    arrive(d, h)
    d.ok("s.yard.walk")
    openpanel(d)
    d.p.locator('#fleetDesk [data-k="body"]').select_option(moon)
    assert (
        "MAREA SUR" in d.p.locator("#fleetDesk").inner_text()
        and "Mar" in d.p.locator("#fleetDesk").inner_text()
    )
    d.r(
        "document.querySelectorAll('#fleetDesk .fc-section')[1].scrollIntoView({block:'start'})"
    )
    photo(d, "06-ficha-antes-de-visitar")
    closepanel(d)
    assert not d.r("id=>Object.hasOwn(s.progreso,id)", moon)
    place(d, moon)
    enter_home(d)
    door = d.r("s.hab.x+M('habitat').HATCH")
    d.r("hideFlight()")
    reload(d, [pc, *h])
    d.ok("!s.inside&&!s.hab&&s.ship.free&&s.player.onGround")
    assert abs(d.r("s.player.x") - door) < 1, (door, d.r("s.player.x"))
    assert sorted(d.r("id=>F.book.site(s.starId,id).active.map(a=>a.name)", moon)) == [
        "Mar",
        "Noa",
    ]
    # Una colonia planetaria y una lunar son registros independientes. Visitar una conocida no reserva otro kit.
    place(d, "P0")
    home = install(d, 0)
    pd = events(d, "claim")[-1]
    rx(c, [pd, pd])
    place(c, "P0")
    assert c.r("s.hab.claim") == home[0]
    c.r("s.inventario.add('habkit',1)")
    assert not c.r(
        "M('habitat').beginPlan(s,s.inventario.slots.findIndex(o=>o?.id==='habkit'))"
    )
    assert kit(c) == 1
    enter_home(c)
    c.ok("s.inside.room==='bunk'&&!F.ownerAccess(s)")
    print(
        "Visita lunar cerrada dentro: regreso al umbral en",
        door,
        "· devolución privada seguía pendiente tras otra reapertura con mochila llena.",
        flush=True,
    )
    print(
        "Planeta P0 y luna P0L0 independientes: visitante mantiene el kit, sin segunda instalación.",
        flush=True,
    )
    d.ctx.close()
    c.ctx.close()
    print(
        "Cuota rechazada: veta y premio revertidos. Túnel conservado bajo N-01 en",
        foot,
        "· Doble veta 5+5 → 3/5/0. Una caída de diez bloques:",
        hp,
        "(primera protegida; segunda normal). Luna",
        moon,
        "· disputa, recarga, pacto sólo por unanimidad · hogar de Mar «MAREA SUR»; 1 kit y 7 cobres favoritos devueltos a Iria. La tercera reclamación sólo reabre Mar/Noa.",
        flush=True,
    )


def main():
    opt = options()
    errors = []
    with ZipFile(opt.xdc) as z:
        raw = z.read("index.html")
    if opt.shots:
        opt.shots.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        a = pw.chromium.launch()
        b = pw.webkit.launch()
        print(
            "Candidata",
            hashlib.sha256(opt.xdc.read_bytes()).hexdigest(),
            "· Chromium",
            a.version,
            "/ WebKit",
            b.version,
            flush=True,
        )
        try:
            if opt.suite in ("todo", "viaje"):
                departure(Path(t) / "ida", raw, a, b, errors, opt.shots)
                departure(Path(t) / "inversa", raw, a, b, errors, None, True)
            if opt.suite in ("todo", "colonia"):
                colony(Path(t), raw, a, b, errors, opt.shots)
        finally:
            a.close()
            b.close()
            print("Errores de página o peticiones ajenas:", errors, flush=True)
    assert not errors, errors


if __name__ == "__main__":
    main()
