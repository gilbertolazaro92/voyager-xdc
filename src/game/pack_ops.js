import { openKeyring } from './return_field.js';
/** Colocación transaccional: un origen pendiente no retira objetos, ni siquiera al cambiar de página. */
import { AC_ITEM,fitAlcaudon,fitAlcaudonReason } from "./alcaudon_model.js";
import { inCabin, installCore, installReason } from './reactor_model.js';
import { cargoLink, cargoReason, executeCargo } from "./cargo.js";
import { beginPlan } from "./habitat.js";
const MODES = ["all", "half", "one"];
export function freshPack() {
  return {
    bank: "eva",
    page: 0,
    mode: "all",
    exact: 1,
    area: "grid",
    action: 0,
    pending: null,
    note: "",
    until: 0,
  };
}
export function packInventory(s) {
  return s.pack.bank === "ship" ? s.bodega : s.inventario;
}
export function packActions(s) {
  return s.pack.bank === "ship"
    ? ["move", "withdraw", "fav", "sort", "systems"]
    : [
        "move",
        s.inventario?.slots[s.invIndex]?.id === "habkit" ? "deploy" : ["reactorCore",AC_ITEM].includes(s.inventario?.slots[s.invIndex]?.id) ? "install" : "plant",
        "fav",
        "sort",
        "send",
        // 1.5.2 · Entrega en mano a un aliado que esté a ≤ 5 bloques: la pila
        // del hueco, o créditos con un importe (`giveCredits`).
        "give",
        "giveCredits",
        "match",
      ];
}
export function packAmount(n, mode, exact = 1) {
  return n < 1
    ? 0
    : mode === "one"
      ? 1
      : mode === "half"
        ? Math.ceil(n / 2)
        : mode === "exact"
          ? Math.min(n, exact)
          : n;
}
export function notice(s, es, en) {
  s.pack.note = s.game.i18n.language === "es" ? es : en;
  s.pack.until = s.time + 3.5;
}
const MESSAGES = {
  far: ["Acércate a 10 cuadros de la rampa.", "Get within 10 tiles of the ramp."],
  cabin: ["Retira u organiza la bodega en cabina.", "Withdraw or arrange cargo in the cabin."],
  ramp: ["Espera a que termine el embarque o la salida.", "Wait for boarding or exit to finish."],
  favorite: ["Desmarca el favorito antes de enviarlo.", "Unmark the favorite before transferring it."],
  empty: ["Selecciona una pila.", "Select a stack."],
  full: ["Sin espacio libre para ese material.", "No free space for this material."],
  noMatch: ["No hay pilas sin marcar que coincidan.", "No unmarked stacks match the hold."],
  placing: ["Coloca o cancela primero la pila.", "Place or cancel the pending stack first."],
  exists: ["Ya hay un puesto en este mundo.", "This world already has an outpost."],
  surface: ["Sal a pie a la superficie para montar.", "Deploy on foot on the surface."],
  eva: ["Se entrega desde la mochila del EVA.", "Hand over from EVA's pack."],
  alone: ["Nadie al alcance. Acércate a ≤ 5 bloques.", "Nobody in reach. Get within 5 tiles."],
  funds: ["No tienes créditos que entregar.", "You have no credits to give."],
  "trade-gone": ["La oferta se retiró: ya no estáis al alcance.", "The offer was withdrawn: you are no longer in reach."],
  "trade-far": ["Ya no está a 5 bloques o menos.", "No longer within 5 tiles."],
  "trade-friend": ["Sólo entre amigos.", "Only between friends."],
  "trade-full": ["No le cabe en la mochila.", "It does not fit in their pack."],
  marked: ["Quita la marca del maletín favorito.", "Unmark the favorite kit first."],
  unavailable: ["Acción no disponible.", "Action unavailable."],
};
function explain(s, reason) {
  s.game.audio?.play?.('deny');
  if(reason.startsWith('core') || reason.startsWith('ac')){s.pack.note=s.game.i18n.t(reason);s.pack.until=s.time+3.5;return;}
  notice(s, ...(MESSAGES[reason] || MESSAGES.unavailable));
}
export function canRearrange(s) {
  return s.pack.bank === "eva" || cargoLink(s).withdraw;
}
function reason(s, k, link = cargoLink(s)) {
  const b = s.pack,
    v = packInventory(s),
    a = v.slots[s.invIndex],
    local = b.bank === "eva";
  if (!packActions(s).includes(k)) return "unavailable";
  if (k === "move" && b.pending) return "";
  if (b.pending) return "placing";
  if (["send", "withdraw", "match"].includes(k)) return cargoReason(s, k, s.invIndex, link);
  if (k === "give") return giveReason(s, local);
  if (k === "giveCredits") return giveCreditsReason(s, local);
  if (!local && !link.withdraw) return "cabin";
  if (k === "sort") return v.slots.some((q) => q && !q.fav) ? "" : "unavailable";
  if(k==="systems")return !local&&inCabin(s)?"":"cabin";
  if(k==="install")return a?.id===AC_ITEM?fitAlcaudonReason(s,s.invIndex):installReason(s,s.invIndex);
  if (!a) return "empty";
  if (k === "deploy")
    return s.hab
      ? "exists"
      : a.fav
        ? "marked"
        : !local || !s.ship.free || s.yard || s.inside || !s.player?.onGround
          ? "surface"
          : "";
  if (k === "plant")
    return a.id === "seeds" && local && s.ship.free && !s.yard && !s.inside ? "" : "unavailable";
  return "";
}
export function canPackAction(s, k, link) {
  return !reason(s, k, link);
}
/** 1.5.2 · Entregar en mano: sólo desde la mochila del EVA, de pie, con Alondra
 * en el suelo y con algún aliado al alcance. La lista de destinatarios no
 * inventa a nadie: sale de las poses vivas de la radio. */
export function giveReason(s, local) {
  if (s.pack.bank !== "eva") return "eva";
  if (!local || s.inside || !s.ship?.free || !s.player?.onGround) return "surface";
  const a = s.inventario?.slots[Number(s.invIndex)];
  if (!a) return "empty";
  if (a.fav) return "favorite";
  const port = s.game?.crew?.hands;
  if (!port) return "unavailable";
  const near = port.targets();
  return near.length ? "" : "alone";
}
/** Créditos: no cuelgan de un hueco, sino del monedero. Mismo alcance y misma
 * comprobación bilateral; el importe lo elige el dador. */
export function giveCreditsReason(s, local) {
  if (!local) return "eva";
  if (!s.player?.onGround || s.inside || !s.ship?.free) return "surface";
  if ((s.workshop?.credits || 0) < 1) return "funds";
  const port = s.game?.crew?.hands;
  if (!port) return "unavailable";
  return port.targets().length ? "" : "alone";
}
function openGiveCredits(s) {
  const port = s.game?.crew?.hands,
    near = port ? port.targets() : [];
  if (!near.length) {
    notice(s, "Nadie al alcance. Acércate a ≤ 5 bloques.", "Nobody in reach. Get within 5 tiles.");
    return;
  }
  s.packPointer?.reset?.();
  s.invUi = null;
  s.invOpen = false;
  const top = Math.max(1, Math.min(9999, Math.floor(s.workshop?.credits || 0)));
  // 1.5.2 · Se entrega la pila entera de objetos; en créditos, el importe se
  // elige (es un número, no un hueco).
  s.supplyModal = {
    kind: "give",
    bank: "credits",
    slot: -1,
    list: near,
    pick: near[0].by,
    amount: Math.min(top, 10),
    max: top,
    focus: 3,
    rects: [],
  };
  s.game.touch.setActive(false);
  s.game.audio?.play?.("panel");
}
function openGive(s, i) {
  const port = s.game?.crew?.hands,
    near = port ? port.targets() : [];
  if (!near.length) {
    notice(s, "Nadie al alcance. Acércate a ≤ 5 bloques.", "Nobody in reach. Get within 5 tiles.");
    return;
  }
  s.packPointer?.reset?.();
  s.invUi = null;
  s.invOpen = false;
  // Se elige a quién: la entrega no se manda al aire.
  // 1.6.6 · Si la pila tiene varias unidades, primero se pregunta cuántas
  // salen: se entrega lo que el jugador dice, no el hueco entero por su cuenta.
  const n = Math.max(1, Math.min(999, packInventory(s).slots[i]?.n || 1));
  s.supplyModal = {
    kind: "give",
    bank: "eva",
    slot: i,
    list: near,
    focus: 0,
    pick: "",
    amount: n,
    max: n,
    step: n > 1 ? "amount" : "who",
    rects: [],
  };
  s.game.touch.setActive(false);
  s.game.audio?.play?.("panel");
}

function origin(s, i) {
  const a = packInventory(s).slots[i];
  return a ? { i, bank: s.pack.bank, id: a.id } : null;
}
function put(s, from, to) {
  const b = s.pack,
    v = packInventory(s),
    a = v.slots[from.i];
  if (!canRearrange(s) || from.bank !== b.bank || !a || a.id !== from.id) return false;
  const n = v.move(from.i, to, packAmount(a.n, b.mode, b.exact));
  if (n) {
    s.game.audio?.play?.('stack');
    notice(s, "Movidas: " + n, "Moved: " + n);
    b.pending = null;
    s.invIndex = to;
    return true;
  }
  s.game.audio?.play?.('deny');
  notice(s, "Destino no válido. El origen no cambia.", "Cannot place here. Source unchanged.");
  return false;
}
function openGearBook(s){
  if(!s.invOpen || s.supplyModal || !['eva','ship'].includes(s.pack.bank))return;
  s.packPointer.reset();s.invUi=null;s.invOpen=false;
  s.supplyModal={kind:'gearBook',bank:s.pack.bank,focus:0,sheet:null,page:0,rects:[]};
  s.game.touch.setActive(false);s.game.audio?.play?.('panel');
}
export function packDo(s, k) {
  if(k==='returnKeys'){openKeyring(s);return;}
  if(k==='dossier'){openGearBook(s);return;}
  const b = s.pack,
    i = s.invIndex,
    inv = packInventory(s),
    why = reason(s, k);
  if (why) {
    explain(s, why);
    return;
  }
  if (k === "move") {
    b.pending = b.pending ? null : origin(s, i);
    b.area = "grid";
    b.note = "";
    return;
  }
  if(k==='systems'){s.packPointer.reset();s.invOpen=false;s.invUi=null;s.supplyModal={kind:'systems',page:s.alcaudon.installed&&!s.reactor.installed?'shrike':'reactor',rects:[]};s.game.touch.setActive(false);s.game.audio?.play?.('panel');return;}
  if(k==='install'){const why=inv.slots[i]?.id===AC_ITEM?fitAlcaudon(s,i):installCore(s,i);if(why){explain(s,why);return;}s.game.audio?.play?.('mark');notice(s,'Instalado. Alondra → Sistemas.','Installed. Alondra → Systems.');b.area='grid';return;}
  if (k === "sort") {
    inv.organize(s.game.i18n.language);s.game.audio?.play?.('stack');
    notice(s, "Ordenado. Favoritos intactos.", "Sorted. Favorites kept in place.");
    return;
  }
  if (k === "fav") {
    const on = inv.favorite(i);s.game.audio?.play?.('mark',.76);
    notice(
      s,
      on ? "Favorito protegido" : "Protección quitada",
      on ? "Favorite protected" : "Protection removed",
    );
    return;
  }
  if (k === "deploy") {
    if (beginPlan(s, i)) {
      closePack(s);
      s.game.touch.setActive(false);
    }
    return;
  }
  if (k === "give") {
    openGive(s, i);
    return;
  }
  if (k === "giveCredits") {
    openGiveCredits(s);
    return;
  }
  if (k === "plant") {
    b.area = "grid";
    const ok = s.plantarSemilla(i);if(!ok)s.game.audio?.play?.('deny');
    notice(s, ok ? "Semilla plantada" : "Aquí no arraiga", ok ? "Seed planted" : "Cannot grow here");
    return;
  }
  const out = executeCargo(s, k, i, packAmount(inv.slots[i]?.n || 0, b.mode, b.exact));
  if (out.why) {
    explain(s, out.why);
    return;
  }
  const prefix =
    k === "match"
      ? ["Coincidencias enviadas", "Matching units sent"]
      : k === "send"
        ? ["A bodega", "To hold"]
        : ["A mochila", "To pack"];
  const partial = out.n < out.asked,
    left = partial ? (k === "match" ? out.asked - out.n : inv.slots[i].n) : 0;
  s.game.audio?.play?.(partial?'partial':k==='withdraw'?'receive':'send');
  if (k === "match" && partial) {
    notice(
      s,
      "Enviadas: " + out.n + ". Pendientes: " + left + ".",
      "Sent: " + out.n + ". Left in pack: " + left + ".",
    );
    return;
  }
  notice(
    s,
    `${prefix[0]}: ${out.n}` + (partial ? `. Quedan ${left} en origen.` : "."),
    `${prefix[1]}: ${out.n}` + (partial ? `. ${left} left in source.` : "."),
  );
}
export function packBack(s) {
  if (s.pack.pending) {
    s.pack.pending = null;
    s.pack.area = "grid";
    s.pack.note = "";
    return true;
  }
  if (s.pack.area === "actions") {
    s.pack.area = "grid";
    return true;
  }
  return false;
}
export function closePack(s,user=false) {
  if(user&&s.invOpen)s.game.audio?.play?.('packClose');
  s.invOpen = false;
  s.invUi = null;
  s.pack = freshPack();
  s.packPointer.reset();
}
function choose(s, index, activate) {
  const b = s.pack;
  if (!Number.isInteger(index) || index < 0 || index >= packInventory(s).slots.length) return;
  b.note = "";
  b.area = "grid";
  if (b.pending) {
    if (index === b.pending.i) {
      b.pending = null;
      s.invIndex = index;
    } else put(s, b.pending, index);
  } else {
    s.invIndex = index;
    if (activate && canPackAction(s, "move")) b.pending = origin(s, index);
  }
}
function adjust(s, delta) {
  const b = s.pack,
    a = packInventory(s).slots[b.pending?.i ?? s.invIndex];
  if (!a) {
    explain(s, "empty");
    return;
  }
  b.exact = Math.max(1, Math.min(a.n, packAmount(a.n, b.mode, b.exact) + delta));
  b.mode = "exact";
  b.note = "";
}
// Los índices de página son de la vista; el inventario de la nave siempre es una sola matriz de 32.
function view(s, bank, page = 0) {
  const b = s.pack,
    link = cargoLink(s);
  if (bank === "ship" && !link.deposit) {
    explain(s, link.kind);
    return;
  }
  if (b.bank !== bank) b.pending = null;
  b.bank = bank;
  b.page = page;
  b.area = "grid";
  b.action = 0;
  b.note = "";
  s.invIndex = page * 16 + (s.invIndex % 16);
  s.packPointer.reset();
}
function stepView(s, dir) {
  const current = s.pack.bank === "eva" ? 0 : 1 + s.pack.page,
    n = (current + dir + 3) % 3;
  view(s, n ? "ship" : "eva", n === 2 ? 1 : 0);
}
export function updatePack(s, c) {
  const b = s.pack,
    ui = s.invUi,
    keys = c.input,
    press = (k) => !!keys?.wasPressed(k),
    edge = (i) => !!c.padEdge?.(i),
    acts = packActions(s);
  if (c.sampler?.lost) {
    b.pending = null;
    b.area = "grid";
    s.packPointer.reset();
    return;
  }
  if (b.bank === "ship" && !cargoLink(s).deposit) {
    view(s, "eva");
    explain(s, "far");
    return;
  }
  const event = s.packPointer.events.shift();
  if (event) {
    if (event.stamp !== ui?.stamp) return;
    const key = event.key;
    if (key === "close") {
      closePack(s,true);
      return;
    }
    if (key.startsWith("tab:")) {
      view(s, key.slice(4), 0);
      return;
    }
    if (key === "page") {
      view(s, "ship", 1 - b.page);
      return;
    }
    if (key === "inc" || key === "dec") {
      adjust(s, key === "inc" ? 1 : -1);
      return;
    }
    if (key.startsWith("q:")) {
      b.mode = key.slice(2);
      b.note = "";
      return;
    }
    if (key.startsWith("slot:")) {
      const dest = +key.slice(5);
      if (event.from) {
        if (!canRearrange(s)) {
          explain(s, "cabin");
          return;
        }
        const pending = origin(s, +event.from.slice(5));
        b.pending = null;
        b.area = "grid";
        if (pending) put(s, pending, dest);
      } else choose(s, dest, false);
      return;
    }
    packDo(s, key);
    return;
  }
  if((press('k')||edge(10))&&openKeyring(s))return;
  if(press("t")||edge(11)){openGearBook(s);return;}
  if (edge(4) || press("q")) {
    stepView(s, -1);
    return;
  }
  if (edge(5) || press("r")) {
    stepView(s, 1);
    return;
  }
  if (edge(6) || press(",")) {
    adjust(s, -1);
    return;
  }
  if (edge(7) || press(".")) {
    adjust(s, 1);
    return;
  }
  if (edge(3) || press("h")) {
    b.mode = MODES[(MODES.indexOf(b.mode) + 1) % 3];
    b.note = "";
    return;
  }
  for (const [i, m] of MODES.entries())
    if (press(String(i + 1))) {
      b.mode = m;
      b.note = "";
      return;
    }
  if (edge(2) || press("f")) {
    b.area = b.area === "grid" ? "actions" : "grid";
    b.action = 0;
    return;
  }
  const dir = c.nav || ["up", "down", "left", "right"].find((k) => press("arrow" + k));
  if (dir) {
    const dy = dir === "up" ? -1 : dir === "down" ? 1 : 0,
      dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    if (b.area === "actions") b.action = (b.action + dx + 2 * dy + acts.length) % acts.length;
    else {
      const q = s.invIndex % 16;
      s.invIndex = b.page * 16 + (((q >> 2) + dy + 4) % 4) * 4 + (((q % 4) + dx + 4) % 4);
    }
    b.note = "";
  }
  if (c.confirmPressed()) {
    if (b.area === "actions") packDo(s, acts[b.action]);
    else choose(s, s.invIndex, true);
  }
}
