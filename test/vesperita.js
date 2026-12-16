module.exports=({m,check})=>{
  const A=require('node:assert/strict'),M=k=>m['src/game/'+k+'.js'];
  const {Planet,AIR,STONE,SANDSTONE,ICE,ASH,VESPERITE}=M('world');
  const {seedVesperite,VESPERITE_YIELD}=M('vesperite');
  const {makeSystem}=M('starsystem');
  const {tileDrop,tiempoRecoleccion}=M('mining');
  const {Inventory}=M('inventory');
  const {EXCHANGE_COST,exchangeQuote}=M('supply_logic');
  check('Vesperita: sólo geodas subterráneas, deterministas y expuestas a aire de cueva',()=>{
    let bodies=0, deposits=0;
    for(let i=0;i<12;i++){
      const sys=makeSystem(8317+i*7919);
      for(const b of sys.bodies){
        if(!['planeta','luna'].includes(b.kind))continue;
        const p=new Planet(b), q=seedVesperite(p,b), p2=new Planet(b), q2=seedVesperite(p2,b);
        A.deepEqual(q2,q);
        A.ok(q.length<=1+Math.ceil((b.widthTiles-(b.baseWidth||b.widthTiles))/(b.baseWidth||b.widthTiles)));
        for(const v of q){
          deposits++;
          A.equal(p.tileAt(v.tx,v.ty),VESPERITE);
          A.ok(v.ty-p.heightMap[v.tx]>=12,'geoda demasiado cerca de la superficie');
          A.ok([STONE,SANDSTONE,ICE,ASH].includes(v.matrix),'roca huésped inválida');
          A.ok([[0,-1],[0,1],[-1,0],[1,0]].some(([dx,dy])=>p.tileAt(v.tx+dx,v.ty+dy)===AIR),'geoda sin cara abierta a una cueva');
          A.equal(tileDrop(VESPERITE),'vesperita');
        }
        bodies++;
      }
    }
    A.ok(bodies>20);
    A.ok(deposits>0,'no hubo geodas en los cuerpos de prueba');
  });
  check('Vesperita: cada geoda da 4 fragmentos y ORBE conserva el techo de 4 por crédito',()=>{
    A.equal(VESPERITE_YIELD,4);
    A.equal(EXCHANGE_COST.vesperita,4);
    A.ok(tiempoRecoleccion('vesperita')>tiempoRecoleccion('stone'));
    const inv=new Inventory();
    A.equal(inv.add('vesperita',4),4);
    A.equal(new Inventory(inv.toJSON()).count('vesperita'),4);
    A.equal(exchangeQuote(inv,'vesperita').lots,1);
    A.ok(M('pack_icons').itemIcon('vesperita'));
  });
};
