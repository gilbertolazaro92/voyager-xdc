import { beaconReserve,beaconFoot } from './ice_beacon.js';
import { fieldBudget, vestigeBudget } from './surface_extent.js';
import { fortSiteBudget } from './fort_ground.js';
/** Dos familias de emplazamiento. Nunca avanzan el PRNG del mundo. Las coordenadas son
 * columnas del cilindro, no offsets de cámara. Los cortes bajo roca no son minería de EVA. */
import { TILE, AIR, BEDROCK } from "./world.js";
import { makeRng, wrap, wrapDelta } from "./util.js";
export const VESTIGES = {
  lab: {
    mode: "surface",
    code: "L-07",
    title: "vLab",
    room: "vArchive",
    salt: 0x6173b431,
    chance: 0.27,
    width: 340,
    items: [
      ["ground", 34],
      ["box0", 145],
      ["box1", 280],
    ],
  },
  dome: {
    mode: "cavity",
    code: "D-12",
    title: "vDome",
    room: "vVault",
    salt: 0x5c104ac3,
    chance: 0.32,
    width: 322,
    items: [
      ["ground", 36],
      ["box0", 137],
      ["box1", 258],
    ],
  },
};
export const PADS = [-32, -16, 16, 32];
const T = TILE,
  px = (i) => (i + 0.5) * T,
  kinds = Object.keys(VESTIGES);
const gap = (p, a, b) => Math.abs(wrapDelta(a, b, p.width));
function perm(n, r) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// En Sol se reserva un representante de cada familia, no una pareja en cada mundo.
// Se prefieren lunas despejadas para el módulo superficial y un segundo cuerpo ancho para la gruta.
export function sponsors(sys) {
  const rank = (b, k) => makeRng(b.seed ^ VESTIGES[k].salt)() + (b.baseWidth || b.widthTiles) / 704;
  const moons = sys.bodies.filter((b) => b.kind === "luna");
  const book = (k, list) => list.slice().sort((a, b) => rank(b, k) - rank(a, k) || a.id.localeCompare(b.id))[0];
  const lab =
    book(
      "lab",
      moons.filter((b) => b.id !== sys.seleneId),
    ) || book("lab", moons);
  const dome = book(
    "dome",
    sys.bodies.filter((b) => b !== lab && b.kind === "planeta"),
  );
  return { lab: lab?.id, dome: dome?.id };
}
export function candidateKinds(sys, b, home) {
  const a = home === true ? sponsors(sys) : home || {};
  return b.kind === "estacion"
    ? []
    : kinds.filter(
        (k) => a[k] === b.id || makeRng(b.seed ^ VESTIGES[k].salt ^ 0x273a2957)() < VESTIGES[k].chance,
      );
}
function labShape(p, tx) {
  const x = px(tx),
    heights = [];
  for (let d = -4; d <= 3; d++) heights.push(p.surfaceAt(x + d * T));
  const min = Math.min(...heights),
    doorX = wrap(x - 3 * T, p.width),
    door = p.surfaceAt(doorX),
    feet = PADS.map((d) => p.surfaceAt(x + d));
  if (
    Math.max(...heights) - min > 2 * T ||
    Math.abs(heights[0] - door) > T ||
    door - min > 2 * T ||
    feet.some((v, i) => !p.tileAtPx(x + PADS[i], v + T + 1))
  )
    return null;
  return { x, y: min - 7, feet, doorX, door, cut: [] };
}
function domeShape(p, tx, ty) {
  const roof = ty - 4,
    x = px(tx);
  if (!Number.isInteger(ty) || ty - p.heightMap[tx] < 8 || ty > p.heightTiles - 4) return null;
  // Una cornisa real para las dos bases del arco y dos columnas de umbral. No inventar suelo.
  for (const j of [-2, -1, 0, 2]) if (!p.tileAt(tx + j, ty) || !p.tileAt(tx + j, ty + 1)) return null;
  const cut = [];
  for (let j = -2; j <= 2; j++) {
    if (roof - p.heightMap[wrap(tx + j, p.widthTiles)] < 3) return null;
    for (let k = roof; k < ty; k++) {
      const v = p.tileAt(tx + j, k);
      if (!v) continue;
      if (v >= BEDROCK || cut.length === 6) return null;
      cut.push([wrap(tx + j, p.widthTiles), k]);
    }
  }
  // Al menos una cara abierta al sistema natural de cuevas; nunca un rectángulo aislado en roca maciza.
  if ([-3, 3].every((j) => [1, 2, 3, 4].every((d) => p.tileAt(tx + j, ty - d)))) return null;
  const doorX = wrap(x - T, p.width);
  return {
    x,
    y: ty * T,
    feet: [],
    doorX,
    door: ty * T,
    clueX: wrap(doorX + 2 * T, p.width),
    clueY: p.surfaceAt(doorX + 2 * T),
    shaftY: p.surfaceAt(doorX),
    cut,
  };
}
function oldColumns(s, old, legacy) {
  const p = s.planet,
    n = p.widthTiles,
    a = new Set();
  for (const o of [old, legacy])
    if (o) {
      for (const [name, sep] of [
        ["excavado", "x"],
        ["plantados", ":"],
      ])
        for (const v of String(o[name] || "").split(",")) {
          const k = Number.parseInt(v.split(sep)[0], 10);
          if (Number.isInteger(k)) a.add(wrap(k, n));
        }
    }
  return a;
}
function boundaries(s, old, legacy) {
  const p = s.planet,
    ship = s.ship,
    a = [
      [p.spawnX, 233],
      [ship.berth(ship.x), 250],
    ];
  if (Number.isFinite(legacy?.ship?.x)) a.push([legacy.ship.x, 180]);
  if (Number.isFinite(legacy?.player?.x)) a.push([legacy.player.x, 68]);
  if (old?.hab && Number.isFinite(old.hab.x)) a.push([old.hab.x, 160]);
  if (s.site) a.push([s.site.x, 172], [wrap(s.site.habX + 93, p.width), 192], [px(s.site.ore.tx), 76]);
  if (s.post) a.push([s.post.base, 115]);
  for (const g of s.fauna?.groups || []) a.push([g.site.x, 145]);
  for (const v of s.field?.robots || []) a.push([v.base, v.zone === "surface" ? 105 : 69]);
  return a;
}
function allowed(s, tx, kind, zones, edited, list) {
  const p = s.planet,
    x = px(tx),
    lab = VESTIGES[kind].mode === "surface";
  if (zones.some(([z, r]) => gap(p, z, x) < r) || list.some((q) => gap(p, q.x, x) < 275)) return false;
  for (let j = -4; j <= 4; j++) if (edited.has(wrap(tx + j, p.widthTiles))) return false;
  if (
    p.trees.some((a) => gap(p, x, a.x) < (lab ? 71 : 45)) ||
    p.plants.some((a) => gap(p, x, a.x) < (lab ? 56 : 39))
  )
    return false;
  return ![...s.veins, ...s.heatVeins].some((q) => gap(p, x, q.x) < (lab ? 61 : 39));
}
function findSite(s, kind, zones, edited, list, target=null) {
  const p = s.planet,
    v = VESTIGES[kind],
    r = makeRng(p.seed ^ v.salt);
  let best = null;
  const columns=perm(p.widthTiles,r);
  // Ante un sector preferido, priorizar franjas de 12 bloques; dentro, el mismo azar geológico.
  if(target!==null) {
    const band=tx=>Math.floor(gap(p,px(tx),target)/(12*T));
    columns.sort((a,b)=>band(a)-band(b));
  }
  for (const tx of columns) {
    if (!allowed(s, tx, kind, zones, edited, list)) continue;
    if (v.mode === "surface") {
      const q = labShape(p, tx);
      if (q) return { ...q, tx, ty: p.heightMap[tx] };
      continue;
    }
    for (let d = 9; d <= 35; d++) {
      const ty = p.heightMap[tx] + d,
        q = domeShape(p, tx, ty);
      if (!q) continue;
      if (!q.cut.length) return { ...q, tx, ty };
      if (!best || q.cut.length < best.cut.length) best = { ...q, tx, ty };
    }
  }
  return best;
}
export function canHost(s, kind, hosts) {
  const z = boundaries(s, null, null),
    edited = new Set(),
    list = [];
  if (kind === "dome" && candidateKinds(s.sistema, s.cuerpo, hosts).includes("lab")) {
    const a = findSite(s, "lab", z, edited, list);
    if (a) list.push(a);
  }
  return !!findSite(s, kind, z, edited, list);
}
/** Reproducir anclajes ANTES de restaurar minas y flora de la ranura; una ausencia también queda registrada. */
export function placeVestiges(s, old, legacy, home) {
  const p = s.planet,
    record = old?.vestiges,
    saved =
      record?.v === 1 &&
      record.seed === s.sistema.seed &&
      record.body === s.cuerpo.id &&
      Array.isArray(record.sites),
    list = [];
  const zones = saved ? [] : boundaries(s, old, legacy),
    edited = saved ? null : oldColumns(s, old, legacy);
  const add=(kind,q,entry=null)=>{
    if (!q) return false;
    for (const [x,y] of q.cut) p.setTile(x,y,AIR);
    list.push({...q,kind,id:kind+':'+q.tx+':'+q.ty,stored:entry});return true;
  };
  if(saved){
    // Dos laboratorios pueden compartir modelo, NUNCA cofre ni guardia. Restaurar en orden de talla.
    // Al restaurar se admiten todos los que la partida guardada tenga, hasta el
    // tope histórico de siempre (dos) más el bono: una luna puede traer uno más.
    for(const e of record.sites.slice(0,fortSiteBudget(s.cuerpo,vestigeBudget(s.cuerpo)+(s.cuerpo.kind==='luna'?1:2)))){
      if(!e || !kinds.includes(e.kind) || !Number.isInteger(e.tx) || e.tx<0 || e.tx>=p.widthTiles || !Number.isInteger(e.ty))continue;
      if(list.some(q=>q.tx===e.tx))continue;
      const {tx,ty,kind}=e, q=kind==='lab' ? (ty===p.heightMap[tx] && labShape(p,tx)) : domeShape(p,tx,ty);
      if(q)add(kind,{...q,tx,ty},e);
    }
    return list;
  }
  for(const kind of candidateKinds(s.sistema,s.cuerpo,home))add(kind,findSite(s,kind,zones,edited,list));
  // 1.6.6 · En una luna también hay vestigios y una mazmorra grande: el reparto
  // de siempre no reservaba ninguno fuera de los planetas.
  // 1.6.6 · La reserva de siempre es «el candidato por azar más el bono de
  // horizonte». En una luna se añade **uno fijo**: su mazmorra grande.
  const count=fortSiteBudget(s.cuerpo,vestigeBudget(s.cuerpo)+(s.cuerpo.kind==='luna'?1:0));
  if(count){
    const rng=makeRng(p.seed^0x683f370d), dir=rng()<.5?-1:1, first=rng()<.5?'lab':'dome',
      offset=(32+Math.floor(rng()*22))*T, foot=s.ship.berth(s.ship.x)+wrapDelta(s.ship.x,s.ship.doorFoot,p.width)-18;
    for(let i=0;i<count;i++){
      const target=wrap(foot+dir*(offset+i*p.width/count),p.width);
      const k=i%2?(first==='lab'?'dome':'lab'):first;
      for(const kind of [k,k==='lab'?'dome':'lab'])if(add(kind,findSite(s,kind,zones,edited,list,target)))break;
    }
  }
  return list;
}
export function ruinNear(s) {
  if (!s.ship.free || s.inside || !s.player.onGround) return null;
  return (
    (s.ruins || []).find(
      (q) => gap(s.planet, q.doorX, s.player.x) < 22 && Math.abs(q.door - s.player.y) < 18,
    ) || null
  );
}
export function cableNear(s) {
  return (
    s.ship.free &&
    (s.ruins || []).some(
      (q) =>
        q.clueX !== undefined &&
        gap(s.planet, q.doorX, s.player.x) < 54 &&
        Math.abs(s.player.y - q.shaftY) < 49,
    )
  );
}
export function reservedSurface(p, x, padding = 0) {
  return beaconReserve(p,x,padding) || (p.ruins || []).some(
    (q) => gap(p, q.x, x) < padding + (VESTIGES[q.kind].mode === "surface" ? 61 : 40),
  );
}
export function fixedFoot(s, tx, ty) {
  const p = s.planet,
    x = px(wrap(tx, p.widthTiles)),
    y = ty * T;
  return beaconFoot(p,tx,ty) || (s.ruins || []).some((q) => {
    if (VESTIGES[q.kind].mode === "surface")
      return (
        (gap(p, x, q.doorX) < 25 || PADS.some((d) => gap(p, x, q.x + d) < 9)) &&
        y >= p.surfaceAt(x) &&
        y <= Math.max(q.door, ...q.feet) + T
      );
    return (gap(p, x, q.x) <= 2 * T && y >= q.y && y <= q.y + T) || (gap(p, x, q.clueX) < 8 && y === q.clueY);
  });
}
