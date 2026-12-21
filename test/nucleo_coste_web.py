#!/usr/bin/env python3
"""A/B offline de núcleos CPU y masters RGBA entre dos XDC.

Compara canvas y página completa (incluye filtros CSS), estado de partida,
guardado/carga, generación y resultados/orden de las consultas. Resume mediana,
p95/p99 y heap tras GC. Los lotes y el frame Canvas estable no son FPS globales:
no incluyen vsync ni el coste del compositor. El orden 0,1,1,0 alterna JIT.
"""
import argparse
import base64
import io
import json
import math
import statistics
import tempfile
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

from equipo_web import CLOCK
from veterano import VETERAN

ROOT = Path(__file__).resolve().parents[1]

INIT = r'''()=>{
  window.g=VOYAGER;window.s=g.play;steps(3);
  g.state.seed=1389;g.state.planetType='normal';g.startGame();
  g.i18n.setLanguage('es');g.graphics.setPreset('supremo');g.setZoom(1);steps(4);
  window.renderNow=()=>{
    g.renderer.beginFrame();s.render(g.renderer,0);g.renderer.endFrame();
    g.renderer.ctx.getImageData(0,0,1,1);
    return g.canvas.toDataURL().split(',')[1];
  };
  return [g.version,g.renderer.width,g.renderer.height,g.renderer.canvas.width,g.renderer.canvas.height];
}'''

SCENARIOS = (
    ('original-dia-es', "()=>{g.graphics.setPreset('supremo');g.setZoom(1);g.i18n.setLanguage('es');s.invOpen=false;s.mapaAbierto=false;s.hora=10;steps(2)}"),
    ('original-noche-en', "()=>{g.i18n.setLanguage('en');s.hora=23;steps(2)}"),
    ('original-inventario', "()=>{s.invOpen=true;s.mapaAbierto=false}"),
    ('original-mapa', "()=>{s.invOpen=false;s.mapaAbierto=true}"),
    ('alto-zoom-dia-es', "()=>{s.mapaAbierto=false;g.graphics.setPreset('alto');g.setZoom(.75);g.i18n.setLanguage('es');s.hora=10;steps(2)}"),
)

BENCH = r'''n=>{
  const A=__modules['src/game/assets.js'],V=__modules['src/game/vegetation.js'],W=__modules['src/game/world.js'],S=__modules['src/game/scene_game.js'];
  const rows=['ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz',
    'ÁÉÍÓÚÜÑ áéíóúüñ','A\u0301E\u0301I\u0301O\u0301U\u0301N\u0303',
    '¿!?¡.,:;-+/%()[]','😀𐐷','BITÁCORA DE VUELO','E / ABORDAR','100%','ARC-LER-123',''];
  const paint=c=>{
    c.save();c.globalAlpha=1;c.fillStyle='#101827';c.fillRect(0,0,240,135);
    rows.forEach((text,i)=>{
      const align=['left','center','right'][i%3],x=align==='left'?4:align==='center'?120:236;
      c.globalAlpha=i%4===3?.55:1;
      A.drawText(c,text,x,3+i*11,i%2?'#ffcf6b':'#7ee7ef',i%5===0?2:1,align);
    });
    c.globalAlpha=1;A.drawTextShadow(c,'Sombra Ágil',5,124,'#ffffff',1,'left','#08060f');c.restore();
  };
  const variants={};
  for(const name of ['identity','original4','fractional','rotated','composite','filtered','shadow']){
    const canvas=document.createElement('canvas'),scale=name==='original4'?4:name==='fractional'?1.25:1;
    canvas.width=Math.ceil(240*scale+8);canvas.height=Math.ceil(135*scale+8);
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
    if(name==='original4')c.setTransform(4,0,0,4,0,0);
    else if(name==='fractional')c.setTransform(1.25,0,0,1.25,.25,.5);
    else if(name==='rotated')c.setTransform(1,.2,-.2,1,20,20);
    if(name==='composite')c.globalCompositeOperation='lighter';
    if(name==='filtered')c.filter='blur(.4px)';
    if(name==='shadow'){c.shadowColor='#ff0000';c.shadowBlur=1;c.shadowOffsetX=1;c.shadowOffsetY=1;}
    paint(c);variants[name]=canvas.toDataURL().split(',')[1];
  }
  const makeContext=()=>{
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.setTransform(4,0,0,4,0,0);return c;
  };
  const paintBench=(c,k)=>{
    c.clearRect(0,0,240,135);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    for(let i=0;i<48;i++)A.drawText(c,rows[i%rows.length],(i*37+k*3)%210,(i*17+k)%124,
      i%2?'#ffcf6b':'#7ee7ef',i%9===0?2:1,'left');
  };
  let c=makeContext(),textCalls=0,nativeFill=c.fillRect.bind(c);
  c.fillRect=(...args)=>{textCalls++;return nativeFill(...args)};paintBench(c,0);c.fillRect=nativeFill;
  c=makeContext();for(let i=0;i<3;i++)paintBench(c,i);c.getImageData(0,0,1,1);
  const textTimes=[];
  for(let i=0;i<n;i++){const t=performance.now();paintBench(c,i);c.getImageData(0,0,1,1);textTimes.push(performance.now()-t);}

  let hash=2166136261;const mix=s=>{for(let i=0;i<s.length;i++){hash^=s.charCodeAt(i);hash=Math.imul(hash,16777619);}};
  const digest=()=>(hash>>>0).toString(16).padStart(8,'0'),p=s.planet,biomeSamples=[];
  const biome=(i,record)=>{const r=p.biomeBlendAt((i*7919)%p.width,[1,8,32][i%3]);
    if(record){mix(`${r.a}|${r.b}|${r.t};`);if(i<32)biomeSamples.push(r);}return r;};
  for(let i=0;i<256;i++)biome(i,true);
  const biomeHash=digest(),biomeExpected=biomeSamples,biomeTimes=[];
  for(let j=0;j<n;j++){const t=performance.now();for(let i=0;i<4096;i++)biome(j*4096+i,false);biomeTimes.push(performance.now()-t);}

  hash=2166136261;const generationBody=s.sistema.bodies.filter(b=>b.kind==='planeta'&&b.type==='garden').sort((a,b)=>a.widthTiles-b.widthTiles)[0]||{
    seed:210864,widthTiles:224,baseWidth:224,airTiles:150,groundTiles:84,type:'garden'};
  const generate=()=>new W.Planet(generationBody),generationSample=generate();
  mix(JSON.stringify([generationSample.width,generationSample.height,generationSample.spawnX,generationSample.spawnY,
    Array.from(generationSample.tiles),Array.from(generationSample.heightMap),generationSample.biomeMap,
    Array.from(generationSample.surfaceY),generationSample.trees,generationSample.plants]));
  const generationHash=digest(),generationTimes=[];let generationChecksum=0;
  for(let i=0;i<2;i++)generate();
  for(let j=0;j<n;j++){const t=performance.now(),generated=generate();generationChecksum+=generated.trees.length+generated.plants.length+generated.spawnTileX;generationTimes.push(performance.now()-t);}

  hash=2166136261;const spatialSamples=[],spatialPlanet=Object.create(W.Planet.prototype),
    trees=Array.from({length:4096},(_,i)=>({x:(i*7919)%p.width,y:i%128,kind:'muerto',alto:40,ancho:24,fase:2,talado:i%17===0,id:i})),
    plants=Array.from({length:2048},(_,i)=>({x:(i*4177+53)%p.width,y:i%64,kind:'hongo',drop:'fiber',variante:.5,talado:i%19===0,id:i}));
  spatialPlanet.width=p.width;spatialPlanet.widthTiles=p.widthTiles;spatialPlanet.trees=trees;spatialPlanet.plants=plants;spatialPlanet.rebuildTreeIndex();
  const spatial=(i,record)=>{
    const cam=(i*6151)%p.width,visibleTrees=V.visibleSpatialItems(spatialPlanet,trees,cam,480,100),visiblePlants=V.visibleSpatialItems(spatialPlanet,plants,cam,480,24);
    if(record){mix(`${cam}|${visibleTrees.map(q=>q.id).join(',')}|${visiblePlants.map(q=>q.id).join(',')}\n`);
      if(i<16)spatialSamples.push([cam,visibleTrees.length,visiblePlants.length]);}
    return [visibleTrees,visiblePlants];
  };
  for(let i=0;i<64;i++)spatial(i,true);
  const spatialHash=digest(),spatialTimes=[];
  for(let j=0;j<n;j++){const t=performance.now();for(let i=0;i<512;i++)spatial(j*512+i,false);spatialTimes.push(performance.now()-t);}

  hash=2166136261;const floraSamples=[];
  const flora=(i,record)=>{
    const x=(i*6151)%(p.width+200)-100,y=(i*37)%128,
      tree=V.treeAtPoint(spatialPlanet,x,y),plant=V.plantAtPoint(spatialPlanet,x+3,y+1),
      reachable=V.plantInReach(spatialPlanet,x,20+(i%3)*10),near=spatialPlanet.treeNear(x,22+(i%4)*8);
    if(record){mix(`${tree?.id??'-'}|${plant?.id??'-'}|${reachable?.id??'-'}|${near?.id??'-'};\n`);
      if(i<16)floraSamples.push([tree?.id??null,plant?.id??null,reachable?.id??null,near?.id??null]);}
    return [tree,plant,reachable,near];
  };
  for(let i=0;i<64;i++)flora(i,true);
  const floraHash=digest(),floraTimes=[];
  for(let j=0;j<n;j++){const t=performance.now();for(let i=0;i<256;i++)flora(j*256+i,false);floraTimes.push(performance.now()-t);}

  hash=2166136261;const excavationSamples=[],excavationScene={planet:spatialPlanet};
  const excavation=(i,record)=>{
    const tx=(i*37)%(p.widthTiles+20)-10,ty=i%8;let plan;
    if(S.floraPlan)plan=S.floraPlan(excavationScene,tx,ty);
    else{
      // Recorrido original, usado como referencia cuando la base no exporta floraPlan.
      const trees=(spatialPlanet.treesInColumn(tx)||[]).filter(t=>Math.floor(t.y/W.TILE)===ty),
        column=((tx%p.widthTiles)+p.widthTiles)%p.widthTiles,
        plants=spatialPlanet.plants.filter(q=>!q.talado&&Math.floor(q.x/W.TILE)===column&&Math.floor(q.y/W.TILE)===ty);
      plan={tx,ty,trees,plants,drops:[...trees.map(()=>({id:'wood',n:2})),...plants.filter(q=>q.drop).map(q=>({id:q.drop,n:1}))]};
    }
    if(record){mix(`${plan.trees.map(q=>q.id).join(',')}|${plan.plants.map(q=>q.id).join(',')}|${plan.drops.map(q=>q.id+':'+q.n).join(',')};\n`);
      if(i<16)excavationSamples.push([plan.trees.length,plan.plants.length,plan.drops.length]);}
    return plan;
  };
  for(let i=0;i<64;i++)excavation(i,true);
  const excavationHash=digest(),excavationTimes=[];
  for(let j=0;j<n;j++){const t=performance.now();for(let i=0;i<512;i++)excavation(j*512+i,false);excavationTimes.push(performance.now()-t);}

  g.graphics.setPreset('supremo');g.setZoom(1);s.invOpen=false;s.mapaAbierto=false;s.hora=10;steps(2);
  c=g.renderer.ctx;let gameFillRect=0;nativeFill=c.fillRect.bind(c);c.fillRect=(...args)=>{gameFillRect++;return nativeFill(...args)};
  renderNow();c.fillRect=nativeFill;
  return {variants,textCalls,textTimes,biomeHash,biomeExpected,biomeTimes,generationHash,generationChecksum,generationTimes,
    spatialHash,spatialSamples,spatialTimes,floraHash,floraSamples,floraTimes,excavationHash,excavationSamples,excavationTimes,gameFillRect,
    batches:{textDraws:48,biomeCalls:4096,generationPlanetsPerBatch:1,spatialCameras:512,floraQueries:256,excavationPlans:512}};
}'''

EXCAVATE = r'''()=>{
  let randomState=0x6d2b79f5;Math.random=()=>{randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296;};
  const target=s.sistema.bodies.filter(b=>b.kind==='planeta'&&b.type==='garden').sort((a,b)=>a.widthTiles-b.widthTiles)[0];
  if(!target)return {ok:false,reason:'sin planeta garden'};
  s.cargarCuerpo(target);steps(2);s.player.inventory.load(null);
  const M=__modules['src/game/mining.js'];let attempts=0,ok=false,tx=null,ty=null;
  for(const q of s.planet.plants){
    if(q.talado||!q.drop)continue;
    const objective=M.tileEnPunto(s.planet,q.x,q.y+1);if(!objective)continue;
    attempts++;tx=objective.tx;ty=objective.ty;ok=s.romperTileLocal(objective,s.player);
    if(ok)break;
  }
  const before=s.captureState(),stored=g.saves.save(0,before,null),
    other=s.sistema.bodies.find(b=>b.id!==s.cuerpo.id&&b.kind==='planeta');
  if(other)s.cargarCuerpo(other);
  const restarted=stored&&g.startGame(stored),after=s.captureState(),
    roundTrip=['inventory','cargo','excavado','recogidas','talados','plantados','cuerpo','seed']
      .every(k=>JSON.stringify(before[k])===JSON.stringify(after[k]));
  return {ok:ok&&!!stored&&!!restarted&&roundTrip,attempts,tx,ty,roundTrip,stored:!!stored,restarted:!!restarted,
    plants:s.planet.plants.length,trees:s.planet.trees.length,state:JSON.stringify(after),canvas:renderNow()};
}'''

FRAME_BENCH = r'''n=>{
  const draw=()=>{g.renderer.beginFrame();s.render(g.renderer,0);g.renderer.endFrame();g.renderer.ctx.getImageData(0,0,1,1);};
  for(let i=0;i<3;i++)draw();
  const times=[];
  for(let i=0;i<n;i++){const t=performance.now();draw();times.push(performance.now()-t);}
  return {times,canvas:g.canvas.toDataURL().split(',')[1]};
}'''


def image(data):
    return Image.open(io.BytesIO(data)).convert('RGBA')


def same_image(expected, actual, label):
    if expected.tobytes() == actual.tobytes():
        return
    diff = ImageChops.difference(expected, actual)
    raise AssertionError(f'{label}: píxeles distintos; bbox={diff.getbbox()}, canales={diff.getextrema()}')


def pct(values, q):
    return sorted(values)[math.ceil(len(values) * q) - 1]


def summarize(runs):
    out = []
    for edition in (0, 1):
        rows = runs[edition]
        item = {'edition': edition, 'textCalls': rows[0]['textCalls'], 'gameFillRect': rows[0]['gameFillRect']}
        for name in ('text', 'biome', 'generation', 'spatial', 'flora', 'excavation', 'frame'):
            values = [v for row in rows for v in row[name + 'Times']]
            item[name + 'MedianMs'] = round(statistics.median(values), 3)
            item[name + 'P95Ms'] = round(pct(values, .95), 3)
            item[name + 'P99Ms'] = round(pct(values, .99), 3)
        out.append(item)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--xdc', type=Path, default=ROOT / 'voyager.xdc')
    parser.add_argument('--base', type=Path, required=True)
    parser.add_argument('--chromium', type=Path, help='Ejecutable Chromium opcional; por defecto, el de Playwright')
    parser.add_argument('--n', type=int, default=24, help='Lotes medidos por edición y repetición')
    parser.add_argument('--rates', default='1,4', help='Ralentizaciones CDP separadas por comas')
    parser.add_argument('--repetitions', type=int, default=1, help='Repeticiones de la secuencia intercalada 0,1,1,0')
    args = parser.parse_args()
    if args.n < 1:
        parser.error('--n debe ser positivo')
    if args.repetitions < 1:
        parser.error('--repetitions debe ser positivo')
    rates = [int(v) for v in args.rates.split(',')]
    errors = []
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        root = Path(tmp)
        html = root / 'index.html'
        html.with_name('webxdc.js').write_text('/* sin puente de red */')
        options = {'headless': True, 'args': ['--no-sandbox', '--disable-dev-shm-usage']}
        if args.chromium:
            options['executable_path'] = str(args.chromium)
        browser = pw.chromium.launch(**options)
        print('Chromium', browser.version, '· viewport 480×270 · lotes', args.n, '· repeticiones', args.repetitions, flush=True)
        masters, text_masters = {}, {}
        state_master = metadata_master = hashes_master = excavation_state_master = None
        for rate in rates:
            runs = {0: [], 1: []}
            memory_runs = {0: [], 1: []}
            for edition in (0, 1, 1, 0) * args.repetitions:
                source = (args.base, args.xdc)[edition]
                with ZipFile(source) as package:
                    html.write_bytes(package.read('index.html'))
                context = browser.new_context(offline=True, viewport={'width': 480, 'height': 270}, device_scale_factor=1)
                context.add_init_script(VETERAN + CLOCK)
                context.on('request', lambda request: errors.append(request.url) if request.url.startswith(('http:', 'https:')) else None)
                page = context.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                cdp = context.new_cdp_session(page)
                cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
                page.goto(html.as_uri())
                metadata = page.evaluate(INIT)
                if metadata_master is None:
                    metadata_master = metadata
                assert metadata == metadata_master, (metadata, metadata_master)
                for label, setup in SCENARIOS:
                    page.evaluate(setup)
                    canvas = image(base64.b64decode(page.evaluate('renderNow()')))
                    stage = image(page.screenshot(full_page=True))
                    key = f'{label}/canvas'
                    if key not in masters:
                        masters[key] = canvas
                        masters[label + '/stage'] = stage
                    same_image(masters[key], canvas, f'CPU {rate}× edición {edition} {key}')
                    same_image(masters[label + '/stage'], stage, f'CPU {rate}× edición {edition} {label}/stage')
                state = page.evaluate('JSON.stringify(s.captureState())')
                if state_master is None:
                    state_master = state
                assert state == state_master, f'CPU {rate}× edición {edition}: cambió captureState()'
                result = page.evaluate(BENCH, args.n)
                for name, encoded in result['variants'].items():
                    current = image(base64.b64decode(encoded))
                    if name not in text_masters:
                        text_masters[name] = current
                    same_image(text_masters[name], current, f'CPU {rate}× edición {edition} texto/{name}')
                hash_keys = ('biomeHash', 'biomeExpected', 'generationHash', 'generationChecksum',
                    'spatialHash', 'spatialSamples', 'floraHash', 'floraSamples',
                    'excavationHash', 'excavationSamples')
                hashes = {k: result[k] for k in hash_keys}
                if hashes_master is None:
                    hashes_master = hashes
                assert hashes == hashes_master, f'CPU {rate}× edición {edition}: cambian generación, biomas o vegetación'
                excavation = page.evaluate(EXCAVATE)
                assert excavation['ok'], f"CPU {rate}× edición {edition}: excavación no efectiva: {excavation}"
                if excavation_state_master is None:
                    excavation_state_master = excavation['state']
                assert excavation['state'] == excavation_state_master, f'CPU {rate}× edición {edition}: cambió el estado tras excavar'
                for suffix, current in (('canvas', image(base64.b64decode(excavation['canvas']))),
                        ('stage', image(page.screenshot(full_page=True)))):
                    key = 'excavacion/' + suffix
                    if key not in masters:
                        masters[key] = current
                    same_image(masters[key], current, f'CPU {rate}× edición {edition} {key}')
                frame = page.evaluate(FRAME_BENCH, args.n)
                result['frameTimes'] = frame['times']
                result['batches']['stableCanvasFramesPerBatch'] = 1
                assert page.evaluate('JSON.stringify(s.captureState())') == excavation_state_master, \
                    f'CPU {rate}× edición {edition}: el render cambió el estado'
                for suffix, current in (('canvas', image(base64.b64decode(frame['canvas']))),
                        ('stage', image(page.screenshot(full_page=True)))):
                    key = 'frame-final/' + suffix
                    if key not in masters:
                        masters[key] = current
                    same_image(masters[key], current, f'CPU {rate}× edición {edition} {key}')
                cdp.send('HeapProfiler.collectGarbage')
                memory_runs[edition].append(cdp.send('Runtime.getHeapUsage'))
                runs[edition].append(result)
                context.close()
            summary = {'cpu': rate, 'batches': runs[0][0]['batches'], 'editions': summarize(runs)}
            print(json.dumps(summary, ensure_ascii=False), flush=True)
            memory = {}
            for edition in (0, 1):
                used = [row['usedSize'] for row in memory_runs[edition]]
                memory[str(edition)] = {'medianUsedBytes': round(statistics.median(used)), 'samplesUsedBytes': used}
            memory['deltaMedianBytes'] = memory['1']['medianUsedBytes'] - memory['0']['medianUsedBytes']
            print(json.dumps({'cpu': rate, 'memoryAfterGC': memory}, ensure_ascii=False), flush=True)
        browser.close()
        assert not errors, errors
        print(f'Masters idénticos: {len(masters)} del juego + {len(text_masters)} tipográficos; estado, guardado/carga, generación, consultas, excavación y frame estable sin cambios.', flush=True)


if __name__ == '__main__':
    main()
