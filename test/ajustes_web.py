#!/usr/bin/env python3
"""El XDC sin red: Ajustes desde las dos entradas, mezcla de producción a 0/50/100 y ajustes recordados.
Una instancia OfflineAudioContext por medición aísla cada familia a igualdad de fuente. La rampa y la muestra
usan el reloj Web Audio en tiempo real (para la comparativa de dos XDC: brisa_web.py --base ...).
"""
import argparse,tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from veterano import VETERAN
from astillero_web import ROOT, Run
from sonido_web import LISTEN

# Sólo se da permiso para usar el contexto offline: no se reemplazan conexiones, niveles, muestras, limitador ni osciladores.
RENDER='''async()=>{
 const {AudioBus}=__modules['src/core/audio.js'], {performIntro}=__modules['src/game/intro_score.js'];
 async function one(id,value,master=100,others=100){
   const c=new OfflineAudioContext(2,22050,22050),a=new AudioBus();a.context=c;a.world=true;a.usable=()=>true;
   const family=id.endsWith('Tone')?id.slice(0,-4):id;
   for(const k of Object.keys(a.levels))a.setLevel(k,k===family?value:k==='master'?master:others);
   if(id==='music')performIntro(c,17,a.channel('music'));
   else if(id==='ship')a.bed('bench','turbine',.08,1);
   else if(id==='jet')a.driveJet(.09);
   else if(id.endsWith('Tone'))a.tone(407,.24,'sine',.09,id==='fieldTone'?'world':'ui',id==='shipTone'?'ship':undefined);
   else a.play(({wind:'windPass',weather:'rainBeads',life:'bootRock',field:'mineStone',ui:'panel'})[id],.08);
   const out=await c.startRendering();let sq=0;for(let ch=0;ch<2;ch++)for(const x of out.getChannelData(ch))sq+=x*x;return Math.sqrt(sq/(out.length*2));
 }
 const result={};for(const id of ['wind','weather','ship','jet','life','field','ui','music','uiTone','fieldTone','shipTone']){
   const full=await one(id,100),half=await one(id,50),zero=await one(id,0),master=await one(id,100,50),cut=await one(id,100,0),solo=await one(id,100,100,0);
   if(!(full>1e-5&&zero===0&&cut===0&&Math.abs(half/full-.5)<.025&&Math.abs(master/full-.5)<.001&&Math.abs(solo/full-1)<.001))throw Error(id+' '+[full,half,zero,master,cut,solo]);
   result[id]=[full,half,zero];
 }
 return result;
}'''

def mobile(b,pw,f,errors,shots):
    opts=dict(pw.devices['Pixel 7']);opts.pop('default_browser_type',None);opts.update(offline=True,viewport={'width':820,'height':390},screen={'width':820,'height':390},device_scale_factor=1)
    c=b.new_context(**opts);c.add_init_script(VETERAN);c.on('request',lambda q:errors.append(q.url) if q.url.startswith(('http:','https:')) else None);p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(6000);p.goto(f.as_uri());r=p.evaluate
    init="window.g=VOYAGER;window.a=g.audio;window.s=g.play;window.xy=q=>{const v=g.canvas.getBoundingClientRect();return [v.x+(q.x+(q.w||0)/2)*v.width/g.renderer.width,v.y+(q.y+(q.h||0)/2)*v.height/g.renderer.height]};void 0"
    r(init)
    def wait(js):p.wait_for_function(js,polling=25,timeout=9000)
    def key(k):p.keyboard.press(k)
    def tap(q):p.locator(q).tap()
    def row(page,id):
        if page=='title':
            wait('g.engine.scene===g.title && !document.querySelector("#titleActions").hidden')
            # La fila pedida puede estar en la página «Jugar»: se abre esa página
            # primero y se pulsa la fila de verdad, sin activarla desde guion.
            if not r(f"g.title.options().some(o=>o.id==='{id}')"):r(f"g.title.menuPage('play','{id}')")
        expr=f"g.title.rects[g.title.options().findIndex(o=>o.id==='{id}')]" if page=='title' else f"s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='{id}')]"
        wait(expr);p.touchscreen.tap(*r('xy('+expr+')'))
    def setbytouch(id,v):
        # gesto físico sobre la barra (incluido arrastre); no asignar el valor al DOM.
        slider=p.locator('[data-level='+id+']');slider.scroll_into_view_if_needed();box=slider.bounding_box();ratio=(v-float(slider.get_attribute('min')))/(float(slider.get_attribute('max'))-float(slider.get_attribute('min')))
        y=box['y']+box['height']/2;x0=box['x']+box['width']*.48;xe=box['x']+8+ratio*(box['width']-16);d=c.new_cdp_session(p)
        for kind,x in [('touchStart',x0),('touchMove',(x0+xe)/2),('touchMove',xe),('touchEnd',xe)]:d.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y,'id':1}]})
        d.detach();return int(slider.input_value())
    def back():tap('[data-back]')
    def snap(name):
        if shots:p.screenshot(path=str(shots/(name+'.png')))
    row('title','settings');wait("g.settings.page==='home'");assert r('document.querySelector("#titleActions").hidden');snap('01-ajustes');tap('[data-go=graphics]');tap('[data-preset=medio]');z=setbytouch('zoom',110);assert abs(z-110)<=1
    assert r('g.graphics.getPreset().id')=='medio';assert round(r('g.zoom')*100)==z;snap('02-graficos');back();tap('[data-go=audio]');assert p.get_by_role('slider').count()==9
    assert p.get_by_role('slider',name='Viento',exact=True).input_value()=='25';snap('03-audio');assert setbytouch('wind',0)==0;tap('[data-preview]');assert 'silencio' in p.locator('.set-foot [role=status]').inner_text()
    assert r('!a.preview && a.level("ship")===100 && a.level("weather")===100');ship=setbytouch('ship',54);jet=setbytouch('jet',74);assert abs(ship-54)<=1 and abs(jet-74)<=1
    back();back();p.reload();r(init)
    # 1.6.7 · El guardado de ajustes puede llegar después del primer fotograma: se
    # espera a que los cuatro niveles y el zoom estén aplicados antes de comparar.
    wait('a.level("wind")===0 && Math.abs(Math.round(g.zoom*100)-%d)<=1' % z)
    assert r('[a.level("wind"),a.level("ship"),a.level("jet"),a.level("weather"),g.graphics.getPreset().id,Math.round(g.zoom*100)]')==[0,ship,jet,100,'medio',z];assert not r('g.saves.hasAny()')
    r('g.state.seed=123456789');row('title','new');wait('s.player?.onGround && a.usable("world")');r(LISTEN,False);p.touchscreen.tap(*r('xy(g.touch.buttons.P)'));wait('s.paused');row('pause','settings');tap('[data-go=audio]');snapshot=r('[s.player.x,s.player.y,s.ship.phase,s.player.jetFuel,s.time]');assert setbytouch('wind',100)==100;tap('[data-preview]');wait('a.preview && rms()>.0001');wait('!a.preview && rms()<1e-8');assert r('!a.world');assert setbytouch('master',0)==0;tap('[data-preview]');p.wait_for_timeout(150);assert r('!a.preview && rms()===0 && a.level("wind")===100');tap('[data-mute]');tap('[data-reset]');assert r('a.muted && a.level("wind")===25 && a.level("master")===100');tap('[data-mute]');assert not r('a.muted');assert snapshot==r('[s.player.x,s.player.y,s.ship.phase,s.player.jetFuel,s.time]')
    # Pantalla apaisada corta: pie/volver accesibles y última barra alcanzable sin zoom del mundo.
    p.set_viewport_size({'width':480,'height':255});wait('g.cajaW===480');scroll=p.locator('.set-scroll');scroll.evaluate('(n)=>{n.scrollTop=0}');box=scroll.bounding_box();cdp=c.new_cdp_session(p)
    # Deslizar desde el margen del panel; no usar scrollIntoView para esta comprobación de Android.
    x=box['x']+4;y0=box['y']+box['height']-10
    for kind,dy in [('touchStart',0),('touchMove',15),('touchMove',38),('touchMove',68),('touchMove',98),('touchEnd',98)]:
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y0-dy,'id':1}]});p.wait_for_timeout(18)
    cdp.detach();wait('document.querySelector(".set-scroll").scrollTop>25');v=setbytouch('music',0);assert v==0;assert not r('document.querySelector(".set-scroll").scrollWidth>document.querySelector(".set-scroll").clientWidth');back();back();assert r('s.paused && !g.settings.active');row('pause','resume');wait('a.world && !s.paused');assert round(r('g.zoom')*100)==z
    # Volver a oír sólo la música cuando corresponde; los efectos y el reloj de la película son independientes.
    r('g.goToTitle()');row('title','credits');wait('g.title.creditsRects.replay');p.touchscreen.tap(*r('xy(g.title.creditsRects.replay)'));wait("g.intro.phase==='film'&&g.intro.t>.4");assert r('!g.intro.music.track && !a.muted && a.level("ui")===100');print('Tacto: 9 barras, mezcla y gráficos tras recarga, muestra al nivel elegido, general a cero, reset sin desmutear, música a cero sin detener el filme. Sin escribir ranuras.',flush=True)
    print('RMS offline por familia (100 / 50 / 0):',r(RENDER),flush=True);c.close()

def pad(b,f,errors):
    q=Run(b,f,'pad',errors,None);r=q.r
    ix=r("g.title.options().findIndex(o=>o.id==='settings')");
    for _ in range(ix):q.pad(13)
    q.pad(0);q.ok('g.settings.page==="home"');q.pad(0);q.ok('g.settings.page==="audio"');
    for _ in range(3):q.pad(13)
    q.ok('document.activeElement.id==="setting-wind"');q.pad(14);q.ok('g.audio.level("wind")===20');q.pad(1);q.ok('g.settings.page==="home"');q.pad(1);q.ok('!g.settings.active && g.engine.scene===g.title');q.ctx.close();print('Mando: título → Ajustes → Audio → viento −5 → Volver, sin arrancar partida.',flush=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--shots',type=Path);a=ap.parse_args();errors=[]
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with ZipFile(a.xdc) as z,tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        f=Path(tmp)/'index.html';f.write_bytes(z.read('index.html'));f.with_name('webxdc.js').write_text('/* sin red */');b=pw.chromium.launch();mobile(b,pw,f,errors,a.shots);pad(b,f,errors);b.close()
    assert not errors,errors;print('Sin peticiones HTTP(S) ni excepciones JS.',flush=True)
if __name__=='__main__':main()
