#!/usr/bin/env python3
"""Dos ópticas del VT-02, la salida del pozo y los controles del XDC offline. --base añade una
ranura escrita por la edición anterior. --visita exporta una noche jugable usando el menú real."""

import argparse, json, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from astillero_web import ROOT, Run
from agua_web import raw
from vestigios_web import bind
from relieves_web import descent
from linterna_web import point
from variantes_grutas_web import march
from inmersion_web import route, axes, HELP
from horizontes_web import walk
from baliza_web import local_slot, go
from partidas_web import home, play, transfer, end, press, task, reload, settle, commit_ready

# No se lee el flag lógico como sustituto de ver luz. Se aíslan las capas que usa el mundo.
# Misma superficie periódica, tres cámaras; barrera del lado de la proa y del de la popa.
PIXELS = r"""()=>{
 const N=m('night_watch'),A=m('night_art'),U=m('util'),R=N.FLOOD_RANGE,W=400,H=154,P=2048;
 const ca=document.createElement('canvas');ca.width=W;ca.height=H;const c=ca.getContext('2d',{willReadFrequently:true});
 let wall=[],x=3;const col=i=>U.wrap(i,P/16);
 const p={width:P,tileAt(i,j){return +(j>=8 || wall.includes(col(i)))},tileAtPx(x,y){return this.tileAt(Math.floor(x/16),Math.floor(y/16));},surfaceAt(x){return wall.includes(col(Math.floor(x/16)))?0:128;}};
 const a={phase:'outside',x:3,y:128,altitude:0,w:177,h:87,clock:0,compression:0,tilt:0,screenX(cx){return U.wrapDelta(cx,this.x,P)}};
 const t={hora:0,ship:a,planet:p};function image(gx,shift=0,housing=false){a.x=gx;const cam=U.wrap(gx-200+shift,P);c.clearRect(0,0,W,H);A.hullLights(c,t,cam,0,W,H,housing);return c.getImageData(0,0,W,H).data;}
 const alpha=(b,x,y)=>b[4*(Math.floor(y)*W+Math.floor(x))+3];
 function eq(v,w,dx=0){for(let y=0;y<H;y++)for(let x=0;x<W-dx;x++)for(let k=0;k<4;k++)if(v[4*(y*W+x+dx)+k]!==w[4*(y*W+x)+k])throw Error('Costura/cámara: '+[x,y,dx]);}
 let open=image(3);eq(open,image(1027));eq(open,image(3,19),19);const housing=image(3,0,true);eq(housing,image(1027,0,true));
 a.x=3;const eyes=[-1,1].map(d=>N.lampMount(a,d,1).eye);const out={far:0,rock:0,left:0,right:0,floor:0,beyond:0,sample:[]};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(alpha(open,x,y)){
   if(y>131)out.rock++;if(y===128)out.floor++;(x<200?out.left++:out.right++);
   if(Math.min(...eyes.map(e=>Math.hypot(x+.5-(e.x+197),y+.5-e.y)))>R+1.0)out.far++;
 }
 for(let j=0;j<2;j++){const d=j?1:-1,e=eyes[j];out.sample.push(alpha(open,e.x+197+d*25,e.y+13));
  const i=Math.floor(e.x/16)+d*2;wall=[col(i)];const hit=image(3);const xb=197+(d>0?i+1:i)*16;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d*(x-xb)>1&&alpha(hit,x,y))out.beyond++;
  wall=[];
 }
 t.hora=11;if(image(3).some(Boolean)||image(3,0,true).some(Boolean))throw Error('Faros diurnos');
 return out;
}"""
BIND = r"""()=>{window.N=m('night_watch');window.ha=()=>m('headlamp').lampArea(s);window.lit=()=>N.workLightTarget(s);window.rig=()=>N.rigPosition(s);
 window.atEdge=dawn=>{let lo=dawn?5:17,hi=dawn?7.5:19.5;for(let i=0;i<36;i++){const h=(lo+hi)/2;if(N.nightSurface(h)===dawn)lo=h;else hi=h;}
 s.hora=hi-12/3600;steps(1);};
 window.shotsHeard=[];let f=g.audio.play.bind(g.audio);g.audio.play=(id,...a)=>{if(id==='lampDeploy'||id==='lampFold')shotsHeard.push(id);return f(id,...a);};}"""


def setup(q, night=True):
    bind(q.p)
    q.r(HELP)
    if night:
        q.r(BIND)


def direct(q):
    if q.mode == "touch":
        q.hit("s.hud.lampRect")
    elif q.mode == "pad":
        q.pad(11)
    else:
        q.key("t")


def photo(q, name):
    q.photo(name + "-" + q.mode)


def export(q, i):
    transfer(q, "export")
    q.p.locator(f'[data-slot="{i}"]').check()
    with q.p.expect_download(timeout=10000) as ev:
        task(q, "download").click()
    bb = ev.value.path().read_bytes()
    end(q)
    return bb


def pixels(q):
    def measure(label):
        v = q.r(PIXELS)
        assert (
            not (v["far"] or v["rock"] or v["beyond"])
            and v["left"] > 600
            and v["right"] > 600
            and min(v["sample"]) > 35
            and v["floor"] > 45
        ), (label, v)
        print(" ", label, v, flush=True)

    measure("Máscara")
    q.r(
        "window.dCopy=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(im,...a){if(im.width===160&&im.height===160)throw Error('sin copia auxiliar');return dCopy.call(this,im,...a)};void 0"
    )
    try:
        measure("Sin copia auxiliar")
    finally:
        q.r("CanvasRenderingContext2D.prototype.drawImage=dCopy;void 0")


def field(q, visit):
    route(q, "V1-2A-G00")
    setup(q)
    q.r("g.setLanguage('en' )" if q.mode == "pad" else "g.setLanguage('es')")
    q.tick(2)
    q.ok("s.ship.canBoard(s.player) && ha()==='' && !s.hud.lampRect && !lit()")
    if q.mode == "pad":
        q.pad(11)
    else:
        q.key("t")
    q.ok("!s.lampOn && !s.hud.lampRect")
    q.r("atEdge(false)")
    q.ok("!s.hud.lampRect")
    q.tick(14)
    q.ok(
        "ha()==='surfaceNight' && s.hud.lampRect && !s.lampOn && lit() && rig()>0 && rig()<1 && shotsHeard.join()==='lampDeploy'"
    )
    q.tick(35)
    q.ok("rig()===1")
    q.r("s.hora=22.5;g.setZoom(.84);phys(160)")
    photo(q, "01-pasarela")
    if visit:
        q.r(
            "const D=Date;window.Date=class extends D{constructor(...xs){super(...(xs.length?xs:[D.UTC(2026,10,18,22,32)]));}};void 0"
        )
        local_slot(q, 2)
        bb = export(q, 2)
        visit.parent.mkdir(parents=True, exist_ok=True)
        visit.write_bytes(bb)
        home(q)
        play(q, "continue")
        settle(q)
        q.ok("!s.lampOn && lit()")
    direct(q)
    q.ok("s.lampOn && s.ship.free && s.hud.lampRect")
    photo(q, "02-casco")
    # Con ratón, el pulsador y el arrastre nunca disparan. A pie con los otros dos dispositivos, se prueba su atajo.
    if q.mode == "keys":
        q.key("v")
        q.ok("s.sia.mode==='fuego'")
        q.p.mouse.move(*q.r("xy(s.hud.lampRect)"))
        q.p.mouse.down()
        q.p.mouse.move(*q.r("xy({x:210,y:90})"))
        q.tick(24)
        q.p.mouse.up()
        q.tick(2)
        q.ok("!s.lampOn && s.sia.heat===0")
        q.key("v")
        direct(q)
    x0 = q.r("s.player.x")
    xx = q.r("s.player.x-360")
    walk(q, xx)
    q.ok(
        "s.ship.free && s.lampOn && !s.ship.canBoard(s.player) && lit() && rig()===1 && ha()==='surfaceNight' && m('grotto_drip').grottoEyes(s)===null"
    )
    q.r("phys(110)")
    photo(q, "05-exterior")
    if q.mode in ["touch", "pad"]:
        if q.mode == "touch":
            q.ok("g.touch.iconoB==='lamp'")
        q.act("B")
        q.ok("!s.lampOn && s.ship.free && !s.supplyModal")
        q.act("B")
        q.ok("s.lampOn && !s.supplyModal")
    q.r("atEdge(true)")
    q.ok("s.lampOn && lit()")
    q.tick(15)
    q.ok("!s.lampOn && !s.hud.lampRect && !lit()")
    q.tick(32)
    q.ok("rig()===0")
    q.r("s.hora=22.75;phys(70)")
    q.ok("lit() && !s.lampOn")
    walk(q, x0)
    q.ok("s.ship.canBoard(s.player)")
    # Coincidencia intencionada: cofre LR-01 al pie de la rampa, no una tecla de cofre simulada.
    # Sólo se prepara la baja/contenido; el juego crea el anclaje, llave y cofre y resuelve el cobro.
    q.r("s.inventario.add('copper',2);s.player.health=0;steps(1)")
    go(q, "!s.returning")
    q.ok(
        "s.ship.canBoard(s.player) && m('return_field').nearReturns(s).length===1 && !s.inventario.count('copper') && !s.lampOn"
    )
    direct(q)
    q.ok("s.lampOn && s.returns.rows.length===1")
    q.act("B")
    q.ok("!s.returns.rows.length && s.lampOn && s.ship.free && s.inventario.count('copper')===2")
    # En la misma posición la siguiente acción ya opera la pasarela, no el faro.
    q.act("B")
    go(q, "s.ship.phase==='ready'")
    q.ok("!s.lampOn && !s.hud.lampRect && lit()")
    q.act("A")
    go(q, "s.ship.phase==='lift' && s.ship.altitude>20")
    q.ok("lit() && rig()===1")
    go(q, "s.ship.phase==='flight'")
    q.ok("s.ship.altitude<80 && lit()")
    axes(q, 0, -1)
    go(q, "s.ship.altitude>84")
    q.ok("!lit()")
    go(q, "s.ship.altitude>133")
    axes(q)
    go(q, "rig()===0")
    q.act("A")
    go(q, "s.ship.phase==='descent'")
    q.ok("s.ship.altitude>80 && !lit()")
    go(q, "s.ship.altitude<78")
    q.ok("lit()")
    go(q, "s.ship.altitude<36")
    photo(q, "03-maniobra")
    go(q, "s.ship.phase==='landed'")
    q.ok("s.ship.aboard && lit()")
    q.act("B")
    go(q, "s.ship.free")
    q.ok("s.hud.lampRect && !s.lampOn && lit() && ha()==='surfaceNight'")
    print(
        q.mode,
        q.r("g.i18n.language"),
        "· anochecer/amanecer cruzados por el reloj; regreso desde 22 bloques, cofre antes de la pasarela, despegue, vuelo, descenso y desembarque.",
        flush=True,
    )
    # Visitas históricas sólo para los interiores; no forman parte de la prueba de migración.
    if q.mode != "pad":
        point(q.p, "galeria")
        q.r("s.hora=22.5;steps(3)")
        direct(q)
        walk(q, 137, True)
        q.act("B")
        q.ok("s.supplyModal.kind==='chest' && s.lampOn && !s.hud.lampRect")
        q.key("t")
        q.ok("s.lampOn")
        q.hit("ch('back')")
        walk(q, 36, True)
        q.act("B")
        q.ok("!s.inside && ha()==='cave' && s.lampOn")
        for hour, area in [(22, "surfaceNight"), (12, "")]:
            point(q.p, "laboratorio")
            q.r(f"s.hora={hour};steps(3)")
            q.act("B")
            q.ok("s.inside.room==='lab'")
            direct(q)
            q.ok("s.lampOn")
            walk(q, 34, True)
            q.act("B")
            q.ok(f"!s.inside && ha()==='{area}' && s.lampOn==={str(bool(area)).lower()}")
        point(q.p, "puesto")
        q.r("s.hora=22.5;steps(2)")
        q.key("t")
        q.ok("!s.lampOn && !s.hud.lampRect && !N.outsideHull(s)")
    pixels(q)


def crossing(q, b, f, prior, new, log):
    # Se llega andando al pozo de MIROSS: sin tocar posiciones ni escribir celdas desde la prueba.
    descent(q, ("4", 17, 168, "rime", "MIROSS-831"))
    q.r("s.hora=22.5;steps(4)")
    q.ok("g.version==='pre-1.0' && s.lampOn && m('headlamp').lampArea(s)==='cave'")
    n = q.r("s.planet.rotos.size")
    local_slot(q, 0)
    old = q.r("g.saves.get(0)")
    assert old["headlamp"] and n > 0 and old["version"] == "pre-1.0"
    bank = q.r("localStorage.getItem(g.saves.key)")
    reload(q, f, new)
    q.ok("g.version==='pre-1.0.1'")
    play(q, "continue")
    q.ok("g.desk.mode==='version'")
    press(q, "cancel")
    assert q.r("localStorage.getItem(g.saves.key)") == bank
    home(q)
    play(q, "load")
    q.hit("g.title.slotRects[0]")
    press(q, "accept")
    settle(q)
    setup(q)
    q.ok("s.lampOn && ha()==='cave' && s.ship.free")
    assert (
        q.r("s.encodeExcavated()") == old["excavado"]
        and q.r("s.inventario.toJSON()") == old["inventory"]
    )
    assert q.r("localStorage.getItem(g.saves.key)") == bank
    # Amanecer no apaga un casco que sigue bajo el techo. Volver al umbral del pozo antes de ascender.
    q.r("atEdge(true);phys(35)")
    q.ok("s.lampOn && ha()==='cave' && !lit()")
    q.r("s.hora=22.5;steps(2)")
    march(q, 17)
    # Salir por el mismo agujero con el jet: no teletransportar al actor para simular el cambio de zona.
    axes(q, 0, -1)
    go(q, "ha()==='surfaceNight' && s.player.y<s.planet.crustY[17]-16", 420)
    q.ok("s.lampOn && s.hud.lampRect")
    axes(q, 1, -1)
    go(q, "dist(17.5*16,s.player.x)>59", 260)
    axes(q)
    go(q, "s.player.onGround", 430)
    q.ok("s.lampOn && ha()==='surfaceNight'")
    photo(q, "04-pozo")
    local_slot(q, 1)
    newrec = q.r("g.saves.get(1)")
    assert (
        newrec["headlamp"]
        and newrec["version"] == "pre-1.0.1"
        and newrec["createdWith"] == old["createdWith"]
    )
    assert q.r("g.saves.get(0)") == old
    bb = export(q, 1)
    withred = Run(b, f, q.mode, log, None, True)
    transfer(withred, "import")
    withred.p.locator("#sdFile").set_input_files(
        {"name": "noche.voyager.json", "mimeType": "application/json", "buffer": bb}
    )
    commit_ready(withred)
    press(withred, "commit")
    end(withred)
    home(withred)
    play(withred, "load")
    withred.hit("g.title.slotButtons.keys.imported")
    withred.hit("g.title.slotRects[0]")
    if withred.r("g.desk.active"):
        press(withred, "accept")
    settle(withred)
    setup(withred)
    withred.ok("s.lampOn && ha()==='surfaceNight' && lit() && g.saves.get(0)===null")
    assert withred.r("s.encodeExcavated()") == newrec["excavado"]
    withred.ctx.close()
    reload(q, f, prior)
    home(q)
    play(q, "load")
    q.hit("g.title.slotRects[1]")
    q.ok("g.desk.mode==='version' && !document.querySelector('[data-task=accept]')")
    press(q, "cancel")
    home(q)
    play(q, "load")
    q.hit("g.title.slotRects[0]")
    settle(q)
    q.ok("s.lampOn && __modules['src/game/headlamp.js'].lampArea(s)==='cave'")
    assert q.r("g.saves.get(0)") == old
    print(
        q.mode,
        "· pre-1.0 → .1:",
        n,
        "bloques, aviso/cancelación, jet del pozo al exterior encendido, guardado y archivo a perfil vacío. La ranura original vuelve a abrirse en pre-1.0.",
        flush=True,
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--base", type=Path)
    ap.add_argument("--shots", type=Path)
    ap.add_argument("--visita", type=Path)
    ap.add_argument("--motor", choices=["chromium", "webkit", "ambos"], default="ambos")
    ap.add_argument("--tramo", choices=["campo", "traslado", "ambos"], default="ambos")
    v = ap.parse_args()
    err = []
    if v.shots:
        v.shots.mkdir(exist_ok=True, parents=True)
    if v.tramo == "traslado" and not v.base:
        ap.error("El traslado requiere el XDC --base pre-1.0")
    with ZipFile(v.xdc) as z:
        assert (
            set(z.namelist()) == {"index.html", "manifest.toml", "icon.png"}
            and tomllib.loads(z.read("manifest.toml").decode())["name"] in ["Voyager: El ajuste final", "Voyager: Punto de encuentro"]
        )
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        f = Path(td) / "index.html"
        f.with_name("webxdc.js").touch()
        new = raw(v.xdc)
        for name in ["chromium", "webkit"] if v.motor == "ambos" else [v.motor]:
            b = getattr(pw, name).launch()
            print(name, b.version, flush=True)
            modes = ["keys", "pad"] if name == "chromium" else ["touch"]
            if v.tramo != "traslado":
                for md in modes:
                    f.write_bytes(new)
                    q = Run(b, f, md, err, v.shots, True)
                    field(q, v.visita if md == "keys" else None)
                    q.ctx.close()
                # Abrir la muestra exacta incluida en el editable con las ranuras locales vacías.
                packaged = ROOT / "test/fixtures/ruta/NOCHE-ALONDRA.voyager.json"
                q = Run(b, f, modes[0], err, None, True)
                transfer(q, "import")
                q.p.locator("#sdFile").set_input_files(str(packaged))
                commit_ready(q)
                press(q, "commit")
                end(q)
                home(q)
                play(q, "load")
                q.hit("g.title.slotButtons.keys.imported")
                q.hit("g.title.slotRects[0]")
                if q.r("g.desk.active"):
                    press(q, "accept")
                settle(q)
                setup(q)
                q.ok(
                    "s.cuerpo.name==='HELEDA-580' && s.loadedImport===0 && !g.saves.get(0) && !s.lampOn && lit() && !!s.hud.lampRect"
                )
                q.ctx.close()
            if v.base and v.tramo != "campo":
                prior = raw(v.base)
                f.write_bytes(prior)
                q = Run(b, f, modes[0], err, v.shots, True)
                crossing(q, b, f, prior, new, err)
                q.ctx.close()
            b.close()
    assert not err, err
    print("Sin solicitudes externas ni excepciones de página.", flush=True)


if __name__ == "__main__":
    main()
