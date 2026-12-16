const A=require('node:assert/strict');
module.exports=({m,game,check,frames,press,release})=>{
 const M=n=>m['src/game/'+n+'.js'],{makeGalaxy,chartedSystem,systemFor}=M('galaxy'),{surfaceStamp,fieldBudget}=M('surface_extent'),{Planet}=M('world'),{wrapDelta}=M('util'),s=game.play;
 const atlas=root=>makeGalaxy(root).stars, sys=(root,i=0,r={},v=null)=>chartedSystem(atlas(root)[i],'normal',r,v);
 check('Horizontes: sorteo independiente por planeta; lunas, pequeños, órbitas, Selene, astillero, inicio y peligro no se resortean',()=>{
   const sizes=new Set(),control=new Set(),diff=new Set();
   for(const root of [0,1,3,39,74,82,141,767,123456789,0xffffffff])for(const st of atlas(root)){
     const raw=systemFor(st,'normal'),now=chartedSystem(st,'normal'),again=chartedSystem(st,'normal');
     for(const k of ['inicio','seleneId','star','yard','band'])A.deepEqual(raw[k],now[k]);
     for(const b of now.bodies){const o=raw.porId[b.id],{widthTiles,baseWidth,...rest}=b;A.deepEqual({...rest,widthTiles:baseWidth},o);A.equal(widthTiles,again.porId[b.id].widthTiles);A.equal(now.porId[b.id],b);
       if(b.kind==='luna'||b.tamano==='pequeno')A.equal(widthTiles,baseWidth);
       if(widthTiles===baseWidth){control.add(b.tamano);continue;}
       sizes.add(b.tamano);diff.add(widthTiles-baseWidth);A.ok(widthTiles<=1024);A.ok(fieldBudget(b)<=3);
     }
   }
   A.equal(control.size,5);A.deepEqual([...sizes].sort(),['enorme','grande','mediano']);A.deepEqual([...diff].sort((a,b)=>a-b),[96,192,320]);
 });
 check('Horizontes: visita por estrella y cuerpo; una visita sin marca, campos sueltos y diario comprometido jamás se modernizan',()=>{
   const root=123456789,st=atlas(root)[5],fresh=chartedSystem(st,'normal'),b=fresh.porId.P0;
   A.equal(b.widthTiles,640);A.equal(b.baseWidth,448);const marker=surfaceStamp(b);
   for(const current of [{cuerpo:'P0'},{entry:{v:1,firstSurface:true},version:'0.53.9'},{entry:{v:1},version:'0.54.0'}])A.equal(sys(root,5,{},current).porId.P0.widthTiles,448);
   A.equal(sys(root,5,{}, {entry:{v:1,surface:marker,firstSurface:true}}).porId.P0.widthTiles,640);
   for(const record of [{},{envSince:'0.54.0'},{surface:{...marker,w:999999}},{surface:{...marker,seed:0}},{surface:{...marker,v:9}}]){
     const stored={P0:record},snapshot=JSON.stringify(stored);A.equal(sys(root,5,stored,{entry:{v:1,surface:marker}}).porId.P0.widthTiles,448);A.equal(JSON.stringify(stored),snapshot);
   }
   A.equal(sys(root,5,{P0:{surface:marker}}).porId.P0.widthTiles,640);A.equal(sys(root,0,{P0:{}}).porId.P0.widthTiles,288);
   const sibling=sys(root,0,{P1:{}});A.equal(sibling.porId.P1.widthTiles,512);A.equal(sibling.porId.P4.widthTiles,384);
 });
 check('Horizontes: partida heredada sin cuerpo ni progreso, conservar terreno picado y exploración al guardarla de nuevo',()=>{
   const archive=JSON.parse(JSON.stringify(require('../test/fixtures/vestigios/puesto.json')));delete archive.cuerpo;delete archive.progreso;delete archive.habVisit;const old=JSON.stringify(archive);
   game.startGame(archive);A.equal(s.cuerpo.id,s.sistema.inicio);A.equal(s.planet.widthTiles,512);A.equal(s.planet.tileAt(153,160),0);
   const q=s.captureState();A.equal(q.visited,archive.visited);A.equal(q.excavado,archive.excavado);A.equal(q.progreso[q.cuerpo].surface.w,512);A.equal(old,JSON.stringify(archive));game.startGame(q);A.equal(s.planet.tileAt(153,160),0);A.equal(s.planet.widthTiles,512);
 });
 check('Horizontes: una corona de 1.024 cierra en X a pie, guarda columnas 1.023 y 0 y no reinterpreta los agujeros',()=>{
   game.state.seed=39;game.startGame();const p=s.planet;A.equal(p.widthTiles,1024);s.player.putOnSurface(p.width-12);
   s.player.y-=72;s.player.onGround=false;s.player.vx=s.player.vy=0;press('arrowright');frames(32);release('arrowright');frames(1);
   A.ok(s.player.x>=0 && s.player.x<8*16);A.ok(s.visited[1023] && s.visited[0]);
   const y=p.heightMap[1023],y0=p.heightMap[0];A.notEqual(p.mine(-1,y),null);A.notEqual(p.mine(1024,y0),null);const snapshot=s.captureState(),bits=Buffer.from(p.tiles);game.startGame(snapshot);A.equal(s.planet.width,16384);A.deepEqual(Buffer.from(s.planet.tiles),bits);A.deepEqual(s.progresoActual().surface,surfaceStamp(s.cuerpo));A.equal(s.captureState().visited,snapshot.visited);
 });
 check('Horizontes: los laboratorios repetidos conservan sus propios umbrales, guardias y cofres, incluso vacíos',()=>{
   game.state.seed=39;game.startGame();const l=s.ruins.filter(q=>q.kind==='lab');A.equal(l.length,2);A.notEqual(l[0].id,l[1].id);l[1].chests[1].cr=0;l[0].guard.hp=0;
   const before=s.progresoActual().vestiges,rec=s.captureState();game.startGame(rec);A.deepEqual(s.progresoActual().vestiges,before);A.equal(s.ruins.find(q=>q.id===l[1].id).chests[1].cr,0);A.ok(s.ruins.find(q=>q.id===l[0].id).chests[1].cr>0);
 });
 check('Horizontes: ni ficha orbital, ni señal probable de claro construyen un Planet o convierten la inspección en visita',()=>{
   const star=atlas(43670554)[0],raw=chartedSystem(star,'normal'), b=raw.bodies.find(q=>M('meadow_watch').watchReading(q,null)==='possible');
   const some=b || atlas(123456789).flatMap(st=>chartedSystem(st,'normal').bodies).find(q=>M('meadow_watch').watchReading(q,null)==='possible');A.ok(some);const gen=Planet.prototype.generate,prev=JSON.stringify(s.todoElProgreso());
   try{Planet.prototype.generate=()=>{throw Error('Se construyó terreno con el Atlas')};const rows=M('atlas_chart').surveyRows(some);A.equal(rows.reduce((n,r)=>n+r[1],0),some.widthTiles);A.ok(M('atlas_chart').dossier(game.renderer.ctx,480,270,game.i18n,some,rows));A.equal(M('meadow_watch').watchReading(some,{patrol:{units:[{id:'D/pradera/1'}]}}),'yes');}
   finally{Planet.prototype.generate=gen;}A.equal(JSON.stringify(s.todoElProgreso()),prev);
 });
 check('Horizontes: remolque a otra estrella consulta su registro inactivo, no el P1 de salida',()=>{
   game.state.seed=123456789;game.startGame();const rec=s.captureState(),st=s.atlas.stars[5];rec.galaxy={v:1,system:st.id,away:{G00:{P1:{excavado:'0x165'}}}};rec.cuerpo='P0';rec.progreso={};delete rec.ship;delete rec.player;rec.entry={v:1,from:'G00',fuel:80,health:100,shield:100,jetFuel:100,shieldRechargeDelay:0,firstSurface:true,surface:surfaceStamp(sys(123456789,5).porId.P0)};
   game.startGame(rec);s.flightLog.lastPort='G00';s.towAlondra();A.equal(s.cuerpo.id,'S0');A.equal(s.sistema.porId.P1.widthTiles,512);A.equal(s.sistema.porId.P4.widthTiles,384);A.equal(s.distant.G05.P0.surface.w,640);A.equal(s.progreso.P1.excavado,'0x165');A.ok(!('G00' in s.distant));
 });
};
