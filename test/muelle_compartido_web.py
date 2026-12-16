#!/usr/bin/env python3
"""Juego real, dos WebViews aislados y un mensajero de prueba: historia y radio se entregan por separado.
No se colocan jugadores, no se llaman a enter/offer/vote ni se copian posiciones entre escenas.
"""

import argparse, json, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from partidas_web import pick, play, settle

HOST = r"""(()=>{const orig=window.steps;let t=performance.now();Object.defineProperty(performance,'now',{value:()=>t});window.steps=n=>{while(n-->0){t+=1000/60;orig(1)}};
const Q=window.qa={dur:[],rt:[],serial:0,nListen:0,labels:[],rtOpen:0,failed:[],live:null};Q.elapsed=ms=>{t+=ms};const p=CanvasRenderingContext2D.prototype,old=p.fillText;p.fillText=function(name,...args){if(Q.labels.length<300)Q.labels.push(String(name));return old.call(this,name,...args)};
window.webxdc={selfAddr:ACTOR,selfName:CALL,isAppSender:ISSENDER,sendUpdateInterval:0,sendUpdateMaxSize:128000,
setUpdateListener(fn,n){if(n!==0||Q.listening)throw Error('otro listener');++Q.nListen;if(localStorage.getItem('qa-reject-history'))return Promise.reject(Error('historial no disponible'));Q.listening=true;Q.rx=z=>fn({payload:z,serial:++Q.serial,max_serial:Q.serial});return new Promise(ok=>{Q.boot=history=>{history.forEach(Q.rx);ok()}})},
sendUpdate(e){if(Q.reject){Q.failed.push(e.payload);return Promise.reject(Error('simulado'))} Q.dur.push(e.payload);return Promise.resolve()}};
if(LIVE)webxdc.joinRealtimeChannel=()=>{if(Q.live)throw Error('radio duplicada');Q.rtOpen++;const ch={setListener(fn){Q.live=b=>fn(new Uint8Array(b))},send(b){if(!(b instanceof Uint8Array))throw Error('se esperaba binario');Q.rt.push(Array.from(b))},leave(){Q.live=null}};return ch};
})()"""


def pilot(
    td, raw, b, mode, name, radio, errors, shots=None, sender=False, account=None
):
    root = td / name
    root.mkdir()
    f = root / "index.html"
    f.write_bytes(raw)
    f.with_name("webxdc.js").write_text(
        HOST.replace("ACTOR", json.dumps(account or "id-" + name))
        .replace("CALL", json.dumps(name, ensure_ascii=False))
        .replace("ISSENDER", json.dumps(sender))
        .replace("LIVE", json.dumps(radio))
    )
    return Run(b, f, mode, errors, shots, True)


def boot(q, h=()):
    q.r("h=>qa.boot(h)", list(h))
    q.ok("g.crew.warm&&qa.nListen===1")


def rx(q, h):
    q.r("h=>h.forEach(qa.rx)", h)
    q.tick(2)


def outgoing(q):
    return q.r("qa.dur.splice(0)")


def no_durable_steps(q):
    # Al entrar, la tarjeta pública automática sí pertenece al historial. Una pose, posición,
    # solicitud personal o pulsación no se puede colar en las comprobaciones del muelle.
    for m in outgoing(q):
        # 1.6.5 · La tarjeta de presentación ya no lleva clave pública.
        assert m['type']=='voyager.private-pilot.v1' and m['by']==q.r('g.crew.by') and set(m)=={'type','v','room','seed','by','name'},m
    return True


def frames(q):
    return q.r("qa.rt.splice(0)")


def hear(q, packets):
    q.r("xs=>{for(const b of xs)qa.live?.(b)}", packets)
    q.tick(2)


def lobby(q):
    if q.mode == "pad":
        for _ in range(10):
            if q.r("g.title.options()[g.title.index].id==='crew'"):
                break
            q.pad(13)
        q.pad(0)
    elif q.mode == "touch":
        pick(q, "crew")
    else:
        q.p.locator('#titleActions [data-action="crew"]').focus()
        q.p.keyboard.press("Enter")
        q.tick(2)
    q.ok("g.crewPanel.active")


def ctl(q, k):
    return q.p.locator('#crewDesk [data-crew="' + k + '"]')


def press(q, k):
    b = ctl(q, k)
    if q.mode == "pad":
        b.focus()
        q.pad(0)
    elif q.mode == "touch":
        b.tap()
        q.tick(2)
    else:
        b.focus()
        q.p.keyboard.press("Enter")
        q.tick(2)


def propose(q, seed):
    q.p.locator("#crewSeed").fill(str(seed))
    press(q, "create")
    q.ok("!g.crew.active")
    rows = outgoing(q)
    assert len(rows) == 1 and rows[0]["op"] == "offer"
    return rows[0]


def join(q):
    press(q, "join")
    q.ok(
        "!!g.crew.active&&!g.crewPanel.active&&g.engine.scene===s&&s.yard.walk&&s.starId==='G00'&&s.cuerpo.id==='S0'"
    )


def leave(q):
    if q.mode == "pad":
        q.pad(9)
    elif q.mode == "touch":
        q.hit("g.touch.buttons.P")
    else:
        q.key("Escape")
    q.ok("s.paused && !s.pauseOptions().some(o=>['save','load'].includes(o.id))")
    q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='menu')]")
    settle(q)
    q.tick(3)
    q.ok("g.engine.scene===g.title&&!g.crew.active")


def paint(q):
    return q.r("qa.labels=[];steps(1);qa.labels.slice()")


def save_pic(q, name):
    if q.shots:
        q.p.screenshot(path=str(q.shots / (name + ".png")))


def walk_test(td, raw, ca, wb, err, shots):
    a = pilot(td, raw, ca, "keys", "Nora", True, err, shots)
    b = pilot(td, raw, wb, "touch", "Leo", True, err, shots, True)
    # El banco individual no se usa de vehículo para el multijugador, incluso cuando ya está ocupado.
    play(a, "new")
    settle(a)
    a.r("s.inventario.add('copper',3);s.saveToSlot(0);g.goToTitle();steps(3)")
    key = a.r("g.saves.key")
    solo = a.r("k=>localStorage.getItem(k)", key)
    solState = a.r("localStorage.getItem('voyager.state.v1')")
    lobby(a)
    assert ctl(a, "create").count() == 0
    boot(a)
    boot(b)
    lobby(b)
    a.p.locator("#crewSeed").fill("4294967296")
    press(a, "create")
    assert not outgoing(a)
    a.ok("document.querySelector('#crewSeed').getAttribute('aria-invalid')==='true'")
    press(a, "dice")
    a.ok("/^\\d+$/.test(document.querySelector('#crewSeed').value)")
    a.p.locator("#crewSeed").fill("123456789")
    a.r("qa.reject=true")
    press(a, "create")
    assert not outgoing(a) and ctl(a, "join").count() == 0
    bad = a.r("qa.failed[0].id")
    a.r("qa.reject=false")
    press(a, "create")
    [offer] = outgoing(a)
    assert offer["id"] == bad
    rx(a, [offer, offer])
    rx(b, [offer])
    assert ctl(b, "create").count() == 0
    save_pic(b, "01-ficha-de-embarque")
    join(a)
    join(b)
    assert (
        a.r("[s.yard.node,s.cuerpo.name,s.sistema.seed]")
        == b.r("[s.yard.node,s.cuerpo.name,s.sistema.seed]")
        == ["D0", "COBRE-29", 123456789]
    )
    a.advance("s.ship.doorFoot")
    a.ok(
        "s.yard.walk && s.yard.near()?.to==='ship' && s.yard.actions()[0][1]==='yardBoard'"
    )
    a.key("ArrowRight", 29)
    b.tick(14)
    aa = frames(a)
    bb = frames(b)
    hear(b, list(reversed(aa)) + aa)
    hear(a, bb)
    b.tick(8)
    a.tick(8)
    assert "Nora" in paint(b) and "Leo" in paint(a)
    assert (
        abs(b.r("g.crew.radio.visible('D0')[0].x") - json.loads(bytes(aa[-1]))["x"]) < 1
    )
    a.tick(170)
    b.tick(150)
    hear(a, frames(b))
    hear(b, frames(a))
    assert no_durable_steps(a) and no_durable_steps(b)
    save_pic(a, "02-dos-pilotos-en-D0")
    print(
        "Creación por no remitente; rechazo/reintento con el mismo ID; misma semilla y dos pilotos dibujados en D0. Ningún paso en el historial.",
        flush=True,
    )
    a.door("H0")
    a.tick(10)
    hear(b, frames(a))
    assert "Nora" not in paint(b)
    b.door("H0")
    b.tick(12)
    hear(a, frames(b))
    a.tick(90)
    hear(b, frames(a))
    assert "Nora" in paint(b) and "Leo" in paint(a)
    # Sin bye: una radio interrumpida no deja a EVA indefinidamente en el pasillo.
    b.tick(310)
    assert "Nora" not in paint(b)
    a.tick(74)
    hear(b, frames(a))
    assert "Nora" in paint(b)
    b.door("B")
    b.door("B-01")
    b.advance("s.yard.cell.width*.55")
    pre = b.r("[s.yard.node,s.player.x]")
    a.tick(20)
    leave(a)
    hear(b, frames(a))
    assert not b.r("g.crew.radio.peers.has('id-Nora')")
    assert solo == a.r("k=>localStorage.getItem(k)", key) and solState == a.r(
        "localStorage.getItem('voyager.state.v1')"
    )
    a.ctx.close()
    b.p.reload()
    b.r(INIT)
    boot(b, [offer])
    lobby(b)
    join(b)
    assert b.r("[s.yard.node,s.player.x]") == pre
    assert not b.r("g.saves.hasAny()")
    print(
        "Cambio de sala sin atravesar paredes, expiración sin despedida y regreso de Leo a",
        pre,
        "con la creadora ausente. Individual intacto.",
        flush=True,
    )
    # Un tercero recibe la ficha ahora; su modo no tiene el canal efímero en el puente.
    c = pilot(td, raw, ca, "pad", "Sol", False, err, shots)
    boot(c, [offer])
    lobby(c)
    assert "Sin directo" in c.p.locator(".cd-notice").inner_text()
    join(c)
    c.ok("s.yard.node==='D0'&&!g.crew.radio.ch&&s.cuerpo.name==='COBRE-29'")
    c.door("H0")
    leave(c)
    assert no_durable_steps(c)
    c.ctx.close()
    # Una segunda instancia, con la misma cuenta simulada y SIN historial, no hereda origen de la primera.
    e = pilot(td, raw, ca, "keys", "OtroAdjunto", False, err, account="id-Leo")
    boot(e)
    lobby(e)
    assert ctl(e, "create").count() == 1 and ctl(e, "join").count() == 0
    other = propose(e, 123456789)
    assert other["id"] != offer["id"]
    rx(e, [other])
    join(e)
    assert e.r("s.yard.node") == "D0"
    e.ctx.close()
    b.ctx.close()
    return offer


def conflict_test(td, raw, ca, wb, err, shots):
    a = pilot(td, raw, ca, "keys", "Iris", True, err, shots)
    b = pilot(td, raw, wb, "touch", "Mar", True, err, shots)
    c = pilot(td, raw, ca, "pad", "Vega", False, err, shots)
    for q in [a, b, c]:
        boot(q)
        lobby(q)
    oa = propose(a, 0)
    ob = propose(b, 4294967295)
    # En Mar la ficha ajena llega ANTES del eco propio. No puede unirse a un
    # ganador provisional y tampoco pierde su identificador tras recargar.
    rx(b, [oa])
    assert ctl(b, "join").count() == 0 and ctl(b, "resend").count() == 1
    b.p.reload()
    b.r(INIT)
    boot(b, [oa])
    lobby(b)
    press(b, "resend")
    assert outgoing(b) == [ob]
    rx(a, [oa])
    rx(b, [ob])
    join(a)
    a.ok("g.state.seed===0 && s.sistema.seed===0 && g.state.seed===s.atlas.seed")
    a.door("H0")
    key = a.r("g.crew.pilotKey")
    rx(a, [ob])
    # Un lector sólo conoce una propuesta; la ficha parcial reenviada desde la disputa
    # le permite recuperar la otra sin depender del eco propio de ningún creador.
    press(a, "share")
    # En el origen provisional ya entró esta EVA: una tarjeta pública suya pudo quedar pendiente al abrirse la disputa.
    updates=outgoing(a); keys=[m for m in updates if m.get('type')=='voyager.private-pilot.v1'];
    assert all(m['by']==oa['by'] and m['room']==oa['id'] and m['seed']==oa['seed'] and set(m)=={'type','v','room','seed','by','name'} for m in keys)
    [both]=[m for m in updates if m not in keys]
    assert both["op"] == "sheet"
    rx(b, [both])
    rx(c, [ob])
    rx(c, [both, both])
    a.ok("!g.crew.active&&g.crewPanel.active&&g.engine.scene===g.title")
    assert "H0" == a.r("k=>JSON.parse(localStorage.getItem(k)).rec.yard.node", key)
    assert not ctl(c, "join").count() and ctl(c, "vote-" + oa["id"]).is_disabled()
    save_pic(b, "03-acuerdo-de-origen")
    press(a, "vote-" + oa["id"])
    [va] = outgoing(a)
    press(b, "vote-" + ob["id"])
    [vb] = outgoing(b)
    missing = pilot(td, raw, wb, "touch", "Parcial", False, err)
    boot(missing, [va])
    lobby(missing)
    assert ctl(missing, "create").count() == 0
    rx(missing, [oa])
    assert (
        ctl(missing, "join").count() == 0
        and "Faltan propuestas" in missing.p.locator("#crewDesk").inner_text()
    )
    rx(missing, [both])
    assert ctl(missing, "vote-" + oa["id"]).is_disabled()
    missing.ctx.close()
    rx(a, [vb, va])
    rx(b, [va, vb])
    assert not ctl(a, "join").count() and not ctl(b, "join").count()
    press(a, "vote-" + ob["id"])
    [change] = outgoing(a)
    assert change["rev"] > va["rev"]
    rx(a, [change])
    rx(b, [change, va, change])
    rx(c, [change, vb, va, change])
    join(a)
    assert a.r("[g.state.seed,s.yard.node]") == [4294967295, "D0"]
    assert "H0" == a.r("k=>JSON.parse(localStorage.getItem(k)).rec.yard.node", key)
    join(b)
    a.ctx.close()
    b.ctx.close()
    c.p.reload()
    c.r(INIT)
    c.bind_pad()
    boot(c, [change, vb, va, ob, va, oa, ob])
    lobby(c)
    press(c, "share")
    [sheet] = outgoing(c)
    assert sheet["op"] == "sheet"
    join(c)
    assert c.r("[g.state.seed,s.yard.node]") == [4294967295, "D0"]
    c.ctx.close()
    print(
        "Dos creaciones cruzadas, votos distintos sin entrada, unanimidad al corregir, 0 y 4294967295, misma semilla tras historial invertido. No hay salto silencioso ni pérdida de la posición anterior.",
        flush=True,
    )
    d = pilot(td, raw, wb, "touch", "Tarde", False, err)
    boot(d, [sheet, sheet])
    lobby(d)
    join(d)
    d.ok("g.state.seed===4294967295&&s.yard.node==='D0'")
    d.ctx.close()


def edges(td, raw, ca, wb, err, name="1.4"):
    # Sin puente no se inventa una sala de navegador. La portada no pierde el acceso individual.
    d = td / "sin-puente"
    d.mkdir()
    f = d / "index.html"
    f.write_bytes(raw)
    f.with_name("webxdc.js").touch()
    q = Run(wb, f, "touch", err, None, True)
    pick(q, "lang")
    lobby(q)
    assert q.p.title() == "Voyager: " + name
    assert "Open the chat attachment" in q.p.locator("#crewDesk").inner_text()
    assert ctl(q, "create").count() == ctl(q, "join").count() == 0
    press(q, "back")
    play(q, "new")
    settle(q)
    q.ok("!!s.planet&&!s.yard&&!g.crew.active")
    q.ctx.close()
    # Un piloto recorre por puertas reales TODAS las salas. Se pausa localmente y se vuelve al juego.
    q = pilot(td, raw, ca, "pad", "Atlas", True, err)
    boot(q)
    pick(q, "lang")
    lobby(q)
    press(q, "dice")
    press(q, "create")
    [o] = outgoing(q)
    rx(q, [o])
    assert "Expedition open" in q.p.locator("#crewDesk").inner_text()
    join(q)
    roomKeys = q.r("Object.keys(s.yard.def.nodes)")
    q.door("M-01")
    q.door("D0")
    q.door("M-02")
    q.door("D0")
    q.door("H0")
    wings = q.r("s.yard.def.wings")
    for wing, rooms in wings.items():
        q.door(wing)
        for room in rooms:
            q.door(room)
            q.door(wing)
        q.door("H0")
    q.door("D0")
    assert set(q.r("Array.from(s.yard.seen)")) == set(roomKeys)
    assert q.r("s.explored()") == 1
    assert no_durable_steps(q)
    q.p.evaluate(
        "() => { window.realPut=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(String(k).startsWith('voyager.expedition.a1/pilot/'))throw Error('quota'); return realPut.call(this,k,v); }; }"
    )
    q.key("ArrowRight", 11)
    q.tick(90)
    q.ok("g.crew.storageIssue")
    q.r("() => { Storage.prototype.setItem=realPut; }")
    q.tick(70)
    q.ok("!g.crew.storageIssue")
    leave(q)
    q.ctx.close()
    print(
        "Fuera del chat: Individual; con mando: interfaz inglesa, todas las",
        len(roomKeys),
        "estancias reales y recuperación del guardado tras cuota temporal.",
        flush=True,
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    ap.add_argument(
        "--suite", choices=["todo", "muelle", "acuerdo", "bordes"], default="todo"
    )
    v = ap.parse_args()
    errors = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with ZipFile(v.xdc) as z:
        assert set(z.namelist()) == {"index.html", "icon.png", "manifest.toml"}
        mf = tomllib.loads(z.read("manifest.toml").decode())
        # La serie no cambia de nombre ni de carpeta; el número sube por entrega.
        assert mf["version"].startswith(("1.5.", "1.6.")) and mf["name"].startswith("Voyager: 1.")
        raw = z.read("index.html")
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        a = pw.chromium.launch()
        b = pw.webkit.launch()
        print("Chromium", a.version, "· WebKit", b.version, flush=True)
        if v.suite in ["todo", "muelle"]:
            walk_test(Path(td), raw, a, b, errors, v.shots)
        if v.suite in ["todo", "acuerdo"]:
            conflict_test(Path(td), raw, a, b, errors, v.shots)
        if v.suite in ["todo", "bordes"]:
            edges(Path(td), raw, a, b, errors, mf["name"].split(": ")[1])
        a.close()
        b.close()
    assert not errors, errors
    print(
        "Sin peticiones externas ni excepciones JS. Transporte simulado; no es una prueba física de Delta Chat.",
        flush=True,
    )


if __name__ == "__main__":
    main()
