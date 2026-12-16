const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {WaterFlow,WATER_BUDGET,WATER_PERIOD}=m['src/game/water_flow.js'];
  const base=(w,h)=>({seed:876,widthTiles:w,heightTiles:h,tiles:new Uint8Array(w*h).fill(3)});
  const volume=f=>[...f.cells.values()].reduce((a,b)=>a+b,0), stable=f=>{let n=0;while(f.active.size&&++n<16000)f.step();A.equal(f.active.size,0);};
  check('agua: caída prioritaria, piso y pared estancos, reparto plano, ningún trabajo en reposo',()=>{
    const p=base(16,16),w=p.widthTiles,f=new WaterFlow(p);for(let y=1;y<=9;y++)for(let x=2;x<13;x++)p.tiles[y*w+x]=0;
    f.put(1*w+7,16);f.wake(w+7);A.equal(f.step(),0);A.equal(f.step(),0);A.equal(f.step(),0);A.equal(f.step(),1);A.equal(f.at(2*w+7),16);
    for(let y=1;y<=6;y++){f.put(y*w+6,16);f.wake(y*w+6);} stable(f);const levels=Array.from({length:11},(_,i)=>f.at(9*w+2+i));
    A.equal(volume(f),112);A.ok(Math.max(...levels)-Math.min(...levels)<=1,levels);A.equal(Math.min(...levels),10);
    for(const k of f.cells.keys())A.ok(k>=9*w+2&&k<=9*w+12);
    for(let i=0;i<240;i++)A.equal(f.step(),0);
  });
  for(const ox of [7,-17])check('agua: depósito 32×15, 7.680 unidades y copia exacta a medio derrame '+(ox<0?'en la costura':'lejos de la costura'),()=>{
    const p=base(96,80),w=p.widthTiles,I=(x,y)=>y*w+(x+ox+w)%w,f=new WaterFlow(p);
    for(let y=10;y<25;y++)for(let x=0;x<32;x++){let k=I(x,y);p.tiles[k]=0;f.put(k,16);}
    for(let y=26;y<=60;y++)for(let x=4;x<49;x++)p.tiles[I(x,y)]=0;
    const plug=I(15,25);p.tiles[plug]=0;f.opened(plug);let count=0,peak=0,clone=null;
    for(;count<16000&&f.active.size;count++){
      peak=Math.max(peak,f.step());A.equal(volume(f),7680);
      if(count===118){const snap=JSON.stringify(f.snapshot()); clone=WaterFlow.read(p,JSON.parse(snap));A.ok(clone);A.ok(clone.phase>0);A.equal(JSON.stringify(clone.snapshot()),snap);}
      else if(clone){A.equal(clone.step()<=WATER_BUDGET,true);if(count%79===0)A.deepEqual(clone.snapshot(),f.snapshot());}
    }
    A.equal(f.active.size,0);A.equal(volume(f),7680);A.equal(peak,WATER_BUDGET);A.deepEqual(f.snapshot(),clone.snapshot());
    let bottom=Array.from({length:45},(_,i)=>{let h=0;for(let y=26;y<=60;y++)h+=f.at(I(i+4,y));return h;});
    A.ok(Math.max(...bottom)-Math.min(...bottom)<=1,bottom);A.ok([...f.cells.keys()].every(k=>Math.floor(k/w)>=26 && f.open(k)));
  });
  check('agua: 60 relieves irregulares sobre cilindros, sin crear volumen, atravesar paredes ni quedarse oscilando',()=>{
    for(let seed=0;seed<60;seed++) {
      let z=6301+seed;const rnd=()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296);
      const p=base(42,30);p.seed=seed;p.tiles=Uint8Array.from(p.tiles,(_,k)=>k>=42*29 || rnd()<.2 ? 3:0);
      const f=new WaterFlow(p);let mass=0,n=0;
      for(let k=0;k<600;k++) if(f.open(k) && rnd()<.15){let u=1+(rnd()*16|0);f.put(k,u);f.wake(k);mass+=u;}
      for(;n<1000 && f.active.size;n++){A.ok(f.tick()<=WATER_BUDGET);A.equal(volume(f),mass);}
      A.equal(f.active.size,0);A.ok([...f.cells].every(([k,v])=>f.open(k)&&v>=1&&v<=16));A.equal(f.snapshot().mass,mass);
    }
  });
  check('agua: registro dañado, masa falsa, repetición o semilla ajena no rellenan el planeta ni tocan terreno',()=>{
    const p=base(8,6),f=new WaterFlow(p);p.tiles[8]=p.tiles[16]=0;f.put(8,16);f.wake(8);const s=f.snapshot(),tiles=Array.from(p.tiles);
    for(const bad of [{...s,seed:0},{...s,w:99},{...s,v:2},{...s,mass:18},{...s,q:[8,8]},{...s,q:[799]},{...s,c:s.c+'.f'},{...s,c:'xyz-'},{...s,c:'1'},{...s,t:WATER_PERIOD}])A.equal(WaterFlow.read(p,bad),null);
    A.deepEqual(Array.from(p.tiles),tiles);const empty=new WaterFlow(p);A.ok(WaterFlow.read(p,empty.snapshot()));
  });
  check('agua: planeta visitado o ranura antigua sin registro no se resembran, tampoco una estación o un cuerpo caliente',()=>{
    const p=base(8,6),s={planet:p,cuerpo:{kind:'planeta',type:'garden'}},fn=m['src/game/water_field.js'].surfaceWater;
    A.equal(fn(s,{},false),null);A.equal(fn(s,null,true),null);A.equal(fn(s,{water:{v:87}},true),null);
    s.cuerpo.type='scorched';A.equal(fn(s,null,false),null);s.cuerpo.kind='estacion';A.equal(fn(s,null,false),null);
  });
};
