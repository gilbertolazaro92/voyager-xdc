/**
 * 1.5.2 · Entrega en mano entre aliados: a ≤ 5 bloques, todo o nada y una sola
 * vez. Se prueba la regla pura: distancia, bilateralidad, caducidad, capacidad
 * y que un evento repetido no duplique nada.
 */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    H = m["src/game/hand_trade.js"],
    Inv = m["src/game/inventory.js"],
    TILE = m["src/game/world.js"].TILE;

  const pose = (x, y, body = "P0", star = "G00") => ({ star, body, x, y });
  const offer = (over) => ({
    from: "ada",
    to: "luz",
    kind: "item",
    item: "scrap",
    n: 5,
    clock: 100,
    nonce: "n1",
    ...over,
  });
  const answer = (over) => ({
    from: "luz",
    to: "ada",
    nonce: "n1",
    act: "take",
    clock: 101,
    ...over,
  });

  check("1.5.2 · cinco bloques son cinco bloques, ni uno más", () => {
    A.equal(H.REACH, 5);
    const lejos = H.reachOf(pose(0, 0), pose(5 * TILE, 0));
    A.ok(Math.abs(lejos - 5) < 1e-9, lejos);
    A.equal(H.handReason(lejos), "", "justo a 5 sí llega");
    A.equal(H.handReason(H.reachOf(pose(0, 0), pose(5 * TILE + 1, 0))), "far");
    // En diagonal también cuenta la distancia real, no la suma de ejes.
    A.equal(H.handReason(H.reachOf(pose(0, 0), pose(4 * TILE, 4 * TILE))), "far");
  });

  check("1.5.2 · sin mismo cuerpo no hay entrega, aunque la distancia sea cero", () => {
    A.equal(H.reachOf(pose(0, 0), pose(0, 0, "P1")), null);
    A.equal(H.reachOf(pose(0, 0), pose(0, 0, "P0", "G01")), null);
    A.equal(H.handReason(null), "place");
    A.equal(H.reachOf(null, pose(0, 0)), null);
  });

  check("1.5.2 · la oferta es un objeto, no un texto libre", () => {
    A.ok(H.handOffer(offer()));
    A.equal(H.handOffer(offer({ n: 0 })), null);
    A.equal(H.handOffer(offer({ n: 65 })), null, "más de una pila no se entrega de una vez");
    A.equal(H.handOffer(offer({ item: "<b>" })), null);
    A.equal(H.handOffer(offer({ from: "ada", to: "ada" })), null);
    A.equal(H.handOffer(offer({ nonce: "" })), null);
    A.equal(H.handOffer(offer({ clock: 0 })), null);
    // Créditos: número, sin objeto.
    const cr = H.handOffer({ from: "ada", to: "luz", kind: "credits", n: 40, clock: 5, nonce: "c1" });
    A.equal(cr.kind, "credits");
    A.equal(cr.item, undefined);
    A.equal(H.handOffer({ from: "ada", to: "luz", kind: "credits", n: 0, clock: 5, nonce: "c1" }), null);
  });

  check("1.5.2 · la oferta se ve distinta desde cada lado y caduca", () => {
    const o = offer();
    A.equal(H.handState([o], [], "luz", 200).offer.mine, false);
    A.equal(H.handState([o], [], "ada", 200).offer.mine, true);
    A.equal(H.handState([o], [], "noa", 200).offer, null, "un tercero no la ve");
    A.equal(H.handState([o], [], "luz", 100 + H.OFFER_MS + 1).offer, null);
    A.equal(H.handState([o], [], "luz", 0).offer.mine, false, "sin reloj nada caduca");
  });

  check("1.5.2 · aceptar cierra la oferta; dejar pasar también", () => {
    const o = offer();
    A.equal(H.handState([o], [answer()], "luz", 200).offer, null);
    A.equal(H.handState([o], [answer()], "luz", 200).accepted.length, 1);
    A.equal(H.handState([o], [answer({ act: "pass" })], "luz", 200).accepted.length, 0);
    // El dador no tiene nada «aceptado»: sólo le consta que se cerró.
    A.equal(H.handState([o], [answer()], "ada", 200).accepted.length, 0);
  });

  check("1.5.2 · se aplica una sola vez, aunque el evento llegue repetido", () => {
    const o = offer({ n: 5 }),
      bag = new Inv.Inventory();
    const st = H.handState([o, o], [answer(), answer()], "luz", 200);
    A.equal(st.accepted.length, 1);
    const got = H.applyHand(st.accepted[0], bag);
    A.equal(got.item, 5);
    A.equal(bag.count("scrap"), 0);
    bag.add("scrap", got.item);
    A.equal(bag.count("scrap"), 5);
  });

  check("1.5.2 · todo o nada: si no cabe, no entra nada", () => {
    const llena = new Inv.Inventory();
    for (const id of Object.keys(Inv.ITEMS)) llena.add(id, 64);
    A.equal(H.applyHand(H.handOffer(offer({ item: "iolite", n: 2 })), llena).item, 0);
    // Con una pila a medias del mismo material y todo lo demás lleno, entra lo
    // que cabe: 4 de 5, y el resto se queda en el dador (no se destruye).
    const media = new Inv.Inventory();
    // Un hueco con 60 de 64 y el resto cerrado con otro material.
    // Se vacía el saco y se deja un solo hueco con 60 de 64; el resto queda
    // cerrado con un material que no es el ofrecido.
    for (let i = 0; i < media.size; i++) media.slots[i] = null;
    media.slots[0] = { id: "scrap", n: 60 };
    for (let i = 1; i < media.size; i++) media.slots[i] = { id: "iolite", n: 64 };
    A.equal(media.room("scrap", true), 4);
    A.equal(H.applyHand(H.handOffer(offer({ item: "scrap", n: 5 })), media).item, 4);
  });

  check("1.5.2 · los créditos se transfieren como número", () => {
    const cr = H.handOffer({ from: "ada", to: "luz", kind: "credits", n: 40, clock: 5, nonce: "c1" });
    A.deepEqual(H.applyHand(cr, null), { item: 0, credits: 40 });
    // Y nunca más de lo que se ofreció, aunque el campo venga manipulado.
    A.equal(H.applyHand({ ...cr, n: 1e9 }, null).credits, H.MAX_CREDITS);
  });

  check("1.5.2 · la lista de destinatarios sólo tiene a quien está al alcance", () => {
    const friends = new Map([
        ["luz", "Luz"],
        ["noa", "Noa"],
        ["x", "Desconocido"],
      ]),
      poses = new Map([
        ["luz", pose(2 * TILE, 0)],
        ["noa", pose(9 * TILE, 0)],
      ]);
    const list = H.handTargets({ by: "ada", ...pose(0, 0) }, poses, friends);
    A.equal(list.length, 1);
    A.equal(list[0].name, "Luz");
    A.ok(list[0].distance <= 5);
    // Sin pose no se inventa un destinatario.
    A.equal(H.handTargets({ by: "ada", ...pose(0, 0) }, new Map(), friends).length, 0);
    A.equal(H.handTargets(null, poses, friends).length, 0);
  });

  check("1.5.2 · la etiqueta dice qué y cuánto, no cuánto llevas", () => {
    const es = { language: "es" },
      en = { language: "en" };
    A.match(H.handLabel(H.handOffer(offer()), es, Inv.ITEMS), /^5 × /);
    A.match(H.handLabel(H.handOffer(offer()), en, Inv.ITEMS), /^5 × /);
    A.equal(
      H.handLabel(
        { kind: "credits", n: 30 },
        es,
        Inv.ITEMS,
      ),
      "30 créditos",
    );
    A.equal(H.handLabel({ kind: "credits", n: 30 }, en, Inv.ITEMS), "30 credits");
  });
};
