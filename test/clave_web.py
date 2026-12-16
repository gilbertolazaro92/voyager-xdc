#!/usr/bin/env python3
"""Desafíos en puerta real y en Nácar, dos respuestas y recarga de la misma edición."""

import json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from rumbos_web import html


def attempt(q, name, won):
    r = q.r
    rec = json.loads((ROOT / f"test/fixtures/vestigios/{name}.json").read_text())
    r(
        'v=>{for(const d of Object.values(v.progreso)){if(d.wreck)delete d.wreck.hp;for(const a of d.vestiges?.sites||[])delete a.guardHP;}g.startGame(v);steps(5);window.gg=()=>__modules["src/game/watch_room.js"].guardOf(s)}',
        rec,
    )
    if name != "rx-puente":
        q.p.keyboard.down("e")
        q.tick(135)
        q.ok("s.supplyModal?.kind==='passcode'&&!s.supplyModal.armed&&!gg().answer")
        q.p.keyboard.up("e")
    q.tick(120)
    q.ok(
        's.supplyModal.armed&&s.supplyModal.rects.filter(r=>r.key.startsWith("code")).length===3'
    )
    r("s.saveToSlot(2)")
    choices = r("s.supplyModal.labels")
    right = r("s.supplyModal.right")
    goal = right if won else (right + 1) % 3
    if q.mode == "pad":
        for _ in range(4):
            if r("s.supplyModal.focus") == goal:
                break
            q.pad(15)
        assert r("s.supplyModal.focus") == goal
        q.pad(0)
    elif q.mode == "touch":
        q.hit(f's.supplyModal.rects.find(r=>r.key==="code{goal}")')
    else:
        q.key(str(goal + 1))
    q.ok("s.supplyModal.result===gg().answer")
    q.tick(80)
    q.ok("!s.supplyModal")
    n = r("gg().hp")
    assert (n == 0) == won
    r("s.saveToSlot(1);g.startGame(g.saves.get(1));steps(120)")
    q.ok("!s.supplyModal&&!!gg().answer")
    assert n == r("gg().hp")
    room = r("s.inside.room")
    if won:
        # 1.6.7 · Acertar la contraseña paga el triple de chatarra (el custodio se
        # rinde sin pelea); los metales siguen siendo uno de hierro y uno de cobre.
        q.ok("gg().drop.n===6&&gg().drop.iron===1&&gg().drop.copper===1")
    if room == "spool":
        r("s.inside.x=34;steps(2)")
        q.key("e")
        q.tick(110)
        q.ok(
            "s.inside.room==='loom'&&s.supplyModal?.kind==='passcode'&&s.supplyModal.armed"
        )
    r("g.startGame(g.saves.get(2));steps(128)")
    q.ok("s.supplyModal.kind==='passcode'&&!gg().answer&&gg().hp>0")
    assert choices == r("s.supplyModal.labels") and right == r("s.supplyModal.right")
    print(
        q.mode,
        name,
        ("correcta" if won else "fallida"),
        n,
        "al recargar; intento consumido.",
        flush=True,
    )


if __name__ == "__main__":
    errors = []
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        f = Path(td) / "index.html"
        f.write_bytes(html(ROOT / "voyager.xdc"))
        f.with_name("webxdc.js").touch()
        for eng, mode in [
            (pw.chromium, "keys"),
            (pw.chromium, "pad"),
            (pw.webkit, "touch"),
        ]:
            b = eng.launch()
            q = Run(b, f, mode, errors, None)
            attempt(q, "cupula", True)
            attempt(q, "laboratorio", False)
            attempt(q, "rx-puente", False)
            q.ctx.close()
            b.close()
    assert not errors, errors
