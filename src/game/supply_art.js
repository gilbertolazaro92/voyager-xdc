import { boxesArt } from './return_art.js';
/** Serie NIDO / NEST: el mismo asa, nervios y dos cerrojos de cobre en la vitrina, la caja y el casco. */
import { block, cut, plate } from "./panel_ink.js";
import { METAL, metalPoly, beam, hazard } from "./yard_hull.js";
import { drawText } from "./assets.js";
import { SpriteEVA } from "./eva_model.js";
import { clamp, wrapDelta } from "./util.js";
import { IOLITE } from "./world.js";
import { personalArt } from "./vestige_art.js";
import { FEET, HATCH, ROOMS } from "./habitat.js";
const R = block,
  P = metalPoly,
  L = beam,
  K = METAL,
  iv = "#e0d6b6",
  shine = "#fff0cb",
  dust = "#a69e88",
  burn = "#9e532f",
  orange = "#ed984d",
  night = "#202b30",
  shadow = "#495654",
  glass = "#233e4c",
  sea = "#7eb5b0";
function band(c, x, y, w, h, a = iv, b = dust) {
  cut(c, x, y, w, h, night, 2);
  cut(c, x + 1, y + 1, w - 2, h - 2, b, 1);
  R(c, x + 2, y + 1, w - 4, 2, a);
  R(c, x + 2, y + h - 3, w - 4, 1, shadow);
}
function ring(c, x, y, r, col) {
  for (let i = -r; i <= r; i++) {
    const dx = Math.round(Math.sqrt(r * r - i * i));
    R(c, x - dx, y + i, 2 * dx + 1, 1, col);
  }
}
function bolt(c, x, y) {
  R(c, x, y, 2, 2, shadow);
  R(c, x, y, 1, 1, shine);
}
export function caseArt(c, cx, base, w = 22, h = 11) {
  const x = Math.round(cx - w / 2),
    y = Math.round(base - h),
    rib = Math.max(2, Math.round(w * 0.1));
  R(c, cx - w * 0.18, y - 2, w * 0.36, 2, night);
  R(c, cx - w * 0.13, y - 3, w * 0.26, 1, shine);
  band(c, x, y, w, h);
  R(c, x + 2, y + h * 0.49, w - 4, 1, shadow);
  for (const u of [0.18, 0.73]) {
    const a = x + w * u;
    R(c, a, y + 1, rib, h - 2, burn);
    R(c, a, y + 1, rib - 1, h * 0.59, orange);
    R(c, a - 1, y + h * 0.45, rib + 1, 2, night);
    R(c, a, y + h * 0.45, rib - 1, 1, shine);
  }
  if (w > 40) {
    const tag = x + w * 0.45;
    R(c, x + 4, y + 3, w * 0.12, 1, shine);
    R(c, x + w * 0.26, y + 5, w * 0.42, 2, iv);
    for (const u of [0.31, 0.38, 0.63, 0.7]) {
      R(c, x + w * u, y + h * 0.2, 1, h * 0.62, dust);
      R(c, x + w * u + 1, y + h * 0.2, 1, h * 0.62, "#cfc3a5");
    }
    band(c, tag - 3, y + 6, 19, 7, iv, glass);
    R(c, tag, y + 9, 6, 1, sea);
    for (let i = 0; i < 4; i++) R(c, tag + 7 + i * 2, y + 8, 1, 3, dust);
    for (const u of [0.06, 0.86]) {
      bolt(c, x + w * u, y + h - 5);
      R(c, x + w * u, y + 4, w * 0.07, 2, dust);
    }
    R(c, x + 4, y + h - 6, w * 0.17, 1, iv);
  }
  R(c, cx - 2, y + h * 0.58, 4, 2, night);
  R(c, cx - 1, y + h * 0.58, 2, 1, sea);
}
/** Banco EVA plegado a la cubierta; tablero de diagnóstico, casco en cuna y cajón de módulos.
 * Cabe dentro de fixture-01 (58 × 42). Las piezas se leen por silueta a escala de juego. */
export function benchArt(c, x, y, clock) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  const r = (x, y, w, h, col) => R(c, x, y, w, h, col);
  // Panel de pared: trazo del diagnóstico y llaves colgadas en sus dos tetones.
  cut(c, -25, -42, 50, 21, night, 2);
  r(-23, -40, 46, 17, K.deep); r(-22, -40, 44, 1, K.edge);
  r(-21, -37, 19, 12, K.ink); r(-19, -35, 15, 7, '#233e46');
  r(-18, -31, 4, 1, sea); r(-14, -33, 1, 2, sea); r(-13, -34, 4, 1, K.mint);
  r(-9, -33, 1, 2, sea); r(-8, -31, 3, 1, sea);
  for (let i=0; i<3; i++) r(-20 + 4*i, -25, 2, 1, i===0 && Math.sin(clock*3)>0 ? K.lamp : K.cu);
  for (let i=0; i<4; i++) r(2+5*i, -37, 2, 2, K.ink);
  r(3,-36,2,7,K.steel); r(2,-30,4,2,K.light); r(2,-28,1,2,K.light); r(5,-28,1,2,K.light);
  L(c,12,-34,15,-31,K.cream,2); L(c,15,-31,18,-28,K.cu,2); r(10,-36,2,3,K.cream); r(13,-36,2,2,K.cream);
  // Base asimétrica: un cajón extraíble y un bastidor abierto con tirante.
  r(-26,-17,51,4,night); r(-24,-14,22,12,K.cut); r(-23,-13,20,4,K.steel);
  r(-23,-8,20,4,K.blue); r(-17,-12,8,1,K.cream); r(-17,-7,8,1,K.edge);
  L(c,3,-4,22,-14,K.iron,2); r(21,-15,4,14,K.steel); r(22,-14,2,12,K.iron);
  r(-24,-4,5,4,night); r(20,-3,6,3,night); r(-26,-1,8,1,K.edge); r(18,-1,9,1,K.edge);
  r(-29,-19,58,4,night); r(-28,-19,56,1,K.cream); r(-27,-18,54,1,K.light);
  // Cabeza de prueba sobre la bancada, visera con reborde y tubo lateral (no es otro personaje).
  c.save(); c.translate(9,0);
  r(-15,-21,16,2,K.iron); r(-11,-24,8,3,K.cut);
  cut(c,-17,-33,17,12,night,3); cut(c,-16,-32,15,10,iv,2);
  r(-13,-32,9,1,shine); r(-14,-29,11,5,glass); r(-13,-28,9,1,sea); r(-13,-27,3,1,K.mint);
  r(-2,-28,3,4,K.cu); r(-15,-24,3,1,dust); r(-8,-23,6,1,dust);
  c.restore();
  // El torno de mordaza y el asa de cobre recortan la otra mitad del tablero.
  r(10,-21,12,2,K.edge); r(13,-25,5,4,K.blue); r(9,-26,13,2,K.cu);
  r(9,-28,3,3,K.cream); r(19,-28,3,3,K.cream); r(21,-24,5,1,K.edge); r(25,-25,1,4,K.light);
  c.restore();
}

export function drumArt(c, x, y, t, sale, lang) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  // Sobre el anclaje fijo: peana, tambor acristalado y la guía visible del manipulador.
  R(c, -32, -3, 64, 4, K.ink);
  band(c, -29, -12, 58, 13, K.edge, K.steel);
  hazard(c, -27, -6, 12, 3);
  hazard(c, 16, -6, 11, 3);
  cut(c, -30, -56, 60, 48, night, 5);
  cut(c, -28, -54, 56, 43, K.steel, 4);
  cut(c, -26, -52, 52, 37, glass, 4);
  P(
    c,
    [
      [-24, -46],
      [-17, -50],
      [15, -50],
      [24, -46],
      [24, -24],
      [18, -19],
      [-18, -19],
      [-24, -24],
    ],
    "#314e58",
  );
  P(
    c,
    [
      [-24, -43],
      [-16, -47],
      [16, -47],
      [24, -43],
      [24, -23],
      [15, -20],
      [-16, -20],
      [-24, -23],
    ],
    "#162e3a",
  );
  const progress = sale > 0 ? clamp(1 - sale / 2.1, 0, 1) : 0;
  const spin = clamp(progress / 0.27, 0, 1),
    drop = clamp((progress - 0.36) / 0.45, 0, 1),
    push = clamp((progress - 0.82) / 0.16, 0, 1);
  c.save();
  c.beginPath();
  c.rect(-24, -51, 48, 34);
  c.clip();
  // Dos bandejas coaxiales. La perspectiva elíptica y el giro muestran el fondo del tambor.
  for (const by of [-33, -20]) {
    P(
      c,
      [
        [-24, by - 1],
        [-17, by - 4],
        [15, by - 4],
        [24, by - 1],
        [17, by + 3],
        [-17, by + 3],
      ],
      K.steel,
    );
    P(
      c,
      [
        [-22, by - 1],
        [-16, by - 3],
        [15, by - 3],
        [22, by - 1],
        [16, by + 1],
        [-16, by + 1],
      ],
      K.deep,
    );
    R(c, -17, by + 2, 34, 1, K.edge);
  }
  R(c, -3, -48, 5, 28, K.blue);
  R(c, -2, -48, 2, 28, K.steel);
  for (let k = -2; k <= 2; k++) caseArt(c, -16 + k * 28 + Math.round(spin * 28), -33, 14, 8);
  R(c, -26, -31, 52, 2, K.steel);
  R(c, -26, -29, 52, 1, K.ink);
  R(c, -22, -47, 43, 2, K.iron);
  caseArt(c, -14, -19, 14, 7);
  caseArt(c, 17, -19, 14, 7);
  for (const z of [-22, 19]) {
    L(c, z, -50, z - 7, -36, "#456674", 1);
    L(c, z + 2, -50, z - 3, -39, "#34535f");
  }
  c.restore();
  // La caja seleccionada, a diferencia del stock que queda detrás, sigue físicamente la pinza.
  const gx = Math.round(9 * Math.min(1, spin)),
    gy = Math.round(-37 + drop * 26);
  R(c, -2, -50, 4, 7, orange);
  L(c, 0, -44, gx + 4, gy - 7, K.steel, 3);
  L(c, gx + 4, gy - 7, gx, gy - 3, K.cream, 2);
  R(c, gx - 6, gy - 3, 13, 2, orange);
  R(c, gx - 6, gy - 2, 2, 4, K.edge);
  R(c, gx + 5, gy - 2, 2, 4, K.edge);
  cut(c, -9, -14, 32, 12, night, 2);
  R(c, -7, -13, 28, 2, K.iron);
  if (sale > 0) caseArt(c, gx, gy + 7 + push * 2, 17, 8);
  else {
    R(c, -5, -11, 24, 5, K.blue);
    R(c, -6, -5, 26, 1, K.edge);
    caseArt(c, gx, gy + 7, 17, 8);
  }
  for (const d of [-1, 1]) {
    L(c, d * 21, -52, d * 27, -47, K.edge, 2);
    L(c, d * 27, -22, d * 21, -17, K.iron, 2);
    R(c, d > 0 ? 23 : -25, -44, 3, 7, "#496776");
  }
  L(c, -23, -41, -20, -45, "#6f8b91");
  R(c, 21, -44, 1, 11, "#607b80");
  R(c, -29, -48, 3, 30, K.edge);
  R(c, 26, -48, 2, 30, K.deep);
  R(c, -24, -53, 48, 2, iv);
  band(c, -24, -68, 48, 13, K.edge, night);
  drawText(c, "ORBE 01", 0, -65, shine, 1, "center");
  R(c, -26, -11, 8, 4, progress > 0 ? orange : sea);
  R(c, -16, -10, 2, 2, K.hot);
  bolt(c, 24, -14);
  c.restore();
}
export function oreArt(c, s, camX, camY, w, h) {
  const p = s.planet;
  for (const q of s.veins) {
    if (p.tileAt(q.tx, q.ty) !== IOLITE) continue;
    const x = Math.round(wrapDelta(camX, q.x, p.width)),
      y = Math.round(p.surfaceAt(q.x) - camY);
    if (x < -13 || x > w + 13 || y < -4 || y > h + 17) continue;
    c.save();
    c.translate(x, y);
    if (q.var === 1) c.scale(-1, 1);
    P(
      c,
      [
        [-11, 1],
        [-8, -4],
        [-1, -5],
        [7, -3],
        [10, 1],
      ],
      "#493c52",
    );
    // Geoda en abanico: tres láminas de canto cuadrado y banda clara, distintas de las puntas pálidas de Selene.
    for (const [u, v, k] of [
      [-7, -8, 0],
      [3, -14 + q.var, 1],
      [9, -8, 2],
    ]) {
      const b = k === 0 ? -3 : 0;
      P(
        c,
        [
          [b, -1],
          [u - 3, v + 2],
          [u + 1, v - 2],
          [u + 4, v + 1],
          [b + 3, -1],
        ],
        "#4c246c",
      );
      P(
        c,
        [
          [b, -1],
          [u - 2, v + 2],
          [u + 1, v - 1],
          [u + 2, v + 1],
        ],
        "#aa54e1",
      );
      L(c, u - 2, v + 2, u + 1, v - 1, "#f3c6ff");
      L(c, u - 1, v + 4, u + 3, v + 2, "#d78af0");
    }
    R(c, -6, 0, 11, 2, "#704a76");
    R(c, 0, -3, 4, 2, "#b37bd2");
    c.restore();
  }
}
function hull(c, b, ghost, t, label) {
  const f = b.t ?? 1;
  const feet = clamp((f - 0.07) / 0.29, 0, 1),
    unfold = clamp((f - 0.3) / 0.39, 0, 1),
    lift = clamp((f - 0.62) / 0.35, 0, 1);
  const yy = Math.round((1 - feet) * 3),
    width = Math.round(24 + 76 * unfold),
    left = -Math.floor(width / 2),
    roof = Math.round(-15 - 27 * lift) + yy;
  if (ghost) {
    c.globalAlpha = 0.56;
  }
  for (let i = 0; i < 4; i++) {
    const xx = FEET[i],
      foot = Math.round(b.feet[i] - b.y),
      top = yy - 5,
      joint = Math.round(xx * (0.18 + 0.6 * feet)),
      ax = Math.round(xx * (0.21 + 0.79 * feet)),
      ay = Math.round(top + (foot - top) * feet);
    L(c, joint, top, ax, ay - 2, night, 4);
    L(c, joint + 1, top + 1, ax + 1, ay - 2, iv, 2);
    R(c, ax - 4, ay - 2, 10, 3, shadow);
    R(c, ax - 3, ay - 2, 8, 1, orange);
  }
  if (f < 0.3) {
    caseArt(c, 0, yy, 25, 13);
    return;
  }
  const hi = yy - roof;
  cut(c, left, roof, width, hi, night, 4);
  cut(c, left + 2, roof + 2, width - 4, hi - 5, iv, 2);
  P(
    c,
    [
      [left + 2, roof + hi * 0.56],
      [left + width - 3, roof + hi * 0.44],
      [left + width - 3, yy - 4],
      [left + 2, yy - 4],
    ],
    dust,
  );
  for (let k = 1; k < 6; k++) {
    const xx = left + (k * width) / 6;
    R(c, xx, roof + 5, 1, hi - 7, "#aea58e");
    R(c, xx + 1, roof + 6, 1, hi * 0.44, "#eddfba");
  }
  band(c, left - 1, roof - 3, width + 2, 6, shine, dust);
  R(c, left + 3, yy - 5, width - 6, 4, shadow);
  for (const u of [0.17, 0.76]) {
    const xx = left + u * width;
    R(c, xx - 2, roof + 2, 4, hi - 6, burn);
    R(c, xx - 2, roof + 3, 2, hi - 8, orange);
    band(c, xx - 4, yy - 9, 8, 4, orange, burn);
    bolt(c, xx - 2, yy - 9);
  }
  if (unfold > 0 && unfold < 1) {
    // Dos tapas articuladas: canto superior y tirantes giran alrededor de las bisagras del núcleo.
    for (const side of [-1, 1]) {
      const hinge = 11 * side,
        angle = Math.PI * 0.5 * unfold,
        ex = hinge + side * Math.round(36 * Math.sin(angle)),
        ey = -8 - Math.round(27 * Math.cos(angle));
      P(
        c,
        [
          [hinge, -5],
          [ex, ey],
          [ex, ey - 6],
          [hinge, -13],
        ],
        dust,
      );
      L(c, hinge, -13, ex, ey - 6, shine, 2);
      L(c, hinge, -5, ex, ey, shadow, 2);
      L(c, hinge, -3, ex - side * 4, ey + 1, orange, 2);
      ring(c, hinge, -9, 3, burn);
      R(c, hinge - 1, -10, 2, 2, iv);
    }
  }
  if (lift > 0.1) {
    const yy0 = roof + 7,
      r = Math.max(2, Math.round(6 * lift)),
      px = Math.round(width * 0.19);
    ring(c, px, yy0 + r, r + 2, shadow);
    ring(c, px, yy0 + r, r, glass);
    R(c, px - r + 1, yy0 + r, r + 4, 2, sea);
    R(c, px - 1, yy0 + r - 3, 3, 1, shine);
    const doorX = left + 3;
    cut(c, doorX, roof + 8, 18, hi - 12, shadow);
    cut(c, doorX + 2, roof + 10, 14, hi - 17, night);
    R(c, doorX + 4, roof + 11, 10, 3, glass);
    R(c, doorX + 7, roof + 13, 5, 1, sea);
    R(c, doorX + 13, yy - 13, 2, 2, orange);
    const d = Math.round(b.door - b.y);
    L(c, left + 8, yy - 3, HATCH, d - 1, shadow, 3);
    for (let i = 0; i < 5; i++) {
      const x = Math.round(left + 8 + ((HATCH - left - 8) * i) / 4),
        y = Math.round(yy - 3 + ((d - (yy - 3)) * i) / 4);
      R(c, x - 2, y, 4, 1, iv);
    }
    if (lift > 0.87) {
      P(
        c,
        [
          [left + width - 22, roof + 6],
          [left + width - 12, roof + 2],
          [left + width - 3, roof + 2],
          [left + width - 3, yy - 7],
          [left + width - 17, yy - 7],
        ],
        "#b5a98f",
      );
      band(c, left + width - 18, roof + 11, 12, 14, iv, shadow);
      for (let k = 0; k < 4; k++) R(c, left + width - 15, roof + 14 + k * 2, 7, 1, night);
      L(c, left + 4, roof - 4, left + 12, roof - 8, shadow, 2);
      R(c, left + 12, roof - 8, 15, 2, iv);
      R(c, left + 29, roof - 5, 42, 2, shadow);
      R(c, left + 39, roof - 6, 27, 1, dust);
      for (const [xx, dy, ww] of [
        [-16, 6, 5],
        [-12, 5, 2],
        [-5, 27, 6],
        [8, 25, 3],
        [41, 32, 3],
        [-39, 5, 5],
        [4, 7, 2],
      ]) {
        R(c, xx, roof + dy, ww, 1, dust);
        R(c, xx, roof + dy + 1, 1, 1, iv);
      }
      for (const xx of [left + 20, left + width - 22]) {
        R(c, xx, roof + 5, 8, 4, burn);
        R(c, xx + 1, roof + 5, 6, 1, orange);
        bolt(c, xx + 3, roof + 6);
      }
      R(c, -19, roof + 10, 30, 9, night);
      drawText(c, "N-01", -16, roof + 11, iv);
      R(c, -16, roof + 22, 22, 1, burn);
      for (let i = 0; i < 7; i++) R(c, -12 + i * 4, yy - 11 - (i % 2), 2, 1, shadow);
      R(c, left + 5, roof + 5, 6, 1, sea);
    }
  }
  if (ghost) {
    c.globalAlpha = 1;
    const tint = b.why ? "#ff956e" : "#a6f6d2";
    for (const k of [-1, 1]) {
      R(c, k * 52 - (k === 1 ? 8 : 0), -46, 8, 1, tint);
      R(c, k * 52, -46, 1, 7, tint);
    }
    for (let i = 0; i < 4; i++) R(c, FEET[i] - 5, b.feet[i] - b.y, 11, 2, tint);
    L(c, HATCH - 5, b.door - b.y - 11, HATCH, b.door - b.y - 6, tint);
    L(c, HATCH, b.door - b.y - 6, HATCH + 5, b.door - b.y - 11, tint);
  }
}
export function fieldHabArt(c, s, camX, camY, w, h) {
  const ghost = s.supplyModal?.kind === "plan",
    b = ghost ? s.supplyModal.plan : s.hab;
  if (!b) return;
  const x = Math.round(wrapDelta(camX, b.x, s.planet.width)),
    y = Math.round(b.y - camY);
  if (x < -75 || x > w + 75 || y < -43 || y > h + 65) return;
  c.save();
  c.translate(x, y);
  if(!ghost&&b.claim){ // Pilotes y escala hasta el suelo actual; decoración, nunca roca en la matriz.
    for(let i=0;i<FEET.length;i++){const dx=FEET[i],top=b.feet[i]-b.y,bottom=s.planet.surfaceAt(b.x+dx)-b.y;if(bottom>top+2){R(c,dx-2,top,4,bottom-top,'#40575a');R(c,dx-1,top,1,bottom-top,'#98a99a');}}
    const top=b.door-b.y,end=s.player.groundAt(b.x+HATCH)-b.y;if(end>top+4){R(c,HATCH-5,top,2,end-top,'#84998d');R(c,HATCH+4,top,2,end-top,'#84998d');for(let yy=top+5;yy<end;yy+=7)R(c,HATCH-3,yy,7,1,'#b4b89e');}
  }
  hull(c, b, ghost, s.time, b.name);
  c.restore();
}
// Camarote: carpintería y tejido cálidos frente al circuito de purga de la esclusa.
function port(c, x, y, t, tint) {
  for (const [r, col] of [
    [24, night],
    [22, dust],
    [20, iv],
    [18, shadow],
    [16, "#152839"],
  ])
    ring(c, x, y, r, col);
  c.save();
  for (let j = -14; j <= 14; j++) {
    const dx = Math.floor(Math.sqrt(225 - j * j)),
      sky = j < -5 ? "#253c4b" : j < 2 ? tint : "#596b6b";
    R(c, x - dx, y + j, dx * 2, 1, sky);
  }
  P(
    c,
    [
      [x - 14, y + 4],
      [x - 8, y - 1],
      [x - 3, y + 3],
      [x + 4, y - 3],
      [x + 12, y + 1],
      [x + 14, y + 4],
      [x + 10, y + 7],
      [x - 10, y + 7],
    ],
    "#687877",
  );
  R(c, x - 10, y - 6, 2, 1, iv);
  R(c, x - 5, y - 9, 1, 1, shine);
  L(c, x + 2, y - 13, x - 6, y - 4, "#7da4a5");
  for (const [dx, dy] of [
    [-20, 0],
    [20, 0],
    [0, -20],
    [0, 20],
  ])
    bolt(c, x + dx, y + dy);
  c.restore();
}
function hDoor(c, x, y, code) {
  cut(c, x - 18, y - 55, 36, 56, night, 4);
  cut(c, x - 16, y - 53, 32, 52, dust, 3);
  cut(c, x - 13, y - 50, 26, 48, shadow, 2);
  cut(c, x - 10, y - 46, 20, 44, "#63716b", 2);
  R(c, x - 1, y - 42, 2, 40, night);
  band(c, x - 9, y - 40, 18, 13, iv, glass);
  R(c, x - 5, y - 35, 10, 4, glass);
  R(c, x - 4, y - 35, 5, 2, sea);
  R(c, x + 4, y - 23, 3, 3, orange);
  hazard(c, x - 13, y - 4, 26, 3);
  drawText(c, code, x, y - 66, shine, 1, "center");
}
export function habRoomArt(c, w, h, s) {
  const a = s.inside,
    lock = a.room === "lock",
    width = ROOMS[a.room].width,
    sc = clamp(s.game.renderer.height / 208, 0.86, 1.33),
    cw = w / sc,
    ch = h / sc,
    origin = width < cw - 18 ? (width - cw) / 2 : clamp(a.x - cw * 0.48, -8, width - cw + 8),
    fy = Math.round(Math.min(ch - 21, ch * 0.69 + 7));
  R(c, 0, 0, w, h, "#141e26");
  c.save();
  c.scale(sc, sc);
  c.translate(-Math.round(origin), fy);
  const wall = lock ? "#586766" : "#827666";
  cut(c, -6, -100, width + 12, 125, night, 7);
  band(c, -3, -98, width + 6, 117, dust, wall);
  for (let i = 0; i < width; i += 42) {
    R(c, i, -92, 1, 88, shadow);
    R(c, i + 1, -92, 2, 86, lock ? "#80918b" : "#a5987e");
    for (const v of [-88, -16]) bolt(c, i + 5, v);
  }
  // Cuadernas de techo y largueros de cimentación a la vista, con cable continuo y uniones.
  R(c, 5, -104, width - 10, 5, shadow);
  R(c, 13, -106, width - 26, 2, night);
  R(c, 11, 20, width - 22, 4, night);
  R(c, 16, 24, width - 32, 2, shadow);
  for (let i = 7; i < width - 20; i += 47) {
    L(c, i, 19, i + 9, 28, night, 3);
    R(c, i + 9, 27, 16, 3, shadow);
    L(c, i + 24, 27, i + 30, 19, night, 3);
  }
  for (let i = 0; i < width - 24; i += 52) {
    const ww = Math.min(41, width - i - 9);
    band(c, i + 6, -96, ww, 6, iv, shadow);
    R(c, i + 10, -93, ww - 9, 2, lock ? sea : "#ffcc8c");
  }
  R(c, 9, -80, width - 18, 2, shadow);
  R(c, 10, -81, width - 20, 1, dust);
  for (let j = 0; j < width - 24; j += 39) {
    R(c, j + 14, -83, 3, 6, night);
    R(c, j + 14, -83, 2, 3, dust);
    L(c, j + 17, -90, j + 24, -83, shadow, 2);
  }
  if (!lock) {
    P(
      c,
      [
        [63, -76],
        [151, -76],
        [160, -54],
        [149, -33],
        [65, -34],
      ],
      "#786b5e",
    );
    R(c, 67, -70, 82, 1, "#a79175");
    for (let x = 70; x < width - 15; x += 31) {
      R(c, x, -69, 11, 1, "#94816b");
      R(c, x + 2, -67, 4, 1, "#847561");
    }
    band(c, 73, -77, 76, 10, dust, "#60564c");
    drawText(c, "N-01 / 02", 84, -75, iv);
    R(c, 63, -59, 6, 27, shadow);
    R(c, 64, -54, 2, 21, dust);
    band(c, 60, -59, 12, 10, dust, "#6f5d4e");
    R(c, 63, -56, 6, 2, orange);
  }
  R(c, 1, -11, width - 2, 11, shadow);
  R(c, 0, 0, width, 3, iv);
  R(c, 0, 3, width, 11, night);
  for (let i = 0; i < width; i += 9) R(c, i + 1, 4, 6, 2, dust);
  hDoor(c, 36, 0, lock ? "EXT" : "01");
  if (lock) {
    hDoor(c, 229, 0, "02");
    band(c, 72, -68, 94, 53, dust, "#35494d");
    for (let i = 0; i < 3; i++) {
      const x = 79 + i * 14;
      band(c, x, -58, 9, 36, iv, shadow);
      R(c, x + 3, -56, 3, 26, i === 1 ? sea : orange);
      for (let j = 0; j < 4; j++) R(c, x + 4, -31 - j * 5, 3, 1, night);
    }
    ring(c, 143, -49, 11, night);
    ring(c, 143, -49, 9, iv);
    L(c, 143, -49, 147, -55, burn, 2);
    R(c, 132, -31, 20, 3, K.iron);
    R(c, 133, -31, 6, 2, sea);
    for (const dx of [0, 7]) {
      L(c, 170 + dx, -72, 170 + dx, -23, night, 4);
      L(c, 171 + dx, -73, 171 + dx, -23, dust, 2);
      L(c, 171 + dx, -24, 179 + dx, -18, shadow, 3);
    }
    drawText(c, "AIR / 01", 76, -82, shine);
  } else {
    port(c, 192, -53, s.time, s.cuerpo.tint || sea);
    const x = 75;
    cut(c, x, -56, 76, 47, night, 3);
    R(c, x + 3, -52, 70, 36, "#4e5755");
    R(c, x + 3, -50, 69, 2, burn);
    R(c, x + 5, -26, 66, 9, dust);
    R(c, x + 8, -30, 40, 8, "#677e7b");
    R(c, x + 8, -30, 39, 2, "#95af9f");
    R(c, x + 48, -32, 18, 8, iv);
    R(c, x + 51, -33, 13, 2, shine);
    R(c, x + 4, -17, 69, 6, burn);
    R(c, x + 5, -17, 67, 2, orange);
    R(c, x + 6, -12, 3, 9, night);
    R(c, x + 67, -12, 3, 9, night);
    // Litera fija: pespunte de la manta, capota plegada, lámpara y tirante del bastidor.
    for (let j = 0; j < 5; j++) {
      const xx = x + 10 + j * 7;
      L(c, xx, -29, xx + 3, -24, "#82978d");
      R(c, xx + 3, -23, 3, 1, "#526862");
    }
    R(c, x + 8, -22, 40, 2, "#4c625d");
    R(c, x + 48, -27, 17, 2, "#c6ba98");
    R(c, x + 4, -47, 68, 2, "#49443d");
    P(
      c,
      [
        [x + 7, -46],
        [x + 26, -46],
        [x + 24, -37],
        [x + 21, -33],
        [x + 18, -34],
        [x + 13, -37],
        [x + 10, -35],
      ],
      "#8a6d53",
    );
    for (let i = 0; i < 4; i++) R(c, x + 10 + i * 4, -45, 2, 7 - i, i % 2 ? dust : "#ab8861");
    R(c, x + 51, -46, 13, 3, night);
    R(c, x + 53, -44, 9, 2, "#ffe4a8");
    L(c, x + 4, -13, x + 12, -7, shadow, 2);
    L(c, x + 70, -13, x + 60, -7, shadow, 2);
    bolt(c, x + 4, -17);
    bolt(c, x + 69, -17);
    band(c, 222, -61, 112, 30, iv, "#504940");
    R(c, 226, -58, 2, 23, orange);
    drawText(c, "ID / N-01", 232, -55, shine);
    const name = s.hab.name || s.game.i18n.t("habPlate");
    drawText(c, name, 230, -42, iv);
    band(c, 232, -22, 42, 5, dust, shadow);
    L(c, 236, -16, 241, -9, shadow, 2);
    L(c, 267, -16, 262, -9, shadow, 2);
    drawText(c, "02", width - 20, -73, dust);
    personalArt(c,s);
  }
  s.game.crew?.radio?.indoors(c,s);
  boxesArt(c,s);R(c, a.x - 9, -1, 19, 2, night);
  SpriteEVA.draw(c, Math.round(a.x), 0, {
    livery:s.player?.livery,
    time: s.time,
    phase: a.phase,
    walk: a.walk,
    direction: a.dir,
    scale: 0.74,
  });
  c.restore();
}
