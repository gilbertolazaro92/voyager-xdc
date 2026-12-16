import { deckApproach, hullInk } from "./live_motion.js";
import { drawPilotTags } from "./pilot_tags.js";
import { millInk } from './mill_art.js';
/** Corte lateral de la cubierta. Las únicas entidades son la nave y EVA; puertas, focos y cristales son arquitectura. */
import { makeRng, clamp } from "./util.js";
import { drawText, makeCanvas } from "./assets.js";
import { block } from "./panel_ink.js";
import { METAL, beam, truss, hazard, metalPoly, tank } from "./yard_hull.js";
import {magazineArt} from "./flight_supply.js";
import { DECK_EVA_SCALE, nodeLabel, yardService, SHOP, EVA_LAB, SHIP_LAB } from "./yard_plan.js";
import { fortChests, openedBoxes } from "./fort_inside.js";
import { guardHere } from "./fort_watch.js";
import { sentryPortrait } from "./watch_art.js";
import { drawTool, muzzleFlash } from "./tool.js";
import { drawSuitBolt, drawEnemyBolt } from "./field_combat.js";
import { burstInk } from "./robot_response.js";
import { itemIcon } from "./pack_icons.js";
import { chestArt } from "./vestige_art.js";
import { SpriteEVA } from "./eva_model.js";
import { engineeringBench } from './reactor_art.js';
import { drumArt, benchArt } from "./supply_art.js";
import { NaveAlondra } from "./alondra_model.js";
const FORT_METAL = Object.freeze({
  void:"#080b0b", ink:"#151918", cut:"#242a27", deep:"#303630", blue:"#3e433b",
  iron:"#56594d", steel:"#777665", edge:"#aaa080", cream:"#d7c58e", hot:"#ffd16a",
  rust:"#55372b", burn:"#8e3e2d", cu:"#ae4d32", light:"#e1663e", lamp:"#ff6844", mint:"#a5b394",
});
let K = METAL;
const R = block,
  sheets = new WeakMap();
const Y = 161,
  M = 16; // origen de la lámina; y=Y es la línea de las botas
function inset(c, x, y, w, h, fill) {
  R(c, x, y, w, h, K.void);
  R(c, x + 1, y + 1, w - 2, h - 2, fill);
  R(c, x + 2, y + 1, w - 4, 1, K.iron);
  R(c, x + 2, y + h - 1, w - 4, 1, K.steel);
}
function dots(c, x, y, w, r) {
  for (let i = 0; i < w; i += 14) {
    R(c, x + i, y, 2, 2, K.ink);
    if (r() > 0.18) R(c, x + i, y, 1, 1, K.edge);
  }
}
// Luz rasante dividida en paños: cada montante deja su propia sombra hasta el suelo.
function glazing(c, x, y, w, h, r, depth) {
  const count = Math.max(1, Math.round(w / (depth ? 42 : 29)));
  inset(c, x - 4, y - 4, w + 8, h + 8, K.iron);
  R(c, x - 2, y - 2, w + 4, h + 4, K.ink);
  for (let i = 0; i < count; i++) {
    const a = x + Math.floor((i * w) / count),
      b = x + Math.floor(((i + 1) * w) / count) - 3;
    const pw = b - a;
    // La misma incidencia cálida va cayendo hacia estribor, sin un gradiente de interfaz.
    const g = c.createLinearGradient(a, y, a + pw * 0.4, y + h);
    g.addColorStop(0, "#11232e");
    g.addColorStop(0.52, i === 0 ? "#3d4542" : "#263940");
    g.addColorStop(1, i === 0 ? "#836e4d" : "#535951");
    R(c, a, y, pw, h, g);
    for (let k = 0; k < (pw * h) / 85; k++) {
      const xx = a + Math.floor(r() * pw),
        yy = y + Math.floor(r() * (h - 3));
      R(c, xx, yy, 1, 1, r() > 0.69 ? "#d8c9a6" : "#748181");
    }
    // Estructura de servicio vista por el vidrio, detrás del traje y las sombras.
    if (depth && pw > 18) {
      const q = y + h - 7;
      R(c, a, q, pw, 2, "#283943");
      for (let j = 2; j < pw - 8; j += 14) beam(c, a + j, q + 1, a + j + 6, q + 6, "#394951");
    }
    R(c, a, y + h - 1, pw, 1, K.light);
    R(c, b, y, 1, h, K.blue);
    R(c, b + 1, y, 1, h, K.cream);
    if (i === 0) {
      R(c, a, y, 2, h, K.cu);
      beam(c, a + 3, y + 2, a + Math.min(pw - 3, 10), y + 2, "#68746f");
    }
  }
  for (const k of [0, 1]) {
    const z = k ? x + w - 1 : x;
    for (let j = 0; j < 6; j++) {
      R(c, k ? z - 5 + j : z, y + j, 6 - j, 1, K.iron);
      R(c, k ? z - 5 + j : z, y + h - j - 1, 6 - j, 1, K.blue);
    }
  }
  R(c, x - 3, y + h + 2, w + 6, 2, K.cream);
  R(c, x - 2, y + h + 4, w + 5, 2, K.rust);
  return { x, y, w, h, count };
}
function rays(c, win, edge) {
  const { x, y, w, h, count } = win,
    top = y + h + 6,
    drop = Y - 6 - top,
    lean = 0.99;
  for (let j = 0; j < count; j++) {
    const a = x + Math.floor((j * w) / count),
      b = x + Math.floor(((j + 1) * w) / count) - 4;
    if (b <= a) continue;
    const da = Math.min(edge, a + drop * lean),
      db = Math.min(edge, b + drop * lean),
      end = Y + 10,
      endA = Math.min(edge, da + 23),
      endB = Math.min(edge, db + 23);
    metalPoly(
      c,
      [
        [a, top],
        [b, top],
        [db, Y - 6],
        [da, Y - 6],
      ],
      "rgba(249,179,93,.23)",
    );
    metalPoly(
      c,
      [
        [da, Y - 6],
        [db, Y - 6],
        [endB, end],
        [endA, end],
      ],
      "rgba(255,193,104,.44)",
    );
    if (j === 0) beam(c, da, Y - 5, endA, end - 1, "rgba(241,171,90,.33)");
  }
}
// Una sola placa en el alojamiento del código. El hueco de la esclusa empieza en top+10.
function servicePlaque(c, x, top, name) {
  // Con dos palabras se estrechan sólo las astas E/L; se conservan altura y peso, y
  // quedan seis píxeles de aire entre palabras sin invadir el cristal de ninguno de los lados.
  const chars = [...name.toUpperCase()], two = chars.includes(' ');
  const size = ch => two && (ch === 'E' || ch === 'L' || ch === ' ') ? 4 : 5;
  const ink = chars.reduce((sum, ch) => sum + size(ch) + 1, -1);
  const width = Math.max(33, ink + (two ? 4 : 6)), left = x - (width >> 1), y = top - 4;
  inset(c, left, y, width, 11, K.ink);
  R(c, left + 1, y + 5, 1, 1, K.cu);
  R(c, left + width - 2, y + 5, 1, 1, K.cu);
  let pen = x - (ink >> 1);
  for (const ch of chars) {
    if (two && (ch === 'E' || ch === 'L')) {
      R(c, pen, y + 2, 1, 7, K.hot); R(c, pen, y + 8, 4, 1, K.hot);
      if (ch === 'E') { R(c, pen, y + 2, 4, 1, K.hot); R(c, pen, y + 5, 3, 1, K.hot); }
    } else if (ch !== ' ') drawText(c, ch, pen, y + 2, K.hot);
    pen += size(ch) + 1;
  }
}
function hatch(c, x, dst, accent, wide, serviceName = null) {
  const half = wide ? 23 : 17,
    top = Y - (wide ? 71 : 64),
    h = Y - top;
  metalPoly(
    c,
    [
      [x - half - 5, Y],
      [x - half - 5, top + 9],
      [x - half + 4, top],
      [x + half - 4, top],
      [x + half + 5, top + 9],
      [x + half + 5, Y],
    ],
    K.ink,
  );
  metalPoly(
    c,
    [
      [x - half - 2, Y],
      [x - half - 2, top + 9],
      [x - half + 4, top + 3],
      [x + half - 4, top + 3],
      [x + half + 2, top + 9],
      [x + half + 2, Y],
    ],
    K.iron,
  );
  R(c, x - half, top + 9, half * 2, h - 9, K.deep);
  R(c, x - half + 2, top + 11, half - 3, h - 15, K.blue);
  R(c, x + 1, top + 11, half - 3, h - 15, K.blue);
  R(c, x - half + 4, top + 15, half - 8, 12, K.cut);
  R(c, x + 4, top + 15, half - 8, 12, K.cut);
  R(c, x - half + 4, top + 15, half - 8, 1, K.edge);
  R(c, x + 4, top + 15, half - 8, 1, K.steel);
  for (const sign of [-1, 1]) {
    beam(c, x + sign * (half - 4), top + 36, x + sign * 4, top + 42, K.iron, 2);
    R(c, x + sign * (half + 4), top + 20, 2, 18, K.steel);
  }
  R(c, x - half - 5, Y - 3, half * 2 + 11, 3, K.steel);
  R(c, x - half - 1, Y - 2, half * 2 + 2, 1, accent);
  if (serviceName) servicePlaque(c, x, top, serviceName);
  else {
    const lab = Math.max(35, 6 * dst.length + 6);
    inset(c, x - Math.floor(lab / 2), top - 12, lab, 11, K.deep);
    drawText(c, dst, x, top - 10, K.hot, 1, "center");
  }
  R(c, x + half + 5, Y - 30, 5, 10, K.ink);
  R(c, x + half + 6, Y - 29, 3, 3, accent);
  R(c, x + half + 6, Y - 23, 2, 1, K.steel);
}
// Al aproximarse las dos hojas se separan. La luz de umbral invita a cruzar, pero no cambia
// de estancia sin una nueva pulsación de contexto. El hueco está detrás de las botas.
function openSeal(c, n, d, amount) {
  const wide = n.type === "hub" || n.type === "dock",
    hw = wide ? 23 : 17,
    yt = -(wide ? 71 : 64) + 10,
    ht = -yt - 3,
    gap = Math.round((hw - 4) * amount);
  if (gap < 1) return;
  const x = d.x;
  R(c, x - hw, yt, hw * 2, ht, K.cut);
  R(c, x - gap, yt + 1, gap * 2, ht - 1, K.void);
  R(c, x - gap, yt + 8, 1, ht - 9, K.rust);
  R(c, x - gap + 2, yt + 9, 1, ht - 14, K.blue);
  R(c, x + gap - 2, yt + 9, 1, ht - 14, K.blue);
  if (gap > 4) {
    R(c, x - gap + 3, -11, gap * 2 - 6, 6, K.deep);
    beam(c, x - gap + 3, -9, x - gap, -5, K.steel);
    beam(c, x + gap - 4, -9, x + gap - 1, -5, K.steel);
    R(c, x - 2, -11, 4, 1, K.light);
  }
  for (const [a, b] of [
    [x - hw, x - gap],
    [x + gap, x + hw],
  ]) {
    const w = b - a;
    R(c, a, yt + 1, w, ht - 2, K.blue);
    R(c, a + 1, yt + 6, w - 2, 9, K.cut);
    R(c, a + 1, yt + 6, w - 2, 1, K.steel);
    R(c, a + 1, yt + 25, w - 2, 2, K.iron);
  }
  R(c, x - gap - 1, yt + 2, 1, ht - 3, K.edge);
  R(c, x + gap, yt + 2, 1, ht - 3, K.steel);
  R(c, x + hw + 6, -29, 3, 3, K.hot);
}
function plateFloor(c, w, r) {
  R(c, 0, Y - 6, w, 17, K.iron);
  R(c, 0, Y - 6, w, 2, K.steel);
  R(c, 0, Y + 7, w, 4, K.blue);
  for (let x = -14; x < w; x += 33) {
    beam(c, x, Y - 4, x + 13, Y + 6, K.deep);
    beam(c, x + 1, Y - 4, x + 14, Y + 6, K.steel);
  }
  R(c, 0, Y + 11, w, 15, K.deep);
  R(c, 0, Y + 11, w, 2, K.edge);
  R(c, 0, Y + 23, w, 3, K.ink);
  for (let x = 5; x < w - 19; x += 33) {
    R(c, x, Y + 16, 22, 5, K.cut);
    for (let j = 0; j < 4; j++) R(c, x + 2 + j * 5, Y + 17, 2, 2, K.iron);
  }
  truss(c, 0, Y + 26, w, 14, 36, true);
  dots(c, 5, Y + 12, w - 8, r);
  for (let i = 0; i < w / 10; i++) {
    const x = 7 + r() * (w - 14),
      y = Y - 3 + r() * 9;
    R(c, x, y, 1 + r() * 4, 1, r() > 0.45 ? K.edge : K.blue);
  }
}
function cladding(c, n, r) {
  const w = n.width,
    h = n.height,
    roof = Y - h;
  // Costillas y bandejas empotradas en el techo: la sala se siente cerrada, no otro solar exterior.
  for (let x = 7; x < w - 8; x += 47) {
    R(c, x, roof - 24, 34, 15, K.cut);
    R(c, x + 1, roof - 24, 31, 2, K.iron);
    for (let j = 0; j < 5; j++) R(c, x + 3 + j * 6, roof - 20, 3, 8, K.deep);
  }
  R(c, 0, roof, w, h, K.cut);
  R(c, 5, roof + 9, w - 10, h - 9, K.blue);
  R(c, 6, roof + 18, w - 12, 6, K.deep);
  R(c, 6, Y - 16, w - 12, 13, K.deep);
  for (let x = 8; x < w - 12; x += n.rib) {
    const pw = Math.min(n.rib - 4, w - 10 - x);
    R(c, x, roof + 25, pw, h - 45, n.skin % 2 ? "#425356" : "#475757");
    R(c, x + 1, roof + 26, pw - 2, 1, K.iron);
    R(c, x + 3, Y - 26, pw - 6, 1, K.steel);
    R(c, x - 2, roof + 5, 3, h - 17, K.cut);
    R(c, x, roof + 6, 2, h - 18, K.iron);
    dots(c, x + 4, Y - 23, pw - 8, r);
    if (pw > 19) {
      const y = roof + 33;
      beam(c, x + 3, y, x + 3, y + 13, K.steel);
      beam(c, x + 3, y + 13, x + 8, y + 18, K.iron);
      R(c, x + 8, y + 18, pw - 13, 1, K.iron);
      for (let j = 0; j < 3; j++) R(c, x + 5 + j * 3, Y - 30, 2, 2, j === 0 ? K.edge : K.blue);
    }
    if (r() > 0.44) {
      R(c, x + 4, roof + 11, Math.min(25, pw - 7), 3, K.cu);
      R(c, x + 4, roof + 11, Math.min(25, pw - 7), 1, K.light);
    }
  }
  for (let j = 0; j < 2; j++) {
    const yy = roof + 12 + j * 4;
    R(c, 5, yy, w - 10, 3, K.ink);
    R(c, 6, yy, w - 12, 1, j ? K.steel : K.cu);
  }
  truss(c, 2, roof - 10, w - 4, 15, 29);
  R(c, 0, roof + 6, w, 2, K.rust);
  R(c, 0, roof + 6, w, 1, K.light);
  const sorted = n.doors.map((d) => d.x).sort((a, b) => a - b),
    windows = [];
  let left = 13;
  for (const right of [...sorted.map((x) => x - 31), w - 13]) {
    if (right - left >= 17) {
      const extra = n.type === "room" ? 6 : 1,
        ww = Math.min(right - left - 4, n.type === "room" ? 210 : n.type === "hub" ? 89 : 76),
        x = left + Math.floor((right - left - ww) / 2),
        ht = n.type === "room" ? 24 + n.skin * 6 : n.type === "hub" ? 30 : 23;
      windows.push(glazing(c, x, roof + 25 + extra, ww, ht, r, n.type !== "wing"));
    }
    left = right + 62;
  }
  for (let j = 0; j < 3; j++) {
    const y = Y - 16 + j * 3;
    R(c, 6, y, w - 12, 2, j ? K.cut : K.iron);
  }
  for (let x = 7; x < w - 12; x += n.rib * 2) {
    R(c, x, roof + 5, 14, 4, K.ink);
    R(c, x + 1, roof + 5, 12, 2, K.cu);
    R(c, x + 2, roof + 5, 7, 1, K.hot);
  }
  return windows;
}
function dockMachinery(c, def, n, r) {
  const w = n.width,
    m = w - 136;
  // El cuadro del pórtico se lee contra el vacío; el extremo derecho enlaza físicamente con el vestíbulo.
  const top = Y - 113 - def.hull.bridge * 4;
  truss(c, 23, top, m - 27, 12, 23);
  hazard(c, 27, top + 1, 38, 4);
  truss(c, m - 72, top - 9, 113, 8, 15, true);
  for (const x of [29, m - 48]) {
    beam(c, x, Y - 6, x + 17, top + 11, K.ink, 6);
    beam(c, x + 2, Y - 8, x + 17, top + 11, K.iron, 3);
    beam(c, x + 2, Y - 13, x + 28, Y - 46, K.cut, 3);
    R(c, x - 1, Y - 12, 11, 6, K.steel);
  }
  R(c, m - 93, top + 11, 18, 5, K.rust);
  R(c, m - 91, top + 11, 15, 2, K.cream);
  for (const dx of [0, 3]) beam(c, m - 86 + dx, top + 17, m - 86 + dx, top + 42, K.iron);
  R(c, m - 89, top + 42, 9, 4, K.cu);
  beam(c, m - 86, top + 47, m - 83, top + 50, K.steel, 2);
  R(c, m - 82, top + 46, 2, 5, K.cream);
  for (let j = 0; j < 3; j++) tank(c, m - 21 + j * 16, Y - 47 - (j % 2) * 7, 14, 40 + (j % 2) * 7, true);
  for (let x = 6; x < m - 25; x += 27) {
    R(c, x, Y - 23, 2, 17, K.iron);
    R(c, x + 1, Y - 23, 1, 4, K.cream);
  }
  R(c, 7, Y - 22, m - 38, 2, K.steel);
  R(c, 7, Y - 16, m - 38, 1, K.blue);
  metalPoly(
    c,
    [
      [m, Y - 6],
      [m, Y - 75],
      [m + 18, Y - 99],
      [w, Y - 99],
      [w, Y - 6],
    ],
    K.cut,
  );
  metalPoly(
    c,
    [
      [m + 5, Y - 6],
      [m + 5, Y - 73],
      [m + 21, Y - 93],
      [w - 4, Y - 93],
      [w - 4, Y - 6],
    ],
    K.iron,
  );
  beam(c, m + 1, Y - 75, m + 17, Y - 98, K.cream, 3);
  R(c, m + 18, Y - 98, w - m - 18, 3, K.edge);
  R(c, m + 10, Y - 71, 7, 58, K.burn);
  R(c, m + 11, Y - 71, 2, 58, K.light);
  R(c, m + 22, Y - 88, 28, 6, K.deep);
  for (let j = 0; j < 5; j++) R(c, m + 24 + j * 5, Y - 86, 3, 2, j === 3 ? K.mint : K.blue);
  hazard(c, w - 20, Y - 76, 14, 5);
  dots(c, m + 19, Y - 10, 109, r);
  drawText(c, "D0", m + 16, Y - 42, K.cream);
}
/* Custodios de las mazmorras: los cuatro modelos existentes, en alerta al detectar EVA. */
function guardDrone(c, x, t, z, kind="lab") {
  const bob=Math.round(Math.sin(t*2.1)*1.2), awake=!!z?.alerted||z?.mode==="wind";
  sentryPortrait(c,kind,x,-18+bob,0.76,awake);
}
function guardPulse(c, z) {
  const p=z?.pulse;
  if(!p)return;
  // Mismo núcleo brillante de los pulsos enemigos planetarios, más una estela corta
  // para que el tiro de F0 se lea sobre el fondo oscuro del casco.
  drawEnemyBolt(c,Math.round(p.x),Math.round(p.y));
  const n=Math.hypot(p.vx,p.vy)||1,ux=p.vx/n,uy=p.vy/n;
  for(let i=1;i<=3;i++)R(c,Math.round(p.x-ux*i*3),Math.round(p.y-uy*i*3),1,1,i===1?"#f3d891":"#d88d55");
}
function fortShot(c, squad) {
  // Mismo arte del proyectil móvil de FieldCombat; las balas se desplazan y colisionan
  // desde la boca del arma en la lógica de fort_watch.js.
  for(const b of squad?.bolts||[])drawSuitBolt(c,Math.round(b.x),Math.round(b.y),b.vx,b.vy);
}
function fortDockMachinery(c, def, n, r) {
  const w=n.width, top=Y-112;
  // Esclusa blindada, no grúa de astillero: marcos de absorción, búnker y blindaje ablativo.
  R(c,12,top,w-24,9,K.ink); R(c,18,top+2,w-36,3,K.rust);
  truss(c,21,top+12,w-45,12,20,true);
  for(const x of [31,78,w-106,w-54]){
    R(c,x,Y-92,9,82,K.deep); R(c,x+2,Y-89,4,71,K.iron);
    R(c,x-3,Y-25,15,6,K.ink); R(c,x-2,Y-24,13,2,K.light);
    for(let j=0;j<4;j++)R(c,x+1,Y-75+j*14,3,4,j%2?K.rust:K.steel);
  }
  metalPoly(c,[[w-154,Y-13],[w-154,Y-79],[w-135,Y-101],[w-21,Y-101],[w-7,Y-86],[w-7,Y-13]],K.cut);
  R(c,w-140,Y-76,104,52,K.deep); R(c,w-135,Y-70,93,3,K.iron);
  for(let i=0;i<7;i++){
    const x=w-130+i*13;
    R(c,x,Y-62,6,33,i%2?K.ink:K.blue);
    R(c,x+1,Y-60,2,28,i%3===0?K.burn:K.iron);
  }
  // Costado roto: la boca exterior está apuntalada con vigas y una advertencia de evacuación.
  metalPoly(c,[[w-106,Y-50],[w-82,Y-68],[w-53,Y-58],[w-42,Y-31],[w-65,Y-19],[w-100,Y-25]],K.void);
  beam(c,w-100,Y-54,w-61,Y-24,K.steel,3); beam(c,w-83,Y-63,w-54,Y-39,K.rust,3);
  hazard(c,w-137,Y-17,75,4);
  for(let x=16;x<Math.min(w-180,190);x+=29){
    R(c,x,Y-28,11,19,K.ink); R(c,x+2,Y-26,7,12,K.iron);
    R(c,x+3,Y-21,5,2,x%2?K.burn:K.light);
  }
  R(c,18,Y-8,w-36,2,K.steel);
}
function fortressDamage(c,n,r) {
  const w=n.width, roof=Y-n.height, seed=makeRng(n.windowSeed^0x7a31c4d9);
  // Blindajes arrancados, hollín y cableado de emergencia: marcas distintas en cada módulo.
  for(let i=0;i<3;i++){
    const x=22+seed()*Math.max(1,w-86), y=roof+28+seed()*Math.max(1,n.height-64), ww=17+seed()*27;
    metalPoly(c,[[x,y+2],[x+5,y],[x+ww,y+1],[x+ww-3,y+6],[x+ww,y+10],[x+4,y+11]],i===1?"#101311":"#20231f");
    beam(c,x+3,y+3,x+ww-5,y+6,i===0?K.rust:K.ink,2);
    if(i===0){beam(c,x+4,y+10,x+ww*.55,y+18,K.burn,2);beam(c,x+ww*.55,y+18,x+ww-4,y+13,K.light,1);}
  }
  // Dos tubos verticales de emergencia y una luz roja intermitente en la pared.
  for(const x of [Math.round(w*.24),Math.round(w*.73)]){
    R(c,x,roof+10,3,n.height-31,K.ink); R(c,x+1,roof+11,1,n.height-33,K.rust);
    for(let yy=roof+15;yy<Y-28;yy+=19)R(c,x-2,yy,7,2,K.steel);
  }
  const lx=Math.round(w*(.32+seed()*.36));
  R(c,lx-10,roof+7,20,5,K.ink); R(c,lx-7,roof+8,14,2,K.light);
  for(let i=0;i<5;i++){
    const x=8+seed()*(w-16), y=Y-4-seed()*8;
    R(c,x,y,2+seed()*6,1,r()>.5?K.rust:K.iron);
  }
  // Señal de fortaleza pintada sobre placas, desgastada pero legible.
  R(c,w/2-17,roof+29,34,13,K.ink); drawText(c,"F0",w/2,roof+32,K.cream,1,"center");
}
function sheet(def, n, i18n) {
  let maps = sheets.get(def);
  if (!maps) sheets.set(def, (maps = new Map()));
  const key = n.id + "/" + i18n.language;
  if (maps.has(key)) return maps.get(key);
  const r = makeRng(n.windowSeed),
    im = makeCanvas(n.width + M * 2, 222),
    c = im.getContext("2d");
  c.translate(M, 0);
  const w = n.width;
  let windows = [];
  if (n.type === "dock") (def.fortress ? fortDockMachinery : dockMachinery)(c, def, n, r);
  else windows = cladding(c, n, r);
  plateFloor(c, w, r);
  for (const pane of windows) rays(c, pane, w - 5);
  if(def.fortress) fortressDamage(c,n,r);
  if (n.type === "dock") {
    hazard(c, 9, Y + 13, 91, 4);
    hazard(c, w - 72, Y + 13, 64, 4);
    drawText(c, "01", def.shipX + 71, Y + 14, K.cream);
  } else {
    for (const x of [0, w - 7]) {
      R(c, x, Y - n.height, 7, n.height + 9, K.ink);
      R(c, x + 1, Y - n.height + 3, 3, n.height + 1, K.steel);
      hazard(c, x, Y - 21, 7, 5);
    }
    if (n.type === "room") {
      const x = n.doors[0].x < w / 2 ? w - 39 : 11;
      R(c, x - 1, Y - 21, 28, 9, K.deep);
      drawText(c, n.code, x, Y - 20, K.edge);
    }
  }
  for (const d of n.doors)
    hatch(
      c,
      d.x,
      d.to === "H0"
        ? "H0"
        : d.to === "D0"
          ? i18n.t("yardDock")
          : d.to === "A" || d.to === "B"
            ? nodeLabel(def, d.to, i18n)
            : d.to,
      def.nodes[d.to].type === "room" ? K.mint : K.light,
      n.type === "hub" || n.type === "dock",
      yardService(d.to,def) ? nodeLabel(def, d.to, i18n) : null,
    );
  const out = { im, windows };
  maps.set(key, out);
  return out;
}
export function deckScene(c, w, h, y, i18n, scale, others=[], radio=null, unit=null) {
  const prevPalette=K;
  K=y.def?.fortress?FORT_METAL:METAL;
  const n = y.cell,
    fg = y.eva,
    focus = y.walk ? fg.x : y.stage === "exit" || y.stage === "board" ? (fg.x + y.ship.x) / 2 : y.ship.x + 19;
  const cw = w / scale,
    ch = h / scale,
    cam = n.width < cw - 22 ? (n.width - cw) / 2 : clamp(focus - cw * 0.47, -11, n.width - cw + 11),
    floor = Math.round(Math.min(ch - 23, Math.max(ch * 0.71, Math.min(ch - 26, n.height + 26))));
  const entry = sheet(y.def, n, i18n);
  if (n.type !== "dock") {
    // Sección del casco en sombra por encima y por debajo de la cubierta; el vacío se ve a través del cristal.
    R(c, 0, 0, w, h, "#13212b");
    const top = Math.round((floor - n.height - 23) * scale),
      bottom = Math.round((floor + 36) * scale);
    for (let x = -57 - (Math.round(cam * 0.7) % 54); x < w + 8; x += 54) {
      beam(c, x, top, x + 29, 0, "#1e3039", 4);
      beam(c, x, bottom, x + 31, h, "#1a2a33", 3);
    }
    R(c, 0, top - 1, w, 2, K.deep);
    R(c, 0, top + 3, w, 1, K.blue);
    R(c, 0, bottom + 2, w, 3, K.cut);
  }
  c.save();
  c.scale(scale, scale);
  c.translate(-Math.round(cam), floor);
  c.drawImage(entry.im, -M, -Y);
  for (let x = 17, i = 0; x < n.width - 8; x += 36, i++) {
    const active = Math.sin(y.clock * 2.4 - i * 0.47 + n.lamp) > 0.55;
    R(c, x, -1, 8, 3, K.deep);
    R(c, x + 1, -1, 6, 1, active ? K.hot : K.cu);
  }
  if (y.walk) for (const d of n.doors) {
    const locked=!!(y.def?.fortress&&n.type==="room"&&guardHere(y));
    openSeal(c,n,d,locked?0:clamp((51-Math.abs(fg.x-d.x))/37,0,1));
  }
  const service = yardService(n.id,y.def);
  if (service) {
    const a = n.anchors.find((q) => q.kind === "fixture-01");
    if (service === SHOP) drumArt(c, a.x, 0, y.clock, y.saleTime, i18n.language);
    else if (service === EVA_LAB) benchArt(c, a.x, 0, y.clock);
    else if(service.panel==='mineralMill')millInk(c,a.x,0,y.millTime);
    else if(service.panel==='armory')magazineArt(c,a.x,0);
    else if(service===SHIP_LAB)engineeringBench(c,a.x,0,y.clock);
  }
  // 1.6.3 · Guarnición y cofres: sólo en la fortaleza y sólo mientras se camina.
  if (y.def?.fortress && y.walk) {
    const chests = fortChests(y.def, y.body) || [],
      opened = openedBoxes(y.progresoRecord, y.body?.id, chests.length);
    for (const q of chests) {
      if (q.room !== n.id || opened.includes(q.ix)) continue;
      // El botín de la fortaleza se pinta como cofre de casco: chapa oscura con asa ámbar.
      chestArt(c, q.x, 0, "dome", false);
    }
    for(const q of y.fortLoot?.[n.id]||[]){
      const x=Math.round(q.x),yy=Math.round(q.y+Math.sin(y.clock*4+q.x)*1.2),icon=itemIcon(q.kind);
      R(c,x-7,yy-7,14,12,K.ink);R(c,x-5,yy-5,10,8,K.deep);
      if(icon)c.drawImage(icon,x-6,yy-5);
      if(q.n>1)drawText(c,String(q.n),x+4,yy-8,K.cream,1,"center");
    }
    const g=guardHere(y),squad=y.fortGuard?.room===n.id?y.fortGuard:null;
    if(squad){
      for(const z of squad.units)guardPulse(c,z);
      for(const b of squad.bursts||[])burstInk(c,b.x,b.y,b.t);
      fortShot(c,squad);
    }
    if(g){
      for(const q of g.units){
        const z=squad?.units?.[q.index];
        if(!z)continue;
        guardDrone(c,z.x,y.clock,z,g.kind);
        // Cada unidad conserva y muestra su propia vida; al caer desaparece de la sala.
        const bw=18,bx=Math.round(z.x-bw/2),ratio=q.hp/q.max;
        R(c,bx,-40,bw,4,K.ink); R(c,bx+1,-39,bw-2,2,"#43222a");
        R(c,bx+1,-39,Math.round((bw-2)*ratio),2,ratio<1?"#e2743f":"#d8663f");
      }
    }
  }
  const near = y.near();
  if (near && near.to !== "ship") {
    R(c, near.x - 11, 1, 22, 2, K.light);
    R(c, near.x - 8, 1, 16, 1, K.hot);
  }
  const ship=y.ship,tags=[];
  if(n.type==='dock'){
    R(c,ship.x-64,-1,134,3,K.deep);
    const rem=radio?.docked()||[];
    for(const p of rem){
      const {x,y:yy,scale:size}=deckApproach(p);
      c.save();c.globalAlpha=.68;
      NaveAlondra.draw(c,x,yy,hullInk(p,y.clock,size));c.restore();
      if(x>=cam-65&&x<cam+cw+65)tags.push({text:'Alondra · '+radio.tag(p),x,y:yy-108*size-7,livery:p.livery});
    }
    if(tags.length && rem.some(p=>Math.abs(p.sx-ship.x)<20&&p.u>.9))
      tags.unshift({text:'Alondra · '+radio.name,livery:ship.livery,x:ship.x,y:-86});
    NaveAlondra.draw(c,ship.x,0,ship.pose());
  }
  for(const p of others){
    if(p.x<cam-65||p.x>cam+cw+65)continue;
    R(c,p.x-8,-1,16,2,K.deep);
    SpriteEVA.draw(c,p.x,p.y||0,{livery:p.livery,time:y.clock,direction:p.dir,phase:p.phase,walk:p.walk,scale:DECK_EVA_SCALE});
    if(p.x>=cam-9&&p.x<=cam+cw+9)tags.push({text:radio.tag(p),livery:p.livery,x:p.x,y:-55});
  }
  if(y.walk&&others.some(p=>Math.abs(p.x-fg.x)<8))tags.unshift({text:radio.name,livery:fg.livery,x:fg.x,y:-55});
  if (y.walk || (y.stage === "exit" && y.progress() > 0.31) || (y.stage === "board" && y.progress() < 0.69)) {
    const direct = entry.windows.some((v) => {
      const z = fg.x - v.x - (Y - 12 - v.y - v.h) * 0.99;
      return z >= 0 && z < v.w && z % (v.w / v.count) < v.w / v.count - 4;
    });
    if (direct) {
      metalPoly(
        c,
        [
          [fg.x - 5, fg.y],
          [fg.x + 5, fg.y],
          [fg.x + 24, fg.y + 7],
          [fg.x + 14, fg.y + 7],
        ],
        "rgba(25,36,39,.70)",
      );
    }
    R(c, fg.x - 9, fg.y - 1, 20, 2, K.deep);
    const evaPose={
      livery:fg.livery,time:y.clock,direction:fg.facing,phase:fg.phase,walk:fg.walk,
      scale:DECK_EVA_SCALE,tool:y.def?.fortress?0.55:null,
    };
    SpriteEVA.draw(c,fg.x,fg.y,evaPose);
    if(y.def?.fortress&&unit?.mode==="fuego"&&["walk","exit","board"].includes(y.stage)){
      const hand=SpriteEVA.grip(fg.x,fg.y,evaPose);
      c.save();c.translate(hand.x,hand.y);c.scale(DECK_EVA_SCALE,DECK_EVA_SCALE);
      const tip=drawTool(c,{x:0,y:0},fg.facing,0,y.clock,unit);
      c.restore();
      if(unit.flash>0)muzzleFlash(c,{x:hand.x+tip.x,y:hand.y+tip.y},unit.angle,fg.facing);
    }
  }
  drawPilotTags(c,tags,{left:cam,right:cam+cw,top:-floor,bottom:ch-floor});
  // Motas escasas y sólo en la cabeza de los haces; no representan recursos ni interactuables.
  for (const v of entry.windows) {
    for (let j = 0; j < 3; j++) {
      const dr = (j * 17 + y.clock * 3.1) % (Y - v.y - v.h - 9),
        xx = v.x + v.w * (0.12 + 0.29 * j) + dr;
      R(c, xx, v.y + v.h - Y + dr, 1, 1, "rgba(255,220,158,.56)");
    }
  }
  c.restore();
  K=prevPalette;
}
