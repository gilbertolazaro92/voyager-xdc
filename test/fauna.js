const A=require('node:assert/strict');
module.exports=({m,check})=>{
 const mod=n=>m['src/game/'+n+'.js'],{Planet}=mod('world'),{Ship}=mod('ship'),{makeSystem}=mod('starsystem'),{wrap,wrapDelta}=mod('util'),{PrairieLife,grassWeather}=mod('prairie_life'),{meadowSites,meadowFloor,perchValid}=mod('prairie_sites');
 const fixture=()=>{
  const n=160,h=224,p={type:'garden',seed:4,width:n*16,widthTiles:n,spawnX:800,trees:[],biomeMap:Array(n).fill('PRAIRIE'),heightMap:Array(n).fill(h/16),surfaceAt(x){return 16*this.heightMap[wrap(Math.floor(x/16),n)];},biomeAt(){return 'PRAIRIE';},tileAt(x,y){return y>=this.heightMap[wrap(x,n)]?1:0;},tileAtPx(x,y){return this.tileAt(Math.floor(x/16),Math.floor(y/16));}};
  const b={kind:'planeta',type:'garden'},L=new PrairieLife(p,b,800),g=L.groups[0],s={clima:{tipo:'lluvia',activo:false,t:0,proximo:25,intensidad:0},player:{x:wrap(g.site.x-110,p.width),y:h,h:48},ship:{x:800,state:'landed',free:true}},view={w:480,h:270};
  const step=n=>{while(n-->0)L.step(1/60,s,view);};return {s,p,b,L,g,step};
 };
 check('Pradera: censo, cinco animales por claro, solo en pradera habitable y nunca en el desembarco; 0–2 territorios reproducibles',()=>{
  let plots=0,two=0,empty=0;
  for(let i=0;i<96;i++){const sys=makeSystem(i===0?123456789:i*171257+19);
   for(const b of sys.bodies){if(b.type!=='garden'){A.deepEqual(meadowSites({type:b.type},b,0),[]);continue;}
    const p=new Planet(b),sh=new Ship(p,p.spawnX+96),x=sh.berth(sh.x),old=[...p.tiles],L=new PrairieLife(p,b,x);
    const rec=L.groups.map(g=>g.site);A.deepEqual(rec,meadowSites(p,b,x));A.ok(rec.length<=2);plots+=rec.length;if(!rec.length)empty++;if(rec.length===2){two++;A.ok(Math.abs(wrapDelta(rec[0].x,rec[1].x,p.width))>=640);}
    for(const g of L.groups){A.deepEqual(g.herd.map(a=>a.young),[false,false,true]);A.equal(g.birds.length,2);for(let j=-6;j<=6;j++)A.equal(p.biomeAt(g.site.x+j*16),'PRAIRIE');A.ok(Math.abs(wrapDelta(x,g.site.x,p.width))>=272);}
    A.deepEqual([...p.tiles],old);A.deepEqual(meadowSites(p,{kind:'luna',type:'garden'},x),[]);
   }
  }A.ok(plots>=25&&two>0&&empty>0);console.log('    claros censados:',plots,'· mundos con dos:',two);
 });
 check('Pradera: cuatro segundos de anticipo real; la cría queda entre los adultos bajo lluvia y las velarias pliegan sobre dos apoyos',()=>{
  const {g,s,p,step}=fixture(),w=s.clima;step(120);A.ok(g.active&&g.birds.every(b=>b.mode==='planeo'));w.t=20.999;step(1);A.ok(g.birds.every(b=>!b.perch));w.t=21;A.ok(grassWeather(w).soon);step(1);A.ok(g.birds.every(b=>b.mode==='descenso'));step(238);A.ok(g.birds.every(b=>b.mode==='posada'&&b.fold>.95&&perchValid(p,g.site,b.perch)));A.notEqual(g.birds[0].perch.u,g.birds[1].perch.u);A.ok(g.herd.every(a=>a.mode==='pasto'));
  w.activo=true;w.t=0;w.intensidad=.006;step(1);A.ok(g.birds.every(b=>b.mode==='posada')&&!g.closed);w.intensidad=.4;step(210);A.ok(g.closed);A.ok(g.herd.every(a=>a.mode==='corro'));A.ok(g.herd[0].u<g.herd[2].u&&g.herd[1].u>g.herd[2].u&&g.herd[1].u-g.herd[0].u<47);
  w.activo=false;w.proximo=90;w.intensidad=.20;step(12);A.ok(g.birds.some(b=>b.mode==='planeo')&&g.birds.some(b=>b.mode==='posada'));w.intensidad=.01;step(180);A.ok(g.birds.every(b=>b.fold===0&&!b.perch));A.ok(g.herd.every(a=>a.mode==='pasto'));
  for(const tipo of ['nieve','arena','polvo'])A.deepEqual(grassWeather({...w,tipo,activo:true,intensidad:1}),{soon:false,rain:false,wet:0});
 });
 check('Pradera: cautela, cambio de posadero, apoyo excavado y construcción sin invadir suelo ni edificios',()=>{
  const {g,s,p,step}=fixture(),w=s.clima;w.activo=true;w.intensidad=1;step(300);s.player.x=wrap(g.site.x-31,p.width);step(120);A.equal(g.herd[0].mode,'resguardo');A.ok(g.herd[0].u> -31&&g.herd[0].u<g.herd[2].u);
  const bird=g.birds[1],q=bird.perch;s.player.x=q.x;s.player.y=q.y+12;step(1);A.equal(bird.mode,'traslado');A.ok(!bird.perch||Math.hypot(bird.perch.u-q.u,bird.perch.y-q.y)>=25);
  s.player.x=wrap(g.site.x-128,p.width);s.player.y=g.site.y;step(300);const r=bird.perch;A.ok(r);p.heightMap[wrap(Math.floor(r.x/16),p.widthTiles)]+=3;step(1);A.ok(!perchValid(p,g.site,r));A.notDeepEqual(bird.perch,r);
  for(let j=-6;j<=6;j++)p.heightMap[wrap(g.site.tx+j,p.widthTiles)]+=6;step(60);A.ok(g.herd.every(a=>a.hidden));A.ok(g.birds.every(b=>!b.perch||perchValid(p,g.site,b.perch))&&bird.perch!==r);A.equal(meadowFloor(p,g.site,0),null);
  s.hab={x:g.site.x};step(1);A.ok(!g.active);s.hab=null;s.ship.x=g.site.x;step(1);A.ok(!g.active);
 });
 check('Velaria: la misma ave recorre toda la cinta fuera de cámara, sin crear parejas al cruzar x=0',()=>{
   const {s,p,L,g,step}=fixture();s.clima=null;s.player.x=wrap(g.site.x+p.width/2,p.width);const a=g.birds[1],visited=new Set(),id0=L.flock.length;let seam=0,old=a.x;for(let i=0;i<5400;i++){step(1);visited.add(Math.floor(a.x/16));if(a.x<old-100)seam++;A.ok(Math.abs(wrapDelta(a.x,old,p.width))<2);old=a.x;}A.equal(visited.size,p.widthTiles);A.ok(seam>0&&!g.active&&g.clock>=0);A.ok(g.birds[1]===a&&L.flock.includes(a)&&L.flock.length===id0);
 });
 check('Pradera: el cuerpo se apoya en las tres pezuñas, no en el borde de un escalón que todavía no pisa',()=>{
  const b=mod('starsystem').makeSystem(1541332).porId.P2,p=new Planet(b),sh=new Ship(p,p.spawnX+96),L=new PrairieLife(p,b,sh.berth(sh.x)),g=L.groups.find(o=>o.site.tx===325);
  const s={ship:sh,clima:{tipo:'lluvia',activo:false,t:0,proximo:25,intensidad:0},player:{x:g.site.x-88,y:g.site.y,h:48}},hoof=mod('prairie_life').reedHoof;
  let edges=0,split=0;
  for(let i=0;i<1200;i++){L.step(1/60,s,{w:480,h:270});for(const a of g.herd){
   const ys=[[-11,0],[1,2.1],[12,4.2]].map(([t,ph])=>p.surfaceAt(a.x+a.dir*hoof(a,t,ph))),hi=Math.min(...ys),lo=Math.max(...ys);
   if(hi===lo){A.equal(a.y,hi);if(meadowFloor(p,g.site,a.u,a.young?9:15)<hi)edges++;}
   else{split++;A.ok(hi<=a.y&&a.y<=lo);}
  }}A.ok(edges>0&&split>0);
 });
 check('Pradera: costura del planeta, grupo lejano dormido, sin RNG compartido ni contador de fauna en ranura',()=>{
  const {g,s,p,L,step}=fixture();let delta=8-g.site.x;g.site.x=8;g.site.tx=0;for(const a of [...g.herd,...g.birds])a.x=wrap(a.x+delta,p.width);s.player.x=p.width-24;s.player.y=g.site.y;step(150);A.ok(g.active&&g.close);A.ok(g.herd.some(a=>a.x>p.width-80)&&g.herd.some(a=>a.x<80));
  s.player.x=p.width/2;step(1);const last=g.clock;step(180);A.equal(g.clock,last);A.ok(!g.active);A.ok(!('save' in L));
 });
};
