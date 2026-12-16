/* Profiling opcional para desarrollo. Inactivo por defecto; no persiste datos. */
const KEEP=240;
let enabled=false;
const timings=new Map(),counters=new Map(),gauges=new Map();
const now=()=>typeof performance!=="undefined"&&performance.now?performance.now():Date.now();

function record(label,ms){
  let s=timings.get(label);
  if(!s)timings.set(label,s={count:0,total:0,max:0,recent:[]});
  s.count++;s.total+=ms;s.max=Math.max(s.max,ms);s.recent.push(ms);
  if(s.recent.length>KEEP)s.recent.shift();
}
function percentile(values,p){
  if(!values.length)return 0;
  const sorted=values.slice().sort((a,b)=>a-b);
  return sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))];
}
export const diagnostics={
  get enabled(){return enabled;},
  enable(){enabled=true;return this.snapshot();},
  disable(){enabled=false;},
  reset(){timings.clear();counters.clear();gauges.clear();},
  start(label){
    if(!enabled)return null;
    const t=now();
    return ()=>record(label,Math.max(0,now()-t));
  },
  add(name,value=1){if(enabled)counters.set(name,(counters.get(name)||0)+value);},
  gauge(name,value){if(enabled&&Number.isFinite(value))gauges.set(name,value);},
  snapshot(){
    const measures={};
    for(const [name,s] of timings)measures[name]={count:s.count,avgMs:+(s.total/s.count).toFixed(3),p95Ms:+percentile(s.recent,.95).toFixed(3),p99Ms:+percentile(s.recent,.99).toFixed(3),maxMs:+s.max.toFixed(3),window:s.recent.length};
    return {enabled,measures,counters:Object.fromEntries(counters),gauges:Object.fromEntries(gauges)};
  },
};

// Consola de desarrollo: VOYAGER_DIAGNOSTICS.enable(), .snapshot(), .reset(), .disable().
if(typeof globalThis!=="undefined")globalThis.VOYAGER_DIAGNOSTICS=diagnostics;
