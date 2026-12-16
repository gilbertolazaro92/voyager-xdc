const A=require('node:assert/strict');
module.exports=({m,check})=>{
 const {Player}=m['src/game/player.js'],{WaterFlow}=m['src/game/water_flow.js'];
 const {SOOT_SECONDS,SEAM_SECONDS,flameRoots,airForFlame,readScorch}=m['src/game/scorch.js'];
 const M=m['src/game/eva_model.js'].SpriteEVA,dt=1/60,W=24,H=30,top=160;
 function basin(){const p={widthTiles:W,heightTiles:H,width:W*16,height:H*16,seed:88,tiles:new Uint8Array(W*H),surfaceAt:()=>320};p.tiles.fill(3,W*20);p.tileAt=(x,y)=>y<0?0:y>=H?3:p.tiles[y*W+(x%W+W)%W];p.lava=new WaterFlow(p,true);return p;}
 function full(p){for(let j=10;j<20;j++)for(let i=0;i<W;i++)p.lava.put(j*W+i,16);}
 const rig=a=>M.plates(a.pose(0)),roots=a=>flameRoots(a,rig(a)),live=a=>(a.scorch||[]).map((n,i)=>n>0?i:-1).filter(i=>i>=0);
 const step=(a,n)=>{for(let i=0;i<n;i++){a.service(dt);a.heatStep(dt);}};
 check('quemadura 1+2+4: la bota tangente enciende su junta y dos bocas reales; no se carboniza el casco',()=>{
  const p=basin();full(p);const e=new Player(p,168,top-.001);step(e,1);A.equal(e.scorch,null);e.y=top;step(e,1);A.ok(live(e).length>0&&live(e).every(i=>i<=1));A.ok(roots(e).length===2&&roots(e).every(v=>v.y===top));A.ok(e.health<99);A.equal(e.shield,100);A.equal(roots(e)[0].x<roots(e)[1].x,true);
  e.y=top+26;step(e,1);A.ok(live(e).length>3&&!live(e).includes(M.plateCount-1));A.ok(roots(e).every(v=>v.y===top));
 });
 check('quemadura: separación real en dos niveles parciales y costura cilíndrica; no dibujar fuego a través de sólidos ni agua',()=>{
  const p=basin(),e=new Player(p,0,top+15);p.lava.put(10*W+W-1,8);p.lava.put(10*W,16);step(e,1);let r=roots(e);A.equal(r.length,2);A.ok(r[0].x<0&&r[1].x>=0);A.deepEqual(r.map(v=>v.y),[top+8,top]);for(const v of r){A.ok(airForFlame(p,v.x,v.y-.01));A.equal(airForFlame(p,v.x,v.y+.01),false);}
  p.tiles[9*W]=3;r=roots(e);A.ok(r.length===2&&r.every(v=>v.x<0));p.tiles[9*W]=0;p.water=new WaterFlow(p);p.water.put(9*W,16);A.ok(roots(e).every(v=>v.x<0));
 });
 check('quemadura: inmersión completa conserva placas calientes, pero ni una llama bajo el nivel ni una llama sin contacto',()=>{
  const p=basin();full(p);const e=new Player(p,150,top+85);step(e,1);A.ok(e.pose().swim&&live(e).length>=12);A.equal(roots(e).length,0);const snap=p.lava.snapshot();e.y=top-1;step(e,1);A.equal(e.inLava,false);A.equal(roots(e).length,0);A.deepEqual(p.lava.snapshot(),snap);
 });
 check('quemadura: salida sin daño extra, las juntas se enfrían en 1,15 s y ninguna marca sobrevive 2,4 s; reentrada sólo una vez',()=>{
  const p=basin();full(p);const e=new Player(p,150,top+16);step(e,30);const h=e.health,f=e.jetFuel;e.y=top-3;step(e,69);A.ok(Math.max(...e.scorch)<=SOOT_SECONDS-SEAM_SECONDS+1e-9);A.equal(e.health,h);step(e,74);A.ok(live(e).length>0);step(e,1);A.equal(e.scorch,null);A.ok(!('scorch' in e.snapshot()));A.equal(e.health,h);A.equal(e.jetFuel,f);e.y=top+.001;A.ok(e.heatStep(dt));A.equal(e.heatStep(dt),false);
 });
 check('quemadura: el residuo sigue a las articulaciones al nadar y girar, y sobrevive guardar/recargar sin alterar los relojes',()=>{
  const p=basin();full(p);const a=new Player(p,100,top+84);step(a,2);const ps=a.pose(0),right=M.plates({...ps,direction:1}),left=M.plates({...ps,direction:-1});A.equal(right.length,M.plateCount);A.ok(left.every((q,i)=>q.x===-right[i].x&&q.y===right[i].y));A.notDeepEqual(M.plates({...ps,swim:true,stroke:2.2}),right);
  a.y=top-25;step(a,29);const saved=a.snapshot(),b=new Player(p,4,20);b.restore(saved);A.deepEqual(b.snapshot(),saved);for(let j=0;j<140;j++){step(a,1);step(b,1);A.deepEqual(a.snapshot(),b.snapshot());}A.equal(b.scorch,null);
  for(const o of [null,{v:3,p:[]},{v:1,p:[1]},{v:1,p:Array(M.plateCount).fill(44)},{v:1,p:Array(M.plateCount).fill(NaN)}])A.equal(readScorch(o),null);
 });
 check('quemadura: una partida .7 ya caliente sólo recupera el aspecto; agua, cabina y reaparición no producen quemaduras',()=>{
  const p=basin();full(p);const a=new Player(p,168,top+20);step(a,1);const old=a.snapshot();delete old.scorch;const b=new Player(p,0,0);b.restore(old);A.ok(b.inLava&&live(b).length);A.equal(b.health,old.health);A.equal(b.heatStep(dt),false);b.carrier={aboard:true};step(b,1);A.equal(b.scorch,null);A.equal(roots(b).length,0);
  const w=basin();w.water=w.lava;w.lava=null;const c=new Player(w,168,top+42);step(c,90);A.equal(c.scorch,null);A.equal(c.health,100);a.putOnSurface(20);A.equal(a.scorch,null);A.equal(a.inLava,false);
 });
};
