/** M-01 y la ficha de Sistemas comparten pestañas y lectura. La ilustración es la pieza plegada, no el modo de vuelo. */
import { drawText, textWidth } from "./assets.js";
import { block, plate, shorten } from "./panel_ink.js";
import { foldedModule as folded, drawUpgrade } from "./upgrade_art.js";
import { spendable } from "./reactor_model.js";
import { AC, alcaudonQuote, buyAlcaudon } from "./alcaudon_model.js";
const ink = "#12242c",
  deep = "#1c323a",
  steel = "#667d7e",
  pale = "#eee6d2",
  mint = "#a8dec9",
  dim = "#b3c4be",
  amber = "#f6b675",
  red = "#f3977f";
export function bayBar(c, s, d, x, y, W) {
  const shrike = d.page === "shrike",
    shop = d.kind === "shipyard",
    tr = s.game.i18n,
    rx = x + W - 6;
  block(c, x + 2, y + 2, W - 4, 20, deep);
  block(c, x + 3, y + 3, 3, 17, shop ? amber : mint);
  const full = shop ? "M-01 / " + tr.t("shipLab") : "VT-02 / " + tr.t("coreSystems");
  drawText(c, textWidth(full) < W - 187 ? full : shop ? "M-01" : tr.t("coreSystems"), x + 10, y + 9, pale);
  // Las flechas verticales de las pestañas son las del teclado/cruceta; las horizontales siguen eligiendo el botón.
  const ax = rx - 153;
  for (const [yy, sign] of [
    [y + 6, 1],
    [y + 17, -1],
  ])
    for (let i = 0; i < 3; i++) block(c, ax - i, yy + sign * i, 2 * i + 1, 1, amber);
  for (const [k, label, start, width, on] of [
    ["reactor", "RI-01", rx - 145, 62, !shrike],
    ["shrike", "Alcaudón", rx - 80, 80, shrike],
  ]) {
    const r = { key: "page:" + k, x: start, y: y + 3, w: width, h: 17 };
    d.rects.push(r);
    block(c, r.x, r.y, r.w, r.h, on ? "#34504e" : ink);
    block(c, r.x + 2, r.y + r.h - 2, r.w - 4, 1, on ? amber : steel);
    drawUpgrade(c, k === "reactor" ? "core" : "shrike", r.x+3, r.y+3, 20, 11, k==="reactor"?s.reactor.installed:s.alcaudon.installed);
    drawText(c, label, r.x + 25, r.y + 5, on ? pale : dim);
  }
}
export function stepBayTabs(s, hit, nav) {
  const d = s.supplyModal;
  if (hit !== "page:reactor" && hit !== "page:shrike" && nav !== "up" && nav !== "down") return false;
  d.page = hit?.startsWith("page:") ? hit.slice(5) : d.page === "shrike" ? "reactor" : "shrike";
  d.alt = false;
  d.msg = "";
  d.receipt = null;
  return true;
}
export function stepShrikePage(s, hit, nav, ok) {
  const d = s.supplyModal;
  if (d.kind === "systems") return hit === "back" || ok ? "close" : "";
  if (nav === "left" || nav === "right") {
    d.alt = !d.alt;
    return "";
  }
  const k = hit || (ok ? (d.alt ? "back" : "buyShrike") : null);
  if (k === "back") return "close";
  if((k==='repair'||k==='buyShrike')&&s.alcaudon.installed){s.supplyModal={kind:'repair',rects:[],focus:0};return '';}
  if (k === "buyShrike") {
    const why = buyAlcaudon(s);
    d.msg = why || "acReceived";
    s.game.audio.play(why ? "deny" : "kitLatch", 0.72);
  }
  return "";
}
export function shrikePanel(c, w, h, s, d, button) {
  const tr = s.game.i18n,
    t = (k) => tr.t(k),
    a = s.alcaudon,
    shop = d.kind === "shipyard",
    W = Math.min(378, w - 10),
    H = Math.min(174, h - 6),
    x = (w - W) >> 1,
    y = (h - H) >> 1;
  const ax = x + 8,
    top = y + 26,
    bottom = y + H - 49,
    bodyH = bottom - top,
    aw = W >= 280 ? Math.min(101, Math.floor(W * 0.26)) : 0,
    lx = aw ? ax + aw + 9 : ax + 3,
    rx = x + W - 10;
  plate(c, { x, y, w: W, h: H }, ink, steel);
  bayBar(c, s, d, x, y, W);
  if (aw) {
    plate(c, { x: ax, y: top, w: aw, h: bodyH }, deep, "#43595d");
    for (let i = 10; i < aw - 3; i += 10) block(c, ax + i, top + 2, 1, bodyH - 4, "#273d43");
    for (let i = 10; i < bodyH - 3; i += 10) block(c, ax + 2, top + i, aw - 4, 1, "#273d43");
    drawText(c, "AC-01", ax + 6, top + 6, dim);
    folded(c, ax + (aw >> 1), top + bodyH * 0.5, Math.min(1.4, (aw - 9) / 64), a.installed);
    block(c, ax + 5, bottom - 12, 3, 4, a.installed ? mint : amber);
    drawText(c, "VT-02", ax + 12, bottom - 13, dim);
  }
  drawText(c, shop ? t("acModule") : t(a.installed ? "acFittedTitle" : "acEmptyTitle"), lx, top + 2, amber);
  const rows = shop && !a.installed
    ? [
        [t("acFunds"), s.workshop.credits, AC.credits],
        [t("acIron"), spendable(s.inventario, "iron"), AC.iron],
        [t("acCopper"), spendable(s.inventario, "copper"), AC.copper],
      ]
    : [
        [t("acHull"), a.hull, AC.hull],
        [t("acShield"), a.shield, AC.shield],
        [t("acLaser"), a.laser, AC.laser],
        [t("acMissiles"), a.missiles, AC.missiles],
      ];
  const start = top + 16,
    stride = Math.floor((bottom - start) / rows.length);
  for (let i = 0; i < rows.length; i++) {
    const [label, n, limit] = rows[i],
      yy = start + i * stride,
      amt = Math.floor(n + 0.0000001) + " / " + limit,
      col = shop ? (n >= limit ? mint : red) : i < 2 ? mint : amber;
    block(c, lx - 2, yy, rx - lx + 4, stride - 1, i % 2 ? deep : "#253b40");
    drawText(c, shorten(label, rx - lx - textWidth(amt) - 11), lx + 2, yy + ((stride - 7) >> 1), dim);
    drawText(c, amt, rx - 2, yy + ((stride - 7) >> 1), col, 1, "right");
  }
  const why = shop ? alcaudonQuote(s).why : "",
    msg =
      d.msg || why || (shop ? "acToPack" : a.installed ? "acReadyNote" : a.issued ? "acInStorage" : "acFind");
  drawText(c, shorten(t(msg), W - 19), x + 9, y + H - 40, msg === "acReceived" ? mint : why ? amber : dim);
  const bx = x + 8,
    by = y + H - 27,
    bw = (W - 20) >> 1;
  button(c, d.rects, "back", bx, by, shop ? bw : W - 16, 20, t("back"), !shop || !!d.alt);
  if (shop) button(c, d.rects, a.installed?"repair":"buyShrike", bx + bw + 4, by, W - bw - 20, 20, t(a.installed?"acBudget":"acBuy"), !d.alt, !a.installed && !!why);
}
