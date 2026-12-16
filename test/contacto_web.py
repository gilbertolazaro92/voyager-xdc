#!/usr/bin/env python3
"""Disparos reales con el equipo de EVA. Se parte de una visita de pruebas en la puerta del D-12."""

import json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from rumbos_web import html
from vestigios_web import bind, walk


def demo(q):
    r = q.r
    bind(q.p)
    rec = json.loads((ROOT / "test/fixtures/vestigios/cupula.json").read_text())
    r(
        "v=>{for(const b of Object.values(v.progreso))for(const a of b.vestiges?.sites||[])delete a.guardHP;g.startGame(v);steps(3)}",
        rec,
    )
    q.key("e")
    q.ok("s.inside.room==='dome'")
    if r("s.supplyModal?.kind==='passcode'"):
        q.tick(113)
        q.key(str((r("s.supplyModal.right") + 1) % 3 + 1))
        q.tick(72)
    r("window.guard=()=>m('watch_room').guardOf(s)")
    q.ok("guard().hp===24")
    walk(q.p, 92, True)
    q.key("v")
    q.p.keyboard.down("x")
    r("runUntil(()=>!!guard().pose,100)")
    at = r("[guard().pose.x,guard().pose.y]")
    r("phys(20)")
    after = r("[guard().pose.x,guard().pose.y]")
    assert after[0] < at[0] and after[1] > at[1], (at, after)
    r("runUntil(()=>guard().hp===0,420)")
    q.p.keyboard.up("x")
    q.ok("s.inside.watch.burst.t<.43&&guard().drop.n===2")
    r("s.saveToSlot(0);g.startGame(g.saves.get(0));steps(3)")
    q.ok("guard().hp===0&&guard().drop.n===2&&!s.inside.watch.burst")
    print(
        q.mode,
        "Lapa: 24 → 0; se desprende y avanza; una explosión, un depósito de restos.",
        flush=True,
    )


if __name__ == "__main__":
    errors = []
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        f = Path(td) / "index.html"
        f.write_bytes(html(ROOT / "voyager.xdc"))
        f.with_name("webxdc.js").touch()
        for eng in [pw.chromium, pw.webkit]:
            b = eng.launch()
            q = Run(b, f, "keys", errors, None)
            demo(q)
            q.ctx.close()
            b.close()
    assert not errors, errors
