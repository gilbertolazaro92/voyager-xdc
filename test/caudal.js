const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {WaterFlow:F,WATER_PERIOD:W,LAVA_PERIOD:L,LAVA_FALL:VERT,LAVA_SPREAD:LAT,WATER_BUDGET:CAP,stepLiquids:step}=m['src/game/water_flow.js'];
  const earth=(w,h)=>({seed:840,widthTiles:w,heightTiles:h,tiles:new Uint8Array(w*h).fill(3)});
  const pair=p=>{p.water=new F(p);p.lava=new F(p,true);p.water.other=p.lava;p.lava.other=p.water;};
  const snaps=p=>[p.water.snapshot(),p.lava.snapshot()];
  function load(p,sw,sl){const c={...p,tiles:p.tiles.slice()};c.water=F.read(c,sw);c.lava=F.read(c,sl,true,c.water);A.ok(c.water&&c.lava);c.water.other=c.lava;return c;}
  function volumes(p,a,b){for(const [f,n] of [[p.water,a],[p.lava,b]]){let tot=0;for(const [k,v] of f.cells){A.ok(Number.isInteger(v)&&v>0&&v<=16&&f.open(k)&&!f.other.at(k));tot+=v;}A.equal(tot,n);}}
  check('caudal: la misma caída avanza al paso 4 para el agua, al 24 y sólo cuatro unidades para la lava; reposo sin visitas',()=>{
    const p=earth(12,9);pair(p);for(const x of [3,8])for(let y=1;y<=7;y++)p.tiles[y*12+x]=0;
    for(const [f,x] of [[p.water,3],[p.lava,8]]){f.put(12+x,16);f.wake(12+x);}
    A.equal(W,4);A.equal(L,24);A.equal(VERT,4);A.equal(LAT,2);
    for(let t=1;t<=L;t++){step(p);A.equal(p.water.at((1+Math.min(6,Math.floor(t/W)))*12+3),16);A.equal(p.lava.at(20),t<L?16:12);A.equal(p.lava.at(32),t<L?0:4);}
    for(let t=0;t<L*16;t++)step(p);A.equal(p.water.at(87),16);A.equal(p.lava.at(92),16);for(let j=0;j<120;j++)A.equal(step(p),0);
    const q=earth(9,5);pair(q);q.tiles[20]=q.tiles[21]=0;q.lava.put(20,16);q.lava.wake(20);for(let i=0;i<L;i++)step(q);A.equal(q.lava.at(20),14);A.equal(q.lava.at(21),2);

  });
  for(const swap of [false,true])check('caudal: se perforan dos depósitos de 32×15; '+(swap?'lava':'agua')+' cruza la costura; copia conjunta exacta',()=>{
    const w=144,p=earth(w,68),idx=(x,y)=>y*w+((x+w)%w);pair(p);
    const labs=[[p.water,swap?52:-17],[p.lava,swap?-17:52]];
    for(const [f,ox] of labs){for(let y=10;y<25;y++)for(let x=0;x<32;x++){let k=idx(x+ox,y);p.tiles[k]=0;f.put(k,16);}
      for(let y=26;y<=60;y++)for(let x=4;x<49;x++)p.tiles[idx(x+ox,y)]=0;
      let k=idx(ox+15,25);p.tiles[k]=0;p.water.opened(k);p.lava.opened(k);}
    let c,t=0,wet=0,hot=0,peak=0;for(;t<140000&&(p.water.active.size||p.lava.active.size);t++){
      const n=step(p);A.ok(n<=CAP);peak=Math.max(peak,n);if(!wet&&!p.water.active.size)wet=t+1;if(!hot&&!p.lava.active.size)hot=t+1;
      if(!(t%121))volumes(p,7680,7680);
      if(t===198){const s=snaps(p);A.ok(s[0].q.length&&s[1].q.length&&s[0].t>0&&s[1].t>0);c=load(p,...s);A.deepEqual(snaps(c),s);}
      else if(c){A.equal(step(c),n);if(!(t%757))A.deepEqual(snaps(c),snaps(p));}
    }
    A.equal(p.water.active.size+p.lava.active.size,0);A.ok(hot>wet&&wet>0);A.equal(peak,CAP);volumes(p,7680,7680);A.deepEqual(snaps(p),snaps(c));
    for(const [f,ox] of labs){const col=Array.from({length:45},(_,x)=>{let sum=0;for(let y=26;y<=60;y++)sum+=f.at(idx(ox+4+x,y));return sum;});A.equal(col.reduce((v,a)=>v+a,0),7680);A.ok(Math.max(...col)-Math.min(...col)<=1);}
    console.log('       cierre compartido:',wet,'pasos para el agua,',hot,'para la lava; máximo',peak,'visitas, 7.680 + 7.680 unidades.');
  });
  check('caudal: contacto directo y vaciado de un paso compartido sin mezcla, duplicados ni reacción sólida',()=>{
    const w=36,p=earth(w,21);pair(p);for(let y=3;y<19;y++)for(let x=2;x<34;x++)p.tiles[y*w+x]=0;
    for(const [f,x0] of [[p.water,13],[p.lava,18]])for(let y=3;y<=11;y++)for(let x=x0;x<x0+5;x++){let k=y*w+x;f.put(k,16);f.wake(k);}
    const orig=Array.from(p.tiles);let n=0,adjacent=false;
    while(n++<20000&&(p.water.active.size||p.lava.active.size)){A.ok(step(p)<=CAP);if(!(n%17)){volumes(p,720,720);if([...p.water.cells.keys()].some(k=>p.lava.at(k+1)||p.lava.at(k+w)||p.lava.at(k-w)))adjacent=true;}}
    A.equal(p.water.active.size+p.lava.active.size,0);A.ok(adjacent);A.deepEqual([...p.tiles],orig);volumes(p,720,720);
  });
  check('caudal: formato de agua 0.53.0, lava con tipo propio; rechazar solape, desfase y cuerpo ajeno sin repoblar',()=>{
    const p=earth(16,10);p.tiles[42]=0;const w=p.water=new F(p);w.put(42,7);w.wake(42);w.step();const l=new F(p,true);l.put(42,7);l.wake(42);const a=w.snapshot(),b=l.snapshot();A.equal(a.k,undefined);A.equal(b.k,'lava');A.deepEqual(F.read(p,a).snapshot(),a);A.equal(F.read(p,b),null);A.equal(F.read(p,a,true),null);A.equal(F.read(p,b,true,w),null);A.equal(F.read(p,{...b,t:L},true),null);A.equal(F.read(p,{...b,seed:0},true),null);
    const s={planet:p,cuerpo:{kind:'planeta',zone:'hot',type:'scorched'}},pick=m['src/game/water_field.js'].surfaceLava;
    for(const own of [{},{lava:b},{lava:{v:77}}])A.equal(pick(s,own,true),null);A.equal(pick(s,null,true),null);s.cuerpo.kind='luna';A.equal(pick(s,null,false),null);
  });
};
