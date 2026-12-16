/** ORBE A-01 · compra por unidad. Estos precios en CR NO son el canje de materiales por créditos. */
import { atOrbe } from "./supply_logic.js";
import { spendable } from "./reactor_model.js";
import { ITEMS } from "./inventory.js";
import { itemIcon } from "./pack_icons.js";
import { drawText, textWidth } from "./assets.js";
import { block, plate, shorten } from "./panel_ink.js";

export const METAL_PRICE = Object.freeze({ copper: 1, iron: 2 });
const ids = Object.keys(METAL_PRICE);

/** Sólo lectura; la selección nunca compra. Un precio es siempre el de exactamente UNA unidad. */
export function metalQuote(s, id) {
  if (typeof id !== "string" || !Object.hasOwn(METAL_PRICE, id)) return null;
  const price = METAL_PRICE[id],
    balance = s.workshop.credits;
  const free = spendable(s.inventario, id);
  const why =
    !Number.isSafeInteger(balance) || balance < 0
      ? "orbeInvalid"
      : balance < price
        ? "orbeNoCash"
        : s.inventario.room(id, true) < 1
          ? "orbeNoRoom"
          : "";
  return { id, price, free, why, after: why ? null : balance - price };
}

export function buyOneMetal(s) {
  const d = s.supplyModal;
  if (
    d?.kind !== "orbeMetals" ||
    !atOrbe(s) ||
    s.yard.saleTime > 0 ||
    s.paused ||
    s.inside ||
    s.invOpen ||
    s.viaje ||
    s.mapaAbierto
  )
    return null;
  const q = metalQuote(s, d.item);
  // La inserción de UNA unidad es indivisible. Sólo si se entregó se debita su precio;
  // no hay esperas, tiradas, nueva moneda ni débito que deshacer al guardar o salir.
  if (!q || q.why || s.inventario.add(q.id, 1, true) !== 1) return null;
  s.workshop.credits = q.after;
  return { id: q.id, units: 1, paid: q.price };
}

export function stepMetalCounter(s, hit, nav, confirm) {
  const d = s.supplyModal;
  if (hit?.startsWith("metal:")) {
    const k = hit.slice(6);
    if (ids.includes(k)) {
      d.item = k;
      d.focus = 1;
      d.receipt = null;
    }
    return "";
  }
  if (nav === "up" || nav === "down") {
    d.item = ids[(ids.indexOf(d.item) + 1) % ids.length];
    d.focus = 1;
    d.receipt = null;
    return "";
  }
  if (nav === "left" || nav === "right") {
    d.focus = d.focus === 0 ? 1 : 0;
    return "";
  }
  const k = hit || (confirm ? (d.focus === 0 ? "back" : "metalBuy") : null);
  if (k === "back") return "catalog";
  if (k === "metalBuy") {
    d.focus = 1;
    d.receipt = buyOneMetal(s);
    s.game.audio.play(d.receipt ? "receive" : "deny", 0.72);
  }
  return "";
}

const ink = "#14252d",
  face = "#293e45",
  rim = "#697d79",
  text = "#efe6d2",
  dim = "#b3c3bc",
  green = "#a0dec6",
  copper = "#f2af7d",
  steel = "#bfced5";

export function metalCounterPanel(c, w, h, s, d, button) {
  const W = Math.min(w - 10, 348),
    H = Math.min(h - 6, 166),
    x = (w - W) >> 1,
    y = (h - H) >> 1;
  const i18n = s.game.i18n,
    t = (k, v) => i18n.t(k, v),
    right = x + W - 10;
  const balance = s.workshop.credits,
    cash = t("tradeCash") + " " + balance + " CR",
    header = t("orbeMetalTab");
  const title = ["ORBE / " + header, header, "ORBE"].find(
    (a) => textWidth(a) + textWidth(cash) + 26 <= W,
  );
  plate(c, { x, y, w: W, h: H }, ink, rim);
  block(c, x + 3, y + 3, W - 6, 18, face);
  block(c, x + 3, y + 3, 3, 18, copper);
  drawText(c, title || "ORBE", x + 10, y + 9, text);
  drawText(c, cash, right, y + 9, green, 1, "right");
  const rate = x + Math.round(W * 0.56),
    qty = x + Math.round(W * 0.85),
    top = y + 35,
    rh = Math.floor((H - 88) / 2);
  drawText(c, t("tradeMaterial"), x + 11, y + 25, dim);
  drawText(c, t("orbeUnitPrice"), rate, y + 25, dim, 1, "center");
  drawText(c, t("orbeLoose"), qty, y + 25, dim, 1, "center");
  const offers = ids.map((id) => metalQuote(s, id));
  offers.forEach((q, j) => {
    const r = {
        key: "metal:" + q.id,
        x: x + 7,
        y: top + j * rh,
        w: W - 14,
        h: rh - 2,
      },
      active = d.item === q.id;
    d.rects.push(r);
    const accent = q.id === "copper" ? copper : steel;
    block(
      c,
      r.x,
      r.y,
      r.w,
      r.h,
      active ? "#365352" : j ? "#253943" : "#2c4043",
    );
    if (active) {
      block(c, r.x, r.y, 3, r.h, accent);
      block(c, r.x + 3, r.y, r.w - 3, 1, rim);
    }
    const mid = r.y + (r.h >> 1),
      size = Math.min(24, r.h - 2),
      icon = itemIcon(q.id);
    if (icon) {
      c.imageSmoothingEnabled = false;
      c.drawImage(icon, r.x + 7, mid - (size >> 1), size, size);
    }
    drawText(
      c,
      ITEMS[q.id][i18n.language],
      r.x + 37,
      mid - 3,
      active ? text : dim,
    );
    drawText(c, q.price + " CR", rate, mid - 3, accent, 1, "center");
    drawText(c, String(q.free), qty, mid - 3, active ? text : dim, 1, "center");
  });
  const q = offers.find((o) => o.id === d.item),
    reason = q.why;
  const preview = reason
    ? t(reason, { n: q.price - balance })
    : t("orbeAfter", { n: q.after });
  drawText(
    c,
    shorten(preview, W - 22),
    x + 11,
    y + H - 51,
    reason ? copper : dim,
  );
  const receipt = d.receipt,
    hint = receipt
      ? t("orbeReceipt", {
          item: ITEMS[receipt.id][i18n.language],
          cr: receipt.paid,
        })
      : t("orbePack");
  drawText(
    c,
    shorten(hint, W - 22),
    x + 11,
    y + H - 40,
    receipt ? green : text,
  );
  const by = y + H - 27,
    bw = Math.floor((W - 18) * 0.33);
  button(c, d.rects, "back", x + 7, by, bw, 21, t("tradeBack"), d.focus === 0);
  button(
    c,
    d.rects,
    "metalBuy",
    x + bw + 11,
    by,
    W - bw - 18,
    21,
    t("orbeConfirm", { cr: q.price }),
    d.focus === 1,
    !!reason,
  );
}
