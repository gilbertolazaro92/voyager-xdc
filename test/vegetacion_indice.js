const A=require('node:assert/strict');
module.exports=({m,check})=>{
  const {visibleSpatialItems}=m['src/game/vegetation.js'],{wrapDelta}=m['src/game/util.js'];
  check('vegetación: índice espacial conserva selección, orden, borde circular y altas nuevas',()=>{
    const width=8192,planet={width},items=Array.from({length:1024},(_,i)=>({x:(i*7919)%width,id:i}));
    const cases=[[-35,320,100],[2300,480,24],[width-70,360,100],[4000,900,24],[123, width+40,100]];
    for(const [cam,w,margin] of cases){
      const expected=items.filter(q=>{const sx=wrapDelta(cam,q.x,width);return sx>=-margin&&sx<=w+margin;});
      const candidates=visibleSpatialItems(planet,items,cam,w,margin),actual=candidates.filter(q=>{const sx=wrapDelta(cam,q.x,width);return sx>=-margin&&sx<=w+margin;});
      A.deepEqual(actual,expected,`cámara ${cam}, ancho ${w}`);
    }
    const cam=width-40,w=240,margin=100;
    const before=visibleSpatialItems(planet,items,cam,w,margin);
    A.ok(before.length<items.length/3,'el índice no redujo la lista candidata en una vista acotada');
    const added={x:20,id:'nuevo'};items.push(added);
    const after=visibleSpatialItems(planet,items,cam,w,margin);
    A.ok(after.includes(added),'la caché no incorporó una entidad añadida');
    A.deepEqual(after.filter(q=>{const sx=wrapDelta(cam,q.x,width);return sx>=-margin&&sx<=w+margin;}),items.filter(q=>{const sx=wrapDelta(cam,q.x,width);return sx>=-margin&&sx<=w+margin;}));
  });
};
