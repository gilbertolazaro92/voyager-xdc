#!/usr/bin/env python3
"""1.6.2 · Bloqueo orbital sobre el XDC real y sin red.

Un piloto de teclado parte del menú, siembra un sistema, viaja a la fortaleza y libra
las tres fases seguidas de la misma nave: naves, satélites y cañones. Comprueba que el
sello impide bajar (sin gastar casco), que el botón «Retirarse» existe sólo con la fase
cerrada, que lo derrotado no se repite y que al final se puede aterrizar.

El combate se juega con el mando y el reloj virtuales del arnés: se mueve, se dispara y
se deja que el Alcaudón haga su trabajo. No se marca ninguna fase a mano.
"""
import argparse, json, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from veterano import VETERAN

ROOT = Path(__file__).resolve().parents[1]
CLOCK = """(()=>{let queue=[],time=1000;window.requestAnimationFrame=f=>(queue.push(f),queue.length);
window.steps=(n=1)=>{while(n>0){const chunk=Math.min(n,1);time+=chunk*1000/60+.000001;const q=queue;queue=[];if(!q.length)throw Error('RAF detenido');q.forEach(f=>f(time));n-=chunk;}};})();"""
INIT = """()=>{window.g=VOYAGER;window.s=g.play;steps(3)}"""


class Q:
    def __init__(self, p, shots, seed):
        self.p, self.r, self.shots, self.seed = p, p.evaluate, shots, seed

    def ok(self, expr, note=""):
        assert self.r(expr), note or expr

    def tick(self, n=2):
        self.r("n=>steps(n)", n)

    def key(self, k, n=2):
        self.p.keyboard.down(k)
        self.tick(n)
        self.p.keyboard.up(k)
        self.tick(2)

    def photo(self, name):
        if self.shots:
            self.p.locator("#game").screenshot(path=str(self.shots / f"{name}-{self.seed}.png"))


def plan(r):
    return r(
        """()=>{const M=k=>__modules['src/game/'+k+'.js'],sys=s.sistema,f=sys.bodies.filter(b=>b.fortress);
  if(!f.length)throw Error('sistema sin fortaleza');
  const b=f[0],B=M('blockade');
  const p=B.blockadePlan(sys,b);
  return {id:b.id,name:b.name,phases:p.phases,forts:f.length,wide:b.widthTiles,danger:b.danger}}"""
    )


def box(q, expr):
    """Centro en pantalla de un rectángulo del juego (el lienzo no ocupa toda la página)."""
    body = expr[len("()=>"):] if expr.startswith("()=>") else expr
    val = q.r(
        "()=>{const r=(" + body + ");return r?{key:r.key,x:r.x,y:r.y,w:r.w,h:r.h,cx:r.cx,cy:r.cy}:null}"
    )
    assert val, f"sin rect: {expr}"
    return tuple(
        q.r(
            "x=>{const r=x;"
            "const b=g.canvas.getBoundingClientRect(),"
            "px=(r.cx??(r.x+(r.w||0)/2))*b.width/g.renderer.width,"
            "py=(r.cy??(r.y+(r.h||0)/2))*b.height/g.renderer.height;"
            "return [b.left+px,b.top+py]}",
            val,
        )
    )


def tap(q, expr, tag=""):
    """Pulsa un botón del lienzo. El clic se consume una sola vez por fotograma y la cabina
    ignora los clics mientras se abre, así que se insiste hasta que el botón desaparece."""
    body = expr[len("()=>"):] if expr.startswith("()=>") else expr
    q.tick(12)  # la cabina ignora los clics del primer instante tras cada cambio de pantalla
    for _ in range(8):
        try:
            pt = box(q, expr)
        except Exception:
            return
        assert all(isinstance(n, (int, float)) and n == n for n in pt), (tag, pt)
        q.p.mouse.click(*pt)
        q.tick(4)
        try:
            if not q.r("()=>!!(" + body + ")"):
                return
        except Exception:
            return  # la pantalla cambió: el botón ya hizo su trabajo
        q.tick(6)
    raise AssertionError(f"el botón {tag or expr} no respondió")


def reach(q, limit=1400):
    """Deja correr el viaje hasta el contacto (o hasta llegar si no lo hay)."""
    for _ in range(limit // 2):
        if q.r("()=>!s.viaje || !!s.air"):
            return q.r("()=>!!s.air")
        q.tick(2)
    raise AssertionError("el viaje no llegó")


def trip_over(q, limit=1400):
    """Viaje terminado: si se cruzó un contacto suelto, se retira y se sigue hasta la órbita."""
    if reach(q):
        q.r("()=>__modules['src/game/flight_route.js'].settleLeg(s,'retired')")
        q.ok("!s.air")
    for _ in range(limit // 2):
        if not q.r("()=>!!s.viaje"):
            return
        q.tick(2)
    raise AssertionError("el viaje no se liquidó")


def arm_gun(q):
    """Ficha del Alcaudón como la deja el astillero (instalada y con munición) y combustible
    de sobra para los tres trayectos. Es preparación, no un atajo del combate: las fases se
    libran disparando de verdad."""
    q.r(
        "()=>{s.alcaudon.installed=true;s.alcaudon.laser=99;s.alcaudon.missiles=9;"
        "s.alcaudon.hull=100;s.alcaudon.shield=50;s.ship.fuel=100}"
    )


def fight(q, budget=700):
    """Libra la fase en curso pilotando de verdad: gatillo pulsado y flechas para poner el
    blanco en la línea de fuego. Devuelve el resultado cuando el Alcaudón cierra la fase."""
    q.key(" ", 2)  # desbloquea la cabina (el primer pulso sólo entrega el mando)
    q.p.keyboard.down(" ")
    held = None
    try:
        for _ in range(budget):
            q.tick(2)
            st = json.loads(
                q.r(
                    """()=>{const f=s.air;if(!f||f.phase!=='fly')return '{}';
          const e=f.foes.find(e=>e.id===f.lock)||f.foes[0];
          return JSON.stringify({ph:f.phase,y:f.y,ty:e?e.y:f.y});}"""
                )
            )
            if not st or st.get("ph") != "fly":
                break
            if _ % 18 == 0:
                q.p.keyboard.press("x")  # misil al blanco fijado: remata al que se escapa
            d = st["ty"] - st["y"]
            want = "ArrowDown" if d > 3 else ("ArrowUp" if d < -3 else None)
            if want != held:
                if held:
                    q.p.keyboard.up(held)
                if want:
                    q.p.keyboard.down(want)
                held = want
    finally:
        q.p.keyboard.up(" ")
        if held:
            q.p.keyboard.up(held)
    q.tick(1)
    q.ok("s.air && s.air.phase==='result'")
    return q.r("()=>JSON.stringify({r:s.air.result,down:s.air.down,goal:s.air.goal,foe:s.air.foe})")


def finish(q):
    """Acepta el resultado: liquida la fase y vuelve a la órbita de origen."""
    q.ok("s.air.rects && s.air.rects.some(x=>x.key==='finish')")
    q.r("()=>__modules['src/game/flight_route.js'].settleLeg(s, s.air.result)")
    q.ok("!s.air")
    q.tick(4)


def ficha(q, id):
    """Abre el mapa, elige el cuerpo en la lista y saca su ficha (el dossier del Atlas)."""
    q.r("()=>{s.mapaAbierto=false;s.survey=null;s.chartUi=null}")
    q.r("s.abrirMapa();steps(4)")
    q.ok("s.chartUi && s.chartUi.lista.length")
    q.r(
        "id=>{const i=s.chartUi.lista.findIndex(x=>x.id===id);if(i<0)throw Error('sin carta');"
        "s.mapIndex=i;steps(2);s.openSurvey(s.sistema.porId[id]);steps(3)}",
        id,
    )


def case(q, seed, shots=False):
    r = q.r
    B = "__modules['src/game/blockade.js']"
    r(f"g.state.seed={seed};g.startGame();s.ship.arrive(s.player);steps(4)")
    d = plan(r)
    q.ok("s.sistema.bodies.filter(b=>b.fortress).length>=1")
    q.ok("!s.progreso[%r]" % d["id"])
    print(
        "  semilla %d · fortaleza %s (peligro %d, %d col.): %s"
        % (
            seed,
            d["name"],
            d["danger"],
            d["wide"],
            " · ".join(f"{p['key']}={p['count']}" for p in d["phases"]),
        ),
        flush=True,
    )

    # ---- La ficha del mundo avisa antes de salir: la órbita está cerrada --------------
    ficha(q, d["id"])
    q.ok("s.survey && s.survey.dismiss")
    q.ok(
        "%s.blockadeLine(s.progreso, %s.blockadePlan(s.sistema, s.sistema.porId[%r]), false)"
        ".includes('naves, satélites, cañones')" % (B, B, d["id"])
    )
    if shots:
        q.photo("01-ficha-cerrada")
    q.r("()=>{s.survey=null;s.mapaAbierto=false;s.chartUi=null;steps(2)}")

    # ---- Viaje de ida: el bloqueo sale al encuentro -------------------------------
    arm_gun(q)
    r("id=>s.empezarViaje(id)", d["id"])
    reach(q)
    q.ok("s.air && s.air.phase==='alert'")
    q.ok("s.viaje.ticket.siege && s.viaje.ticket.siege.body===%r && s.viaje.ticket.siege.key==='ships'" % d["id"])
    q.ok("s.air.siege && s.air.goal===%d && s.air.foe==='nave'" % d["phases"][0]["count"])
    if shots:
        q.photo("02-asalto-naves")

    seen = []
    for i, phase in enumerate(d["phases"]):
        if i:
            # Vuelta a la fortaleza: se sale a otro cuerpo y se regresa, sin tocar el registro.
            r("()=>{const otra=s.sistema.bodies.find(b=>b.id!==s.cuerpo.id);s.empezarViaje(otra.id)}")
            trip_over(q)
            q.ok("s.ship.phase==='flight' && !s.air")
            arm_gun(q)
            r("id=>s.empezarViaje(id)", d["id"])
            reach(q)
        q.ok("s.air && s.air.phase==='alert'")
        q.ok("s.air.siege && s.air.siege.key===%r && s.air.goal===%d" % (phase["key"], phase["count"]))
        q.ok("s.air.foe===%r" % phase["foe"])
        # Desplegar, volar y limpiar la fase con el mando de la cabina.
        q.tick(4)
        if r("()=>s.air.rects.some(x=>x.key==='start')"):
            tap(q, "()=>s.air.rects.find(x=>x.key==='start')", "start:" + phase["key"])
        q.ok("s.air.phase==='morph' || s.air.phase==='fly'")
        q.r("()=>{const f=s.air;if(f.phase==='morph'){f.age=99;__modules['src/game/flight_model.js'].changePhase(f,'fly')}}")
        res = json.loads(fight(q))
        assert res["r"] == "won" and res["down"] == res["goal"], res
        seen.append((phase["key"], res["down"]))
        if shots:
            q.photo(f"0{3+i}-fase-{phase['key']}")
        # «Retirarse» sólo con la fase cerrada; en la última, la salida es «Seguir a».
        want = "withdraw" if i < len(d["phases"]) - 1 else "finish"
        for _ in range(10):
            if r("()=>!!s.air && (s.air.rects||[]).some(x=>x.key==='%s')" % want):
                break
            q.tick(3)
        q.ok("s.air.rects.some(x=>x.key==='%s')" % want)
        if i == 0:
            # Retirada: la fase ganada se conserva y la nave queda en la órbita del mundo,
            # con el sello todavía cerrado.
            tap(q, "()=>s.air.rects.find(x=>x.key==='withdraw')", "withdraw")
            trip_over(q)
            q.ok("!s.air && s.cuerpo.id===%r && s.ship.phase==='flight'" % d["id"])
            q.ok("%s.clearedPhases(s.progreso, %r).join(',')==='ships'" % (B, d["id"]))
            q.ok("!%s.canLand(s.progreso, %s.blockadePlan(s.sistema, s.sistema.porId[%r]))" % (B, B, d["id"]))
            # Descenso pedido con la órbita cerrada: aviso en rojo, ni freno ni casco.
            hull = r("()=>[s.player.health,s.alcaudon.hull,s.alcaudon.laser]")
            q.key(" ", 6)
            q.ok("s.ship.phase==='flight'")
            q.ok(
                "JSON.stringify([s.player.health,s.alcaudon.hull,s.alcaudon.laser])===%r"
                % json.dumps(hull, separators=(",", ":")),
                "el descenso denegado no cuesta casco ni munición",
            )
            q.ok(
                "s.hud.toasts.some(t=>t.text===g.i18n.t('fortLandDenied')||/RBITA CERRADA/i.test(t.text))"
            )
            if shots:
                q.photo("05-descenso-denegado")
            continue
        tap(q, "()=>s.air.rects.find(x=>x.key==='%s')" % want, want)
        trip_over(q)
        q.ok("%s.clearedPhases(s.progreso, %r).length===%d" % (B, d["id"], i + 1))

    # ---- Órbita limpia: la ficha se abre y el descenso ya empieza ---------------------
    q.ok("%s.clearedPhases(s.todoElProgreso(), %r).join(',')==='ships,sats,guns'" % (B, d["id"]))
    q.ok("%s.canLand(s.progreso, %s.blockadePlan(s.sistema, s.sistema.porId[%r]))" % (B, B, d["id"]))
    q.ok("s.cuerpo.id===%r" % d["id"])
    # Ya en la órbita: la ficha dice «órbita limpia» y el descenso empieza de verdad.
    ficha(q, d["id"])
    q.ok(
        "%s.blockadeLine(s.progreso, %s.blockadePlan(s.sistema, s.sistema.porId[%r]), false)"
        ".includes('Órbita limpia')" % (B, B, d["id"])
    )
    if shots:
        q.photo("06-ficha-limpia")
    q.r("()=>{s.survey=null;s.mapaAbierto=false;s.chartUi=null;steps(2)}")
    q.key(" ", 6)
    q.ok("s.ship.phase==='braking'")
    print(
        "    asaltos librados: "
        + ", ".join(f"{k}={n}" for k, n in seen)
        + " · registro ships,sats,guns · órbita limpia y aterrizaje permitido",
        flush=True,
    )


def chain_case(q, seed):
    """Continuar desde cada victoria debe encadenar las tres fases en el mismo viaje."""
    r = q.r
    B = "__modules['src/game/blockade.js']"
    r(f"g.state.seed={seed};g.startGame();s.ship.arrive(s.player);steps(4)")
    d = plan(r)
    arm_gun(q)
    r("id=>s.empezarViaje(id)", d["id"])
    reach(q)
    for i, phase in enumerate(d["phases"]):
        q.ok("s.air && s.air.phase==='alert'")
        q.ok("s.air.siege && s.air.siege.key===%r" % phase["key"])
        q.tick(4)
        if r("()=>s.air.rects.some(x=>x.key==='start')"):
            tap(q, "()=>s.air.rects.find(x=>x.key==='start')", "chain-start:" + phase["key"])
        q.r("()=>{const f=s.air;if(f.phase==='morph'){f.age=99;__modules['src/game/flight_model.js'].changePhase(f,'fly')}}")
        result = json.loads(fight(q))
        assert result["r"] == "won" and result["down"] == result["goal"], result
        tap(q, "()=>s.air.rects.find(x=>x.key==='finish')", "continue:" + phase["key"])
        if i + 1 < len(d["phases"]):
            following = d["phases"][i + 1]
            q.ok("s.air && s.air.phase==='alert' && s.air.siege.key===%r" % following["key"])
            q.ok("%s.clearedPhases(s.progreso, %r).join(',')===%r" %
                 (B, d["id"], ",".join(p["key"] for p in d["phases"][:i + 1])))
            q.ok("s.cuerpo.id!==%r" % d["id"], "la continuación debe seguir en tránsito, no caer a órbita")
        else:
            q.ok("!s.air && !!s.viaje", "la última fase debe continuar el viaje al planeta")
    trip_over(q)
    q.ok("s.cuerpo.id===%r" % d["id"])
    q.ok("%s.canLand(s.progreso, %s.blockadePlan(s.sistema, s.sistema.porId[%r]))" % (B, B, d["id"]))
    q.ok("%s.clearedPhases(s.progreso, %r).join(',')==='ships,sats,guns'" % (B, d["id"]))
    q.ok("s.cuerpo.fortress && s.cuerpo.kind==='planeta'", "el destino debe seguir siendo el planeta fortaleza")
    q.ok("s.canFortBoard()", "órbita limpia debe habilitar el abordaje de la fortaleza")
    q.ok("s.fondeaFortaleza()", "el abordaje debe entrar al astillero fortaleza, no al solar")
    q.ok("s.yard && s.yard.def.fortress && s.yard.body.id===%r" % d["id"])
    q.ok("Object.keys(s.yard.def.nodes).length>0", "la fortaleza debe tener su plano y botín")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--xdc", type=Path, default=ROOT / "voyager.xdc")
    ap.add_argument("--shots", type=Path)
    args = ap.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as t, sync_playwright() as pw:
        root = Path(t)
        path = root / "index.html"
        (root / "webxdc.js").write_text("/* offline */")
        with ZipFile(args.xdc) as z:
            assert z.testzip() is None
            path.write_bytes(z.read("index.html"))
        log = []
        for engine in ("chromium", "webkit"):
            b = getattr(pw, engine).launch()
            print(engine, b.version, flush=True)
            ctx = b.new_context(offline=True, viewport={"width": 960, "height": 540})
            ctx.on(
                "request",
                lambda rq: log.append(rq.url) if rq.url.startswith(("http:", "https:")) else None,
            )
            p = ctx.new_page()
            p.on("pageerror", lambda exc: log.append(str(exc)))
            p.add_init_script(VETERAN + CLOCK)
            p.goto(path.as_uri())
            p.wait_for_function("()=>window.VOYAGER && !!VOYAGER.play")
            p.evaluate(INIT)
            q = Q(p, args.shots if engine == "chromium" else None, 123456789)
            case(q, 123456789, bool(args.shots and engine == "chromium"))
            chain_case(q, 123456789)
            ctx.close()
            b.close()
        assert not log, log
        print("Sin HTTP(S) ni excepciones JavaScript.", flush=True)


if __name__ == "__main__":
    main()
