/** ORBE A-01. Seleccionar una línea nunca vende: sólo cuentan las pilas libres de ESA pieza. */
import { drawText, textWidth } from "./assets.js";
import { block, plate, shorten } from "./panel_ink.js";
import { itemIcon } from "./pack_icons.js";
import { ITEMS } from "./inventory.js";
import { EXCHANGE_COST, exchangeQuote, recycle } from "./supply_logic.js";

const ids = Object.keys(EXCHANGE_COST),
  actions = ["back", "lot", "trade"];
function choose(d, i) {
  d.row = i;
  d.focus = 1;
  d.receipt = null;
}
export function stepExchange(s, hit, nav, confirm) {
  const d = s.supplyModal;
  const i = d.row ?? 0;
  if (hit?.startsWith("offer:")) {
    const n = ids.indexOf(hit.slice(6));
    if (n !== -1) choose(d, n);
    return;
  }
  if (nav === "up" || nav === "down") {
    choose(d, (i + (nav === "up" ? -1 : 1) + ids.length) % ids.length);
    return;
  }
  if (nav === "left" || nav === "right") {
    d.focus = ((d.focus ?? 2) + (nav === "right" ? 1 : -1) + actions.length) % actions.length;
    return;
  }
  const key = hit || (confirm ? actions[d.focus ?? 2] : null);
  if (key === "back") {
    s.supplyModal = { kind: "shop", ix: 2, rects: [] };
    return;
  }
  if (key !== "lot" && key !== "trade") return;
  const id = ids[i],
    qty = recycle(s, id, key === "lot" ? "one" : "all");
  d.focus = actions.indexOf(key);
  d.receipt = { id, units: qty * EXCHANGE_COST[id], credits: qty };
  s.game.audio.play(qty ? "receive" : "deny", 0.72);
}

export function exchangePanel(c, w, h, s, d, button) {
  const i18n = s.game.i18n,
    t = (k, args) => i18n.t(k, args),
    W = Math.min(354, w - 10),
    // El alto se queda en lo que hay: 180 px es el gusto, no el límite duro.
    H = Math.min(180, h - 6),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    right = x + W - 10,
    selected = d.row ?? 0,
    id = ids[selected],
    balance = s.workshop.credits,
    quote = exchangeQuote(s.inventario, id),
    short = (k) => (k === "iolite" ? t("tradeIolite") : ITEMS[k]?.[i18n.language] || k.toUpperCase()),
    pale = "#f1e6cb",
    mint = "#a9e0c8",
    dim = "#c1cdbb",
    warm = "#ffc38c",
    well = "#12252d",
    rail = "#667b78";
  plate(c, { x, y, w: W, h: H }, well, rail);
  block(c, x + 3, y + 3, W - 6, 18, "#304444");
  block(c, x + 3, y + 3, 3, 18, warm);
  const cash = t("tradeCash") + " " + balance + " CR",
    title = "ORBE / " + t("tradeTab");
  drawText(c, textWidth(cash) + textWidth(title) + 28 > W ? "ORBE" : title, x + 10, y + 9, pale);
  drawText(c, cash, right, y + 9, mint, 1, "right");
  // 1.6.6 · Una fila más (la termoxita) sin crecer el panel: las filas se
  // reparten el alto disponible entre las que haya.
  const compact = W < 278,
    factor = x + Math.round(W * (compact ? 0.5 : 0.55)),
    // 1.6.6 · Con la quinta fila (termoxita) el reparto de siempre no cabe: el
    // panel crece con el alto disponible y, si no lo hay, las filas se aprietan
    // hasta el mínimo legible. Nunca se sale del panel.
    rows = Math.max(1, ids.length),
    rowH = Math.max(10, Math.floor((H - 77) / rows)),
    top = y + 31,
    rowsFit = Math.min(rows, Math.max(0, Math.floor((y + H - 42 - top) / rowH)));
  drawText(c, t("tradeMaterial"), x + 10, y + 25, dim);
  drawText(c, t("tradeRate"), factor, y + 25, dim, 1, "center");
  drawText(c, t("tradeAvailable"), right, y + 25, dim, 1, "right");
  for (let j = 0; j < rowsFit; j++) {
    const k = ids[j],
      q = exchangeQuote(s.inventario, k),
      r = { key: "offer:" + k, x: x + 7, y: top + j * rowH, w: W - 14, h: rowH },
      active = j === selected;
    d.rects.push(r);
    block(c, r.x, r.y, r.w, r.h, active ? "#335352" : j % 2 ? "#20343c" : "#253c42");
    if (active) {
      block(c, r.x, r.y, 3, r.h, warm);
      block(c, r.x + 3, r.y, r.w - 3, 1, rail);
    }
    const mid = r.y + (r.h >> 1),
      icon = itemIcon(k),
      size = Math.min(18, r.h - 1);
    if (icon) {
      c.imageSmoothingEnabled = false;
      c.drawImage(icon, r.x + 5, mid - (size >> 1), size, size);
    }
    drawText(c, short(k), r.x + 26, mid - 3, active ? pale : dim);
    drawText(c, "" + q.cost, factor, mid - 3, active ? warm : dim, 1, "center");
    drawText(c, "" + q.free, right - 4, mid - 3, q.lots ? mint : dim, 1, "right");
  }
  const receipt = d.receipt,
    oneOK = quote.lots > 0 && Number.isSafeInteger(balance + 1),
    allOK = quote.lots > 0 && Number.isSafeInteger(balance + quote.lots);
  let message;
  if (receipt?.credits)
    message = t("tradeReceipt", { n: receipt.units, item: short(receipt.id), cr: receipt.credits });
  else if (!quote.lots) message = t("tradeShort", { n: quote.cost - quote.free, item: short(id) });
  else if (!oneOK || receipt) message = t("tradeDenied");
  else message = t("tradePreview", { n: quote.lots * quote.cost, item: short(id), cr: quote.lots });
  drawText(
    c,
    shorten(message, W - 22),
    x + 10,
    y + H - 42,
    receipt?.credits ? mint : !oneOK || receipt ? warm : pale,
  );
  const gap = 3,
    bw = Math.floor((W - 20) / 3),
    by = y + H - 29,
    focus = d.focus ?? 2;
  for (const [j, label, disabled] of [
    [0, t("tradeBack"), false],
    [1, t(compact ? "tradeOneSm" : "tradeOne"), !oneOK],
    [2, t(compact ? "tradeLotsSm" : "tradeLots"), !allOK],
  ])
    button(c, d.rects, actions[j], x + 7 + j * (bw + gap), by, bw, 22, label, focus === j, disabled);
}
