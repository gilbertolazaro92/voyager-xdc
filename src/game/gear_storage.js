/** ¿Quedó la pieza en un cofre personal? Los vestigios y el pecio sólo permiten retiros.
 * Consultar un registro remoto no construye el planeta y nunca usa la foto vieja del cuerpo vivo. */
export function storedPart(s, item) {
  if (s.hab && s.locker?.has(item)) return s.starId + " / " + s.cuerpo.id;
  const fleet=s.game?.crew?.active&&s.game.crew.fleet;
  if(fleet){for(const [id,r] of Object.entries(fleet.receipts)){if(s.hab?.claim===id)continue;const slots=fleet.lockers[id]?.slots;if(Array.isArray(slots)&&slots.some(v=>typeof v==='string'&&v.startsWith(item+':')))return r.star+' / '+r.body;}if(fleet.refunds.some(a=>a.id===item))return s.starId+' / '+s.cuerpo.id;}
  function inLog(star, log) {
    for (const [body, r] of Object.entries(log || {})) {
      if (star === s.starId && body === s.cuerpo?.id) continue;
      if (
        r?.hab &&
        Array.isArray(r.locker?.slots) &&
        r.locker.slots
          .slice(0, 8)
          .some(
            (v) =>
              typeof v === "string" &&
              v.startsWith(item + ":") &&
              Number.parseInt(v.slice(item.length + 1), 10) > 0,
          )
      )
        return star + " / " + body;
    }
    return null;
  }
  const here = inLog(s.starId, s.progreso);
  if (here) return here;
  for (const [star, log] of Object.entries(s.distant || {})) {
    const id = inLog(star, log);
    if (id) return id;
  }
  return null;
}
