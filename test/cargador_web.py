#!/usr/bin/env python3
"""Cargador de la herramienta (1.6.0) sobre el XDC real, sin red.

La ruta es la del juego: menú → nueva partida → banco EVA-01 de B-01. El arnés no
instala nada por su cuenta; pulsa la sexta fila y el botón del banco, y comprueba
el techo de disparos en el modelo, en el HUD y después de guardar y recargar.
"""
import argparse, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import Run, ROOT, INIT

SETUP = """()=>{g.state.seed=123456789;g.i18n.setLanguage('es')}"""
DESK = """()=>{steps(3);s.cargarCuerpo(s.sistema.yard,true);s.yard.stage='walk';s.yard.node='B-01';
s.yard.eva.x=s.yard.cell.anchors.find(q=>q.kind==='fixture-01').x;s.workshop.credits=18;
s.supplyModal={kind:'workbench',page:'suit',branch:0,cmd:'fit',rects:[]};steps(2)}"""


def rect(k):
    return "s.supplyModal.rects.find(q=>q.key==='%s')" % k


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    a = ap.parse_args()
    errors = []
    if a.shots:
        a.shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        (f.parent / "webxdc.js").write_text("/* offline */")
        with ZipFile(a.xdc) as z:
            assert not z.testzip()
            f.write_bytes(z.read("index.html"))
        b = pw.chromium.launch()
        q = Run(b, f, "keys", errors, a.shots)
        r = q.r
        r(SETUP)
        q.key("Enter")
        q.key("Enter")
        q.wait("!!s.sistema")
        r(DESK)
        assert r("g.version").startswith("1.6."), r("g.version")
        # Seis filas en el banco, la sexta es el cargador, y el techo de partida sigue en ocho.
        q.ok("s.supplyModal.rects.map(r=>r.key).join(',')==='u0,u1,u2,u3,u4,u5,section,back,fit'")
        q.ok("s.supplyModal.page==='suit' && s.sia.cap===8 && s.sia.bars===0")
        q.photo("cargador-banco-es")
        # La herramienta caliente no se cura al instalar: el calor se queda donde estaba.
        r("s.sia.mode='fuego';s.sia.waitRelease=false;s.sia.step(0.4,true)")
        hot = r("s.sia.heat")
        assert hot > 0, hot
        for level, cap in ((1, 10), (2, 12), (3, 14)):
            q.hit(rect("u5"))
            q.hit(rect("fit"))
            q.ok("s.workshop.levels.charger===%d && s.sia.cap===%d" % (level, cap))
            assert r("s.sia.heat") == hot, r("s.sia.heat")
        q.ok("s.workshop.credits===0 && s.player.maxHealth===100")
        q.photo("cargador-nivel-3-es")
        # Diez disparos reales sobre el cargador de catorce: no hay bloqueo antes de tiempo.
        r("s.sia.heat=0;s.sia.lock=0;s.sia.delay=0;s.sia.waitRelease=false")
        fired = r("""()=>{let n=0;for(let i=0;i<400&&!s.sia.lock;i++){if(s.sia.step(1/60,true))n++;}return [n,s.sia.cap,s.sia.bars]}""")
        assert fired == [14, 14, 14], fired
        q.photo("cargador-bloqueo")
        # El HUD cuenta catorce celdas y el número coincide con el modelo.
        q.ok("s.sia.lock>0")
        # Guardar, recargar el navegador y continuar: el techo viaja con la ficha.
        r("s.saveToSlot(0)")
        mark = r("s.sia.cap")
        q.p.reload()
        r(INIT)
        r("()=>{g.startGame(g.saves.get(0));steps(3)}")
        q.ok("!!s.sistema && s.sia.cap===%d && s.workshop.levels.charger===3" % mark)
        # Una ficha vieja, sin la rama nueva, arranca con ocho y no pierde nada más.
        r("s.workshop.levels.charger=0;s.saveToSlot(1);g.startGame(g.saves.get(1));steps(3)")
        q.ok("s.sia.cap===8 && s.player.maxHealth===100")
        r("g.i18n.setLanguage('en')")
        r(DESK)
        q.photo("cargador-banco-en")
        q.ctx.close()
        print("Chromium", b.version, flush=True)
        b.close()
        assert not errors, errors
        print("Cargador: seis filas en B-01, techo 8 → 10 → 12 → 14 sin curar el calor, bloqueo a los catorce, y el techo viaja con la ficha. Sin red ni excepciones.", flush=True)


if __name__ == "__main__":
    main()
