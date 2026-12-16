#!/usr/bin/env python3
"""Tinta de los iconos en el menú realmente dibujado, no en una miniatura de prueba."""

import argparse, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from muelle_compartido_web import pilot, boot, lobby, propose, rx, join

PIGMENTO = """()=>{const ctx=g.renderer.ctx,U=__modules['src/game/panel_ink.js'].U;return Object.fromEntries(s.pauseOptions().map((o,k)=>{const r=s.pauseRects[k],x=r.x+9,y=r.y+Math.floor(r.h/2)-4,c=U[k===s.pauseIndex?'sun':'dim'];const buffer=document.createElement('canvas');buffer.width=buffer.height=7;const probe=buffer.getContext('2d',{willReadFrequently:true});probe.imageSmoothingEnabled=false;const kx=ctx.canvas.width/g.renderer.width,ky=ctx.canvas.height/g.renderer.height;probe.drawImage(ctx.canvas,x*kx,y*ky,7*kx,7*ky,0,0,7,7);const d=probe.getImageData(0,0,7,7).data;let mask='';for(let i=0;i<d.length;i+=4)mask+=('#'+Array.from(d.slice(i,i+3),n=>n.toString(16).padStart(2,'0')).join('')===c.toLowerCase()?'+':'.');return [o.id,mask]}))}"""


def run(td, raw, b, mode, lang, base, shots):
    errs = []
    q = pilot(td, raw, b, mode, "Prueba " + lang, True, errs)
    boot(q)
    q.r("l=>g.i18n.setLanguage(l)", lang)
    lobby(q)
    o = propose(q, 2026)
    rx(q, [o])
    join(q)
    if not base:
        assert not q.p.locator("#wireLaunch").count()
        q.key("j")
        q.ok("!s.paused && !g.crew.chatDesk.active")
    if mode == "touch":
        q.hit("g.touch.buttons.P")
    else:
        q.key("Escape")
    q.ok("s.paused && s.pauseRects.length===s.pauseOptions().length")
    q.tick(2)
    inks = q.r(PIGMENTO)
    counts = {k: m.count("+") for k, m in inks.items()}
    print(("Base" if base else "Ensayo"), lang, mode, counts, flush=True)
    assert all(counts[k] >= 7 for k in ("resume", "settings", "menu")), counts
    if base:
        assert counts["fleet"] == counts["chat"] == 0
    else:
        assert (
            min(counts["fleet"], counts["chat"]) >= 7 and inks["fleet"] != inks["chat"]
        )
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
        q.p.screenshot(
            path=str(shots / (("antes-" if base else "despues-") + lang + ".png"))
        )
    if not base:
        if mode == "keys":
            q.key("ArrowDown")
            q.key("ArrowDown")
            q.key("Enter")
        else:
            q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='chat')]")
        q.ok(
            "s.paused&&g.crew.chatDesk.active&&g.crew.chatDesk.mode==='home'&&!g.crew.chatDesk.publicTalk"
        )
        q.r("document.querySelector('#wireClose').click()")
        q.tick(2)
        q.ok("s.paused&&!g.crew.chatDesk.active")
    assert errs == [], errs
    q.ctx.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--xdc", type=Path, required=True)
    ap.add_argument("--base", action="store_true")
    ap.add_argument("--shots", type=Path)
    a = ap.parse_args()
    with ZipFile(a.xdc) as z:
        raw = z.read("index.html")
    with tempfile.TemporaryDirectory() as t, sync_playwright() as p:
        for engine, mode, lang in [
            (p.chromium, "keys", "es"),
            (p.webkit, "touch", "en"),
        ]:
            b = engine.launch()
            run(Path(t), raw, b, mode, lang, a.base, a.shots)
            b.close()


if __name__ == "__main__":
    main()
