/**
 * 1.5.1 · Relaciones: neutral por defecto, amistad bilateral, propuesta que
 * caduca y amistad que persiste. La enemistad NO vive aquí todavía: llega con
 * 1.5.5 —vive en `foe_log.js`—, y esta prueba comprueba que este módulo no la
 * guarda: sólo acepta el reloj del corte que le pasa el puerto.
 */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    R = m["src/game/relation_log.js"],
    F = m["src/game/friend_book.js"];

  const ev = (by, to, act, clock, ask, name) => ({
    type: "voyager.friend.v1",
    v: 1,
    by,
    to,
    act,
    clock,
    ...(ask ? { ask } : {}),
    ...(name ? { name } : {}),
  });
  const ask = (by = "ada", to = "luz", clock = 100, name = "") =>
    ev(by, to, "ask", clock, 0, name);
  const mem = () => {
    const s = new Map();
    return {
      getItem: (k) => (s.has(k) ? s.get(k) : null),
      setItem: (k, v) => s.set(k, v),
      removeItem: (k) => s.delete(k),
      get length() {
        return s.size;
      },
      key: (i) => [...s.keys()][i] ?? null,
    };
  };

  check("1.5.1 · sin eventos no hay relación: neutral es no tener nada", () => {
    A.deepEqual(R.relationOf([], "ada"), { ...R.NEUTRAL });
    A.equal(R.relationOf(null, "ada").friend, false);
    A.equal(R.relationOf([], "ada").why, "neutral");
    // No hay tercera categoría ni estado de enemistad en esta entrega.
    A.equal("foe" in R.relationOf([], "ada"), false);
  });

  check("1.5.1 · una propuesta se ve distinta desde cada lado", () => {
    const e = [ask("ada", "luz", 100, "Ada")];
    A.equal(R.relationOf(e, "ada").offer, "out");
    A.equal(R.relationOf(e, "luz").offer, "in");
    A.equal(R.relationOf(e, "ada").friend, false);
    A.equal(R.relationOf(e, "luz").friend, false);
  });

  check("1.5.1 · la amistad necesita el sí del otro, y vale en los dos sentidos", () => {
    const p = ask("ada", "luz", 100),
      y = ev("luz", "ada", "yes", 102, 100);
    A.equal(R.relationOf([p, y], "ada").friend, true);
    A.equal(R.relationOf([y, p], "luz").friend, true);
    // Un sí sin propuesta no crea nada, y una propuesta a medias tampoco.
    A.equal(R.relationOf([y], "ada").friend, false);
    A.equal(R.relationOf([p], "ada").friend, false);
  });

  check("1.5.1 · responder antes de que exista la propuesta no cuenta", () => {
    const p = ask("ada", "luz", 100),
      early = ev("luz", "ada", "yes", 99, 100);
    A.equal(R.relationOf([p, early], "ada").friend, false);
  });

  check("1.5.1 · rechazar deja neutral, sin tercera categoría", () => {
    const p = ask("ada", "luz", 100),
      no = ev("luz", "ada", "no", 105, 100);
    const rel = R.relationOf([p, no], "ada");
    A.equal(rel.friend, false);
    A.equal(rel.offer, "");
    A.equal(rel.why, "neutral");
  });

  check("1.5.1 · la propuesta caduca a los 7 días; la amistad no", () => {
    const p = ask("ada", "luz", 100),
      y = ev("luz", "ada", "yes", 102, 100),
      week = R.OFFER_MS + 1;
    A.equal(R.relationOf([p], "ada", 100 + week).why, "expired");
    A.equal(R.relationOf([p], "ada", 100 + week).offer, "");
    A.equal(R.relationOf([p, y], "ada", 100 + week).friend, true);
    // Sin reloj de juego (0) nada caduca: no se inventa una hora.
    A.equal(R.relationOf([p], "ada", 0).offer, "out");
  });

  check("1.5.1 · una amistad hecha persiste aunque lleguen ecos viejos", () => {
    const p = ask("ada", "luz", 100),
      y = ev("luz", "ada", "yes", 102, 100),
      later = ev("ada", "luz", "ask", 300, 0);
    // Una propuesta nueva de Ada no rompe lo que ya está aceptado.
    A.equal(R.relationOf([p, y, later], "ada").friend, true);
    // Y el mismo evento repetido no cambia el resultado.
    A.equal(R.relationOf([p, y, y, p], "luz").friend, true);
  });

  check("1.5.1 · la amistad no se retira en solitario", () => {
    const p = ask("ada", "luz", 100),
      y = ev("luz", "ada", "yes", 102, 100),
      cancel = ev("ada", "luz", "cancel", 400, 100);
    A.equal(R.relationOf([p, y, cancel], "luz").friend, true);
    // 1.5.5 · con un amigo el menú ofrece declarar enemistad, que es lo único
    // que se puede hacer; la amistad no se retira en solitario.
    A.deepEqual(
      R.relationActions(R.relationOf([p, y], "luz")).map((a) => a.act),
      ["declareFoe"],
    );
    // Y si ya son enemigos, el puerto no ofrece declarar: sólo la paz.
    A.deepEqual(
      R.relationActions({ friend: false, offer: "" }, null, { foe: true }).map((a) => a.act),
      [],
    );
  });

  check("1.5.1 · eventos con basura o de terceros no entran", () => {
    A.equal(R.relationEvent(ask("ada", "ada", 100)), null, "uno no es amigo de sí mismo");
    A.equal(R.relationEvent({ ...ask(), act: "maybe" }), null);
    A.equal(R.relationEvent({ ...ask(), clock: 0 }), null);
    A.equal(R.relationEvent({ ...ask(), by: "<b>" }), null);
    A.equal(R.relationEvent(ev("ada", "luz", "yes", 5)), null, "un sí necesita propuesta");
    A.equal(R.relationEvent({ ...ask(), type: "otro" }), null);
    // Un tercero no se cuela en la relación de la pareja.
    A.equal(R.relationOf([ask("x", "y", 10), ask("ada", "luz", 100)], "ada").why, "offer-out");
  });

  check("1.5.1 · el nombre se recorta y nunca se toma del otro", () => {
    A.equal(R.relationEvent({ ...ask(), name: "  Ada\u202e  " }).name, "Ada");
    A.equal("name" in R.relationEvent(ask()), false);
    A.equal(R.cleanName("x".repeat(200)).length, 36);
    A.equal(R.cleanName("  Luz  "), "Luz");
  });

  check("1.5.1 · el menú sólo ofrece lo que cambia algo", () => {
    const acts = (rel, opts) => R.relationActions(rel, null, opts).map((a) => a.act);
    // 1.5.5 · declarar enemistad se ofrece siempre: es unilateral.
    A.deepEqual(acts(R.NEUTRAL), ["askFriend", "declareFoe"]);
    A.deepEqual(acts({ friend: false, offer: "out" }), ["cancelFriend", "declareFoe"]);
    A.deepEqual(acts({ friend: false, offer: "in" }), [
      "acceptFriend",
      "declineFriend",
      "declareFoe",
    ]);
    // 1.5.5 · con amistad hecha lo único que queda es declarar enemistad.
    A.deepEqual(acts({ friend: true, offer: "" }), ["declareFoe"]);
    // Pero si ya son enemigos, ese botón no se ofrece: el puerto lo apaga.
    A.deepEqual(acts({ friend: false, offer: "" }, { foe: true }), []);
    const es = R.relationLabel(R.NEUTRAL, { language: "es" }),
      en = R.relationLabel(R.NEUTRAL, { language: "en" });
    A.equal(es, "Neutral");
    A.equal(en, "Neutral");
    A.match(R.relationLabel({ friend: true }, { language: "es" }), /Amigos/);
    A.match(R.relationLabel({ offer: "in" }, { language: "es" }), /Pide amistad/);
    A.match(R.relationLabel({ offer: "out" }, { language: "en" }), /request sent/i);
    A.equal(R.pairKey("a", "b"), R.pairKey("b", "a"));
  });

  check("1.5.1 · el anuncio del grupo dice el hecho con los dos nombres", () => {
    const es = { language: "es" },
      en = { language: "en" };
    A.match(R.relationNews(ask("ada", "luz", 1, "Ada"), "Luz", es), /Ada propone amistad a Luz/);
    A.match(R.relationNews(ev("luz", "ada", "yes", 2, 1, "Luz"), "Ada", es), /Luz y Ada ahora son amigos/);
    A.match(R.relationNews(ev("luz", "ada", "no", 2, 1, "Luz"), "Ada", es), /rechazado/);
    A.match(R.relationNews(ev("ada", "luz", "cancel", 3, 1, "Ada"), "Luz", en), /withdrew/i);
    // Sin nombre no se inventa: dice «Un piloto».
    A.match(R.relationNews(ask("ada", "luz", 1), "", es), /Un piloto/);
  });

  check("1.5.1 · el libro guarda, deduce y no confunde repetidos", () => {
    const store = mem(),
      ada = new F.FriendBook("ada").attach(store),
      luz = new F.FriendBook("luz").attach(store);
    const p = ask("ada", "luz", 100, "Ada"),
      y = ev("luz", "ada", "yes", 102, 100, "Luz");
    A.equal(ada.put(p), true);
    A.equal(ada.put(p), false, "el eco repetido no cuenta dos veces");
    A.equal(luz.put(p), true, "el otro sí lo recibe");
    A.equal(ada.of("luz").offer, "out");
    A.equal(luz.of("ada").offer, "in");
    ada.put(y);
    luz.put(y);
    A.equal(ada.of("luz").friend, true);
    A.equal(luz.of("ada").friend, true);
    A.equal(ada.friends().get("luz"), "Luz");
    A.equal(luz.friends().get("ada"), "Ada");
    // Se relee del almacén sin perder la amistad.
    const again = new F.FriendBook("ada").attach(store);
    A.equal(again.of("luz").friend, true);
    // Un evento de terceros no entra en el libro.
    A.equal(ada.put(ask("x", "y", 9)), false);
    // Y un libro vacío no inventa amigos.
    A.equal(new F.FriendBook("ada").attach(mem()).friends().size, 0);
  });

  check("1.5.1 · el libro devuelve el anuncio con el nombre que consta", () => {
    const store = mem(),
      b = new F.FriendBook("ada").attach(store);
    b.put(ask("ada", "luz", 100, "Ada"));
    b.put(ev("luz", "ada", "yes", 102, 100, "Luz"));
    const msg = F.relationMessage(ev("luz", "ada", "yes", 102, 100, "Luz"), b, {
      language: "es",
    });
    A.match(msg, /Luz y Ada ahora son amigos/);
  });
};
