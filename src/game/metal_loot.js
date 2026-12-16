/** Botín uniforme: no consume una tirada de mundo, de cofre, de corazón ni de navegación. */
export const METALS = Object.freeze(["iron", "copper"]);
export function enemyMetals(kills = 1) {
  return { iron: kills, copper: kills };
}
export function lootText(got, i18n) {
  const names = { scrap: "scrapName", iron: "ironName", copper: "copperName" };
  return ["scrap", ...METALS].filter(id => got[id] > 0)
    .map(id => "+" + got[id] + " " + i18n.t(names[id])).join("  ");
}
