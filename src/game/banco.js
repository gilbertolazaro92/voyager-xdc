/**
 * 1.6.6 · Menú de pruebas del banco de trabajo.
 *
 * Se abre **manteniendo pulsado el logotipo del menú principal cinco segundos**
 * y sirve para una sola cosa: llegar deprisa a lo que hay que probar. No es una
 * opción de juego y no aparece en ningún sitio si no se busca.
 *
 * Decisión de diseño (cerrada con el autor): lo que se activa aquí **sólo cuenta
 * para la expedición que se empiece o se cargue después**; nunca toca una partida
 * que ya esté en marcha. Así se puede probar sin miedo y ninguna partida jugada
 * cambia por haber abierto este panel.
 *
 * Qué se puede hacer:
 *  - Cada mejora del EVA, por separado y a su nivel máximo: salud, escudo,
 *    caminar, jet, tanque y cargador de la herramienta, más los tres filtros.
 *  - Alcaudón: módulo instalado, blindaje, escudo, láser y misiles llenos.
 *  - Munición: cargador del EVA, munición del Alcaudón y combustible de Alondra.
 *
 * Todo lo marcado se guarda aparte (`voyager.banco.v1`), no dentro de una
 * partida, y se consume al entrar: la marca se apaga sola cuando la expedición
 * ya lo tiene aplicado.
 */
import { drawText } from "./assets.js";
import { U, block, plate, actionKey } from "./panel_ink.js";
import { BRANCHES, BRANCH_NAMES, CHARGER_STEP, SHOT_LIMIT, maxUpgradeLevel, workshopRecord, shotLimit as shotLimitOf } from "./eva_upgrades.js";
import { LINERS, CHANNELS } from "./env_gear.js";
import { AC } from "./alcaudon_model.js";

const KEY = "voyager.banco.v1";
/** Dónde empiezan los dos botones del pie dentro de la lista de rectángulos. */
let FOOT_AT = 0;
/** ¿La fila `i` es un interruptor o uno de los dos botones del pie? */
export function bancoRowKind(i) {
  if(i<SWITCHES.length)return "switch";
  return ["done","clear","fortress"][i-(FOOT_AT||SWITCHES.length)]||null;
}
/** Fila del primer botón del pie, para el título y las pruebas. */
export function bancoFootAt() {
  return FOOT_AT || SWITCHES.length;
}
const CREDITS = 5000;

/** Interruptores del panel. `id` es el que se guarda; el resto es la etiqueta. */
export const SWITCHES = Object.freeze([
  ...BRANCHES.map((id, i) => ({ id: "eva:" + id, group: "eva", slot: i })),
  ...CHANNELS.map((id) => ({ id: "env:" + id, group: "env" })),
  { id: "ac", group: "gun" },
  { id: "ammo", group: "gun" },
  { id: "credits", group: "gun" },
]);

const GROUP_LABEL = {
  eva: { es: "TRAJE EVA-01", en: "EVA-01 SUIT" },
  env: { es: "FILTROS DEL TRAJE", en: "SUIT FILTERS" },
  gun: { es: "ALCAUDÓN Y MUNICIÓN", en: "SHRIKE AND AMMO" },
};

function store() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

/** Lo que está marcado. Siempre devuelve un objeto, aunque no haya almacén. */
export function bancoFlags() {
  const out = {};
  for (const s of SWITCHES) out[s.id] = false;
  try {
    const raw = store()?.getItem(KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved === "object")
      for (const s of SWITCHES) out[s.id] = saved[s.id] === true;
  } catch {}
  return out;
}

function saveFlags(flags) {
  try {
    store()?.setItem(KEY, JSON.stringify(flags));
    return true;
  } catch {
    return false;
  }
}

export function toggleBanco(id) {
  const flags = bancoFlags();
  if (!(id in flags)) return flags;
  flags[id] = !flags[id];
  saveFlags(flags);
  return flags;
}

export function clearBanco() {
  const flags = {};
  for (const s of SWITCHES) flags[s.id] = false;
  saveFlags(flags);
  return flags;
}

export function anyFlag(flags = bancoFlags()) {
  return SWITCHES.some((s) => flags[s.id]);
}

/** Carga completa y temporal para el escenario de combate rápido en F0. */
export function fortressTestFlags() {
  const flags=Object.fromEntries(SWITCHES.map(s=>[s.id,false]));
  for(const id of BRANCHES)flags["eva:"+id]=true;
  for(const id of CHANNELS)flags["env:"+id]=true;
  flags.ac=flags.ammo=flags.credits=true;
  return flags;
}

/**
 * Aplica lo marcado a una expedición **recién creada o recién cargada**.
 *
 * Devuelve la lista de lo aplicado, que el llamador usa para el aviso. No se
 * llama nunca sobre una partida en marcha: el menú de pruebas no cambia una
 * expedición que el jugador ya está jugando.
 */
export function applyBanco(s, flags = bancoFlags()) {
  if (!s) return [];
  if (!anyFlag(flags)) return [];
  const done = [];
  const work = workshopRecord(s.workshop);
  for (const id of BRANCHES) {
    if (!flags["eva:" + id]) continue;
    if (work.levels[id] < maxUpgradeLevel(id)) {
      work.levels[id] = maxUpgradeLevel(id);
      done.push(id);
    }
  }
  for (const id of CHANNELS) if (flags["env:" + id] && !work.env[id]) {
    work.env[id] = true;
    done.push("env:" + id);
  }
  s.workshop = work;
  if (done.length) done.push("credits");
  if (flags.credits) {
    if (s.workshop.credits < CREDITS) s.workshop.credits = CREDITS;
  }
  if (flags.ac) {
    // El módulo del Alcaudón es equipo, no un nivel: se instala como si se
    // hubiera montado en cabina, con su dotación de estreno.
    const a = s.alcaudon;
    if (a && !a.installed) {
      Object.assign(a, { issued: true, installed: true, hull: AC.hull, shield: AC.shield, laser: AC.laser, missiles: AC.missiles });
      done.push("ac");
    }
  }
  if (flags.ammo) {
    const a = s.alcaudon;
    if (a?.installed) {
      a.laser = AC.laser;
      a.missiles = AC.missiles;
      a.hull = AC.hull;
      a.shield = AC.shield;
    }
    if (s.ship && Number.isFinite(s.ship.fuel)) s.ship.fuel = Math.max(s.ship.fuel, 100);
    // El cargador se mide por calor: lleno es `heat` a cero y sin bloqueo.
    if (s.sia && typeof s.sia.fit === "function") {
      // El techo de disparos es el que da el cargador que haya montado: el
      // interruptor del cargador es el que sube niveles, no la munición.
      s.sia.fit(workshopRecord(s.workshop) ? shotLimitOf(s.workshop.levels) : SHOT_LIMIT);
      s.sia.heat = 0;
      s.sia.lock = 0;
    }
    done.push("ammo");
  }
  return done;
}

/** Texto de una línea para el aviso de arranque. */
export function bancoNotice(done, i18n) {
  if (!done || !done.length) return "";
  const en = i18n?.language === "en";
  const names = [];
  for (const id of done) {
    if (id.startsWith("eva:")) names.push(i18n.t(BRANCH_NAMES[BRANCHES.indexOf(id.slice(4))]));
    else if (id === "credits") names.push(en ? "credits" : "créditos");
    else if (id === "ac") names.push("AC-01");
    else if (id === "ammo") names.push(en ? "ammo" : "munición");
    else if (id.startsWith("env:")) names.push(en ? "filters" : "filtros");
  }
  const uniq = [...new Set(names)];
  return (en ? "Bench: " : "Banco: ") + uniq.join(" · ");
}

/**
 * Panel. Se dibuja encima del menú, ocupa la columna de la consola y devuelve
 * los rectángulos para que el título reparta los clics.
 */
export function renderBanco(c, w, h, flags, index, i18n) {
  // Índice de los dos pies, que el título necesita para saber qué pulsó.
  FOOT_AT = SWITCHES.length;
  const es = (i18n?.language || "es") !== "en",
    T = (a, b) => (es ? a : b);
  block(c, 0, 0, w, h, "rgba(8,16,22,.86)");
  const rows = [];
  const groups = ["eva", "env", "gun"];
  const W = Math.min(w - 12, 268),
    headH = 15,
    gap = 3,
    footH = 20,
    // Las filas se reparten el alto disponible: en una pantalla baja se aprietan
    // hasta el mínimo legible en vez de dejar interruptores fuera del panel.
    rowH = Math.max(10, Math.min(15,
      Math.floor((h - 12 - headH * groups.length - gap * groups.length - footH - 34) / SWITCHES.length)));
  let bodyH = 0;
  for (const g of groups) bodyH += headH + SWITCHES.filter((s) => s.group === g).length * rowH + gap;
    // El pie necesita su renglón de aviso y los dos botones: si el panel crece
    // con el cuerpo, siempre caben las filas. En una pantalla muy baja se
    // recorta el cuerpo antes que el pie.
    // El pie ocupa dos renglones de aviso y la fila de botones.
    noteH = 22,
    need = bodyH + footH + noteH + 18,
    H = Math.max(96, Math.min(h - 8, need)),
    x = (w - W) >> 1,
    y = (h - H) >> 1,
    footY = y + H - footH - 4,
    // El cuerpo se dibuja en orden y el pie va al final: si el alto se acaba,
    // las filas que no caben no cuentan como teclas. Un rectángulo del pie
    // encima de una fila apagada sería un clic con dos destinos.
    bodyBottom = footY - noteH - 6;
  plate(c, { x, y, w: W, h: H }, U.case, U.shade);
  block(c, x + 3, y + 3, W - 6, 15, U.well);
  block(c, x + 3, y + 3, 3, 15, U.rust);
  drawText(c, "BANCO DE PRUEBAS", x + 11, y + 7, U.sun);
  drawText(c, String(globalThis.VOYAGER_VERSION || "DEV"), x + W - 9, y + 7, U.dim, 1, "right");
  let cy = y + 23;
  for (const g of groups) {
    drawText(c, GROUP_LABEL[g][es ? "es" : "en"], x + 8, cy + 2, U.warm);
    cy += headH - 3;
    for (const sw of SWITCHES.filter((s) => s.group === g)) {
      if (cy + rowH - 2 > bodyBottom) {
        cy += rowH;
        continue;
      }
      const r = { x: x + 6, y: cy, w: W - 12, h: rowH - 2, actionIndex: SWITCHES.indexOf(sw) };
      const on = !!flags[sw.id];
      actionKey(c, r, { id: on ? "selectOn" : "selectOff", label: label(sw, i18n), off: false }, rows.length === index, false);
      rows.push(r);
      cy += rowH;
    }
    cy += gap;
  }
  const foot = [
    { id: "done", label: T("Listo", "Done") },
    { id: "clear", label: T("Quitar todo", "Clear all") },
    { id: "fortress", label: T("Nueva F0", "New F0") },
  ];
  const fw = Math.floor((W - 24) / 3);
  foot.forEach((b, i) => {
    const focusIndex = rows.length;
    const r = { x: x + 6 + i * (fw + 6), y: footY, w: fw, h: footH - 4,
      actionIndex: SWITCHES.length + i };
    actionKey(c, r, b, focusIndex === index);
    rows.push(r);
  });
  // Dos renglones cortos antes del pie: una línea larga se salía del panel.
  drawText(c, T("Mejoras: próximo inicio o carga.", "Upgrades: next start or load."),
    x + W / 2, footY - noteH + 2, U.dim, 1, "center");
  drawText(c, T("«Nueva F0» entra en el muelle D0.", "“New F0” starts at dock D0."),
    x + W / 2, footY - noteH + 12, U.dim, 1, "center");
  return rows;
}

function label(sw, i18n) {
  const es = (i18n?.language || "es") !== "en";
  if (sw.group === "eva") {
    const id = sw.id.slice(4),
      name = i18n.t(BRANCH_NAMES[BRANCHES.indexOf(id)]),
      max = maxUpgradeLevel(id),
      top = id === "mine" ? "×1.50" : id === "charger" ? SHOT_LIMIT + CHARGER_STEP * max + (es ? " disparos" : " shots") : "100%";
    return name + " · LV " + max + " · " + top;
  }
  if (sw.group === "env") return i18n.t(LINERS[sw.id.slice(4)].title);
  if (sw.id === "ac") return es ? "Módulo Alcaudón instalado" : "Shrike module fitted";
  if (sw.id === "ammo") return es ? "Munición y combustible llenos" : "Ammo and fuel full";
  if (sw.id === "credits") return es ? "Créditos de taller" : "Workshop credits";
  return es ? "Créditos de taller" : "Workshop credits";
}

export function bancoLabel(flags, i18n, ids) {
  const es = (i18n?.language || "es") !== "en";
  const n = SWITCHES.filter((s) => flags[s.id] && (ids ? ids.includes(s.group) : true)).length;
  return n ? String(n) : (es ? "no" : "off");
}
