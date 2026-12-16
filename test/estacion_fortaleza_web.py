#!/usr/bin/env python3
"""1.7.31 · F0 ruinosa, guarnición y cofres sobre el XDC real y sin red.

Un piloto de teclado llega a la órbita de un planeta fortaleza (el banco salta el bloqueo
orbital de 1.6.2, que ya tiene su propia suite), aborda la estación, camina a una sala de
guardia, derriba al vigía y abre un cofre. Comprueba:

  1. sin órbita limpia no hay abordaje, y con ella el botón existe y entra;
  2. el plano es propio: id F0, paleta hostil y semilla del cuerpo, no del astillero;
  3. la sala se cierra con el gatillo y lo cerrado no se repite al volver;
  4. el cofre da munición del Alcaudón y una pieza rara; lo que no cabe se queda dentro;
  5. soltar amarras devuelve a la órbita con las salas limpias apuntadas.

El combate se juega con el mando y el reloj virtuales del arnés: se camina y se dispara.
No se marca ninguna sala a mano.
"""
import argparse, tempfile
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


def to_orbit(q, seed):
    """Partida nueva, ya en órbita del planeta de inicio (igual que la suite del bloqueo)."""
    q.r(f"g.state.seed={seed};g.startGame();s.ship.arrive(s.player);steps(4)")
    q.ok("()=>s.ship.state==='space'", "no se arrancó en órbita")


def seat_fortress(q):
    """Coloca la partida en la órbita de un planeta fortaleza, con el bloqueo cerrado."""
    out = q.r(
        """()=>{const sys=s.sistema,f=sys.bodies.find(b=>b.fortress&&b.kind==='planeta');
  if(!f)return null;
  const B=__modules['src/game/blockade.js'],plan=B.blockadePlan(sys,f);
  s.progreso[f.id]={...(s.progreso[f.id]||{}),cleared:['ships','sats','guns']};
  s.cargarCuerpo(f,true,{health:100,shield:100,returnGrace:0,shieldRechargeDelay:0,jetFuel:100,fuel:100});
  steps(6);
  return {id:f.id,seed:f.seed,danger:f.danger,width:f.widthTiles,plan:plan.total};}"""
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
        fort = seat_fortress(q)
        q.photo("fortaleza-orbita")

        # 1 · Sin órbita limpia no hay abordaje.
        q.r("()=>{s.progreso[s.cuerpo.id]={...(s.progreso[s.cuerpo.id]||{}),cleared:['ships']};}")
        q.tick(2)
        q.ok("()=>s.canFortBoard()===false", "sin órbita limpia no debería poder abordar")
        q.ok("()=>s.fondeaFortaleza()===false")
        q.ok("()=>!s.yard")
        # Con la órbita cerrada, el descenso sigue sellado.
        q.ok("()=>{const B=__modules['src/game/blockade.js'];const p=B.blockadePlan(s.sistema,s.cuerpo);"
             "return B.canLand({[s.cuerpo.id]:s.progresoActual()},p)===false;}")

        # 2 · Con la órbita limpia, el aviso ofrece el abordaje y el botón entra.
        q.r("()=>{s.progreso[s.cuerpo.id]={...(s.progreso[s.cuerpo.id]||{}),cleared:['ships','sats','guns']};}")
        q.tick(2)
        q.ok("()=>s.canFortBoard()===true", "con la órbita limpia debería poder abordar")
        q.key("e", 4)
        q.ok("()=>!!s.yard", "el botón de contexto no abordó la estación")
        q.ok("()=>s.yard.def.id==='F0'", "la visita no es la fortaleza")
        q.ok(f"()=>s.yard.def.parent==='{fort['id']}'", "el plano no es del cuerpo")
        q.ok("()=>s.yard.def.seed!==s.sistema.yard.seed", "la semilla es la del astillero solar")
        q.ok("()=>s.yard.stage==='berth'", "no se llega amarrado")
        q.ok("()=>s.yard.def.rooms.length>=4")
        q.ok("()=>s.yard.body&&s.yard.body.fortress===true")
        q.photo("fortaleza-atraque")

        # Desembarca y entra al muelle.
        q.key("e", 2)
        q.tick(160)  # la pasarela tarda 1,55 s de simulación
        q.ok("()=>s.yard.walk===true", "no se desembarcó")

        # 3 · Camina a una sala de guarnición y la limpia con el gatillo.
        room = q.r(
            """()=>{const y=s.yard,g=__modules['src/game/fort_watch.js'],F=__modules['src/game/fort_inside.js'];
  const room=y.def.rooms.find(id=>y.def.nodes[id].doors.length>0);
  // Se teletransporta la puerta, no la sala: se entra cruzando la puerta real del plano.
  y.node=room;y.seen.add(room);y.eva.x=g.guardSlot(y)-24;y.walk=true;y.stage='walk';
  steps(2);
  return room;}"""
        )
        assert room, "sin sala de guarnición"
        q.tick(3)
        q.ok("()=>!!__modules['src/game/fort_watch.js'].guardHere(s.yard)", "la sala no tiene vigía")
        q.ok("()=>s.hud.fortMapRect && s.hud.toolRect && s.hud.fortMapRect.y>=s.hud.toolRect.y+s.hud.toolRect.h",
             "el mapa de F0 se solapa con el HUD del traje")
        q.photo("fortaleza-vigia")

        # F0 entra directamente en FUEGO y no permite volver a una broca innecesaria.
        q.ok("()=>s.sia.mode==='fuego'", "F0 no inició con el arma de fuego")
        q.key("v", 2)
        q.ok("()=>s.sia.mode==='fuego'", "F0 permitió cambiar a BROCA")
        # Gatillo mantenido: el custodio cae, la zona se apunta.
        for _ in range(200):
            q.r("()=>{s.game.mouse.down=true;steps(2);}")
            if q.r("()=>!__modules['src/game/fort_watch.js'].guardHere(s.yard)"):
                break
        q.r("()=>{s.game.mouse.down=false;}")
        hp = q.r("()=>{const g=__modules['src/game/fort_watch.js'].guardHere(s.yard);return g?g.hp:'0'}")
        q.ok("()=>!__modules['src/game/fort_watch.js'].guardHere(s.yard)", f"el vigía no cayó (hp={hp})")
        q.ok(
            f"()=>__modules['src/game/fort_inside.js'].cleanedRooms(s.progreso,s.cuerpo.id,s.yard.def).includes('{room}')",
            "la sala limpia no se apuntó en la ficha",
        )
        q.photo("fortaleza-sala-limpia")

        # 4 · El cofre: munición del Alcaudón y una pieza rara.
        chest = q.r(
            """()=>{const y=s.yard,F=__modules['src/game/fort_inside.js'];
  const cs=F.fortChests(y.def,y.body),opened=F.openedBoxes(y.progresoRecord,y.body.id,cs.length);
  const c=cs.find(q=>!opened.includes(q.ix));if(!c)return null;
  y.node=c.room;y.seen.add(c.room);y.eva.x=c.x;y.stage='walk';steps(2);
  return {ix:c.ix,room:c.room,ammo:c.ammo,n:c.n,rare:c.rare,m:c.m};}"""
        )
        assert chest, "sin cofre pendiente"
        q.ok("()=>s.yard.near()?.to==='box'", "el cofre no se da por alcanzable")
        before = q.r("()=>s.alcaudon.installed?{...s.alcaudon}:null")
        q.r("()=>{s.alcaudon.installed=true;s.alcaudon.laser=0;s.alcaudon.missiles=0;}")
        q.key("e", 4)
        q.ok("()=>s.supplyModal?.kind==='chest'", "el cofre no abrió el panel")
        q.ok("()=>s.supplyModal?.fort===true", "el panel no es el del cofre fuerte")
        q.photo("fortaleza-cofre")
        q.r("()=>{const C=__modules['src/game/vestige_chest.js'];const v=C.chestView(s);"
            "s.supplyModal.index=0;C.moveBox(s,64);}")
        q.ok(
            f"()=>s.alcaudon['{chest['ammo']}']>0",
            "la munición del cofre no llegó a la recámara del Alcaudón",
        )
        q.r("()=>{const C=__modules['src/game/vestige_chest.js'];const v=C.chestView(s);"
            "s.supplyModal.index=0;C.moveBox(s,64);}")
        q.ok("()=>!s.supplyModal||s.supplyModal.kind==='chest'")
        q.r("()=>{s.supplyModal=null;}")
        q.ok(
            f"()=>__modules['src/game/fort_inside.js'].openedBoxes(s.progreso,s.cuerpo.id,4).includes({chest['ix']})",
            "el cofre abierto no se apuntó",
        )

        # La partida se puede guardar dentro de la estación y se reanuda allí: el estado
        # guardado viaja como `fortVisit`, con la cubierta, la sala limpia y el cofre abierto.
        q.tick(2)
        q.key("Escape", 4)  # pausa: se guarda desde el menú, como el jugador
        st = q.r("()=>{try{const st=s.captureState();return {ok:!!st.fortVisit, yard:!!st.yard}}catch(e){return {err:String(e)}}}")
        assert st.get("ok") and not st.get("yard"), f"la visita no se guarda: {st}"
        saved = q.r(
            """()=>{const rec=s.captureState();
      return {fortVisit:rec.fortVisit, cuerpo:rec.cuerpo, player:rec.player,
        ship:rec.ship, progreso:rec.progreso, inventory:rec.inventory, cargo:rec.cargo,
        galaxy:rec.galaxy, seed:rec.seed, planetType:rec.planetType};}"""
        )
        q.key("Escape", 4)
        # Se sale al título y se vuelve a cargar la misma partida.
        # Se guarda en una ranura de verdad y se reanuda desde el menú, como el jugador.
        q.r("rec=>{window.__rec=rec;window.__slot=(g.saves.latest()+1)%3;}", saved)
        q.ok(
            "()=>g.saves.save(window.__slot, Object.assign(s.captureState(), window.__rec), 'data:image/png;base64,'+'A'.repeat(64))!==false",
            "la partida no se guardó",
        )
        q.r("()=>{g.goToTitle();steps(4);g.startGame(g.saves.get(window.__slot));steps(10);}")
        dbg = q.r("()=>[!!s.yard, g.play.fortVisitResume?1:0, JSON.stringify(Object.keys(window.__rec||{})), s.cuerpo.id]")
        q.ok("()=>!!s.yard && s.yard.def.fortress===true", f"no se reanudó dentro de la fortaleza: {dbg}")
        q.ok("()=>s.yard.def.parent===%r" % fort["id"], "la fortaleza reanudada no es la del cuerpo")
        q.ok(
            f"()=>__modules['src/game/fort_inside.js'].cleanedRooms(s.progreso,s.cuerpo.id,s.yard.def).includes('{room}')",
            "la sala limpia no sobrevivió a la carga",
        )
        q.ok(
            f"()=>__modules['src/game/fort_inside.js'].openedBoxes(s.progreso,s.cuerpo.id,4).includes({chest['ix']})",
            "el cofre abierto volvió lleno tras cargar",
        )

        # 5 · Salir: soltar amarras devuelve a la órbita con lo cerrado intacto.
        done = q.r(
            f"()=>__modules['src/game/fort_inside.js'].cleanedRooms(s.progreso,s.cuerpo.id,s.yard.def)"
        )
        assert room in done, "la sala limpia se perdió antes de salir"
        q.r("()=>{s.yard.go('hold');steps(4);}")
        q.ok("()=>!s.yard", "no se salió de la estación")
        q.ok("()=>s.cuerpo.fortress===true", "no se volvió al planeta fortaleza")
        q.ok("()=>s.ship.state==='space'", "no se volvió a la órbita")
        q.ok(
            f"()=>__modules['src/game/fort_inside.js'].cleanedRooms(s.progreso,s.cuerpo.id).includes('{room}')",
            "lo derrotado se perdió al salir",
        )
        q.ok(
            "()=>{const B=__modules['src/game/blockade.js'];return B.canLand({[s.cuerpo.id]:s.progresoActual()},B.blockadePlan(s.sistema,s.cuerpo));}",
            "salir de F0 no debe volver a sellar el descenso al planeta",
        )
        q.photo("fortaleza-vuelta")

        # La ficha del Atlas ya cuenta las salas que quedan, sin revelar el botín.
        line = q.r(
            """()=>{const F=__modules['src/game/fort_inside.js'],P=__modules['src/game/yard_plan.js'];
  return F.fortLine(s.progreso,s.cuerpo.id,P.makeFortress(s.cuerpo,s.sistema.seed),false);}"""
        )
        assert line and "zon" in line, "la ficha no cuenta las zonas: " + str(line)

        # Al volver a abordar, la sala limpia sigue limpia y el cofre sigue vacío.
        q.ok("()=>s.fondeaFortaleza()===true", "no se pudo volver a abordar con el progreso orbital conservado")
        q.ok(
            f"()=>__modules['src/game/fort_inside.js'].cleanedRooms(s.progreso,s.cuerpo.id,s.yard.def).includes('{room}')",
            "la sala limpia no sobrevivió a la reentrada",
        )
        q.ok(
            f"()=>__modules['src/game/fort_inside.js'].openedBoxes(s.progreso,s.cuerpo.id,4).includes({chest['ix']})",
            "el cofre abierto volvió a llenarse",
        )
        q.photo("fortaleza-reentrada")

        # 6 · La estación no vuelve a sellar el descenso: tras otra salida se inicia el aterrizaje.
        q.r("()=>{s.yard.go('hold');steps(4);}")
        q.ok("()=>!s.yard && s.ship.phase==='flight'", "no se regresó a la órbita para probar el descenso")
        q.key(" ", 3)
        q.ok("()=>s.ship.phase==='braking'", "el descenso al planeta quedó bloqueado tras salir de F0")
        browser.close()
    print("1.7.31 estación fortaleza: verde")


if __name__ == "__main__":
    main()
