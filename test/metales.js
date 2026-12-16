/** La economía se prueba sin instalar AC-01, con los mismos impactos, contenedores y banco del juego. */
module.exports=({m,game:g,check})=>{
  const A=require('node:assert/strict'),M=n=>m['src/game/'+n+'.js'],s=g.play;
  const {FieldCombat,firstWall}=M('field_combat'),{Flyer,Monocycle}=M('patrol'),L=M('salvage');
  check('Seis patrullas antes del AC-01: seis bajas reales, seis pares; el banco cobra 20 CR, 6 Fe y 4 Cu',()=>{
    g.startGame(); A.equal(s.alcaudon.installed,false);
    const p={width:1024,heightTiles:64,seed:27,tileAt:(_,y)=>y>=12?1:0,surfaceAt:()=>192},f=new FieldCombat(p,null);
    const e={x:20,y:192,h:36,w:16,health:80,maxHealth:100};
    const world={game:g,ship:{free:true},inventario:s.inventario,player:e,hud:s.hud};
    const ids=['D/cave/0','R/cave/0','D/surface/0','R/surface/0','D/pradera/43','R/pradera/80'];
    for (let i=0;i<ids.length;i++){
      const id=ids[i],K=id[0]==='R'?Monocycle:Flyer,a=new K(p,{base:80+135*i,floor:192,phase:0,zone:id.includes('cave')?'cave':'surface'},id); f.robots.push(a);
      e.x=20;
      for(let j=0;j<10;j++){f.add(a.x,a.y,1,0);f.step(1/60,world);}
      A.equal(a.hp,0); const metals=f.loot.filter(q=>q.kind==='iron'||q.kind==='copper');
      A.deepEqual(metals.map(q=>[q.kind,q.n]),[['iron',1],['copper',1]]);
      e.x=a.x; e.y=a.y+12; f.step(1/60,world);
      A.deepEqual([s.inventario.count('iron'),s.inventario.count('copper')],[i+1,i+1]);
    }
    s.cargarCuerpo(s.sistema.yard,true);s.yard.stage='walk';s.yard.node='M-01';s.yard.eva.x=224;s.supplyModal={kind:'shipyard',page:'shrike'};
    A.equal(M('alcaudon_model').alcaudonQuote(s).why,'acShort');s.workshop.credits=20;
    A.equal(M('alcaudon_model').buyAlcaudon(s),'');A.deepEqual([s.workshop.credits,s.inventario.count('iron'),s.inventario.count('copper'),s.inventario.count('shrikeModule')],[0,0,2,1]);
  });
  check('Suelo: se puede recoger un solo metal; guardar y cargar no rellena favoritos, ni repone el otro metal',()=>{
    const p={width:1024,seed:6,heightTiles:32,tileAt:()=>0},f=new FieldCombat(p,null), bag=new(M('inventory').Inventory)();
    bag.add('wood',14*64);bag.add('copper',1);bag.favorite(14);bag.add('iron',63);
    const e={x:96,y:104,h:24,w:16,health:100,maxHealth:100};const w={ship:{free:true},inventario:bag,player:e,hud:s.hud,game:g};
    L.dropParts(f,{x:96,y:96,id:'D/surface/0'}); L.stepLoot(f,w,1/60,firstWall);
    A.deepEqual([bag.count('iron'),bag.count('copper')],[64,1]);A.ok(f.loot.some(q=>q.kind==='copper'));A.ok(!f.loot.some(q=>q.kind==='iron'));
    const saved=JSON.parse(JSON.stringify(f.saveVisit())),n=new FieldCombat(p,null);n.restoreVisit(saved,false);
    A.equal(n.loot.filter(q=>q.kind==='copper').length,1);bag.removeAt(0,'wood',64);L.stepLoot(n,w,1/60,firstWall);L.stepLoot(n,w,1/60,firstWall);
    A.deepEqual([bag.count('iron'),bag.count('copper'),bag.slots[14].n],[64,2,1]);
    A.ok(!n.loot.some(q=>q.kind==='iron'||q.kind==='copper'));
  });
  check('Una ranura antigua con chatarra pendiente no crea hierro ni cobre al cobrarla',()=>{
    g.startGame();const old=s.captureState();old.flightLog={v:1,serial:4,lastPort:s.starId,pending:3};g.startGame(old);
    M('flight_route').unloadSalvage(s); A.deepEqual([s.inventario.count('scrap'),s.inventario.count('iron'),s.inventario.count('copper')],[3,0,0]);g.startGame();
  });
};
