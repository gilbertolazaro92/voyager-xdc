/** La baliza y el traje comparten bandas de reconstrucción; el eco nunca es un objeto. */
import { drawText, textWidth } from "./assets.js";
import { block as R, plate, cut } from "./panel_ink.js";
import { wrapDelta, clamp } from "./util.js";
import { sameDeck } from "./return_anchor.js";
import { localReturns, BOX_TIME, SYNC_TIME, LOST_TIME } from "./return_field.js";
const dark = "#102026",
  iron = "#41565d",
  edge = "#819193",
  paper = "#f1e6c8",
  amber = "#ffc56d",
  mint = "#99e3db",
  deep = "#22363c";
function bolts(c, x, y) {
  R(c, x, y, 2, 2, dark);
  R(c, x, y, 1, 1, edge);
}
export function returnCase(c, x, y, time, echo = null) {
  x = Math.round(x);
  y = Math.round(y);
  const t = echo ? clamp(echo.t / BOX_TIME, 0, 1) : 0,
    k = clamp((t - 0.24) / 0.76, 0, 1),
    top = Math.round(16 * k),
    lift = echo ? Math.min(2, Math.floor(t * 10)) : 0;
  c.save();
  c.translate(x, y);
  if (echo?.reduced) c.globalAlpha *= 1 - k;
  else if (echo) {
    c.beginPath();
    c.rect(-14, -17 + top, 28, 18 - top);
    c.clip();
  }
  R(c, -10, -1, 21, 2, dark);
  R(c, -8, -2, 4, 2, iron);
  R(c, 4, -2, 4, 2, iron);
  cut(c, -10, -13, 21, 12, dark, 2);
  R(c, -9, -11, 19, 8, iron);
  R(c, -7, -16, 15, 2, dark);
  R(c, -8, -14, 17, 3, edge);
  R(c, -7, -13, 15, 2, "#5d7175");
  R(c, -9, -10, 19, 2, deep);
  R(c, -4, -7, 9, 4, deep);
  R(c, -2, -6, 5, 2, "#ae8755");
  R(c, -1, -6, 3, 1, paper);
  for (const dx of [-7, 6]) {
    R(c, dx - 1, -13, 3, 10, dark);
    R(c, dx, -13, 2, 5 + lift, "#c6bda0");
    R(c, dx, -8 + lift, 2, 2, "#92694a");
    bolts(c, dx, -4);
  }
  R(c, -3, -16, 7, 2, "#644c35");
  R(c, -2, -16, 5, 1, amber);
  R(c, -1, -16, 3, 1, paper);
  c.restore();
  if (echo && !echo.reduced && k > 0 && k < 0.98) {
    c.save();
    c.globalAlpha *= 1 - k;
    const yb = y - 16 + top;
    R(c, x - 10 - Math.round(k * 4), yb, 21 + Math.round(k * 8), 1, mint);
    R(c, x - 7, yb - 3, 9, 1, "#7cbdbb");
    R(c, x + 4, yb - 2, 7, 1, mint);
    c.restore();
  }
}
export function boxesArt(c, s, cx = 0, cy = 0, w = 0, h = 0) {
  if (!s.returns?.rows.length && !s.returnEchoes?.length) return;
  const a = s.inside,
    put = (q, e) => {
      if (!sameDeck(q, a) || !q.anchor) return;
      let { x, y } = q.anchor;
      if (!a) {
        x = wrapDelta(cx, x, s.planet.width);
        y -= cy;
        if (x < -16 || x > w + 16 || y < -2 || y > h + 20) return;
      }
      returnCase(c, x, y, s.time, e);
    };
  for (const q of localReturns(s)) put(q, null);
  for (const e of s.returnEchoes || []) if (e.star === s.starId && e.body === s.cuerpo.id) put(e, e);
}
export function syncSuit(c, s, x, y, height, paint) {
  const v = s.returning;
  if (v?.phase !== "sync") {
    paint();
    return;
  }
  const k = clamp(v.t / SYNC_TIME, 0, 1),
    span = Math.ceil(height + 9),
    dy = Math.round(k * span);
  c.save();
  if (v.reduced) c.globalAlpha *= k;
  else {
    c.beginPath();
    c.rect(x - 45, y - dy, 90, dy + 3);
    c.clip();
  }
  paint();
  c.restore();
  if (!v.reduced && k < 0.97) {
    const xx = Math.round(x),
      yy = Math.round(y - dy);
    c.save();
    c.globalAlpha *= Math.min(1, k * 10 + 0.1, (1 - k) * 6);
    R(c, xx - 16, yy, 32, 2, mint);
    R(c, xx - 10, yy + 3, 18, 1, "#6daead");
    R(c, xx + 5, yy - 3, 8, 1, "#b3e9dd");
    c.restore();
  }
}
export function disconnectHUD(c, w, h, s) {
  const v = s.returning,
    l = s.game.i18n,
    off = v.phase === "lost",
    k = clamp(v.t / (off ? LOST_TIME : SYNC_TIME), 0, 1);
  c.save();
  if (off) {
    c.fillStyle = "rgba(11,22,29," + (0.46 + 0.27 * k) + ")";
    c.fillRect(0, 0, w, h);
    if (!v.reduced) {
      for (let y = 2; y < h; y += 5) {
        c.fillStyle = "rgba(8,17,22,.23)";
        c.fillRect(0, y, w, 1);
      }
      for (let j = 0; j < 5; j++) {
        const yy = Math.round(h * (0.12 + 0.16 * j) + k * (4 + j));
        R(c, Math.round((w * 0.11 * j + k * 46) % w), yy, 18 + j * 9, 1, "#4a6468");
      }
    }
    const msg = l.t("lrLost"),
      W = Math.min(w - 12, Math.max(193, textWidth(msg) + 32)),
      x = (w - W) >> 1,
      y = (h - 47) >> 1;
    plate(c, { x, y, w: W, h: 45 }, dark, iron);
    R(c, x + 2, y + 2, 3, 41, "#d09b61");
    drawText(c, "EVA-01  /  RX", x + 12, y + 7, amber);
    drawText(c, "00", x + W - 12, y + 7, edge, 1, "right");
    drawText(c, msg, w / 2, y + 22, paper, 1, "center");
    R(c, x + 12, y + 36, W - 24, 2, deep);
    R(c, x + 12, y + 36, Math.ceil((W - 24) * (1 - k)), 2, "#9d865f");
  } else {
    const msg = l.t("lrSync"),
      W = textWidth(msg) + 30,
      x = (w - W) >> 1,
      y = h - 28;
    if (v.reduced) {
      c.fillStyle = "rgba(15,30,36," + 0.62 * (1 - k) + ")";
      c.fillRect(0, 0, w, h);
    }
    plate(c, { x, y, w: W, h: 18 }, dark, iron);
    R(c, x + 5, y + 6, 3, 5, mint);
    drawText(c, msg, x + 14, y + 5, paper);
    R(c, x + 2, y + 16, Math.round((W - 4) * k), 1, mint);
  }
  c.restore();
}
export function keyIcon(c, x, y) {
  cut(c, x + 3, y + 5, 33, 38, dark, 3);
  cut(c, x + 5, y + 5, 29, 35, "#7e8e87", 2);
  cut(c, x + 7, y + 7, 25, 31, "#394d51", 1);
  R(c, x + 12, y + 1, 16, 6, dark);
  R(c, x + 15, y + 2, 10, 3, "#81938f");
  R(c, x + 24, y + 3, 8, 4, "#c19362");
  R(c, x + 9, y + 10, 21, 13, dark);
  R(c, x + 11, y + 12, 17, 9, "#244949");
  R(c, x + 12, y + 17, 4, 1, mint);
  R(c, x + 16, y + 15, 2, 3, mint);
  R(c, x + 18, y + 13, 2, 4, "#e2f1cb");
  R(c, x + 20, y + 16, 2, 4, mint);
  R(c, x + 22, y + 17, 5, 1, mint);
  R(c, x + 10, y + 26, 8, 6, "#af946b");
  R(c, x + 12, y + 27, 4, 1, amber);
  for (let j = 0; j < 3; j++) R(c, x + 21, y + 25 + j * 3, 7, 1, dark);
  bolts(c, x + 8, y + 35);
  bolts(c, x + 28, y + 35);
  R(c, x + 13, y + 38, 14, 2, dark);
}
