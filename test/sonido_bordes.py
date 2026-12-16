"""Escucha en los límites de las escenas. Invocado por sonido_web.py --suite bordes.
Las posiciones de prueba no se guardan. Ni el disparo, ni la extracción, ni la
reproducción de la partitura se invocan manualmente desde el arnés.
"""
import json
from astillero_web import ROOT, Run
from presentacion_web import setup, boot_store, menu_click, check, wait, native, held, bound


def field_edges(b, f, errors, trace):
    q = Run(b, f, 'keys', errors, None)
    r = q.r
    r(trace)
    q.key('Enter')
    q.p.wait_for_function("VOYAGER.audio.context?.state==='running'", polling=50)
    # Una esquiva con el salto de EVA. Registrar el oscilador o clip de tono arrancado.
    r("""()=>{window.tones=[];window.toneCues=[];const c=a.context,make=c.createOscillator.bind(c);
        c.createOscillator=()=>{const o=make(),start=o.start.bind(o);o.start=(...v)=>{start(...v);tones.push(o.frequency.value)};return o;};
        const rt=a.tone.bind(a);a.tone=(f,s,w,v,g,fam,cue)=>{if(cue&&a.assetBuffers?.has(cue))toneCues.push(cue);return rt(f,s,w,v,g,fam,cue);};}""")
    encounter = json.loads((ROOT / 'test/fixtures/iniciativa/encuentros.json').read_text())['rueda']
    r("o=>{g.startGame(o.save);window.wheel=s.field.robots.find(v=>v.id===o.id);events.length=tones.length=toneCues.length=0;}", encounter)
    q.tick(26)
    q.ok("wheel.state==='aviso'&&s.player.shield===100")
    q.key('Space')
    q.tick(34)
    q.ok("wheel.beam>0&&(tones.includes(394)||toneCues.includes('robotBeam'))&&s.player.shield===100&&s.player.health===100")
    q.ok("!['shieldHit','shieldBreak','suitHit'].some(req)")

    # Cada fixture coloca una sola muestra en el mismo lugar. La broca del jugador debe
    # romperla y producir a la vez el material, el hueco y su timbre asociado.
    r("g.state.seed=123456789;g.startGame();steps(96);window.pit={tx:Math.floor(s.player.x/16)+1,ty:Math.floor(s.player.y/16)+1}")
    for tile, drop, cue in [(2, 'dirt', 'mineSoil'), (3, 'stone', 'mineStone'), (13, 'crystal', 'mineCrystal')]:
        pt = r("""tile=>{s.planet.setTile(pit.tx,pit.ty,tile);const v=g.renderer;
            return xy({x:((pit.tx+.5)*16-s.cam.x)*v.width/v.worldW,y:((pit.ty+.5)*16-s.cam.y)*v.height/v.worldH});}""", tile)
        q.p.mouse.move(*pt)
        q.tick(3)
        q.ok(f's.rayo?.tile==={tile}&&s.rayo.cerca')
        q.p.mouse.down()
        q.wait('s.planet.tileAt(pit.tx,pit.ty)===0')
        q.p.mouse.up()
        q.tick(4)
        q.ok(f"s.inventario.count('{drop}')===1&&logged('{cue}')")

    no_world = "!a.world&&!a.loops.size&&[...a.voices].every(v=>v.group!=='world')"
    r("g.startGame();steps(20);s.inventario.add('habkit',1)")
    q.wait("logged('windPass')");q.ok("!a.loops.has('air') && a.world")
    q.key('i')
    q.ok('s.invOpen&&' + no_world)
    q.hit('s.invUi.huecos[0]')
    q.hit('s.invUi.actions.deploy')
    q.ok("s.supplyModal?.kind==='plan'&&" + no_world)
    q.key('Escape')
    q.ok('!s.supplyModal&&a.world')
    r('s.ship.arrive(s.player);steps(12)')
    q.ok("a.loops.has('motorL')&&a.loops.has('motorR')")
    q.key('m')
    q.ok('s.mapaAbierto&&' + no_world)
    q.choose('S0')
    q.key('f')
    q.ok("s.survey?.id==='S0'&&" + no_world)
    q.key('Escape')
    q.key('Enter')
    q.ok("s.viaje?.destino.id==='S0'&&" + no_world)
    q.wait('!s.viaje')
    q.tick(20)
    q.ok("s.yard&&a.loops.has('room')&&!a.loops.has('motorL')&&!a.loops.has('air')")
    q.ok('!g.saves.hasAny()')
    q.ctx.close()
    print('Esquiva real del R-1: hay rayo y no hay impacto de traje. Broca: tres roturas, tres timbres. Mochila, plano, mapa, ficha y viaje sin ambiente arrastrado.', flush=True)


def shared_switch(b, f, errors):
    c, p = setup(b, f, errors, boot_store({'voyager-language': 'en'}))

    def pause():
        wait(p, "phase()==='play'")
        p.keyboard.press('Escape')
        wait(p, "g.play.paused&&g.play.pauseRects.length===g.play.pauseOptions().length")

    def click_row(k):
        p.mouse.click(*p.evaluate("id=>pos(g.play.pauseRects[g.play.pauseOptions().findIndex(v=>v.id===id)])", k))

    def mixer():
        click_row('settings');p.locator('[data-go=audio]').click()
    label="document.querySelector('[data-mute]')?.textContent"
    menu_click(p, 'new')
    pause()
    mixer();check(p, label + "==='Mute: off'")
    p.locator('[data-mute]').click();wait(p, label + "==='Mute: on'")
    p.locator('[data-back]').click();p.locator('[data-back]').click()
    click_row('menu')
    wait(p, "phase()==='title'")
    p.reload()
    bound(p)
    check(p, 'g.audio.muted&&!g.audio.context')
    menu_click(p, 'credits')
    wait(p, '!!g.title.creditsRects.replay')
    p.mouse.click(*p.evaluate('pos(g.title.creditsRects.replay)'))
    wait(p, "phase()==='film'&&i.t>.22")
    check(p, '!i.music.track&&g.audio.muted&&oscs===0')
    native(p, 'sound').click()
    wait(p, "!!i.music.track&&oscs>0&&!g.audio.muted")
    held(p)
    menu_click(p, 'lang')
    wait(p, "g.i18n.language==='es'")
    menu_click(p, 'new')
    pause()
    mixer();check(p, label + "==='Silencio: no'&&!g.saves.hasAny()")
    c.close()
    print('Pausa EN apaga → recarga → Créditos reproduce en silencio → activar la partitura → Ajustes ES muestra Silencio: no. Ninguna ranura creada.', flush=True)
