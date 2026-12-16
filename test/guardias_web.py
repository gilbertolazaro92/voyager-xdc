#!/usr/bin/env python3
"""Reproduce en XDC reales el hueco del barrido 0.51.2, mide cuatro cadencias y ejercita el aviso de guardado."""

import argparse
import tempfile
import tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from portal_web import setup, pause, INIT, title
from vestigios_web import ROOT, raw, bind, check, tick, tap, key, snap, walk
from linterna_web import point

# Observar pasos de la escena, no disparar por el guardián ni tocar sus relojes.
TRACE = """()=>{window.log={step:0,wind:[],shots:[],hits:[],starts:[]};const run=s.update.bind(s);
 s.update=function(dt,i){let room=s.inside,last=room?.watch,mode=last?.mode,pulse=last?.pulse,fl=last?.stung||0,sh=s.player?.shield,hp=s.player?.health;
 run(dt,i);if(s.inside!==room||!room?.watch)return;const z=room.watch,t=++log.step;
 if(z.mode==='wind' && mode!=='wind')log.wind.push([t,z.mark,room.x]);
 if((z.pulse&&!pulse)||(!('pulse' in z) && z.stung>0 && fl<=0))log.shots.push(t);
 if(s.player.shield<sh-.01||s.player.health<hp-.01)log.hits.push(t);
 if(z.pulse&&!pulse)log.starts.push([z.pulse.fromX,z.pulse.toX,z.pulse.span]);};}"""


def trace_room(browser, f, kind, old, errors, shots):
    ctx, p = setup(browser, f, errors)
    e = p.evaluate
    bind(p)
    point(p, {"lab": "laboratorio", "dome": "cupula", "loom": "rx-puente", "spool": "rx-puente"}[kind])
    if kind != "spool":
        key(p, "e")
    # La estación se recorre como en el juego: el punto de la ruta deja el traje a
    # bordo del Carrete, y al Husillo se entra por su puerta (extremo derecho).
    # Cada puerta tiene su vigía y su contraseña: se falla a propósito para que el
    # vigía quede vivo y en guardia, que es justo lo que esta suite mide.
    def settle_gate():
        fail_gate(p, e)

    settle_gate()
    if kind == "loom" and e("s.inside.room") != "loom":
        walk(p, 34, True)
        key(p, "e")
        settle_gate()
    assert e("s.inside.room") == kind, (kind, e("s.inside.room"))
    e(TRACE)
    e("phys(90)")
    check(p, "!log.wind.length&&!log.hits.length && s.player.shield===s.player.maxShield")
    e("log.step=0")
    # 78 en el pasillo de entrada, desde 34/42. Para el Husillo entramos desde el registrador (extremo derecho).
    direction = -1 if kind == "loom" else 1
    goal = 289 if kind == "loom" else 78
    k = "ArrowLeft" if direction < 0 else "ArrowRight"
    p.keyboard.down(k)
    e(f"runUntil(()=>{direction}*(s.inside.x-{goal})>=0,90)")
    p.keyboard.up(k)
    tick(p)
    exp = e("s.inside.x")
    left = e("log.step")
    dur = 300
    if shots and not old and kind in ("lab", "loom"):
        # Una toma del vuelo, no del destello de daño: el pulso ha recorrido parte de su segmento real.
        e("runUntil(()=>{const p=s.inside.watch.pulse;return p && p.t>p.span*.27},100)")
        snap(p, shots, "pulso-" + kind)
    e(f"runUntil(()=>log.step>={left+dur},340)")
    L = e("log")
    det = L["wind"]
    fired = L["shots"]
    hits = L["hits"]
    periods = [b - a for a, b in zip(fired, fired[1:])]
    if not old:
        assert det and abs(det[0][1] - (305 if kind == "loom" else 61)) <= 3, (
            kind,
            det,
        )  # primer paso fuera de la franja de puerta
        assert 27 <= fired[0] - det[0][0] <= 34, (kind, L)
        assert len(fired) >= 4 and len(hits) >= 3, (kind, exp, L)
        expected = {"lab": 72, "dome": 84, "loom": 66, "spool": 75}[kind]
        assert periods and all(abs(n - expected) <= 1 for n in periods), (kind, periods)
        assert len(L["starts"]) == len(fired)
        assert all(0.10 <= v[2] < 0.55 for v in L["starts"])
        assert e("s.player.shield") < e("s.player.maxShield") and e(
            "s.inside && m('watch_room').guardOf(s).hp>0"
        )
    print(
        f"{browser.browser_type.name} {e('g.version')} {kind} @ {exp:.0f}: {len(fired)} disparos, {len(hits)} impactos; intervalos {periods} pasos/60 Hz.",
        flush=True,
    )
    ctx.close()
    return len(fired), len(hits)


STAMP = """()=>{if(!window.tr){window.tr=[];const f=g.i18n.t.bind(g.i18n);g.i18n.t=(k,...v)=>{tr.push(k);return f(k,...v)}}tr.length=0;s.render(g.renderer);return tr.slice()}"""


def fail_gate(p, e, tries=600):
    """Responde mal la contraseña del vigía. Desde 1.6.0 la pregunta abre la entrada
    y el traje no camina hasta contestarla; aquí interesa el vigía en guardia. No
    se espera indefinidamente: si no hay pregunta abierta (el vigía ya respondió
    antes), no hay nada que hacer."""
    for _ in range(tries):
        if e("s.supplyModal?.kind!=='passcode'"):
            return
        if e("!!s.supplyModal.armed"):
            p.keyboard.press(str((e("s.supplyModal.right") + 1) % 3 + 1))
        e("steps(1)")
    raise AssertionError("la pregunta del vigía no se pudo contestar")


def safety(browser, f, errors):
    ctx, p = setup(browser, f, errors)
    e = p.evaluate
    bind(p)
    point(p, "cupula")
    key(p, "e")
    fail_gate(p, e)
    p.set_viewport_size({"width": 480, "height": 255})
    e("g.resizeForViewport()")
    tick(p, 4)
    p.keyboard.down("ArrowRight")
    e("runUntil(()=>s.inside.x>=74,65)")
    p.keyboard.up("ArrowRight")
    tick(p)
    check(p, "s.inside.watch.mode==='wind'")
    e("runUntil(()=>s.inside.watch.pulse,50)")
    check(p, "s.player.shield===100")
    # Interrumpir el mismo alejamiento con dos menús: el pulso se queda donde estaba, no vence su plazo detrás del panel.
    for btn, flag in [("Escape", "s.paused"), ("i", "s.invOpen")]:
        key(p, btn)
        check(p, flag)
        state = e("JSON.stringify([s.inside.watch,s.player.shield])")
        e("phys(185)")
        assert e("JSON.stringify([s.inside.watch,s.player.shield])") == state
        key(p, btn)
        check(p, "!" + flag)
    p.keyboard.down("ArrowLeft")
    e("runUntil(()=>s.inside.x<=58,25)")
    p.keyboard.up("ArrowLeft")
    tick(p)
    e("phys(150)")
    check(p, "!s.inside.watch.pulse&&s.inside.watch.mode==='scan'&&s.player.shield===100")
    # Máximo zoom del juego: salimos del umbral pero la Lapa todavía queda fuera del marco.
    e("g.setZoom(1.8)")
    p.keyboard.down("ArrowRight")
    e("runUntil(()=>s.inside.x>=65,25)")
    p.keyboard.up("ArrowRight")
    tick(p)
    e("phys(200)")
    check(
        p,
        "!m('habitat').insideNear(s.inside)&&s.inside.watch.mode==='scan'&&!s.inside.watch.pulse&&s.player.shield===100",
    )
    key(p, "0")
    check(p, "s.inside.watch.mode==='wind'&&s.inside.watch.left>.49")
    e("runUntil(()=>s.inside.watch.pulse,48)")
    # Pantalla girada durante un pulso, sin impacto tardío; siguiente contacto con marca nueva.
    p.set_viewport_size({"width": 255, "height": 480})
    e("g.resizeForViewport()")
    tick(p, 5)
    check(p, "!g.worldVisible&&!s.inside.watch.pulse")
    e("phys(200)")
    check(p, "s.player.shield===100")
    p.set_viewport_size({"width": 480, "height": 255})
    e("g.resizeForViewport()")
    e("runUntil(()=>s.inside.watch.mode==='wind',90)")
    check(p, "s.inside.watch.left>.5&&s.player.shield===100")
    e("runUntil(()=>s.player.shield<100,95)")
    check(p, "s.player.shield===77")
    print(
        browser.browser_type.name,
        ": pausa y mochila congelan un pulso; la puerta lo cancela; sin daño fuera de pantalla o con el móvil en vertical. Al recuperar visión hay un aviso entero.",
        flush=True,
    )
    ctx.close()


def confirm(browser, f, errors, shots, lang):
    ctx, p = setup(browser, f, errors)
    e = p.evaluate
    bind(p)
    point(p, "laboratorio")
    fail_gate(p, e)
    e("l=>g.i18n.setLanguage(l)", lang)
    key(p, "Escape")
    tap(p, pause("save"))
    tap(p, "s.slotRects[1]")
    check(p, "s.pauseMode==='root'&&g.saves.get(1)")
    record = e("localStorage.getItem(g.saves.key)")

    def answer_gate():
        # Al volver a entrar en L-07 la pregunta del vigía se abre otra vez y, con
        # ella en pantalla, la pausa no responde. Se acierta: el vigía queda inactivo
        # y no vuelve a preguntar; lo que se mide aquí es el aviso de sobreescribir.
        if e("s.supplyModal?.kind==='passcode'"):
            for _ in range(600):
                if e("!!s.supplyModal.armed"):
                    break
                e("steps(1)")
            p.keyboard.press(str(e("s.supplyModal.right") + 1))
            for _ in range(120):
                if e("!s.supplyModal"):
                    break
                e("steps(1)")
            tick(p, 2)

    def pick():
        # Desde 1.6.7 el panel de guardar es el mismo de cargar en su tercera tecla y
        # el aviso sólo aparece si el espacio tiene algo; se comprueba antes de tocar
        # para no confundir «no abrió» con «abrió sin aviso».
        answer_gate()
        tap(p, pause("save"))
        assert e("s.pauseMode==='save'"), e("[s.pauseMode,s.paused,s.inside&&s.inside.room,s.supplyModal&&s.supplyModal.kind]")
        tap(p, "s.slotRects[1]")

    def clean():
        # El aviso empieza en «cancelar»: lo que menos duele si se pulsa sin mirar.
        # Si la flecha que se acaba de usar para llegar sigue pulsada, el aviso la
        # cuenta como movimiento y salta a «sobreescribir»; se espera a que suelte.
        check(p, "s.slotPendiente===1")
        for _ in range(30):
            if e("s.slotConfirmOpcion===0"):
                break
            tick(p, 1)
        labels = set(e(STAMP))
        assert {"cancel", "overwrite", "overwriteAsk", "overwriteTitle"} <= labels
        assert not labels.intersection(
            {"padSlots", "hintSlots", "hintSlotsTouch", "overwriteHint", "overwriteHintTouch", "padConfirm"}
        ), labels

    pick()
    clean()
    snap(p, shots, "sobreescribir-" + lang)
    key(p, "Enter")
    check(p, "s.slotPendiente===-1")
    assert e("localStorage.getItem(g.saves.key)") == record
    tap(p, "s.slotRects[1]")
    key(p, "ArrowRight")
    check(p, "s.slotConfirmOpcion===1")
    key(p, "Escape")
    check(p, "s.slotPendiente===-1")
    assert e("localStorage.getItem(g.saves.key)") == record
    tap(p, "s.slotRects[1]")
    tap(p, "s.slotConfirmRects.no")
    assert e("localStorage.getItem(g.saves.key)") == record
    tap(p, "s.slotRects[1]")
    p.mouse.click(*e("xy(s.slotConfirmRects.no)"))
    tick(p, 2)
    check(p, "s.slotPendiente===-1")
    assert e("localStorage.getItem(g.saves.key)") == record
    # Identidad inequívoca de los datos nuevos: entrar en L-07 antes de reemplazar la ranura de fuera.
    key(p, "Escape")
    key(p, "Escape")
    check(p, "!s.paused&&!s.inside")
    key(p, "e")
    check(p, "s.inside.room==='lab'")
    answer_gate()
    key(p, "Escape")
    check(p, "s.paused")
    pick()
    clean()
    key(p, "ArrowRight")
    key(p, "Enter")
    check(p, "s.slotPendiente===-1&&s.pauseMode==='root'&&g.saves.get(1).version===g.version")
    second = e("localStorage.getItem(g.saves.key)")
    assert second != record and e("g.saves.get(1).ruinVisit.room") == "lab"
    # El mismo diálogo sin pie con un mando y en otro idioma; B cancela. El pie del selector reaparece al salir.
    e(
        """()=>{window.pad={mapping:'standard',id:'Test',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});window.button=i=>{pad.buttons[i]={pressed:true,value:1};steps(2);pad.buttons[i]={pressed:false,value:0};steps(2)};steps(2);}"""
    )
    tap(p, pause("save"))
    tap(p, "s.slotRects[1]")
    e("button(4)")
    check(p, "g.controls.usingPad")
    clean()
    e("button(1)")
    assert e("localStorage.getItem(g.saves.key)") == second
    assert "padSlots" in e(STAMP)
    e("button(3)")
    check(p, "s.erase?.index===1 && !s.erase.yes")
    assert {"askErase", "eraseWhich", "padConfirm"} <= set(e(STAMP))
    e("button(1)")
    check(p, "!s.erase")
    assert e("localStorage.getItem(g.saves.key)") == second
    tap(p, "s.slotRects[1]")
    tap(p, "s.slotConfirmRects.yes")
    check(p, "s.pauseMode==='root'&&!!g.saves.get(1)&&!g.saves.get(0)&&!g.saves.get(2)")
    print(
        browser.browser_type.name,
        lang,
        ": confirmación sin leyenda; teclado, mando y toques; Cancelar no escribe y Sobreescribir actúa sólo sobre la ranura elegida.",
        flush=True,
    )
    ctx.close()


def migration(browser, f, base, current, err):
    # Crear con la base de la linterna una ranura con luz encendida, botín retirado y un guardián desactivado.
    f.write_bytes(base)
    ctx, p = setup(browser, f, err)
    e = p.evaluate
    bind(p)
    point(p, "descenso")
    key(p, "t")
    check(p, "s.lampOn")
    from vestigios_web import walk

    walk(p, e("ruin('dome').doorX"))
    key(p, "e")
    walk(p, 137, True)
    key(p, "e")
    tap(p, "ch('one')")
    tap(p, "ch('back')")
    walk(p, 90, True)
    p.keyboard.down("ArrowRight")
    tick(p, 3)
    p.keyboard.up("ArrowRight")
    key(p, "v")
    p.keyboard.down("x")
    e("runUntil(()=>m('watch_room').guardOf(s).hp===0,220)")
    p.keyboard.up("x")
    tick(p, 5)
    key(p, "Escape")
    tap(p, pause("save"))
    tap(p, "s.slotRects[2]")
    saved = e("g.saves.get(2)")
    store = e("localStorage.getItem(g.saves.key)")
    assert saved["version"] == "0.51.2" and saved.get("headlamp") and saved["ruinVisit"]["room"] == "dome"
    f.write_bytes(current)
    p.reload()
    e(INIT)
    bind(p)
    tick(p, 8)
    tap(p, title("continue"))
    tick(p, 66)
    check(p, "s.inside.room==='dome'&&s.lampOn&&m('watch_room').guardOf(s).hp===0")
    assert e("localStorage.getItem(g.saves.key)") == store
    now = e("s.captureState()")
    assert (
        all(
            now[k] == saved[k] for k in ("headlamp", "ruinVisit", "excavado", "inventory", "cargo", "workshop")
        )
        and now["progreso"]["P4"]["vestiges"] == saved["progreso"]["P4"]["vestiges"]
    )
    e("phys(340)")
    check(p, 's.inside.watch.mode==="off"&&!s.inside.watch.pulse')
    print(
        browser.browser_type.name,
        ": ranura 0.51.2 con guardián desactivado, cofre, luz y pozo intactos; no se reescribe al cargar.",
        flush=True,
    )
    ctx.close()


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--base", type=Path)
    a.add_argument("--shots", type=Path)
    a.add_argument("--motor", choices=("chromium", "webkit", "ambos"), default="ambos")
    args = a.parse_args()
    current = raw(args.xdc)
    base = raw(args.base) if args.base else None
    errors = []
    with ZipFile(args.xdc) as z:
        m = tomllib.loads(z.read("manifest.toml").decode())
        # El adjunto se llama «Voyager: 1.6» desde que la serie dejó de numerarse
        # por capítulos (1.6.0). La versión es la de la edición abierta: esta suite
        # prueba los vigías sobre cualquier edición de la serie 1.6, no una concreta.
        assert m["name"] == "Voyager: 1.6" and m["version"].startswith("1.6."), (m["name"], m["version"])
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        d = Path(t)
        f = d / "index.html"
        (d / "webxdc.js").touch()
        kinds = ("lab", "dome", "loom", "spool")
        for name in ("chromium", "webkit") if args.motor == "ambos" else (args.motor,):
            b = getattr(pw, name).launch()
            shots = args.shots if name == "chromium" else None
            before = {}
            if base:
                f.write_bytes(base)
                before = {k: trace_room(b, f, k, True, errors, None) for k in kinds}
            f.write_bytes(current)
            for kind in kinds:
                shots_hits = trace_room(b, f, kind, False, errors, shots)
                if base:
                    assert shots_hits[0] > before[kind][0] and shots_hits[1] > before[kind][1]
            safety(b, f, errors)
            for lang in ("es", "en"):
                confirm(b, f, errors, shots, lang)
            if base:
                migration(b, f, base, current, errors)
            b.close()
    assert not errors, errors
    print("Sin red ni errores JavaScript.")


if __name__ == "__main__":
    main()
