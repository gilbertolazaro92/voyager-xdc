/** Índice de consulta. Lee los modelos que hacen la compra real, sin acceso a ninguna orden
 * de compra/instalación. Una pieza emitida por M-01 no es todavía un sistema operativo. */
import { storedPart } from "./gear_storage.js";
import {
  BRANCHES,
  BRANCH_NAMES,
  PRICES,
  formatUpgradeValue,
  upgradeQuote,
} from "./eva_upgrades.js";
import { LINERS, CHANNELS, FILTER, suitReading } from "./env_gear.js";
import { SHIP_LAB, EVA_LAB, SHOP } from "./yard_plan.js";
import {
  CORE_CR,
  CORE_IO,
  CORE_CAPACITY,
  reserveReading,
} from "./reactor_model.js";
import { AC, AC_ITEM } from "./alcaudon_model.js";
import { EXCHANGE_COST } from "./supply_logic.js";

export function gearRows(s, bank) {
  if (bank === "eva") {
    const meter = suitReading(s);
    return [
      ...BRANCHES.map((id, i) => {
        const { n } = upgradeQuote(s.workshop, id);
        return {
          id,
          title: BRANCH_NAMES[i],
          code: "EVA / 0" + (i + 1),
          kind: "level",
          state: n ? "on" : "off",
          n,
          max: upgradeQuote(s.workshop, id).max,
        };
      }),
      ...CHANNELS.map((id) => ({
        id,
        title: LINERS[id].title,
        code: LINERS[id].code,
        kind: "liner",
        meter: meter[id],
        state: s.workshop.env[id] ? "on" : "off",
      })),
    ];
  }
  if (bank !== "ship") return [];
  return ["core", "shrike"].map((id, i) => {
    const item = i ? AC_ITEM : "reactorCore",
      st = i ? s.alcaudon : s.reactor;
    const locker =
      st.installed || s.inventario.has(item) || s.bodega.has(item)
        ? null
        : storedPart(s, item);
    const signal=s.returns?.rows.find(q=>q.load.some(a=>a?.id===item));
    const state = st.installed
      ? "on"
      : s.inventario.has(item)
        ? "pack"
        : s.bodega.has(item)
          ? "hold"
          : locker
            ? "locker"
            : signal ? 'returnCase' : st.issued
              ? "issued"
              : "off";
    return {
      id,
      item,
      locker:state==='returnCase'?String(signal.id):locker,
      live: st.installed
        ? i
          ? Math.ceil(st.hull) + "/" + AC.hull
          : reserveReading(st).charge + "/" + CORE_CAPACITY
        : null,
      code: i ? "AC-01" : "RI-01",
      kind: "system",
      title: i ? "eqShrike" : "coreName",
      state,
    };
  });
}
export const STATE_KEYS = Object.freeze({
  on: "eqOn",
  off: "eqOff",
  pack: "eqPack",
  hold: "eqHold",
  locker: "eqLocker",
  issued: "eqIssued",returnCase:"eqReturnCase",
});
export function gearGuide(s, row) {
  const t = (k, v) => s.game.i18n.t(k, v),
    { id, kind, state } = row,
    blocks = [];
  const put = (k, v) => blocks.push([t(k), v]);
  const route = () =>
    put(
      "eqWhere",
      t(
        kind === "system"
          ? "eqShipRoute"
          : kind === "liner"
            ? "eqEnvRoute"
            : "eqEvaRoute",
        { room: kind === "system" ? SHIP_LAB.room : EVA_LAB.room },
      ),
    );
  const money = () =>
    put(
      "eqCredits",
      t("eqTrade", {
        room: SHOP.room,
        scrap: EXCHANGE_COST.scrap,
        iron: EXCHANGE_COST.iron,
        copper: EXCHANGE_COST.copper,
        io: EXCHANGE_COST.iolite,
        th: EXCHANGE_COST.termoxita,
        ve: EXCHANGE_COST.vesperita,
      }),
    );
  if (kind === "level") {
    const q = upgradeQuote(s.workshop, id),
      unit = id === "health" || id === "shield" || id === "mine" ? "" : "%";
    put(
      "eqProgress",
      t("eqLv", { n: q.n, max: row.max }) +
        " / " +
        formatUpgradeValue(id, q.from, unit) +
        (q.price != null ? " > " + formatUpgradeValue(id, q.to, unit) : ""),
    );
    if (q.price == null) {
      put("eqFit", t("eqComplete"));
      return blocks;
    }
    route();
    const mineralCost = q.materials
      ? Object.entries(q.materials).map(([item, n]) => n + " " + (item === "copper" ? "Cu" : "Fe")).join(" + ")
      : "";
    put(
      "eqCost",
      t("eqNext", { level: q.n + 1, price: q.price }) +
        (mineralCost ? " + " + mineralCost + "." : " (" + PRICES.join(" / ") + " CR)."),
    );
    put("eqFit", t("eqInstallLevel", { name: t(row.title) }));
    money();
  } else if (kind === "liner") {
    const a = LINERS[id],
      r = row.meter;
    route();
    put("eqCost", t("eqOnce", { price: a.price }));
    put(
      "eqFit",
      t(state === "on" ? "eqPassive" : "eqInstallLiner", {
        name: t(row.title),
      }),
    );
    put("eqRole", t(a.desc));
    put("eqGauge", t("eqSample", { a: r.outside, b: r.inside, p: FILTER }));
    if (state !== "on") money();
  } else {
    route();
    const cost =
      id === "core"
        ? t("eqIOCost", { cr: CORE_CR, io: CORE_IO })
        : t("eqACCost", { cr: AC.credits, fe: AC.iron, cu: AC.copper });
    put("eqCost", cost + (state !== "off" ? " " + t("eqNoPay") : ""));
    if (state === "on") put("eqFit", t("eqUseSystems"));
    else {
      put(
        "eqGet",
        t(
          state === "off"
            ? "eqBuyPart"
            : state === "hold"
              ? "eqFromHold"
              : state === "pack"
                ? "eqFromPack"
                : state === "locker"
                  ? "eqFromLocker"
                  : state === "returnCase" ? "eqFromReturn" : "eqFromStore",
          { name: id === "core" ? row.code : t("eqShrike"), at: row.locker },
        ),
      );
      put("eqFit", t("eqFitPart"));
      if (state === "off") money();
    }
    put("eqRole", t(id === "core" ? "eqCoreRole" : "eqShrikeRole"));
  }
  return blocks;
}
