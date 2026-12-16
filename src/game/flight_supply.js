/** M-01 y M-02. Presupuestar no muta la partida. Sólo se entrega y cobra en el mostrador correcto. */
import { AC } from "./alcaudon_model.js";
import { Inventory } from "./inventory.js";
import { spendable, removeFree } from "./reactor_model.js";
import { drawText } from "./assets.js";
import { block, plate, shorten } from "./panel_ink.js";

const HULL_LOT = Object.freeze({ points: 10, credits: 1, iron: 1, copper: 1 });
export function atFlightDesk(s, service) {
  const repair = service === "repair",
    y = s.yard;
  return (
    !!y?.walk &&
    y.node === (repair ? "M-01" : "M-02") &&
    y.near()?.to === (repair ? "coreCradle" : "magazine") &&
    s.supplyModal?.kind === service &&
    !s.paused &&
    !s.inside &&
    !s.viaje &&
    !s.mapaAbierto &&
    !s.invOpen
  );
}
function hullQuote(s, all) {
  const a = s.alcaudon,
    cr = s.workshop.credits;
  if (
    !a?.installed ||
    !Number.isFinite(a.hull) ||
    a.hull < 0 ||
    a.hull > AC.hull ||
    !Number.isSafeInteger(cr) ||
    cr < 0
  )
    return { cost: 0, n: 0, iron: 0, copper: 0, why: "fit" };
  const missing = AC.hull - a.hull,
    lots = Math.min(Math.ceil(missing / HULL_LOT.points), all ? Infinity : 1);
  const cost = lots * HULL_LOT.credits,
    iron = lots * HULL_LOT.iron,
    copper = lots * HULL_LOT.copper;
  const why = !lots
    ? "full"
    : cr < cost
      ? "cash"
      : spendable(s.inventario, "iron") < iron
        ? "iron"
        : spendable(s.inventario, "copper") < copper
          ? "copper"
          : "";
  return {
    cost,
    n: Math.min(missing, lots * HULL_LOT.points),
    iron,
    copper,
    why,
  };
}
export function flightQuote(s, key, all = false) {
  if (key === "hull") return hullQuote(s, all);
  const a = s.alcaudon,
    cr = s.workshop.credits,
    size = key === "laser" ? 3 : 1;
  if (
    !["laser", "missiles"].includes(key) ||
    !a?.installed ||
    !Number.isSafeInteger(cr) ||
    cr < 0
  )
    return { cost: 0, n: 0, why: "fit" };
  const lots = Math.floor(Math.max(0, AC[key] - a[key]) / size),
    cost = all ? lots : Math.min(1, lots);
  return {
    cost,
    n: cost * size,
    why: !cost ? "full" : cr < cost ? "cash" : "",
  };
}
export function payFlightDesk(s, key, all = false) {
  if (!atFlightDesk(s, key === "hull" ? "repair" : "armory")) return null;
  const q = flightQuote(s, key, all);
  if (q.why) return null;
  if (key === "hull") {
    // Igual que en la compra del AC-01: prepara AMBOS débitos en una copia; no uses la bodega ni favoritos.
    const next = new Inventory(s.inventario.toJSON());
    if (
      removeFree(next, "iron", q.iron) !== q.iron ||
      removeFree(next, "copper", q.copper) !== q.copper
    )
      return null;
    s.inventario.load(next.toJSON());
  }
  s.workshop.credits -= q.cost;
  s.alcaudon[key] += q.n;
  return {
    key,
    n: q.n,
    cost: q.cost,
    ...(key === "hull" ? { iron: q.iron, copper: q.copper } : {}),
  };
}
export function deskBack(s) {
  if (s.supplyModal?.kind !== "repair") return false;
  s.supplyModal = { kind: "shipyard", page: "shrike", rects: [] };
  return true;
}
export function stepFlightDesk(s, hit, nav, ok) {
  const d = s.supplyModal,
    keys =
      d.kind === "armory"
        ? ["back", "one", "all", "sim"]
        : ["back", "one", "all"];
  if (
    d.kind === "armory" &&
    (hit === "laser" || hit === "missiles" || nav === "up" || nav === "down")
  ) {
    d.choice =
      hit === "laser" || hit === "missiles"
        ? hit
        : (d.choice || "laser") === "laser"
          ? "missiles"
          : "laser";
    d.receipt = null;
    return "";
  }
  if (nav === "left" || nav === "right") {
    d.focus =
      ((d.focus ?? 0) + (nav === "left" ? keys.length - 1 : 1)) % keys.length;
    d.receipt = null;
    return "";
  }
  const k = hit || (ok ? keys[d.focus ?? 0] : null);
  if (k === "sim" && atFlightDesk(s, "armory")) return "sim";
  if (k === "back") return "close";
  if (k === "one" || k === "all") {
    d.focus = keys.indexOf(k);
    d.receipt = payFlightDesk(
      s,
      d.kind === "repair" ? "hull" : d.choice || "laser",
      k === "all",
    );
    s.game.audio.play(d.receipt ? "receive" : "deny", 0.7);
  }
  return "";
}
const ink = "#11232b",
  slate = "#273e47",
  edge = "#658682",
  am = "#f2b37f",
  mint = "#a1dbc7",
  ivory = "#eee6d3",
  muted = "#b2c0b5";
export function magazineArt(c, x, y) {
  plate(c, { x: x - 32, y: y - 39, w: 64, h: 38 }, slate, edge);
  block(c, x - 28, y - 34, 56, 15, ink);
  for (let i = 0; i < 5; i++) {
    block(c, x - 24 + i * 7, y - 30, 4, 8, "#64cad2");
    block(c, x - 24 + i * 7, y - 31, 4, 2, ivory);
  }
  block(c, x + 15, y - 28, 7, 5, am);
  drawText(c, "AC / 02", x, y - 14, ivory, 1, "center");
}
const fmt = (n) => String(Math.round(n * 10) / 10);
function repairPanel(c, w, h, s, d, button, t) {
  const W = Math.min(348, w - 8),
    H = Math.min(160, h - 6),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    focus = d.focus ?? 0;
  const one = hullQuote(s, false),
    all = hullQuote(s, true),
    q = focus === 2 ? all : one,
    rc = d.receipt;
  const have = [
    s.workshop.credits,
    spendable(s.inventario, "iron"),
    spendable(s.inventario, "copper"),
  ];
  const labels = ["CR", t("Hierro", "Iron"), t("Cobre", "Copper")],
    keys = ["cost", "iron", "copper"];
  const col = [0.59, 0.75, 0.91].map((v) => x + Math.round(W * v));
  const rowH = Math.min(19, Math.floor((H - 86) / 3)),
    ry = y + 38;
  plate(c, { x, y, w: W, h: H }, ink, edge);
  block(c, x + 3, y + 3, W - 6, 18, slate);
  drawText(c, "M-01 / " + t("Reparaciones", "Hull repairs"), x + 9, y + 8, am);
  drawText(
    c,
    t("Casco ", "Hull ") + fmt(s.alcaudon.hull) + "/100",
    x + W - 9,
    y + 8,
    ivory,
    1,
    "right",
  );
  drawText(c, t("Presupuesto", "Repair quote"), x + 10, y + 26, muted);
  labels.forEach((label, i) =>
    drawText(c, label, col[i], y + 26, i === 2 ? am : muted, 1, "center"),
  );
  const rows = [
    [t("Disponible", "On hand"), have],
    [t("Tramo +", "Lot +") + fmt(one.n), keys.map((k) => one[k])],
    [t("Total +", "Full +") + fmt(all.n), keys.map((k) => all[k])],
  ];
  rows.forEach(([label, values], i) => {
    const yy = ry + i * rowH;
    block(
      c,
      x + 7,
      yy,
      W - 14,
      rowH - 2,
      i === 0 ? "#284342" : i === focus ? "#364d50" : slate,
    );
    if (i && i === focus) block(c, x + 7, yy, 2, rowH - 2, am);
    drawText(c, label, x + 13, yy + ((rowH - 8) >> 1), i ? ivory : mint);
    values.forEach((n, j) =>
      drawText(
        c,
        n > 9999 ? "9999+" : String(n),
        col[j],
        yy + ((rowH - 8) >> 1),
        !i ? mint : have[j] < n ? am : ivory,
        1,
        "center",
      ),
    );
  });
  const deficits = keys
    .map((k, i) => (q[k] > have[i] ? `${q[k] - have[i]} ${labels[i]}` : ""))
    .filter(Boolean);
  const msg = rc
    ? "+" +
      fmt(rc.n) +
      t(" casco", " hull") +
      " / -" +
      rc.cost +
      " CR  -" +
      rc.iron +
      " Fe  -" +
      rc.copper +
      " Cu"
    : q.why === "fit"
      ? t("Instala primero el AC-01.", "Fit the AC-01 first.")
      : q.why === "full"
        ? t("Casco intacto. Sin coste.", "Hull intact. No charge.")
        : deficits.length
          ? t("Falta: ", "Need: ") + deficits.join(" / ")
          : t("Sólo mochila, sin favoritos.", "Pack only; no starred items.");
  drawText(
    c,
    shorten(msg, W - 20),
    x + 10,
    y + H - 40,
    rc ? mint : q.why ? am : muted,
  );
  const bw = Math.floor((W - 22) / 3),
    by = y + H - 28;
  for (const [i, k, label, off] of [
    [0, "back", t("Volver", "Back"), false],
    [1, "one", t("Un tramo", "One lot"), !!one.why],
    [2, "all", t("Reparar todo", "Full repair"), !!all.why],
  ])
    button(
      c,
      d.rects,
      k,
      x + 8 + i * (bw + 3),
      by,
      bw,
      21,
      shorten(label, bw - 8),
      focus === i,
      off,
    );
}
export function flightDeskPanel(c, w, h, s, d, button) {
  const t = (a, b) => (s.game.i18n.language === "es" ? a : b);
  if (d.kind === "repair") return repairPanel(c, w, h, s, d, button, t);
  const a = s.alcaudon,
    key = d.choice || "laser",
    q = flightQuote(s, key),
    qAll = flightQuote(s, key, true),
    W = Math.min(362, w - 8),
    H = Math.min(164, h - 6),
    x = (w - W) >> 1,
    y = (h - H) >> 1;
  const tline = (txt, px, py, color = ivory) =>
    drawText(c, shorten(txt, W - 24), px, py, color);
  plate(c, { x, y, w: W, h: H }, ink, edge);
  block(c, x + 3, y + 3, W - 6, 18, slate);
  tline("M-02 / " + t("Armería", "Armory"), x + 9, y + 9, am);
  drawText(c, s.workshop.credits + " CR", x + W - 10, y + 9, mint, 1, "right");
  for (const [i, id, label] of [
    [0, "laser", t("Láser", "Laser")],
    [1, "missiles", t("Misiles", "Missiles")],
  ]) {
    const r = { key: id, x: x + 8, y: y + 25 + i * 22, w: W - 16, h: 20 };
    d.rects.push(r);
    block(c, r.x, r.y, r.w, r.h, id === key ? "#385454" : slate);
    if (id === key) block(c, r.x, r.y, 3, r.h, am);
    drawText(c, label + "  " + a[id] + "/" + AC[id], r.x + 7, r.y + 7, ivory);
    drawText(
      c,
      (id === "laser" ? 3 : 1) + " / 1 CR",
      r.x + r.w - 6,
      r.y + 7,
      mint,
      1,
      "right",
    );
  }
  button(
    c,
    d.rects,
    "sim",
    x + 8,
    y + 69,
    W - 16,
    18,
    t("Simulador de vuelo", "Flight simulator"),
    d.focus === 3,
  );
  const why =
      q.why === "fit"
        ? t("Instala primero el AC-01.", "Install AC-01 first.")
        : q.why === "cash"
          ? t("Créditos insuficientes.", "Not enough credits.")
          : q.why === "full"
            ? t("No cabe otro lote completo.", "No room for another full lot.")
            : "",
    rc = d.receipt;
  tline(
    rc
      ? "+" + fmt(rc.n) + "   /   -" + rc.cost + " CR"
      : why || t("Elige un lote o el total.", "Choose one lot or the total."),
    x + 10,
    y + H - 45,
    rc ? mint : am,
  );
  const bw = Math.floor((W - 22) / 3),
    by = y + H - 29,
    focus = d.focus ?? 0;
  for (const [i, k, label, off] of [
    [0, "back", t("Volver", "Back"), false],
    [1, "one", "+" + fmt(q.n) + " / " + q.cost + " CR", !!q.why],
    [2, "all", "+" + fmt(qAll.n) + " / " + qAll.cost + " CR", !!qAll.why],
  ])
    button(
      c,
      d.rects,
      k,
      x + 8 + i * (bw + 3),
      by,
      bw,
      22,
      label,
      focus === i,
      off,
    );
}
