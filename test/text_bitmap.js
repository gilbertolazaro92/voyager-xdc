const A = require('node:assert/strict');

module.exports = ({m, check}) => {
  const {drawText, drawTextShadow, getAssets, installAssets} = m['src/game/assets.js'];
  const MARKS = {
    '\u0301': [[1, 0], [2, -1]],
    '\u0300': [[2, -1], [1, 0]],
    '\u0308': [[1, 0], [3, 0]],
    '\u0303': [[1, 0], [2, 0], [3, -1]],
  };
  const width = (str, scale) => !str.length ? 0 : str.length * 6 * scale - scale;

  // Referencia deliberadamente independiente: reproduce la implementación anterior.
  function reference(ctx, str, x, y, color = '#ffffff', scale = 1, align = 'left') {
    const text = String(str), font = getAssets().font;
    let ox = x;
    if (align === 'center') ox = Math.round(x - width(text, scale) / 2);
    else if (align === 'right') ox = Math.round(x - width(text, scale));
    ox = Math.round(ox); y = Math.round(y);
    ctx.fillStyle = color;
    for (const raw of text) {
      const parts = raw.normalize ? raw.normalize('NFD') : raw;
      const base = (parts[0] || ' ').toUpperCase(), glyph = font[base];
      if (glyph) for (let r = 0; r < glyph.length; r++) {
        const row = glyph[r];
        for (let c = 0; c < row.length; c++)
          if (row[c] === '#') ctx.fillRect(ox + c * scale, y + r * scale, scale, scale);
      }
      for (let i = 1; i < parts.length; i++) {
        const marks = MARKS[parts[i]];
        if (!marks) continue;
        for (const [mx, my] of marks) ctx.fillRect(ox + mx * scale, y + my * scale, scale, scale);
      }
      ox += 6 * scale;
    }
  }

  function context(transform, extra = {}) {
    const ctx = {
      ops: [], fillStyle: '#000000', globalAlpha: 1,
      globalCompositeOperation: 'source-over', filter: 'none',
      shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
      shadowColor: 'rgba(0, 0, 0, 0)',
      fillRect(x, y, w, h) {
        this.ops.push([x, y, w, h, this.fillStyle, this.globalAlpha, this.globalCompositeOperation]);
      },
      ...extra,
    };
    if (transform) ctx.getTransform = () => transform;
    return ctx;
  }

  // En el camino rápido todas las aristas son enteras. Comparamos los eventos
  // de pintura de cada píxel, incluido el orden de acentos solapados.
  function events(ctx, m) {
    const pixels = new Map();
    for (const [x, y, w, h, color, alpha, composite] of ctx.ops) {
      const left = m.a * x + m.e, top = m.d * y + m.f;
      const ww = m.a * w, hh = m.d * h;
      for (let py = top; py < top + hh; py++) for (let px = left; px < left + ww; px++) {
        const key = `${px},${py}`;
        if (!pixels.has(key)) pixels.set(key, []);
        pixels.get(key).push([color, alpha, composite]);
      }
    }
    return [...pixels.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }

  const ID = {a: 1, b: 0, c: 0, d: 1, e: 0, f: 0};
  const strings = ['ABCÁÉÍÓÚÜÑ', 'A\u0301E\u0300I\u0308O\u0303', '😀𐐷 A', ''];

  check('texto: trazos rápidos conservan cobertura, alpha, acentos y alineación', () => {
    for (const transform of [ID, {a: 4, b: 0, c: 0, d: 4, e: 0, f: 0}, {a: 2, b: 0, c: 0, d: 2, e: 3, f: 5}])
      for (const text of strings) for (const scale of [1, 2]) for (const align of ['left', 'center', 'right']) {
        const expected = context(transform), actual = context(transform);
        expected.globalAlpha = actual.globalAlpha = .55;
        reference(expected, text, 37.2, 11.8, '#7ee7ef', scale, align);
        drawText(actual, text, 37.2, 11.8, '#7ee7ef', scale, align);
        A.deepEqual(events(actual, transform), events(expected, transform), `${text}/${scale}/${align}`);
      }
    const expected = context(ID), actual = context(ID);
    reference(expected, 'ABCÁÉ', 0, 0); drawText(actual, 'ABCÁÉ', 0, 0);
    A.ok(actual.ops.length < expected.ops.length, 'los trazos no redujeron las llamadas');
    const shadowExpected = context(ID), shadowActual = context(ID);
    // La referencia anterior dibuja primero la sombra desplazada.
    reference(shadowExpected, 'Sombra Ágil', 3, 4, '#08060f', 1, 'left');
    reference(shadowExpected, 'Sombra Ágil', 2, 3, '#ffffff', 1, 'left');
    drawTextShadow(shadowActual, 'Sombra Ágil', 2, 3, '#ffffff', 1, 'left', '#08060f');
    A.deepEqual(events(shadowActual, ID), events(shadowExpected, ID));
  });

  check('texto: contextos no seguros conservan exactamente el recorrido anterior', () => {
    const cases = [
      ['sin getTransform', null, {}, 1],
      ['transformación fraccionaria', {a: 1.25, b: 0, c: 0, d: 1.25, e: .25, f: .5}, {}, 1],
      ['rotación', {a: 1, b: .2, c: -.2, d: 1, e: 20, f: 20}, {}, 1],
      ['composición', ID, {globalCompositeOperation: 'lighter'}, 1],
      ['filtro', ID, {filter: 'blur(1px)'}, 1],
      ['sombra', ID, {shadowColor: '#ff0000', shadowBlur: 1, shadowOffsetX: 1}, 1],
      ['escala fraccionaria', ID, {}, 1.5],
      ['escala cero', ID, {}, 0],
      ['escala negativa', ID, {}, -1],
    ];
    for (const [name, transform, extra, scale] of cases) for (const text of strings) {
      const expected = context(transform, extra), actual = context(transform, extra);
      reference(expected, text, 7.2, 9.8, '#ffcf6b', scale, 'right');
      drawText(actual, text, 7.2, 9.8, '#ffcf6b', scale, 'right');
      A.deepEqual(actual.ops, expected.ops, `${name}/${text}`);
    }
  });

  check('texto: la caché FIFO queda acotada y expulsa sólo el glifo más antiguo', () => {
    const original = getAssets(), changed = {...original, font: {...original.font}};
    const normalize = String.prototype.normalize;
    let misses = 0;
    String.prototype.normalize = function (...args) {misses++; return normalize.apply(this, args);};
    try {
      installAssets(changed);
      const chars = Array.from({length: 257}, (_, i) => String.fromCodePoint(0xe000 + i));
      for (let i = 0; i < 256; i++) drawText(context(null), chars[i], 0, 0);
      A.equal(misses, 256);
      drawText(context(null), chars[0], 0, 0);
      A.equal(misses, 256, 'un glifo todavía cacheado no debe normalizarse otra vez');
      drawText(context(null), chars[256], 0, 0);
      A.equal(misses, 257);
      drawText(context(null), chars[1], 0, 0);
      A.equal(misses, 257, 'al superar 256 entradas sólo se expulsa la más antigua');
      drawText(context(null), chars[0], 0, 0);
      A.equal(misses, 258, 'el glifo expulsado debe prepararse otra vez');
      drawText(context(null), chars[2], 0, 0);
      A.equal(misses, 258, 'reinsertar el anterior expulsa sólo al nuevo más antiguo');
    } finally {
      String.prototype.normalize = normalize;
      installAssets(original);
    }
  });

  check('texto: cambiar el objeto de fuente invalida los glifos preparados', () => {
    const original = getAssets();
    const changed = {...original, font: {...original.font, A: Array(7).fill('#####')}};
    try {
      installAssets(changed);
      const c = context(null); drawText(c, 'A', 0, 0);
      A.equal(c.ops.length, 35);
    } finally { installAssets(original); }
    const expected = context(null), actual = context(null);
    reference(expected, 'A', 0, 0); drawText(actual, 'A', 0, 0);
    A.deepEqual(actual.ops, expected.ops);
  });
};
