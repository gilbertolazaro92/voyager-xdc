/** Un código sólo ubica una estrella: nunca contiene ranuras, equipo ni autorizaciones de salto. */
import { makeGalaxy, bearing } from "./galaxy.js";
export function parseBearing(text) {
  const k =
    typeof text === "string" &&
    /^V1-([0-9A-Z]{1,7})-(G[0-9]{2})$/.exec(text.trim().toUpperCase());
  if (!k) return null;
  const seed = parseInt(k[1], 36),
    i = Number(k[2].slice(1));
  if (seed > 0xffffffff || seed.toString(36).toUpperCase() !== k[1] || i > 31)
    return null;
  return { seed, id: k[2] };
}
// Camino de menor consumo; en empate menos escalas. Sólo consejo: no mueve la nave ni pulsa controles por el piloto.
import { fare } from "./galaxy.js";
export function firstLeg(atlas, from, to) {
  if (!from || !to || from === to) return null;
  const n = atlas.stars.length,
    price = Array(n).fill(Infinity),
    used = Array(n).fill(false),
    first = Array(n).fill(null);
  price[from.i] = 0;
  for (let t = 0; t < n; t++) {
    let u = -1;
    for (let i = 0; i < n; i++)
      if (!used[i] && (u < 0 || price[i] < price[u])) u = i;
    if (u < 0 || !Number.isFinite(price[u])) break;
    if (u === to.i) return first[u];
    used[u] = true;
    for (const v of atlas.stars) {
      if (used[v.i]) continue;
      const cost = fare(atlas.stars[u], v);
      if (!cost) continue;
      const sum = price[u] + cost * 100 + 1;
      if (sum < price[v.i]) {
        price[v.i] = sum;
        first[v.i] = first[u] || v;
      }
    }
  }
  return null;
}
export function nextPort(atlas, from, selected) {
  const dd = (s) => (s.x - from.x) ** 2 + (s.y - from.y) ** 2;
  const ps = atlas.stars
    .filter((s) => s.port)
    .sort((a, b) => (a === from) - (b === from) || dd(a) - dd(b) || a.i - b.i);
  return ps[(ps.indexOf(selected) + 1) % ps.length];
}
export function codePanel(g, star = null) {
  const d = globalThis.document?.getElementById?.("bearingDialog");
  if (!d || g.bearingPanel) return false;
  const T = (a, b) => (g.i18n.language === "en" ? b : a),
    el = (id) => d.querySelector("#" + id),
    val = el("bearingValue"),
    note = el("bearingNotice"),
    ok = el("bearingOK"),
    send = el("bearingSend"),
    back = el("bearingBack"),
    code = star ? bearing(g.play.atlas, star) : "";
  el("bearingTitle").textContent = T("Código de rumbo", "Bearing code");
  val.readOnly = !!star;
  val.value = code;
  val.setAttribute("aria-label", T("Código de la estrella", "Star code"));
  val.placeholder = "V1-21I3V9-G01";
  note.textContent = star
    ? T(
        "Comparte sólo coordenadas. No se envía la partida.",
        "Share coordinates only, never a save.",
      )
    : T(
        "Empiezas en Sol con el destino marcado, sin copiar equipo ni sustituir ranuras.",
        "Start at Sol with the destination marked. No gear or save slots are copied.",
      );
  ok.textContent = star
    ? T("Copiar", "Copy")
    : T("Iniciar expedición", "Start expedition");
  send.hidden = !star || typeof globalThis.webxdc?.sendToChat !== "function";
  send.textContent = T("Enviar al chat", "Send to chat");
  back.textContent = T("Volver", "Back");
  const close = () => {
    if (d.open && typeof d.close === "function") d.close();
    else d.removeAttribute("open");
    g.bearingPanel = null;
    g.input.endStep();
    g.canvas.focus({ preventScroll: true });
  };
  const commit = async () => {
    if (star) {
      try {
        if (!navigator.clipboard?.writeText) throw Error();
        await navigator.clipboard.writeText(code);
        note.textContent = T("Código copiado.", "Code copied.");
      } catch {
        val.focus();
        val.select();
        note.textContent = T(
          "Seleccionado. Usa Copiar en tu dispositivo.",
          "Selected. Use Copy on your device.",
        );
      }
      return;
    }
    const b = parseBearing(val.value);
    if (!b) {
      note.textContent = T(
        "Código no válido. Ejemplo: V1-21I3V9-G01",
        "Invalid code. Example: V1-21I3V9-G01",
      );
      val.focus();
      return;
    }
    close();
    g.state.seed = b.seed;
    g.state.planetType = "normal";
    g.enterExpedition(null);
    g.play.navMark = b.id;
    g.play.hud.toast(
      T("Rumbo marcado: ", "Bearing marked: ") +
        makeGalaxy(b.seed).byId[b.id].name,
      "#8be1ce",
      4,
    );
  };
  back.onclick = close;
  ok.onclick = commit;
  send.onclick = async () => {
    try {
      await globalThis.webxdc.sendToChat({ text: code });
    } catch {
      note.textContent = T(
        "No enviado. Puedes copiar el código.",
        "Not sent. You can copy the code.",
      );
    }
  };
  d.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  d.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Enter" && e.target === val) {
      e.preventDefault();
      if (!e.repeat) commit();
    }
  };
  d.onkeyup = (e) => e.stopPropagation();
  g.bearingPanel = { close, commit };
  if (typeof d.showModal === "function") d.showModal();
  else d.setAttribute("open", "");
  if (star) {
    ok.focus();
  } else val.focus();
  return true;
}
