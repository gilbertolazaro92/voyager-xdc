const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {WaterFlow:F,stepLiquids}=m['src/game/water_flow.js'], {attachSheet,FREEZE_WAIT:WAIT,FREEZE_BUDGET:B}=m['src/game/ice_sheet.js'];
  const {occupied}=m['src/game/actor_terrain.js'];
  function land(w,h,floor){const p={seed:873,widthTiles:w,heightTiles:h,width:w*16,heightMap:new Int16Array(w).fill(floor),biomeMap:Array(w).fill('TUNDRA'),tiles:new Uint8Array(w*h)};
    p.tiles.fill(3,floor*w);p.tileAt=(x,y)=>y<0?0:y>=h?9:p.tiles[y*w+(x+w)%w];return p;}
  function put(p,x,first,last,top=16){for(let y=first;y<=last;y++)p.water.put(y*p.widthTiles+x,y===first?top:16);}
  const copy=p=>{const r={...p};r.water=F.read(r,p.water.snapshot());r.sheet=attachSheet(r,{frost:p.sheet.snapshot()},true);return r;};
  const advance=(p,a=null)=>{stepLiquids(p);return p.sheet.step(a);};
  check('banquisa: una sola fila fría al aire, incluso una fracción; no cristaliza la cueva, el bioma templado ni la lava',()=>{
    const p=land(15,16,9),w=p.widthTiles;const f=p.water=new F(p);p.biomeMap[3]='PRAIRIE';p.biomeMap[2]='ICE_WASTE';
    p.tiles[4*w+5]=3;p.heightMap[5]=4;for(const x of [1,2,3,5,6])put(p,x,6,8,x===2?9:16);f.put(4*w+7,16);
    const snap=f.snapshot();const s=p.sheet=attachSheet(p,null,false);A.deepEqual([...s.locked].sort((a,b)=>a-b),[6*w+1,6*w+2,6*w+6]);A.equal(occupied(p,2.5*16,6*16+6,8,20),false);A.equal(occupied(p,2.5*16,6*16+7.05,8,20),true);
    A.equal(p.tileAt(2,6),0);A.equal(s.surface(2*16,3*16),6*16+7);A.equal(s.intersects(2.5*16,8*16+4,8,4),false);A.deepEqual(f.snapshot(),snap);
    for(let i=0;i<WAIT+8;i++)s.step(null);A.equal(s.wait.size,0);A.equal(s.locked.size,3);
    A.equal(attachSheet({...p,water:null,lava:new F(p,true)},null,false),null);
  });
  check('banquisa: una cascada no congela durante la caída o el reparto; sólo solidifica después del reposo',()=>{
    const p=land(12,17,14),w=p.widthTiles,f=p.water=new F(p);for(let y=0;y<14;y++)for(let x=0;x<w;x++)if(x!==6)p.tiles[y*w+x]=3;
    f.put(6+w,16);f.wake(6+w);p.sheet=attachSheet(p,null,false);let n=0;
    while(f.active.size&&n++<500){advance(p);A.equal(p.sheet.locked.size,0);}A.equal(f.active.size,0);A.ok(n>30);
    const top=13*w+6;A.equal(f.at(top),16);while(p.sheet.clock<WAIT-1)advance(p);A.equal(p.sheet.locked.size,0);advance(p);A.ok(p.sheet.locked.has(top));A.equal(f.snapshot().mass,16);
  });
  check('banquisa: 64 columnas comparten un presupuesto de 4; recargar en mitad de la cola conserva el orden',()=>{
    const p=land(64,14,9);p.water=new F(p);for(let x=0;x<64;x++)put(p,x,6,8);p.sheet=attachSheet(p,{},true);for(let t=0;t<WAIT-1;t++)A.equal(advance(p),0);
    A.equal(advance(p),B);const b=copy(p);let peak=0;for(let t=0;t<80;t++){const n=advance(p);A.equal(advance(b),n);peak=Math.max(peak,n);A.deepEqual(p.sheet.snapshot(),b.sheet.snapshot());}
    A.equal(peak,B);A.equal(p.sheet.locked.size,64);A.equal(p.sheet.wait.size,0);A.equal(advance(p),0);A.equal(p.water.snapshot().mass,3072);A.equal(p.sheet.surface(-6,6),96);A.equal(p.sheet.surface(1018,1030),96);
  });
  check('banquisa: una ranura sin costra no atrapa a EVA en su columna, ni siquiera debajo del borde en agua profunda',()=>{
    const p=land(10,18,14);p.water=new F(p);for(const x of [0,9])put(p,x,7,13);p.sheet=attachSheet(p,{},true);const a={x:0,w:16,h:40,y:14*16};
    for(let i=0;i<WAIT*3;i++)advance(p,a);A.equal(p.sheet.locked.size,0);a.x=50;for(let i=0;i<WAIT;i++)advance(p,a);A.equal(p.sheet.locked.size,2);A.equal(p.water.active.size,0);
    const q=p.sheet.snapshot(),w=p.water.snapshot();for(const bad of [{...q,seed:999},{...q,c:[q.c[0],q.c[0]]},{...q,c:[-1]},{...q,q:[[0,500]]},{...q,c:[],q:[[9,3],[0,1]]}]){const f=F.read(p,w),s=attachSheet({...p,water:f},{frost:bad},true);A.equal(s.locked.size,0);A.deepEqual(f.snapshot(),w);}
  });
  check('banquisa: desaguar 480 bloques a través de la costura; sin tapa en el aire, masa perdida ni hielo en la cámara bajo techo',()=>{
    const width=96,p=land(width,75,10),f=p.water=new F(p),I=(x,y)=>y*width+(x-17+width)%width;
    for(let x=0;x<32;x++){const col=I(x,0);p.heightMap[col]=25;for(let y=10;y<25;y++){let k=I(x,y);p.tiles[k]=0;f.put(k,16);}}
    for(let y=26;y<=60;y++)for(let x=4;x<49;x++)p.tiles[I(x,y)]=0;
    const ice=p.sheet=attachSheet(p,null,false);A.equal(ice.locked.size,32);const plug=I(15,25),col=plug%width;p.tiles[plug]=0;ice.terrain(col,25);p.heightMap[col]=61;f.opened(plug);
    let n=0,peak=0;for(;n<25000&&(f.active.size||ice.wait.size);n++){A.ok(stepLiquids(p)<=48);peak=Math.max(peak,ice.step(null));if(n%117===0)A.equal(f.snapshot().mass,7680);}
    A.equal(f.active.size+ice.wait.size,0);A.ok(peak<=B);A.ok([...f.cells.keys()].every(k=>Math.floor(k/width)>=26));A.ok([...ice.locked].every(k=>k%width===col));A.equal(f.snapshot().mass,7680);
    console.log('       7.680 unidades, 32 placas iniciales; reposo tras',n,'pasos, máximo',peak,'columnas térmicas por paso.');
  });
};
