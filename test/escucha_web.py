#!/usr/bin/env python3
"""Auditoría en el XDC sin red: misión Selene continua, y visitas enfocadas a RC-08, guardianes y abordaje.
El arnés observa la mezcla digital y las fuentes nativas; no reproduce sonidos ni llama a los modelos de trueque o asalto.
"""

import argparse, json, tempfile
from collections import Counter
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from rumbos_web import html
from selene_web import mission
from recicladora_web import run as use_mill

TRACE = r"""()=>{if(window.earQA||!globalThis.VOYAGER)return;const g=VOYAGER,a=g.audio;let peak=0,starts=0,frames=0,seen={},asked={},meter=null,ana=null;
 for(const T of [globalThis.AudioBufferSourceNode,globalThis.OscillatorNode]){if(!T)continue;const start=T.prototype.start;T.prototype.start=function(...xs){starts++;return start.apply(this,xs);};}
 function connect(){if(meter||!a.context)return;const c=a.context,master=a.finalOutput(),z=c.createGain();z.gain.value=0;ana=c.createAnalyser();ana.fftSize=512;master.connect(ana);meter=c.createScriptProcessor(1024,1,1);master.connect(meter);meter.connect(z);z.connect(c.destination);meter.onaudioprocess=ev=>{const data=ev.inputBuffer.getChannelData(0);for(const x of data)peak=Math.max(peak,Math.abs(x));frames+=data.length;};}
 const orig=a.play.bind(a);a.play=(id,...args)=>{connect();asked[id]=(asked[id]||0)+1;let ok=orig(id,...args);if(ok)seen[id]=(seen[id]||0)+1;return ok;};
 function rms(){if(!ana)return 0;const v=new Float32Array(ana.fftSize);ana.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((n,x)=>n+x*x,0)/v.length);}
 window.earQA={connect,reset(){seen={};asked={};peak=frames=starts=0;},report:()=>({peak,starts,seen:{...seen},asked:{...asked},frames,rms:rms(),muted:a.muted})};

}"""


def load(q, rel, patch=None):
    v = json.loads((ROOT / "test/fixtures" / rel).read_text())
    if patch:
        patch(v)
    q.r("v=>{g.startGame(v);steps(5)}", v)


def setup(b, f, mute, errors):
    q = Run(b, f, "keys", errors, None, stable_origin=True)
    past = []
    q.ear_history = past
    q.ctx.add_init_script("window.addEventListener('load'," + TRACE + ");")
    q.r(TRACE)
    q.p.keyboard.press("Shift")
    q.p.wait_for_function("VOYAGER.audio.context?.state==='running'", polling=40)
    q.r("earQA.connect()")
    if mute:
        q.r("g.audio.toggleMute()")
    q.p.wait_for_timeout(180)
    q.r("earQA.reset()")
    return q, past


def waitstate(pg, expr, n=2600):
    return pg.evaluate(
        "()=>{const f=()=>("
        + expr
        + ");for(let i=0;i<"
        + str(n)
        + ';i+=3){if(f())return i;steps(3);}if(!f())throw Error("Ruta: "+f+" en "+s.ship?.phase)}'
    )


def selene(q):
    def tick(p, n=1):
        p.evaluate("n=>steps(n)", n)

    def key(p, k, n=1):
        p.keyboard.down(k)
        tick(p, n)
        p.keyboard.up(k)
        tick(p, 2)

    def require(p, expr):
        assert p.evaluate(expr), expr

    mission(
        q.p,
        tick,
        key,
        waitstate,
        require,
        lambda *args: None,
        before_reload=lambda pg: q.ear_history.append(pg.evaluate("earQA.report()")),
    )
    return q.r(
        "JSON.stringify([s.cuerpo.id,s.site.online,s.site.hasVein(),s.inventario.toJSON(),s.book,s.course])"
    )


def silence(q, paused, slider):
    q.ok(paused)
    age = q.r(slider)
    start = q.r("earQA.report()")
    q.tick(270)
    q.p.wait_for_timeout(180)
    end = q.r("earQA.report()")
    assert (
        q.r(slider) == age
        and start["starts"] == end["starts"]
        and start["asked"] == end["asked"]
        and end["rms"] < 0.00001
    ), (age, end["rms"])
    q.ok("g.audio.voices.size===0&&g.audio.loops.size===0&&!g.audio.tails.size")


def rooms(q):
    for name, win in [("cupula", True), ("laboratorio", False)]:
        load(q, "vestigios/" + name + ".json")
        q.key("e")
        q.tick(11)
        q.ok("s.supplyModal.kind==='passcode'")
        q.p.wait_for_timeout(155)
        q.key("Escape")
        silence(q, "s.supplyModal.hold", "s.supplyModal.age")
        q.key("Enter")
        q.wait("s.supplyModal.armed")
        right = q.r("s.supplyModal.right")
        q.key(str(1 + (right if win else (right + 1) % 3)))
        q.ok("!!s.supplyModal.result")
        q.p.wait_for_timeout(180)
        q.tick(95)
        q.ok("s.supplyModal===null")
        q.r("s.saveToSlot(0);g.startGame(g.saves.get(0));steps(24)")
        q.ok("!s.supplyModal")
    use_mill(q)
    room = q.r("s.yard.node")
    q.door(room[0])
    q.door("H0")
    q.board_again()
    q.tick(12)
    q.key("k")
    q.ok("s.supplyModal.kind==='wiki'")
    q.key("Enter")
    q.ok("!!s.supplyModal.sheet")
    q.key("Escape")
    q.ok("!s.supplyModal.sheet")
    q.key("Escape")

    def dry(v):
        v["alcaudon"].update(laser=0, missiles=0)
        v["inventory"] = {"copper": 3}
        v["cargo"] = {"copper": 5}

    load(q, "alcaudon/contacto.json", dry)
    q.ok("s.air.phase==='boarding'")
    q.p.wait_for_timeout(190)
    q.key("Escape")
    silence(q, "s.air.boardHold", "s.air.age")
    q.key("Enter")
    q.wait("s.air.age>1.26")
    q.p.wait_for_timeout(110)
    q.wait("s.air.age>2.02")
    q.p.wait_for_timeout(110)
    q.wait("s.air.rects.some(r=>r.key==='return')")
    before = q.r("earQA.report().asked")
    q.tick(240)
    q.ok("s.air.board.pack.copper===1&&s.air.board.hold.copper===2")
    assert before == q.r("earQA.report().asked")
    q.key("Enter")
    q.wait("!s.viaje")
    q.ok(
        "s.cuerpo.id==='P3'&&s.inventario.count('copper')===2&&s.bodega.count('copper')===3"
    )
    return q.r(
        "JSON.stringify([s.cuerpo.id,s.inventario.toJSON(),s.bodega.toJSON(),s.course])"
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--suite", choices=["todo", "selene", "salas"], default="todo")
    o = ap.parse_args()
    errors = []
    states = {}
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        f = Path(td) / "index.html"
        f.write_bytes(html(o.xdc))
        f.with_name("webxdc.js").touch()
        b = pw.chromium.launch()
        for tag, fn in [("selene", selene), ("salas", rooms)]:
            if o.suite not in (tag, "todo"):
                continue
            for mute in (False, True):
                q, history = setup(b, f, mute, errors)
                state = fn(q)
                q.p.wait_for_timeout(180)
                history.append(q.r("earQA.report()"))
                accepted = Counter()
                requests = Counter()
                for v in history:
                    accepted.update(v["seen"])
                    requests.update(v["asked"])
                    assert v["muted"] == mute
                peak = max(v["peak"] for v in history)
                starts = sum(v["starts"] for v in history)
                frames = sum(v["frames"] for v in history)
                assert frames > 10000, (tag, "no hay muestras del dispositivo virtual")
                if mute:
                    assert not accepted and not starts and peak < 0.00001, (
                        accepted,
                        starts,
                        peak,
                    )
                    assert states[tag] == state
                else:
                    states[tag] = state
                    assert starts > 10 and peak > 0.001, (starts, peak)
                if tag == "salas":
                    expected = {
                        "gateWake": 2,
                        "relayReady": 2,
                        "passAccept": 1,
                        "passReject": 1,
                        "robotBurst": 1,
                        "orePress": 1,
                        "boardApproach": 1,
                        "boardClamp": 1,
                        "boardTransfer": 1,
                        "manifestSeal": 1,
                    }
                    for cue, n in expected.items():
                        assert requests[cue] == n and (mute or accepted[cue] == n), (
                            cue,
                            n,
                            requests[cue],
                            accepted[cue],
                        )
                    assert requests["logEntry"] >= 1 and requests["pageTurn"] >= 2
                elif not mute:
                    assert {
                        "chartStamp",
                        "mineCrystal",
                        "logEntry",
                        "hatchSeal",
                        "ignition",
                        "skids",
                    } <= set(accepted), sorted(accepted)
                print(
                    tag,
                    "SILENCIO" if mute else "SONIDO",
                    "fuentes:",
                    starts,
                    "pico digital:",
                    round(peak, 6),
                    "muestras:",
                    frames,
                    flush=True,
                )
                q.ctx.close()
        b.close()
        assert not errors, errors


if __name__ == "__main__":
    main()
