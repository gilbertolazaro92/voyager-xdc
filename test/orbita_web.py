#!/usr/bin/env python3
"""Un encuentro natural reproducido con las mismas entradas; sólo la pantalla debe cambiar respecto a 0.52.7."""
import argparse,base64,hashlib,io,json,tempfile
from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from astillero_web import Run, ROOT
from flight_contact_web import choose

RUN=r'''()=>{
 const seen={}, held=new Set(), trace=[];let engineTicks=0;
 function snap(k,p=true){if(p&&!seen[k])seen[k]={png:g.canvas.toDataURL('image/png').split(',')[1], tick:engineTicks};}
 for (;engineTicks<1300;engineTicks++){
  const f=s.air,n=new Set(),t=f.clock,between=(a,b)=>t>=a&&t<b;
  if(f.phase==='fly'){
   if(between(.98,1.43)||between(5.55,5.83))n.add('ArrowDown');
   if(between(3.38,3.44))n.add(' ');
   if(between(4.44,4.51)||between(6.04,6.11)||between(7.83,7.91))n.add('x');
  }
  for(const k of [...held])if(!n.has(k)){window.dispatchEvent(new KeyboardEvent('keyup',{key:k,bubbles:true}));held.delete(k);}
  for(const k of n)if(!held.has(k)){window.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));held.add(k);}
  steps(1);
  // Registrar sólo la simulación, no los rectángulos de botones o la memoria de dibujo.
  const signature=JSON.stringify([f.phase,f.clock,f.age,f.x,f.y,f.laserCD,f.rail,f.spin,f.flash,f.spawn,f.issued,f.down,f.metalKills,f.focus,f.result,f.stock,f.foes,f.bolts,f.sparks,f.lock,s.flightLog,s.rigSeen]);
  trace.push(signature);
  if(f.phase==='morph')snap('despliegue',f.age>2.51);
  else if(f.phase==='fly'){
   snap('sensor',f.foes.some(e=>e.x<350&&e.shot<.23&&e.shot>.10));
   snap('fuego',f.bolts.some(b=>b.k==='l'&&b.x>f.x+52)&&f.bolts.some(b=>b.k==='e'));
   snap('buscador',f.bolts.some(b=>b.k==='m'&&b.x>f.x+87));
   const e=f.sparks[f.sparks.length-1];if(f.down===1&&e){snap('nucleo',e.t>.055);snap('anillo',e.t>.24);snap('placas',e.t>.41);}
  }else if(f.phase==='result'){
   if(f.age>.24)snap('ultimo');if(f.age>1.05){snap('salvamento');break;}
  }
 }
 if(s.air?.result!=='won'||s.air.down!==3)throw Error('La misión no se despejó');
 return {seen,ticks:engineTicks+1,trace:trace.join('\n')};
}'''

def packshot(z,k):return Image.open(io.BytesIO(base64.b64decode(z[k]['png']))).convert('RGB')

def run(b,doc,lang):
    errors=[];q=Run(b,doc,'keys',errors,None,stable_origin=True);r=q.r
    q.p.set_viewport_size({'width':640,'height':336});r('g.resizeForViewport();steps(5)');q.p.wait_for_function("__modules['src/game/assets.js'].logoReady()",polling=20)
    point=json.loads((ROOT/'test/fixtures/alcaudon/contacto.json').read_text());r('([l,p])=>{g.setLanguage(l);g.startGame(p);steps(25)}',[lang,point]);q.ok("s.air.phase==='alert' && s.viaje.ticket.contact && !s.air.sim");assert r('[g.renderer.width,g.renderer.height,g.canvas.width,g.canvas.height]')==[400,210,800,420]
    before=r("[s.inventario.count('scrap'),s.inventario.count('iron'),s.inventario.count('copper')]");choose(q,'start');q.ok("s.air.phase==='morph'");res=r(RUN);stamp=hashlib.sha256(res.pop('trace').encode()).hexdigest();frames=res['seen'];expected={'despliegue','sensor','fuego','buscador','nucleo','anillo','placas','ultimo','salvamento'};assert set(frames)==expected,(expected-set(frames),list(frames))
    q.ok("s.air.rects.some(r=>r.key==='finish') && s.alcaudon.laser===17 && s.alcaudon.missiles===0 && s.air.metalKills===3");choose(q,'finish');q.wait('!s.air && !s.viaje');q.ok("s.cuerpo.id==='P5L0'");assert r("[s.inventario.count('scrap'),s.inventario.count('iron'),s.inventario.count('copper')]")==[v+3 for v in before]
    assert not errors,errors;q.ctx.close();return frames,res['ticks'],stamp


def raster(b,doc):
    q=Run(b,doc,'keys',[],None);imgs=q.r('''()=>{const art=__modules['src/game/interceptor_art.js'],fx=__modules['src/game/orbital_fx.js'];const take=fn=>{const cv=document.createElement('canvas');cv.width=128;cv.height=96;fn(cv.getContext('2d'));return cv.toDataURL().split(',')[1]};const z=[];for(const t of [0,.085,.26,.55,.849,.851])z.push(take(c=>fx.reactor(c,64,48,t)));for(let i=0;i<7;i++)z.push(take(c=>art.fragment(c,i,64,48,1,0)));for(const k of ['l','e','m'])z.push(take(c=>fx.bolt(c,{k,x:64,y:48,vx:100,vy:0},0)));return z;}''');q.ctx.close()
    ims=[Image.open(io.BytesIO(base64.b64decode(z))).convert('RGBA') for z in imgs];boxes=[im.getbbox() for im in ims];assert all(boxes[i] is not None and boxes[i][0]>=17 and boxes[i][2]<=113 and boxes[i][1]>=9 and boxes[i][3]<=87 for i in range(5));assert boxes[5] is None and len({im.tobytes() for im in ims[:5]})==5
    for im in ims[6:13]:
        box=im.getbbox();assert box;alpha=im.crop(box).getchannel('A');n=alpha.histogram()[0];assert n>0 and len(im.getcolors(20000))>=4
    assert len({im.getchannel('A').tobytes() for im in ims[-3:]})==3

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--shots',type=Path);ap.add_argument('--misma-arte',action='store_true',help='La base ya tiene el perfil A: exigir igualdad de fotogramas y simulación');a=ap.parse_args()
    if a.shots:a.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        d=Path(tmp);b=pw.chromium.launch()
        def unbox(x):
            f=d/x.stem/'index.html';f.parent.mkdir(exist_ok=True);f.with_name('webxdc.js').touch()
            with ZipFile(x) as z:f.write_bytes(z.read('index.html'))
            return f
        current=unbox(a.xdc);raster(b,current);print('Siete fragmentos nacarados con transparencia, tres siluetas de proyectil distintas; estallido local de 0,85 s, sin destello de pantalla.',flush=True)
        sk,n,digest=run(b,current,'es');eng,n2,d2=run(b,current,'en');assert n==n2 and digest==d2
        for lang,shots in [('es',sk),('en',eng)]:
            for key,v in shots.items():
                if a.shots:(a.shots/f'{key}-{lang}.png').write_bytes(base64.b64decode(v['png']))
        if a.base:
            old,num,prior=run(b,unbox(a.base),'es');assert prior==digest and num==n;assert all(old[k]['tick']==sk[k]['tick'] for k in sk)
            # Se inspeccionan las zonas de acción reales del XDC; el HUD no es una segunda interfaz de prueba.
            if a.misma_arte:
                assert all(packshot(old,k).tobytes()==packshot(sk,k).tobytes() for k in sk)
                print(f'Contra {a.base.name}: {n} pasos y nueve fotogramas idénticos; las ayudas de EVA no intervienen en los vuelos. SHA-256 {digest}.',flush=True)
            else:
                for k in ('despliegue','sensor','fuego','buscador','nucleo','anillo','placas','ultimo'):
                    oldpic,pic=packshot(old,k),packshot(sk,k);assert ImageChops.difference(oldpic,pic).getbbox(),k
                    if k not in ('despliegue','ultimo'):assert oldpic.crop((0,0,800,36)).tobytes()==pic.crop((0,0,800,36)).tobytes(),k
                print(f'Contra el XDC 0.52.7: misma secuencia de {n} pasos, mismos blancos, disparos, impacto, reservas y salvamento. SHA-256 de la traza: {digest}.',flush=True)
        print('Dos idiomas: AC-01 18/3 → 17/0; tres bajas, una entrega de 3 chatarras + 3 Fe + 3 Cu y llegada a Radeda-701 b. Sin red.',flush=True);b.close()
if __name__=='__main__':main()
