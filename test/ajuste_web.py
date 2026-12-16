#!/usr/bin/env python3
"""Prueba el XDC, no una maqueta. Huellas y píxeles de las piezas en cada superficie de la UI.
--base añade la ida y vuelta entre clientes con una LR-01 real y localStorage nativo."""

import argparse, json, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run, INIT
from agua_web import raw
from partidas_web import (
    home,
    play,
    press,
    settle,
    transfer,
    commit_ready,
    task,
    end,
    reload,
)
from retorno_web import doors, walk
from baliza_web import ready, local_slot

# Cada sitio de dibujo debe producir los píxeles de ESA pieza dentro de su propia tecla.
# No se acepta simplemente encontrar la miniatura en caché o un solo color en la ventana.
AUDIT = r"""()=>{
 const m=n=>__modules['src/game/'+n+'.js'], {upgradeStamp}=m('upgrade_art'),{supplyPanel}=m('supply_ui'),{makeCanvas}=m('assets');
 const suit=m('eva_upgrades').BRANCHES,env=m('env_gear').CHANNELS,ship=['core','shrike'],ids=[...suit,...env,...ship], map=new Map();
 for(const id of ids)for(const on of [true,false])map.set(upgradeStamp(id,on),id);
 if(new Set(ids.map(id=>upgradeStamp(id).toDataURL())).size!==ids.length)throw Error('Siluetas duplicadas');
 const saved=JSON.stringify([s.workshop,s.reactor,s.alcaudon,s.inventario.toJSON(),s.bodega.toJSON()]);let count=0;
 for(const [w,h] of [[320,170],[384,205],[480,270]]){
  const ca=makeCanvas(w,h),ctx=ca.getContext('2d',{willReadFrequently:true}),orig=ctx.drawImage.bind(ctx),marks=[];
  // Leer la misma región antes, inmediatamente después y al terminar. A tamaños no
  // enteros WebKit redondea de forma distinta si se remuestrea en OTRO origen.
  ctx.drawImage=(im,...args)=>{if(!map.has(im))return orig(im,...args);
   const prior=ctx.getImageData(...args).data;orig(im,...args);
   marks.push([map.get(im),im,...args,prior,ctx.getImageData(...args).data]);};
  function capture(d,required,keys){
   ctx.clearRect(0,0,w,h);marks.length=0;const sd=Object.create(s);sd.supplyModal={rects:[],focus:0,page:0,branch:0,...d};supplyPanel(ctx,w,h,sd);
   for(const [i,id] of required.entries()){
    const r=keys?sd.supplyModal.rects.find(q=>q.key===keys[i]):null;if(keys&&!r)throw Error('Falta tecla '+id);
    const matches=marks.filter(([k,im,x,y,dw,dh])=>k===id&&(!r||x>=r.x&&y>=r.y&&x+dw<=r.x+r.w&&y+dh<=r.y+r.h));if(!matches.length)throw Error('Sin icono '+id+' en '+JSON.stringify(d));
    const [,im,x,y,dw,dh,prior,A]=matches[0],B=ctx.getImageData(x,y,dw,dh).data;let pixels=0;
    for(let j=0;j<A.length;j+=4)if([0,1,2,3].some(k=>A[j+k]!==prior[j+k])){pixels++;
      if([0,1,2,3].some(k=>A[j+k]!==B[j+k]))throw Error('Icono tapado: '+id+' / '+w+' / '+JSON.stringify(d));}
    if(pixels<8)throw Error('Miniatura vacía: '+id);count++;
   }
   for(const r of sd.supplyModal.rects)if(r.x<0||r.y<0||r.x+r.w>w||r.y+r.h>h)throw Error('Tecla cortada '+r.key+' / '+w+':'+h);
  }
  for(const [bank,rows] of [['eva',[...suit,...env]],['ship',ship]]){
   capture({kind:'gearBook',bank},rows,rows.map(id=>'g:'+id));for(const sheet of rows)capture({kind:'gearBook',bank,sheet},[sheet],null);
  }
  capture({kind:'workbench',page:'suit'},suit,suit.map((id,i)=>'u'+i));capture({kind:'workbench',page:'env'},env,env.map((id,i)=>'u'+i));
  for(const kind of ['shipyard','systems'])for(const page of ['reactor','shrike'])capture({kind,page},ship,['page:reactor','page:shrike']);
 }
 if(saved!==JSON.stringify([s.workshop,s.reactor,s.alcaudon,s.inventario.toJSON(),s.bodega.toJSON()]))throw Error('Efecto lateral de consulta');return count;
}"""


CREW_EDITIONS = {
    "1.6.2": ("1.6", "1.6"),
    "1.6.1": ("1.6", "1.6"),
    "1.6.0": ("1.6", "1.6"),
    "1.5.1": ("1.5", "1.5"),
    "1.5.2": ("1.5", "1.5"),
    "1.5.3": ("1.5", "1.5"),
    "1.5.4": ("1.5", "1.5"),
    "1.5.5": ("1.5", "1.5"),
    "1.5.0": ("1.5", "1.5"),
    "1.4.0": ("1.4", "1.4"),
    "1.1.0": ("1.1", "1.1"),
    "1.0.0": ("1.0", "1.0"),
    "1.0.0-alpha.1": ("Punto de encuentro", "Rendezvous"),
    "1.0.0-alpha.2": ("Travesía compartida", "Shared Passage"),
    "1.0.0-alpha.3": ("Alfa 3", "Alpha 3"),
    "1.0.0-alpha.4": ("Alfa 4", "Alpha 4"),
    "1.0.0-alpha.5": ('Alfa 5', 'Alpha 5'),
    "1.0.0-alpha.6": ('Alfa 6', 'Alpha 6'),
}


def edition(q, expected):
    crew = expected in CREW_EDITIONS
    assert q.r("g.version") == expected and (crew or expected.startswith("pre-1.0"))
    q.p.wait_for_function("__modules['src/game/assets.js'].logoReady()", polling=35)
    q.tick(3)
    for lang, label in zip(
        ("es", "en"), CREW_EDITIONS.get(expected, ("El ajuste final", "The Final Tune-Up"))
    ):
        q.r("l=>g.setLanguage(l)", lang)
        q.tick(2)
        nav = q.p.locator("#titleActions")
        assert (
            q.p.title() == "Voyager: " + label
            and q.r("document.documentElement.lang") == lang
        )
        assert nav.get_attribute(
            "aria-description"
        ) == label + " · " + expected and nav.locator("button").count() == (
            7 if crew else 6
        )
        q.ok(
            "g.title.options().every(o=>o.id!=='changelog') && !document.querySelector('[data-action=changelog]')"
        )
        if lang == "es":
            q.photo("portada-" + q.mode)
    use = json.loads((ROOT / "test/fixtures/ruta/44.json").read_bytes())
    q.r("v=>{g.startGame(v);steps(5)}", use)
    for lang in ["es", "en"]:
        q.r("v=>g.setLanguage(v)", lang)
        assert q.r(AUDIT) == 117
    print(
        q.mode,
        "· 234 comprobaciones de pintura: once miniaturas sin tapar en lista y ficha, bancos y Sistemas, a tres tamaños ES/EN.",
        flush=True,
    )


def crossing(q, b, f, old, new, err):
    visit = ROOT / "test/fixtures/ruta/NACAR-LR01.voyager.json"
    transfer(q, "import")
    q.p.locator("#sdFile").set_input_files(str(visit))
    commit_ready(q)
    press(q, "commit")
    end(q)
    home(q)
    play(q, "load")
    q.hit("g.title.slotButtons.keys.imported")
    q.hit("g.title.slotRects[0]")
    settle(q)
    ready(q)
    local_slot(q, 0)
    prior = q.r("g.saves.get(0)")
    k = q.r("g.saves.key")
    oldIm = q.r("g.saves.importKey")
    get = lambda key: q.r("k=>localStorage.getItem(k)", key)
    before = [get(k), get(oldIm)]
    assert prior["version"] == "0.54.7" and len(prior["returns"]["rows"]) == 1
    reload(q, f, new)
    q.ok(
        "!localStorage.getItem(g.saves.key) && !localStorage.getItem(g.saves.importKey)"
    )
    assert q.r("g.saves.get(0)") == prior
    play(q, "continue")
    press(q, "cancel")
    home(q)
    play(q, "continue")
    press(q, "accept")
    settle(q)
    ready(q)
    q.ok("s.inside.room==='collar' && s.returns.rows[0].load[0].n===6")
    doors(q, "loom")
    doors(q, "spool")
    walk(q, q.r("s.returns.rows[0].anchor.x"))
    q.act("B")
    q.ok("s.inventario.count('scrap')===6&&!s.returns.rows.length")
    local_slot(q, 1)
    rec = q.r("g.saves.get(1)")
    assert (
        rec["createdWith"] == "0.54.7"
        and rec["version"] == q.r("g.version")
        and q.r("g.saves.get(0)") == prior
        and [get(k), get(oldIm)] == before
    )
    transfer(q, "export")
    q.p.locator('[data-slot="1"]').check()
    with q.p.expect_download() as ev:
        task(q, "download").click()
    payload = ev.value.path().read_bytes()
    assert json.loads(payload)["saves"] == [rec]
    end(q)
    clean = Run(b, f, "keys", err, None, stable_origin=True)
    transfer(clean, "import")
    clean.p.locator("#sdFile").set_input_files(
        {"name": "ida.voyager.json", "mimeType": "application/json", "buffer": payload}
    )
    commit_ready(clean)
    press(clean, "commit")
    end(clean)
    home(clean)
    play(clean, "load")
    clean.hit("g.title.slotButtons.keys.imported")
    clean.hit("g.title.slotRects[0]")
    press(clean, "accept")
    settle(clean)
    clean.ok(
        "s.inventario.count('scrap')===6 && s.inside.room==='spool' && !s.returns.rows.length && !g.saves.get(1)"
    )
    assert clean.r("g.saves.get(3)") == rec
    clean.ctx.close()
    reload(q, f, old)
    assert (
        q.r("g.saves.get(0)") == prior
        and q.r("g.saves.isEmpty(1)")
        and [get(k), get(oldIm)] == before
    )
    play(q, "continue")
    settle(q)
    q.ok("s.inside.room==='collar' && s.returns.rows.length===1")
    print(
        q.mode,
        "· .54.7 → pre: LR-01 cobrada físicamente, guardado nuevo, exportación a perfil vacío. El XDC .54.7 conserva también su banco importado y la misma llave.",
        flush=True,
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    p.add_argument("--base", type=Path)
    p.add_argument("--shots", type=Path)
    a = p.parse_args()
    err = []
    if a.shots:
        a.shots.mkdir(exist_ok=True, parents=True)
    with ZipFile(a.xdc) as z:
        assert set(z.namelist()) == {"manifest.toml", "index.html", "icon.png"}
        m = tomllib.loads(z.read("manifest.toml").decode())
        assert (
            m["name"] == "Voyager: El ajuste final"
            and m["version"].startswith("pre-1.0")
        ) or (
            m["version"] in CREW_EDITIONS
            and m["name"] == "Voyager: " + CREW_EDITIONS[m["version"]][0]
        )
        if a.base:
            with ZipFile(a.base) as old:
                assert old.read("icon.png") == z.read("icon.png")
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        f = Path(d) / "index.html"
        f.with_name("webxdc.js").touch()
        new = raw(a.xdc)
        for eng, mode in [(pw.chromium, "keys"), (pw.webkit, "touch")]:
            b = eng.launch()
            f.write_bytes(new)
            q = Run(b, f, mode, err, a.shots, stable_origin=True)
            edition(q, m["version"])
            q.ctx.close()
            if a.base:
                old = raw(a.base)
                f.write_bytes(old)
                q = Run(b, f, mode, err, None, stable_origin=True)
                crossing(q, b, f, old, new, err)
                q.ctx.close()
            b.close()
    assert not err, err


if __name__ == "__main__":
    main()
