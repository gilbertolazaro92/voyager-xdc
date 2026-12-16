import { burstInk } from './robot_response.js';
import { boxesArt,syncSuit } from './return_art.js';
/** Tinta de los custodios: riel óptico o concha articulada. Cuñas, cierre y marca de suelo además de color. */
import { block as R, cut, plate } from "./panel_ink.js";
import { metalPoly as P, beam as L } from "./yard_hull.js";
import { drawText, textWidth } from "./assets.js";
import { SpriteEVA } from "./eva_model.js";
import { drawTool, muzzleFlash } from "./tool.js";
import { itemIcon } from "./pack_icons.js";
import { METALS } from "./metal_loot.js";
import { scrapArt } from "./salvage.js";
import { WATCH, DROP_TIME, guardOf, watchShape, deckPose } from "./watch_room.js";
const dark = "#14222c",
  iron = "#45565b",
  edge = "#b6b8a9",
  milk = "#ece0bd",
  copper = "#c28252",
  light = "#ffca82",
  glass = "#24474e",
  mint = "#9ae2ce",
  warn = "#ff9469",
  lav = "#b6aec3";
const line = (c, a, col, k = 1) => {
  for (let i = 1; i < a.length; i++) L(c, ...a[i - 1], ...a[i], col, k);
};
function shell(c, x, y, facing, hit, armed, dead, orbital) {
  const lift = dead ? 0 : armed ? 9 : 2;
  c.save();
  c.translate(x, y);
  for (const sign of [-1, 1]) {
    const side = (pts) => pts.map(([a, b]) => [sign * a, b]);
    line(
      c,
      side([
        [5, 6],
        [14, 2 - lift],
        [22, 11],
        [24, 18],
      ]),
      dark,
      3,
    );
    line(
      c,
      side([
        [6, 5],
        [14, 1 - lift],
        [21, 11],
      ]),
      copper,
      2,
    );
    P(
      c,
      side([
        [2, 0],
        [7, -8 - lift],
        [15, -13 - lift],
        [20, -12 - lift],
        [15, -1],
        [8, 7],
      ]),
      dark,
    );
    P(
      c,
      side([
        [5, 0],
        [9, -7 - lift],
        [17, -10 - lift],
        [13, -2],
        [8, 4],
      ]),
      orbital ? lav : "#ac8262",
    );
    line(
      c,
      side([
        [9, -6 - lift],
        [16, -10 - lift],
      ]),
      edge,
    );
    R(c, sign * 14 - 1, 2 - lift, 4, 3, edge);
  }
  cut(c, -12, -6, 25, 19, dark, 5);
  cut(c, -10, -5, 21, 15, hit ? milk : iron, 5);
  R(c, -7, 0, 15, 5, glass);
  R(c, -4 + (dead ? 0 : 2 * facing), 1, 9, 2, dead ? iron : armed ? warn : mint);
  if (orbital) {
    P(
      c,
      [
        [-11, -4],
        [-5, -14],
        [0, -17],
        [7, -11],
        [12, -4],
        [6, -2],
      ],
      dark,
    );
    line(
      c,
      [
        [-8, -5],
        [-3, -12],
        [1, -14],
        [7, -9],
      ],
      lav,
      2,
    );
    R(c, 1, -10, 3, 4, copper);
  }
  for (let i = 0; i < 3; i++) R(c, -6 + i * 5, 8, 3, 2, dead ? iron : copper);
  R(c, -11, 11, 5, 3, dark);
  R(c, 7, 11, 5, 3, dark);
  c.restore();
}
function rail(c, x, y, facing, hit, armed, dead, orbital) {
  c.save();
  c.translate(x, y);
  c.scale(facing, 1);
  if (!dead) {
    R(c, -10, -21, 21, 4, dark);
    R(c, -8, -22, 17, 2, edge);
    for (const q of [-6, 5]) {
      R(c, q, -19, 2, 7, iron);
      L(c, q, -13, q + 3, -9, copper, 2);
    }
  }
  P(
    c,
    [
      [-19, -3],
      [-12, -11],
      [8, -12],
      [18, -5],
      [16, 6],
      [9, 10],
      [-11, 9],
      [-18, 4],
    ],
    dark,
  );
  P(
    c,
    [
      [-17, -2],
      [-11, -9],
      [6, -10],
      [15, -4],
      [12, 3],
      [-11, 4],
    ],
    hit ? milk : orbital ? "#8f8196" : "#79938e",
  );
  R(c, -10, -8, 13, 2, edge);
  R(c, 1, -9, 4, 4, copper);
  R(c, -13, 3, 23, 4, iron);
  for (let i = 0; i < 3; i++) R(c, -10 + 4 * i, 4, 2, 3, dark);
  cut(c, 3, -4, 16, 11, dark, 3);
  R(c, 6, -2, 11, 6, glass);
  R(c, 8, 0, 7, 3, dead ? iron : armed ? warn : mint);
  for (const sign of [-1, 1]) {
    const k = armed ? 6 : 0;
    L(c, sign * 9, 8, sign * (14 + k), 12, dark, 3);
    R(c, sign * (14 + k), 11, 3, 2, copper);
  }
  if (orbital) {
    L(c, -15, -6, -19, -11, edge);
    R(c, -22, -13, 5, 2, copper);
    cut(c, -16, -6, 12, 12, dark, 3);
    cut(c, -14, -4, 8, 8, lav, 2);
    R(c, -12, -2, 4, 4, iron);
    R(c, -12, 0, 3, 1, edge);
    R(c, -15, -7, 5, 1, copper);
  } else {
    R(c, -7, -5, 7, 3, glass);
    R(c, -5, -4, 3, 1, mint);
    R(c, -10, 0, 8, 1, edge);
  }
  c.restore();
}
export function sentryPortrait(c,kind,x,y,scale,awake){c.save();c.translate(x,y);c.scale(scale,scale);(WATCH[kind].eye==='rail'?rail:shell)(c,0,0,1,false,awake,false,kind==='spool'||kind==='loom');c.restore();}
export function drawWatch(c, s, W) {
  const a = s.inside,
    g = guardOf(s);
  if (!g) return;
  const d = WATCH[g.kind],
    z = a.watch || {},
    b = watchShape(g, z),
    railType = d.eye === "rail",
    x = Math.round(b.x),
    y = Math.round(b.y),
    armed = z.mode === "wind",
    facing = z.facing || -1,
    dead = g.hp === 0,
    orbital = !!a.orbital;
  if (railType) {
    R(c, d.mount - 47, -66, 96, 4, dark);
    R(c, d.mount - 45, -66, 92, 1, edge);
    for (let i = 0; i < 6; i++) R(c, d.mount - 43 + 17 * i, -64, 3, 2, iron);
  }
  const post = armed || z.pulse || z.stung > 0 ? z.mark : b.scan;
  if (!dead) {
    if (armed || (z.mode === "scan" && railType)) {
      c.save();
      c.globalAlpha = armed ? 0.17 : 0.1;
      P(
        c,
        [
          [x + facing * (railType ? 12 : 5), y + 2],
          [post - (armed ? d.radius : b.span), -1],
          [post + (armed ? d.radius : b.span), -1],
        ],
        armed ? light : mint,
      );
      c.restore();
    }
    if (armed || z.pulse || z.stung > 0) {
      const rad = d.radius,
        fire = z.stung > 0;
      for (const side of [-1, 1]) {
        const ex = post + side * rad;
        L(c, ex, -2, ex - side * 6, -2, light, 2);
        L(c, ex, -2, ex, -8, warn, 2);
        P(
          c,
          [
            [ex - 3, -9],
            [ex + 4, -9],
            [ex, -5],
          ],
          light,
        );
      }
      const fill = fire || z.pulse ? 1 : 1 - z.left / d.wind;
      R(c, post - rad, -4, Math.max(1, fill * rad * 2), 1, fire ? milk : warn);
      if (fire) {
        // Impacto sobre la marca (no un láser invisible que ya descontó el escudo).
        for (const k of [-1, 1]) {
          L(c, post + k * 2, -21, post + k * (rad * 0.65), -15, warn, 2);
          L(c, post + k * (rad * 0.65), -15, post + k * rad, -4, light);
          L(c, post + k * 3, -22, post + k * 8, -28, milk, 2);
        }
      } else if (armed) {
        R(c, x - 4, y - 27, 8, 11, dark);
        R(c, x - 1, y - 25, 2, 5, light);
        R(c, x - 1, y - 19, 2, 1, milk);
      }
    }
  }
  if (railType) rail(c, x, y, facing, z.glow > 0, armed, dead, orbital);
  else shell(c, x, y, facing, z.glow > 0, armed, dead, orbital);
  if(z.burst)burstInk(c,z.burst.x,z.burst.y,z.burst.t);
  if (dead && g.drop) {
    const k = Math.max(0, 1 - (z.fall || 0) / DROP_TIME),
      dx = Math.round(x + (g.drop.x - x) * k),
      dy = Math.round(-5 + (d.y + 5) * (1 - k * k) - 5 * Math.sin(k * Math.PI));
    R(c, g.drop.x - 8, -2, 17, 2, dark);
    const pieces = [...(g.drop.n ? ["scrap"] : []), ...METALS.filter(id => g.drop[id])];
    pieces.forEach((id,i) => {
      const px = dx + Math.round((i - (pieces.length-1)/2)*9*k);
      if (id === "scrap") scrapArt(c, px, dy);
      else { const icon = itemIcon(id); if (icon) c.drawImage(icon, px-6, dy-5); }
    });
    if (k >= 1) {
      R(c, dx - 9, dy - 1, 1, 5, light);
      R(c, dx - 9, dy + 3, 3, 1, light);
      R(c, dx + 7, dy + 3, 3, 1, light);
    }
  }
  if (!dead && z.pulse) {
    const p = z.pulse,
      n = Math.hypot(p.toX - p.fromX, p.toY - p.fromY) || 1,
      ux = (p.toX - p.fromX) / n,
      uy = (p.toY - p.fromY) / n;
    if (z.flash > 0) {
      R(c, p.fromX - 4, p.fromY - 1, 9, 3, warn);
      R(c, p.fromX - 1, p.fromY - 4, 3, 9, light);
    }
    L(c, p.x - ux * 12, p.y - uy * 12, p.x, p.y, "#b34d62", 4);
    L(c, p.x - ux * 8, p.y - uy * 8, p.x, p.y, light, 2);
    P(
      c,
      [
        [p.x - 4, p.y],
        [p.x, p.y - 3],
        [p.x + 4, p.y],
        [p.x, p.y + 3],
      ],
      milk,
    );
  }
  if (!dead && g.hp < d.max) {
    R(c, x - 10, y - 17, 21, 3, dark);
    R(c, x - 9, y - 16, Math.ceil((19 * g.hp) / d.max), 1, light);
  }
  for (const p of z.bolts || []) {
    L(c, p.x - p.vx * 0.024, p.y - p.vy * 0.024, p.x, p.y, "#77bec7", 2);
    R(c, p.x, p.y, 3, 2, "#ecffea");
  }
  if (z.shot) {
    const p = z.shot;
    for (const k of [-1, 1]) {
      L(c, p.x + k * 3, p.y - 2, p.x + k * 7, p.y - 5, light);
      L(c, p.x + k * 2, p.y + 1, p.x + k * 5, p.y + 5, milk);
    }
  }
}
export function drawDeckEVA(c, s) {
  const a = s.inside,
    pose = deckPose(s),
    x = Math.round(a.x);
  boxesArt(c,s);R(c, x - 9, -1, 19, 2, dark);
  syncSuit(c,s,x,0,47,()=>SpriteEVA.draw(c, x, 0, pose));
  if(s.returning)return;
  if (a.watch?.hitSuit && a.watch.stung > 0) {
    for (const k of [-1, 1]) {
      L(c, x + k * 11, -34, x + k * 15, -28, mint, 2);
      L(c, x + k * 15, -28, x + k * 14, -19, milk);
    }
  }
  if (a.watch?.receipt > 0) {
    const msg = a.watch.gathered,
      y = -49 - Math.round((1.45 - a.watch.receipt) * 4),
      w = textWidth(msg) + 9;
    plate(c, { x: x - Math.floor(w / 2), y: y - 3, w, h: 13 }, dark, iron);
    drawText(c, msg, x, y, mint, 1, "center");
  }
  if (s.sia.mode === "fuego" && guardOf(s)) {
    const hand = SpriteEVA.grip(x, 0, pose),
      tip = drawTool(c, hand, a.dir, 0, s.time, s.sia);
    if (s.sia.flash > 0) muzzleFlash(c, tip, s.sia.angle, a.dir);
  }
}
export function watchHUD(c, w, h, s, clear, near, occupied) {
  const g = guardOf(s);
  if (!g || !clear) return;
  const t = s.game.i18n,
    d = WATCH[g.kind],
    a = s.inside,
    p = s.player,
    u = s.sia,
    touch = s.game.touchDetected && !s.game.controls.usingPad,
    pad = s.game.controls.usingPad;
  const mode = t.t(u.mode === "fuego" ? "wPulse" : "wDrill"),
    tag = (pad ? "LT" : touch ? "SIA" : "V") + " / " + mode;
  const rect = { x: 5, y: 36, w: Math.max(102, textWidth(tag) + 19), h: 23 };
  s.hud.toolRect = rect;
  s.game.touch.siaRect = rect;
  s.game.touch.fireTouch = u.mode === "fuego";
  plate(c, rect, "#20373a", "#68857e");
  R(c, 8, 40, 2, 14, copper);
  drawText(c, tag, 14, 40, milk);
  for (let i = 0; i < 8; i++) R(c, 14 + i * 6, 51, 4, 4, i < u.bars ? light : iron);
  const xx = rect.x + rect.w + 2;
  plate(c, { x: xx, y: 36, w: 54, h: 23 }, dark, iron);
  for (const [row, n, col] of [
    [0, p.shield / p.maxShield, mint],
    [1, p.health / p.maxHealth, light],
  ]) {
    R(c, xx + 13, 41 + 8 * row, 36, 3, iron);
    R(c, xx + 13, 41 + 8 * row, Math.ceil(36 * n), 3, col);
    if (row) {
      R(c, xx + 4, 50, 7, 2, light);
      R(c, xx + 6, 48, 2, 6, light);
    } else {
      R(c, xx + 4, 39, 6, 3, mint);
      R(c, xx + 5, 42, 4, 2, mint);
      R(c, xx + 6, 44, 2, 1, mint);
    }
  }
  const who = t.t(d.key),
    end = touch || pad ? w - 5 : w - 56,
    wide = textWidth(who) + 18,
    nPips = d.max / 3;
  if (end - wide > occupied + 10) {
    const l = end - wide;
    plate(c, { x: l, y: 5, w: wide, h: 25 }, dark, iron);
    R(c, l + 4, 9, 2, 15, g.hp ? copper : iron);
    drawText(c, who, l + 10, 10, milk);
    for (let i = 0; i < nPips; i++) R(c, l + 10 + i * 6, 21, 4, 3, i < Math.ceil(g.hp / 3) ? light : iron);
  }
  if (!near) {
    const alarm = a.watch?.mode === "wind" || !!a.watch?.pulse;
    const msg = t.t(
      !g.hp
        ? g.drop
          ? [["scrap",g.drop.n], ...METALS.map(id=>[id,g.drop[id]])].some(([id,n])=>n>0 && s.inventario.room(id,true)>0)
            ? "wPickScrap"
            : "wScrapFull"
          : "wIdle"
        : alarm
          ? "wStepAside"
          : u.mode === "fuego"
            ? touch
              ? "wAimTouch"
              : pad
                ? "wAimPad"
                : "wAimKeys"
            : "wWait",
    );
    const tw = textWidth(msg) + 15;
    plate(c, { x: (w - tw) >> 1, y: h - 21, w: tw, h: 15 }, dark, alarm ? warn : iron);
    drawText(c, msg, w / 2, h - 17, alarm ? light : edge, 1, "center");
  }
}
