/** Cuaderno de equipo: las fichas consultan una instantánea. Los únicos botones de cobro
 * se dibujan en el banco. El gris es información, nunca una zona sin pulsación. */
import { drawText, textWidth } from "./assets.js";
import { drawUpgrade } from "./upgrade_art.js";
import { block as R, plate, shorten } from "./panel_ink.js";
import { gearRows, gearGuide, STATE_KEYS } from "./gear_book.js";
import { CHANNELS, LINERS, FILTER, linerQuote } from "./env_gear.js";
import { BRANCHES } from "./eva_upgrades.js";
const bg = "#15252e",
  strip = "#263c48",
  panel = "#23343e",
  slate = "#29343d",
  line = "#50626b",
  ash = "#aeb9c0",
  paper = "#f4e8cb",
  mint = "#a8e5c6",
  copper = "#ffc08b",
  cold = "#a8dcea";
function words(txt, span) {
  const rows = [];
  let text = "";
  for (const word of txt.split(" ")) {
    const v = text ? text + " " + word : word;
    if (text && textWidth(v) > span) {
      rows.push(text);
      text = word;
    } else text = v;
  }
  if (text) rows.push(text);
  return rows;
}
function frame(c, w, h, title, tag, H = 203) {
  const W = Math.min(w - 8, 384);
  H = Math.min(h - 6, H);
  const x = (w - W) >> 1,
    y = (h - H) >> 1;
  plate(c, { x, y, w: W, h: H }, bg, line);
  R(c, x + 3, y + 3, W - 6, 18, strip);
  R(c, x + 3, y + 3, 3, 18, copper);
  drawText(c, title, x + 11, y + 8, paper);
  if (textWidth(title) + textWidth(tag) + 31 < W) drawText(c, tag, x + W - 9, y + 8, mint, 1, "right");
  return { x, y, W, H };
}
function pip(c, x, y, on) {
  R(c, x, y, 6, 6, on ? "#598577" : "#53616c");
  R(c, x + 1, y + 1, 4, 4, on ? mint : "#37424c");
}
function row(c, d, item, x, y, w, h, i, meta, levels = false) {
  const sel = i === d.focus,
    on = item.state === "on",
    r = { x, y, w, h, key: "g:" + item.id },
    fg = on ? mint : ash,
    two = h >= 29 && !levels;
  d.rects.push(r);
  plate(c, r, on ? "#243c3c" : slate, sel ? copper : line);
  if (sel) R(c, x + 2, y + 2, 2, h - 4, copper);
  const bw = levels ? 22 : item.kind === "system" ? 47 : 23,
    tx = x + 10 + bw,
    right = x + w - 8,
    cy = y + ((h - 7) >> 1);
  R(c, x + 6, y + 2, bw, h - 4, "#172b33");
  drawUpgrade(c, item.id, x + 7, y + 3, bw - 2, h - 6, on);
  if (levels) {
    const hasPips = textWidth(item.name) + 53 <= right - tx;
    drawText(c, shorten(item.name, right - tx - (hasPips ? 53 : 23)), tx, cy, fg);
    if (hasPips) for (let k = 0; k < item.max; k++) pip(c, right - 43 + k * 8, cy, k < item.n);
    drawText(c, item.n + "/" + item.max, right, cy, fg, 1, "right");
  } else {
    // Dos renglones también en el paisaje móvil corto; nunca solapar nombre y estado.
    const name = (item.kind === "system" && two ? item.code + " / " : "") + item.name;
    const span = right - 9 - tx,
      stacked = h >= 21;
    drawText(
      c,
      shorten(name, stacked ? span : span - textWidth(meta) - 5),
      tx,
      stacked ? y + Math.max(3, (h - 18) >> 1) : cy,
      fg,
    );
    const sy = stacked ? y + h - Math.max(10, (h - 12) >> 1) : cy;
    drawText(c, meta, stacked ? tx : right - 8, sy, on ? mint : ash, 1, stacked ? "left" : "right");
    if (stacked && item.reading && textWidth(item.reading) + textWidth(meta) + 8 <= span)
      drawText(c, item.reading, right - 9, sy, fg, 1, "right");
    drawText(c, ">", right + 1, cy, sel ? copper : ash, 1, "right");
  }
}
function guidePages(facts, span, n) {
  const blocks = facts.map(([k, v]) => [{ txt: k, tag: true }, ...words(v, span).map((txt) => ({ txt }))]);
  let pages = [[]];
  for (const b of blocks) {
    let pg = pages.at(-1);
    if (pg.length && (pg.length + 2 > n || (b.length <= n && pg.length + b.length > n))) {
      pages.push((pg = []));
    }
    for (const rec of b) {
      if (pg.length === n) pages.push((pg = []));
      pg.push(rec);
    }
  }
  return pages;
}
export function drawGearBook(c, w, h, s, d, button) {
  const t = (k) => s.game.i18n.t(k),
    eva = d.bank === "eva",
    rows = gearRows(s, d.bank).map((r) => ({
      ...r,
      name: t(r.title),
      reading: r.live
        ? t(r.id === "core" ? "eqReserve" : "acHull") + " " + r.live
        : r.meter?.outside
          ? t("eqInside") + " " + r.meter.inside + "%"
          : "",
    })),
    item = rows.find((r) => r.id === d.sheet);
  const { x, y, W, H } = frame(c, w, h, t(eva ? "eqEvaHead" : "eqShipHead"), t("eqReadOnly"));
  const foot = y + H - 26,
    top = y + 38,
    pad = 8;
  if (item) {
    const state = t(STATE_KEYS[item.state]) + (item.kind === "level" ? " / " + item.n + "/" + item.max : "");
    const hh = Math.min(42, Math.max(31, Math.round(H * 0.21))),
      hy = y + 24,
      gx = x + 10,
      gy = hy + 2,
      show = hy + hh + 4;
    plate(c, { x: x + 8, y: hy, w: W - 16, h: hh }, strip, line);
    R(c, gx + 1, gy, 60, hh - 4, "#182b34");
    drawUpgrade(c, item.id, gx + 4, gy + 1, 54, hh - 6, item.state === "on");
    drawText(c, item.name, gx + 70, hy + Math.floor(hh / 2) - 9, paper);
    drawText(
      c,
      item.code + " / " + state,
      gx + 70,
      hy + Math.floor(hh / 2) + 3,
      item.state === "on" ? mint : ash,
    );
    const facts = gearGuide(s, item),
      n = Math.max(3, Math.floor((foot - show - 4) / 10)),
      pages = guidePages(facts, W - 29, n);
    d.pages = pages.length;
    d.page = Math.max(0, Math.min(d.page, pages.length - 1));
    pages[d.page].forEach((rec, i) =>
      drawText(c, rec.txt, x + (rec.tag ? 11 : 15), show + i * 10, rec.tag ? copper : paper),
    );
    button(c, d.rects, "back", x + pad, foot, 76, 20, t("back"), pages.length === 1);
    if (pages.length > 1) {
      button(c, d.rects, "prevPage", x + W - 121, foot, 30, 20, "<", false, d.page === 0);
      drawText(c, d.page + 1 + " / " + pages.length, x + W - 66, foot + 6, ash, 1, "center");
      button(c, d.rects, "nextPage", x + W - 42, foot, 34, 20, ">", true, d.page === pages.length - 1);
    }
    return;
  }
  if (eva) {
    const left = Math.floor((W - 20) / 2),
      right = W - 20 - left,
      rx = x + left + 12;
    drawText(c, t("eqSuit"), x + 10, y + 27, mint);
    drawText(c, t("eqEnv"), rx + 2, y + 27, cold);
    // El número de módulos del traje crece con las series (1.6.0 añade el cargador); la
    // columna izquierda reparte el alto disponible entre los que haya y la derecha se
    // queda con los filtros. Los huecos se reservan SIEMPRE, para no tapar filas.
    const suit = BRANCHES.length,
      step = Math.max(12, Math.min(26, Math.floor((foot - top - 5) / Math.max(5, suit)))),
      envStep = Math.max(20, Math.min(39, Math.floor((step * 5) / 3)));
    rows.slice(0, suit).forEach((q, i) => row(c, d, q, x + pad, top + i * step, left, step - 2, i, "", true));
    rows
      .slice(suit)
      .forEach((q, i) =>
        row(c, d, q, rx, top + i * envStep, right, envStep - 2, suit + i, t(STATE_KEYS[q.state])),
      );
  } else {
    drawText(c, t("eqShipShelf"), x + 10, y + 27, cold);
    const sh = Math.min(49, Math.floor((foot - top - 5) / 2));
    rows.forEach((q, i) => row(c, d, q, x + pad, top + i * sh, W - 2 * pad, sh - 3, i, t(STATE_KEYS[q.state])));
  }
  button(c, d.rects, "back", x + pad, foot, 76, 20, t("back"), d.focus === rows.length);
  const hint = t("eqGuideHint");
  if (textWidth(hint) < W - 107) drawText(c, hint, x + W - 9, foot + 7, ash, 1, "right");
}
export function stepGearBook(s, d, hit, nav, confirm) {
  const rows = gearRows(s, d.bank),
    n = rows.length;
  if (d.sheet) {
    const last = (d.pages || 1) - 1;
    if (hit === "nextPage" || nav === "right" || nav === "down") d.page = Math.min(last, d.page + 1);
    else if (hit === "prevPage" || nav === "left" || nav === "up") d.page = Math.max(0, d.page - 1);
    else if (confirm) {
      if (d.page < last) d.page++;
      else {
        d.sheet = null;
        d.page = 0;
      }
    }
    return;
  }
  if (nav === "up" || nav === "down") d.focus = (d.focus + (nav === "down" ? 1 : -1) + n + 1) % (n + 1);
  else if (nav === "left" || nav === "right") {
    if (d.bank === "eva" && d.focus < n) d.focus = d.focus < 5 ? 5 + Math.min(2, d.focus) : d.focus - 5;
    else d.focus = (d.focus + (nav === "right" ? 1 : -1) + n + 1) % (n + 1);
  }
  const id = hit?.startsWith("g:") ? hit.slice(2) : confirm ? rows[d.focus]?.id : null;
  if (id && rows.some((r) => r.id === id)) {
    d.focus = rows.findIndex((r) => r.id === id);
    d.sheet = id;
    d.page = 0;
    return;
  }
  if (confirm && d.focus === n) return "back";
}
export function benchButtons(c, s, d, button, x, y, W, H, tag, blocked) {
  const t = (k) => s.game.i18n.t(k),
    alt = t(d.page === "env" ? "eqSuit" : "eqEnv"),
    at = d.command || "fit",
    gap = 3,
    xx = x + 7,
    yy = y + H - 26,
    a = Math.max(textWidth(alt) + 14, Math.floor(W * 0.35)),
    b = 52;
  button(c, d.rects, "section", xx, yy, a, 20, alt, at === "section");
  button(c, d.rects, "back", xx + a + gap, yy, b, 20, t("eqLeave"), at === "back");
  button(c, d.rects, "fit", xx + a + b + 2 * gap, yy, W - 14 - a - b - 2 * gap, 20, tag, at === "fit", blocked);
}
export function envWorkshop(c, w, h, s, d, button) {
  const t = (k) => s.game.i18n.t(k),
    { x, y, W, H } = frame(c, w, h, "B-01 / " + t("eqEnv"), s.workshop.credits + " CR", 187),
    top = y + 26,
    foot = y + H - 26,
    lh = Math.floor((foot - top - 6) / 3),
    left = Math.round((W - 19) * 0.397),
    xx = x + 7,
    rx = xx + left + 5,
    rw = W - left - 19;
  for (const [i, id] of CHANNELS.entries()) {
    const a = LINERS[id],
      q = linerQuote(s.workshop, id),
      sel = d.branch === i,
      yy = top + i * lh,
      r = { key: "u" + i, x: xx, y: yy, w: left, h: lh - 2 };
    d.rects.push(r);
    plate(c, r, sel ? strip : panel, sel ? copper : line);
    drawUpgrade(c, id, xx + 5, yy + 3, 22, lh - 8, q.fitted);
    drawText(c, t(a.title), xx + 30, yy + Math.max(3, (lh - 21) >> 1), sel ? paper : ash);
    drawText(
      c,
      a.code + " / " + a.price + " CR",
      xx + 30,
      yy + Math.max(13, ((lh - 21) >> 1) + 12),
      q.fitted ? mint : ash,
    );
  }
  const id = CHANNELS[d.branch],
    a = LINERS[id],
    q = linerQuote(s.workshop, id),
    bot = top + 3 * lh - 2;
  plate(c, { x: rx, y: top, w: rw, h: bot - top }, panel, line);
  drawText(c, a.code + " / " + t(a.title), rx + 8, top + 7, paper);
  words(t(a.desc), rw - 15).forEach((v, i) => drawText(c, v, rx + 8, top + 21 + i * 10, ash));
  const bar = bot - 32;
  R(c, rx + 8, bar, rw - 16, 4, line);
  R(c, rx + 8, bar, Math.floor(((rw - 16) * FILTER) / 100), 4, cold);
  const tag = s.game.i18n.t("eqCal", { p: FILTER }),
    compact = s.game.i18n.t("eqCalShort", { p: FILTER });
  drawText(c, textWidth(tag) <= rw - 16 ? tag : compact, rx + 8, bar + 7, cold);
  const status = d.notice ? t(d.notice) : q.why ? t(q.why) : t("evaReady");
  drawText(c, status, rx + 8, bot - 11, q.fitted ? mint : copper);
  benchButtons(
    c,
    s,
    d,
    button,
    x,
    y,
    W,
    H,
    q.fitted ? t("eqOn") : t("evaInstall") + " / " + q.price + " CR",
    !!q.why,
  );
}
