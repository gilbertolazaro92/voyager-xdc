#!/usr/bin/env python3
"""Prueba fuera de línea con dos XDC, localStorage nativo, archivo descargado y controles del jugador."""

import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw


def pick(q, id):
    q.hit(f"g.title.rects[g.title.options().findIndex(o=>o.id==='{id}')]")


def play(q, id):
    if q.r("g.title.mode==='root' && g.title.options().some(o=>o.id==='play')"):
        pick(q, "play")
    pick(q, id)


def home(q):
    q.r("g.goToTitle();steps(3)")


def task(q, id):
    return q.p.locator('#saveDesk [data-task="' + id + '"]')


def press(q, id):
    task(q, id).click()
    q.tick(1)


def settle(q):
    q.r("for(let i=0;i<70&&g.portal.active;i++)steps(1)")


def transfer(q, mode):
    home(q)
    if q.r("g.title.options().some(o=>o.id==='play')"):
        play(q, mode)
    else:
        pick(q, "load")
        q.hit("g.title.slotButtons.keys.files")
        if mode == "import":
            press(q, "import")
    q.ok(f"g.desk.active && g.desk.mode==='{mode}'")


def end(q):
    press(q, "back")
    q.ok("!g.desk.active")


def reload(q, f=None, data=None):
    if f:
        f.write_bytes(data)
    q.p.reload()
    q.r(INIT)


def commit_ready(q):
    task(q, "commit").wait_for()
    q.p.wait_for_function(
        '!document.querySelector("[data-task=commit]").disabled',
        polling=20,
        timeout=7000,
    )


def photo(q, name):
    if name == "03-importar" and q.r("g.title.mode==='play'"):
        q.ok(
            '(()=>{const a=document.querySelector("#saveDesk [data-task=commit]").getBoundingClientRect(),d=document.querySelector("#saveDesk").getBoundingClientRect();return a.top>=d.top && a.bottom<=d.bottom && a.bottom<=innerHeight;})()'
        )
    if q.shots:
        q.p.screenshot(path=str(q.shots / (name + "-" + q.mode + ".png")))


def test(q, f, prior, new):
    r = q.r
    p = q.p
    old = r("g.version")
    reference = r(
        "()=>{const a=[];for(const [j,seed] of [105,74,141].entries()){g.state.seed=seed;g.startGame();steps(6);s.inventario.add('wood',j+2);s.saveToSlot(j);a.push([s.planet.lava?.snapshot().mass??null,s.planet.water?.snapshot().mass??null,s.planet.sheet?.locked?.size??0,s.cuerpo.name]);}g.goToTitle();steps(4);return a;}"
    )
    lava = reference[1][0]
    water, sheet = reference[0][1:3]
    assert (
        lava and water and sheet
    )  # Oráculo de la edición de origen, no un censo fijo de 0.53.
    key = r("g.saves.key")
    before = r("localStorage.getItem(g.saves.key)")
    manual0 = r("g.saves.get(0)")
    reload(q, f, new)
    version = r("g.version")
    secondary = key != r("g.saves.key")
    assert r("g.saves.get(0)") == manual0
    play(q, "continue")
    q.ok(
        "g.desk.mode==='version' && g.engine.scene===g.title && document.activeElement.dataset.task==='cancel'"
    )
    assert (
        old in p.locator(".sd-meta").inner_text()
        and version in p.locator(".sd-meta").inner_text()
    )
    photo(q, "01-aviso")
    press(q, "cancel")
    assert r("k=>localStorage.getItem(k)", key) == before
    home(q)
    play(q, "load")
    q.hit("g.title.slotRects[1]")
    press(q, "accept")
    settle(q)
    q.ok(f's.planet.lava.snapshot().mass==={lava} && s.inventario.count("wood")===3')
    q.key("Escape")
    q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='load')]")
    q.hit("s.slotRects[0]")
    q.ok("g.desk.mode==='version' && s.paused")
    press(q, "cancel")
    q.ok(f"s.paused&&s.pauseMode==='load'&&s.planet.lava.snapshot().mass==={lava}")
    r("s.saveToSlot(1)")
    q.ok("g.saves.get(1).createdWith!==g.version && g.saves.get(1).version===g.version")
    norm = r("localStorage.getItem(g.saves.key)")
    journal = r("localStorage.getItem(g.saves.key+'.cross.1')")
    transfer(q, "export")
    assert task(q, "download").is_disabled()
    sel = p.locator("#saveDesk [data-slot]")
    sel.nth(0).check()
    sel.nth(1).check()
    sel.nth(2).check()
    photo(q, "02-exportar")
    with p.expect_download(timeout=10000) as ev:
        task(q, "download").click()
    dl = ev.value
    assert dl.suggested_filename.endswith(".voyager.json")
    full = dl.path().read_bytes()
    assert len(json.loads(full)["saves"]) == 3
    sel.nth(1).uncheck()
    sel.nth(2).uncheck()
    press(q, "text")
    one = p.locator(".sd-text").input_value()
    assert json.loads(one)["saves"] == [manual0]
    end(q)
    transfer(q, "import")
    p.locator("summary").click()
    p.locator("#saveDesk textarea").fill(one)
    press(q, "check")
    commit_ready(q)
    press(q, "commit")
    q.ok("g.saves.freeImports()===2 && g.saves.get(3).seed===105")
    imp = r("localStorage.getItem(g.saves.importKey)")
    p.locator("#sdFile").set_input_files(
        {"name": "tres.json", "mimeType": "application/json", "buffer": full}
    )
    p.wait_for_function(
        'document.querySelector(".sd-status").classList.contains("error")',
        polling=20,
        timeout=7000,
    )
    assert task(q, "commit").is_disabled()
    assert r("localStorage.getItem(g.saves.importKey)") == imp
    for txt in [
        '{"game":',
        one.replace(reference[0][3], reference[0][3] + "X"),
        one.replace('"format":1', '"format":2'),
    ]:
        p.locator("#saveDesk textarea").fill(txt)
        press(q, "check")
        assert task(q, "commit").is_disabled()
        assert r("localStorage.getItem(g.saves.importKey)") == imp
    end(q)
    home(q)
    play(q, "load")
    q.hit("g.title.slotButtons.keys.imported")
    q.hit("g.title.slotButtons.keys.delRows[0]")
    q.ok("g.title.erase && !g.title.erase.yes")
    q.hit("g.title.erase.rects.no")
    assert r("localStorage.getItem(g.saves.importKey)") == imp
    q.hit("g.title.slotButtons.keys.delRows[0]")
    q.hit("g.title.erase.rects.yes")
    q.ok("g.saves.freeImports()===3")
    transfer(q, "import")
    p.locator("#sdFile").set_input_files(
        {
            "name": "expediciones.voyager.json",
            "mimeType": "application/json",
            "buffer": full,
        }
    )
    commit_ready(q)
    photo(q, "03-importar")
    press(q, "commit")
    q.ok("g.saves.freeImports()===0")
    end(q)
    reload(q)
    assert (
        r("localStorage.getItem(g.saves.key)") == norm
        and r("localStorage.getItem(g.saves.key+'.cross.1')") == journal
    )
    assert r("[3,4,5].map(i=>g.saves.get(i))") == json.loads(full)["saves"]
    q.ok("g.saves.resumeRecord()===g.saves.get(1)")
    play(q, "load")
    q.hit("g.title.slotButtons.keys.imported")
    photo(q, "04-importadas")
    q.hit("g.title.slotRects[0]")
    q.ok("g.desk.mode==='version'")
    press(q, "accept")
    settle(q)
    q.ok(
        f"s.planet.water.snapshot().mass==={water} && s.planet.sheet.locked.size==={sheet}&&s.loadedImport===0"
    )
    q.key("Escape")
    q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]")
    q.ok("s.slotIndex===3")
    q.hit("s.slotRects[0]")
    q.ok("s.slotPendiente===3 && !s.slotConfirmOpcion")
    q.hit("s.slotConfirmRects.yes")
    q.ok(
        "g.saves.get(3).version===g.version && g.saves.resumeRecord()===g.saves.get(3)"
    )
    assert r("localStorage.getItem(g.saves.key)") == norm
    # Simulación sólo del puente de archivos (no un teléfono físico). Cada llamada requiere pulsación.
    r(
        "window.sent=[];window.picks=[];window.webxdc={sendToChat:async m=>sent.push(m),importFiles:async opt=>{picks.push(opt);return [new File(['{}'],'dud.json',{type:'application/json'})];}};"
    )
    transfer(q, "export")
    p.locator('[data-slot="3"]').check()
    press(q, "share")
    q.ok(
        "sent.length===1 && sent[0].file.name.endsWith('.voyager.json') && JSON.parse(sent[0].file.plainText).saves[0].seed===105"
    )
    newFile = r("sent[0].file.plainText")
    press(q, "import")
    press(q, "pick")
    p.wait_for_function(
        'document.querySelector(".sd-status").classList.contains("error")',
        polling=20,
        timeout=7000,
    )
    q.ok(
        'picks.length===1 && picks[0].multiple===false && document.querySelector(".sd-status").classList.contains("error")'
    )
    end(q)
    reload(q, f, prior)
    assert r("g.version") == old
    if secondary:
        assert (
            r("localStorage.getItem(g.saves.key)") == before
            and r("g.saves.get(1).version") == old
            and r("g.saves.get(3)") is None
        )
    else:
        home(q)
        play(q, "load")
        q.hit("g.title.slotRects[1]")
        assert task(q, "accept").count() == 0 and not r("g.portal.active")
        press(q, "cancel")
        transfer(q, "import")
        p.locator("summary").click()
        p.locator("#saveDesk textarea").fill(newFile)
        press(q, "check")
        assert task(q, "commit").is_disabled()
        status = p.locator(".sd-status")
        assert "error" in status.get_attribute("class") and (
            "reciente" in status.inner_text() or "válida" in status.inner_text()
        )
        assert (
            r("localStorage.getItem(g.saves.key)") == norm
        )  # Una edición anterior a las alfa no reconoce esa etiqueta y también debe rechazarla.
    print(
        f"  {q.mode}: {old} → {version}, aviso en Continuar, Cargar y pausa; cancelar no escribe. Archivo descargado con tres partidas, importación atómica y tres locales intactas. Reexportación, borrado confirmado, cuota de huecos y retorno al cliente anterior comprobados.",
        flush=True,
    )


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--base", type=Path, required=True)
    a.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    a.add_argument("--shots", type=Path)
    v = a.parse_args()
    errors = []
    if v.shots:
        v.shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        prior = raw(v.base)
        new = raw(v.xdc)
        for eng, mode in [(pw.chromium, "keys"), (pw.webkit, "touch")]:
            f.write_bytes(prior)
            b = eng.launch()
            q = Run(b, f, mode, errors, v.shots, stable_origin=True)
            test(q, f, prior, new)
            q.ctx.close()
            b.close()
    assert not errors, errors


if __name__ == "__main__":
    main()
