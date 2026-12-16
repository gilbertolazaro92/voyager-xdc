#!/usr/bin/env python3
"""Linterna de casco sobre XDC reales, sin red. Cueva excavada, mando, tacto B, puntero, puerta, cofre y ranura."""
import argparse,json,tempfile,tomllib
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from portal_web import setup,INIT,title,pause
from vestigios_web import ROOT,raw,bind,check,walk,shaft,visit,snap,tick,key,tap

# Aísla por píxel sólo la pasada de luz. Las dos capturas usan el mismo casco y el mismo cable del pintor real.
OPTICS = """()=>{const H=m('headlamp_art'),c=document.createElement('canvas');c.width=225;c.height=150;
 const ctx=c.getContext('2d'),p={widthTiles:16,width:256,crustY:new Float32Array(16),wall:6,tileAt(i,j){return (i%16+16)%16===this.wall?3:0},tileAtPx(x,y){return this.tileAt(Math.floor(x/16),Math.floor(y/16))}};
 const e={x:30,y:112,h:50,facing:1,screenX(){return this.x},pose(){return {direction:this.facing,scale:1}}};
 const clue={kind:'dome',tx:9,doorX:136,shaftY:32,ty:12},scene={lampOn:true,planet:p,player:e,ship:{free:true},ruins:[clue]};
 const draw=()=>{ctx.clearRect(0,0,225,150);H.caveLight(ctx,scene,0,0);return ctx.getImageData(0,0,225,150).data};
 const alpha=(a,x,y)=>a[(225*y+x)*4+3],changes=(a,b,x,y)=>{let n=0;for(let j=y-2;j<=y+3;j++)for(let i=x-2;i<=x+6;i++)if(alpha(a,i,j)!==alpha(b,i,j))n++;return n};
 const behind=(a)=>{let n=0;for(let j=0;j<150;j++)for(let i=99;i<225;i++)if(alpha(a,i,j))n++;return n};
 const wall=draw();p.wall=-1;const open=draw();scene.ruins=[];const bare=draw();e.facing=-1;const back=draw();scene.ruins=[clue];const away=draw();e.facing=1;
 // Incluso con una vista despejada hasta la zona, no marcar nunca un tramo enterrado.
 p.wall=8;const buried=draw();scene.ruins=[];const buriedBare=draw();scene.lampOn=false;const off=draw();
 return [alpha(wall,78,58),behind(wall),changes(open,bare,138,58),changes(back,away,138,58),changes(buried,buriedBare,138,58),Math.max(...off.filter((v,i)=>i%4===3))];}"""

def point(p,name):
    rec=json.loads((ROOT/'test/fixtures/vestigios'/(name+'.json')).read_text());p.evaluate('q=>{g.state.seed=q.seed;g.startGame(q);steps(28)}',rec)

def route(browser,f,cur,base,errors,shots,points):
    # Guardar con el código anterior: ni el casco ni el campo de la linterna existían aún.
    f.write_bytes(base or cur);ctx,p=setup(browser,f,errors);e=p.evaluate;bind(p);point(p,'cable');check(p,'!s.inside&&s.ship.free');n=shaft(p);check(p,"m('vestige_sites').ruinNear(s).kind==='dome'");tap(p,'g.touch.buttons.B');walk(p,94,True);key(p,'Escape');tap(p,pause('save'));tap(p,'s.slotRects[1]');record=e('g.saves.get(1)');prev=e('localStorage.getItem(g.saves.key)');assert record.get('headlamp') is None
    if base:assert record['version'] in ('0.51.1','0.51.2','0.51.3','0.51.4')
    f.write_bytes(cur);p.reload();e(INIT);bind(p);tick(p,9);tap(p,title('continue'));tick(p,63);check(p,"['0.51.2','0.51.3','0.51.4','0.52.0'].includes(g.version)&&s.inside.room==='dome'&&!s.lampOn&&g.touch.iconoB==='lamp'&&s.hud.lampRect");assert e('localStorage.getItem(g.saves.key)')==prev
    visit(p,points,'galeria');snap(p,shots,'01-d12-apagada');
    # La exclusión del faro táctil debe ganarle al disparo y a la pinza.
    alpha,leak,lit,back,buried,off=e(OPTICS);assert alpha>10 and lit>=4 and leak==back==buried==off==0,(alpha,leak,lit,back,buried,off)
    assert e('g.touch.hitButton(s.hud.lampRect.x+4,s.hud.lampRect.y+4)')=='H'
    tap(p,'s.hud.lampRect');check(p,'s.lampOn && !s.inside.watch.bolts.length');snap(p,shots,'02-d12-encendida');tap(p,'g.touch.buttons.B');check(p,'!s.lampOn');key(p,'t');check(p,'s.lampOn');
    # Mantener el ratón encima del pulsador, arrastrar fuera sin soltar: no consume ni un tiro.
    key(p,'v');check(p,"s.sia.mode==='fuego'");p.mouse.move(*e('xy(s.hud.lampRect)'));p.mouse.down();p.mouse.move(*e('xy({x:g.renderer.width/2,y:g.renderer.height/2})'));tick(p,30);check(p,'!s.lampOn && s.sia.heat===0 && !s.inside.watch.bolts.length');p.mouse.up();key(p,'t');
    walk(p,137,True);check(p,"g.touch.iconoB==='letra'");tap(p,'s.hud.lampRect');check(p,'!s.lampOn&&!s.supplyModal');tap(p,'s.hud.lampRect');check(p,'s.lampOn&&!s.supplyModal');tap(p,'g.touch.buttons.B');check(p,"s.supplyModal.kind==='chest'&&s.lampOn&&!s.hud.lampRect");key(p,'t');check(p,'s.lampOn');tap(p,"ch('back')");key(p,'Escape');check(p,'s.paused&&!s.hud.lampRect');tap(p,pause('save'));tap(p,'s.slotRects[0]');check(p,'g.saves.get(0).headlamp===true');p.reload();e(INIT);bind(p);tick(p,8);tap(p,title('continue'));tick(p,65);check(p,"s.lampOn&&s.inside.room==='dome'&&s.hud.lampRect");walk(p,36,True);tap(p,'g.touch.buttons.B');check(p,"!s.inside&&m('headlamp').lampArea(s)==='cave'&&s.lampOn&&g.touch.iconoB==='letra'");snap(p,shots,'03-pozo');
    # A permite saltar en el pozo. Ni A ni el empuje del traje son interruptores; prueba de consumo sin jet.
    baseline=e('[s.player.jetFuel,s.ship.fuel,s.reactor.charge,s.planet.rotos.size]');tap(p,'g.touch.buttons.A');e('runUntil(()=>s.player.vy<0,18)');check(p,'s.lampOn');e('phys(130)');assert e('[s.player.jetFuel,s.ship.fuel,s.reactor.charge,s.planet.rotos.size]')==baseline
    key(p,'t');check(p,'!s.lampOn');
    # Más allá del umbral se recupera el atajo B. E mantenida sigue en la herramienta, aun con B libre.
    if e('s.sia.mode')=='fuego':key(p,'v')
    walk(p,e("ruin('dome').doorX+70"));p.keyboard.down('ArrowLeft');tick(p,4);p.keyboard.up('ArrowLeft');tick(p,15)
    check(p,"g.touch.iconoB==='lamp'&&s.player.facing===-1&&!s.lampOn");visit(p,points,'descenso');tap(p,'g.touch.buttons.B');check(p,'s.lampOn&&!s.inside');p.keyboard.down('e');tick(p,9);check(p,'g.controls.aimHeld()&&s.lampOn');p.keyboard.up('e');e('phys(85)');snap(p,shots,'04-cable');
    # Visita orbital real de la 0.51.1: R3 dedicado; el botón contextual X cambia de uso sólo en espacio libre.
    point(p,'rx-puente');check(p,"!s.lampOn&&s.hud.lampRect&&s.inside.room==='spool'");e('''()=>{window.pad={mapping:'standard',id:'Luminaria',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});window.edge=i=>{pad.buttons[i]={pressed:true,value:1};steps(20);pad.buttons[i]={pressed:false,value:0};steps(2)};steps(3);}''');e('edge(11)');check(p,"s.lampOn&&s.inside.room==='spool'");walk(p,89,True);e('edge(2)');check(p,'!s.lampOn');e('edge(11)');walk(p,155,True);e('edge(2)');check(p,"s.lampOn&&s.supplyModal.kind==='tape'");key(p,'Escape');snap(p,shots,'05-nacar');
    for name in ['puesto','rx-orbita','laboratorio']:
        point(p,name);key(p,'t');check(p,'!s.lampOn&&!s.hud.lampRect');
    key(p,'e');walk(p,103,True);key(p,'t');check(p,"s.lampOn&&s.inside.room==='lab'");snap(p,shots,'06-archivo');walk(p,34,True);key(p,'e');check(p,'!s.lampOn&&!s.hud.lampRect&&!s.inside');
    # Si un visor rechaza copiar la máscara estática hay una ruta directa, también ocluida.
    e('''()=>{const f=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(src,...args){if(src.width===154&&src.height===308)throw Error('máscara no copiable');return f.call(this,src,...args)}}''');alpha,leak,lit,back,buried,off=e(OPTICS);assert alpha>10 and lit>=4 and leak==back==buried==off==0,(alpha,leak,lit,back,buried,off)
    ctx.close();print(browser.browser_type.name,browser.version,':',n,'bloques excavados; ranura anterior apagada y nueva encendida. B contextual, T, R3, salto y puntero sin disparo. Cueva, ruinas, Nácar y exclusiones OK.',flush=True)

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');a.add_argument('--base',type=Path);a.add_argument('--shots',type=Path);a.add_argument('--visitas',type=Path);a.add_argument('--motor',choices=['chromium','webkit','ambos'],default='ambos');args=a.parse_args();cur=raw(args.xdc);base=raw(args.base) if args.base else None;errors=[]
    with ZipFile(args.xdc) as z:
        m=tomllib.loads(z.read('manifest.toml').decode());assert ((m['name']=='Voyager: Vestigios' and m['version'] in ('0.51.2','0.51.3','0.51.4')) or (m['name'],m['version'])==('Voyager: Alcaudón','0.52.0')) and ('<title>'+m['name']+'</title>').encode() in cur
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        d=Path(tmp);f=d/'index.html';(d/'webxdc.js').write_text('/* local */')
        for name in ['chromium','webkit'] if args.motor=='ambos' else [args.motor]:
            b=getattr(pw,name).launch();route(b,f,cur,base,errors,args.shots if name=='chromium' else None,args.visitas if name=='chromium' else None);b.close()
    assert not errors,errors;print('Metadatos webxdc correctos. Sin HTTP(S) ni excepciones JavaScript.')
if __name__=='__main__':main()
