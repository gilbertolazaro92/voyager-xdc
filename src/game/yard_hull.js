/** Piezas de fundición en píxeles de la estación: mismas cerchas y silueta en carta, vuelo y muelle. */
import { makeCanvas, drawText } from "./assets.js";
import { makeRng, clamp } from "./util.js";
import { block } from "./panel_ink.js";

export const METAL = Object.freeze({
  void: "#0b131c",
  ink: "#15232b",
  cut: "#20313a",
  deep: "#293b42",
  blue: "#3a4d51",
  iron: "#536260",
  steel: "#72807a",
  edge: "#a6a491",
  cream: "#d8c6a3",
  hot: "#ffe2a8",
  rust: "#704938",
  burn: "#985b3e",
  cu: "#c2804e",
  light: "#e8a968",
  lamp: "#ffdc91",
  mint: "#aad1c1",
});
const K = METAL,
  R = block;
// Segmentos de espesor entero y relleno por filas; las barandillas no pierden un píxel al reducir.
export function beam(c, x0, y0, x1, y1, col, n = 1) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  c.fillStyle = col;
  for (let i = 0; i <= m; i++)
    c.fillRect(Math.round(x0 + ((x1 - x0) * i) / m), Math.round(y0 + ((y1 - y0) * i) / m), n, n);
}
export function metalPoly(c, points, col) {
  const ys = points.map((p) => p[1]);
  c.fillStyle = col;
  for (let y = Math.floor(Math.min(...ys)); y < Math.ceil(Math.max(...ys)); y++) {
    const s = y + 0.5,
      xx = [];
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i],
        [x2, y2] = points[(i + 1) % points.length];
      if ((y1 <= s && y2 > s) || (y2 <= s && y1 > s)) xx.push(x1 + ((x2 - x1) * (s - y1)) / (y2 - y1));
    }
    xx.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xx.length; i += 2)
      c.fillRect(Math.round(xx[i]), y, Math.max(0, Math.round(xx[i + 1]) - Math.round(xx[i])), 1);
  }
}
export function truss(c, x, y, w, h, step, dark = false) {
  const a = dark ? K.cut : K.iron,
    b = dark ? K.blue : K.edge;
  R(c, x, y, w, h > 14 ? 3 : 2, a);
  R(c, x, y + h, w, 3, K.cut);
  R(c, x, y, w, 1, b);
  R(c, x, y + h, w, 1, a);
  for (let j = 0; j < w - 1; j += step) {
    const n = Math.min(w - 1 - j, step);
    beam(c, x + j, y + 2, x + j + n * 0.5, y + h - 1, a, 2);
    beam(c, x + j + n * 0.5, y + h - 1, x + j + n, y + 2, a, 2);
    R(c, x + j, y, 2, 2, b);
  }
}
export function hazard(c, x, y, w, h) {
  R(c, x, y, w, h, K.rust);
  for (let j = 0; j < h; j++)
    for (let i = -h; i < w; i += 9) {
      const a = clamp(i + h - j, 0, w),
        b = clamp(i + h - j + 4, 0, w);
      R(c, x + a, y + j, b - a, 1, K.light);
    }
}
export function tank(c, x, y, w, h, dark = false) {
  const a = dark ? K.deep : K.blue;
  metalPoly(
    c,
    [
      [x + 4, y],
      [x + w - 4, y],
      [x + w, y + 4],
      [x + w, y + h - 4],
      [x + w - 4, y + h],
      [x + 4, y + h],
      [x, y + h - 4],
      [x, y + 4],
    ],
    K.ink,
  );
  R(c, x + 2, y + 4, w - 4, h - 8, a);
  R(c, x + 4, y + 2, w - 8, h - 4, a);
  R(c, x + 5, y + 2, 3, h - 4, dark ? K.blue : K.steel);
  R(c, x + 4, y + 1, w - 8, 2, K.edge);
  R(c, x + w - 5, y + 4, 3, h - 8, K.cut);
  for (const yy of [5, h - 8]) {
    R(c, x, y + yy, w, 3, K.ink);
    R(c, x + 1, y + yy, w - 2, 1, K.steel);
  }
  R(c, x + w / 2 - 2, y - 3, 4, 3, K.iron);
}
function moduleBox(c, x, y, w, h, shade = 0) {
  const d = 6;
  metalPoly(
    c,
    [
      [x, y + 3],
      [x + d, y - 2],
      [x + w + d, y - 2],
      [x + w, y + 3],
    ],
    shade ? K.steel : K.cream,
  );
  metalPoly(
    c,
    [
      [x + w, y + 3],
      [x + w + d, y - 2],
      [x + w + d, y + h - d],
      [x + w, y + h],
    ],
    K.cut,
  );
  R(c, x, y + 3, w, h - 3, shade ? K.iron : K.edge);
  R(c, x, y + 3, w, 2, shade ? K.edge : K.hot);
  R(c, x, y + h - 4, w, 4, K.blue);
  for (let k = 6; k < w; k += 14) {
    R(c, x + k, y + 3, 2, h - 6, K.blue);
    R(c, x + k + 2, y + 5, 1, h - 11, shade ? K.edge : K.cream);
    R(c, x + k - 3, y + 6, 1, 1, K.cream);
  }
}
const hulls = new WeakMap();
function fortressHull(def) {
  const im = makeCanvas(280, 150), c = im.getContext("2d"), r = makeRng(def.seed ^ 0x6f31a4d9);
  // F0: fortaleza de asedio, no astillero. Se conserva intacto el muelle lateral para
  // que la cinemática de atraque use la misma referencia geométrica que el casco.
  const hull = "#191b1a", armor = "#353832", edge = "#77715d", rust = "#a6472e", glow = "#fa673e";
  metalPoly(c, [[31,75],[52,55],[82,52],[98,39],[207,39],[231,50],[256,51],[265,61],[254,71],[243,72],[239,104],[222,115],[113,113],[99,101],[35,101],[24,91]], hull);
  metalPoly(c, [[45,73],[61,59],[91,57],[105,44],[202,44],[224,55],[249,56],[256,62],[243,67],[232,69],[229,98],[217,107],[116,107],[102,96],[43,96],[33,89]], armor);
  // Placas balísticas superpuestas, con remaches y marcas de calor.
  for (let i=0;i<7;i++) {
    const x=68+i*22, top=49+(i%2)*5;
    metalPoly(c, [[x,top+4],[x+7,top],[x+19,top+1],[x+20,top+30],[x+14,top+35],[x+1,top+31]], i%3===0?"#4a4034":"#494a40");
    beam(c,x+2,top+3,x+17,top+2,edge,1);
    for (const yy of [top+8,top+27]) R(c,x+3,yy,2,2,"#171918");
    if(i%2===0) R(c,x+4,top+15,12,2,rust);
  }
  // Silos blindados y torreta de defensa; tres cañones ya humeantes.
  for (let i=0;i<3;i++) {
    const x=156+i*26, y=28+(i%2)*5;
    R(c,x,y+12,17,14,"#252722"); R(c,x+2,y+7,13,8,edge);
    R(c,x+6,y,5,12,"#292b27"); R(c,x+7,y-7,3,10,"#4c4035");
    R(c,x+7,y-10,3,4,"#2a2520"); R(c,x+4,y+12,9,2,"#171918");
    R(c,x+2,y-2,13,1,"#a64b31");
    R(c,x+4,y-5,2,3,i===1?"#5a4638":"#80603f");
    if(i===0||i===2){R(c,x+11,y-8,2,1,"#d3663d"); R(c,x+12,y-11,1,2,"#98907a");}
  }
  // Espina de casco reforzada, radiadores partidos y placas solares ennegrecidas.
  truss(c,57,105,174,12,19,true); truss(c,113,29,94,7,17,true);
  for(let i=0;i<5;i++){
    const x=92+i*31, y=20+(i%2)*4;
    metalPoly(c,[[x,y+4],[x+9,y],[x+23,y+2],[x+17,y+15],[x-3,y+13]],"#202826");
    beam(c,x+1,y+5,x+18,y+7,i%2?"#596055":"#783e30");
    if(i===1||i===4) metalPoly(c,[[x+6,y],[x+12,y+2],[x+9,y+14],[x+4,y+11]],"#090c0b");
  }
  // Brecha abierta y costillas expuestas en estribor; el muelle a babor sigue operativo.
  metalPoly(c,[[224,68],[239,65],[251,70],[247,78],[258,83],[244,89],[239,100],[225,98],[230,88],[218,83]],"#080a09");
  for(let i=0;i<5;i++) beam(c,224+i*4,72,237+i*3,94,i%2?"#857258":rust,2);
  R(c,240,78,12,2,glow); R(c,235,85,8,1,"#ffb05b");
  // Marca F0 pintada a mano sobre la placa de mando; sin rótulos ni silueta de astillero.
  R(c,125,77,27,15,"#111412"); R(c,127,79,23,11,"#6d3327");
  drawText(c,"F0",138,81,"#f0c77c",1,"center");
  for(let i=0;i<36;i++){
    const x=43+r()*202,y=44+r()*59;
    if(r()>.42) R(c,x,y,1+r()*4,1,r()>.4?"#171a18":"#8e4a33");
  }
  // Muelle lateral compatible con la trayectoria de aproximación de Alondra.
  metalPoly(c,[[8,87],[34,74],[127,74],[105,87]],"#77715d");
  metalPoly(c,[[8,87],[105,87],[105,94],[8,94]],"#292c28");
  metalPoly(c,[[105,87],[127,74],[127,81],[105,94]],"#171a19");
  for(let j=0;j<6;j++) beam(c,20+j*15,85,41+j*15,75,j%2?"#51483b":edge);
  beam(c,9,86,105,86,"#c0a36d");
  for(const x of [32,55,79,102]) { R(c,x,73,2,3,"#171a19"); R(c,x,71,2,2,glow); }
  R(c,14,94,88,4,"#543627");
  R(c,14,95,86,1,"#db873f");
  return im;
}
export function hullPlate(def) {
  if(def?.fortress){let im=hulls.get(def);if(!im){im=fortressHull(def);hulls.set(def,im);}return im;}
  let im = hulls.get(def);
  if (im) return im;
  im = makeCanvas(280, 150);
  const c = im.getContext("2d"),
    v = def.hull,
    r = makeRng(def.seed ^ 1479);
  // Pértiga dorsal, antenas y placas solares desfasadas detrás de la estructura principal.
  for (let j = 0; j < 2; j++) {
    const x = 128 + j * 27,
      y = 53 - v.mast + j * 11;
    beam(c, x, 54, x, y, K.steel, 2);
    beam(c, x - 3, y + 8, x + 4, y + 8, K.cu);
    R(c, x, y - 2, 1, 2, K.lamp);
  }
  for (let i = 0; i < v.solar; i++) {
    const x = 144 + i * 13,
      y = 22 + (i % 2) * 3;
    beam(c, x + 3, 55, x + 7, y + 11, K.iron, 2);
    metalPoly(
      c,
      [
        [x, y + 5],
        [x + 5, y],
        [x + 16, y],
        [x + 11, y + 14],
        [x - 5, y + 14],
      ],
      "#314452",
    );
    beam(c, x + 4, y, x + 15, y, K.edge);
    for (let j = 3; j < 13; j += 4) beam(c, x + 4 - j * 0.38, y + j, x + 14 - j * 0.38, y + j, "#596c71");
  }
  truss(c, 37, 65, 210, 18, 23, true);
  for (let j = 0; j < 3; j++) tank(c, 194 + 12 * j, 53 + (j % 2) * 4, 11, 31, true);
  moduleBox(c, 116, 51, 47, 21, 1);
  moduleBox(c, 139, 45 - v.bridge * 2, 23, 11);
  R(c, 143, 48 - v.bridge * 2, 15, 3, K.ink);
  R(c, 144, 48 - v.bridge * 2, 8, 1, K.mint);
  // Contrapluma, carro, cable y polea: una grúa con un hueco real bajo la celosía.
  const beamY = 69 - v.crane;
  truss(c, 29, beamY, 86, 8, 12);
  hazard(c, 94, beamY, 20, 3);
  beam(c, 48, 77, 65, beamY + 9, K.ink, 6);
  beam(c, 48, 74, 65, beamY + 8, K.cu, 3);
  beam(c, 68, beamY + 9, 79, 75, K.iron, 4);
  beam(c, 65, beamY + 8, 68, beamY + 9, K.hot, 2);
  moduleBox(c, 28, beamY - 2, 16, 12, 1);
  R(c, 87, beamY + 8, 11, 3, K.edge);
  beam(c, 91, beamY + 10, 91, 54, K.steel);
  beam(c, 94, beamY + 10, 94, 54, K.iron);
  R(c, 90, 54, 6, 3, K.cu);
  R(c, 92, 57, 2, 4, K.steel);
  R(c, 93, 60, 4, 1, K.edge);
  // Columna de acoplamiento y osatura suspendida bajo los módulos habitables.
  truss(c, 61, 89, 176, 14, 21);
  truss(c, 116, 108, 99, 14, 18, true);
  for (let j = 0; j < v.tanks; j++) tank(c, 134 + j * 16, 93 + (j % 2) * 5, 15, 29 + Math.floor(r() * 14), false);
  tank(c, 228, 75, 20, 40, true);
  tank(c, 247, 68, 15, 37, true);
  moduleBox(c, 115, 66, 109, 26);
  moduleBox(c, 224, 66, 31, 16, 1);
  R(c, 119, 75, 100, 6, K.ink);
  for (let i = 0; i < 17; i++) {
    const x = 121 + i * 5.7;
    R(c, x, 76, 3, 3, i % 5 === 2 ? K.blue : i % 3 === 2 ? K.mint : K.lamp);
  }
  for (const x of [118, 154, 193, 215]) {
    R(c, x, 67, 4, 26, K.deep);
    R(c, x, 67, 2, 24, K.steel);
    R(c, x, 66, 4, 2, K.hot);
  }
  drawText(c, "S0", 169, 84, K.ink);
  R(c, 202, 83, 10, 2, K.burn);
  R(c, 202, 87, 6, 1, K.blue);
  // Muelle lateral: cubierta con profundidad y cantos de advertencia. El pie de pista está en (73,85).
  metalPoly(
    c,
    [
      [8, 87],
      [34, 74],
      [127, 74],
      [105, 87],
    ],
    K.steel,
  );
  metalPoly(
    c,
    [
      [8, 87],
      [105, 87],
      [105, 94],
      [8, 94],
    ],
    K.deep,
  );
  metalPoly(
    c,
    [
      [105, 87],
      [127, 74],
      [127, 81],
      [105, 94],
    ],
    K.ink,
  );
  for (let j = 0; j < 6; j++) beam(c, 20 + j * 15, 85, 41 + j * 15, 75, K.blue);
  beam(c, 9, 86, 105, 86, K.cream);
  hazard(c, 15, 88, 83, 4);
  truss(c, 16, 95, 87, 9, 16);
  beam(c, 37, 104, 65, 114, K.blue, 3);
  beam(c, 65, 114, 92, 104, K.iron, 2);
  for (const x of [32, 55, 79, 102]) {
    R(c, x, 73, 2, 3, K.ink);
    R(c, x, 72, 2, 1, K.lamp);
  }
  R(c, 250, 62, 2, 6, K.steel);
  R(c, 250, 61, 2, 1, K.cu);
  // Canalizaciones, remiendos de pintura, flejes y aisladores. Las marcas se siembran sólo sobre el metal.
  for (let i = 0; i < 23; i++) {
    const x = 121 + r() * 97,
      y = 70 + r() * 3;
    R(c, x, y, 1 + r() * 3, 1, i % 4 ? K.steel : K.cu);
  }
  for (const x of [122, 161, 202]) {
    R(c, x, 91, 12, 5, K.ink);
    R(c, x, 91, 12, 2, K.steel);
    beam(c, x + 1, 96, x + 5, 100, K.iron, 2);
    R(c, x + 5, 100, 9, 2, K.iron);
  }
  for (let j = 0; j < 5; j++) {
    R(c, 228, 69 + j * 2, 11, 1, j % 2 ? K.cream : K.blue);
    R(c, 33 + j * 2, 69 - v.crane, 1, 3, K.deep);
  }
  for (let j = 0; j < 10; j++) {
    const x = 140 + j * 8;
    R(c, x, 104 + (j % 2) * 4, 2, 6, K.rust);
    R(c, x, 105 + (j % 2) * 4, 1, 4, K.cu);
  }
  // Antena de haz estrecho a babor. Su borde recibe el mismo sol que la cubierta.
  const dx = 105,
    dy = 55;
  beam(c, dx + 4, dy + 8, dx + 3, dy - 3, K.iron, 2);
  metalPoly(
    c,
    [
      [dx - 8, dy - 12],
      [dx + 9, dy - 3],
      [dx + 6, dy],
      [dx, dy - 1],
      [dx - 5, dy - 5],
    ],
    K.steel,
  );
  beam(c, dx - 9, dy - 13, dx + 9, dy - 4, K.cream);
  beam(c, dx, dy - 8, dx + 1, dy - 14, K.steel);
  R(c, dx + 1, dy - 15, 2, 2, K.hot);
  hulls.set(def, im);
  return im;
}
export function hullIcon(c, def, x, y, r) {
  if (r < 9) {
    x = Math.round(x);
    if(def?.fortress){
      R(c,x-7,y,14,5,"#171a19"); R(c,x-5,y-3,11,4,"#4b4032");
      R(c,x-2,y-6,7,4,"#31352f"); R(c,x+2,y-8,2,4,"#a6472e");
      R(c,x-7,y+2,4,2,"#c2804e"); R(c,x+4,y-1,3,2,"#fa673e");
      return;
    }
    y = Math.round(y);
    R(c, x - 6, y + 1, 12, 3, K.ink);
    R(c, x - 5, y, 11, 2, K.light);
    R(c, x - 3, y - 5, 2, 6, K.cream);
    R(c, x - 4, y - 5, 7, 1, K.lamp);
    R(c, x + 1, y - 2, 4, 6, K.steel);
    R(c, x + 1, y + 4, 3, 2, K.cu);
    return;
  }
  const im = hullPlate(def),
    w = r * 2.65,
    h = (w * 150) / 280;
  c.imageSmoothingEnabled = false;
  c.drawImage(im, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
}
