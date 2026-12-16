const A = require('node:assert/strict');
module.exports = ({m,check}) => {
  const f=m['src/game/title_signal.js'].titleSignal;
  check('menú: despliegue al segundo, dos segundos AC-01, regreso digital de 0,25 s y ciclo de 24 s',()=>{
    for(const [t,p] of [[0,'idle'],[.999,'idle'],[1,'deploy'],[1.98,'deploy'],[2,'show'],[3.99,'show'],[4,'glitch'],[4.249,'glitch'],[4.25,'idle'],[24.99,'idle'],[25,'deploy'],[26,'show'],[28,'glitch'],[28.25,'idle']]) A.equal(f(t).phase,p);
    A.equal(f(4.126).ac,false);A.equal(f(3).ac,true);A.deepEqual(f(2.5),f(74.5));
  });
};
