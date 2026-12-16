#!/usr/bin/env python3
"""Controles de inventario sobre el XDC extraído. Los materiales se preparan como fixture, las operaciones de usuario pasan por el lienzo."""

import argparse, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

CLOCK = """(()=>{let a=[],t=1000;window.requestAnimationFrame=f=>(a.push(f),a.length);window.steps=n=>{while(n-->0){t+=1000/60+.000001;let b=a;a=[];b.forEach(f=>f(t));}};})();"""


class Field:
    def __init__(self, ctx, url, shots):
        self.pg = p = ctx.new_page()
        self.run = p.evaluate
        self.shots = shots
        p.goto(url)
        self.run(
            "window.g=VOYAGER;window.s=g.play;steps(3);g.state.seed=123456789;g.i18n.setLanguage('es');g.startGame();steps(60)"
        )
        self.cdp = ctx.new_cdp_session(p)

    def steps(self, n):
        self.run("n=>steps(n)", n)

    def key(self, k):
        self.pg.keyboard.down(k)
        self.steps(1)
        self.pg.keyboard.up(k)
        self.steps(2)

    def pos(self, k):
        return self.run(
            "k=>{const c=g.canvas.getBoundingClientRect(),v=g.renderer,r=s.invUi.targets.find(q=>q.key===k);if(!r)throw Error(k);return [c.x+(r.x+r.w/2)*c.width/v.width,c.y+(r.y+r.h/2)*c.height/v.height]}",
            k,
        )

    def click(self, k):
        self.pg.mouse.click(*self.pos(k))
        self.steps(2)

    def drag(self, a, b):
        self.pg.mouse.move(*self.pos(a))
        self.pg.mouse.down()
        self.steps(1)
        self.pg.mouse.move(*(self.pos(b) if b else [2, 2]), steps=4)
        self.steps(1)
        self.pg.mouse.up()
        self.steps(2)

    def shot(self, n):
        if self.shots:
            self.pg.locator("#game").screenshot(path=str(self.shots / (n + ".png")))

    def pad(self):
        self.run(
            "window.pad={id:'test',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});steps(2)"
        )

    def btn(self, i):
        self.run(
            "i=>{pad.buttons[i]={pressed:true,value:1};steps(2);pad.buttons[i]={pressed:false,value:0};steps(2)}",
            i,
        )

    def tap(self, k, button=None):
        xy = (
            self.pos(k)
            if button is None
            else self.run(
                "k=>{let b=g.touch.buttons[k],r=g.canvas.getBoundingClientRect();return [r.x+b.x*r.width/g.renderer.width,r.y+b.y*r.height/g.renderer.height]}",
                button,
            )
        )
        self.cdp.send(
            "Input.dispatchTouchEvent",
            {"type": "touchStart", "touchPoints": [{"x": xy[0], "y": xy[1], "id": 1}]},
        )
        self.steps(2)
        self.cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        self.steps(2)

    def bounds(self):
        assert self.run(
            """()=>{let u=s.invUi,r=g.renderer;if(!u||u.targets.some(v=>v.x<0||v.y<0||v.w<=0||v.h<=0||v.x+v.w>r.width||v.y+v.h>r.height))return false;return !u.targets.some((a,i)=>u.targets.slice(i+1).some(b=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h));}"""
        )


def manual(f):
    r = f.run
    r("s.inventario.load({slots:['stone:41',null,'stone:60','wood:6','seeds:3']})")
    f.key("i")
    f.click("q:half")
    f.drag("slot:0", "slot:1")
    assert r("s.inventario.slots[0].n===20&&s.inventario.slots[1].n===21")
    f.click("q:one")
    f.drag("slot:1", "slot:2")
    assert r("s.inventario.slots[2].n===61")
    f.click("q:all")
    f.drag("slot:1", "slot:2")
    assert r("s.inventario.slots[1].n===17&&s.inventario.slots[2].n===64")
    f.drag("slot:0", "slot:3")
    assert r("s.inventario.slots[0].id==='wood'&&s.inventario.slots[3].n===20")
    before = r("s.inventario.toJSON()")
    f.click("q:one")
    f.drag("slot:3", "slot:0")
    f.drag("slot:3", None)
    f.click("slot:4")
    assert r("s.inventario.toJSON()") == before
    f.click("move")
    assert r("!!s.pack.pending")
    f.key("Escape")
    assert r("s.invOpen&&!s.pack.pending")
    f.key("Escape")
    assert not r("s.invOpen")
    f.pad()
    f.btn(8)
    f.btn(3)
    f.btn(0)
    f.btn(13)
    f.btn(13)
    f.btn(0)
    assert r("s.inventario.slots[8].n===3 && s.inventario.slots[0].n===3")
    f.btn(1)
    print(
        "Ratón y mando: mitades impares, unidad, límite de 64, intercambio, cancelación y semillas sin consumo. OK"
    )


def favorites(f):
    r = f.run
    r("s.inventario.load({slots:['stone:62','wood:11','seeds:5','wood:59',null,'crystal:3','stone:4']})")
    f.key("i")
    f.click("slot:2")
    f.click("fav")
    assert r("s.inventario.slots[2].fav")
    f.click("sort")
    assert r(
        "s.inventario.slots[2].id==='seeds'&&s.inventario.slots[2].n===5&&s.inventario.slots[0].n===64&&s.inventario.slots[1].n===6"
    )
    f.shot("favoritos")
    f.click("slot:2")
    f.click("fav")
    assert not r("s.inventario.slots[2].fav")
    f.click("fav")
    f.key("i")
    r("g.saves.save(2,s.captureState(),null);g.goToTitle();g.startGame(g.saves.get(2))")
    f.steps(4)
    assert r("s.inventario.slots[2].fav&&s.inventario.slots[2].n===5")
    print(
        "Favorito dorado: marcado, orden con posiciones protegidas, desmarcado y vuelta desde ranura. OK"
    )


def mobile(f):
    r = f.run
    r('s.inventario.load({slots:["fiber:11",null,"seeds:4","stone:33"]})')
    f.tap(None, "M")
    f.bounds()
    f.tap("slot:3")
    f.tap("q:half")
    f.tap("move")
    f.tap("slot:5")
    assert r("s.inventario.slots[3].n===16&&s.inventario.slots[5].n===17")
    f.shot("mochila-tactil")
    f.tap("close")
    assert not r("s.invOpen")
    print("Táctil: elegir, mover la mitad y cerrar; sin zonas fuera de pantalla o solapadas. OK")


def cargo(f):
    r = f.run
    r(
        """g.state.seed=123456789;g.goToTitle();g.startGame();steps(20);window.setRange=(dx,dy)=>{s.player.x=(s.ship.doorFoot+dx*16+s.planet.width)%s.planet.width;s.player.y=s.ship.doorFootY+dy*16;steps(1)}"""
    )
    # Abrir con ratón, sin I ni un solo recurso en la mochila.
    xy = r(
        """()=>{const q=s.hud.packButton,c=g.canvas.getBoundingClientRect();return [c.x+(q.x+q.w/2)*c.width/g.renderer.width,c.y+(q.y+q.h/2)*c.height/g.renderer.height]}"""
    )
    f.pg.mouse.click(*xy)
    f.steps(3)
    assert r("s.invOpen")
    f.bounds()
    r(
        "s.inventario.load({slots:['stone:40','seeds:8','wood:19','crystal:5','wood:11']});s.inventario.favorite(4);s.bodega.load({slots:Array(31).fill('wood:64').concat('stone:52')});setRange(10,0)"
    )
    f.click("send")
    assert r("s.inventario.slots[0].n===28&&s.bodega.slots[31].n===64&&s.bodega.total()===2048")
    f.shot("limite-parcial")
    f.click("send")
    assert r("s.inventario.slots[0].n===28")
    r("s.bodega.load(null);setRange(10.001,0)")
    f.click("send")
    f.click("match")
    f.click("tab:ship")
    assert r("s.pack.bank==='eva'&&s.bodega.total()===0")
    f.shot("fuera-de-alcance")
    r("setRange(0,11)")
    f.click("send")
    assert r("s.bodega.total()===0")
    r("setRange(6,8)")
    f.click("match")
    assert r("s.bodega.total()===0")
    f.click("q:one")
    f.click("inc")
    f.click("inc")
    f.click("send")
    assert r("s.bodega.total()===3&&s.inventario.slots[0].n===25")
    # Sólo siembra materiales en bodega por orden directa. Se pueden mover todos los no marcados de esos tipos.
    f.click("slot:3")
    f.click("q:one")
    f.click("send")
    f.click("slot:4")
    f.click("send")
    assert r("s.bodega.count('wood')===0&&s.inventario.slots[4].n===11")
    f.click("match")
    assert r(
        "s.bodega.count('crystal')===5&&s.bodega.count('stone')===28&&s.inventario.count('seeds')===8&&s.inventario.count('wood')===30"
    )
    f.click("tab:ship")
    f.click("slot:0")
    hold = r("s.bodega.toJSON()")
    f.click("withdraw")
    f.click("sort")
    f.click("fav")
    f.drag("slot:0", "slot:8")
    assert hold == r("s.bodega.toJSON()")
    f.click("page")
    assert r("s.invUi.huecos[15].i===31")
    f.shot("bodega-exterior")
    f.click("tab:eva")
    r("setRange(0,0)")
    f.click("close")
    # Embarcar con E y esperar al cierre real de la esclusa, no cambiar la fase a mano.
    r("s.player.putOnSurface(s.ship.doorFoot-16);steps(45)")
    f.key("e")
    r("(()=>{for(let i=0;i<1500&&s.ship.phase!=='ready';i++)steps(1)})()")
    assert r("s.ship.phase==='ready'")
    f.key("i")
    f.key("r")
    assert r("s.pack.bank==='ship'")
    f.click("slot:0")
    f.click("q:half")
    f.click("withdraw")
    assert r("s.bodega.count('stone')===14&&s.inventario.count('stone')===14")
    # Destino lleno al retirar: sólo caben 2. Los huecos favoritos no dan capacidad libre.
    eva = r("s.inventario.toJSON()")
    r("s.inventario.load({slots:Array(14).fill('wood:64').concat('stone:2','stone:62'),favorites:[14]})")
    f.click("q:all")
    f.click("withdraw")
    assert r("s.bodega.slots[0].n===12&&s.inventario.slots[14].n===2&&s.inventario.slots[15].n===64")
    r("v=>s.inventario.load(v)", eva)
    # Transportar una pila a página 2 con Mover, marcarla allí; la selección no cuenta como retirada.
    f.click("slot:1")
    f.click("move")
    f.click("page")
    f.click("slot:31")
    f.click("fav")
    assert r(
        "s.bodega.slots[31].id==='crystal'&&s.bodega.slots[31].n===5&&s.bodega.slots[31].fav&&!s.bodega.slots[1]"
    )
    f.click("withdraw")
    assert r("s.bodega.slots[31].n===5")
    f.shot("cabina-pagina-2")
    f.click("tab:eva")
    f.shot("cabina-mochila")
    f.click("close")
    data = r("[s.inventario.toJSON(),s.bodega.toJSON()]")
    r("s.saveToSlot(0)")
    f.pg.reload()
    r("window.g=VOYAGER;window.s=g.play;steps(3);g.startGame(g.saves.get(0));steps(4)")
    assert data == r("[s.inventario.toJSON(),s.bodega.toJSON()]")
    assert r("s.ship.phase==='ready'")
    # Despegar, viajar por el mapa a otro cuerpo y volver, manteniendo el contenido/favoritos en ambos.
    initial = r("s.cuerpo.id")
    f.key("Space")
    r("(()=>{for(let i=0;i<800&&s.ship.phase!=='flight';i++)steps(1)})()")
    f.pg.keyboard.down("ArrowUp")
    r("(()=>{for(let i=0;i<2500&&!s.ship.canNavigate;i++)steps(1)})()")
    f.pg.keyboard.up("ArrowUp")
    f.steps(8)
    assert r("s.ship.canNavigate")
    f.key("m")
    f.key("ArrowRight")
    f.key("Enter")
    r("(()=>{for(let i=0;i<600&&s.viaje;i++)steps(1)})()")
    assert r("s.cuerpo.id") != initial
    assert r("s.ship.cargo===s.bodega")
    assert data == r("[s.inventario.toJSON(),s.bodega.toJSON()]")
    f.key("m")
    f.key("ArrowLeft")
    f.key("Enter")
    r("(()=>{for(let i=0;i<600&&s.viaje;i++)steps(1)})()")
    assert r("s.cuerpo.id") == initial
    assert data == r("[s.inventario.toJSON(),s.bodega.toJSON()]")
    r("g.goToTitle();g.startGame();steps(8)")
    assert r("s.bodega.total()===0&&s.inventario.total()===0")
    print(
        "Alondra: 40 ofrecidas / 12 aceptadas; umbral 2D, carga a medida, coincidencias y favoritos; cabina, 2 páginas, recarga y viaje de ida y vuelta sin duplicar. OK"
    )


def cargo_pad(f):
    r = f.run
    f.pad()
    r("s.inventario.load({slots:['stone:9','fiber:8']});s.bodega.load({slots:['stone:1']})")
    f.btn(8)
    f.btn(3)
    f.btn(6)
    f.btn(2)
    f.btn(13)
    f.btn(13)
    f.btn(0)
    assert r("s.bodega.count('stone')===5&&s.inventario.slots[0].n===5")
    f.btn(15)
    f.btn(0)
    assert r("s.bodega.count('stone')===10&&s.inventario.count('fiber')===8")
    f.btn(5)
    f.btn(5)
    assert r("s.pack.bank==='ship'&&s.pack.page===1")
    f.btn(4)
    f.btn(2)
    f.btn(15)
    f.btn(0)
    assert r("s.bodega.count('stone')===10&&!s.inventario.count('stone')")
    f.btn(8)
    assert not r("s.invOpen")
    print(
        "Mando estándar: cantidad exacta con gatillo, enviar, coincidencias, páginas y bloqueo real de retirada exterior. OK"
    )


def cargo_touch(f):
    r = f.run
    r("s.inventario.load({slots:['seeds:6','wood:11']});s.bodega.load({slots:['wood:1']})")
    f.tap(None, "M")
    f.tap("slot:0")
    f.tap("q:one")
    f.tap("send")
    assert r("s.inventario.slots[0].n===5&&s.bodega.count('seeds')===1")
    f.tap("slot:1")
    f.tap("fav")
    f.tap("match")
    assert r(
        "s.bodega.count('wood')===1&&s.inventario.slots[1].n===11&&s.inventario.slots[0]===null&&s.bodega.count('seeds')===6"
    )
    f.tap("tab:ship")
    f.tap("page")
    f.bounds()
    f.tap("close")
    assert not r("s.invOpen")
    print("Táctil: envío desde el saco, protección, pestañas y paginación de Alondra. OK")


def cancellation(f):
    r = f.run
    r("s.inventario.load({slots:['seeds:7','stone:4']})")
    f.tap(None, "M")
    before = r("s.inventario.toJSON()")
    p0 = f.pos("slot:0")
    p1 = f.pos("slot:8")

    def touch(name, points):
        f.cdp.send(
            "Input.dispatchTouchEvent",
            {
                "type": name,
                "touchPoints": [{"x": p[0], "y": p[1], "id": i + 1} for i, p in enumerate(points)],
            },
        )
        f.steps(2)

    touch("touchStart", [p0])
    touch("touchMove", [p1])
    touch("touchCancel", [])
    assert before == r("s.inventario.toJSON()")
    touch("touchStart", [p0])
    touch("touchStart", [p0, p1])
    touch("touchEnd", [])
    assert before == r("s.inventario.toJSON()")
    f.tap("close")
    print("Dos dedos o cancelación del sistema durante el arrastre: cero objetos movidos. OK")


def english(f):
    r = f.run
    r("g.i18n.setLanguage('en');s.inventario.load({slots:['wood:9','fiber:2']});s.bodega.load(null)")
    f.key("i")
    f.key("2")
    f.key(",")
    f.key("f")
    f.key("ArrowDown")
    f.key("ArrowDown")
    f.key("Enter")
    assert r("s.pack.note==='To hold: 4.'&&s.bodega.count('wood')===4")
    f.key("r")
    f.key("f")
    f.key("ArrowRight")
    f.key("Enter")
    assert r("s.pack.note.includes('cabin')&&s.inventario.count('wood')===5")
    f.shot("hold-english")
    f.key("i")
    print("Interfaz inglesa operada sólo con teclado: cantidad exacta, envío y retirada bloqueada. OK")


def field_guide(f):
    r = f.run
    r(
        "g.i18n.setLanguage('es');g.goToTitle();g.startGame();s.cargarCuerpo(s.sistema.bodies.find(b=>b.type==='garden'),false);steps(90);s.hora=10.87;s.hud.toasts.length=0;s.inventario.load({slots:['stone:32','wood:19','dirt:9','crystal:4','fiber:12',null,'seeds:7'],favorites:[6]});s.bodega.load({slots:['stone:18','wood:33']});steps(2)"
    )
    f.pg.mouse.move(4, 4)
    f.steps(2)
    f.shot("rampa")
    f.key("i")
    f.click("slot:1")
    f.click("q:half")
    f.shot("guia-mochila")
    f.click("match")
    assert r("s.pack.note==='Coincidencias enviadas: 51.'&&s.inventario.slots[6].fav")
    f.shot("guia-coincidencias")
    f.click("tab:ship")
    f.shot("guia-bodega")
    f.click("close")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--xdc", type=Path, default=Path(__file__).resolve().parents[1] / "voyager.xdc")
    cli.add_argument("--shots", type=Path)
    a = cli.parse_args()
    if a.shots:
        a.shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d, ZipFile(a.xdc) as z, sync_playwright() as pw:
        root = Path(d)
        (root / "index.html").write_bytes(z.read("index.html"))
        (root / "webxdc.js").write_text("/* sin puente */")
        vers = int(tomllib.loads(z.read("manifest.toml").decode())["version"].split(".")[1])
        url = (root / "index.html").as_uri()
        b = pw.chromium.launch()
        errors = []
        net = []

        def ctx(**kw):
            c = b.new_context(offline=True, **kw)
            c.add_init_script(CLOCK)
            c.on("weberror", lambda e: errors.append(str(e.error)))
            c.on(
                "request", lambda r: net.append(r.url) if r.url.startswith(("https:", "http:")) else None
            )
            return c

        normal = ctx(viewport={"width": 1280, "height": 720})
        f = Field(normal, url, a.shots)
        manual(f)
        f.key("i")
        f.bounds()
        f.shot("mochila")
        f.key("i")
        if vers >= 25:
            favorites(f)
        if vers >= 26:
            cargo(f)
            cargo_pad(f)
            english(f)
            field_guide(f)
        normal.close()
        for vp in [(844, 390), (480, 255)]:
            c = ctx(
                viewport={"width": vp[0], "height": vp[1]},
                has_touch=True,
                is_mobile=True,
                device_scale_factor=1,
            )
            m = Field(c, url, a.shots if vp[0] == 844 else None)
            mobile(m)
            if vers >= 26:
                cargo_touch(m)
                cancellation(m)
            c.close()
        assert not errors and not net, (errors, net)
        print("Chromium", b.version, "0." + str(vers) + ".0 sin red ni excepciones JS")
        b.close()


if __name__ == "__main__":
    main()
