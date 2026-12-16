"""Pruebas de campo de 0.23 sobre el XDC: ratón real de Chromium, simulación con reloj fijo."""

def galeria(pg,shot):
    run=pg.evaluate
    run('''()=>{s.cargarCuerpo(s.sistema.porId.P2,false);window.toScreen=(x,y)=>{const r=g.canvas.getBoundingClientRect();let d=__modules['src/game/util.js'].wrapDelta(s.cam.x,x,s.planet.width);return [r.x+d*r.width/g.renderer.worldW,r.y+(y-s.cam.y)*r.height/g.renderer.worldH]};
       window.aimAt=(tx,ty)=>toScreen((tx+.5)*16,(ty+.5)*16);window.pixelAt=(tx,ty,u,v)=>{let a=s.view.groundArt.page(tx>>2,ty>>2);return Array.from(a.getContext('2d').getImageData(16*(tx%4)+u,16*(ty%4)+v,1,1).data)};
       window.illum=(tx,ty)=>{let c=s.view.groundArt.caves;return c.corners(c.patch(tx-(tx%4),ty-(ty%4)),tx%4,ty%4).reduce((a,b)=>a+b,0)/4;};
       const p=s.planet;let best=null;for(let tx=16;tx<p.widthTiles-16;tx++){const top=p.heightMap[tx];if(Math.abs(tx-p.spawnTileX)<14||p.biomeMap[tx]!=='PRAIRIE')continue;
       if(p.trees.some(t=>Math.abs(t.x-(tx+.5)*16)<16)||p.plants.some(t=>Math.abs(t.x-(tx+.5)*16)<9))continue;
       let y=top;while(y<top+9&&p.tileAt(tx,y))y++;const roof=y;while(!p.tileAt(tx,y))y++;const high=y-roof;
       if(roof-top<4||roof-top>7||high<4||high>7)continue;let score=0;for(let x=tx-8;x<=tx+8;x++)for(let j=roof;j<y;j++)if(!p.tileAt(x,j))score++;score-=Math.abs(high-7)*5;
       if(!best||score>best.score)best={tx,top,roof,floor:y,score};}if(!best)throw Error('Galería bajo prado no encontrada');window.shaft=best;
       s.player.placeOnSurface(best.tx);steps(160);s.hora=10.87;window.beforeLight=illum(best.tx,best.roof);}
    ''')
    loc=run('shaft'); tx=loc['tx']; top=loc['top']; roof=loc['roof']
    for ty in range(top,roof):
        pos=run('([x,y])=>aimAt(x,y)',[tx,ty]);pg.mouse.move(*pos);run('steps(2)')
        a=run('s.rayo&&[s.rayo.clase,s.rayo.tx,s.rayo.ty,s.rayo.cerca,s.rayo.item,s.inventario.count(s.rayo.item)]')
        assert a and a[:4]==['tile',tx,ty,True],(ty,a,pos)
        pg.mouse.down();run('steps(6)');assert run('s.minando && s.minando.progreso>0.1 && s.minando.progreso<1')
        if ty==top:shot(pg,'fractura')
        run('''([x,y])=>{for(let i=0;i<120 && s.planet.tileAt(x,y);i++)steps(1)}''',[tx,ty]);pg.mouse.up();run('steps(120)')
        assert run('([x,y,it,count])=>s.planet.tileAt(x,y)===0 && s.inventario.count(it)===count+1',[tx,ty,a[4],a[5]])
    assert run('s.player.onGround&&Math.abs(s.player.y-shaft.floor*16)<.06&&illum(shaft.tx,shaft.roof)>beforeLight')
    # La herramienta sobre la pared pintada, no sobre un material.
    pos=run('toScreen(s.player.x,s.player.y-16)');pg.mouse.move(*pos);run('steps(3)');assert run("s.rayo.clase==='aire' && !s.rayo.item")
    run('g.setZoom(.75);steps(80)');shot(pg,'entrada');run('g.setZoom(1);steps(80)');print('Descenso excavado con ratón hasta una galería natural:',loc,'luz antes/después',run('[beforeLight,illum(shaft.tx,shaft.roof)]'))
    state=run('''()=>{const q=shaft,samples=[];for(let j=q.top;j<=q.floor;j++)samples.push(pixelAt(q.tx,j,7,7));s.saveToSlot(1);return [s.player.y,s.encodeExcavated(),samples];}''')
    run('g.startGame(g.saves.get(1));');assert run('''()=>{const q=shaft,samples=[];for(let j=q.top;j<=q.floor;j++)samples.push(pixelAt(q.tx,j,7,7));return [s.player.y,s.encodeExcavated(),samples];}''')==state
    # Seleccionar un tramo natural donde haya una veta REAL junto a una cámara transitable.
    ore=run('''()=>{const p=s.planet,geo=__modules['src/game/actor_terrain.js'],mine=__modules['src/game/mining.js'];let out=null;
      for(let tx=6;tx<p.widthTiles-6;tx++)for(let ty=p.heightMap[tx]+12;ty<p.heightTiles-8;ty++){
       if(p.tileAt(tx,ty)<10)continue;
       for(let x=tx-2;x<=tx+2;x++)for(let y=ty-1;y<=ty+2;y++){
        if(!p.tileAt(x,y)||geo.occupied(p,(x+.5)*16,y*16,s.player.w,s.player.h)||!mine.tileAlAlcance(p,(x+.5)*16,y*16,tx,ty))continue;
        let roofRate=0;for(let dx=-11;dx<=11;dx++)for(let dy=4;dy<9;dy++)if(p.tileAt(x+dx,y-dy))roofRate++;let space=0;for(let xx=x-7;xx<=x+7;xx++){for(let yy=y-6;yy<y;yy++)if(!p.tileAt(xx,yy))space++;}let u=0;for(const [a,b] of [[0,-1],[-1,0],[1,0]])if(!p.tileAt(tx+a,ty+b))u++;
        const score=space-1.9*Math.abs(roofRate-48)+u*25+(p.tileAt(tx,ty)===10?4:0);if(u&&(!out||score>out.score))out={tx,ty,x,y,score,id:p.tileAt(tx,ty)};
       }}if(!out)throw Error('Ninguna veta en galería');s.player.x=(out.x+.5)*16;s.player.y=out.y*16;s.player.vx=s.player.vy=0;s.player.fallStartY=s.player.y;s.player.onGround=true;steps(160);return out;}''')
    pg.mouse.move(*run('([x,y])=>aimAt(x,y)',[ore['tx'],ore['ty']]));run('steps(2)');a=run('s.rayo&&[s.rayo.clase,s.rayo.tx,s.rayo.ty,s.rayo.cerca,s.rayo.item]');assert a[:4]==['tile',ore['tx'],ore['ty'],True],(a,ore)
    n=run('s.inventario.count(s.rayo.item)');shot(pg,'galeria');pg.mouse.down();run('''([x,y])=>{for(let i=0;i<120 && s.planet.tileAt(x,y);i++)steps(1)}''',[ore['tx'],ore['ty']]);pg.mouse.up();run('steps(2)');assert run('([x,y,item,n])=>!s.planet.tileAt(x,y)&&!s.rayo?.item&&s.inventario.count(item)===n+1',[ore['tx'],ore['ty'],a[4],n]);print('Mena agotable en galería:',a[4],ore)
    # El techo recorta copos/brasas y el velo. Se fuerza un temporal para probar el caso sin esperar al RNG.
    assert run('''()=>{const old=s.clima.intensidad;s.clima.intensidad=1;const c=document.createElement('canvas');c.width=48;c.height=40;const k=c.getContext('2d');s.clima.draw(k,s.planet.biomeAt(s.player.x),s.player.x-24,s.player.y-32);s.clima.intensidad=old;return !k.getImageData(0,0,48,40).data.some(v=>v>0);}''')
    print('Hueco sin recurso, ranura y sombra de intemperie: OK')

def support_and_quality(pg,shot):
    run=pg.evaluate;run('s.cargarCuerpo(s.sistema.porId.P2,false)')
    print('Anclaje:',run('''()=>{const p=s.planet,m=__modules['src/game/mining.js'],t=p.trees.find(t=>t.kind==='roble'&&!t.talado),tx=Math.floor(t.x/16),ty=t.y/16;let pl=s.player,wood=s.inventario.count('wood');
      const cut=y=>s.romperTile(m.tileEnPunto(p,tx*16+8,y*16+8),pl);if(!cut(ty+2)||t.talado||wood!==s.inventario.count('wood'))throw Error('Daño a raíz intacta');if(!cut(ty)||!t.talado||s.inventario.count('wood')!==wood+2)throw Error('Copa colgando del aire');return 'raíz intacta sobre túnel / árbol y madera al quitar su apoyo';}'''))
    pos=run('''()=>{const p=s.planet,lib=__modules['src/game/vegetation.js'];for(let q of p.plants){if(q.talado||q.kind!=='hierba'||p.trees.some(t=>!t.talado&&Math.abs(t.x-q.x)<26))continue;
      for(let i=-2;i<3;i++){let x=q.x+i+.5,y=q.y-3.5;if(lib.plantAtPoint(p,x,y)===q&&!lib.treeAtPoint(p,x,y)) {s.player.putOnSurface(q.x);steps(160);window.blade=q;return toScreen(x,y);}}}throw Error('Sin hierba');}''');pg.mouse.move(*pos);run('steps(1)');assert run('s.rayo.ser===blade&&s.rayo.cerca');n=run('s.inventario.count(blade.drop)');pg.mouse.down();run('steps(28)');pg.mouse.up();run('steps(2)');assert run('n=>blade.talado && s.inventario.count(blade.drop)===n+1',n)
    print('Hoja recogida tocando su silueta: OK')
    print('Calidad/zoom:',run('''()=>{const p=s.planet,art=s.view.groundArt,mat=p.tiles.slice(),rows=[];for(const id of ['ultrabajo','bajo','medio','alto','ultra','supremo']){g.graphics.setPreset(id);for(const z of [.75,1.8]){g.setZoom(z);steps(2);if(s.view.preset.tileVariants!==g.graphics.getPreset().tileVariants||art.pages.size>256||g.renderer.worldW!==Math.round(g.renderer.width/z))throw Error('Zoom/preset '+id);rows.push([id,z,g.renderer.worldW,g.renderer.worldH]);}}
     if(mat.some((v,i)=>v!==p.tiles[i]))throw Error('Cambió la física');g.graphics.setPreset('alto');g.setZoom(1);steps(3);const m=__modules['src/game/land_strata.js'];function corners(pr){const a=Object.assign(document.createElement('canvas'),{width:48,height:48}),c=a.getContext('2d');m.quarryMark(c,16,16,true,pr,1,2);const d=c.getImageData(0,0,48,48).data;let interior=0,points=0;for(let y=0;y<48;y++)for(let x=0;x<48;x++)if(d[(y*48+x)*4+3]){if(x<16||x>31||y<16||y>31)throw Error('Marca en otra celda');points++;if(Math.min(x-16,31-x)>3||Math.min(y-16,31-y)>3)interior++;}return [points,interior];}const a=corners(0),b=corners(.3),c=corners(.96);if(a[1]!==0||b[1]<1||c[1]<=b[1])throw Error('Fractura no crece');return {escenas:rows.length,ancho:[rows[0][2],rows[1][2]],marcas:[a,b,c]};}'''))

def crecimiento(pg,shot):
    """La misma planta de una semilla, sin cambiar fase a mano ni escalar un recorte adulto."""
    pg.evaluate('''()=>{s.cargarCuerpo(s.sistema.porId.P2,false);const p=s.planet;let tx=-1;for(let x=15;x<p.widthTiles-15;x++){
      let px=(x+.5)*16;if(p.biomeMap[x]!=='PRAIRIE'||p.tileAt(x,p.heightMap[x])!==1||Math.abs(px-s.ship.x)<360||p.trees.some(t=>Math.abs(t.x-px)<90)||p.plants.some(q=>Math.abs(q.x-px)<12))continue;
      if(Math.abs(p.heightMap[x-1]-p.heightMap[x])>1||Math.abs(p.heightMap[x+1]-p.heightMap[x])>1)continue;tx=x;break;}if(tx===-1)throw Error('Sin claro');s.player.placeOnSurface(tx);s.inventario.add('seeds',1);const n=p.trees.length,v=s.inventario.count('seeds');if(!s.plantarSemilla()||p.trees.length!==n+1||v-s.inventario.count('seeds')!==1)throw Error('No arraiga');window.sprout=p.trees.at(-1);
      s.player.putOnSurface(sprout.x+104);s.rayo=null;s.cam.x=sprout.x-200;s.cam.y=sprout.y-160;s.horizonY=null;s.updateHorizon(1,g.renderer.worldW);s.hora=10.87;s.hud.toasts.length=0;}''')
    for st,name,time in [(0,'brote',0),(1,'joven',14.02),(2,'adulto',34.02)]:
        if st:pg.evaluate('t=>{for(let i=0;i<Math.ceil(t*60);i++)s.planet.updateTrees(1/60)}',time)
        assert pg.evaluate('sprout.fase')==st;shot(pg,name)
    print('Una semilla en la misma columna: brote, joven, adulto con la lógica de crecimiento del juego.')


def junta(pg):
    # Patio de ensayo: 32 cortes ortogonales de una misma junta. Sólo el terreno de esta prueba es artificial.
    print('Contacto único hielo/roca:', pg.evaluate("""()=>{const p=s.planet,X=52,Y=p.heightMap[X]+22;let art=s.view.groundArt;for(let x=X-2;x<=X+1;x++)for(let y=Y-1;y<Y+3;y++)p.setTile(x,y,x<X?7:3);
       const cool=new Set(['415c6e','557586','6b8899','7e9eab','97b4bd','b1cbd0','d4e3df']);let min=32,max=-1;
       for(let j=0;j<32;j++){let transitions=0,last=true;for(let i=-8;i<=8;i++){const u=X*16+i,v=Y*16+j,co=pixelAt(u>>4,v>>4,u&15,v&15).slice(0,3).map(q=>q.toString(16).padStart(2,'0')).join(''),ice=cool.has(co);if(ice!==last){transitions++;min=Math.min(min,i);max=Math.max(max,i);}last=ice;}
       if(transitions!==1||last)throw Error('Junta repetida en '+j+': '+transitions);}
       if(min===max)throw Error('Junta recta');return [32,min,max];}"""))
