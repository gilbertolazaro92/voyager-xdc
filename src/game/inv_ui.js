/** Evolución del saco del Atlas: misma paleta, grilla 4×4 y lectura bitmap. */
import { drawText, textWidth } from "./assets.js";
import { ITEMS, STACK } from "./inventory.js";
import { packInventory, packActions, packAmount, canPackAction } from "./pack_ops.js";
import { reserveReading } from './reactor_model.js';
import { cargoLink, RELAY_TILES } from "./cargo.js";
import { itemIcon } from "./pack_icons.js";
const INK = "#ddebf0",
  MINT = "#95dfbb",
  GOLD = "#ffd082",
  DIM = "#9badbd",
  LINE = "#395466",
  DARK = "#101e2f";
const descriptions = {
  es: { bio: "ORGÁNICO", mineral: "MINERAL", tech: "TÉCNICO" },
  en: { bio: "ORGANIC", mineral: "MINERAL", tech: "TECH" },
};
const types = {
  es: {
    move: "Mover",
    plant: "Plantar",
    deploy: "Montar", install:"Instalar", systems:"Sistemas",
    fav: "Favorito",
    unfav: "Desmarcar",
    sort: "Ordenar",
    send: "A bodega",
    give: "Entregar",
    giveCredits: "Dar créditos",
    match: "Apilar coincidencias",
    withdraw: "Retirar",
  },
  en: {
    move: "Move",
    plant: "Plant",
    deploy: "Deploy", install:"Install", systems:"Systems",
    fav: "Favorite",
    unfav: "Unmark",
    sort: "Sort",
    send: "To hold",
    give: "Give",
    giveCredits: "Give credits",
    match: "Quick-stack",
    withdraw: "Withdraw",
  },
};
export function renderInventory(c, w, h, s) {
  const b = s.pack,
    inv = packInventory(s),
    lang = s.game.i18n.language,
    es = lang === "es",
    pad = s.game.controls.usingPad,
    touch = s.game.controls.sampler.mode === "touch",
    link = cargoLink(s),
    inHold = b.bank === "ship",
    W = Math.min(w - 8, 412),
    H = Math.min(h - 6, 214),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    compact = H < 185,
    ui = {
      targets: [],
      huecos: [],
      actions: {},
      quantities: {},
      panel: { x, y, w: W, h: H },
      stamp: [w, h, b.bank, b.page].join(":"),
    },
    box = (x, y, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    },
    text = (v, x, y, col = INK, a = "left") => drawText(c, v, x, y, col, 1, a),
    hit = (key, x, y, w, h) => {
      let r = { key, x, y, w, h };
      ui.targets.push(r);
      return r;
    },
    over = (k) =>
      s.packPointer.hold?.over === k ||
      (!pad &&
        !touch &&
        s.game.controls.sampler.mode === "mouse" &&
        ui.targets.some((r) => r.key === k && s.game.controls.mouse?.overRect(r))),
    btn = (key, x, y, w, h, label, sel = false, enabled = true) => {
      const r = hit(key, x, y, w, h),
        lit = sel || over(key);
      box(x, y, w, h, lit ? MINT : enabled ? LINE : "#2a3b49");
      box(x + 1, y + 1, w - 2, h - 2, lit ? "#25443e" : enabled ? "#203447" : "#172533");
      text(
        label,
        x + w / 2,
        y + Math.floor((h - 7) / 2),
        enabled ? (lit ? "#d5f9de" : INK) : "#85919c",
        "center",
      );
      return r;
    };
  box(0, 0, w, h, "rgba(4,9,19,.80)");
  box(x, y, W, H, LINE);
  box(x + 1, y + 1, W - 2, H - 2, "#0e1b2a");
  box(x + 1, y + 1, W - 2, 18, "#1b3041");
  box(x + 1, y + 1, 3, 18, MINT);
  // Las dos fichas viven en la mochila original; el piloto sólo cambia de contenedor.
  const near = link.kind === "near",
    distance =
      link.distance == null
        ? ""
        : String(Math.ceil((link.distance - 1e-11) * 10) / 10).replace(".", es ? "," : ".");
  const signal = link.withdraw
    ? es
      ? "EN CABINA"
      : "IN CABIN"
    : near
      ? (es ? "RAMPA " : "RAMP ") + distance + " / " + RELAY_TILES
      : link.kind === "ramp"
        ? es
          ? "ESCLUSA"
          : "AIRLOCK"
        : es
          ? "SIN ENLACE"
          : "OUT OF RANGE";
  text(es ? "MOCHILA" : "INVENTORY", x + 9, y + 6);
  text(signal, x + W - 38, y + 6, link.deposit ? MINT : GOLD, "right");
  const shortcut=touch?'':pad?' / R3':' / T',full=s.game.i18n.t(inHold?'eqAlondra':'eqEVA')+shortcut;
  const gearLabel=textWidth(full)+12<=W-112-textWidth(signal)?full:s.game.i18n.t('eqShort')+shortcut;
  ui.dossier=btn('dossier',x+68,y+2,textWidth(gearLabel)+12,15,gearLabel);
  ui.close = btn("close", x + W - 29, y + 2, 24, 15, "X");
  const headY = y + 22,
    tabX = x + 9;
  ui.tabs = {
    eva: btn("tab:eva", tabX, headY, 43, 16, "EVA", !inHold),
    ship: btn("tab:ship", tabX + 46, headY, 67, 16, "ALONDRA", inHold, link.deposit),
  };
  if(!inHold && s.returns?.rows.length){const label='LR-01'+(touch?'':pad?' / L3':' / K');ui.returnKeys=btn('returnKeys',tabX+117,headY,textWidth(label)+14,16,label);}
  if (inHold) ui.page = btn("page", tabX + 117, headY, 53, 16, b.page + 1 + " / 2 >");
  text(
    (es ? "HUECOS " : "SLOTS ") + inv.usados() + "/" + inv.slots.length,
    x + W - 9,
    headY + 5,
    DIM,
    "right",
  );
  const gx = x + 9,
    gy = y + 42,
    cs = Math.min(31, Math.floor((H - 72 - 6) / 4)),
    gap = 2,
    gridW = 4 * cs + gap * 3,
    dx = gx + gridW + 12,
    dw = x + W - 9 - dx,
    idx = s.invIndex,
    held = b.pending,
    slot = inv.slots[idx];
  box(dx - 7, gy, 1, 4 * cs + 6, "#2f4354");
  for (let j = 0; j < 16; j++) {
    const i = b.page * 16 + j,
      xx = gx + (j % 4) * (cs + gap),
      yy = gy + (j >> 2) * (cs + gap),
      q = inv.slots[i],
      src = held?.i === i || (s.packPointer.hold?.drag && s.packPointer.hold.key === "slot:" + i),
      sel = idx === i,
      r = hit("slot:" + i, xx, yy, cs, cs);
    ui.huecos.push({ ...r, i, id: q?.id || null });
    box(xx, yy, cs, cs, src ? GOLD : sel || over(r.key) ? MINT : LINE);
    box(xx + 1, yy + 1, cs - 2, cs - 2, src ? "#423a2b" : sel ? "#223e43" : DARK);
    if (q) {
      const a = itemIcon(q.id),
        magnify = cs >= 29 ? 1.5 : 1;
      if (a) c.drawImage(a, xx + Math.floor((cs - 12 * magnify) / 2), yy + 2, 12 * magnify, 12 * magnify);
      text(String(q.n), xx + cs - 2, yy + cs - 9, INK, "right");
      if (q.fav) {
        box(xx + 2, yy + 2, 5, 6, "#533f2c");
        box(xx + 2, yy + 2, 5, 3, GOLD);
        box(xx + 2, yy + 5, 2, 2, GOLD);
        box(xx + 5, yy + 5, 2, 2, GOLD);
      }
    } else {
      box(xx + (cs >> 1) - 1, yy + (cs >> 1), 3, 1, "#2a3d4c");
    }
  }
  const shown = held ? inv.slots[held.i] : slot,
    def = shown && ITEMS[shown.id],
    counts = shown ? `${shown.n} / ${STACK}` : "--";
  text(def ? def[lang] : es ? "HUECO VACÍO" : "EMPTY SLOT", dx, gy + 1, def ? GOLD : INK);
  text(counts, x + W - 10, gy + 1, DIM, "right");
  const qty = packAmount(shown?.n || 0, b.mode, b.exact);
  text(
    def ? descriptions[lang][def.cat] + (shown.fav ? " / FAV" : "") : es ? "SIN OBJETOS" : "NO ITEMS",
    dx,
    gy + 13,
    shown?.fav ? GOLD : DIM,
  );
  if (shown)
    text((es ? "CANT. " : "QTY ") + qty, x + W - 10, gy + 13, b.mode === "exact" ? GOLD : MINT, "right");
  const bh = compact ? 15 : 18,
    qy = gy + (compact ? 23 : 28),
    sm = dw < 170 ? 17 : 22,
    qx = dx + sm + 2,
    qw = dw - 2 * (sm + 2),
    sw = Math.floor((qw - 4) / 3);
  ui.quantities.dec = btn("dec", dx, qy, sm, bh, "-", false, qty > 1);
  ui.quantities.inc = btn("inc", dx + dw - sm, qy, sm, bh, "+", false, !!shown && qty < shown.n);
  ["all", "half", "one"].forEach((k, i) => {
    const xx = qx + i * (sw + 2);
    ui.quantities[k] = btn(
      "q:" + k,
      xx,
      qy,
      i === 2 ? qx + qw - xx : sw,
      bh,
      es ? ["Pila", "Mitad", "Una"][i] : ["Stack", "Half", "One"][i],
      b.mode === k,
    );
  });
  const actY = qy + bh + 4,
    bw = Math.floor((dw - 3) / 2),
    ah = compact ? 15 : 18,
    acts = packActions(s);
  acts.forEach((k, i) => {
    let label = types[lang][k];
    if(k==='systems' && !!s.reactor?.installed!==!!s.alcaudon?.installed) label += s.reactor?.installed?' / RI-01':' / AC-01';
    if (k === "match" && label.length * 6 > bw - 3)
      label = es ? (bw >= 81 ? "Coincidencias" : "Coincidir") : "Matches";
    if (k === "fav" && slot?.fav) label = types[lang].unfav;
    if (k === "move" && held) label = es ? "Cancelar" : "Cancel";
    const xx = dx + (i % 2) * (bw + 3);
    const warn=(k==='systems' && s.reactor?.installed) ? reserveReading(s.reactor).warning : '';
    ui.actions[k] = btn(
      k,
      xx,
      actY + (i >> 1) * (ah + 2),
      k==='systems' ? dw : i % 2 ? dx + dw - xx : bw,
      ah,
      warn?'':label,
      b.area === "actions" && b.action === i,
      canPackAction(s, k, link),
    );
    if(warn){const r=ui.actions[k],note=s.game.i18n.t(warn),name=types[lang].systems;
      if((label.length+note.length)*6+14<=r.w){text(label,r.x+5,r.y+((r.h-7)>>1),INK);text(note,r.x+r.w-5,r.y+((r.h-7)>>1),GOLD,'right');}
      else if((name.length+note.length)*6+10<=r.w){text(name,r.x+3,r.y+((r.h-7)>>1));text(note,r.x+r.w-4,r.y+((r.h-7)>>1),GOLD,'right');}
      else {text(name,r.x+r.w/2,r.y+1,INK,'center');text(note,r.x+r.w/2,r.y+r.h-8,GOLD,'center');}
    }
  });
  // El texto de catálogo se conserva bajo las acciones siempre que haya sitio.
  const fy = y + H - 24,
    infoTop = actY + Math.ceil(acts.length / 2) * (ah + 2) + 6;
  if (def && infoTop + 7 < fy - 3) {
    let line = "",
      row = infoTop;
    for (const word of def.desc[lang].split(" ")) {
      if (line && (line.length + 1 + word.length) * 6 > dw) {
        if (row + 7 < fy - 3) text(line, dx, row, DIM);
        row += 10;
        line = "";
      }
      line += (line ? " " : "") + word;
    }
    if (row + 7 < fy - 3) text(line, dx, row, DIM);
  }
  box(x + 8, fy - 3, W - 16, 1, "#314b5b");
  let msg = b.note && b.until > s.time ? b.note : "";
  if (!msg && held)
    msg = (es ? "Elige destino: " : "Choose destination: ") + qty + " " + (ITEMS[held.id]?.[lang] || "");
  if (!msg && ((acts[b.action] === "match" && b.area === "actions") || over("match")))
    msg = es ? "Envía sólo tipos ya presentes en bodega." : "Send only types already in the hold.";
  if (!msg && inHold && !link.withdraw)
    msg = es ? "Sólo consulta. Retira u ordena en cabina." : "View only. Withdraw or sort in the cabin.";
  if (!msg && !link.deposit)
    msg =
      link.kind === "ramp"
        ? es
          ? "Esclusa en movimiento. Espera."
          : "Airlock moving. Please wait."
        : es
          ? "Enlace: máximo 10 cuadros desde la rampa."
          : "Link: within 10 tiles of the ramp foot.";
  if (!msg)
    msg = touch
      ? es
        ? "Toca un hueco o arrastra una pila."
        : "Tap a slot or drag a stack."
      : pad
        ? es
          ? "A: tomar / colocar.   B: volver."
          : "A: pick / place.   B: back."
        : es
          ? "Arrastra o usa Mover y elige destino."
          : "Drag, or choose Move and a destination.";
  text(msg, x + 9, fy, held ? GOLD : MINT);
  const cue = pad
    ? es
      ? "X: ACCIONES   Y: CANT.   LB/RB: PESTAÑAS"
      : "X: ACTIONS   Y: AMOUNT   LB/RB: TABS"
    : touch
      ? es
        ? "PILA / MITAD / UNA   - Y +: CANTIDAD EXACTA"
        : "STACK / HALF / ONE   - AND +: EXACT AMOUNT"
      : es
        ? "F: ACCIONES   H: CANT.   Q/R: PESTAÑAS"
        : "F: ACTIONS   H: AMOUNT   Q/R: TABS";
  text(cue, x + 9, fy + 12, DIM);
  const drag = s.packPointer.hold;
  if (drag?.drag && drag.p && drag.key.startsWith("slot:") && (!inHold || link.withdraw)) {
    const from = inv.slots[+drag.key.slice(5)],
      icon = from && itemIcon(from.id);
    if (icon) {
      const px = Math.min(w - 35, Math.max(0, Math.round(drag.p.x + 6))),
        py = Math.max(0, Math.min(h - 15, Math.round(drag.p.y - 17)));
      box(px, py, 33, 15, "#816f50");
      box(px + 1, py + 1, 31, 13, DARK);
      c.drawImage(icon, px + 1, py + 1);
      text(String(packAmount(from.n, b.mode, b.exact)), px + 30, py + 4, GOLD, "right");
    }
  }
  return ui;
}
export function inventorySummary(inv) {
  const a = inv.carried();
  return a.length ? a.map((f) => ({ id: f.id, color: f.color, count: f.count, label: f.label })) : null;
}
