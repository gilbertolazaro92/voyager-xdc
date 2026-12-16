#!/usr/bin/env python3
"""A/B entre dos XDC publicados. Mismas órdenes frente a una patrulla y en la toma; sólo .1 tiene
lámparas de superficie. Se comparan estados físicos, no capturas ni el campo nuevo de la maniobra."""

import argparse, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from agua_web import raw
from vestigios_web import bind
from brisa_web import HASHES


def sample(q, new):
    bind(q.p)
    q.r(
        """()=>{g.state.seed=123456789;g.startGame();s.cargarCuerpo(s.sistema.bodies.find(q=>q.type==='scorched'&&q.danger===2),false);s.hora=22.5;
       const x=s.post.base-5*16;s.player.putOnSurface(x);s.cam.x=m('util').wrap(x-g.renderer.worldW/2,s.planet.width);s.cam.y=s.player.y-g.renderer.worldH*.6;steps(4);}"""
    )
    q.key("t")
    assert q.r("s.lampOn") == new
    threat = q.r(
        """()=>{const out=[];for(let i=0;i<96;i++){
       phys(3);out.push([s.post.state,s.post.x,s.post.y,...s.field.robots.map(a=>[a.id,a.x,a.y,a.state,a.wind,a.hp]), s.field.bolts.map(b=>[b.x,b.y,b.vx,b.vy]),s.player.health,s.player.shield,s.sia.heat,s.player.jetFuel,s.ship.fuel,s.reactor.charge]);}return out;}"""
    )
    assert any(row[0] == "aviso" for row in threat) and any(row[-5] < 100 for row in threat)
    q.r(
        """()=>{g.state.seed=82;g.startGame();s.hora=22.5;steps(4);window.trace=[];window.record=()=>{const a=s.ship;trace.push([a.phase,a.x,a.y,a.gear,a.fuel,s.player.health,s.player.jetFuel,s.sia.heat,s.reactor.charge]);};window.follow=(p,n)=>{for(let i=0;i<n;i++){phys(2);record();if(p())return;}throw Error('Fase atascada: '+p);};}"""
    )
    q.key("e")
    q.r("follow(()=>s.ship.phase==='ready',200)")
    q.key("Space")
    q.r("follow(()=>s.ship.phase==='flight',160)")
    q.p.keyboard.down("ArrowUp")
    q.r("follow(()=>s.ship.altitude>138,180)")
    q.p.keyboard.up("ArrowUp")
    q.tick(3)
    q.key("Space")
    q.r("follow(()=>s.ship.phase==='landed',220)")
    q.key("e")
    q.r("follow(()=>s.ship.free,120)")
    flight = q.r("trace")
    return threat, flight, q.r(HASHES)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--base", required=True, type=Path)
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a = p.parse_args()
    errs = []
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        for engine in [pw.chromium, pw.webkit]:
            b = engine.launch()
            results = []
            for path, flag in [(a.base, False), (a.xdc, True)]:
                f.write_bytes(raw(path))
                q = Run(b, f, "keys", errs, None, True)
                results.append(sample(q, flag))
                q.ctx.close()
            (t0, sky0, bank0), (t1, sky1, bank1) = results
            assert t0 == t1 and sky0 == sky1
            assert bank1.keys() - bank0.keys() == {"lampDeploy", "lampFold"} and all(
                bank1[k] == v for k, v in bank0.items()
            )
            print(
                engine.name,
                "·",
                len(t1),
                "lecturas de aviso, posición, disparos, escudo y recursos; ",
                len(sky1),
                "lecturas de embarque, combustible, altitud, tren y toma idénticas a pre-1.0. Banco anterior:",
                len(bank0),
                "PCM sin cambiar.",
                flush=True,
            )
            b.close()
    assert not errs, errs


if __name__ == "__main__":
    main()
