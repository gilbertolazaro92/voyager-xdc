/** Dos paquetes de juego, mismas semillas y rampa real. No usa cuotas para contar hallazgos.
 * El lanzador comparar_horizontes.py lee el componente interno de cada XDC en un directorio temporal. */
const A=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const [html,out,num='96']=process.argv.slice(2),src=fs.readFileSync(html,'utf8').split('var __modules = {};')[1].split('/* ---- src/main.js (arranque)')[0];
const mods=Function('var __modules={};'+src+';return __modules')(),M=n=>mods['src/game/'+n+'.js'];
const {makeGalaxy,systemFor,chartedSystem}=M('galaxy'),{Planet,TILE:T,THERMOXITE,IOLITE}=M('world'),{Ship}=M('ship'),{wrapDelta}=M('util'),{fieldLayout,homeHosts}=M('field_layout'),{placeVestiges}=M('vestige_sites'),{fillVestiges}=M('vestige_chest'),{surfaceWater,surfaceLava}=M('water_field');
const trails=process.argv[5]==='rastros',beacons=trails||process.argv[5]==='baliza';
function report(sys,star,b){
 const p=new Planet(b),ship=new Ship(p,p.spawnX+6*T),s={sistema:sys,cuerpo:b,starId:star,planet:p,ship,...fieldLayout(sys,b,p,ship)};
 p.ruins=s.ruins=fillVestiges(placeVestiges(s,null,null,star==='G00'?homeHosts(s):null),b.seed);
 p.water=surfaceWater(s,null,false);p.lava=surfaceLava(s,null,false);const extended=b.baseWidth<b.widthTiles;
 if(extended)s.fauna?.settle(s,null,false);
 if(beacons)p.sheet=M('ice_sheet').attachSheet(p,null,false);
 ship.x=ship.berth(ship.x);const foot=ship.doorFoot-18;const w=p.widthTiles;
 const q=beacons && M('ice_beacon') ? p.beacon=M('ice_beacon').placeBeacon(s,null,null) : null;
 let bg=null;
 if(q){
   A.equal(b.type,'frozen');A.equal(b.kind,'planeta');A.ok(extended);A.equal(p.biomeMap[q.end],'ICE_WASTE');
   A.equal(p.surfaceY[q.end],(q.row-1)*T);A.ok(p.tileAt(q.end,q.row)&&p.tileAt(q.end,q.row+1));A.equal(M('ice_beacon').uncovered(p),false);
   for(let dx=Math.min(0,q.lead)-2;dx<=Math.max(0,q.lead)+2;dx++){
     const i=(q.tx+dx+w)%w,x=(i+.5)*T;A.ok(!p.sheet?.cols.has(i));A.ok(!p.water||![...p.water.cells.keys()].some(k=>k%w===i));
     A.ok(!s.ruins.some(r=>Math.abs(wrapDelta(r.x,x,p.width))<=128));A.ok(![...s.veins,...s.heatVeins].some(r=>Math.abs(wrapDelta(r.x,x,p.width))<=48));
   }
   A.equal(ship.overHab(),false);const lab=s.ruins.find(r=>r.id===q.lab);A.equal(!!lab,s.ruins.some(r=>r.kind==='lab'));
   bg={tx:q.tx,end:q.end,lead:q.lead,row:q.row,lab:lab?.id||null,mast:wrapDelta(foot,q.x,p.width)/T};
 }
 // Una cuenca conectada, incluso si cruza x=0, es UN punto; toda su orilla sirve para medir distancias.
 const points=[],by={lab:0,dome:0,water:0,lava:0,meadow:0};
 for(const q of s.ruins){A.ok(q.chests.length&&q.guard);A.ok(p.tileAtPx(q.doorX,q.door+.1));A.ok(!p.tileAtPx(q.doorX,q.door-1));points.push(q.clueX??q.doorX);by[q.kind]++;}
 for(const [k,f] of [['water',p.water],['lava',p.lava]])if(f){const pool=new Set(f.cells.keys());while(pool.size){const first=pool.values().next().value,todo=[first],xs=new Set();pool.delete(first);while(todo.length){const j=todo.pop();A.equal(p.tiles[j],0);A.ok(f.at(j)>0);xs.add(j%w);for(const a of [j-f.w,j+f.w,f.side(j,-1),f.side(j,1)])if(pool.delete(a))todo.push(a);}by[k]++;for(const col of xs)points.push((col+.5)*T);}}
 for(const g of s.fauna?.groups||[]){A.equal(g.herd.length,3);A.equal(g.birds.length,2);points.push(g.site.x);by.meadow++;}
 const near=points.length ? Math.min(...points.map(x=>Math.abs(wrapDelta(foot,x,p.width))/T)) : null;
 const cols=[...new Set(points.map(x=>((Math.floor(x/T)%w)+w)%w))].sort((a,b)=>a-b);
 const gap=cols.length?Math.max(cols[0]+w-cols.at(-1),...cols.slice(1).map((x,i)=>x-cols[i])):w;
 const io=s.veins.filter(q=>p.tileAt(q.tx,q.ty)===IOLITE).length,heat=s.heatVeins.filter(q=>p.tileAt(q.tx,q.ty)===THERMOXITE).length;
 A.equal(io,s.veins.length);A.equal(heat,s.heatVeins.length);A.equal(p.surfaceAt(0),p.surfaceAt(p.width));A.ok(Math.abs(p.heightMap[0]-p.heightMap[w-1])<=2);
 let links=[];
 if(trails&&M('field_notes')){
   const F=M('field_notes'),network=p.notes=F.fieldNotes(s,null,null,false),real=new Map(s.ruins.map(u=>[u.id,u.kind]));if(q)real.set('B:'+q.tx,'beacon');
   if(network){for(const r of network.values()){A.notEqual(r.from.id,r.to.id);A.equal(real.get(r.from.id),r.from.kind);A.equal(real.get(r.to.id),r.to.kind);A.ok(!r.read);links.push([r.from.kind,r.to.kind,r.to.id]);}const rec=F.writeNotes(s);p.notes=F.fieldNotes(s,{fieldNotes:rec},null,true);A.deepEqual(F.writeNotes(s),rec);}
 }
 const hash=createHash('sha256').update(p.tiles).update(JSON.stringify([p.biomeMap,p.trees,p.plants,foot,s.ruins.map(q=>[q.id,q.door,q.guard.hp,q.chests.map(c=>[c.cr,c.bag.toJSON()])]),s.field.robots.map(q=>[q.id,q.base]),p.water?.snapshot(),p.lava?.snapshot(),(s.fauna?.groups||[]).map(g=>g.site.tx)])).digest('hex');
 return {...(trails?{links}:{}),w,by,near,gap,io,heat,hash,foot:foot/T,...(beacons?{extended,frost:p.sheet?.snapshot()||null,beacon:bg}:{})};
}
const rows=[];for(let i=0;i<+num;i++){
 const fixed=[82,74,141,105,571,1389,123456789,43670554,1541332,68160305],root=i<fixed.length?fixed[i]:(Math.imul(i,2654435761)^0x2f7a13b5)>>>0,star=makeGalaxy(root).stars[i>=fixed.length&&i%3===2?1+i*7%31:0];
 const sys=(chartedSystem||systemFor)(star,'normal');
 for(const b of sys.bodies)rows.push({root,star:star.id,id:b.id,name:b.name,size:b.tamano,kind:b.kind,type:b.type,init:b.id===sys.inicio,...report(sys,star.id,b)});
 if(!((i+1)%24))console.log(i+1,'sistemas');}
fs.writeFileSync(out,JSON.stringify(rows));
