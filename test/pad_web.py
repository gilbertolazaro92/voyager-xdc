"""Partida jugada sólo con la Gamepad API estándar emulada. No se llama a las acciones
internas ni se colocan actores: el robot observa distancias y mueve los mismos ejes y botones.
La única preparación del mundo es fijar la semilla de la partida nueva.
"""

def play_pad(pg,url,tick,until,require,shot):
    pg.goto(url);tick(pg,4)
    pg.evaluate('''()=>{window.g=VOYAGER;window.s=g.play;g.state.seed=123456789;
      window.pad={id:'QA standard',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad.connected?pad:null]});
      window.delta=(a,b)=>{const w=s.planet.width;return ((b-a+w*1.5)%w+w)%w-w/2;};}''');tick(pg,3)
    def btn(i,n=2):pg.evaluate('([i,n])=>{pad.buttons[i]={pressed:true,value:1};steps(n);pad.buttons[i]={pressed:false,value:0};steps(3)}',[i,n])
    def axes(*v):pg.evaluate('v=>pad.axes=v',list(v))
    def choose(options,index,id):
        for _ in range(15):
            if pg.evaluate(f'({options})[{index}]?.id')==id:return
            btn(13)
        raise AssertionError('No se pudo seleccionar '+id)
    def title(id):
        if id in ('new','load','continue') and pg.evaluate("g.title.mode==='root'&&g.title.options().some(o=>o.id==='play')"):
            choose('g.title.options()','g.title.index','play');btn(0)
        choose('g.title.options()','g.title.index',id);btn(0)
    def pause(id):choose('s.pauseOptions()','s.pauseIndex',id);btn(0)
    def walk(goal):
        x0=None;stuck=0
        for _ in range(260):
            dx,x,grounded,fuel=pg.evaluate('w=>[delta(s.player.x,w),s.player.x,s.player.onGround,s.player.jetFuel]',goal)
            if abs(dx)<5:break
            stuck=stuck+1 if x0 is not None and abs(x-x0)<.24 else 0;x0=x
            sign=1 if dx>0 else -1
            if stuck>2 and grounded and fuel>18:
                axes(sign,-1,0,0);tick(pg,62);stuck=0
            axes(sign,0,0,0);tick(pg,6)
        else:raise AssertionError('Ruta a pie obstruida: '+str((goal,x0)))
        axes(0,0,0,0);tick(pg,20);until(pg,'s.player.onGround',800)
    def aim(wx,wy):
        for _ in range(6):
            dx,dy=pg.evaluate('([x,y])=>[delta(s.player.x,x)-s.padCursor.x,y-s.player.y-s.padCursor.y]',[wx,wy]);length=(dx*dx+dy*dy)**.5
            if length<1.6:break
            axes(0,0,dx/length,dy/length);tick(pg,max(1,round(length*60/76)))
        axes(0,0,0,0);tick(pg,3)
    # Todos los paneles del título, siempre con una salida que no borra nada.
    title('controls');require(pg,"g.title.mode==='controls' && g.controls.usingPad");shot(pg,'atlas-mando');btn(1);require(pg,"g.title.mode==='root'")
    if pg.evaluate("g.title.options().some(q=>q.id==='changelog')"):
        title('changelog');btn(13,38);require(pg,'g.title.changelogScroll>0');btn(1)
    title('credits');btn(13);require(pg,'g.title.creditsFocus===1');btn(1);title('load');btn(13);btn(1);
    if pg.evaluate("g.title.mode==='play'"):btn(1)
    require(pg,"g.title.mode==='root'");title('new');tick(pg,70);require(pg,'g.engine.scene===s && s.ship.free && s.player.onGround');
    # Zoom, inventario con foco 2D, marcha y salto. Cerrar el saco no acciona el traje.
    btn(5);require(pg,'g.zoom>1');btn(4);require(pg,'Math.abs(g.zoom-1)<.01');btn(8);btn(15);btn(13);require(pg,'s.invIndex===5 && s.invOpen');btn(1);require(pg,'!s.invOpen && !s.paused');btn(0);tick(pg,28);require(pg,'!s.player.onGround && !s.player.jetActive');until(pg,'s.player.onGround');
    btn(2);until(pg,"s.ship.phase==='ready'");btn(0);until(pg,"s.ship.phase==='flight'");axes(0,-1,0,0);until(pg,'s.ship.canNavigate',2600);axes(0,0,0,0);tick(pg,7);btn(3);require(pg,'s.mapaAbierto');btn(4);require(pg,'s.sistema.bodies[s.mapIndex].id===s.sistema.seleneId');btn(2);require(pg,'s.survey.id===s.sistema.seleneId && !s.viaje');btn(1);require(pg,'s.mapaAbierto && !s.survey');btn(0);until(pg,'!!s.site && !s.viaje');
    # Pilotar a la estación, bajar, leer la consola apagada y apuntar a una veta real.
    dx=pg.evaluate('delta(s.ship.x,s.site.x)');
    if abs(dx)>9:
        axes(1 if dx>0 else -1,0,0,0);until(pg,'Math.abs(delta(s.ship.x+s.ship.vx/5.8,s.site.x))<12',3500);axes(0,0,0,0)
    btn(0);until(pg,"s.ship.phase==='landed'",2600);btn(2);until(pg,'s.ship.free');walk(pg.evaluate('s.site.terminalX'));btn(2);require(pg,'!s.site.online && !s.inventario.has("crystal")');
    wx,wy=pg.evaluate('[(s.site.ore.tx+.5)*16,s.site.ore.ty*16-5]');walk(wx+17);aim(wx,wy);require(pg,'s.rayo?.item==="crystal" && s.rayo.cerca && !s.rayo.disparando');shot(pg,'atlas-mira');pg.evaluate("pad.buttons[7]={pressed:true,value:1}");until(pg,"!s.site.hasVein()",96);pg.evaluate("pad.buttons[7]={pressed:false,value:0}");tick(pg,3);require(pg,'s.inventario.count("crystal")===1 && !s.site.hasVein() && s.ship.free');btn(8);require(pg,'s.invOpen');shot(pg,'atlas-saco');btn(1);walk(pg.evaluate('s.site.terminalX'));btn(2);require(pg,'s.site.online && !s.inventario.has("crystal")');
    # Segunda ranura, sobrescritura con CANCELAR por defecto, borrado cancelado y carga desde el título.
    btn(9);pause('save');btn(13);require(pg,'s.slotIndex===1');btn(0);require(pg,'!!g.saves.get(1) && s.pauseMode==="root"');pause('save');btn(0);require(pg,'s.slotPendiente===1 && s.slotConfirmOpcion===0');btn(1);require(pg,'s.slotPendiente===-1 && !!g.saves.get(1)');btn(0);btn(15);btn(0);require(pg,'s.pauseMode==="root" && !!g.saves.get(1)');pause('load');btn(3);require(pg,'!!s.erase && !s.erase.yes');btn(1);require(pg,'!s.erase && !!g.saves.get(1)');btn(1);pause('menu');until(pg,'g.engine.scene===g.title',75);require(pg,'g.engine.scene===g.title');title('load');btn(0);until(pg,'g.engine.scene===s',75);require(pg,'s.site.online && !s.site.hasVein() && s.ship.free');
    # Desconexión al caminar: parar, no perder partida; reconectar con A ya pisado no debe confirmar.
    axes(1,0,0,0);tick(pg,3);pg.evaluate('pad.connected=false');tick(pg,4);require(pg,'s.paused && !g.controls.usingPad && g.controls.moveX()===0');pg.evaluate('pad.axes=[0,0,0,0];pad.buttons[0]={pressed:true,value:1};pad.connected=true');tick(pg,8);require(pg,'s.paused');pg.evaluate('pad.buttons[0]={pressed:false,value:0}');tick(pg,2);btn(1);require(pg,'!s.paused && s.site.online');
    print('Mando estándar emulado (sin teclado ni puntero): título, ayuda, archivos, vuelo a Selene, puntería RT, baliza, guardado/carga, desconexión y reconexión. OK.')
