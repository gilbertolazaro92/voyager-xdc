#!/usr/bin/env python3
"""Carta solar desde el XDC real. Sólo las provisiones, las posiciones al pie de la placa y
la entrega del mensajero son fixtures. Se instalan N-01 y se graba con teclado / teclado táctil.
No se asignan nombres, dueños, votos ni rótulos a la escena del observador.
"""

import argparse, hashlib, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, INIT
from muelle_compartido_web import pilot, boot, lobby, join, propose, rx, outgoing, paint
from travesia_web import (
    arrive,
    bind,
    board,
    launch,
    place,
    install,
    enter_home,
    events,
    openpanel,
    closepanel,
    vote,
    photo,
    SOLO,
)
from puestos_web import rect


def rec(q, body):
    return q.r("id=>s.chartUi.colonies.find(z=>z.id===id)||null", body)


def box(body):
    return "s.chartUi.colonies.find(z=>z.id==='" + body + "').box"


def engrave(q, text, old=""):
    q.r("s.inside.x=247;s.inside.flash=0")
    q.act("B")
    q.ok("s.supplyModal?.kind==='name'")
    assert q.r("s.supplyModal.text") == old
    if q.mode == "touch":
        for _ in old:
            q.hit(rect("del"))
        for k in text:
            q.hit(rect("space" if k == " " else k))
        q.hit(rect("save"))
    else:
        for _ in old:
            q.key("Backspace")
        for k in text:
            q.key("Space" if k == " " else k.lower())
        q.key("Enter")
    assert q.r("[s.supplyModal,s.hab.name]") == [None, text]
    p = events(q, "plate")[-1]
    assert p["text"] == text
    rx(q, [p])
    return p


def out_of_cabin(q):
    for room in ("bunk", "lock"):
        assert q.r("s.inside.room") == room
        q.r("s.inside.x=36;s.inside.flash=0")
        q.act("B")
    q.ok("!s.inside&&!s.supplyModal")


def observer_state(q):
    return q.r(
        "JSON.stringify([s.starId,s.cuerpo.id,s.ship.fuel,s.reactor.charge,s.workshop.credits,s.progreso,s.course,s.inventario.toJSON(),s.bodega?.toJSON(),F.mark,!!s.viaje])"
    )


def chart(q):
    board(q)
    launch(q)
    q.ok("s.mapaAbierto&&!s.galView&&!L.radio.ch")
    q.tick(3)


def named(q, body, owner, plate):
    row = rec(q, body)
    assert row is not None and row["box"] and not row["disputed"], row
    assert (row["founder"], row["plate"]) == (owner, plate), row
    ink = paint(q)
    assert all(line in ink for line in row["lines"]), (ink, row)
    assert any(owner in line for line in row["lines"]), row
    if plate:
        assert plate in ink, ink
    return row


def contested(q, body):
    row = rec(q, body)
    assert (
        row
        and row["box"]
        and row["disputed"]
        and not row["founder"]
        and not row["plate"]
    ), row
    ink = paint(q)
    assert ("Disputed" if q.r("g.i18n.language==='en'") else "En disputa") in ink, ink
    assert "LUNA AZUL" not in ink and not any(
        "Fundó: Mar" in s or "Founded by: Mar" in s for s in ink
    ), ink


def check_boxes(q):
    q.ok(
        """(()=>{const u=s.chartUi, a=u.colonies, hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
      return a.every((t,i)=>{const b=t.box;return b && b.x>=0 && b.y>=2 && b.x+b.w<=g.renderer.width && b.y+b.h<=g.renderer.height-54 &&
        ![s.fleetRect,u.close,u.inspect,u.travel,u.galaxy,u.route,u.yardPin,u.signal].filter(Boolean).some(k=>hit(b,k)) &&
        !a.slice(i+1).some(z=>z.box&&hit(b,z.box)) && s.chartHit(b.x+b.w/2,b.y+b.h/2)==='body:'+t.id;});})()"""
    )


def verify_pair(td, raw, ca, wb, errors, shots):
    a = pilot(td, raw, ca, "keys", "Iria", False, errors, shots)
    boot(a)
    lobby(a)
    offer = propose(a, 123456789)
    rx(a, [offer])
    join(a)
    bind(a)
    v = pilot(td, raw, wb, "touch", "Vega", False, errors, shots)
    solo = v.r(SOLO)
    arrive(v, [offer])
    chart(v)
    baseline = observer_state(v)
    assert not v.r("s.chartUi.colonies.length")
    moon = a.r("s.sistema.porId.P0.moons[0]")
    assert moon == "P0L0"
    place(a, "P0")
    install(a)
    pa = events(a, "claim")[-1]
    rx(a, [pa])
    rx(v, [pa, pa])
    named(v, "P0", "Iria", "")
    enter_home(a)
    original = engrave(a, "AURORA")
    rx(v, [original])
    named(v, "P0", "Iria", "AURORA")
    final = engrave(a, "COSTA NORTE", "AURORA")
    rx(v, [final, original, pa, final])
    named(v, "P0", "Iria", "COSTA NORTE")
    assert "AURORA" not in paint(v)
    out_of_cabin(a)
    place(a, moon)
    install(a)
    race = events(a, "claim")[-1]
    rx(a, [race])  # retenida fuera de su dispositivo
    b = pilot(td, raw, wb, "touch", "Mar", False, errors, shots)
    arrive(b, [offer, final, pa, original])
    place(b, "P0")
    enter_home(b)
    b.r("s.inside.x=247;s.inside.flash=0")
    b.act("B")
    b.ok("!s.supplyModal&&!F.ownerAccess(s)")
    out_of_cabin(b)
    place(b, moon)
    install(b)
    pb = events(b, "claim")[-1]
    rx(b, [pb])
    enter_home(b)
    pl = engrave(b, "LUNA AZUL")
    out_of_cabin(b)
    rx(v, [pl, pb, pl])
    named(v, "P0", "Iria", "COSTA NORTE")
    named(v, moon, "Mar", "LUNA AZUL")
    check_boxes(v)
    v.hit(box(moon))
    v.ok("s.chartUi.lista[s.mapIndex].id==='P0L0'&&!s.viaje")
    check_boxes(v)
    photo(v, "01-dos-colonias-movil")
    print(
        "WebKit, mapa sin directo:",
        [(t["id"], t["lines"], t["box"]) for t in v.r("s.chartUi.colonies")],
        flush=True,
    )
    v.hit("s.chartUi.inspect")
    v.ok("s.survey?.id==='P0L0'&&!s.viaje")
    openpanel(v)
    record = v.p.locator("#fleetDesk .fc-section").nth(1).inner_text()
    assert (
        "Fundador: Mar" in record
        and "LUNA AZUL" in record
        and "Sólo el fundador" in record
    ), record
    closepanel(v)
    v.hit("s.survey.dismiss")
    v.ok("!s.survey&&s.mapaAbierto")
    # Llegada mientras se está leyendo la carta. Ni la visita ni el nombre deciden la carrera.
    rx(v, [race, race])
    contested(v, moon)
    named(v, "P0", "Iria", "COSTA NORTE")
    check_boxes(v)
    photo(v, "02-disputa-movil")
    rx(a, [pb, pl])
    rx(b, [race])
    va = vote(a, pb["id"])
    rx(a, [va])
    rx(b, [va])
    rx(v, [va])
    contested(v, moon)
    vb = vote(b, pb["id"])
    rx(b, [vb])
    rx(v, [vb, va, pl, pb, race, vb])
    named(v, moon, "Mar", "LUNA AZUL")
    assert observer_state(v) == baseline and v.r(SOLO) == solo
    assert all(p["type"] == "voyager.private-pilot.v1" for p in outgoing(v))
    assert v.r("L.radio.ch===null && !s.progreso.P0 && !s.progreso.P0L0")
    for q in [a, b, v]:
        q.ctx.close()
    # Nadie conectado: nuevo perfil, otro idioma. Un voto antes de sus antecedentes no atribuye la luna.
    late = pilot(td, raw, ca, "keys", "Late", False, errors, shots)
    late.r("g.setLanguage('en')")
    arrive(late, [offer, final, pl, va, pa])
    chart(late)
    contested(late, moon)
    named(late, "P0", "Iria", "COSTA NORTE")
    rx(late, [vb, pb, race, pa, original, va, pl, final, va])
    named(late, moon, "Mar", "LUNA AZUL")
    late.hit(box("P0"))
    check_boxes(late)
    photo(late, "03-fundadores-ausentes")
    late.ok("!s.progreso.P0 && !s.progreso.P0L0 && !s.viaje")
    late.ctx.close()
    print(
        "P0 y P0L0 independientes; placa con teclado y tacto, renombrado fuera de orden, visitante sin permiso, disputa→unanimidad y reapertura sin fundadores. No cambian visita, inventario, rumbo, combustible ni Individual.",
        flush=True,
    )

    return [offer, final, pl, va, pa, vb, pb, race, original]


# 1.6.1 dibuja la corona de fortaleza en la carta del sistema: es el único cambio de tinta
# admitido. Se compara con 1.0.0 apagando esa marca y, aparte, se exige que la marca exista.
SOLO_MAP = """async ()=>{g.state.seed=123456789;g.startGame();steps(2);const M=k=>__modules['src/game/'+k+'.js'],sys=s.sistema,f=M('starmap_ui').renderStarMap;
  const hash=async(w,h,tm)=>{const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});const ui=f(ctx,w,h,g.i18n,sys,tm,2,false,null,false,s);
    if(ui.colonies?.length)throw Error('Indicio multijugador en Individual');const pix=ctx.getImageData(0,0,w,h).data;
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pix)),v=>v.toString(16).padStart(2,'0')).join('');};
  const flags=sys.bodies.map(b=>b.fortress);sys.bodies.forEach(b=>b.fortress=false);
  const out={};for(const [w,h] of [[320,170],[417,186],[480,270],[320,470]])for(const tm of [1.5,16.2])out[[w,h,tm].join('/')]=await hash(w,h,tm);
  sys.bodies.forEach((b,i)=>b.fortress=flags[i]);return out;}"""


def isolated(td, old, new, engine, errors):
    base = pilot(td, old, engine, "keys", "Antes", False, errors)
    ref = base.r(SOLO_MAP)
    base.ctx.close()
    latest = pilot(td, new, engine, "keys", "Ahora", False, errors)
    assert latest.r(SOLO_MAP) == ref
    # La fortaleza existe en Individual; su corona es lo único que no estaba en 1.0.0.
    assert latest.r(
        "()=>s.sistema.bodies.some(b=>b.fortress && b.kind==='planeta')"
    )
    latest.ctx.close()
    print(
        "Individual: ocho cartas RGBA idénticas a 1.0.0 en", engine.version, "salvo la corona de fortaleza, que es de esta entrega", flush=True
    )


def prior_ledger(td, old, new, engine, errors, history):
    # Mismo origen local, nunca dos adjuntos del chat. El cliente 1.0 recibe los eventos
    # v1 y guarda el Atlas; la 1.1 recibe sólo la ficha de origen, no las colonias otra vez.
    q = pilot(td, old, engine, "keys", "Archivo", False, errors)
    arrive(q, history)
    q.door("H0")
    oldpos = q.r("[s.yard.node,s.player.x,s.ship.fuel]")
    q.r("hideFlight()")
    assert q.r("JSON.parse(localStorage.getItem(L.pilotKey)).rec.version") == "1.0.0"
    (td / "Archivo" / "index.html").write_bytes(new)
    q.p.reload()
    q.r(INIT)
    arrive(q, [history[0]])
    assert q.r("[s.yard.node,s.player.x,s.ship.fuel]") == oldpos
    q.door("D0")
    chart(q)
    named(q, "P0", "Iria", "COSTA NORTE")
    named(q, "P0L0", "Mar", "LUNA AZUL")
    q.ctx.close()
    print(
        "Mismo origen: la ficha 1.0.0 conservó H0 y las dos colonias en 1.1.0 sin volver a recibir sus placas.",
        flush=True,
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--base", type=Path)
    ap.add_argument("--shots", type=Path)
    p = ap.parse_args()
    errors = []
    with ZipFile(p.xdc) as z:
        assert (
            set(z.namelist()) == {"manifest.toml", "icon.png", "index.html"}
            and z.testzip() is None
        )
        # La suite cubre el mapa de colonias desde 1.1; la versión sube con la entrega.
        assert tomllib.loads(z.read("manifest.toml").decode())["version"] >= "1.1.0"
        raw = z.read("index.html")
    if p.shots:
        p.shots.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        ca = pw.chromium.launch()
        wb = pw.webkit.launch()
        td = Path(d)
        print(
            "XDC",
            hashlib.sha256(p.xdc.read_bytes()).hexdigest(),
            "· Chromium",
            ca.version,
            "/ WebKit",
            wb.version,
            flush=True,
        )
        try:
            history = verify_pair(td, raw, ca, wb, errors, p.shots)
            if p.base:
                with ZipFile(p.base) as z:
                    assert (
                        tomllib.loads(z.read("manifest.toml").decode())["version"]
                        == "1.0.0"
                    )
                    old = z.read("index.html")
                for i, e in enumerate([ca, wb]):
                    t = td / str(i)
                    t.mkdir()
                    isolated(t, old, raw, e, errors)
                    prior_ledger(t, old, raw, e, errors, history)
        finally:
            ca.close()
            wb.close()
            print("Excepciones y peticiones externas:", errors, flush=True)
    assert not errors, errors


if __name__ == "__main__":
    main()
