const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {Planet,TILE}=m['src/game/world.js'],{wrapDelta}=m['src/game/util.js'];
  check('árboles: proximidad indexada coincide con búsqueda lineal, incluso con tala y wrap',()=>{
    const p=Object.create(Planet.prototype);p.widthTiles=64;p.width=p.widthTiles*TILE;
    p.trees=Array.from({length:240},(_,i)=>({x:(i*173)%p.width,talado:i%9===0,id:i}));p.rebuildTreeIndex();
    const linear=(x,r)=>{let best=null,dBest=r;for(const t of p.trees){if(t.talado)continue;const d=Math.abs(wrapDelta(x,t.x,p.width));if(d<dBest){dBest=d;best=t;}}return best;};
    for(const x of [-1,0,15,16,247,512,p.width-1,p.width+8])for(const r of [0,1,15,22,64,256,p.width/2,p.width])
      A.equal(p.treeNear(x,r),linear(x,r),`coincide en x=${x}, radio=${r}`);
    const d=m['src/core/diagnostics.js'].diagnostics;d.reset();d.enable();p.treeNear(31,22);
    const counters=d.snapshot().counters;d.disable();d.reset();
    A.ok(counters['vegetation.treeNear.candidates']<counters['vegetation.treeNear.total'],'la consulta local todavía revisa toda la arboleda');
    const tie=Object.create(Planet.prototype);tie.widthTiles=64;tie.width=1024;
    tie.trees=[{x:100,talado:0,id:'primero'},{x:140,talado:0,id:'segundo'}];tie.rebuildTreeIndex();
    A.equal(tie.treeNear(120,30),tie.trees[0],'un empate debe conservar el primer árbol de la lista');
    tie.trees=[{x:140,talado:0,id:'primero'},{x:100,talado:0,id:'segundo'}];tie.rebuildTreeIndex();
    A.equal(tie.treeNear(120,30),tie.trees[0],'el desempate no depende del orden de recorrido de las columnas');
    tie.trees=[{x:100,talado:0,id:'primero'},{x:140,talado:0,id:'segundo'}];tie.rebuildTreeIndex();
    const column=Math.floor(100/TILE);
    A.deepEqual(tie.treesInColumn(column),[tie.trees[0]]);
    const added={x:120,talado:0,id:'añadido'};tie.trees.push(added);tie.indexTree(added,tie.trees.length-1);
    A.equal(tie.treeNear(120,5),added,'una alta posterior entra en el índice');
    A.equal(tie.treesInColumn(Math.floor(added.x/TILE)).filter(t=>t===added).length,1,'la nueva entrada no debe indexarse dos veces');
    tie.trees=[{x:120,talado:0,id:'reemplazo'}];
    A.equal(tie.treeNear(120,5),tie.trees[0],'un arreglo sustituido invalida el índice');
  });
};
