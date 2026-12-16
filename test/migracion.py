#!/usr/bin/env python3
"""Cruza XDC reales, no JSON de muestra. Uso: python3 test/migracion.py ANTIGUO.xdc ... ACTUAL.xdc.
Se reemplaza el HTML en una misma URL de prueba, tal como ocurriría si el cliente conservase el almacenamiento.
No presupone que dos adjuntos distintos de un mensajero puedan compartirlo.
"""
import argparse, tempfile, tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright


def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('xdc',nargs='+',type=Path); a=p.parse_args()
    if len(a.xdc)<2: p.error('Se necesitan al menos dos XDC. El último debe incluir Puesto Selene.')
    editions=[]
    for file in a.xdc:
        with ZipFile(file) as z:
            assert z.testzip() is None
            editions.append((tomllib.loads(z.read('manifest.toml').decode())['version'],z.read('index.html')))
    with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
        path=Path(d)/'index.html';url=path.as_uri();(path.parent/'webxdc.js').write_text('/* sin puente */')
        browser=pw.chromium.launch();ctx=browser.new_context(offline=True);errors=[];http=[]
        ctx.add_init_script('window.requestAnimationFrame=()=>0;');ctx.on('request',lambda r:http.append(r.url) if r.url.startswith(('http:','https:')) else None)
        pg=ctx.new_page();pg.on('pageerror',lambda e:errors.append(str(e)))
        def open_edition(ed):
            ver,html=ed;path.write_bytes(html);pg.goto('about:blank');pg.goto(url);pg.wait_for_function('!!window.VOYAGER');assert pg.evaluate('VOYAGER.version')==ver;pg.evaluate('window.g=VOYAGER;window.s=g.play;')
        open_edition(editions[-1]);spot=pg.evaluate("""()=>{g.state.seed=123456789;g.startGame();s.cargarCuerpo(s.sistema.porId[s.sistema.seleneId],false);return {id:s.cuerpo.id,x:s.site.ore.tx,y:s.site.ore.ty};}""")
        open_edition(editions[0]); baseline=pg.evaluate("""o=>{g.state.seed=123456789;g.state.planetType='normal';g.startGame();s.cargarCuerpo(s.sistema.porId[o.id],true);
          s.ship.fuel=43;s.player.jetFuel=31;s.player.health=76;s.player.shield=54;s.inventario.add('crystal',2);if(s.planet.mine(o.x,o.y)===null)throw Error('La muestra original no era sólida');s.saveToSlot(1);
          return [s.ship.x,s.ship.y,s.player.x,s.player.y,s.sistema.bodies.map(b=>[b.id,b.name,b.widthTiles,b.seed,b.dist])];}""",spot)
        print(editions[0][0],': guardado real en órbita lunar, inventario y excavación.')
        for ed in editions[1:]:
            open_edition(ed);result=pg.evaluate("""o=>{const q=g.saves.get(1);if(!q)throw Error('Slot perdido');g.startGame(q);const check=s.cuerpo.id===o.id&&s.planet.tileAt(o.x,o.y)===0&&s.planet.rotos.has(o.y*s.planet.widthTiles+o.x)&&s.ship.canNavigate&&s.ship.fuel===43&&s.player.jetFuel===31&&s.player.health===76&&s.player.shield===54&&s.inventario.count('crystal')===2&&s.game.state.seed===123456789;
              if(!check)throw Error('Estado alterado en '+g.version);if(s.site&&(s.site.online||s.site.hasVein()))throw Error('Reparación o mineral inventado por migración');s.saveToSlot(1);
              return [s.ship.x,s.ship.y,s.player.x,s.player.y,s.sistema.bodies.map(b=>[b.id,b.name,b.widthTiles,b.seed,b.dist])];}""",spot)
            assert result==baseline,(ed[0],result,baseline);print(ed[0],': mismo slot, tripulación, combustible, inventario, todos los cuerpos y hueco excavado. OK.')
        assert not errors and not http,(errors,http);print('0 peticiones HTTP(S), 0 excepciones JS.');browser.close()

if __name__=='__main__':main()
