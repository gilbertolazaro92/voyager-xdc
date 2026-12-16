/** Consola de transferencia del inventario existente. Un toque selecciona, la tecla inferior confirma. */
import { chestView, moveBox } from "./vestige_chest.js";
import { ITEMS, STACK } from "./inventory.js";
import { itemIcon } from "./pack_icons.js";
import { block as R, plate, screw } from "./panel_ink.js";
import { drawText, textWidth } from "./assets.js";
const INK = "#10242a",
  FACE = "#233b40",
  LINE = "#6f8a84",
  MILK = "#e8e1c5",
  COP = "#f0b884",
  MINT = "#b2dfcc";
export function stepChest(s, c, hit, nav) {
  const d = s.supplyModal,
    v = chestView(s);
  if (!v) {
    // Una partida puede restaurar un modal de fortaleza cuyo botín ya se consumió
    // (o cuyo cofre fue marcado como abierto). No dejar el modal invisible activo:
    // stepSupply lo ejecuta antes del render y devuelve el escenario al juego.
    if (d?.kind === "chest" && d.fort) {
      s.supplyModal = null;
      s.fortBoxLive = null;
      s.game?.touch?.setActive?.(!s.paused && !s.invOpen);
      s.sia?.interrupt?.();
      s.consoleHeld = true;
    }
    return;
  }
  // 1.6.3 · Cofre de fortaleza: sólo se saca, pila a pila. Lo que no cabe se queda dentro.
  if (v.fort) {
    if (hit?.startsWith("cell:")) {
      d.index = +hit.slice(5);
      d.receipt = null;
      return;
    }
    if (nav && v.slots.length) {
      const n = v.slots.length,
        delta = nav === "left" || nav === "up" ? -1 : 1;
      d.index = (d.index + delta + n) % n;
      d.receipt = null;
      return;
    }
    const one = hit === "one" || c.input.wasPressed("1") || c.padEdge(2),
      stack = hit === "stack" || c.confirmPressed();
    if (!one && !stack) return;
    const q = v.slots[d.index],
      id = q?.id,
      n = moveBox(s, one ? 1 : STACK);
    d.receipt = { n, id, msg: n ? "vTaken" : q ? "vNoSpace" : "vEmpty" };
    s.game.audio.play(n ? "receive" : "deny", 0.72);
    return;
  }
  const press = (k) => c.input.wasPressed(k);
  function side(k) {
    if (!v.personal) return;
    d.side = k;
    const from = k === "bag" ? s.inventario : v.b.bag;
    d.index = Math.max(0, from.slots.findIndex(Boolean));
    d.receipt = null;
  }
  if (hit === "bag" || hit === "box") {
    side(hit);
    return;
  }
  if (v.personal && (press("tab") || c.padEdge(4) || c.padEdge(5))) {
    side(v.put ? "box" : "bag");
    return;
  }
  if (hit?.startsWith("cell:")) {
    d.index = +hit.slice(5);
    d.receipt = null;
    return;
  }
  if (nav) {
    const n = v.slots.length,
      delta = nav === "up" ? -8 : nav === "down" ? 8 : nav === "left" ? -1 : 1;
    d.index = (d.index + delta + n * 8) % n;
    d.receipt = null;
  }
  const one = hit === "one" || press("1") || c.padEdge(2),
    stack = hit === "stack" || c.confirmPressed();
  if (!one && !stack) return;
  const q = v.slots[d.index],
    id = q?.id,
    n = moveBox(s, one ? 1 : STACK);
  d.receipt = {
    n,
    id,
    msg: n
      ? v.put
        ? "vStored"
        : "vTaken"
      : !q
        ? v.slots.some(Boolean)
          ? "vSlotEmpty"
          : v.put
            ? "vBagEmpty"
            : "vEmpty"
        : q.fav
          ? "vFav"
          : "vNoSpace",
  };
  s.game.audio.play(n ? "receive" : "deny", 0.72);
}
export function chestPanel(c, w, h, s, button) {
  const v = chestView(s);
  if (!v) return;
  const d = s.supplyModal,
    i = s.game.i18n,
    t = (k) => i.t(k),
    en = i.language === "en";
  const W = Math.min(w - 10, 350),
    H = Math.min(h - 6, 178),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    list = d.rects;
  plate(c, { x, y, w: W, h: H }, INK, LINE);
  R(c, x + 3, y + 3, W - 6, 18, FACE);
  R(c, x + 4, y + 4, 3, 15, COP);
  const code = v.fort
    ? "F0 / " + (v.b.room || "—")
    : v.personal
      ? "N-01"
      : (v.b.orbital ? s.wreck.serial : v.cash ? "L-07" : "D-12") + " / 0" + (+d.key.slice(-1) + 1);
  drawText(c, t(v.fort ? "fortChest" : v.personal ? "vPersonal" : "vRecovery"), x + 12, y + 9, MILK);
  drawText(c, code, x + W - 10, y + 9, COP, 1, "right");
  const inner = W - 18,
    tabw = Math.floor((inner - 4) / 2),
    top = y + 25;
  if (v.personal) {
    button(c, list, "box", x + 9, top, tabw, 19, t("vBox") + " " + v.b.bag.usados() + "/8", !v.put);
    button(
      c,
      list,
      "bag",
      x + 13 + tabw,
      top,
      tabw,
      19,
      t("vBag") + " " + s.inventario.usados() + "/16",
      v.put,
    );
  } else {
    drawText(c, t(v.cash ? "vPayroll" : "vSalvage"), x + 10, top + 5, MINT);
    const bal = v.cash ? s.workshop.credits + " CR" : t("vBag") + " " + s.inventario.usados() + "/16";
    drawText(c, bal, x + W - 10, top + 5, COP, 1, "right");
  }
  const cols = 8,
    sw = Math.floor(inner / cols),
    gx = x + Math.floor((W - cols * sw) / 2),
    gy = top + 24,
    sh = Math.min(24, Math.floor((H - 110) / 2)),
    rows = Math.ceil(v.slots.length / cols);
  v.slots.forEach((q, n) => {
    const rect = {
      key: "cell:" + n,
      x: gx + (n % cols) * sw,
      y: gy + Math.floor(n / cols) * sh,
      w: sw - 2,
      h: sh - 1,
    };
    list.push(rect);
    const sel = d.index === n;
    plate(c, rect, sel ? "#38514e" : FACE, sel ? MINT : LINE);
    if (sel) R(c, rect.x + 2, rect.y + 2, 2, rect.h - 4, COP);
    if (q) {
      let xx = rect.x + Math.floor(rect.w * 0.3),
        yy = rect.y + Math.floor((rect.h - 12) / 2);
      if (q.id === "cr") {
        R(c, xx - 5, yy + 3, 11, 7, "#bd8b45");
        R(c, xx - 3, yy + 2, 8, 6, "#ebcb83");
        R(c, xx - 1, yy + 3, 3, 4, "#ac7745");
      } else {
        // La munición del Alcaudón no está en la tabla de materiales: lleva su propio color.
        const art = itemIcon(q.id),
          tint = ITEMS[q.id]?.color || (q.id === "laser" ? "#64cad2" : "#f2b37f");
        if (art) c.drawImage(art, xx - 6, yy);
        else R(c, xx - 3, yy + 3, 6, 6, tint);
      }
      drawText(c, String(q.n), rect.x + rect.w - 3, rect.y + rect.h - 9, MILK, 1, "right");
      if (q.fav) R(c, rect.x + 5, rect.y + 3, 3, 2, COP);
    } else R(c, rect.x + (rect.w >> 1) - 1, rect.y + (rect.h >> 1), 3, 1, LINE);
  });
  const q = v.slots[d.index],
    // Las dos piezas de la fortaleza que no son materiales se nombran aquí: la munición
    // del Alcaudón no ocupa hueco en el saco y no está en la tabla de materiales.
    name = (id) =>
      id === "cr"
        ? t("vCredits")
        : id === "laser"
          ? t("acLaser")
          : id === "missiles"
            ? t("acMissiles")
            : ITEMS[id]?.[en ? "en" : "es"] || "";
  let detail = d.receipt
    ? t(d.receipt.msg) + (d.receipt.n ? " " + d.receipt.n + " · " + name(d.receipt.id) : "")
    : q
      ? name(q.id) + " ×" + q.n + (q.fav ? " · " + t("vFav") : "")
      : t(v.slots.some(Boolean) ? "vSlotEmpty" : v.put ? "vBagEmpty" : "vEmpty");
  const detailY = Math.min(y + H - 45, gy + rows * sh + 7);
  drawText(c, detail, x + 11, detailY, d.receipt && !d.receipt.n ? COP : MINT);
  const guide = s.game.controls.usingPad
    ? (v.personal ? "LB/RB · " : "") + "X: 1   A: " + t("vStack")
    : !s.game.touchDetected
      ? (v.personal ? "TAB · " : "") + "1 / ENTER"
      : null;
  if (guide && textWidth(guide) + textWidth(detail) + 35 < W)
    drawText(c, guide, x + W - 11, detailY, LINE, 1, "right");
  // Separar físicamente la pila seleccionada del destino: también comunica adónde van los créditos.
  const stripY = y + H - 64;
  if (stripY > detailY + 9) {
    const dest = v.fort ? t("vBag") : v.cash ? t("vAccount") : t(v.put ? "vPersonal" : "vBag");
    const destLine = t("vDest") + " / " + dest;
    R(c, x + 9, stripY, inner, 28, "#1c3035");
    R(c, x + 9, stripY, inner, 1, LINE);
    drawText(c, destLine, x + 14, stripY + 5, MILK);
    if (v.cash) {
      drawText(c, s.workshop.credits + " CR", x + W - 15, stripY + 5, COP, 1, "right");
      drawText(c, t("vNoSlot"), x + 14, stripY + 17, LINE);
    } else {
      const hold = v.fort ? s.inventario : v.other,
        n = hold.size,
        a = hold.usados(),
        right = x + W - 15;
      for (let j = 0; j < n; j++) R(c, right - (n - j) * 4, stripY + 5, 3, 7, j < a ? COP : LINE);
      drawText(c, t(v.personal ? "vLocal" : "vRemainder"), x + 14, stripY + 17, "#aac1b7");
    }
  }
  const bw = Math.floor((inner - 6) / 3),
    by = y + H - 28;
  button(c, list, "back", x + 9, by, bw, 21, t("vClose"));
  button(
    c,
    list,
    "one",
    x + 12 + bw,
    by,
    bw,
    21,
    t(v.cash ? "vCashOne" : v.put ? "vPutOne" : "vTakeOne"),
    false,
    !q || q.fav,
  );
  button(
    c,
    list,
    "stack",
    x + 15 + bw * 2,
    by,
    bw,
    21,
    t(v.cash ? "vCashAll" : v.put ? "vPutStack" : "vTakeStack"),
    true,
    !q || q.fav,
  );
  screw(c, x + W - 6, y + H - 6, true);
}
