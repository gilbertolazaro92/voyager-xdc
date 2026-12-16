/** Caja jugable en píxeles CSS del documento del webxdc, no de la pantalla física. */
export function visibleStageBox(stage, win = globalThis) {
  const r = stage?.getBoundingClientRect?.();
  if (!r || !(r.width >= 40 && r.height >= 40)) return null;
  const left = r.left || 0, top = r.top || 0;
  let x = left, y = top, right = left + r.width, bottom = top + r.height;
  const valid = (w, h) => Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0;
  const cut = (l, t, w, h) => {
    x = Math.max(x, l); y = Math.max(y, t);
    right = Math.min(right, l + w); bottom = Math.min(bottom, t + h);
  };
  const root = win.document?.documentElement;
  const hasRoot = valid(root?.clientWidth, root?.clientHeight);
  const lw = hasRoot ? root.clientWidth : win.innerWidth;
  const lh = hasRoot ? root.clientHeight : win.innerHeight;
  const hasLayout = valid(lw, lh);
  if (hasLayout) cut(0, 0, lw, lh);

  const vv = win.visualViewport;
  if (vv && valid(vv.width, vv.height)) {
    // Al girar, WebKit puede notificar temporalmente el visualViewport anterior.
    // Sólo se descarta una muestra cruzada, sin zoom, cuando el marco CSS y el
    // layout ya concuerdan: la ventana vieja rebasa un eje y acorta el otro.
    // Una barra de aplicación o el teclado que sólo reduzcan el alto sí cuentan.
    const crossed = hasLayout && (lw > lh) === (r.width > r.height)
      && (lw > lh) !== (vv.width > vv.height) && Math.abs((vv.scale || 1) - 1) < 0.01
      && ((vv.width > lw + 2 && vv.height < lh - 2) || (vv.height > lh + 2 && vv.width < lw - 2));
    if (!crossed) {
      // getBoundingClientRect usa coordenadas de cliente, no de página.
      const vx = vv.offsetLeft ?? ((vv.pageLeft || 0) - (win.scrollX || 0));
      const vy = vv.offsetTop ?? ((vv.pageTop || 0) - (win.scrollY || 0));
      cut(vx, vy, vv.width, vv.height);
    }
  }
  const w = right - x;
  let h = bottom - y;
  if (w < 40 || h < 40) return null; // marco plegado o entre dos layouts: conservar la última medida

  // Sólo el caso legado de un documento desbordado: una altura mayor incluso
  // que el lado LARGO de la pantalla y una anchura mayor que su lado corto.
  // No se deduce NUNCA el ancho jugable ni la orientación a partir de screen.
  const s = win.screen;
  if (s && s.width > s.height && s.height > 0 && w > s.height && w <= s.width + 2 &&
      h > Math.max(s.width, s.height) + 2 && h > w * 1.3 && (!vv?.scale || vv.scale === 1)) {
    h = Math.min(h, s.height);
  }
  return { w: Math.round(w), h: Math.round(h), left: Math.round(x - left), top: Math.round(y - top) };
}
