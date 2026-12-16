#!/usr/bin/env python3
"""Franjas de piloto: el HTML ensayado se lee del XDC, sin red. La identidad, el origen
común y la entrega de radio son fixtures; se entra, se camina, se viaja y se dibuja con el juego.
"""

import argparse, hashlib, json, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, INIT
from muelle_compartido_web import pilot, boot, lobby, join, press, outgoing, hear
from travesia_web import bind, board, launch, current_pose, photo, SOLO
from partidas_web import play, settle
from puestos_web import land

ROOM = "41b63e649ade7a20b3347af8"
ORIGIN = {
    "type": "voyager.expedition",
    "v": 1,
    "op": "offer",
    "gen": 1,
    "id": ROOM,
    "seed": 123456789,
    "by": "id-Mar",
    "name": "Mar",
}
# Un solo lienzo distinto por pose, sin texto ni imágenes de referencia externas.
MODELS = r"""async ([p,other])=>{const M=n=>__modules['src/game/'+n+'.js'], EVA=M('eva_model').SpriteEVA, VT=M('alondra_model').NaveAlondra, AC=M('alcaudon_art');
 const make=(kind,livery)=>{const t=document.createElement('canvas');t.width=340;t.height=190;const c=t.getContext('2d',{willReadFrequently:true}),o={time:1.4,scale:1,livery};
 if(kind==='eva')EVA.draw(c,145,155,o);
 if(kind==='mov')EVA.draw(c,145,155,{...o,phase:2.1,walk:.8,tool:.45,direction:-1,lamp:true,scale:.74});
 if(kind==='suelo')VT.draw(c,160,154,{...o,gear:1,hatch:1,ramp:1,inDoor:true,lights:true});
 if(kind==='vuelo')VT.draw(c,160,154,{...o,gear:0,engine:.58,pilot:1,altitude:66,tilt:-.035});
 if(kind==='plano')VT.plan(c,{livery,gear:1,hatch:.7,engine:.5});
 if(kind==='ac01')AC.drawAfilada(c,167,98,.76,AC.afiladaPose(1,.5,.4,3),1.4,0,livery);
 return c.getImageData(0,0,t.width,t.height).data;};
 const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),b=>b.toString(16).padStart(2,'0')).join('');
 const result={};for(const kind of ['eva','mov','suelo','vuelo','plano','ac01']){const base=make(kind,null),normal=await hash(base);if(!p){result[kind]=normal;continue;}
 const a=make(kind,p), b=make(kind,other);let different=0,bleed=0,covered=0,separate=0,exact=0;const col=parseInt(p.color.slice(1),16);
 for(let i=0;i<a.length;i+=4){const change=base[i]!==a[i]||base[i+1]!==a[i+1]||base[i+2]!==a[i+2]||base[i+3]!==a[i+3];if(base[i+3])covered++;if(change)different++;if(a[i+3]&&!base[i+3])bleed++;if((a[i]<<16|a[i+1]<<8|a[i+2])===col&&a[i+3]===255)exact++;if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])separate++;}
 result[kind]={normal,clean:normal===await hash(make(kind,null)),different,bleed,covered,separate,exact};}return result;}"""
# Espiar sólo las órdenes reales de pintar. No se sustituyen modelos, poses ni el renderer.
INK = r"""colors=>{const set=new Set(colors), out=Object.fromEntries(colors.map(k=>[k,{nave:0,eva:0,mundo:0}])), P=CanvasRenderingContext2D.prototype, orig=P.fillRect;qa.labels=[];
 try{P.fillRect=function(...a){if(set.has(this.fillStyle)){const k=this.canvas, layer=k.width===258&&k.height===177?'nave':k.width===88&&k.height===100?'eva':k===g.renderer.world?'mundo':null;if(layer)out[this.fillStyle][layer]++;}return orig.apply(this,a);};s.render(g.renderer);}finally{P.fillRect=orig;}
 return {out,names:[...qa.labels]};}"""


def enter(q, info=True, lang="es"):
    q.r("qa.reject=true")
    boot(q, [ORIGIN])
    lobby(q)
    if info:
        box = q.p.locator(".cd-identity")
        assert box.is_visible()
        assert (
            "Automatic and fixed" if lang == "en" else "Automático y fijo"
        ) in box.inner_text()
        assert not q.p.locator("#crewDesk input").count()
    join(q)
    bind(q)
    q.ok("qa.nListen===1 && qa.failed.every(k=>k.type==='voyager.private-pilot.v1'&&k.by===L.by&&Object.keys(k).sort().join(',')==='by,name,room,seed,type,v') && !qa.dur.length")
    return q.r("L.livery")


def read_models(q, a, b):
    rows = q.r(MODELS, [a, b])
    print(
        "Píxeles [modificados / silueta / fuera / distintos por motivo / del RGB]:",
        {
            k: [z["different"], z["covered"], z["bleed"], z["separate"], z["exact"]]
            for k, z in rows.items()
        },
        flush=True,
    )
    for k, z in rows.items():
        assert (
            z["clean"]
            and z["different"] > 8
            and z["different"] < z["covered"] * 0.23
            and z["separate"] > 1
        ), (k, z)
        if k in ("eva", "suelo"):
            assert z["bleed"] == 0 and z["exact"] > 12, (k, z)
    return {k: z["normal"] for k, z in rows.items()}


def exchange(a, b):
    hear(b, current_pose(a))
    hear(a, current_pose(b))


def suite(td, raw, A, B, errors, shots):
    a = pilot(td, raw, A, "keys", "Mar", True, errors, shots)
    b = pilot(td, raw, B, "touch", "Iria", True, errors, shots)
    solos = [a.r(SOLO), b.r(SOLO)]
    # Origen ya acordado; ni mensajería de salida ni señales de otros pilotos para asignar pintura.
    a.r("qa.reject=true")
    boot(a, [ORIGIN])
    lobby(a)
    photo(a, "01-distintivo-de-Mar")
    assert "Índigo · Damero" in a.p.locator(".cd-identity").inner_text()
    join(a)
    bind(a)
    pa = a.r("L.livery")
    b.r("g.setLanguage('en')")
    pb = enter(b, lang="en")
    assert [pa["color"], pb["color"]] == ["#8788e6", "#e184af"]
    a.ok(
        "L.livery===s.player.livery&&L.livery===s.ship.pose().livery&&!L.radio.peers.size&&!qa.dur.length&&qa.failed.every(k=>k.type==='voyager.private-pilot.v1'&&k.by===L.by&&Object.keys(k).sort().join(',')==='by,name,room,seed,type,v')"
    )
    b.ok("!L.radio.peers.size")
    b.advance("s.ship.x-24")
    a.advance("s.ship.x+89")
    exchange(a, b)
    assert (
        a.r("L.radio.visible('D0')[0].livery") == pb
        and b.r("L.radio.visible('D0')[0].livery") == pa
    )
    for q, peer in [(a, "Iria"), (b, "Mar")]:
        r = q.r(INK, [pa["color"], pb["color"]])
        assert peer in r["names"] and "Alondra · " + peer in r["names"], r
        assert all(z["nave"] and z["eva"] for z in r["out"].values()), r
    # Historial no afectado por identificativos ni por el paso de los fotogramas.
    for q in [a, b]:
        q.ok("qa.failed.every(k=>k.type==='voyager.private-pilot.v1'&&k.by===L.by&&Object.keys(k).sort().join(',')==='by,name,room,seed,type,v')&&!qa.dur.length")
    for i in range(5):
        a.tick(56)
        b.tick(56)
        exchange(a, b)
    photo(a, "02-franjas-en-el-muelle")
    # Tercera EVA sin API en directo; colisión RGB real, no se sobreescribe el generador.
    n = pilot(td, raw, A, "pad", "Noa", False, errors, shots, account="anon-4259")
    pc = enter(n)
    assert pc["color"] == pa["color"] and (pc["mark"], pa["mark"]) == (1, 5)
    n.ok(
        "!L.radio.ch&&!qa.rtOpen&&!L.radio.peers.size&&!qa.dur.length&&qa.failed.every(k=>k.type==='voyager.private-pilot.v1'&&k.by===L.by&&Object.keys(k).sort().join(',')==='by,name,room,seed,type,v')"
    )
    n.ctx.close()
    same = pilot(
        td, raw, B, "touch", "Noa Sur", True, errors, shots, account="anon-4259"
    )
    assert enter(same) == pc
    same.advance("s.ship.x+27")
    exchange(a, same)
    hear(a, current_pose(b))
    assert a.r("L.radio.visible('D0').find(p=>p.name==='Noa Sur').livery") == pc
    assert same.r("L.radio.visible('D0').find(p=>p.name==='Mar').livery") == pa
    assert a.r("L.livery") == pa and b.r("L.livery") == pb
    print(
        "Mismo tono sin esperas:",
        pa["color"],
        "Mar / damero, Noa / gemelas. Iria",
        pb["color"],
        "/ escalera. Dos motores coinciden, sin enviar reservas.",
        flush=True,
    )
    for q in [a, same]:
        labels = q.r(INK, [pa["color"]])["names"]
        assert ("Noa Sur" if q is a else "Mar") in labels, labels
    for i in range(5):
        a.tick(57)
        same.tick(57)
        exchange(a, same)
    photo(a, "03-mismo-tono-dos-marcas")
    # Artículos de radio no pueden fijar una librea. Paquete viejo o de otro adjunto no añade un nuevo actor.
    packet = json.loads(bytes(current_pose(same)[-1]))
    assert "livery" not in packet and "color" not in packet
    shaped = {
        **packet,
        "n": packet["n"] + 1,
        "livery": {"color": "#000000", "mark": 99},
    }
    wrong = {**shaped, "room": "ba" * 12, "by": "mal-ubicada"}
    hear(a, [list(json.dumps(k).encode()) for k in [wrong, shaped, packet, shaped]])
    assert a.r("L.radio.peers.get('anon-4259').livery") == pc
    a.ok("!L.radio.peers.has('mal-ubicada')")
    normalA = read_models(a, pa, pc)
    normalB = read_models(b, pa, pc)
    same.ctx.close()
    # Diferentes salas => una nave atracada aún visible, no una EVA en la sala equivocada.
    a.door("H0")
    exchange(a, b)
    b.ok(
        "!L.radio.visible('D0').some(p=>p.by==='id-Mar') && L.radio.docked().some(p=>p.by==='id-Mar')"
    )
    a.door("D0")
    board(a)
    launch(a)
    a.travel("P0")
    land(a)
    board(b)
    launch(b)
    b.travel("P0")
    land(b)
    a.ok("L.livery===s.player.pose().livery && L.livery===s.ship.pose().livery")
    b.ok("L.livery===s.player.pose().livery && L.livery===s.ship.pose().livery")
    a.key("ArrowLeft", 100)
    a.wait("s.player.vx===0&&s.player.onGround")
    exchange(a, b)
    for q, peer in [(a, "Iria"), (b, "Mar")]:
        r = q.r(INK, [pa["color"], pb["color"]])
        assert peer in r["names"] and "Alondra · " + peer in r["names"], r
        assert all(z["nave"] and z["eva"] for z in r["out"].values()), r
    photo(a, "04-dos-EVA-en-superficie")
    before = a.r("[s.starId,s.cuerpo.id,s.player.x,s.ship.fuel,s.player.health]")
    a.r("hideFlight();localStorage.setItem('qa-reject-history','1')")
    # Misma identidad, apodo distinto, sin radio ni entrada al historial al reabrir. Se usa el origen en caché.
    script = td / "Mar/webxdc.js"
    bridge = (
        script.read_text()
        .replace('selfName:"Mar"', 'selfName:"Mar Sol"')
        .replace(
            "if(true)webxdc.joinRealtimeChannel", "if(false)webxdc.joinRealtimeChannel"
        )
    )
    script.write_text(bridge)
    a.p.reload()
    a.r(INIT)
    a.ok("g.crew.cached&&!g.crew.warm")
    lobby(a)
    assert "Índigo · Damero" in a.p.locator(".cd-identity").inner_text()
    press(a, "join")
    bind(a)
    assert a.r("L.livery") == pa and a.r("L.name") == "Mar Sol"
    a.ok("!L.radio.ch && s.ship.free && !L.radio.peers.size && !qa.dur.length")
    after = a.r("[s.starId,s.cuerpo.id,s.player.x,s.ship.fuel,s.player.health]")
    assert (
        before[:2] == after[:2]
        and before[3:] == after[3:]
        and abs(before[2] - after[2]) < 1e-6
    ), (before, after)
    # Reunir perfiles en una segunda expedición con la misma semilla no altera la anterior.
    fresh = pilot(td, raw, A, "keys", "Mar Bis", False, errors, shots, account="id-Mar")
    boot(fresh, [{**ORIGIN, "id": ROOM[:-1] + "9"}])
    lobby(fresh)
    join(fresh)
    assert fresh.r("g.crew.livery.color") == "#4fc2b9"
    fresh.ctx.close()
    assert a.r("L.livery") == pa
    assert solos == [a.r(SOLO), b.r(SOLO)]
    a.r("g.goToTitle();steps(3)")
    a.ok("!L.livery && !L.active")
    play(a, "new")
    settle(a)
    a.ok(
        "!s.player.livery && !s.ship.livery && !s.player.pose().livery && !s.ship.pose().livery"
    )
    assert a.r(MODELS, [None, None]) == normalA
    print(
        "D0 → H0 → D0 → P0, EVA y Alondra locales y remotas. Reapertura sin directo/historial con otro apodo:",
        before,
        "; segunda expedición independiente. Individual recupera el dibujo clásico.",
        flush=True,
    )
    a.ctx.close()
    b.ctx.close()
    return [normalA, normalB]


def legacy(td, raw, old, A, B, errors, normal):
    for i, (engine, name, mode) in enumerate(
        [(A, "Mar", "keys"), (B, "Iria", "touch")]
    ):
        q = pilot(td, old, engine, mode, name, True, errors)
        assert q.r("g.version") == "1.0.0"
        assert q.r(MODELS, [None, None]) == normal[i]
        boot(q, [ORIGIN])
        lobby(q)
        join(q)
        bind(q)
        q.door("H0")
        q.r("hideFlight()")
        pos = q.r("[s.yard.node,s.player.x,s.ship.fuel,s.player.health]")
        (td / name / "index.html").write_bytes(raw)
        q.p.reload()
        q.r(INIT)
        boot(q, [ORIGIN])
        lobby(q)
        press(q, "join")
        bind(q)
        assert (
            q.r("g.version").startswith("1.6.")
            and q.r("[s.yard.node,s.player.x,s.ship.fuel,s.player.health]") == pos
        )
        assert q.r("L.livery.color") == ["#8788e6", "#e184af"][i]
        q.ctx.close()
    print(
        "Edición anterior → nueva: dos fichas personales conservan H0 y sus recursos. Seis imágenes clásicas RGBA idénticas por motor (incluido plano y AC-01).",
        flush=True,
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument(
        "--base",
        type=Path,
        help="XDC oficial 1.0.0 para comparar el dibujo clásico y la ficha",
    )
    p.add_argument("--shots", type=Path)
    v = p.parse_args()
    errors = []
    if v.shots:
        v.shots.mkdir(exist_ok=True, parents=True)
    with ZipFile(v.xdc) as z:
        raw = z.read("index.html")
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        td = Path(t)
        a = pw.chromium.launch()
        b = pw.webkit.launch()
        print(
            "Franjas",
            hashlib.sha256(v.xdc.read_bytes()).hexdigest(),
            a.version,
            "/",
            b.version,
            flush=True,
        )
        try:
            d = td / "nuevo"
            d.mkdir()
            normal = suite(d, raw, a, b, errors, v.shots)
            if v.base:
                with ZipFile(v.base) as z:
                    old = z.read("index.html")
                d = td / "previo"
                d.mkdir()
                legacy(d, raw, old, a, b, errors, normal)
        finally:
            a.close()
            b.close()
            print("Excepciones o peticiones externas:", errors, flush=True)
    assert not errors, errors


if __name__ == "__main__":
    main()
