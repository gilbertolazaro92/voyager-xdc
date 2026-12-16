#!/usr/bin/env python3
"""Arte de producción en el XDC extraído sin red. La escena de comparación usa el encuadre aprobado."""
import argparse,base64,io,json,tempfile,hashlib
from pathlib import Path
from zipfile import ZipFile
from PIL import Image,ImageChops
from galeria_web import galeria,support_and_quality,crecimiento,junta
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];cli=argparse.ArgumentParser();cli.add_argument('--xdc',type=Path,default=ROOT/'voyager.xdc');cli.add_argument('--shots',type=Path);cli.add_argument('--base',type=Path);args=cli.parse_args()
CLOCK='''(()=>{let queue=[],time=1000;window.requestAnimationFrame=f=>(queue.push(f),queue.length);window.steps=n=>{while(n-->0){time+=1000/60+.000001;let q=queue;queue=[];q.forEach(f=>f(time));}};let x=3709;Math.random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};})();'''
INIT='''()=>{window.g=VOYAGER;window.s=g.play;steps(3);g.state.seed=123456789;g.state.planetType='normal';g.startGame();g.i18n.setLanguage('es');s.cargarCuerpo(s.sistema.bodies.find(b=>b.kind!=='luna'&&b.type==='garden'),false);steps(90);s.hora=10+52/60;s.hud.toasts.length=0;
    // Reencuadre fotográfico idéntico; ni se coloca un árbol ni se aparta a los actores.
    s.cam.x=Math.round(s.cam.x)-25;s.cam.y=Math.round(s.cam.y)-10;s.horizonY=null;s.updateHorizon(1,g.renderer.worldW);
    const target={tx:Math.floor((s.player.x-22)/16),ty:0};target.ty=s.planet.heightMap[target.tx];
    const m=g.controls.mouse;m.x=(target.tx+.5)*16-s.cam.x;m.y=(target.ty+.55)*16-s.cam.y;
    s.updateTool(g.controls,0,s.player);
    window.stateFrame=()=>({sistema:s.sistema.seed,cuerpo:s.cuerpo.id,planeta:s.cuerpo.name,semilla:s.planet.seed,hora:s.hora,time:s.time,cam:s.cam,zoom:g.zoom,ancho:g.renderer.worldW,alto:g.renderer.worldH,ship:[s.ship.x,s.ship.y,s.ship.phase],eva:[s.player.x,s.player.y,s.player.facing],bioma:s.planet.biomeAt(s.player.x),tiempo:s.clima.time,target:s.rayo&&[s.rayo.tx,s.rayo.ty,s.rayo.item,s.rayo.cerca],horiz:s.horizonY,trees:s.planet.trees.filter(t=>Math.abs(t.x-s.cam.x-240)<300).map(t=>[t.x-s.cam.x,t.y-s.cam.y,t.kind,t.alto,t.variante]),tile:s.planet.tileAt(target.tx,target.ty),terrain:Array.from(s.planet.heightMap).join(',')});
}'''
DRAW='''()=>{const a=document.createElement('canvas'),r=g.renderer;a.width=r.worldW;a.height=r.worldH;const ctx=a.getContext('2d',{alpha:false});ctx.imageSmoothingEnabled=false;s.renderScene(ctx,a.width,a.height);return a.toDataURL('image/png').split(',').pop();}'''
# Render de la misma capa de actores sobre alfa para poder contrastar TODOS sus píxeles opacos.
ACTORS='''()=>{const a=document.createElement('canvas');a.width=g.renderer.worldW;a.height=g.renderer.worldH;const c=a.getContext('2d');c.imageSmoothingEnabled=false;s.ship.render(c,s.cam.x,s.cam.y);const gr=s.player.render(c,s.cam.x,s.cam.y,s.swing);if(gr)__modules['src/game/tool.js'].drawTool(c,gr,s.player.facing,s.swing,s.time);return a.toDataURL().split(',').pop();}'''

# Al comparar un XDC anterior a 0.27 sólo se permite cambiar la silueta de la herramienta.
SUIT=ACTORS.replace("if(gr)__modules['src/game/tool.js'].drawTool(c,gr,s.player.facing,s.swing,s.time);","")
TOOLMASK=ACTORS.replace('s.ship.render(c,s.cam.x,s.cam.y);const gr=s.player.render(c,s.cam.x,s.cam.y,s.swing);', "const gr=__modules['src/game/eva_model.js'].SpriteEVA.grip(s.player.screenX(s.cam.x),s.player.y-s.cam.y,s.player.pose(s.swing));")

if args.shots:args.shots.mkdir(parents=True,exist_ok=True)
def data(pg,expr):return base64.b64decode(pg.evaluate(expr))
def shot(pg,name):
 if args.shots:
  im=Image.open(io.BytesIO(data(pg,DRAW))).convert('RGB');im.resize((im.width*2,im.height*2),Image.Resampling.NEAREST).save(args.shots/(name+'.png'),optimize=True)

def checks(pg):
 print('Tinta y memoria:',pg.evaluate("""()=>{const art=s.view.groundArt,p=s.planet;let source=p.tiles.slice();
 s.view.drawTerrain(g.renderer.ctx,s.cam.x,s.cam.y);const n=art.builds;s.view.drawTerrain(g.renderer.ctx,s.cam.x+.1,s.cam.y);if(art.builds!==n)throw Error('Repintado inmóvil');if(source.some((v,i)=>v!==p.tiles[i]))throw Error('El dibujo escribe geometría');
 const tx=0,ty=p.heightMap[tx],cy=Math.floor(ty/4);const left=art.page(art.cols-1,cy),right=art.page(0,cy),near=art.page(3,cy);
 const pix=(x,y,loc)=>{const a=art.page(x,cy);return a?Array.from(a.getContext('2d').getImageData(loc,y%64,1,1).data):[0,0,0,0]};const before=pix(0,ty*16+8,8);if(before[3]!==255)throw Error('Casilla invisible');p.mine(tx,ty);const after=pix(0,ty*16+8,8);if(after[3]!==0||art.page(art.cols-1,cy)===left||art.page(3,cy)!==near)throw Error('Invalidación en costura');if(!p.rotos.has(ty*p.widthTiles))throw Error('Corte sin persistencia');
 return {estables:n,alEditar:art.builds,limite:256};}"""))

def flora(pg):
 print('Herbario:',pg.evaluate("""()=>{const lib=__modules['src/game/land_flora.js'],pick=__modules['src/game/vegetation.js'].treeAtPoint;
 const t=s.planet.trees.find(t=>t.kind==='roble' && s.planet.biomeAt(t.x)==='PRAIRIE');s.player.putOnSurface(t.x);steps(160);window.oak=t;let sh=lib.plantShape(t,'PRAIRIE'),f=lib.plantShape(t,'TEMPLATE');if(f.H<=sh.H)throw Error('No varía el porte');let hit=0,miss=0,pos=null;
 for(let x=2;x<sh.W-2;x++)for(let y=2;y<sh.H-2;y++){const dx=x-sh.x0,dy=y-sh.y0,ac=lib.botanicalHit(sh,dx,dy);if(ac){hit++;if(!pos && Math.abs(dx)<1 && dy< -4 && dy> -11 && lib.botanicalHit(sh,dx-1,dy)&&lib.botanicalHit(sh,dx+1,dy))pos=[t.x+dx,t.y+dy];}else miss++;if((pick(s.planet,t.x+dx,t.y+dy)===t)!==ac && !pick(s.planet,t.x+dx,t.y+dy))throw Error('Desacuerdo de máscara');}
 if(hit<250||miss<250||!pos)throw Error('Silueta sin huecos o tronco');window.barkPoint=pos;const kinds=['roble','abeto','cactus'];for(let kind of kinds){const sz=[0,1,2].map(fase=>lib.plantShape({...t,kind,fase},'PRAIRIE'));if(!(sz[0].H<sz[1].H&&sz[1].H<sz[2].H)||new Set(sz.map(v=>v.m.img)).size!==3)throw Error('Fases repetidas');}return {hojas:hit,aire:miss};}"""));
 pos=pg.evaluate('()=>{let r=g.canvas.getBoundingClientRect();return [((barkPoint[0]-s.cam.x+s.planet.width)%s.planet.width)*r.width/g.renderer.worldW,(barkPoint[1]-s.cam.y)*r.height/g.renderer.worldH]}');pg.mouse.move(*pos);pg.evaluate('steps(2)');assert pg.evaluate('s.rayo?.ser===oak && s.rayo.cerca');pg.mouse.down();pg.evaluate('steps(43)');pg.mouse.up();pg.evaluate('steps(2)');assert pg.evaluate('oak.talado && s.inventario.count("wood")>0');print('Tala con el ratón sobre madera visible: OK')
 pg.evaluate('s.cargarCuerpo(s.cuerpo,false)') # las fotos no heredan la excavación de la costura
 for biome in ['TEMPLATE','TUNDRA','DESERT']:
  pg.evaluate("k=>{let t=s.planet.trees.find(n=>s.planet.biomeAt(n.x)===k&&!n.talado);if(!t)throw Error(k);s.player.putOnSurface(t.x+32);s.cam.x=t.x-110;s.cam.y=t.y-158;s.horizonY=null;s.updateHorizon(1,g.renderer.worldW);s.hora=10.87;}",biome);shot(pg,biome.lower())

def horizon(pg):
 print('Horizontes:',pg.evaluate("""()=>{const v=s.view.panorama,p=s.planet,W=480,H=270,canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});const base=canvas(),c=base.getContext('2d'),f=__modules['src/game/land_horizon.js'].vistaFamily;
 const paint=(cx,bi,alt=0)=>{c.clearRect(0,0,W,H);v.draw(c,cx,146,alt,bi,W,H,3);return base.toDataURL()};const array=['PRAIRIE','TEMPLATE','TUNDRA','DESERT','HOT_WASTE','ICE_WASTE','REGOLITH'];let rendered=array.map(k=>paint(154,k));if(new Set(rendered).size!==7)throw Error('Paisajes duplicados');let first=paint(93,'PRAIRIE');if(first!==paint(93+p.width,'PRAIRIE'))throw Error('Salto en el horizonte');
 const count=v.layersBuilt;paint(94,'PRAIRIE');if(v.layersBuilt!==count)throw Error('Se recalcula un cinturón al andar');
 if(f('ICE_WASTE',true,'frozen')===f('ICE_WASTE',false,'frozen')||f('PRAIRIE',true,'regolith')==='meadow')throw Error('Arboleda en luna');if(paint(42,'DESERT',1600)!==canvas().toDataURL())throw Error('Mesas en órbita');return {familias:array.length,vueltas:1};}"""));
 pg.evaluate("s.cargarCuerpo(s.sistema.porId[s.sistema.seleneId],false);steps(12);s.hora=17.6;s.hud.toasts.length=0");shot(pg,'luna')

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 d=Path(tmp);b=pw.chromium.launch();errs=[];net=[];ctx=b.new_context(offline=True,viewport={'width':1440,'height':810});ctx.add_init_script(CLOCK);ctx.on('request',lambda r:net.append(r.url) if r.url.startswith(('https:','http:')) else None)
 def load(file,fn):
  with ZipFile(file) as z:(d/fn).write_bytes(z.read('index.html'))
  (d/'webxdc.js').write_text('/* prueba sin puente */');pg=ctx.new_page();pg.on('pageerror',lambda e:errs.append(str(e)));pg.goto((d/fn).as_uri());pg.evaluate(INIT);return pg
 pg=load(args.xdc,'juego.html');h=data(pg,DRAW);act=data(pg,ACTORS);state=pg.evaluate('stateFrame()');assert state['bioma']=='PRAIRIE';shot(pg,'pradera');assert h==data(pg,DRAW),'render no determinista';
 if args.base:
  old=load(args.base,'base.html');ref=Image.open(io.BytesIO(data(old,DRAW))).convert('RGBA');mask=Image.open(io.BytesIO(act)).convert('RGBA');actual=Image.open(io.BytesIO(h)).convert('RGBA')
  same_tool=old.evaluate("!!__modules['src/game/tool.js'].toolFrame")==pg.evaluate("!!__modules['src/game/tool.js'].toolFrame")
  if not same_tool:
   assert data(old,SUIT)==data(pg,SUIT) and old.evaluate('stateFrame()')==state,'Cambió EVA, Alondra o el encuadre'
   tool=lambda page:Image.open(io.BytesIO(data(page,TOOLMASK))).convert('RGBA').getchannel('A').point(lambda n:255 if n else 0)
   oldtool,newtool=tool(old),tool(pg);remaining=ImageChops.invert(ImageChops.lighter(oldtool,newtool));actual_delta=ImageChops.difference(ref.convert('RGB'),actual.convert('RGB'))
   if int(old.evaluate('g.version').split('.')[1])>=23:
    assert all(not ImageChops.multiply(c,remaining).getbbox() for c in actual_delta.split()),'Cambió algo fuera de las herramientas'
   else:
    opaque=Image.open(io.BytesIO(data(pg,SUIT))).getchannel('A').point(lambda n:255 if n==255 else 0);actor_only=ImageChops.multiply(opaque,remaining)
    assert all(ImageChops.multiply(c,actor_only).getextrema()[1]<=1 for c in actual_delta.split()),'Cambió un actor'
   print('Modelos de EVA y Alondra idénticos; se excluyó sólo la unión de las siluetas de la herramienta para comparar actores.')
  else:
   assert data(old,ACTORS)==act and old.evaluate('stateFrame()')==state, 'Cambio en el modelo o la escena anclada'
   # Un AA de varias pasadas puede redondear el alfa a 255 sin ocultar la última unidad de un canal del fondo.
   pixels=lambda im: (im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata());triples=zip(pixels(mask),pixels(ref),pixels(actual));deltas=[max(abs(v-w) for v,w in zip(o,n)) for a,o,n in triples if a[3]==255];assert max(deltas)<=1 and sum(bool(x) for x in deltas)<=5
   print('Modelos, herramienta y estado idénticos; en la composición:',sum(bool(x) for x in deltas),'de',len(deltas),'píxeles con redondeo máximo',max(deltas))
  old.close()
 checks(pg)
 flora(pg)
 horizon(pg)
 for kind in ['scorched','frozen']:
  pg.evaluate("k=>{s.cargarCuerpo(s.sistema.bodies.find(b=>!b.parent && b.type===k),false);steps(16);s.hora=10.87}",kind);shot(pg,kind)
 galeria(pg,shot);support_and_quality(pg,shot);crecimiento(pg,shot);junta(pg)
 print('Paisaje:',pg.evaluate('g.version'),'sin red; errores',errs);assert not errs and not net;b.close()
