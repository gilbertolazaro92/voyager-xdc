const A=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
module.exports=({game,check})=>{
 const code=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').split('var __modules = {};')[1].split('/* ---- src/main.js (arranque)')[0];
 const m=Function('var __modules={};'+code+';return __modules')(),mod=n=>m['src/game/'+n+'.js'];
 const s=game.play;
 require("./fauna.js")({m,check});
 require("./iniciativa.js")({m,check});
 require("./monociclo.js")({m,check});
 require("./recuperacion.js")({m,check,game});
 require("./taller.js")({m,check,game});
 check('Riesgo: tres clases reales en 1024 sistemas; mundo inicial, lunas y astillero sin patrullas',()=>{
   for(let i=0;i<1024;i++){const sys=mod('starsystem').makeSystem(i*74719+11);A.equal(sys.porId[sys.inicio].danger,0);A.deepEqual([...new Set(sys.bodies.map(b=>b.danger))].sort(),[0,1,2]);A.ok(sys.bodies.filter(b=>b.kind==='luna').every(b=>!b.danger));A.ok(!sys.yard.danger);}
 });
 check('Patrullas: huecos naturales, franjas honestas y campamentos reproducibles; la llegada queda libre',()=>{
   const {Planet}=mod('world'),{createRoster,boxClear}=mod('patrol');let n=0;
   for(let i=0;i<24;i++){const sys=mod('starsystem').makeSystem(i*129627+48);for(const b of sys.bodies.filter(b=>b.danger)){
     const p=new Planet({seed:b.seed,widthTiles:b.widthTiles,type:b.type}),before=p.tiles.slice(),u=createRoster(p,b,p.spawnX,null);
     // 1.6.4 · La fortaleza multiplica por cinco el cupo de cada zona (con tope). El resto de
     // mundos conserva la cuenta histórica al grano: 1 o 2 ruedas, 2 o 3 sondas por galería y 3
     // arriba sólo con peligro 2.
     const mult=b.fortress?5:1, cap=b.fortress?{cave:15,surface:15}:{cave:99,surface:99};
     A.equal(u.filter(q=>q.kind==='wheel').length,Math.min(cap.cave,mult)+((b.danger===2||b.fortress)?Math.min(cap.surface,b.fortress?2*mult:mult):0));
     const drones=u.filter(q=>q.kind==='drone');
     A.equal(drones.filter(q=>q.zone==='surface').length,(b.danger===2||b.fortress)?Math.min(cap.surface,3*mult):0);
     A.equal(drones.filter(q=>q.zone==='cave').length,Math.min(cap.cave,(b.danger===1?2:3)*mult));
     for(const q of u){A.ok(boxClear(p,q.x,q.y,q.rx,q.ry),q.id);A.ok(Math.abs(mod('util').wrapDelta(q.base,p.spawnX,p.width))>=18*16);if(q.zone==='cave')A.ok(q.y>p.surfaceAt(q.base));}
     A.deepEqual(createRoster(p,b,p.spawnX,null).map(q=>q.save()),u.map(q=>q.save()));A.deepEqual(before,p.tiles);n+=u.length;
   }}console.log('    emplazamientos sobre terreno sin editar:',n);
 });
 check('Patrullas: guardar no repone; un viaje sí. Los refugios no reciben pulsos ni los emiten',()=>{
   game.state.seed=123456789;game.startGame();A.ok(!s.field.robots.length);const home=s.cuerpo, high=s.sistema.bodies.find(q=>q.danger===2);s.cargarCuerpo(high,false);const q=s.field.robots[0];while(q.hp)q.hit();const saved=s.captureState();game.startGame(saved);A.equal(s.field.robots[0].hp,0);A.equal(s.field.wave,0);
   s.progreso=s.todoElProgreso();s.cargarCuerpo(home,true);s.progreso=s.todoElProgreso();s.cargarCuerpo(high,true);A.equal(s.field.robots[0].hp,30);A.equal(s.field.wave,1);
   s.ship.phase='outside';s.player.putOnSurface(s.ship.doorFoot);const sh=s.player.shield;s.field.add(s.player.x,s.player.y-s.player.h*.5,0,0,true,1,s.field.robots[0]);s.field.step(1/60,s);A.equal(s.player.shield,sh);A.ok(!s.field.bolts.length);game.startGame();
 });
};
