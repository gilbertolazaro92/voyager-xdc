#!/usr/bin/env python3
"""1.6.1 · La fortaleza en el Atlas. Sobre el XDC y sin red: cada sistema trae al menos una,
el mundo inicial nunca, el mapa la corona, la ficha avisa y —desde la 1.6.2— su órbita está
sellada por el bloqueo.
La ruta sale del menú; sólo se elige la semilla para tener a mano un sistema con fortaleza.
"""
import argparse, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from veterano import VETERAN

ROOT = Path(__file__).resolve().parents[1]
# Reloj virtual el mismo de webview.py: el RAF de Voyager manda, no otro integrador.
CLOCK = """(()=>{let queue=[],time=1000;window.requestAnimationFrame=f=>(queue.push(f),queue.length);
window.steps=(n=1)=>{while(n>0){const chunk=Math.min(n,1);time+=chunk*1000/60+.000001;const q=queue;queue=[];if(!q.length)throw Error('RAF detenido');q.forEach(f=>f(time));n-=chunk;}};})();"""
INIT = """()=>{window.g=VOYAGER;window.s=g.play;steps(3)}"""

# El juego no tiene lector de píxeles: se mira la tinta de la corona en el lienzo del mapa.
CROWN = """()=>{const c=g.renderer.ctx,n=g.renderer.canvas.width/g.renderer.width,k=g.renderer.canvas.height/g.renderer.height;
 const r=s.mapRects.find(q=>q.id===window.fortId);if(!r)throw Error('sin rect de la fortaleza: '+window.fortId);
 const q=Math.max(4,r.r+2),w=Math.max(2,Math.round(3*n));let hit=0;
 for(const [dx,dy] of [[0,-q],[q,0],[0,q],[-q,0]]){
  const px=c.getImageData(Math.round((r.cx+dx-1)*n),Math.round((r.cy+dy-1)*k),w,w).data;
  let mine=0;for(let i=0;i<px.length;i+=4)if(px[i]>230&&px[i+1]>120&&px[i+1]<185&&px[i+2]>95&&px[i+2]<165)mine++;
  if(mine)hit++;}
 if(hit<4)throw Error('corona sin tinta: '+hit+'/4');return hit}"""


def prepare(r, seed):
    """Siembra el sistema y devuelve lo que hay que comprobar, sin tocar el modelo."""
    r(f"g.state.seed={seed};g.startGame();s.ship.arrive(s.player);steps(4)")
    return r(
        """()=>{const pl=s.sistema.bodies.filter(b=>b.kind==='planeta');
  const fort=pl.filter(b=>b.fortress),plain=pl.find(b=>!b.fortress&&!b.parent&&b.id!==s.cuerpo.id);
  if(!fort.length||!plain)throw Error('semilla sin fortaleza o sin cuerpo llano');
  return {fort:fort[0].id,plain:plain.id,inicio:s.sistema.inicio,start:s.cuerpo.id,
    forts:fort.length,n:pl.length,list:s.sistema.fortalezas.slice()}}"""
    )


def open_survey(q, body):
    q.r("id=>{s.abrirMapa();s.openSurvey(s.sistema.porId[id])}", body)
    q.ok("s.survey && s.survey.id===" + repr(body))
    # Los botones de la ficha nacen al pintarla: sin este paso no hay «Volver» que pulsar.
    q.r("s.render(g.renderer)")


def case(q, seed):
    r = q.r
    d = prepare(r, seed)
    assert d["inicio"] == d["start"] and d["start"] not in d["list"], d
    q.ok("s.sistema.fortalezas.length>=1 && s.sistema.fortalezas.length<=2")
    q.ok("s.sistema.bodies.filter(b=>b.fortress).length===s.sistema.fortalezas.length")
    q.ok("s.sistema.bodies.every(b=>b.kind==='planeta'||!b.fortress)")
    q.ok("s.sistema.fortalezas.every(id=>s.sistema.porId[id].kind==='planeta')")
    # El mapa: la fortaleza lleva corona de cuatro marcas; el cuerpo llano del sistema, no.
    q.act("S")
    q.ok("s.mapaAbierto && !s.viaje")
    for body in (d["fort"], d["plain"]):
        r("id=>{window.fortId=id;s.mapIndex=s.sistema.bodies.indexOf(s.sistema.porId[id]);s.survey=null;steps(2);s.render(g.renderer)}", body)
        if body == d["fort"]:
            px = r(CROWN)
            if q.shots:
                q.photo("fortaleza-mapa")
        else:
            q.ok("(()=>{try{(" + CROWN + ")();return false}catch(e){return true}})()")
    # La ficha avisa de la fortaleza y deja el cuerpo llano como estaba.
    open_survey(q, d["fort"])
    q.ok("s.sistema.porId[s.survey.id].fortress===true")
    if q.shots:
        q.photo("fortaleza-ficha")
    q.hit("s.survey.dismiss")
    q.ok("!s.survey && s.mapaAbierto")
    open_survey(q, d["plain"])
    q.ok("!s.sistema.porId[s.survey.id].fortress")
    q.hit("s.survey.dismiss")
    # El botón «Ficha» del Atlas abre la ficha de rumbo, que también cuenta las fortalezas
    # del sistema sin revelar todavía qué defensas hay.
    q.r("s.abrirMapa()")
    q.act("G")
    q.ok("s.mapaAbierto && s.galView && !s.galView.detail")
    q.hit("s.chartUi.detail")
    q.ok("s.galView.detail && s.galView.detail.id===%r" % r("s.starId"))
    q.ok("s.galView.detail.forts===s.sistema.bodies.filter(b=>b.fortress).length && s.galView.detail.forts>=1")
    if q.shots:
        q.photo("fortaleza-rumbo")
    # En la ficha, B confirma el salto: se sale con «Volver», como el jugador.
    q.hit("s.chartUi.back")
    q.ok("s.galView && !s.galView.detail")
    q.hit("s.chartUi.back")
    q.ok("!s.galView && s.mapaAbierto")
    # Se viaja a la fortaleza: desde la 1.6.2 el bloqueo sale al encuentro y la órbita no se
    # abre hasta limpiarla. Con el Alcaudón instalado hay asedio; retirarse no cuesta casco.
    hull, fuel = r("[s.player.shield,s.ship.fuel]")
    r("()=>{s.alcaudon.installed=true;s.alcaudon.laser=36;s.alcaudon.missiles=4;s.ship.fuel=100}")
    r("id=>s.empezarViaje(id)", d["fort"])
    q.ok("s.viaje && s.viaje.destino.id===" + repr(d["fort"]))
    for _ in range(240):
        if r("()=>!s.viaje || (s.air && s.air.phase==='alert')"):
            break
        q.r("steps(3)")
    q.ok("s.air && s.air.siege && s.air.siege.key==='ships'")
    q.ok("s.air.goal===__modules['src/game/blockade.js'].blockadePlan(s.sistema,s.sistema.porId[%r]).phases[0].count" % d["fort"])
    q.ok("__modules['src/game/flight_route.js'].settleLeg(s,'retired')")
    for _ in range(240):
        if not r("()=>!!s.viaje"):
            break
        q.r("steps(3)")
    q.ok("!s.air && !s.viaje && s.ship.canNavigate")
    q.ok("s.player.shield===%r" % hull)
    # El sello sigue cerrado: la ficha lo dice y el descenso no empieza.
    q.ok(
        "!__modules['src/game/blockade.js'].canLand(s.progreso,"
        " __modules['src/game/blockade.js'].blockadePlan(s.sistema, s.sistema.porId[%r]))" % d["fort"]
    )
    if q.shots:
        q.photo("fortaleza-suelo")
    print(
        "  semilla %d · %d planetas, %d fortaleza(s) [%s], inicio %s protegido; "
        "corona %d/4 marcas, ficha con alerta y órbita sellada por el bloqueo (combustible %s → %s, casco %s)."
        % (seed, d["n"], d["forts"], ",".join(d["list"]), d["start"], px, fuel, r("s.ship.fuel"), hull),
        flush=True,
    )


class Q:
    def __init__(self, p, shots, seed):
        self.p, self.r, self.shots, self.seed = p, p.evaluate, shots, seed

    def ok(self, expr):
        assert self.r(expr), expr

    def act(self, k):
        key = {"A": "Space", "B": "e", "S": "m", "G": "g"}[k]
        self.p.keyboard.down(key)
        self.r("steps(2)")
        self.p.keyboard.up(key)
        self.r("steps(2)")

    def hit(self, rect):
        pt = self.p.evaluate(
            "r=>{const b=g.canvas.getBoundingClientRect();return [b.left+(r.cx??(r.x+(r.w||0)/2))*b.width/g.renderer.width,b.top+(r.cy??(r.y+(r.h||0)/2))*b.height/g.renderer.height]}",
            self.p.evaluate("()=>" + rect),
        )
        self.p.mouse.click(*pt)
        self.r("steps(3)")

    def photo(self, name):
        if self.shots:
            self.p.locator("#game").screenshot(path=str(self.shots / (name + self.seed.__str__() + ".png")))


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
            for seed in (123456789, 104729, 987654321):
                case(Q(p, args.shots if engine == "chromium" else None, seed), seed)
            ctx.close()
            b.close()
        assert not log, log
        print("Sin HTTP(S) ni excepciones JavaScript.", flush=True)


if __name__ == "__main__":
    main()
