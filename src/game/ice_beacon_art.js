/** B-03 · acero azul, latón y escarcha. El visor sólo recibe un aviso transitorio. */
import { TILE } from "./world.js";
import { wrap, wrapDelta } from "./util.js";
import { R, L, P } from "./land_ink.js";
import { drawText, textWidth } from "./assets.js";
import { plate } from "./panel_ink.js";
import { roomNote,noteText } from './field_notes.js';
import { uncovered, logBearing, LOG_X } from "./ice_beacon.js";
const ink = "#24374b",
  iron = "#536f86",
  steel = "#98b4c4",
  frost = "#def5f9",
  blue = "#398fdb",
  copper = "#efac67",
  lamp = "#8ff5da";
function cell(c, x, y) {
  R(c, x - 5, y - 6, 10, 6, ink);
  R(c, x - 4, y - 5, 8, 3, steel);
  R(c, x - 3, y - 5, 3, 3, blue);
  R(c, x + 2, y - 5, 2, 2, copper);
  R(c, x - 3, y - 8, 1, 2, ink);
  R(c, x + 2, y - 8, 1, 2, ink);
}
export function beaconOutside(c, s, cx, cy, w, h) {
  const p = s.planet,
    q = p?.beacon;
  if (!q) return;
  const x = Math.round(w / 2 + wrapDelta(cx + w / 2, q.x, p.width)),
    y = Math.round(q.y - cy),
    d = Math.sign(q.lead),
    len = Math.abs(q.lead),
    end = x + q.lead * TILE;
  if (Math.max(x, end) < -25 || Math.min(x, end) > w + 25 || y < -85 || y > h + 100) return;
  let lx = x + 4 * d,
    ly = y - 5;
  for (let i = 1; i <= len; i++) {
    const xx = x + i * d * TILE,
      col = wrap(q.tx + i * d, p.widthTiles),
      yy = Math.round(p.crustY[col] - cy) - 2;
    const mid = xx - d * 7;
    L(c, lx, ly, mid, ly, ink, 3);
    L(c, mid, ly, xx, yy, ink, 3);
    L(c, lx, ly, mid, ly, blue, 2);
    L(c, mid, ly, xx, yy, blue, 2);
    R(c, mid, ly, 3, 1, "#8dceff");
    if (i % 2 === 1) {
      R(c, xx - 1, yy - 2, 3, 5, iron);
      R(c, xx - 1, yy - 3, 3, 1, frost);
    }
    lx = xx;
    ly = yy;
  }
  // Cinta testigo y racor sumergido: el sensor sólo es visible cuando faltan ambos bloques de verdad.
  const open = uncovered(p);
  R(c, end - 5, ly - 3, 10, 3, ink);
  R(c, end - 4, ly - 3, 8, 1, copper);
  R(c, end + 3, ly - 10, 2, 8, steel);
  R(c, end + 3, ly - 11, 5, 3, blue);
  if (open) {
    const fy = Math.round((q.row + 1) * TILE - cy);
    L(c, end + 3, ly, end + 3, fy - 4, iron);
    if (q.stage === "field") cell(c, end - 1, fy);
  }
  // Trípode con zapatas, inserto hueco y veleta doblada hasta que vuelve el sensor.
  for (const j of [-12, 11]) {
    const foot = Math.round(p.surfaceAt(q.x + j) - cy);
    L(c, x + j, foot - 1, x + Math.sign(j) * 2, y - 20, j < 0 ? ink : iron, j < 0 ? 3 : 2);
    R(c, x + j - 3, foot - 2, 7, 3, iron);
    R(c, x + j - 2, foot - 3, 5, 1, frost);
  }
  R(c, x - 3, y - 37, 6, 36, ink);
  R(c, x - 2, y - 37, 2, 33, steel);
  R(c, x - 3, y - 30, 6, 3, iron);
  R(c, x - 7, y - 22, 15, 12, ink);
  R(c, x - 6, y - 21, 13, 10, iron);
  R(c, x - 7, y - 23, 14, 2, frost);
  R(c, x - 4, y - 19, 9, 6, ink);
  const live = q.stage === "online",
    yy = y - (live ? 39 : 35);
  if (live) {
    cell(c, x, y - 13);
    R(c, x + 5, y - 18, 2, 3, Math.sin(s.time * 3) > -0.4 ? lamp : iron);
  } else {
    R(c, x - 4, y - 13, 4, 1, copper);
    R(c, x + 2, y - 13, 2, 1, copper);
  }
  const lift = live ? Math.round(Math.sin(s.time * 1.7) * 2) : 5;
  L(c, x - 14, yy - 2, x + 15, yy + lift, ink, 3);
  L(c, x - 12, yy - 2, x + 12, yy + lift - 1, steel);
  P(
    c,
    [
      [x - 15, yy - 7],
      [x - 5, yy - 3],
      [x - 5, yy],
      [x - 15, yy + 3],
    ],
    blue,
  );
  L(c, x - 15, yy - 7, x - 6, yy - 4, frost);
  if (!live) {
    R(c, x - 13, yy + 1, 2, 5, frost);
    R(c, x - 9, yy + 1, 1, 2, steel);
  }
  P(
    c,
    [
      [x + 12, yy + lift - 4],
      [x + 20, yy + lift],
      [x + 12, yy + lift + 3],
    ],
    copper,
  );
  R(c, x - 2, yy - 4, 4, 4, frost);
}
export function clippedSensor(c, s, cx, cy) {
  if (s.ship.free && s.planet?.beacon?.stage === "carried") {
    const p = s.player;
    cell(c, Math.round(p.screenX(cx) - p.facing * 9), Math.round(p.y - cy - 12));
  }
}
export function logCard(c, s) {
  const route=roomNote(s);if(!route && !logBearing(s))return;
  const x = LOG_X - 11;
  R(c, x, -30, 22, 22, ink);
  R(c, x + 1, -29, 20, 19, iron);
  R(c, x + 3, -27, 16, 14, route?.from.kind==='dome'?copper:"#e7d9b4");
  R(c, x + 6, -29, 10, 4, copper);
  for (let i = 0; i < 3; i++) R(c, x + 6, -22 + i * 3, 10 - i * 2, 1, iron);
}
export function beaconLogPanel(c, w, h, s, button) {
  const l = s.game.i18n,
    d = s.supplyModal,
    W = Math.min(w - 12, 315),
    x = (w - W) >> 1,
    dir = logBearing(s),r=roomNote(s),info=r&&noteText(s,r);
  const lines = [];
  for (const para of info?[info.heading,info.detail]:dir ? [l.t(dir), l.t("bTrace")] : [l.t("bNoLog")]) {
    let line = "";
    for (const word of para.split(" ")) {
      const n = line ? line + " " + word : word;
      if (line && textWidth(n) > W - 32) {
        lines.push(line);
        line = word;
      } else line = n;
    }
    lines.push(line, "");
  }
  lines.pop();
  const H = Math.min(h - 6, 62 + lines.length * 10),
    y = (h - H) >> 1;
  plate(c, { x, y, w: W, h: H }, "#283942", steel);
  R(c, x + 5, y + 5, W - 10, 17, ink);
  R(c, x + 5, y + 5, 3, 17, copper);
  drawText(c, info?.title||l.t("bLog"), x + 13, y + 10, frost);
  drawText(c, info?.stamp||"L-07", x + W - 11, y + 10, copper, 1, "right");
  lines.forEach((v, i) => drawText(c, v, x + 13, y + 30 + i * 10, i === 0 ? frost : "#c7d9d7"));
  button(c, d.rects, "back", x + W - 88, y + H - 23, 78, 18, l.t("back"), true);
}
