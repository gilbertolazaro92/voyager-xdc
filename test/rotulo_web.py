#!/usr/bin/env python3
"""Compara el título jugable con los tres fotogramas B congelados antes de integrar el logo. No inyecta arte en el juego. --base añade el cotejo con una base publicada de 0.28 o 0.29."""
import argparse
import base64
import hashlib
import io
import json
import tempfile
import tomllib
from pathlib import Path
from veterano import VETERAN
from edition_order import edition_order
from zipfile import ZipFile

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
MASTER = 'f3a605a09658791c3a30bbe662f724dbf8a84df3c531c27d88638504aa748555'
BASE_SHA = 'c727420d0ff032be8fbd80bc4f2a6fe50b87f184e3f43553cc0201fae1695933'
# SHA RGB de cada B del comparador del estudio (no del XDC candidato). Sólo se pone a cero
# la celda 5×7 lógica de la cifra que pasa de 8 a 9, nunca la franja inferior entera.
FRAMES = (
    ('01-escritorio', (1440,810), (36,111,729,282), (105,777,120,798), '96fcc6c86963204027995d24dfd9b5043da7ba242ede8c462f8917ed47f2cfb3'),
    ('02-movil', (844,390), (20,55,429,157), (57,372,66,384), '7b2a2840f9d4a9bcbdd43178326d3266d1e4e304fb79010902fdd84b28e6b81c'),
    ('03-movil-minimo', (480,255), (7,34,179,77), (42,241,50,252), 'e5f3917a94286998257d56a62c67eba3f50f1c132eac3771164cfb009037454f'),
)
BASE_29 = 'bac7d64fd2d5ce60c716366ff179f9cebe36b1a4b8dd9f633c0f03374a7dc7bb'
# En la .1 cambia además el último glifo. Huellas de los B originales de 0.28
# con esas DOS celdas 5×7 anuladas, calculadas antes de cotejar el parche.
PATCH = (
    ((141,777,156,798), '5069af590ef84e02ca34c773410379264f7ad5c502300e64cc70e5f011266c15'),
    ((76,372,85,384), 'e4da4ef641a6b23d540ed1e68b882ef2363e436dc753964a93380e47cd851450'),
    ((60,241,68,252), '03c3f05ef09e117e749fe4d3c2306ad12e093a27ee616f6186d82dac9dda2328'),
)
BASE_39 = '80b8cea9a2175ea518aeb4c9b5200ba289d8c741cc052c67a4b298742fad6a04'
BASE_40 = '432924a1bf29968840cb1231041dc2ad9327f132ecb1253e2b15d4c4483d4412'
BASE_38 = 'e8515b699a490eff809705fdb85a1ad839913e417dd98073d2af1cff729ba330'
BASE_371 = 'd4b5adc781d809a40d8b13314282dad13cf4bb0af9f7ff5483409400aba6f13f'
BASE_37 = 'bd604c9d31e24aeabcb73d05ee6c888637437c463c2c4350f636acbedda194d7'
BASE_36 = '51c759f1919730a975863b2d4be1d3e798d8b5a503ef5b0c2b550e70af2f8ca4'
BASE_311 = '76ddd39f51aced96fa7dabf691caa34ca5b4e1a6f5e7b515d5f8a6fb169695bd'
BASE_31 = 'dca3f7c9b07814e7918d00af26aef7e7e4a2a67e86e38ac1a2342bc29cdc7ad2'
BASE_30 = 'c35b731a8f8ad2bb7abd7134764dcd85493a9650219181defdccd92d34982e50'
BASE_291 = '8e07e64749664b7938d611d329a595ab15ccefe1866d81036f834c6d32cbed13'
# La decena de la versión también cambia en 0.30. Huellas de la .29.1 publicada (no del candidato).
TENS = (
    ((87,777,102,798),'5c0d57bb54d60ad79c46456acbd2805ef566a290cfadd051bf166c02b1e309c9'),
    ((48,372,56,384),'9b4e85a7b9696ff06758aa9fd4853a18654ec473d90717c74ac3b525eba8669a'),
    ((33,242,41,252),'64e047692777c0193d7a8812cc74b18f1cfee5defd56971678ada22fe7d7f5b3'),
)
CLOCK = """(()=>{let q=[],t=1000;window.requestAnimationFrame=f=>(q.push(f),q.length);window.steps=n=>{while(n-->0){t+=1000/60+.000001;const a=q;q=[];a.forEach(f=>f(t));}};let k=1347;Math.random=()=>{k=(Math.imul(k,1664525)+1013904223)>>>0;return k/4294967296;};})()"""

BASE_41 = '04af0af1899ae6889bdf52695253a5fb102ceccba78ad22f5fdb11046e56f613'

BASE_42 = 'ee8d373d1126892d1712c6e981cffea6c36f755082e7d46bf457e7853911854d'

BASE_43 = '6874b0ec9a70d18e854c5b3bdc97e1eb9b1b9ab9a8ec1a603452af7c88379525'

BASE_44 = 'dbbe794aeeca8a4940e53f1165f42d59ee7fa9b6f089aa7bc51744ea193ba493'

BASE_45 = '9ade33af1673f73bf0cfd4427b0830826fc3983a028a8287c4b4132205304dc8'

BASE_46 = 'bff90d8f8544227e595d83768cb84a4fd66ed1033e35f2751c10ad16b5c8786b'

ALCAUDON_PUBLICADO = {
    '362be6f8116ea02378bdd8438fc476db8bd5fad37dab9b500de2a9c092e96d01': '0.53.8',
    '1f32d6686a0ee41bd6d253b1f3bca941bd22a6ed734f6e6fa18d4e0c6c62207a': '0.53.7',
    'feed033b6c6dce27d61378a3f38542e0ed506a7ace38211e6f371f84257f9fad': '0.53.6',
    '363db998f6168dbae7db146a099d74211397f2edb31f96d3aac62b5f3c86186e': '0.53.5',
    'd3db572675654f895bfd9e1b0bc77d3c33d6cec156cd2a9ca8943b6032e8bcf7': '0.53.4',
    '4c1b0012f45004e77d6ce27ad226aae3c5eab4647310822f9aaec87e71f82d05': '0.53.3',
    '8af3185ad70c6932fb187341c0f25849aad2791371bfad3197abdd123b2ed9da': '0.53.2',
    '3e6b95635faa34fa06f52c2664748f0e93bf6233df43e27ff8be0f6a0a7df495': '0.53.1',
    '2dc2e23f0155739288f02edd2eb898a46216a46eed62ce40b1ee435b2e1b5118': '0.53.0',
    '3484a635061a878912aca27c7a40eaf204987e3ef64f057bae5844b62f5c27a6': '0.52.14',
    '6f7ba3980a53597544d900dbefe9fd98c80ac32ea2c13aca51d205402346cdaa': '0.52.13',
    '96f579931e6ce5a974d1afae2d24939b6ef740371c0e683db4a4a392474c94eb': '0.52.12',
    '6566aa8bd3f9f35ec826a44a812b573f63b7bdee08569a25791d51449330ec2b': '0.52.11',
    '1437eba606531d54f95deda14dde8a3c7c751e72ae666f9b9525eaca2ae8490e': '0.52.10',
    '9a203dea59165f996ac2311a8134af11189a07ec9d6d4318a87d8ea5fb7867d3': '0.52.9',
    'd5fd24d7e841cbf87021ad995a1e974f3976633e1054fb066e3b1cee9393e4ea': '0.52.7',
    '99e4bde2d2157d51f09646823126dffd76e99decaf10c1ed3c7d4fad7583d255': '0.52.6',
    'eefc0657a4da1cef10bae4de3b4e8048e0bb35fbbd8262787865a464f988b51b': '0.52.0',
    'b43bfc4ad347ceff18d3ab724d2b9b0258052f20b473684c7aa0b37d5575540b': '0.52.1',
    '5ffb56ed7b1559a284fb0d42bdbd7f4b18f4ed687093af821859de8c9ee4bbb6': '0.52.2',
    '8e71e5bd23a7c5b97fa1009aa3341bc3811a462bc573a9511fd8c2dc86d8f991': '0.52.3',
    'df79508ad622e5b113af5f417589fa5a102c1b04d1c7300c5a1a94ad243c867c': '0.52.4',
    '268063d75b67bce50dc43bf665b6e03f3abb3ebcf34d7a0275265703b3dafa13': '0.52.5',
}
BASE_514='f32bddb79f0061fea7c2544a1af183942931d552f9d0b1c2baf6d296187e907e'
BASE_513='fdeb18f35a892bbfa87b3b1640396833fa5b7bbf36da42d83ae3db914d16d270'
BASE_512='badd102051588004434906bcd9427dcf33572270a0cf69b87dfad9def9737920'
BASE_511='9cc2c0815c15f2d0c9f46e00593bdb9f39d74a3acbe02a4b65bbc4b99bd69b49'
BASE_510='8f84ac2463ea2e691c8f8c37b8d23b771401bd2e31c6ded4936145a67606d841'
BASE_501='547cec6e5fb835cd7fb9167a5a76c7d4a91e3d74869e8a5f8689941870b69f8e'
BASE_500='7c46bb64845b494a494f55854b12addf6ac29bbd8b65fd88643635d0d8652a12'
BASE_491='226541ae972f1b8a2caaf705b732b27c0f72308627ad6a6abf55690a71f3eea9'
BASE_490='3ae311156e91a3f800939e4582cf743aa210b77e189ae2796f659991ac23dbd0'
BASE_483 = '6d962f53ea92ea39c303443387c07427d7eeb9befb0c0e5c23d4992045cb4182'
BASE_482 = 'e8c513ed0cc20d84de2f0d0f39d66d6caf9ad26d55f2960d3d3036128a269c91'
BASE_481 = 'e92e608736f39fb66997adae0f30e5fa6de71f774d7de4695eb3122064c39dc8'
BASE_48 = '602a387340e3f3b3a34d7f4002b30c565b02c4a3a18a0f8a60da38978fd906a0'

BASE_47 = 'ff579f4cc8228bd6bb5596a6f3b9ca11a0494d9df17a0698801f82ce6c5008bc'

def sha(b):return hashlib.sha256(b).hexdigest()

def open_xdc(xdc, html):
    with ZipFile(xdc) as z:
        assert z.testzip() is None and sorted(z.namelist())==['icon.png','index.html','manifest.toml']
        html.write_bytes(z.read('index.html'))
        encoded=html.read_text().split('window.VOYAGER_ASSETS = ',1)[1].lstrip()
        assets=json.JSONDecoder().raw_decode(encoded)[0]
        return tomllib.loads(z.read('manifest.toml').decode())['version'], assets, z.read('icon.png')

def capture(browser, html, size, mobile, errors, ver, measured=None):
    w,h=size
    ctx=browser.new_context(offline=True, viewport={'width':w,'height':h}, is_mobile=mobile, has_touch=mobile, device_scale_factor=1)
    ctx.add_init_script(VETERAN+CLOCK)
    ctx.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None)
    p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.goto(html.as_uri())
    p.evaluate("mobile=>{const g=VOYAGER;g.touch.enabled=mobile;g.touchDetected=mobile;steps(6);g.title.index=0;g.fps=60;}",mobile)
    p.wait_for_function("__modules['src/game/assets.js'].logoReady()",polling=30)
    state=p.evaluate("""()=>{const g=VOYAGER,r=g.renderer,t=g.title; t.render(r);
      return [g.version,__modules['src/game/assets.js'].logoCanvas().naturalWidth,r.ctx.imageSmoothingEnabled,t.options().map(o=>o.id)];}""")
    new=edition_order(ver)>=(1,0,-1)
    if new: expected_ids=['play','crew','seed','lang','settings','controls','credits']
    elif edition_order(ver)>=(0,53,5): expected_ids=['play','seed','lang','settings','controls','changelog','credits']
    else: expected_ids=['new','load','seed','lang','settings' if edition_order(ver)>=(0,49,0) else 'quality','controls','changelog','credits']
    assert state==[ver,272,False,expected_ids]
    row=p.evaluate("""()=>{const g=VOYAGER,T=g.title,q=T.rects[4],b=g.canvas.getBoundingClientRect(),sx=b.width/g.renderer.width,sy=b.height/g.renderer.height;
      return [Math.floor(q.x*sx)-1,Math.floor(q.y*sy)-1,Math.ceil((q.x+q.w)*sx)+1,Math.ceil((q.y+q.h)*sy)+1]}""")
    # Sólo los glifos de la etiqueta anterior y el extremo móvil del filete, no toda la columna.
    cap=p.evaluate("""()=>{const g=VOYAGER,r=g.renderer,F=g.title.layout,W=F.left-2,lx=F.m+1,y=r.height<196?10:Math.max(13,Math.round(r.height*.083)),b=g.canvas.getBoundingClientRect(),sx=b.width/r.width,sy=b.height/r.height,A=__modules['src/game/assets.js'];
      const title=W>=153?'BITÁCORA DE VUELO':'BITÁCORA';return [Math.floor((lx+7)*sx)-1,Math.floor((y-((g.version.startsWith('0.53.')||g.version==='0.54.0')?5:1))*sy)-1,Math.ceil((lx+Math.max(A.textWidth(title),A.textWidth('Vestigios'),(g.version.startsWith('0.53.')||g.version==='0.54.0') ? Math.min(W-9,A.textWidth('Una canción de hielo y fuego')) : 0)+13)*sx)+1,Math.ceil((y+((g.version.startsWith('0.53.')||g.version==='0.54.0')?12:8))*sy)+1]}""")
    if ver in ('0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0'):assert p.locator('#titleActions').get_attribute('aria-description')==('Mundos violentos' if ver=='0.54.0' else 'Una canción de hielo y fuego' if ver.startswith('0.53.') else 'Alcaudón' if ver.startswith('0.52.') else 'Vestigios')
    cab=p.evaluate("""()=>{const g=VOYAGER,r=g.renderer,b=g.canvas.getBoundingClientRect(),sx=b.width/r.width,sy=b.height/r.height,T=__modules['src/game/flight_console.js'];const a=g.title.layout.cab,c=T.consoleLayout(r.width,r.height,8).cab;return [Math.floor(Math.min(a.x,c.x)*sx)-1,Math.floor(Math.min(a.y,c.y)*sy)-1,Math.ceil(Math.max(a.x+a.w,c.x+c.w)*sx)+1,Math.ceil(Math.max(a.y+a.h,c.y+c.h)*sy)+1]}""")
    if measured is not None:
        measured.extend(p.evaluate("""()=>{const g=VOYAGER,r=g.renderer,F=g.title.layout,m=F.m,lx=m+1,a=F.left-2,lh=r.height<196?10:Math.max(13,Math.round(r.height*.083)),b=g.canvas.getBoundingClientRect(),sx=b.width/r.width,sy=b.height/r.height,A=__modules['src/game/assets.js'];
        const box=(x,y,w,h,bleed=0)=>[Math.floor(x*sx)-bleed,Math.floor(y*sy)-bleed,Math.ceil((x+w)*sx)+bleed,Math.ceil((y+h)*sy)+bleed];
        const lw=Math.min(272,a),cab=F.cab;return [box(lx+Math.floor((a-lw)/2),lh+(r.height<196?19:21),lw,Math.round(lw*67/272)),box(lx,lh-8,a,25,1),box(cab.x,cab.y,cab.w,cab.h,1),box(m,r.height-F.foot,A.textWidth((g.version.startsWith('pre-')?'':'V')+g.version)+1,F.foot,1)];}"""))
    raw=p.locator('#game').screenshot();ctx.close();return raw,Image.open(io.BytesIO(raw)).convert('RGB'),tuple(row),tuple(cap),tuple(cab)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');ap.add_argument('--base',type=Path);ap.add_argument('--shots',type=Path);args=ap.parse_args()
    if args.shots:args.shots.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        d=Path(tmp);(d/'webxdc.js').write_text('/* puente opcional del anfitrión */');new=d/'nuevo.html';old=d/'base.html'
        ver,assets,icon=open_xdc(args.xdc,new);encoded=base64.b64decode(assets['logo'].split(',',1)[1]);master=(ROOT/'assets/logo.png').read_bytes()
        if ver.startswith('pre-'):
            assert edition_order(ver)>=(1,0,-1) and sha(master)==MASTER and assets['logoSize']==[272,67]
            original=Image.open(io.BytesIO(master)).convert('RGBA');inside=Image.open(io.BytesIO(encoded)).convert('RGBA')
            assert original.size==inside.size==(272,67) and original.tobytes()==inside.tobytes()
            assert icon==(ROOT/'icon.png').read_bytes()
            if args.base:
                prior,previous,previcon=open_xdc(args.base,old)
                assert edition_order(prior)<edition_order(ver) and previous==assets and previcon==icon
            errors=[];b=pw.chromium.launch()
            for i,(name,size,logo,_,_) in enumerate(FRAMES):
                here=[];data,im,*_=capture(b,new,size,i!=0,errors,ver,here);assert im.size==size
                if args.base:
                    oldboxes=[];_,previous_frame,*_=capture(b,old,size,i!=0,errors,prior,oldboxes)
                    assert here[0]==oldboxes[0] and im.crop(here[0]).tobytes()==previous_frame.crop(oldboxes[0]).tobytes()
                    diff=ImageChops.difference(im,previous_frame)
                    for box in here[1:]+oldboxes[1:]:diff.paste((0,0,0),box)
                    assert not diff.getbbox(),(name,diff.getbbox())
                if args.shots:(args.shots/(name+'.png')).write_bytes(data)
                print(name,size,'· maestro 272×67, seis acciones y encuadre del rótulo sin cambios.',flush=True)
            b.close();assert not errors,errors;return
        assert ver in ('0.29.0','0.29.1','0.30.0','0.31.0','0.31.1','0.36.1','0.36.2','0.37.0','0.37.1','0.38.0','0.39.0','0.40.0','0.41.0','0.42.0','0.43.0','0.44.0','0.45.0','0.46.0','0.47.0','0.48.0','0.48.1','0.48.2','0.48.3','0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0',*(f'1.6.{n}' for n in range(0,8)),*(f'0.{n}.0' for n in range(32,37))) and sha(master)==MASTER and assets['logoSize']==[272,67]
        # Dos PNG pueden comprimirse distinto entre versiones de Pillow; se cotejan los cuatro canales.
        embedded=Image.open(io.BytesIO(encoded)).convert('RGBA');source=Image.open(io.BytesIO(master)).convert('RGBA')
        assert embedded.size==source.size==(272,67) and embedded.tobytes()==source.tobytes()
        if args.base:
            bh=sha(args.base.read_bytes());assert bh in (BASE_SHA,BASE_29,BASE_291,BASE_30,BASE_31,BASE_311,BASE_36,BASE_37,BASE_371,BASE_38,BASE_39,BASE_40,BASE_41,BASE_42,BASE_43,BASE_44,BASE_45,BASE_46,BASE_47,BASE_48,BASE_481,BASE_482,BASE_483,BASE_490,BASE_491,BASE_500,BASE_501,BASE_510,BASE_511,BASE_512,BASE_513,BASE_514,*ALCAUDON_PUBLICADO),'El A/B requiere una base publicada.'
            prior,art,previcon=open_xdc(args.base,old);assert prior=={BASE_SHA:'0.28.0',BASE_29:'0.29.0',BASE_291:'0.29.1',BASE_30:'0.30.0',BASE_31:'0.31.0',BASE_311:'0.31.1',BASE_36:'0.36.0',BASE_37:'0.37.0',BASE_371:'0.37.1',BASE_38:'0.38.0',BASE_39:'0.39.0',BASE_40:'0.40.0',BASE_41:'0.41.0',BASE_42:'0.42.0',BASE_43:'0.43.0',BASE_44:'0.44.0',BASE_45:'0.45.0',BASE_46:'0.46.0',BASE_47:'0.47.0',BASE_48:'0.48.0',BASE_481:'0.48.1',BASE_482:'0.48.2',BASE_483:'0.48.3',BASE_490:'0.49.0',BASE_491:'0.49.1',BASE_500:'0.50.0',BASE_501:'0.50.1',BASE_510:'0.51.0',BASE_511:'0.51.1',BASE_512:'0.51.2',BASE_513:'0.51.3',BASE_514:'0.51.4',**ALCAUDON_PUBLICADO}[bh] and icon==previcon
            assert set(assets)==set(art) and [k for k in art if art[k]!=assets[k]]==(['logo'] if prior=='0.28.0' else [])
        errors=[];browser=pw.chromium.launch()
        for i,(name,size,logo,digit,expected) in enumerate(FRAMES):
            raw,im,row,cap,cab=capture(browser,new,size,i!=0,errors,ver);assert im.size==size
            masked=im.copy();masked.paste((0,0,0),digit)
            patch,golden=PATCH[i]
            # Con dos cifras de parche cambia una celda tipográfica más, no el resto del pie.
            if max(len(ver.split('.')[-1]),len(prior.split('.')[-1]) if args.base else 0)>1:
                patch=(patch[0],patch[1],patch[2]+(18,10,9)[i],patch[3])
            if ver in ('0.29.1','0.30.0','0.31.0','0.31.1','0.36.1','0.36.2','0.37.0','0.37.1','0.38.0','0.39.0','0.40.0','0.41.0','0.42.0','0.43.0','0.44.0','0.45.0','0.46.0','0.47.0','0.48.0','0.48.1','0.48.2','0.48.3','0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0',*(f'1.6.{n}' for n in range(0,8)),*(f'0.{n}.0' for n in range(32,37))):masked.paste((0,0,0),patch);expected=golden
            tens,stamp=TENS[i]
            if ver in ('0.30.0','0.31.0','0.31.1','0.36.1','0.36.2','0.37.0','0.37.1','0.38.0','0.39.0','0.40.0','0.41.0','0.42.0','0.43.0','0.44.0','0.45.0','0.46.0','0.47.0','0.48.0','0.48.1','0.48.2','0.48.3','0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0',*(f'1.6.{n}' for n in range(0,8)),*(f'0.{n}.0' for n in range(32,37))):masked.paste((0,0,0),tens);expected=stamp
            if ver in ('0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0'):
                # Cambio de menú autorizado: una sola tecla, en el antiguo lugar de «Calidad».
                ref=Image.open(ROOT/'test/fixtures/capturas/rotulo'/(name+'.png')).convert('RGB')
                for rect in (digit,patch,tens,row):ref.paste((0,0,0),rect)
                if ver in ('0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0'):masked.paste((0,0,0),cap);ref.paste((0,0,0),cap)
                masked.paste((0,0,0),row)
                if tuple(map(int,ver.split('.')))>=(0,53,5):masked.paste((0,0,0),cab);ref.paste((0,0,0),cab)
                expected=sha(ref.tobytes())
            assert sha(masked.tobytes())==expected, f'{name}: el menú no reproduce B del estudio'
            if args.base:
                _,prev,_,_,_=capture(browser,old,size,i!=0,errors,prior);diff=ImageChops.difference(im,prev)
                boxes=([logo] if prior=='0.28.0' else [])+[r for k,r in [(2,tens),(3,digit),(5,patch)] if (prior[k:]!=ver[k:] if k==5 else prior[k]!=ver[k])]
                if ver in ('0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0') and prior not in ('0.49.0','0.49.1','0.50.0','0.50.1','0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0'):boxes.append(row)
                if ver.startswith(('0.52.','0.53.','0.54.')) and ver.split('.')[:2]!=prior.split('.')[:2]:boxes.append(cap)
                elif ver in ('0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0') and prior not in ('0.51.0','0.51.1','0.51.2','0.51.3','0.51.4','0.52.0','0.52.1','0.52.2','0.52.3','0.52.4','0.52.5','0.52.6','0.52.7','0.52.8','0.52.9','0.52.10','0.52.11','0.52.12','0.52.13','0.52.14','0.53.0','0.53.1','0.53.2','0.53.3','0.53.4','0.53.5','0.53.6','0.53.7','0.53.8','0.54.0'):boxes.append(cap)
                if ver=='0.53.5' and prior=='0.53.4':boxes.append(cab) # Sólo cambia la consola derecha y la cifra de versión.
                for box in boxes:
                    assert diff.crop(box).getbbox();diff.paste((0,0,0),box)
                assert not diff.getbbox(),f'{name}: cambió algo fuera del rótulo y la cifra'
            if args.shots:(args.shots/(name+'.png')).write_bytes(raw)
            print(f'{name} {size[0]}×{size[1]}: rótulo y portada sin diferencias fuera de los cambios autorizados.',flush=True)
        assert not errors,errors
        print('Maestro B íntegro, Chromium',browser.version,'sin red ni excepciones JS.' + (f' Icono idéntico a {prior} y ninguna diferencia imprevista en el menú.' if args.base else ''));browser.close()

if __name__=='__main__':main()
