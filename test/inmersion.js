const A=require('node:assert/strict');
module.exports=({m,check})=>{
 const {Player}=m['src/game/player.js'],{WaterFlow:F}=m['src/game/water_flow.js'],{readMedium,paceIn}=m['src/game/liquid_suit.js'];const W=40,H=32,top=160,dt=1/60;
 function lake(n,type='water') {const floor=10+n,p={widthTiles:W,heightTiles:H,width:W*16,height:H*16,seed:88,tiles:new Uint8Array(W*H),surfaceAt:()=>floor*16};p.tiles.fill(3,W*floor);p.tileAt=(x,y)=>y<0?0:y>=H?3:p.tiles[y*W+(x+W)%W];if(type){const f=p[type]=new F(p,type==='lava');for(let j=10;j<floor;j++)for(let i=0;i<W;i++)f.put(j*W+i,16);}return p;}
 const boot=(p,y,x=12*16+8)=>{const a=new Player(p,x,y);a.onGround=false;return a;};
 const tick=(a,dx=0,dy=0,jump=false)=>{a.service(dt);a.stride(dt,dx,jump,Math.max(0,-dy),null,dy);};
 function walk(n,type){const p=lake(n,type),a=boot(p,(10+n)*16);a.onGround=true;for(let i=0;i<240;i++)tick(a,1);return a.vx;}
 check('inmersión: 47,999 / 48 / 48,001 píxeles desde las botas, charco somero, fracción de celda y junta del planeta',()=>{
  const p=lake(8),a=boot(p,top);for(const d of [0,1,12,32,47.999,48,48.001,63]){a.y=top+d;A.equal(readMedium(a).deep,d>=48);A.equal(a.pose().swim,d>=48);}
  a.x=0;a.y=top+48;A.ok(readMedium(a).deep);for(let i=0;i<W;i++)p.water.put(10*W+i,7);A.equal(readMedium(a).depth,39);a.y+=9;A.ok(readMedium(a).deep);p.water.put(12*W,0);A.ok(!readMedium(a).deep,'no contar por encima de una bolsa de aire');
  const sh=lake(3),b=boot(sh,top+48-.003);A.equal(readMedium(b).deep,false);b.onGround=true;A.equal(readMedium(b).deep,true,'contacto con fondo de tres exactos');b.y=top+48+.000009;A.ok(readMedium(b).deep,'tolerancia de apoyo por el otro lado del suelo');
 });
 check('inmersión: vadeo progresivo y marcha en seco íntegra; agua a media bota, cintura y traje entero',()=>{
  let dry=walk(0,null),ankle=walk(1,'water'),waist=walk(2,'water'),swim=walk(4,'water');A.ok(dry>ankle&&ankle>waist&&waist>swim);A.ok(Math.abs(swim/dry-.5)<1e-6);console.log('       marcha: seco / 1 / 2 / 4 bloques de agua:',[dry,ankle,waist,swim].map(x=>x.toFixed(2)).join(' / '),'px/s');
 });
 check('inmersión: arriba/abajo sin combustible, postura animada, sin quemadura; al salir vuelve el jet sólo con orden nueva',()=>{
  const p=lake(10),a=boot(p,top+85);a.jetFuel=43;let y=a.y;for(let j=0;j<45;j++)tick(a,0,-1);A.ok(a.y<y-12&&a.pose().swim);const stroke=a.stroke;y=a.y;for(let j=0;j<60;j++)tick(a,0,1);A.ok(a.y>y+15&&a.stroke!==stroke);A.equal(a.jetFuel,43);A.equal(a.shield,100);A.equal(a.health,100);
  for(let i=0;i<480;i++)tick(a,0,-1);A.ok(Math.abs(a.y-top-12)<.01&&!a.pose().swim);A.equal(a.jetFuel,43);a.x=32;a.y=top-18;tick(a,0,-1);A.equal(a.jetFuel,43);tick(a);tick(a,0,-1);A.ok(a.jetFuel<43&&a.power>0);
 });
 check('inmersión: guardar braceando y repetir 200 pasos preserva posición, brazada, orientación, escudo, energía y caudal',()=>{
  const p=lake(8),a=boot(p,top+89);a.jetFuel=38;for(let i=0;i<28;i++)tick(a,1,-.5);const rec=a.snapshot(),before=p.water.snapshot(),b=boot(p,0);b.restore(rec);A.deepEqual(b.snapshot(),rec);for(let i=0;i<200;i++){const d=i<67?-1:1,y=i%91<46?-.8:.7;tick(a,d,y);tick(b,d,y);A.deepEqual(b.snapshot(),a.snapshot());}A.deepEqual(p.water.snapshot(),before);
 });
 check('inmersión: estar sobre placa no moja las botas; una nave cerrada nunca nada',()=>{
  const p=lake(5),a=boot(p,top);p.water.sheet={locked:new Set(Array.from({length:W},(_,x)=>10*W+x))};A.ok(!readMedium(a).fill);a.y+=16;A.ok(!readMedium(a).fill);a.y+=50;A.ok(readMedium(a).deep);a.carrier={aboard:true};A.equal(readMedium(a).fill,0);A.equal(a.pose().swim,false);
 });
 check('viscosidad: freno de bota y velocidad horizontal/vertical menor que la mitad del agua a igual inmersión',()=>{
   for(const n of [1,2,3,4]){const w=walk(n,'water'),l=walk(n,'lava');A.ok(l<w*.4&&l>0);if(n===4)console.log('       inmersión completa, horizontal: agua',w.toFixed(2),'lava',l.toFixed(2),'px/s');}
   for(const dy of [-1,1]){const speeds=[];for(const k of ['water','lava']){const a=boot(lake(10,k),top+99);a.jetFuel=42;for(let j=0;j<65;j++)tick(a,0,dy);A.ok(a.pose().swim);A.equal(a.jetFuel,42);A.ok(dy*a.vy>0);speeds.push(a.vy);}A.ok(Math.abs(speeds[1]/speeds[0]-.31)<.001);}
 });
 check('quemadura térmica: tangencia de una bota, daño inmediato de salud, sin esperar al nado ni romper escudo',()=>{
   const p=lake(7,'lava'),e=boot(p,top-.001);A.equal(e.heatStep(dt),false);A.equal(e.health,100);e.y=top;A.ok(!readMedium(e).deep&&readMedium(e).fill===0);A.equal(e.heatStep(dt),true);A.ok(e.health<99);A.equal(e.shield,100);
   const first=e.health;e.y=top+16;for(let i=0;i<60;i++)A.equal(e.heatStep(dt),false);A.ok(first-e.health>1.5);e.y=top-1;const clear=e.health;for(let i=0;i<60;i++)A.equal(e.heatStep(dt),false);A.equal(e.health,clear);e.y=top+48;A.ok(readMedium(e).deep);e.carrier={aboard:true};A.equal(e.heatStep(dt),false);A.equal(e.health,clear);A.ok(!readMedium(e).fill);
   for(const k of [null,'water']){const w=boot(lake(9,k),top+92);for(let i=0;i<360;i++)w.heatStep(dt);A.equal(w.health,100);}
 });
 check('quemadura: lengua de lava llega por el lado aunque el eje esté seco; sólo cuenta la columna del pie',()=>{
   const p=lake(2,'lava'),f=p.lava;for(const k of [...f.cells.keys()])f.put(k,0);const e=boot(p,top+16,10*16-7.5);f.put(10*W+10,1);const m=readMedium(e);A.ok(m.hot&&m.lava>0&&m.depth===0);A.ok(e.heatStep(dt));e.x-=1;const h=e.health;A.equal(e.heatStep(dt),false);A.equal(e.health,h);
 });
 check('quemadura: guardar y cargar sumergida no duplica la quemadura de entrada ni olvida el compás',()=>{
   const p=lake(10,'lava'),a=boot(p,top+91),b=boot(p,0);for(let i=0;i<37;i++){tick(a,1,-1);a.heatStep(dt);}const saved=a.snapshot();A.equal(saved.burn,1);b.restore(saved);A.deepEqual(b.snapshot(),saved);
   for(let i=0;i<80;i++){for(const actor of [a,b]){tick(actor,-1,1);A.equal(actor.heatStep(dt),false);}A.deepEqual(a.snapshot(),b.snapshot());}A.ok(b.health<saved.health);delete saved.burn;b.restore(saved);A.equal(b.heatStep(dt),true,'un guardado anterior no tenía calor activo');
 });

 check('orilla: salir braceando en diagonal sobre el borde real sin encender el jet ni atravesar un muro de dos bloques',()=>{
   for(const k of ['water','lava'])for(const wall of [0,2]){const p=lake(7,k),f=p[k];for(let j=10-wall;j<17;j++)for(let i=0;i<=9;i++){p.tiles[j*W+i]=3;f.put(j*W+i,0);}const e=boot(p,top+67,11.1*16);e.jetFuel=70;
     for(let j=0;j<700;j++){tick(e,-1,-1);if(e.x<9.45*16)break;}if(wall)A.ok(e.x>=10*16+e.w/2-.02);else{A.ok(e.x<9.45*16);A.equal(e.jetFuel>=70,true);A.ok(!readMedium(e).fill);}A.ok(!e.jetActive);}
 });

};
