/**
 * 1.2.0 · Lista de pilotos activos y su enlace con Personal.
 * 1.3.0 · Radar de señales sobre las dos cartas.
 * 1.4.0 · Relevo: un solo piloto y confirmación explícita.
 * Pruebas de lógica: sin DOM y sin mensajero.
 */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    roster = m["src/game/pilot_roster.js"],
    radar = m["src/game/pilot_radar.js"],
    handoff = m["src/game/handoff.js"];

  const by = (s) => "cuenta-" + s;
  const pose = (name, at, extra = {}) => ({
    by: by(name),
    name,
    sid: "a".repeat(22) + "01",
    n: 1,
    star: "G00",
    body: "P0",
    kind: "eva",
    node: "field",
    at,
    ...extra,
  });
  const crew = (now, peers, pilots) => ({
    active: { id: "1".repeat(24), seed: 7 },
    by: by("Mar"),
    radio: {
      now: () => now,
      peers,
      watch: { pilots },
    },
  });

  check("1.2 · sin radio no hay lista, ni siquiera vacía con nombres", () => {
    const out = roster.roster({ active: null }, 0);
    A.equal(out.total, 0);
    A.equal(out.here.length + out.away.length + out.quiet.length, 0);
    const noRadio = roster.roster({ active: { id: "x" } }, 0);
    A.equal(noRadio.total, 0);
  });

  check("1.2 · un piloto oído ahora aparece una sola vez, aquí", () => {
    const c = crew(
      1000,
      new Map([[by("Iria"), pose("Iria", 990)]]),
      new Map([[by("Iria"), { by: by("Iria"), name: "Iria", at: 990, state: "up", observed: true, talk: false }]]),
    );
    const out = roster.roster(c, 1000);
    A.equal(out.total, 1);
    A.equal(out.here.length, 1);
    A.equal(out.here[0].name, "Iria");
    A.equal(out.here[0].star, "G00");
    A.equal(out.here[0].transit, false);
  });

  check("1.2 · uno mismo nunca sale en la lista", () => {
    const c = crew(
      1000,
      new Map([[by("Mar"), pose("Mar", 999)]]),
      new Map([[by("Mar"), { by: by("Mar"), name: "Mar", at: 999, state: "up", observed: true }]]),
    );
    A.equal(roster.roster(c, 1000).total, 0);
  });

  check("1.2 · sin señal reciente se marca, y pasado el silencio se olvida", () => {
    const pilots = new Map([
      [by("Noa"), { by: by("Noa"), name: "Noa", at: 0, state: "up", observed: true }],
    ]);
    const c = crew(90000, new Map(), pilots);
    const out = roster.roster(c, 90000);
    A.equal(out.quiet.length, 1);
    A.equal(out.quiet[0].state, roster.PRESENCE.LOST);
    // Pasado el silencio largo, la lista no se convierte en un registro.
    A.equal(roster.roster(c, 90000 + 6 * 60000).total, 0);
  });

  check("1.2 · la lista describe el hilo sin crearlo y ofrece escribir", () => {
    const by = (s) => "cuenta-" + s;
    const card = { by: by("Iria"), type: "x" };
    const key = JSON.stringify([card.by]);
    const box = {
      state: "ready",
      cards: new Map([[key, card]]),
      blocked: new Set(),
      view: () => ({ current: { sid: "s1", ended: false }, open: [{}], unread: 2, history: [{ e: { n: 5 } }] }),
    };
    const info = roster.personalState(box, by("Iria"));
    A.equal(info.kind, "open");
    A.equal(info.key, key);
    A.equal(info.unread, 2);
    A.equal(info.sid, "s1");
    A.equal(roster.canMessage(info), true);
    // Bloqueado: se describe y no se ofrece escribir.
    box.blocked = new Set([by("Iria")]);
    const blk = roster.personalState(box, by("Iria"));
    A.equal(blk.kind, "blocked");
    A.equal(roster.canMessage(blk), false);
    // Sin hilo: la dirección basta para estrenarlo, y no se inventa clave.
    box.blocked = new Set();
    A.equal(roster.personalState(box, by("Leo")).kind, "none");
    A.equal(roster.personalState(box, by("Leo")).by, by("Leo"));
    A.equal(roster.canMessage(roster.personalState(box, by("Leo"))), true);
  });

  check("1.3 · las señales salen de la radio viva, con estrella y cuerpo", () => {
    const c = crew(0, new Map([[by("Iria"), pose("Iria", 500, { body: "P0L1" })]]), new Map());
    const pins = radar.pins(c, 600);
    A.equal(pins.length, 1);
    A.equal(pins[0].body, "P0L1");
    A.equal(pins[0].transit, false);
    // Caducada: no se dibuja.
    A.equal(radar.pins(c, 500 + radar.PIN_TTL).length, 0);
    // Agrupada por estrella para el atlas.
    const stars = radar.starPins(c);
    A.equal(stars.get("G00").names.length, 1);
  });

  check("1.3 · en tránsito no hay cuerpo: sólo estrella", () => {
    const c = crew(0, new Map([[by("Iria"), pose("Iria", 500, { kind: "hidden", node: "transit" })]]), new Map());
    const [p] = radar.pins(c, 600);
    A.equal(p.transit, true);
    const scene = { starId: "G00", sistema: { bodies: [{ id: "P0" }] } };
    A.equal(radar.focusBody(scene, p), null);
  });

  check("1.3 · centrar exige el mismo sistema y un cuerpo visitable", () => {
    const scene = { starId: "G00", sistema: { bodies: [{ id: "P0" }], yard: { id: "S0" } } };
    A.equal(radar.focusBody(scene, { body: "P0", star: "G00" }).id, "P0");
    A.equal(radar.focusBody(scene, { body: "S0", star: "G00" }).id, "S0");
    A.equal(radar.focusBody(scene, { body: "P0", star: "G01" }), null);
    A.equal(radar.focusBody(scene, { body: "P9", star: "G00" }), null);
  });

  check("1.4 · sin expedición el relevo no hace nada", () => {
    const crewOff = { active: null, by: by("Mar"), host: { sendUpdate() {} } };
    const h = new handoff.Handoff(crewOff);
    A.equal(h.ask(), false);
    A.equal(h.take(), false);
    A.equal(h.state, "idle");
  });

  check("1.4 · un aviso de relevo sin expedición no rompe la recepción", () => {
    const h = new handoff.Handoff({ active: null, by: by("Mar") });
    const ok = h.receive({ type: handoff.HANDOFF_WIRE, v: 1, id: "1".repeat(24), room: "r", seed: 1, by: by("Mar"), op: "claim" });
    A.equal(ok, true);
    A.equal(h.state, "idle");
  });

  check("1.4 · dos aparatos de la misma cuenta: petición, confirmación y avance", async () => {
    const id = "2".repeat(24);
    const sent = [];
    const make = (tag) => {
      const store = new Map();
      const crewX = {
        active: { id, seed: 5 },
        by: by("Mar"),
        store: {
          getItem: (k) => (store.has(k) ? store.get(k) : null),
          setItem: (k, v) => store.set(k, v),
          removeItem: (k) => store.delete(k),
        },
        host: { sendUpdate: async (u) => sent.push({ from: tag, payload: u.payload }), sendUpdateMaxSize: 128000 },
        g: { play: { paused: true, captureState: () => ({ seed: 5, cuerpo: "P0" }) }, leaveExpedition() {} },
        travel: () => null,
        seal: () => true,
      };
      return new handoff.Handoff(crewX);
    };
    const pc = make("pc"), movil = make("movil");
    A.equal(movil.ask(), true);
    A.equal(movil.state, "waiting");
    // Sin respuesta, el otro no toca la partida.
    A.equal(pc.state, "idle");
    const claim = sent.find((x) => x.payload.op === "claim");
    A.equal(pc.receive(claim.payload), true);
    A.equal(pc.state, "asked");
    A.equal(pc.peer, claim.payload.id);
    // La confirmación lleva el progreso y sólo vale para esa petición.
    const ack = { type: handoff.HANDOFF_WIRE, v: 1, id: claim.payload.id, room: id, seed: 5, by: by("Mar"), op: "ack", record: { seed: 5, cuerpo: "P0", player: {} } };
    A.equal(movil.receive(ack), true);
    A.equal(movil.state, "confirmed");
    A.ok(movil.record);
    // Una confirmación de otra petición se ignora.
    const otra = { ...ack, id: "3".repeat(24) };
    const movil2 = make("otro");
    movil2.state = "waiting";
    movil2.token = "4".repeat(24);
    movil2.receive(otra);
    A.equal(movil2.state, "waiting");
  });

  check("1.4 · otra cuenta no mueve el mando", () => {
    const id = "5".repeat(24);
    const h = new handoff.Handoff({ active: { id, seed: 9 }, by: by("Mar"), host: {}, store: null });
    const ajeno = { type: handoff.HANDOFF_WIRE, v: 1, id: "6".repeat(24), room: id, seed: 9, by: by("Leo"), op: "claim" };
    A.equal(h.receive(ajeno), true);
    A.equal(h.state, "idle");
    A.equal(h.peer, "");
  });

  check("1.4 · un aviso ilegible se descarta sin tocar el estado", () => {
    const h = new handoff.Handoff({ active: { id: "7".repeat(24), seed: 1 }, by: by("Mar"), host: {} });
    A.equal(h.receive({ type: handoff.HANDOFF_WIRE, v: 1, id: "corto" }), false);
    A.equal(h.receive(null), false);
    A.equal(h.state, "idle");
  });

  check("1.4 · el testigo del relevo es impredecible y tiene el formato del contrato", () => {
    const a = handoff.handoffToken(),
      b = handoff.handoffToken();
    A.equal(a.length, 24);
    A.match(a, /^[0-9a-f]{24}$/);
    A.notEqual(a, b);
  });
};
