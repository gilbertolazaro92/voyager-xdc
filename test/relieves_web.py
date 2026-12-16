#!/usr/bin/env python3
"""El mismo pozo de MIROSS-831 en la edición anterior, en una visita nueva y al volver.
Desde el rumbo, sin colocar a EVA ni generar formaciones en la prueba. El viaje de control sí
adelanta sólo la nave a órbita. --base espera el 0.54.5 real, no un registro inventado.
"""

from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from inmersion_web import route, axes
from baliza_web import ready, go
from variantes_grutas_web import march
from grutas_web import aim
from horizontes_web import FIELD
from lava_web import CONT
from partidas_web import transfer, task, end, commit_ready, press, home, play, settle

PAINT = """()=>{const p=s.planet, a=document.createElement('canvas');a.width=300;a.height=190;const eye=m('grotto_drip').grottoEyes(s),layer=m('cave_relief_art');if(!layer || !eye)return [0,0];const ctx=a.getContext('2d'),n=layer.drawRelief(ctx,p,s.player.x-150,s.player.y-120,300,190,eye);const b=ctx.getImageData(0,0,300,190).data;let pix=0;for(let i=3;i<b.length;i+=4)pix+=+(b[i]!==0);return [n,pix];}"""
SIG = """()=>s.planet.relief?JSON.stringify(s.planet.relief.cols):null"""


def descent(q, site, old=False):
    code, x, base, kind, name = site
    route(q, "V1-" + code + "-G00")
    ready(q)
    r = q.r
    q.ok(f"s.planet.name==='{name}'")
    initial = r(SIG)
    r("b=>window.sp={b}", base)
    q.ok("m('headlamp').lampArea(s)!=='cave'")
    if not old:
        assert r(PAINT) == [0, 0]
    march(q, x)
    starts = r(
        "x=>[x-1,x,x+1].map(c=>{const p=s.planet,y=p.crustY[c]/16;let a=y;while(p.tileAt(c,a))a++;return [c,y,a]})",
        x,
    )
    n = 0
    for y in range(min(z[1] for z in starts), max(z[2] for z in starts)):
        for j in [0, 2, 1]:
            xx, top, roof = starts[j]
            if r("s.player.y>=(sp.b-1)*16"):
                break
            if top <= y < roof and r(f"s.planet.tileAt({xx},{y})"):
                aim(q, xx, y, or_floor=True)
                n += int(r(f"s.planet.tileAt({xx},{y})===0"))
    march(q, x)
    go(q, "s.player.onGround && s.player.y>=(sp.b-1)*16", 550)
    # Mirar al primer grupo lateral para que el traje no tape la roca en la captura.
    axes(q, -1 if kind == "rime" else 1)
    r("phys(5)")
    axes(q)
    r("phys(35)")
    q.ok(
        "!(s.planet.grotto?.forms || []).some(q=>Math.abs(m('util').wrapDelta(s.player.x,(q.x+.5)*16,s.planet.width))<12*16 && q.a*16<s.player.y+4*16 && q.b*16>s.player.y-13*16)"
    )
    before = r(PAINT)
    assert (before[0] >= 2 and before[1] >= 40) if not old else before == [0, 0], before
    q.key("t") if q.mode == "keys" else q.hit("s.hud.lampRect")
    q.ok("s.lampOn")
    r("phys(185)")
    if not old:
        count, pixels = r(PAINT)
        assert count >= 2 and pixels >= 50, (count, pixels)
        q.ok(
            f"s.planet.relief.cols.flat().some(t=>t.k==='{kind}' && m('cave_relief').reliefAlive(s.planet,t) && m('grotto_drip').seesStone(s.planet,m('grotto_drip').grottoEyes(s),(t.x+.5)*16,(t.y+.5)*16))"
        )
        q.photo(name + "-" + q.mode)
    assert r(SIG) == initial
    print(
        ("0.54.5" if old else q.mode),
        name,
        n,
        "cortes, sin faro/con faro (estampas parciales, píxeles)",
        before,
        r(PAINT),
        flush=True,
    )


def revisit(q, legacy):
    sig = q.r(SIG)
    before = q.r(FIELD)
    q.r(
        """()=>{s.ship.arrive(s.player);window.orig=s.cuerpo.id;const b=s.sistema.bodies.find(q=>q.kind==='luna' && q.type==='regolith' && !Object.hasOwn(s.progreso,q.id));s.empezarViaje(b.id);until(()=>!s.viaje);if(s.cuerpo.id!==b.id || s.planet.grotto || !s.planet.relief?.cols.some(col=>col.some(q=>q.k==='schist')))throw Error('sin relieve en la luna sin visitar');s.empezarViaje(orig);until(()=>!s.viaje);}"""
    )
    assert q.r(SIG) == sig
    after = q.r(FIELD)
    for k in ("tiles", "profile", "ore", "water", "lava", "frost", "holes"):
        assert after[k] == before[k], k
    assert bool(q.r("s.progresoActual().relief")) != legacy


def load_sample(q, dest):
    transfer(q, "import")
    q.p.locator("#sdFile").set_input_files(str(dest.resolve()))
    commit_ready(q)
    press(q, "commit")
    end(q)
    home(q)
    play(q, "load")
    q.hit("g.title.slotButtons.keys.imported")
    q.hit("g.title.slotRects[0]")
    settle(q)
    q.ok(
        "s.loadedImport===0 && !g.saves.get(0) && s.planet.name==='MIROSS-831' && s.lampOn && s.planet.relief?.count>0"
    )


def main():
    a = ArgumentParser()
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--base", type=Path)
    a.add_argument("--shots", type=Path)
    a.add_argument("--visit", type=Path)
    a.add_argument("--mode", choices=["keys", "touch"])
    v = a.parse_args()
    err = []
    first = ("4", 17, 168, "rime", "MIROSS-831")
    hot = ("C", 7, 170, "basalt", "ORBORN-796")
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        for engine, mode in [(pw.chromium, "keys"), (pw.webkit, "touch")]:
            if v.mode and mode != v.mode:
                continue
            b = engine.launch()
            f.write_bytes(raw(v.xdc))
            q = Run(b, f, mode, err, v.shots, stable_origin=True)
            descent(q, first)
            sig = q.r(SIG)
            pre = q.r(FIELD)
            q.r(
                """()=>{const D=Date;window.Date=class extends D{constructor(...xs){super(...(xs.length?xs:[D.UTC(2026,10,18,17)]));}};s.saveToSlot(2)}"""
            )
            if mode == "keys" and v.visit:
                transfer(q, "export")
                q.p.locator('[data-slot="2"]').check()
                with q.p.expect_download() as ev:
                    task(q, "download").click()
                ev.value.save_as(v.visit)
                end(q)
            q.p.reload()
            q.r(INIT)
            q.r(CONT)
            ready(q)
            assert q.r(SIG) == sig and q.r(FIELD) == pre
            assert q.r(PAINT)[1] > 50
            revisit(q, False)
            q.ctx.close()
            if mode == "keys" and v.visit:
                q = Run(b, f, mode, err, None, stable_origin=True)
                load_sample(q, v.visit)
                ready(q)
                assert q.r(SIG) == sig and q.r(FIELD) == pre and q.r(PAINT)[1] > 50
                q.ctx.close()
                print("Visita exportada e importada en perfil vacío.", flush=True)
            if mode == "keys":
                q = Run(b, f, mode, err, v.shots, stable_origin=True)
                descent(q, hot)
                q.ctx.close()
                if v.base:
                    f.write_bytes(raw(v.base))
                    q = Run(b, f, mode, err, None, stable_origin=True)
                    descent(q, first, True)
                    q.r("s.saveToSlot(0)")
                    was = q.r(FIELD)
                    base_key,storage = q.r("[g.saves.key,localStorage.getItem(g.saves.key)]")
                    old = q.r("s.progresoActual().grotto??null")
                    f.write_bytes(raw(v.xdc))
                    q.p.reload()
                    q.r(INIT)
                    q.r(CONT)
                    ready(q)
                    assert (
                        q.r(FIELD) == was
                        and q.r(SIG) is None
                        and q.r(PAINT) == [0, 0]
                        and q.r("s.progresoActual().grotto??null") == old
                    )
                    assert q.r("k=>localStorage.getItem(k)",base_key)==storage
                    revisit(q, True)
                    q.ctx.close()
                    print(
                        "Pozo antiguo intacto incluso al regresar; luna virgen de la misma partida con relieve.",
                        flush=True,
                    )
            b.close()
    assert not err, err


if __name__ == "__main__":
    main()
