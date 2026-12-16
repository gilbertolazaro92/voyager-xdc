#!/usr/bin/env python3
"""EVA y AC-01: disparar con la interfaz real y comprobar la fuente que abrió el mezclador."""

import json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT
from rumbos_web import html
from escucha_web import setup
from flight_contact_web import start, flight, choose
from patrullas_web import NEAR, shoot

PILOT = """()=>{const f=s.air;for(let i=0;i<1750&&f.phase==='fly';i++){const e=f.foes.find(q=>q.id===f.lock)||f.foes[0];pad.axes[1]=e?Math.max(-1,Math.min(1,(e.y+5-f.y)/6)):0;btn(0,!!e&&Math.abs(e.y+5-f.y)<8);btn(1,s.alcaudon.missiles>0&&!!e&&e.x<370&&f.rail<=0&&!f.bolts.some(b=>b.k==='m')&&i%2===0);steps(1);}btn(0,0);btn(1,0);pad.axes[1]=0;steps(16);return [f.result,f.down]}"""
with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
    f = Path(td) / "index.html"
    f.write_bytes(html(ROOT / "voyager.xdc"))
    f.with_name("webxdc.js").touch()
    b = pw.chromium.launch()
    errors = []
    for mute in (False, True):
        q, _ = setup(b, f, mute, errors)
        r = q.r
        r(
            'g.state.seed=123456789;g.startGame();steps(5);s.cargarCuerpo(s.sistema.bodies.find(b=>b.danger===2),false);window.hostile=s.field.robots.find(v=>v.kind==="drone"&&v.zone==="surface");steps(3)'
        )
        assert r("(" + NEAR + ")(hostile)")
        q.ok("hostile.hp===30")
        shoot(q, "hostile")
        q.ok("hostile.hp===0&&s.field.bursts.length===1")
        q.r("s.saveToSlot(1);g.startGame(g.saves.get(1));steps(2)")
        q.ok("s.field.robots.some(q=>q.kind==='drone'&&q.zone==='surface'&&!q.hp)")
        q.mode = "pad"
        q.bind_pad()
        v = json.loads((ROOT / "test/fixtures/alcaudon/contacto.json").read_text())
        start(q, "en", v)
        flight(q)
        q.wait("s.air.foes.some(e=>e.x<370)")
        q.ok("s.air.foes[0].life===4")
        assert r(PILOT) == ["won", 3]
        choose(q, "finish")
        q.wait("!s.viaje")
        start(q, "en", v)
        flight(q)
        q.wait("s.alcaudon.shield<49")
        rec = r("earQA.report()")
        keys = [
            "acRay",
            "acSeeker",
            "acIncoming",
            "acImpact",
            "pursuitServo",
            "reactorBurst",
            "robotBurst",
        ]
        # nearSound comprueba alcance y canal de mundo ANTES de pedir un timbre; los de cabina sí pasan por el bus.
        near = {"pursuitServo", "robotBurst"}
        assert all(rec["asked"].get(k) for k in set(keys) - near), rec["asked"]
        assert rec["asked"]["reactorBurst"] == 3
        for k in near:
            assert rec["asked"].get(k, 0) == (0 if mute else 1), (k, rec["asked"])
        if mute:
            assert not rec["starts"] and not rec["seen"], rec
        else:
            assert all(rec["seen"].get(k) for k in keys), rec["seen"]
        print(
            "Silencio" if mute else "Sonido",
            {k: rec["seen"].get(k, 0) for k in keys},
            "dron y tres bajas orbitales.",
            flush=True,
        )
        q.ctx.close()
    assert not errors, errors
    b.close()
