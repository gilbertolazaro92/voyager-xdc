/** 1.6.4 · Superficie fortaleza: cinco veces los enemigos y más mazmorras.
 *
 * La superficie de siempre no cambia de forma: el mismo relieve, las mismas patrullas, el
 * mismo reparto de peligro. Lo que cambia es **cuántos hay** en el suelo de un mundo
 * fortaleza, por dos vías separadas y deterministas, sin azar por paso:
 *
 *  - **Cupo ×5 por zona** (`FORT_MULT`). Cada zona poblada —galería y superficie— lleva
 *    cinco veces su cupo normal, con un tope de diseño (`FORT_CAP`) para que la cuenta no
 *    crezca sin freno. Además, toda fortaleza recibe un mínimo de guardia exterior aunque
 *    su peligro natural sea cero; la semilla del cuerpo sigue mandando.
 *  - **Más mazmorras** (`FORT_SITES`). El presupuesto de emplazamientos del cuerpo crece,
 *    así que el suelo fortaleza esconde más laboratorios, cúpulas y ruinas que ningún otro.
 *
 * Sin memoria: lo abatido en superficie **no se apunta**. La fortaleza vuelve a estar
 * guarnecida cada vez que se aterriza, igual que una patrulla de siempre. Lo que no se
 * repite es lo que ya se guardaba antes de esta entrega: las fases del bloqueo y las salas
 * de la estación.
 *
 * Nada de aquí toca un mundo que no sea fortaleza: fuera de ella devuelve los cupos de
 * siempre, byte a byte.
 */

/** Multiplicador de guarnición de un mundo fortaleza. */
export const FORT_MULT = 5;

/** Tope de diseño por zona: cinco veces el cupo normal sin desbordar el suelo. */
export const FORT_CAP = Object.freeze({ cave: 15, surface: 15 });

/** Mazmorras extra del cuerpo fortaleza, sobre el presupuesto normal. */
export const FORT_SITES = 2;

const isFortress = (b) => !!(b && b.fortress);

/**
 * Cupo de una zona para un cuerpo.
 *
 * Fuera de la fortaleza devuelve `base` intacto, sin consultar topes ni semilla. Dentro,
 * multiplica por cinco y recorta al tope de la zona. El resultado es el mismo en cada
 * visita y no depende de lo derribado: la guarnición de superficie se regenera.
 */
export function fortQuota(body, zone, base) {
  const n = Number.isFinite(base) ? Math.max(0, Math.trunc(base)) : 0;
  if (!isFortress(body)) return n;
  const cap = FORT_CAP[zone],
    top = Number.isFinite(cap) ? cap : n * FORT_MULT;
  return Math.min(top, n * FORT_MULT);
}

/** Presupuesto de emplazamientos de un cuerpo: los de siempre, más los de la fortaleza. */
export function fortSiteBudget(body, base) {
  const n = Number.isFinite(base) ? Math.max(0, Math.trunc(base)) : 0;
  return isFortress(body) ? n + FORT_SITES : n;
}

/** Renglón de ficha del mundo: qué guarnición pisa. No revela botín ni el reparto exacto. */
export function fortGroundLine(body, en = false) {
  if (!isFortress(body)) return "";
  return en
    ? "Surface under siege: five times the sentries."
    : "Superficie en pie de guerra: cinco veces los centinelas.";
}
