/** Orden público y canónico: 0.x.y < pre-1.0 < pre-1.0.x < 1.0.0-alpha.n < 1.0.0.
 * Sin orden alfabético ni conversión a coma flotante. Sólo la base omite el sufijo. */
export function editionKey(s) {
  if (typeof s !== "string" || s.length > 20 || s.trim() !== s) return null;
  const pre = /^pre-1\.0(?:\.([1-9]\d{0,5}))?$/.exec(s);
  if (pre) return [1, 0, 0, 0, Number(pre[1] || 0)];
  const alpha = /^1\.0\.0-alpha\.([1-9]\d{0,5})$/.exec(s);
  if (alpha) return [1, 0, 0, 1, Number(alpha[1])];
  if (!/^(0|[1-9]\d{0,5})(?:\.(0|[1-9]\d{0,5})){2}$/.test(s)) return null;
  return [...s.split(".").map(Number), 2, 0];
}
export function orderEditions(a, b) {
  const x = editionKey(a),
    y = editionKey(b);
  if (!x || !y) return null;
  for (let i = 0; i < x.length; i++)
    if (x[i] !== y[i]) return Math.sign(x[i] - y[i]);
  return 0;
}
