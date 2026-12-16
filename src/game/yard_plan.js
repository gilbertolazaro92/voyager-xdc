/** Astillero heliocéntrico. El generador nunca consume el PRNG de planetas, clima o Selene. */
import { makeRng } from "./util.js";

export const YARD_ID = "S0";
export const YARD_SCHEMA = 1;
export const DECK_SHIP_SCALE = 0.7;
export const DECK_EVA_SCALE = 0.7;
const names = [
  "NADIR",
  "AMURA",
  "BRIDA",
  "MERIDIAN",
  "TALUD",
  "DRIZA",
  "ARGON",
  "VELA",
  "ALBA",
  "COBRE",
  "SENDA",
  "CENIT",
];
/** 1.6.3 · Identidad de la estación fortaleza. Sal propia: ni el astillero solar ni la
 *  clasificación de fortalezas consumen su tirada, así que ningún plano histórico cambia. */
export const FORT_ID = "F0";
export const FORT_SALT = 0x7c1a5e3b;
/** Acento de interfaz y marcadores orbitales de F0; el casco y el interior dibujan sus paletas propias. */
export const FORT_TINT = "#c8563f";

/**
 * Plano de la estación fortaleza de un cuerpo.
 *
 * Es el MISMO generador que el astillero (`makeYard`) con otra semilla, otra paleta y
 * otro id. La semilla mezcla la del sistema con la del cuerpo, de modo que dos
 * fortalezas del mismo sistema no comparten plano y la misma fortaleza da siempre el
 * suyo. No toca relieve, clima, patrullas ni vestigios.
 */
export function makeFortress(cuerpo, systemSeed = 0) {
  const body = (cuerpo?.seed >>> 0) || 0,
    sys = (systemSeed >>> 0) || 0,
    def = makeYard(((sys ^ FORT_SALT ^ Math.imul(body + 1, 0x9e3779b1)) >>> 0), {
      id: FORT_ID,
      tint: FORT_TINT,
      fortress: true,
      parent: typeof cuerpo?.id === "string" ? cuerpo.id : null,
    });
  def.name = (cuerpo?.name ? String(cuerpo.name).slice(0, 16) + " · " : "") + def.name;
  return def;
}

/** Multiplicador de población hostil por sala de la fortaleza (tabla cerrada con el autor). */
export const FORT_GUARDS = Object.freeze({ danger: [1, 2], wide: 1, max: 2 });

/**
 * Ficha de un plano. `extra` sólo lo usa la fortaleza: id, paleta y cuerpo de origen.
 * El astillero solar se genera exactamente igual que antes.
 */
export function makeYard(systemSeed, extra = null) {
  const seed = ((systemSeed >>> 0) ^ 0xaef35197) >>> 0,
    r = makeRng(seed),
    int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const name = names[int(0, names.length - 1)] + "-" + int(12, 96);
  const def = {
    id: extra?.id || YARD_ID,
    kind: "estacion",
    parent: extra?.parent ?? null,
    fortress: extra?.fortress === true,
    seed,
    name,
    dist: int(38, 53),
    ang: r() * Math.PI * 2,
    speed: 0.097 + r() * 0.055,
    r: 5,
    tint: extra?.tint || "#e7a16a",
    schema: YARD_SCHEMA,
    nodes: {},
    rooms: [],
    wings: { A: [], B: [] },
    shipX: int(157, 194),
    hull: {
      mast: int(22, 43),
      crane: int(30, 49),
      tanks: int(2, 4),
      solar: int(3, 6),
      bridge: int(0, 2),
      sun: int(0, 2),
    },
    serial: "SY / " + String(int(100, 999)),
  };
  const node = (id, type, width, code = id) =>
    (def.nodes[id] = {
      id,
      type,
      width,
      code,
      doors: [],
      anchors: [],
      height: int(91, 114),
      skin: int(0, 3),
      rib: int(44, 64),
      windowSeed: int(1, 99999),
      lamp: int(0, 4),
    });
  const link = (a, ax, b, bx) => {
    a.doors.push({ id: a.id + "/" + b.id, x: ax, to: b.id, arrive: bx });
    b.doors.push({ id: b.id + "/" + a.id, x: bx, to: a.id, arrive: ax });
  };
  const dock = node("D0", "dock", int(480, 555)),
    hub = node("H0", "hub", int(355, 410));
  link(dock, dock.width - 65, hub, Math.floor(hub.width / 2));
  const count = int(4, 6),
    west = int(Math.max(1, count - 4), Math.min(4, count - 1));
  for (const [side, n] of [
    ["A", west],
    ["B", count - west],
  ]) {
    const step = int(88, 113),
      hall = node(side, "wing", 112 + n * step);
    const mirror = (x) => (side === "A" ? hall.width - x : x);
    link(hub, side === "A" ? 52 : hub.width - 52, hall, mirror(44));
    for (let j = 0; j < n; j++) {
      const id = side + "-" + String(j + 1).padStart(2, "0"),
        room = node(id, "room", int(270, 416));
      const rev = r() < 0.5,
        from = rev ? room.width - 41 : 41;
      link(hall, mirror(125 + j * step), room, from);
      def.rooms.push(id);
      def.wings[side].push(id);
      // Reservas estables: ORBE y el banco usan fixture-01 en sus respectivas salas. El cero vertical es la cubierta.
      const anchor = (key, x, w, h) => ({
        id: def.id + "/" + id + "/" + key,
        kind: key,
        room: id,
        x: Math.round(x),
        floor: 0,
        w,
        h,
      });
      room.anchors = [
        anchor("npc-01", room.width * (rev ? 0.62 : 0.38), 38, 52),
        anchor("fixture-01", room.width * (rev ? 0.25 : 0.75), 58, 42),
      ];
    }
  }
  // Anexo nuevo después de todas las tiradas históricas: ni un pasillo anterior cambia de medida.
  const m=node('M-01','room',326);link(dock,dock.width-167,m,42);def.rooms.push(m.id);
  m.anchors=[{id:def.id+'/M-01/npc-01',kind:'npc-01',room:m.id,x:118,floor:0,w:38,h:52},{id:def.id+'/M-01/fixture-01',kind:'fixture-01',room:m.id,x:224,floor:0,w:70,h:46}];
  const arm=node('M-02','room',334);link(dock,38,arm,40);def.rooms.push(arm.id);
  arm.anchors=[{id:def.id+'/M-02/npc-01',kind:'npc-01',room:arm.id,x:116,floor:0,w:38,h:52},{id:def.id+'/M-02/fixture-01',kind:'fixture-01',room:arm.id,x:226,floor:0,w:68,h:42}];
  return def;
}
// Servicios fijos sobre anclajes existentes. Ni el plano generado ni los datos de la ranura cambian.
export const SHOP = Object.freeze({ room: 'A-01', target: 'drum', panel: 'shop', label: 'shopShort', use: 'shopUse', walk: 'shopWalk' });
export const EVA_LAB = Object.freeze({ room: 'B-01', target: 'bench', panel: 'workbench', label: 'evaBench', use: 'benchUse', walk: 'benchWalk' });
export const SHIP_LAB = Object.freeze({room:'M-01',target:'coreCradle',panel:'shipyard',label:'shipLab',use:'coreDesk',walk:'coreWalk'});
export const ARMORY=Object.freeze({room:'M-02',target:'magazine',panel:'armory',label:'acArmory',use:'acCounter',walk:'acArmWalk'});
export const MILL=Object.freeze({target:'millHopper',panel:'mineralMill',label:'millTitle',use:'millUse',walk:'millWalk'});
export function recyclerRoom(def){return def?.nodes?.['A-02']?'A-02':'B-02';}
export function yardService(room,def) {
  // F0 no ofrece ningún servicio comercial: sus antiguos módulos de taller son áreas
  // blindadas ocupadas por la guarnición. S0 conserva exactamente su catálogo.
  if(def?.fortress)return null;
  if(def && room===recyclerRoom(def))return MILL;
  return room === SHOP.room ? SHOP : room === EVA_LAB.room ? EVA_LAB : room === SHIP_LAB.room ? SHIP_LAB : room===ARMORY.room?ARMORY:null;
}
export function nodeLabel(def, id, i18n) {
  const n = def.nodes[id];
  if (!n) return "?";
  const service = yardService(id,def);
  if (service) return i18n.t(service.label);
  if(def?.fortress && n.type === "room") return i18n.t("yardRoom") + " F0 · " + n.code;
  return n.type === "room"
    ? i18n.t("yardRoom") + " " + id
    : n.type === "wing"
      ? i18n.t("yardWing") + " " + id
      : i18n.t(n.type === "hub" ? "yardHall" : "yardDock");
}
