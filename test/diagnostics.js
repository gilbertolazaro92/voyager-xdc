const A=require('node:assert/strict');
module.exports=({m,check})=>check('diagnóstico: opt-in, métricas acotadas y sin persistencia',()=>{
  const d=m['src/core/diagnostics.js'].diagnostics;
  d.disable();d.reset();d.add('ignored');A.equal(d.start('ignored'),null);A.deepEqual(d.snapshot().counters,{});
  d.enable();const end=d.start('unit.sample');d.add('unit.count',3);d.gauge('unit.size',42);end();
  let s=d.snapshot();A.equal(s.enabled,true);A.equal(s.measures['unit.sample'].count,1);A.equal(s.counters['unit.count'],3);A.equal(s.gauges['unit.size'],42);
  d.disable();d.add('ignored.after.disable');A.equal(d.snapshot().counters['ignored.after.disable'],undefined);
  d.reset();A.deepEqual(d.snapshot().measures,{});A.deepEqual(d.snapshot().counters,{});A.deepEqual(d.snapshot().gauges,{});
});
