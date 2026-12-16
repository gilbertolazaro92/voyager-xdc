import { ITEM_IDS, ITEMS } from "./inventory.js";
import { block as R, plate, shorten } from "./panel_ink.js";
import { drawText as text } from "./assets.js";
import { drawAlien } from "./interceptor_art.js";
import { boardTime } from "./boarding_ledger.js";
const night = "#08151e",
  ink = "#182e3b",
  mint = "#a9e2d1",
  gold = "#efbc81",
  paper = "#eee5d2";
function key(c, f, k, x, y, w, h, label, focus) {
  const r = { key: k, x, y, w, h };
  f.rects.push(r);
  plate(c, r, focus ? "#344e52" : ink, focus ? gold : "#60807f");
  text(c, label, x + w / 2, y + (h - 7) / 2, paper, 1, "center");
}
export function boardingView(c, w, h, s, f, drawShip) {
  const en = s.game.i18n.language === "en",
    L = (a, b) => (en ? b : a),
    l = en ? "en" : "es",
    W = Math.min(w - 10, 414),
    x = (w - W) >> 1,
    T = boardTime(s),
    u = Math.min(1, f.age / T);
  f.rects = [];
  R(c, 0, 0, w, h, night);
  if (f.boardHold) {
    text(
      c,
      L("Abordaje en pausa", "Boarding paused"),
      w / 2,
      h / 2 - 18,
      paper,
      1,
      "center",
    );
    key(
      c,
      f,
      "resume",
      w / 2 - 49,
      h / 2,
      98,
      22,
      L("Continuar", "Resume"),
      true,
    );
    return;
  }
  R(c, x, 4, W, 16, ink);
  text(c, "AC-01 / " + L("ABORDAJE", "BOARDING"), x + 6, 9, gold);
  if (u < 1) {
    c.save();
    c.translate(x, h * 0.52);
    c.scale(W / 400, Math.min(1.2, h / 194));
    for (let j = 0; j < 56; j++)
      R(c, (j * 67) % 396, ((j * 41) % 100) - 50, 1, 1, "#556877");
    const v = T < 1 ? 0.75 : u,
      to = 321 - Math.min(1, v / 0.4) * 88;
    drawShip(c, 99, 0, 1.85, f, f.stock, 1,s.ship?.livery);
    drawAlien(c, to, -8, 0.51, { time: v * 4 });
    if (v > 0.34) {
      const gate = Math.min(1, (v - 0.34) / 0.18);
      // Una esclusa nace en el casco, no en el vacío. El tubo telescópico llega al collar del interceptor.
      const left = 135,
        right = to - 31,
        end = Math.round(left + (right - left) * gate),
        width = end - left;
      R(c, left - 7, -3, 10, 9, "#22313c");
      R(c, left - 4, -5, 6, 12, "#a5b1ad");
      R(c, left, -3, width, 7, "#3b5058");
      R(c, left, -3, width, 1, "#e9c692");
      R(c, left, 3, width, 1, "#21313b");
      for (let rib = left + 4; rib < end - 1; rib += 8)
        R(c, rib, -3, 1, 7, "#657479");
      R(c, end - 2, -5, 4, 11, "#9aa5a4");
      R(c, right, -10, 5, 13, "#484459");
      R(c, right + 1, -5, 3, 7, "#be9b83");
      if (v > 0.61)
        for (let j = 0; j < 3; j++) {
          const k = ((v - 0.61) * 2.4 + j / 3) % 1,
            xx = Math.round(left + 4 + k * (right - left - 10));
          R(c, xx, -2, 5, 4, "#dda264");
          R(c, xx + 1, -1, 1, 2, "#705444");
        }
    }
    c.restore();
    text(
      c,
      v < 0.38
        ? L("Intercepción", "Interception")
        : v < 0.61
          ? L("Esclusas acopladas", "Airlocks coupled")
          : L("Transfiriendo carga", "Cargo transfer"),
      w / 2,
      h - 31,
      mint,
      1,
      "center",
    );
    key(c, f, "pause", w - 29, 2, 24, 17, "II", false);
    return;
  }
  const rows = ITEM_IDS.filter((k) => f.board.pack[k] || f.board.hold[k]),
    count = Math.max(2, Math.floor((h - 103) / 13));
  f.pages = Math.max(1, Math.ceil(rows.length / count));
  const page = (f.sheet || 0) % f.pages;
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  text(c, L("Pérdidas por material", "Cargo losses by item"), x + 5, 27, paper);
  text(c, L("Mochila", "Pack"), x + W * 0.68, 42, gold, 1, "center");
  text(c, L("Bodega", "Hold"), x + W * 0.89, 42, mint, 1, "center");
  R(c, x + 4, 52, W - 8, 1, "#4b6064");
  if (!rows.length)
    text(
      c,
      L("No se llevaron ninguna unidad.", "No units taken."),
      x + 7,
      62,
      paper,
    );
  rows.slice(page * count, (page + 1) * count).forEach((id, i) => {
    const y = 58 + i * 13;
    R(c, x + 6, y + 1, 4, 5, ITEMS[id].color);
    text(c, shorten(ITEMS[id][l], W * 0.56), x + 15, y, paper);
    text(c, "" + (f.board.pack[id] || 0), x + W * 0.68, y, gold, 1, "center");
    text(c, "" + (f.board.hold[id] || 0), x + W * 0.89, y, mint, 1, "center");
  });
  const totalY = h - 42;
  R(c, x + 4, totalY - 4, W - 8, 1, "#465b61");
  text(c, L("Total perdido", "Total lost"), x + 10, totalY, paper);
  text(c, "" + sum(f.board.pack), x + W * 0.68, totalY, gold, 1, "center");
  text(c, "" + sum(f.board.hold), x + W * 0.89, totalY, mint, 1, "center");
  const by = h - 25;
  key(
    c,
    f,
    "return",
    x + W - 139,
    by,
    136,
    21,
    L("Volver al origen", "Return to origin"),
    f.focus === 0,
  );
  if (f.pages > 1)
    key(
      c,
      f,
      "page",
      x + 4,
      by,
      86,
      21,
      page + 1 + " / " + f.pages + " >",
      f.focus === 1,
    );
}
