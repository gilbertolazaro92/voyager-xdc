import { linerQuote } from './env_gear.js';
import { scaledQuota } from './surface_extent.js';
/** Prospección y venta: un flujo separado del generador de terreno y del inventario de Selene. */
import { workshopRecord, upgradeQuote, suitStats, shotLimit as shotLimitOf } from "./eva_upgrades.js";
import { EVA_LAB, SHOP } from "./yard_plan.js";
import { Inventory } from "./inventory.js";
import { removeFree } from "./reactor_model.js";
import { TILE, IOLITE } from "./world.js";
import { makeRng, wrap, wrapDelta } from "./util.js";

export const KIT_PRICE = 20;
export function richWorld(b) {
  return b.kind === "planeta" && (b.type === "scorched" || b.type === "frozen");
}
// 1.6.6 · Las lunas también crían mineral: no son yermos de paso. Una luna da
// trazas de iolita, y la luna de un mundo abrasado o helado las da ricas, que es
// donde el jugador las busca al quedarse sin cuerpos grandes.
const natural = (b) => b?.kind === "planeta" || b?.kind === "luna";
export function oreGrade(b) {
  if (!natural(b)) return "ioNone";
  return richWorld(b) || (b.kind === "luna" && b.type && b.type !== "barren") ? "ioRich" : "ioTrace";
}
export function amountOfVein(b) {
  return richWorld(b) || (b.kind === "luna" && b.type && b.type !== "barren") ? 4 : 2;
}
export function veinQuota(sys, b) {
  if (!natural(b)) return 0;
  if (b.kind === "luna")
    // Menos afloramientos que un planeta del mismo tamaño, pero los hay: dos
    // por luna y uno más si la luna es rica.
    return scaledQuota(amountOfVein(b) > 2 ? 3 : 2, b);
  // La reserva comercial de los yermos basta por sí sola para un kit por cuerpo natural, con margen.
  const n = richWorld(b)
    ? Math.ceil((sys.bodies.length * KIT_PRICE) / (4 * Math.max(1, sys.bodies.filter(richWorld).length))) + 4
    : 3 + (b.seed % 3);
  return scaledQuota(n,b);
}
export function seedVeins(p, sys, b, berth, post) {
  const out = [],
    need = veinQuota(sys, b);
  if (!need) return out;
  const r = makeRng((b.seed ^ 0xa78c9321) >>> 0),
    cols = Array.from({ length: p.widthTiles }, (_, i) => i),
    used = new Set();
  for (let i = cols.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cols[i], cols[j]] = [cols[j], cols[i]];
  }
  // Primero se separan los afloramientos; los pasos siguientes sólo sirven para mundos pequeños.
  for (const gap of [4, 2, 0])
    for (const tx of cols) {
      if (out.length >= need) return out;
      if (used.has(tx)) continue;
      const x = (tx + 0.5) * TILE;
      if (
        Math.abs(wrapDelta(berth, x, p.width)) < 325 ||
        Math.abs(wrapDelta(p.spawnX, x, p.width)) < 260 ||
        (post && Math.abs(wrapDelta(post.base, x, p.width)) < 75)
      )
        continue;
      if (out.some((q) => Math.abs(wrapDelta(q.tx, tx, p.widthTiles)) <= gap)) continue;
      const top = p.heightMap[tx];
      let ty = top;
      // En suelo fértil se respeta la raíz; la matriz mineral queda justo debajo del sustrato.
      if (!richWorld(b) || p.treesInColumn(tx).length) ty++;
      if (!p.tileAt(tx, ty) || p.tileAt(tx, ty) >= 9) continue;
      p.setTile(tx, ty, IOLITE);
      used.add(tx);
      out.push({ tx, ty, top, x, y: top * TILE, var: Math.floor(r() * 3) });
    }
  return out;
}
export function veinFacet(s, wx, wy) {
  const p = s.planet;
  for (const q of s.veins || []) {
    if (p.tileAt(q.tx, q.ty) !== IOLITE) continue;
    const top = p.surfaceAt(q.x);
    if (top < q.y || Math.abs(wrapDelta(q.x, wx, p.width)) > 9 || wy < top - 14 || wy >= top + 4) continue;
    return { tx: q.tx, ty: q.ty, tile: IOLITE, item: "iolite", wx: q.x, wy: top - 5 };
  }
  return null;
}
export function shopQuote(inv) {
  const avail = inv.slots.reduce((n, q) => n + (q?.id === "iolite" && !q.fav ? q.n : 0), 0);
  if (avail < KIT_PRICE) return { avail, why: "ioShort" };
  const next = new Inventory(inv.toJSON()),
    stacks = [];
  next.slots.forEach((q, i) => {
    if (q?.id === "iolite" && !q.fav) stacks.push(i);
  });
  stacks.sort((a, b) => next.slots[a].n - next.slots[b].n || a - b);
  let left = KIT_PRICE;
  for (const i of stacks) {
    const take = Math.min(left, next.slots[i].n);
    next.removeAt(i, "iolite", take);
    left -= take;
    if (!left) break;
  }
  if (next.add("habkit", 1, true) !== 1) return { avail, why: "ioFull" };
  return { avail, why: "", stock: next.toJSON() };
}
export function vendKit(scene) {
  const y = scene.yard;
  if (!atOrbe(scene) || (y.saleTime || 0) > 0 || scene.supplyModal?.kind !== "shop")
    return "ioNoSale";
  const q = shopQuote(scene.inventario);
  if (q.why) return q.why;
  scene.inventario.load(q.stock);
  y.saleTime = 2.1;
  return "";
}

/** Cuenta local de la expedición; nunca se escribe en preferencias globales. */
export function newWorkshop(data){return workshopRecord(data);}
function atFixture(s, service) {
  const y = s.yard;
  return !!y?.walk && y.node === service.room && y.near()?.to === service.target;
}
export function atOrbe(s) { return atFixture(s, SHOP); }
// Coste en unidades de material por UN crédito. Es el mismo contrato para el panel y para el cobro.
// 1.6.6 · La termoxita entra en el mostrador: es la pieza del reactor y del
// salto, así que se paga a cuatro unidades por crédito, la tarifa más alta.
export const EXCHANGE_COST = Object.freeze({scrap:1, iron:1, gold:1, copper:2, iolite:3, termoxita:4, vesperita:4});
export function exchangeQuote(inv,id){
  if(typeof id!=='string'||!Object.prototype.hasOwnProperty.call(EXCHANGE_COST,id))return null;
  const cost=EXCHANGE_COST[id],free=inv.slots.reduce((n,q)=>n+(q?.id===id&&!q.fav?q.n:0),0);
  return {cost,free,lots:Math.floor(free/cost),remainder:free%cost};
}
export function scrapQuote(inv){return exchangeQuote(inv,'scrap').free;}
// Conserva la orden histórica sin parámetros: todas las chatarras libres, nunca todo el inventario.
export function recycle(s,id='scrap',batch='all'){
  if(!atOrbe(s) || s.supplyModal?.kind!=='recycle' || s.yard.saleTime>0 || s.paused || s.invOpen || s.inside || s.viaje || s.mapaAbierto)return 0;
  const inv=s.inventario, q=exchangeQuote(inv,id), balance=s.workshop.credits;
  if(!q?.lots || (batch!=='one' && batch!=='all') || !Number.isSafeInteger(balance) || balance<0)return 0;
  const credits=batch==='one'?1:q.lots;
  if(!Number.isSafeInteger(balance+credits))return 0;
  // Preparar el débito antes de tocar un solo hueco. Completar un lote entre pilas sí, entre materiales no.
  let left=credits*q.cost;
  const debit=[];
  for(let i=0;i<inv.slots.length&&left;i++){
    const a=inv.slots[i];if(a?.id!==id || a.fav)continue;
    const n=Math.min(left,a.n);debit.push([i,n]);left-=n;
  }
  if(left)return 0;
  for(const [i,n] of debit)inv.removeAt(i,id,n);
  s.workshop.credits=balance+credits;return credits;
}

export function fitLiner(s,id){
  const d=s.supplyModal;
  if(!atFixture(s,EVA_LAB)||d?.kind!==EVA_LAB.panel||d.page!=='env'||s.inside||s.invOpen||s.paused||s.viaje||s.mapaAbierto)return 'ioNoSale';
  const q=linerQuote(s.workshop,id);if(!q||q.why)return q?.why||'ioNoSale';
  s.workshop.credits-=q.price;s.workshop.env[id]=true;return '';
}
export function fitUpgrade(s,id){
  if(!atFixture(s, EVA_LAB)||s.supplyModal?.kind!==EVA_LAB.panel||s.supplyModal.page==='env')return 'ioNoSale';
  const q=upgradeQuote(s.workshop,id,s.inventario);if(!q||q.why)return q?.why||'ioNoSale';
  // Las compras con minerales se preparan en una copia: mochila no favorita y todo o nada.
  if(q.materials){
    const trial=new Inventory(s.inventario.toJSON());
    for(const [item,n] of Object.entries(q.materials))if(removeFree(trial,item,n)!==n)return 'evaMaterialsShort';
    s.inventario.load(trial.toJSON());
  }
  s.workshop.credits-=q.price;s.workshop.levels[id]=q.n+1;
  // Cambiar capacidad no equivale a curar, cargar escudo ni llenar el depósito.
  Object.assign(s.player,suitStats(s.workshop.levels));
  // El cargador sube el techo de la herramienta; el calor que ya tenía se queda donde estaba.
  if(id==='charger'&&s.sia?.fit)s.sia.fit(shotLimitOf(s.workshop.levels));return '';
}
