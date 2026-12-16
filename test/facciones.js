/**
 * 1.5.3 · Facciones: se fundan entre amigos, el capitán invita y expulsa, y
 * nadie entra sin aceptar. Se prueba la regla pura: estados, caducidad del
 * destierro, orden de eventos y que un evento repetido no cuente dos veces.
 */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    F = m["src/game/faction_log.js"];

  const ME = "id-ana",
    BEA = "id-bea",
    CID = "id-cid",
    DAN = "id-dan",
    FID = "f" + ME + "-100";

  const ev = (over) => ({
    type: F.FACTION_WIRE,
    v: 1,
    by: ME,
    fid: FID,
    act: "found",
    clock: 100,
    name: "Costa Norte",
    hue: 3,
    mark: 1,
    ...over,
  });
  const invite = (by, to, clock, over = {}) =>
    ev({ by, to, act: "invite", clock, ...over });
  const join = (by, clock, ask, over = {}) =>
    ev({ by, act: "join", clock, ask, ...over });
  const found3 = () => [
    ev(),
    invite(ME, BEA, 101),
    invite(ME, CID, 102),
    join(BEA, 103, 101),
    join(CID, 104, 102),
  ];

  check("1.5.3 · sin eventos no hay facción, y una fundación ajena no me toca", () => {
    A.equal(F.factionOf([], ME, 0).why, "none");
    const ajeno = F.factionOf([ev({ fid: "f" + BEA + "-1", by: BEA })], ME, 0);
    A.equal(ajeno.why, "none");
    A.equal(ajeno.name, "");
  });

  check("1.5.3 · el nombre y el rango se recortan, no se inventan", () => {
    A.equal(F.factionName("  Cos  "), "Cos");
    A.equal(F.factionName("ab"), "", "menos de 3 no vale");
    A.equal(F.factionName("a".repeat(40)).length, F.NAME_MAX);
    A.equal(F.factionName("Co\u202esta"), "Costa", "sin direccionales");
    A.equal(F.factionRank("  L  "), "", "un rango de una letra no vale");
    A.equal(F.factionRank("Líder"), "Líder");
    A.equal(F.factionRank("x"), "", "un rango de una letra no vale");
    A.equal(F.factionRank("a".repeat(30)).length, F.RANK_MAX);
  });

  check("1.5.3 · una fundación sin bandera válida no es un evento", () => {
    A.ok(F.factionEvent(ev()));
    A.equal(F.factionEvent(ev({ name: "ab" })), null);
    A.equal(F.factionEvent(ev({ hue: 16 })), null);
    A.equal(F.factionEvent(ev({ mark: 6 })), null);
    A.equal(F.factionEvent(ev({ clock: 0 })), null);
    A.equal(F.factionEvent(ev({ act: "crown" })), null);
    // Un sí suelto no vale: `join` exige el reloj de la invitación.
    A.equal(F.factionEvent(join(BEA, 103, 0)), null);
    A.equal(F.factionEvent(ev({ act: "join", by: BEA, to: BEA, clock: 9 })), null);
  });

  check("1.5.3 · el fundador manda y la facción está en formación", () => {
    const st = F.factionOf([ev()], ME, 200);
    A.equal(st.why, "member");
    A.equal(st.captain, ME);
    A.equal(st.me.captain, true);
    A.equal(st.count, 1);
    A.equal(st.formed, false, "uno solo no es una facción fundada");
    A.equal(st.name, "Costa Norte");
  });

  check("1.5.3 · con el sí de dos más queda fundada; sin él no", () => {
    const dos = [ev(), invite(ME, BEA, 101), join(BEA, 102, 101)];
    A.equal(F.factionOf(dos, ME, 300).formed, false, "dos todavía no");
    A.equal(F.factionOf(dos, ME, 300).count, 2);
    const tres = found3();
    const st = F.factionOf(tres, ME, 300);
    A.equal(st.formed, true);
    A.equal(st.count, 3);
    A.deepEqual(st.members.map((m) => m.by), [ME, BEA, CID]);
  });

  check("1.5.3 · una invitación no es pertenencia, y caduca a los 3 días", () => {
    const base = [ev(), invite(ME, BEA, 101)];
    const dentro = F.factionOf(base, BEA, 101 + F.INVITE_MS - 1);
    A.equal(dentro.why, "invited");
    A.equal(dentro.invite.clock, 101);
    A.equal(dentro.count, 1, "el invitado no cuenta como miembro");
    A.equal(F.factionOf(base, BEA, 101 + F.INVITE_MS).why, "none");
    // Sin reloj no caduca: el juego sin reloj no pierde la invitación.
    A.equal(F.factionOf(base, BEA, 0).why, "invited");
  });

  check("1.5.3 · sólo el capitán invita; otro miembro no puede", () => {
    const base = [...found3(), invite(BEA, DAN, 200)];
    A.equal(F.factionOf(base, DAN, 300).why, "none", "BEA no es capitana");
    const good = [...found3(), invite(ME, DAN, 200)];
    A.equal(F.factionOf(good, DAN, 300).why, "invited");
  });

  check("1.5.3 · el sí va a su invitación: no vale para otra", () => {
    const base = [ev(), invite(ME, BEA, 101)];
    A.equal(F.factionOf([...base, join(BEA, 102, 999)], ME, 300).count, 1);
    A.equal(F.factionOf([...base, join(BEA, 102, 101)], ME, 300).count, 2);
    // Y rechazar cierra la invitación sin dejar rastro raro.
    A.equal(F.factionOf([...base, ev({ by: BEA, act: "no", to: ME, ask: 101, clock: 102 })], BEA, 300).why, "none");
  });

  check("1.5.3 · expulsar destierra 3 días y se puede volver después", () => {
    const base = [...found3(), ev({ by: ME, act: "expel", to: BEA, clock: 400 })];
    const fuera = F.factionOf(base, BEA, 500);
    A.equal(fuera.why, "exiled");
    A.equal(fuera.exile, 400 + F.EXILE_MS);
    A.equal(F.factionOf(base, ME, 500).count, 2, "para el capitán, BEA ya no está");
    // Vuelta antes de tiempo: la invitación nueva no sirve.
    const temprano = [...base, invite(ME, BEA, 600), join(BEA, 601, 600)];
    A.equal(F.factionOf(temprano, BEA, 700).why, "exiled");
    A.equal(F.factionOf(temprano, ME, 700).count, 2);
    // Cumplido el destierro, sí.
    const tarde = [...base, invite(ME, BEA, 400 + F.EXILE_MS + 10), join(BEA, 400 + F.EXILE_MS + 11, 400 + F.EXILE_MS + 10)];
    const st = F.factionOf(tarde, BEA, 400 + F.EXILE_MS + 20);
    A.equal(st.why, "member");
    A.equal(F.factionOf(tarde, ME, 400 + F.EXILE_MS + 20).count, 3);
  });

  check("1.5.3 · expulsar avisa, y sólo lo hace el capitán", () => {
    const ajeno = [...found3(), ev({ by: BEA, act: "expel", to: CID, clock: 400 })];
    A.equal(F.factionOf(ajeno, CID, 500).why, "member", "BEA no puede expulsar");
    const conNota = F.factionEvent(ev({ by: ME, act: "expel", to: BEA, clock: 400, note: "  sin  permiso " }));
    A.equal(conNota.note, "sin permiso");
  });

  check("1.5.3 · salir y los rangos: etiqueta sin permisos", () => {
    const conRango = [...found3(), ev({ by: BEA, act: "rank", rank: "Pilota", clock: 400 })];
    const st = F.factionOf(conRango, BEA, 500);
    A.equal(st.me.rank, "Pilota");
    A.equal(st.me.captain, false);
    A.equal(F.factionOf(conRango, ME, 500).members[1].rank, "Pilota");
    const salida = [...found3(), ev({ by: BEA, act: "leave", clock: 400 })];
    A.equal(F.factionOf(salida, BEA, 500).why, "none");
    A.equal(F.factionOf(salida, ME, 500).count, 2);
    const anonimo = [...found3(), ev({ by: BEA, act: "rank", rank: "x", clock: 400 })];
    A.equal(F.factionOf(anonimo, BEA, 500).me.rank, "", "un rango inválido no se guarda");
  });

  check("1.5.3 · un evento repetido no cuenta dos veces", () => {
    const base = found3();
    const doble = [...base, ...base, ...base];
    const st = F.factionOf(doble, ME, 300);
    A.equal(st.count, 3);
    A.equal(st.members.filter((m) => m.by === BEA).length, 1);
  });

  check("1.5.3 · el que llega tarde a la fundación no ve una facción suya", () => {
    const base = [...found3(), ev({ by: CID, act: "rank", rank: "Pilota", clock: 400 })];
    A.equal(F.factionOf(base, DAN, 500).why, "none");
    A.equal(F.factionOf(base, BEA, 500).why, "member");
  });

  check("1.6.8 · las altas nuevas respetan siete, pero las facciones antiguas se conservan", () => {
    A.equal(F.MAX_MEMBERS, 7);
    const makeMembers = (tagged) => {
      const events = [ev()];
      for (let i = 1; i <= 7; i++) {
        const who = `pilot-${i}`,
          ask = 100 + i * 2;
        events.push(invite(ME, who, ask));
        events.push(join(who, ask + 1, ask, tagged && i === 7 ? { limited: true } : {}));
      }
      return events;
    };
    // Un journal creado por una versión anterior puede contener más de siete.
    A.equal(F.factionOf(makeMembers(false), ME, 500).count, 8);
    // Con el formato nuevo, el séptimo integrante además del capitán no entra.
    A.equal(F.factionOf(makeMembers(true), ME, 500).count, 7);
    // El primer invite nuevo fija el corte: una app antigua puede completar el
    // séptimo cupo, pero no empujar después a la facción por encima del tope.
    const mixed = [ev()];
    for (let i = 1; i <= 5; i++) {
      const who = `old-${i}`, ask = 100 + i * 2;
      mixed.push(invite(ME, who, ask), join(who, ask + 1, ask));
    }
    mixed.push(invite(ME, "marker", 200, { limited: true }));
    mixed.push(invite(ME, "old-6", 201), join("old-6", 202, 201));
    mixed.push(invite(ME, "old-7", 203), join("old-7", 204, 203));
    A.equal(F.factionOf(mixed, ME, 500).count, 7);
    const full = F.factionOf(makeMembers(true).slice(0, -2), ME, 500);
    A.ok(!F.factionActions(full, 10, { language: "es" }).some((a) => a.act === "invite"));
  });

  check("1.5.3 · acciones del menú: ninguna imposible, ninguna sin efecto", () => {
    const es = { language: "es" };
    A.equal(F.factionActions(F.NO_FACTION, 0, es)[0].act, "none");
    A.equal(F.factionActions({ ...F.NO_FACTION }, 1, es)[0].act, "none", "un amigo no basta");
    A.equal(F.factionActions({ ...F.NO_FACTION }, 2, es)[0].act, "found");
    const miembro = F.factionOf([ev()], ME, 0);
    A.equal(F.factionActions(miembro, 5, es)[0].act, "invite", "el capitán empieza invitando");
    A.ok(F.factionActions(miembro, 5, es).some((a) => a.act === "expel"));
    A.ok(F.factionActions(miembro, 5, es).some((a) => a.act === "leave"));
    const noCapitan = F.factionOf(found3(), BEA, 0);
    A.ok(!F.factionActions(noCapitan, 5, es).some((a) => a.act === "expel"));
    A.ok(!F.factionActions(noCapitan, 5, es).some((a) => a.act === "invite"));
    const invitado = F.factionOf([ev(), invite(ME, BEA, 101)], BEA, 200);
    A.deepEqual(F.factionActions(invitado, 5, es).map((a) => a.act), ["acceptFaction", "declineFaction"]);
  });

  check("1.5.3 · la bandera se sortea dentro de las 16 × 6 que existen", () => {
    let z = 12345;
    const rand = () => ((z = (z * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 200; i++) {
      const f = F.rollFlag(rand);
      A.ok(Number.isInteger(f.hue) && f.hue >= 0 && f.hue < F.HUES);
      A.ok(Number.isInteger(f.mark) && f.mark >= 0 && f.mark < F.MARKS);
    }
    A.deepEqual(F.rollFlag(() => 0), { hue: 0, mark: 0 });
    A.deepEqual(F.rollFlag(() => 0.999999), { hue: 15, mark: 5 });
  });

  check("1.5.3 · el anuncio dice el hecho y los nombres, sin texto libre", () => {
    const es = { language: "es" },
      en = { language: "en" };
    A.match(F.factionNews(ev(), { by: "Ana", fid: "Costa Norte" }, es), /Ana ha fundado/);
    A.match(F.factionNews(ev(), { by: "Ana", fid: "Costa Norte" }, en), /founded/);
    A.match(F.factionNews(invite(ME, BEA, 101), { by: "Ana", to: "Bea", fid: "Costa" }, es), /invitado a Bea/);
    A.equal(F.factionNews(ev({ act: "leave" }), { by: "Ana", fid: "Costa" }, es), "Ana ha salido de Costa.");
  });
};
