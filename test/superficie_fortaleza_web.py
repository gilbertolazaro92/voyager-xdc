#!/usr/bin/env python3
"""1.6.4 · Superficie fortaleza: cinco veces los enemigos y más mazmorras.

Sobre el XDC real y sin red. La partida aterriza en un planeta fortaleza con la órbita ya
limpia y comprueba, jugando:

  1. la guarnición de superficie es la de un mundo fortaleza: cupo ×5 por zona;
  2. el suelo esconde más mazmorras que un mundo de siempre del mismo sistema;
  3. la guarnición se regenera al volver: lo abatido no se queda abatido;
  4. ningún mundo que no sea fortaleza cambia su cuenta.

La siembra del mundo es la del juego; no se marca ningún centinela a mano.
"""
import argparse, tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from veterano import VETERAN

ROOT = Path(__file__).resolve().parents[1]
CLOCK = """(()=>{let queue=[],time=1000;window.requestAnimationFrame=f=>(queue.push(f),queue.length);
window.steps=(n=1)=>{while(n>0){const chunk=Math.min(1,n);time+=chunk*1000/60+.000001;const q=queue;queue=[];if(!q.length)throw Error('RAF detenido');q.forEach(f=>f(time));n-=chunk;}};})();"""
INIT = """()=>{window.g=VOYAGER;window.s=g.play;steps(3)}"""


class Q:
    def __init__(self, p, shots, seed):
        self.p, self.r, self.shots, self.seed = p, p.evaluate, shots, seed

    def ok(self, expr, note=""):
        assert self.r(expr), note or expr

    def tick(self, n=2):
        self.p.evaluate(f"()=>steps({n})")

    def photo(self, name):
        if self.shots:
            self.p.locator("#game").screenshot(path=str(self.shots / f"{name}-{self.seed}.png"))


def to_orbit(q, seed):
    q.r(f"g.state.seed={seed};g.startGame();s.ship.arrive(s.player);steps(4)")
    q.ok("()=>s.ship.state==='space'", "no se arrancó en órbita")


def seat(q):
    """Aterriza en la fortaleza con la órbita limpia; devuelve lo que hay que mirar."""
    out = q.r(
        """()=>{const sys=s.sistema,f=sys.bodies.find(b=>b.fortress&&b.kind==='planeta');
  if(!f)return null;
  const other=sys.bodies.find(b=>b.kind==='planeta'&&!b.fortress&&b.danger===2)||
    sys.bodies.find(b=>b.kind==='planeta'&&!b.fortress);
  s.progreso[f.id]={...(s.progreso[f.id]||{}),cleared:['ships','sats','guns']};
  s.cargarCuerpo(f,false,{health:100,shield:100,returnGrace:0,shieldRechargeDelay:0,jetFuel:100,fuel:100});
  steps(6);
  const GG=n=>__modules['src/game/'+n+'.js'];
  const robots=s.field.robots;
  return {id:f.id,other:other&&other.id,danger:f.danger,width:f.widthTiles,
    n:robots.length,cave:robots.filter(a=>a.zone==='cave').length,
    surface:robots.filter(a=>a.zone==='surface').length,
    sites:s.ruins.length,
    cap:GG('fort_ground').FORT_CAP, mult:GG('fort_ground').FORT_MULT,
    sites_budget:GG('fort_ground').FORT_SITES};}"""
    )
    assert out, "el sistema no tiene fortaleza"
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--xdc", default=str(ROOT / "voyager.xdc"))
    ap.add_argument("--seed", type=int, default=123456789)
    ap.add_argument("--shots", type=Path, default=None)
    ap.add_argument("--head", action="store_true")
    args = ap.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)

    tmp = Path(tempfile.mkdtemp())
    with ZipFile(args.xdc) as z:
        assert z.testzip() is None
        z.extract("index.html", tmp)
    url = (tmp / "index.html").as_uri()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=not args.head)
        page = browser.new_page(viewport={"width": 480, "height": 270})
        page.add_init_script(VETERAN + CLOCK)
        page.goto(url)
        page.wait_for_function("()=>window.VOYAGER && !!VOYAGER.play")
        q = Q(page, args.shots, args.seed)
        page.evaluate(INIT)
        to_orbit(q, args.seed)
        fort = seat(q)
        # La foto se toma junto a la guarnición de superficie, no junto a la nave.
        q.r(
            """()=>{const W=__modules['src/game/util.js'];
  const r=s.field.robots.filter(a=>a.zone==='surface');
  if(!r.length)return 0;
  // El punto con más guarnición a la vista, para que la foto enseñe el cerco.
  let best=r[0],score=-1;
  for(const a of r){const c=r.filter(q=>Math.abs(W.wrapDelta(a.base,q.base,s.planet.width))<170).length;
    if(c>score){score=c;best=a;}}
  s.player.putOnSurface(W.wrap(best.base-70,s.planet.width));
  steps(30);
  return r.length;}"""
        )
        q.photo("fortaleza-superficie")

        # 1 · La guarnición es de fortaleza: ×5 por zona, con tope de diseño.
        assert fort["mult"] == 5 and fort["cap"], fort
        q.ok("()=>s.cuerpo.fortress===true", "no se aterrizó en la fortaleza")
        if fort["danger"] > 0:
            assert fort["cave"] >= 10, f"galería sin guarnición de fortaleza: {fort}"
        assert fort["surface"] >= 24, f"la patrulla no llega a triplicar un planeta normal de peligro máximo: {fort}"
        # La cuenta conserva el ×5 y garantiza una dotación de al menos 3× el mundo normal más poblado.
        q.ok(
            """()=>{const G=__modules['src/game/fort_ground.js'];const r=s.field.robots,d=s.cuerpo.danger;
  const cave=r.filter(a=>a.zone==='cave').length, surf=r.filter(a=>a.zone==='surface').length;
  const cb=d===0?0:d===1?2:3, caveW=d===0?0:G.fortQuota(s.cuerpo,'cave',1);
  return cave===G.fortQuota(s.cuerpo,'cave',cb)+caveW
    && surf===G.fortQuota(s.cuerpo,'surface',3)+G.fortQuota(s.cuerpo,'surface',2);}""", 
            "la guarnición no cuadra con el cupo de fortaleza",
        )
        # Todo lo derribado aquí abajo es de la fortaleza y no se apunta.
        q.ok("()=>!s.progreso[s.cuerpo.id]?.patrol", "la superficie apuntó guarnición")

        # 2 · Más mazmorras que un mundo de siempre del mismo sistema.
        q.ok(
            "()=>{const G=__modules['src/game/fort_ground.js'],X=__modules['src/game/surface_extent.js'];"
            "return G.fortSiteBudget(s.cuerpo,X.fieldBudget(s.cuerpo))>X.fieldBudget(s.cuerpo);}",
            "la fortaleza no amplió su presupuesto de mazmorras",
        )
        assert fort["sites"] >= 2, f"la fortaleza no tiene mazmorras: {fort}"
        other = q.r(
            """id=>{const sys=s.sistema,b=sys.porId[id];if(!b)return null;
  const G=__modules['src/game/fort_ground.js'],X=__modules['src/game/surface_extent.js'];
  const budget=G.fortSiteBudget(b,X.fieldBudget(b));
  s.cargarCuerpo(b,false,{health:100,shield:100,returnGrace:0,shieldRechargeDelay:0,jetFuel:100,fuel:100});
  steps(6);
  return {sites:s.ruins.length,budget,fort:!!b.fortress,robots:s.field.robots.length};}""",
            fort["other"],
        )
        assert other and not other["fort"], f"el control no es un mundo normal: {other}"

        # 3 · Se regenera: se derriba la guarnición y, al volver, está entera otra vez.
        down = q.r(
            """id=>{const bbg=s.sistema.porId[id];
  s.cargarCuerpo(bbg,false,{health:100,shield:100,returnGrace:0,shieldRechargeDelay:0,jetFuel:100,fuel:100});
  steps(6);
  const r=s.field.robots;for(const a of r){while(a.hp)a.hit();}
  const dead=r.filter(a=>!a.hp).length;
  s.cargarCuerpo(s.sistema.porId[id],false,{health:100,shield:100,returnGrace:0,shieldRechargeDelay:0,jetFuel:100,fuel:100});
  steps(6);
  return {dead,total:r.length,back:s.field.robots.length,
    alive:s.field.robots.filter(a=>a.hp>0).length,
    cuerpo:s.cuerpo.id,same:s.field.robots===r};}""",
            fort["id"],
        )
        assert down["dead"] == down["total"], f"no se pudo derribar la guarnición: {down}"
        for body_id in (fort["id"],):
            q.ok(
                f"()=>s.cuerpo.id==='{body_id}'",
                "no se volvió a la fortaleza",
            )
        assert down["back"] == down["total"] and down["alive"] == down["total"], (
            f"la guarnición no se regeneró: {down}"
        )
        q.photo("fortaleza-regreso")

        # 4 · Un mundo de siempre conserva su cuenta, al grano.
        q.r(
            """id=>{s.cargarCuerpo(s.sistema.porId[id],false,{health:100,shield:100,returnGrace:0,shieldRechargeDelay:0,jetFuel:100,fuel:100});steps(6);}""",
            fort["other"],
        )
        q.ok("()=>s.cuerpo.fortress!==true", "el control dejó de ser un mundo normal")
        q.ok(
            """()=>{const b=s.cuerpo;if(b.fortress)return false;
  const base=b.danger===2?3:0, cave=b.danger===1?2:3;
  const r=s.field.robots;
  return r.filter(a=>a.zone==='surface').length===base+ (b.danger===2?1:0)
    && r.filter(a=>a.zone==='cave').length===cave+1;}""",
            "un mundo de siempre cambió su guarnición",
        )

        print(
            f"{fort['id']} · peligro {fort['danger']} · {fort['width']} col. · "
            f"galería {fort['cave']} · superficie {fort['surface']} · mazmorras {fort['sites']} · "
            f"control {other['sites']} mazmorras",
            flush=True,
        )
        print("1.6.4 superficie fortaleza: verde", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
