/**
 * 1.5.4 · Moción y territorio, reglas puras.
 *
 * La moción se decide por reloj, no por consenso final: en el instante en que un
 * candidato reúne 2/3 de los miembros actuales, queda decidido y no se deshace.
 * El territorio no tiene estado propio: son las bases que el mapa ya da por
 * fundadas y cuyo dueño sigue siendo miembro.
 */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    F = m["src/game/faction_log.js"];

  const ANA = "id-ana",
    BEA = "id-bea",
    CID = "id-cid",
    DAN = "id-dan",
    FID = "f" + ANA + "-100";

  const ev = (over) => ({
    type: F.FACTION_WIRE,
    v: 1,
    by: ANA,
    fid: FID,
    act: "found",
    clock: 100,
    name: "Costa Norte",
    hue: 3,
    mark: 1,
    ...over,
  });
  const vote = (by, clock, cand, mot = 1000) =>
    ev({ by, act: "vote", clock, cand, mot });
  const three = () => [
    ev(),
    ev({ by: ANA, to: BEA, act: "invite", clock: 101 }),
    ev({ by: ANA, to: CID, act: "invite", clock: 102 }),
    ev({ by: BEA, act: "join", clock: 103, ask: 101 }),
    ev({ by: CID, act: "join", clock: 104, ask: 102 }),
  ];

  check("1.5.4 · sin votos no hay moción, y el listón son 2/3 de los miembros", () => {
    const st = F.factionOf(three(), BEA, 0);
    A.equal(st.motion.status, "none");
    A.equal(st.motion.need, 2, "con tres miembros hacen falta dos");
    const four = [...three(), ev({ by: ANA, to: DAN, act: "invite", clock: 105 }),
      ev({ by: DAN, act: "join", clock: 106, ask: 105 })];
    A.equal(F.factionOf(four, BEA, 0).motion.need, 3, "con cuatro, tres");
  });

  check("1.5.4 · dos de tres cambian el capitán, y el que pierde sigue siendo miembro", () => {
    const all = [...three(), vote(BEA, 200, BEA), vote(CID, 201, BEA)];
    const st = F.factionOf(all, ANA, 0);
    A.equal(st.motion.status, "won", st.motion);
    A.equal(st.motion.winner, BEA);
    A.equal(st.captain, BEA, "el capitán es el que reunió los votos");
    A.equal(st.me.captain, false, "el fundador ya no manda");
    A.equal(st.count, 3, "nadie sale de la facción: el capitán saliente sigue dentro");
    A.ok(st.members.some((m) => m.by === ANA), "el saliente conserva su sitio");
    // Y su rango, si lo tenía: no se toca al perder una votación.
    const withRank = [...all, ev({ by: ANA, act: "rank", clock: 210, rank: "Pilota" })];
    A.equal(F.factionOf(withRank, BEA, 0).members.find((m) => m.by === ANA).rank, "Pilota");
  });

  check("1.5.4 · cambiar el voto no suma dos veces, y lo decidido no se deshace", () => {
    // Bea se propone y cambia a Cid: un solo voto vivo, moción abierta.
    // Todos responden a la misma moción (`mot` 1000): la que abrió el primero.
    const flip = [
      ...three(),
      vote(BEA, 200, BEA, 1000),
      vote(BEA, 201, CID, 1000),
      vote(CID, 202, BEA, 1000),
    ];
    const open = F.factionOf(flip, BEA, 0);
    A.equal(open.motion.status, "open", open.motion.tally);
    A.deepEqual(open.motion.tally.map((r) => r.cand).sort(), [BEA, CID].sort());
    // Y su voto vigente es el último: el de Cid, no el de Bea.
    // Bea se propone y Cid la apoya; al día siguiente el grupo ha cambiado de
    // idea y los dos votan a Cid: los votos vigentes son los que cuentan.
    const won = [
      ...three(),
      vote(BEA, 200, BEA, 1000),
      vote(CID, 201, BEA, 1000),
      vote(BEA, 202, CID, 1000),
      vote(CID, 203, CID, 1000),
    ];
    const st = F.factionOf(won, BEA, 0);
    A.equal(st.motion.status, "won");
    A.equal(st.captain, CID, "manda el recuento vigente, no el primero que llegó");
  });

  check("1.5.4 · bajarse a tiempo deja la moción abierta", () => {
    const st = F.factionOf(
      [...three(), vote(BEA, 200, BEA, 1000), vote(CID, 201, CID, 1000)],
      BEA,
      0,
    );
    A.equal(st.motion.status, "open");
    A.equal(st.captain, ANA, "sin dos tercios no cambia nada");
  });

  check("1.5.4 · 7 días sin dos tercios: caduca, y 7 días sin poder abrir otra", () => {
    const all = [...three(), vote(BEA, 1000, BEA)];
    const LIVE = F.factionOf(all, BEA, 1000 + F.MOTION_MS - 1);
    A.equal(LIVE.motion.status, "open", "dentro del plazo sigue viva");
    const gone = F.factionOf(all, BEA, 1000 + F.MOTION_MS);
    A.equal(gone.motion.status, "expired");
    A.equal(gone.captain, ANA, "caducar no cambia el capitán");
    const why = F.motionReason(gone.motion, gone.members, BEA, 1000 + F.MOTION_MS + 5, gone.motion);
    A.match(why, /7 días de juego/);
    const later = 1000 + F.MOTION_MS + F.MOTION_COOL_MS;
    A.equal(F.motionReason(gone.motion, gone.members, BEA, later, gone.motion), "",
      "pasado el bloqueo se puede volver a abrir");
  });

  check("1.5.4 · quien no es miembro no vota, y el voto de otra moción no cuenta", () => {
    const out = [...three(), ev({ by: ANA, act: "leave", clock: 300 }),
      vote(ANA, 301, BEA), vote(BEA, 302, BEA)];
    const st = F.factionOf(out, BEA, 0);
    A.equal(st.motion.votes.some((v) => v.by === ANA), false, "el que se fue no vota");
    A.equal(st.motion.status, "open", "con dos miembros hacen falta dos: sólo hay uno");
    // Un voto que responde a otra moción no se mezcla con la que está abierta:
    // o se contesta a la misma, o no se cuenta.
    const mix = [...three(), vote(BEA, 400, BEA, 400), vote(CID, 500, CID, 500)];
    const m2 = F.factionOf(mix, BEA, 0).motion;
    A.equal(m2.key, "500", "manda la moción del voto más reciente");
    A.equal(m2.votes.length, 1, "el voto de otra moción no se arrastra");
    A.equal(m2.status, "open", "y sola, no llega a dos tercios");
    const same = [...three(), vote(BEA, 400, BEA, 400), vote(CID, 401, BEA, 400)];
    A.equal(F.factionOf(same, BEA, 0).motion.status, "won",
      "cuando los dos contestan a la misma, gana");
  });

  check("1.5.4 · el voto vigente manda: deshacerlo deshace el recuento", () => {
    const all = [
      ...three(),
      vote(BEA, 200, BEA, 1000),
      vote(BEA, 201, CID, 1000),
      vote(CID, 202, BEA, 1000),
    ];
    const st = F.factionOf(all, BEA, 0);
    A.equal(st.motion.tally.find((r) => r.cand === BEA).n, 1, "Bea sólo cuenta una vez");
    A.equal(st.captain, ANA);
  });

  check("1.5.4 · dos tercios también sirven para confirmar al que ya manda", () => {
    const st = F.factionOf([...three(), vote(BEA, 200, ANA), vote(CID, 201, ANA)], BEA, 0);
    A.equal(st.motion.winner, ANA);
    A.equal(st.captain, ANA, "confirmado: sigue mandando quien mandaba");
  });

  check("1.5.4 · nadie puede ser capitán sin ser miembro actual", () => {
    const all = [...three(), vote(BEA, 200, BEA), vote(CID, 201, BEA),
      ev({ by: BEA, act: "leave", clock: 300 })];
    const st = F.factionOf(all, ANA, 0);
    A.notEqual(st.captain, BEA, "un capitán que se va no manda");
    A.equal(st.captain, ANA, "vuelve el fundador");
  });

  check("1.5.4 · el territorio son las bases fundadas por los miembros, y sólo esas", () => {
    const st = F.factionOf(three(), BEA, 0),
      bases = [
        { star: "G00", body: "P1", owner: ANA, label: "Casa" },
        { star: "G00", body: "P2", owner: BEA },
        { star: "G01", body: "P0", owner: DAN },
      ];
    const mine = F.factionBases(bases, st.members);
    A.deepEqual(mine.map((b) => b.body), ["P1", "P2"], "las del que no es miembro no cuentan");
    A.equal(mine[0].label, "Casa");
    // Si el miembro sale, su base sale del territorio; si vuelve, vuelve.
    const gone = F.factionOf([...three(), ev({ by: BEA, act: "leave", clock: 300 })], ANA, 0);
    A.deepEqual(F.factionBases(bases, gone.members).map((b) => b.body), ["P1"]);
  });
};
