#!/usr/bin/env python3
"""Del menú a la puerta de ORBE. --base escribe una ranura con el XDC anterior y vuelve a abrirla en la misma URL. Las comparaciones de píxeles usan el dibujante del juego; las fotos son de la partida, no de esas probetas."""
import argparse
import base64
import io
import json
import tempfile
import tomllib
from edition_order import edition_order
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from astillero_web import Run, INIT, ROOT
from puestos_web import lift

DOOR = "s.yard.cell.doors.find(d=>d.to==='A-01').x"
MARK = "[s.cuerpo.id,s.cuerpo.seed,s.yard.cell,s.yard.stage,s.yard.eva.x,s.yard.eva.facing,[...s.yard.seen],s.ship.fuel,s.player.health,s.player.shield,s.inventario.toJSON(),s.bodega.toJSON(),s.sia.save()]"
# Galerías de la partida y otra con el techo más bajo y al menos tres salas. Una
# proyección a 1:1 evita confundir reescalados del navegador con cambios de arte.
DECKS = """lang=>{const mod=n=>__modules['src/game/'+n+'.js'];g.i18n.setLanguage(lang);
const actual=s.sistema.yard,defs=[actual];for(let seed=1;seed<4096;seed++){const def=mod('yard_plan').makeYard(seed);if(def.nodes.A.height===91&&def.wings.A.length>=3){defs.push(def);break;}}
if(defs.length!==2)throw Error('Falta el segundo plano de prueba');
return defs.flatMap(def=>Object.values(def.nodes).map(n=>{const y=new (mod('yard_visit').YardVisit)(def,null,s.inventario,s.bodega,[]);
y.go('walk');y.node=n.id;y.clock=1.5;y.eva.x=n.width/2;const w=n.width+32,h=222,a=mod('assets').makeCanvas(w,h);
mod('yard_decks').deckScene(a.getContext('2d'),w,h,y,g.i18n,1);
const pos=n.type==='wing'?n.doors.find(d=>d.to===n.id+'-01').x:n.id==='B-01'?n.anchors.find(a=>a.kind==='fixture-01').x:null;
return [def.seed+'/'+n.id,pos,a.toDataURL().split(',')[1]];}));}"""


def unpack(xdc, html):
    with ZipFile(xdc) as z:
        assert z.testzip() is None
        html.write_bytes(z.read('index.html'))
        return tomllib.loads(z.read('manifest.toml').decode())['version']


def quay(q):
    q.r("g.state.seed=123456789;g.i18n.setLanguage('es')")
    q.key('Enter'); q.wait('s.ship?.free'); lift(q); q.travel('S0')
    q.act('A'); q.wait("s.yard.stage==='berth'"); q.act('B'); q.wait('s.yard.walk')
    q.door('H0'); q.door('A'); q.advance(DOOR + '+32')
    q.ok("s.yard.node==='A' && !s.yard.near()")


def decks(q, lang):
    return {key: (x, Image.open(io.BytesIO(base64.b64decode(png))).convert('RGB'))
            for key, x, png in q.r(DECKS, lang)}


def glyphs(img, cx, top, word, font, scale, ink):
    # Comparamos también los huecos entre trazos: una barra o una mancha de color no pasa.
    width = (6 * len(word) - 1) * scale
    left = cx - width // 2
    for y in range(7 * scale):
        for x in range(width):
            i, col = divmod(x // scale, 6)
            want = col < 5 and font[word[i]][y // scale][col] == '#'
            assert (img.getpixel((left + x, top + y)) == ink) == want, (word, x, y)


def check_decks(q, base, base_version):
    font = q.r('VOYAGER_ASSETS.font'); count = 0
    en = decks(q, 'en')
    for lang in ('es','en'):
        imgs = decks(q,lang) if lang=='es' else en
        if base: assert imgs.keys() == base[lang].keys()
        for key,(x,img) in imgs.items():
            count += 1
            room = key.partition('/')[2]
            if room in ('A','B'):
                cx = x + 16
                if room == 'A':
                    glyphs(img,cx,92,'TIENDA' if lang=='es' else 'SHOP',font,1,(255,226,168))
                    left,right=cx-20,cx+21
                else:
                    name='TALLER EVA' if lang=='es' else 'EVA LAB'
                    widths=[4 if k in 'EL ' else 5 for k in name];size=sum(widths)+len(name)-1
                    for row in range(7):
                        line='.'.join(('.'*4 if ch==' ' else ''.join(font[ch][row][j] for j in [0,1,2,4]) if ch in 'EL' else font[ch][row]) for ch in name)
                        assert len(line)==size
                        for k,bit in enumerate(line):
                            assert (img.getpixel((cx-size//2+k,92+row))==(255,226,168))==(bit=='#'),(name,row,k)
                    left,right=cx-29,cx+29
                # Las hojas, ventanas, demás códigos y cerchas no participan en el cambio de idioma.
                if lang=='es':
                    delta=ImageChops.difference(img,en[key][1]);assert delta.getbbox(), key
                    delta.paste((0,0,0),(left,90,right,101)); assert not delta.getbbox(),key
            if base:
                old_x,old=base[lang][key];assert old_x==x and old.size==img.size
                diff=ImageChops.difference(old,img)
                if room=='A' and base_version<(0,36,2):
                    assert diff.getbbox(),key;diff.paste((0,0,0),(cx-42,70,cx+42,101))
                if room=='B' and base_version<(0,37,0):
                    assert diff.getbbox(),key;diff.paste((0,0,0),(cx-29,82,cx+29,101))
                if room=='B-01' and base_version<(0,37,0):
                    assert diff.getbbox(),key;diff.paste((0,0,0),(x+16-29,158-42,x+16+29,159))
                assert not diff.getbbox(),f'{key}: cambió arte fuera de las placas o del banco'
    print(f'{count} vistas de cubierta ES/EN: leídas las dos placas a 1×.'
          + (' Sin cambios fuera del banco y las placas.' if base else ''),flush=True)


# Se localiza la placa en la vista de mundo por diferencia de idiomas: en un pasillo
# no hay ningún otro elemento del escenario que cambie. Ese rectángulo, con el marco,
# ha de ser idéntico al que se ve tras dibujar el HUD y los botones táctiles reales.
VISIBLE=r'''()=>{
const {PixelRenderer}=__modules['src/core/renderer.js'],R=g.renderer, lang=g.i18n.language;
const draw=l=>{g.i18n.language=l;const p=new PixelRenderer(document.createElement('canvas'),R.width,R.height,R.resolutionScale);
const c=p.beginWorld(s.escalaMundo());s.renderScene(c,p.worldW,p.worldH);p.endWorld();return p.ctx.getImageData(0,0,p.canvas.width,p.canvas.height).data;};
const a=draw(lang),b=draw(lang==='en'?'es':'en');g.i18n.language=lang;
const w=R.canvas.width,h=R.canvas.height,v=R.ctx.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,d=-1;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=4*(w*y+x);if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]){l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);d=Math.max(y,d);}}
if(r-l<18||d-t<4||l<=1||r>=w-2||t<2||d>=h-2)throw Error('No se ve toda la placa: '+[l,t,r,d]);
for(let y=t-1;y<=d+1;y++)for(let x=l-1;x<=r+1;x++)for(let k=0;k<3;k++){let i=4*(w*y+x)+k;if(a[i]!==v[i])throw Error('El HUD tapó la placa '+s.yard.node+' / '+lang+' en '+[x,y]);}
return [l,t,r,d];}'''

def small_views(q):
    room=q.r('s.yard.node');assert room in ('A','B');q.advance(f"s.yard.cell.doors.find(d=>d.to==='{room}-01').x-9");q.wait('!s.hud.toasts.length');
    for w,h in [(480,255),(667,297)]:
        q.p.set_viewport_size({'width':w,'height':h});q.r('g.resizeForViewport();steps(5)');q.ok(f'innerWidth==={w} && innerHeight==={h}');
        for lang in ('es','en'):
            q.r('l=>g.i18n.setLanguage(l)',lang);q.tick(3);q.r(VISIBLE)
            if w==480:q.photo('placa-'+room+'-min-'+lang)
    print(f'{room}: placa íntegra debajo del HUD; sin píxeles tapados a 480 × 255 y 667 × 297, ES/EN.',flush=True)


def visit_orbe(q):
    q.door('A-01'); q.advance("s.yard.cell.anchors.find(a=>a.kind==='fixture-01').x-17")
    q.act('B'); q.ok("s.supplyModal?.kind==='shop'")
    if q.mode == 'touch': q.hit("s.supplyModal.rects.find(q=>q.key==='back')")
    else: q.key('Escape')
    q.ok('!s.supplyModal'); q.door('A')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--xdc', type=Path, default=ROOT/'voyager.xdc')
    ap.add_argument('--base', type=Path); ap.add_argument('--shots', type=Path)
    ap.add_argument('--checkpoint', type=Path, help='Exportar el umbral de la partida para la vista de navegador; no modifica el XDC.')
    a = ap.parse_args()
    if a.shots: a.shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        path = Path(tmp)/'index.html'; (path.parent/'webxdc.js').write_text('/* offline */')
        first = unpack(a.base or a.xdc, path); errors = []; base = None
        b = pw.chromium.launch(); q = Run(b, path, 'keys', errors, a.shots)
        quay(q); q.key('Escape'); q.hit("s.pauseRects[s.pauseOptions().findIndex(o=>o.id==='save')]"); q.hit('s.slotRects[1]')
        stored = q.r('g.saves.get(1)'); assert stored['version'] == first and stored['yard']['node'] == 'A' and stored['thumb']
        q.r('g.startGame(g.saves.get(1))'); before = q.r(MARK)
        if a.base: base = {lang: decks(q, lang) for lang in ('es','en')}
        version = unpack(a.xdc, path); q.p.goto('about:blank'); q.p.goto(path.as_uri()); q.r(INIT)
        q.ok(f"g.version==='{version}'"); assert q.r('g.saves.get(1)') == stored
        q.hit("g.title.rects[g.title.options().findIndex(o=>o.id==='continue')]")
        assert before == q.r(MARK)
        check_decks(q, base, edition_order(first))
        q.wait('!s.hud.toasts.length')  # Dejar pasar el aviso de carga antes de fotografiar la galería.
        for lang, filename in [('es','01-tienda'),('en','02-shop')]:
            q.r('l=>g.i18n.setLanguage(l)',lang); q.tick(3); q.photo(filename)
        q.r("g.i18n.setLanguage('es')"); corridor = q.r('s.captureState()')
        q.advance(DOOR + '+7'); q.ok("s.yard.near()?.to==='A-01'")
        if a.checkpoint: a.checkpoint.write_text(json.dumps(q.r('s.captureState()'),separators=(',',':')))
        visit_orbe(q); q.ok("g.saves.get(0)===null && g.saves.get(2)===null"); assert q.r('g.saves.get(1)') == stored
        print(f'Chromium {b.version}: {first} → {version}. Continuar en el ala A: misma sala, puertas, posición, inventario y combustible. Entrada y salida de ORBE sin tocar las ranuras.',flush=True)
        q.ctx.close(); b.close()
        b = pw.webkit.launch(); q = Run(b, path, 'touch', errors, a.shots)
        q.r("o=>{g.i18n.setLanguage('es');g.startGame(o);steps(6)}", corridor)
        q.ok('innerWidth===667 && innerHeight===297'); q.advance(DOOR + '+39')
        q.wait('g.touchDetected && !s.hud.toasts.length'); q.photo('03-tienda-movil'); small_views(q); visit_orbe(q); q.door('H0'); q.door('B'); small_views(q)
        q.ok('!g.saves.hasAny()'); print(f'WebKit {b.version}: umbral, entrada, tambor y vuelta con tacto emulado en 667 × 297.',flush=True)
        q.ctx.close(); b.close(); assert not errors,errors
        print('Sin red ni excepciones JavaScript.',flush=True)

if __name__ == '__main__': main()
