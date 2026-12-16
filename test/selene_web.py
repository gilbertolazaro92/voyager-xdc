"""Recorrido de la misión con el XDC, teclado y ratón reales. Se inyecta sólo el reloj del arnés.
La semilla se fija para poder repetir el viaje; no se colocan actores ni se regalan minerales.
El cambio de hora al final sirve exclusivamente para la captura nocturna.
"""

def mission(pg, tick, key, until, require, shot, before_reload=None):
    pg.evaluate("g.state.seed=123456789;g.state.planetType='normal';g.startGame();g.i18n.setLanguage('es');window.deltaS=(a,b)=>{const w=s.planet.width;return ((b-a+w*1.5)%w+w)%w-w/2};")
    tick(pg,12)
    def orbit():
        key(pg,'e');until(pg,"s.ship.phase==='ready'");key(pg,'Space');until(pg,"s.ship.phase==='flight'")
        pg.keyboard.down('ArrowUp');until(pg,'s.ship.canNavigate',2600);pg.keyboard.up('ArrowUp');tick(pg,2)
    def clickrect(expr):
        pt=pg.evaluate(f"""()=>{{const a={expr},r=g.canvas.getBoundingClientRect();return [r.x+(a.x+a.w/2)*r.width/g.renderer.width,r.y+(a.y+a.h/2)*r.height/g.renderer.height];}}""")
        pg.mouse.click(*pt);tick(pg,3)
    def walk_to(wx):
        # Localizador para el ensayo; los desplazamientos los genera el mando normal.
        pg.evaluate('x=>window.goal=x',wx);held=None;last=None;stall=0
        for _ in range(250):
            dx,pos,ground,jet=pg.evaluate('[deltaS(s.player.x,goal),s.player.x,s.player.onGround,s.player.jetFuel]')
            if abs(dx)<6:break
            k='ArrowRight' if dx>0 else 'ArrowLeft'
            if held!=k:
                if held:pg.keyboard.up(held)
                pg.keyboard.down(k);held=k
            if last is not None and abs(last-pos)<.3:stall+=1
            else:stall=0
            if stall>=2 and ground and jet>20:
                key(pg,'ArrowUp',38);stall=0
            last=pos;tick(pg,8)
        else:raise AssertionError(f'No hay acceso a pie al objetivo {wx}: '+str(pg.evaluate('[s.player.x,s.player.y,s.planet.width]')))
        if held:pg.keyboard.up(held)
        tick(pg,16);until(pg,'s.player.onGround',800)
    orbit();key(pg,'m');require(pg,'!!s.mapSignal && s.mapaAbierto');clickrect('s.mapSignal');require(pg,'s.sistema.bodies[s.mapIndex].id===s.sistema.seleneId && s.mapaAbierto');clickrect('s.chartUi.travel');until(pg,'!!s.site && !s.viaje');require(pg,'s.ship.canNavigate && !s.site.online && !s.site.seen');
    # Seleccionar el punto de toma desde órbita. Frenado y consumo son los de Alondra.
    dx=pg.evaluate('deltaS(s.ship.x,s.site.x)')
    if abs(dx)>9:
        direction='ArrowRight' if dx>0 else 'ArrowLeft';pg.keyboard.down(direction)
        until(pg,'Math.abs(deltaS(s.ship.x+s.ship.vx/5.8,s.site.x))<12',3500);pg.keyboard.up(direction)
    key(pg,'Space');until(pg,"s.ship.phase==='descent' && s.ship.altitude<55");shot(pg,'19-puesto');until(pg,"s.ship.phase==='landed'");require(pg,'s.site.seen && !s.site.online && s.ship.fuel>0');key(pg,'e');until(pg,'s.ship.free');
    walk_to(pg.evaluate('s.site.terminalX'));require(pg,'!s.inventario.has("crystal") && s.site.atConsole(s.ship,s.player)');key(pg,'e');require(pg,'!s.site.online && s.ship.free');
    ore=pg.evaluate('({x:(s.site.ore.tx+.5)*16,y:(s.site.ore.ty+.5)*16})');walk_to(ore['x']+18);tick(pg,100)
    pos=pg.evaluate("""o=>{const r=g.canvas.getBoundingClientRect();return [r.x+deltaS(s.cam.x,o.x)*r.width/g.renderer.worldW,r.y+(o.y-s.cam.y)*r.height/g.renderer.worldH];}""",ore)
    pg.mouse.move(*pos);pg.mouse.down();until(pg,'!s.site.hasVein()',96);pg.mouse.up();tick(pg,4)
    require(pg,'s.inventario.count("crystal")===1 && !s.site.hasVein()');walk_to(pg.evaluate('s.site.terminalX'));require(pg,'s.site.atConsole(s.ship,s.player)');
    pg.evaluate('s.hora=23');key(pg,'e');require(pg,'s.site.online && s.inventario.count("crystal")===0 && s.ship.free');walk_to(pg.evaluate('s.site.terminalX+35'));tick(pg,35);shot(pg,'20-selene');
    walk_to(pg.evaluate('s.ship.doorFoot-5'));pg.evaluate('s.saveToSlot(2)');
    if before_reload:before_reload(pg)
    pg.reload();tick(pg,3);pg.evaluate('window.g=VOYAGER;window.s=g.play;g.startGame(g.saves.get(2));');require(pg,'s.site.online && !s.site.hasVein() && s.hora>22');
    # Salida y regreso a través del mapa: nada repara automáticamente otra estación ni duplica la veta.
    require(pg,'s.ship.canBoard(s.player)');orbit();key(pg,'m');pg.evaluate('s.mapIndex=s.sistema.bodies.findIndex(b=>b.id==="P0")');key(pg,'Enter');until(pg,'!s.viaje && s.cuerpo.id==="P0"');require(pg,'!s.site && s.progreso[s.sistema.seleneId].selene.online');key(pg,'m');key(pg,'r');key(pg,'Enter');until(pg,'!!s.site && !s.viaje');require(pg,'s.site.online && !s.site.hasVein() && s.inventario.count("crystal")===0');
    print('Misión completa: órbita → eco → toma en plataforma → terminal sin energía → cristal con ratón → reparación → noche → recarga de slot → salida y regreso. OK.')
