const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {snapDrill,nextDrill}=m['src/game/drill_run.js'], {TILE,STONE,BEDROCK}=m['src/game/world.js'];
  const here=(x,y)=>({x:(x+.5)*TILE,y:(y+.5)*TILE}), yes=()=>true;
  const field=cells=>({width:16*TILE,widthTiles:16,heightTiles:16,tileAt:(x,y)=>cells[`${x},${y}`]||0});
  check('broca: cada terreno duplica su ciclo completo y el tiempo de recolección permanece intacto',()=>{
    const {tiempoPicado,tiempoRecoleccion}=m['src/game/mining.js'];
    for(const [item,original] of [['dirt',.22],['stone',.34],['crystal',.50],['termoxita',.73],['iolite',.67],['glass',.4],['otro',.4]]) {
      A.equal(tiempoPicado(item),2*original);A.equal(tiempoPicado(item,true),2*(original+.25));
      A.equal(tiempoRecoleccion(item),original);
    }
  });
  check('banco de desarrollo: elimina picado ×1,5 y F0 entrega toda la carga de prueba',()=>{
    const banco=m['src/game/banco.js'], upgrades=m['src/game/eva_upgrades.js'], flags=banco.fortressTestFlags(),
      s={workshop:null,alcaudon:{installed:false},ship:{fuel:40},sia:{heat:5,lock:1,fit(n){this.cap=n;}}};
    A.ok(!banco.SWITCHES.some(x=>x.id==='minefast'));
    for(const id of upgrades.BRANCHES)A.equal(flags['eva:'+id],true);
    A.ok(flags.ac&&flags.ammo&&flags.credits);
    banco.applyBanco(s,flags);
    for(const id of upgrades.BRANCHES)A.equal(s.workshop.levels[id],upgrades.maxUpgradeLevel(id));
    A.ok(Object.values(s.workshop.env).every(Boolean));
    A.equal(s.alcaudon.installed,true);A.equal(s.alcaudon.laser,m['src/game/alcaudon_model.js'].AC.laser);
    A.equal(s.ship.fuel,100);A.equal(s.sia.heat,0);A.equal(s.sia.lock,0);A.equal(s.sia.cap,14);
    A.equal(s.workshop.credits,5000);
  });
  check('Perforación: dos niveles multiplican bloques/minerales por ×1,25 y ×1,5; el modo de desarrollo no se apila',()=>{
    const {tiempoPicado,tiempoRecoleccion}=m['src/game/mining.js'];
    const {miningMultiplier,effectiveMiningMultiplier}=m['src/game/eva_upgrades.js'];
    A.equal(miningMultiplier(0),1);A.equal(miningMultiplier(1),1.25);A.equal(miningMultiplier(2),1.5);
    A.equal(effectiveMiningMultiplier(1,1),1.25);A.equal(effectiveMiningMultiplier(1,1.5),1.5);
    for(const item of ['dirt','stone','crystal','termoxita','iolite','vesperita']) {
      A.ok(Math.abs(tiempoPicado(item,false,1.25)-tiempoPicado(item)/1.25)<1e-12);
      A.ok(Math.abs(tiempoPicado(item,true,1.25)-tiempoPicado(item,true)/1.25)<1e-12);
      A.ok(Math.abs(tiempoPicado(item,false,1.5)-tiempoPicado(item)/1.5)<1e-12);
      A.ok(Math.abs(tiempoPicado(item,true,1.5)-tiempoPicado(item,true)/1.5)<1e-12);
    }
    A.equal(tiempoRecoleccion('wood'),.3);A.equal(tiempoRecoleccion('fiber'),.18);
  });
  check('recolección: madera y fibra no se convierten en terreno y el cristal vegetal conserva 0,50 s',()=>{
    const {tiempoRecoleccion:t}=m['src/game/mining.js'];A.equal(t('wood'),.3);A.equal(t('fiber'),.18);A.equal(t('crystal'),.50);
  });
  check('broca: vecinos sólo por lado, mira primero, EVA desempata y se cruza la costura del planeta',()=>{
    let p=field({'15,4':STONE,'1,4':STONE,'1,3':STONE,'0,5':BEDROCK}), k={tx:0,ty:4}, e=here(1,4);
    const next=(a,ok=yes)=>nextDrill(p,e,a,k,ok);
    A.equal(next(here(15,4)).tx,15);A.equal(next(here(0,4)).tx,1);A.equal(next(here(15,4),x=>x!==15).tx,1);
    A.equal(next(here(0,4),()=>false),null);e=here(7,4);A.equal(next(here(0,4)),null);
    p=field({'1,3':STONE});e=here(1,4);A.equal(next(here(1,3)),null);
  });
  check('broca: imán inicial corto, nunca atrae desde roca madre o hacia soporte protegido',()=>{
    const p=field({'3,4':STONE,'4,3':BEDROCK}),e=here(3,4);
    A.equal(snapDrill(p,e,here(3,3),yes).tx,3);A.equal(snapDrill(p,e,here(4,3),yes),null);
    A.equal(snapDrill(p,e,here(3,2),yes),null);A.equal(snapDrill(p,e,here(3,3),()=>false),null);
  });
};
