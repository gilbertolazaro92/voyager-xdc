/** Contratos independientes del RAF y del dispositivo de sonido. La proyección,
 * el gesto, los píxeles del barrido y el audio real se prueban en presentacion_web.py. */
const A = require('node:assert/strict');
module.exports = ({m, check}) => {
  const mod = s => m['src/game/'+s+'.js'];
  const {FirstOpening, INTRO_KEY}=mod('intro_state'), {FILM_SECONDS, INTRO_SCORE, BEACON_BEAT}=mod('intro_score');
  const saves = has => ({hasAny:()=>has});
  const store = (lang,mark)=>{const db=new Map([['voyager-language',lang],[INTRO_KEY,mark]]);return {getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};};
  check('Presentación: prioridad de ranura, final, primera proyección pendiente y preferencia histórica',()=>{
    for(const lang of [undefined,'es','en','otro']) for(const mark of [undefined,'done','pending:es','pending:en','pending:otro']){
      const f=new FirstOpening(store(lang,mark));A.equal(f.gate(saves(true)),'title');const pending=['pending:es','pending:en'].includes(mark);
      A.equal(f.gate(saves(false)),mark==='done'?'title':pending?'ready':['es','en'].includes(lang)?'title':'choose');
    }
  });
  check('Presentación: denegación de lectura/escritura; se conserva la decisión en memoria sin un tiempo de reentrada',()=>{
    const keys=[];const f=new FirstOpening({getItem:()=>{throw Error('opaco')},setItem:(k,v)=>{keys.push([k,v]);throw Error('cuota')}});A.equal(f.gate(saves(false)),'choose');f.begin('en');A.equal(f.pending,'en');A.equal(f.gate(saves(false)),'ready');f.finish();A.equal(f.gate(saves(false)),'title');A.deepEqual(keys,[[INTRO_KEY,'pending:en'],[INTRO_KEY,'done']]);
  });
  check('Presentación: pulso de viajero, frase completa y palabras únicas hasta el silencio de rótulos',()=>{
    for(const [lang,all] of [['es',['Bienvenido,','viajero','Aquí comienza el viaje más asombroso de tu vida:','explora','combate','construye','encuentra!']],['en',['Welcome,','traveler','The most amazing journey of your life begins here:','explore','fight','build','discover!']]]){
      const c=t=>mod('intro_film').captionAt(t,lang);A.deepEqual(c(.99),[all[0]]);A.deepEqual(c(1),all.slice(0,2));for(let b=1;b<=5;b++)for(const dt of [0,3.999])A.deepEqual(c(b*4+dt),[all[b+1]]);for(const t of [24,28,30,32])A.deepEqual(c(t),[]);
    }
  });
  check('Presentación: ocho compases de cuatro pulsos, sin notas fuera de película, bajo girado y campana lunar',()=>{
    A.equal(FILM_SECONDS,32);A.ok(INTRO_SCORE.every(([t,n,d])=>t>=0&&t+d<=32&&d>0&&n>=0&&n<128));A.deepEqual(INTRO_SCORE.filter(a=>a[4]==='keel').map(a=>a[0]),[0,4,8,12,16,20,24,28]);A.notEqual(INTRO_SCORE.find(a=>a[0]===8&&a[4]==='keel')[1],INTRO_SCORE.find(a=>a[0]===12&&a[4]==='keel')[1]);A.ok(INTRO_SCORE.some(a=>a[0]===BEACON_BEAT&&a[4]==='glass'&&a[1]>=80));
  });
  check('Presentación: las dos teclas y el sonido no se solapan en marcos mínimos, anchos y altos',()=>{
    for(const [w,h] of [[320,170],[417,186],[480,270],[320,470],[1040,208]])for(const ready of [true,false]){const F=mod('intro_cabin').cabinLayout(w,h,ready),rs=[...F.keys,F.sound];A.equal(rs.length,ready?2:3);for(const [i,a] of rs.entries()){
      A.ok(a.x>=0&&a.y>=0&&a.x+a.w<=w&&a.y+a.h<=h);A.ok(a.w>=50&&a.h>=19);for(const b of rs.slice(i+1))A.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
    }}
  });
};
