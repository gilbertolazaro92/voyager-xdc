/**
 * 1.5.0 · Tarjetas de coordenadas: reglas de envío, caducidad y rumbo.
 * Lógica pura, sin DOM ni mensajero.
 */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    P = m["src/game/place_card.js"];

  const planet = (id = "P0") => ({ id, kind: "planeta" });
  const scene = (over = {}) => ({
    starId: "G00",
    cuerpo: planet("P1"),
    planet: {},
    sistema: { porId: { P0: planet("P0"), P1: planet("P1"), S0: { id: "S0", kind: "estacion" } } },
    player: { onGround: true, x: 12.34, y: 56.78 },
    ship: { free: true, canNavigate: false },
    time: 100,
    ...over,
  });

  check("1.5 · una tarjeta lleva estrella, cuerpo, punto y hora", () => {
    const c = P.placeCard(scene());
    A.equal(c.star, "G00");
    A.equal(c.body, "P1");
    A.equal(c.x, 12.3);
    A.equal(c.y, 56.8);
    A.equal(c.at, 100000);
    A.equal(P.validCard(c), true);
  });

  check("1.5 · sin cuerpo bajo los pies no hay tarjeta", () => {
    A.equal(P.placeCard(scene({ planet: null })), null);
    A.equal(P.placeCard(scene({ cuerpo: { id: "S0", kind: "estacion" } })), null);
    A.equal(P.placeCard(scene({ inside: { room: "camarote" } })), null);
    A.equal(P.placeCard(scene({ viaje: {} })), null);
    A.equal(P.placeCard(scene({ air: {} })), null);
    A.equal(P.placeCard(scene({ player: { onGround: false, x: 1, y: 1 } })), null);
    A.equal(P.placeCard(null), null);
  });

  check("1.5 · el evento del hilo no acepta basura", () => {
    const c = P.placeCard(scene());
    const e = P.placeEvent(c, "  la veta   está aquí ");
    A.equal(e.text, "la veta está aquí");
    A.equal(e.star, "G00");
    A.equal(P.validCard(e), true);
    A.equal(P.validCard({ ...e, star: "G00;rm" }), false);
    A.equal(P.validCard({ ...e, x: NaN }), false);
    A.equal(P.validCard({ ...e, at: -1 }), false);
    A.equal(P.validCard({ ...e, text: "x".repeat(200) }), false);
    A.equal(P.placeEvent({ star: "" }), null);
    // El texto largo se recorta, no rompe el envío.
    A.equal(P.placeEvent(c, "y".repeat(300)).text.length, P.CARD.text);
  });

  check("1.5 · caduca a los 30 minutos y no antes", () => {
    const c = P.placeCard(scene());
    A.equal(P.cardState(c, 100000).state, "fresh");
    A.equal(P.cardState(c, 100000 + P.CARD.fresh).state, "fresh");
    A.equal(P.cardState(c, 100000 + P.CARD.fresh + 1).state, "stale");
    A.equal(P.cardState({ ...c, star: "" }, 0).why, "bad");
  });

  check("1.5 · en tierra el rumbo no se traza: hay que subir a órbita", () => {
    const s = scene({ ship: { free: false, canNavigate: false } });
    const plan = P.planCard(s, P.placeCard(scene()));
    A.equal(plan.ok, false);
    A.equal(plan.why, "orbit");
    A.match(P.planWhy("orbit", { language: "es" }), /rbita/);
    A.match(P.planWhy("orbit", { language: "en" }), /orbit/);
  });

  check("1.5 · en órbita el mismo sistema cuesta lo mismo que a mano", () => {
    const card = P.placeCard(scene());
    const s = scene({ cuerpo: planet("P0"), ship: { free: false, canNavigate: true } });
    const plan = P.planCard(s, card);
    A.equal(plan.ok, true);
    A.equal(plan.legs, 1);
    A.equal(plan.cost, 0, "el tramo local lo cobra el viaje de siempre");
    // Ya estar en ese cuerpo no es un viaje.
    const here = P.planCard(scene({ ship: { canNavigate: true } }), card);
    A.equal(here.ok, false);
    A.equal(here.why, "here");
  });

  check("1.5 · otra estrella usa la cotización real y no regala el salto", () => {
    const card = { star: "G02", body: "P0", x: 1, y: 1, at: 1000 };
    const s = scene({ ship: { free: false, canNavigate: true } });
    A.deepEqual(P.planCard(s, card, { cost: 40, why: "" }), {
      ok: true,
      why: "",
      cost: 40,
      legs: 2,
    });
    for (const why of ["short", "range", "core", "closed"]) {
      const p = P.planCard(s, card, { cost: null, why });
      A.equal(p.ok, false);
      A.equal(p.why, why);
      A.notEqual(P.planWhy(why, { language: "es" }), "");
    }
    // Un cuerpo que no existe no inventa rumbo.
    A.equal(P.planCard(s, { ...card, star: "G00", body: "P9" }).why, "unknown");
    A.equal(P.planCard(s, null).why, "unknown");
  });

  check("1.5 · el destino local se resuelve sólo en su sistema", () => {
    const card = P.placeCard(scene());
    A.equal(P.cardDest(scene(), card).id, "P1");
    A.equal(P.cardDest(scene({ starId: "G01" }), card), null);
    A.equal(P.cardDest(scene(), { ...card, body: "P9" }), null);
  });

  check("1.5 · la etiqueta dice el sitio y la edad, no una presencia", () => {
    const card = P.placeCard(scene());
    const es = P.cardLabel(card, { language: "es" }, 100000 + 120000);
    A.match(es, /G00 · P1/);
    A.match(es, /2 min/);
    const en = P.cardLabel(card, { language: "en" }, 100000 + P.CARD.fresh + 1);
    A.match(en, /expired/);
    A.notEqual(P.cardLabel({ star: "" }, { language: "es" }, 0), "");
  });

  check("1.5 · una tarjeta guardada en la ficha se limpia y se valida", () => {
    const card = P.placeCard(scene());
    const back = P.readPlace({ ...card, text: "  hola  ", extra: 1 });
    A.deepEqual(Object.keys(back).sort(), ["at", "body", "star", "text", "x", "y"]);
    A.equal(back.text, "hola");
    A.equal(P.readPlace({ ...card, star: "<b>" }), null);
    A.equal(P.pendCard(null), null);
  });
};
