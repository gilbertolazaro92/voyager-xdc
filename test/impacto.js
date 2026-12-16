const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {WaterFlow}=m['src/game/water_flow.js'], {attachSheet,FREEZE_WAIT:WAIT}=m['src/game/ice_sheet.js'], {Player}=m['src/game/player.js'];
  const W=18,H=48,top=24*16,floor=30*16,I=x=>24*W+x;
  function planet(water=null,frost=null,upper=16){const p={seed:321,width:W*16,height:H*16,widthTiles:W,heightTiles:H,tiles:new Uint8Array(W*H),heightMap:new Int16Array(W).fill(30),biomeMap:Array(W).fill('ICE_WASTE'),surfaceAt:()=>floor};p.tiles.fill(7,30*W);for(const wall of [10,16]){p.heightMap[wall]=24;for(let y=24;y<30;y++)p.tiles[y*W+wall]=7;}p.tileAt=(x,y)=>y<0?0:y>=H?9:p.tiles[y*W+(x+W)%W];
    const f=p.water=water?WaterFlow.read(p,water):new WaterFlow(p);if(!water)for(const x of [17,0,1,2,3,4,5,6,7,8,9])for(let y=24;y<30;y++)f.put(y*W+x,y===24?upper:16);
    p.sheet=attachSheet(p,water?{frost}:null,!!water);return p;}
  function drop(p,x,h){const a=new Player(p,x,top-h);a.vx=a.vy=0;a.fallStartY=a.y;a.onGround=false;a.cues=[];a.foley=id=>a.cues.push(id);return a;}
  const step=a=>{a.stride(1/60,0,false,0);a.planet.water.step();a.planet.sheet.step(a);};
  function land(a){let gap=false,i=0;for(;i<1000&&!a.onGround;i++){step(a);if(a.planet.sheet.flash&&!a.onGround&&a.vy>0)gap=true;}A.ok(a.onGround);return gap;}
  check('impacto real de EVA: 4,99 y 5 exactos resisten; 5 + 1/1024 de bloque y 6 se abren bajo las botas',()=>{
    for(const blocks of [4.99,5,5+1/1024,6]){const p=planet(),a=drop(p,5.5*16,blocks*16),mass=p.water.snapshot().mass,delta=blocks>5;A.equal(land(a),delta);A.equal(p.sheet.locked.has(I(5)),!delta);A.equal(p.sheet.locked.size,11-(delta?1:0));A.ok(Math.abs(a.y-(delta?floor:top))<.022);A.equal(a.cues.filter(x=>x==='mineIce').length,delta?1:0);A.equal(a.health,100,'la placa sostiene o tres bloques de agua frenan la caída antes del fondo');A.equal(a.inventory.total(),0);A.equal(p.water.snapshot().mass,mass);}
  });
  check('impacto en la junta cilíndrica: sólo las dos celdas bajo las botas, sin sellar a EVA dentro ni romper la roca de hielo',()=>{
    const p=planet(),a=drop(p,0,6*16);land(a);A.equal(p.sheet.locked.size,9);A.ok(!p.sheet.locked.has(I(17))&&!p.sheet.locked.has(I(0))&&p.sheet.locked.has(I(1)));for(let i=0;i<WAIT*2+5;i++)step(a);A.equal(p.sheet.locked.size,9);
    a.putOnSurface(14.5*16);for(let i=0;i<WAIT+2;i++)step(a);A.equal(p.sheet.locked.size,11);
    const b=drop(p,14.5*16,10*16);b.y=floor-170;b.fallStartY=b.y;const matrix=p.tiles.slice();A.equal(land(b),false);A.equal(b.cues.includes('mineIce'),false);A.deepEqual(p.tiles,matrix);A.equal(p.tileAt(14,30),7);
  });
  check('salir andando de una cornisa: cinco bloques de roca a la placa no rompen por la holgura de colisión; seis sí',()=>{
    for(const h of [5,6]){const p=planet(),wall=16,start=24-h;p.heightMap[wall]=start;for(let y=start;y<24;y++)p.tiles[y*W+wall]=7;
      const a=drop(p,(wall+.5)*16,h*16+.006);a.onGround=true;let out=false,t=0;
      for(;t<600;t++){a.stride(1/60,1,false,0);p.water.step();p.sheet.step(a);if(!a.onGround)out=true;if(out && (a.onGround||a.cues.includes('mineIce')))break;}
      A.ok(out&&t<600);A.equal(a.cues.includes('mineIce'),h>5);A.equal(a.onGround,h===5);A.ok(Math.abs(a.y-top)<.03);A.equal(p.tileAt(wall,start),7);
    }
  });
  check('placa parcial: altura desde el agua, no desde la cuadrícula; subir desde abajo no rompe hielo',()=>{
    for(const h of [80,80.015625]){const p=planet(null,null,9),a=drop(p,3.5*16,h-7);A.equal(p.sheet.topY(I(3)),top+7);A.equal(land(a),h>80);A.ok(Math.abs(a.y-(h>80?floor:top+7))<.022);}
    const p=planet(),a=drop(p,4.5*16,0);a.y=top+16+a.h+2;a.vy=-55;a.fallStartY=top-160;for(let i=0;i<30;i++){a.stride(1/60,0,false,1);p.water.step();p.sheet.step(a);A.ok(a.y>=top+16+a.h-.021);}A.equal(p.sheet.locked.size,11);A.ok(!a.cues.includes('mineIce'));
  });
  check('aterrizaje sobre hielo mixto: se abre la placa pero la roca geológica al mismo nivel todavía sostiene a EVA',()=>{
    const p=planet(),a=drop(p,10*16,96),mat=p.tiles.slice();land(a);A.ok(Math.abs(a.y-top)<.022&&a.onGround);A.equal(a.health,100);A.equal(a.cues.filter(x=>x==='mineIce').length,1);A.ok(!p.sheet.locked.has(I(9))&&p.sheet.locked.has(I(8)));A.deepEqual(p.tiles,mat);
  });
  check('impacto: guardar a media caída preserva el pico y reproduce fase del agua, fractura y vida hasta el fondo',()=>{
    const p=planet(),a=drop(p,4.5*16,6*16);for(let t=0;t<44;t++)step(a);const record=a.snapshot();A.ok(!a.onGround && record.iceApex===top-96);
    const q=planet(p.water.snapshot(),p.sheet.snapshot()),b=drop(q,0,1);b.restore(record);for(let t=0;t<300;t++){step(a);step(b);A.deepEqual([b.x,b.y,b.vy,b.health,b.onGround],[a.x,a.y,a.vy,a.health,a.onGround]);if(!(t%19))A.deepEqual([q.sheet.snapshot(),q.water.snapshot()],[p.sheet.snapshot(),p.water.snapshot()]);}A.ok(!q.sheet.locked.has(I(4)));A.equal(a.health,b.health);
  });
};
