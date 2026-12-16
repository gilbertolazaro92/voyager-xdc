"""El gesto actúa sobre el Canvas del XDC; sólo se prepara una órbita para aislar la interfaz."""
def chart(pg,tick,key,require,shot,touch=False):
    pg.evaluate('''g.state.seed=123456789;g.startGame();s.ship.arrive(s.player);s.abrirMapa();g.i18n.setLanguage('es');window.chartStart=s.cuerpo.id;window.reserve=s.ship.fuel;''');tick(pg,3)
    def xy(expr):
        return pg.evaluate("()=>{const p="+expr+",r=g.canvas.getBoundingClientRect();return [r.x+(p.cx??(p.x+p.w/2))*r.width/g.renderer.width,r.y+(p.cy??(p.y+p.h/2))*r.height/g.renderer.height]}")
    cdp=pg.context.new_cdp_session(pg) if touch else None
    def down(pos):
        if touch:cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':pos[0],'y':pos[1],'id':1}]})
        else:pg.mouse.move(*pos);pg.mouse.down()
    def up():
        if touch:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:pg.mouse.up()
    def click(expr):down(xy(expr));up();tick(pg,3)
    body="s.mapRects.find(r=>!s.sistema.porId[r.id].parent && s.sistema.porId[r.id].type==='garden')"
    pg.evaluate('window.cardId='+body+'.id')
    click(body);require(pg,'!s.survey && !s.viaje && s.sistema.bodies[s.mapIndex].id===cardId');down(xy(body));tick(pg,18);require(pg,'!s.survey');tick(pg,16);require(pg,'s.survey.id===cardId && s.survey.rows.length>=3 && s.mapaAbierto');shot(pg,'atlas-ficha'+('-movil' if touch else ''));up();tick(pg,5);require(pg,'s.survey.id===cardId && s.cuerpo.id===chartStart && s.ship.fuel===reserve');click('s.survey.dismiss');require(pg,'!s.survey && s.mapaAbierto && !s.viaje');
    if not touch:
        # Arrastre, duración superior al umbral: ni selección nueva ni ficha ni viaje.
        q=xy(body);down(q);pg.mouse.move(q[0]+38,q[1]+25);tick(pg,40);up();tick(pg,3);require(pg,'!s.survey && !s.viaje');key(pg,'f');require(pg,'s.survey.id===cardId');key(pg,'Escape');require(pg,'!s.survey && s.mapaAbierto');
    else:
        down(xy(body));tick(pg,10);cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]});tick(pg,45);require(pg,'!s.survey && !s.viaje');cdp.detach()
    click_expr='s.chartUi.travel'
    if touch: # la sesión CDP se cierra tras la última pulsación
        pg.touchscreen.tap(*xy(click_expr));tick(pg,3)
    else:click(click_expr)
    require(pg,'s.viaje.destino.id===cardId');tick(pg,125);require(pg,'s.cuerpo.id===cardId && s.ship.canNavigate');print(('Táctil' if touch else 'Ratón/teclado')+': toque selecciona, 0,5 s abre carta, cancelar no viaja y Viajar sí. OK.')
