/**
 * 1.5.5 · Enemistad declarada, cofres enemigos y conflictos internos.
 *
 * Lo que se comprueba aquí, y nada más:
 * - Declarar es **unilateral** y surte efecto en los dos.
 * - Volver al neutral exige a los dos: propuesta + sí.
 * - Declarar **rompe la amistad** en el mismo acto (el corte por reloj).
 * - La enemistad **alcanza a la facción**: la moción de 2/3 y el arrastre.
 * - Un **conflicto interno** se vota en cuatro opciones, cada una con 2/3.
 * - **Cofres enemigos**: 3 s de fuerza bruta, se interrumpe, sólo en bases
 *   enemigas, y el armario personal de una base ajena nunca es objetivo.
 * - El aviso al dueño y los rechazos con su motivo.
 */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    F = m["src/game/foe_log.js"],
    S = m["src/game/foe_siege.js"],
    R = m["src/game/relation_log.js"],
    FL = m["src/game/faction_log.js"];

  const ev = (o) => ({ type: F.FOE_WIRE, v: 1, ...o });
  const decl = (by, to, clock = 100) => ev({ by, to, act: "declare", clock });
  const peace = (by, to, clock, ask) => ev({ by, to, act: "propose", clock, ask });
  const yes = (by, to, clock, ask) => ev({ by, to, act: "accept", clock, ask });

  check("1.5.5 · declarar enemistad es unilateral y vale en los dos sentidos", () => {
    const d = decl("ada", "luz", 100);
    A.equal(F.foeOf([d], "ada", "luz").foe, true);
    A.equal(F.foeOf([d], "luz", "ada").foe, true, "la víctima no puede negarse");
    A.equal(F.foeOf([d], "luz", "ada").why, "foe");
    // Sin eventos no hay nada: neutral es no tener enemistad declarada.
    A.equal(F.foeOf([], "ada", "luz").foe, false);
    A.equal(F.foeOf([], "ada", "luz").why, "neutral");
  });

  check("1.5.5 · eventos con basura no entran, y uno no se declara enemigo de sí mismo", () => {
    A.equal(F.foeEvent(decl("ada", "ada", 100)), null);
    A.equal(F.foeEvent(ev({ by: "ada", to: "luz", act: "maybe", clock: 1 })), null);
    A.equal(F.foeEvent(ev({ by: "ada", to: "luz", act: "declare", clock: 0 })), null);
    A.equal(F.foeEvent(ev({ by: "ada", to: "luz", act: "propose", clock: 5 })), null, "sin `ask`");
    A.equal(F.foeEvent(ev({ by: "ada", to: "", act: "declare", clock: 5 })), null);
    // Un evento repetido no cuenta dos veces.
    const d = decl("ada", "luz", 100);
    A.equal(F.foeTimeline([d, d]).length, 1);
  });

  check("1.5.5 · volver al neutral exige el sí del otro, y se ve desde cada lado", () => {
    const d = decl("ada", "luz", 100),
      p = peace("luz", "ada", 200, 100);
    A.equal(F.foeOf([d, p], "luz", "ada").why, "peace-out");
    A.equal(F.foeOf([d, p], "ada", "luz").why, "peace-in");
    A.equal(F.foeOf([d, p], "ada", "luz").foe, true, "propuesta no es paz");
    const ok = yes("ada", "luz", 210, 200);
    A.equal(F.foeOf([d, p, ok], "ada", "luz").foe, false);
    A.equal(F.foeOf([d, p, ok], "luz", "ada").foe, false);
    // Una propuesta de paz sin declaración previa no hace nada.
    A.equal(F.foeOf([p], "luz", "ada").foe, false);
    // Y rechazarla deja la enemistad como estaba.
    const no = ev({ by: "ada", to: "luz", act: "refuse", clock: 215, ask: 200 });
    A.equal(F.foeOf([d, p, no], "ada", "luz").foe, true);
    A.equal(F.foeOf([d, p, no], "ada", "luz").why, "foe");
  });

  check("1.5.5 · declarar rompe la amistad, y sólo la de antes del corte", () => {
    const ask = { type: "voyager.friend.v1", v: 1, by: "ada", to: "luz", act: "ask", clock: 100 },
      ok = { type: "voyager.friend.v1", v: 1, by: "luz", to: "ada", act: "yes", clock: 102, ask: 100 };
    A.equal(R.relationOf([ask, ok], "ada").friend, true);
    // Corte posterior a la amistad: se acabó.
    A.equal(R.relationOf([ask, ok], "ada", 0, () => 150).friend, false);
    // Corte anterior: la amistad hecha después sigue en pie.
    A.equal(R.relationOf([ask, ok], "ada", 0, () => 50).friend, true);
    // Y con enemistad, el menú no ofrece amistad: ofrece declarar.
    const acts = R.relationActions({ friend: true }).map((a) => a.act);
    A.deepEqual(acts, ["declareFoe"]);
  });

  check("1.5.5 · la moción de enemistad de la facción necesita dos tercios", () => {
    const mem = [{ by: "ada" }, { by: "bea" }, { by: "cid" }],
      rows = [
        { act: "feud", by: "ada", fid: "f1", to: "luz", clock: 100 },
        { act: "vote", by: "ada", fid: "f1", cand: "luz", feud: 100, clock: 101 },
      ];
    const open = F.feudMotion(rows, mem);
    A.equal(open.status, "open");
    A.equal(open.need, 2);
    A.equal(open.votes, 1);
    const won = F.feudMotion(
      [...rows, { act: "vote", by: "bea", fid: "f1", cand: "luz", feud: 100, clock: 105 }],
      mem,
    );
    A.equal(won.status, "won");
    A.equal(won.winner, "luz");
    A.equal(won.closed, 105, "se cierra en el instante en que alcanza el umbral");
    // Un voto en contra no suma, y cambiar de idea no cuenta dos veces.
    const flip = F.feudMotion(
      [
        ...rows,
        { act: "vote", by: "ada", fid: "f1", cand: null, feud: 100, clock: 106 },
        { act: "vote", by: "bea", fid: "f1", cand: "luz", feud: 100, clock: 107 },
      ],
      mem,
    );
    A.equal(flip.status, "open", "sólo un voto vigente a favor");
    // Siete días sin dos tercios: caduca.
    const late = F.feudMotion(rows, mem, 100 + F.FOE_MOTION_MS + 1);
    A.equal(late.status, "expired");
    A.deepEqual(F.feudFoes([...rows, { act: "vote", by: "bea", fid: "f1", cand: "luz", feud: 100, clock: 105 }], "f1", mem), [
      { fid: "f1", to: "luz", at: 105 },
    ]);
  });

  check("1.5.5 · la enemistad alcanza a la facción de los dos lados", () => {
    const feud = [
      { act: "feud", by: "ada", fid: "f1", to: "f2", clock: 100 },
      { act: "vote", by: "ada", fid: "f1", cand: "f2", feud: 100, clock: 101 },
      { act: "vote", by: "bea", fid: "f1", cand: "f2", feud: 100, clock: 102 },
    ];
    const gangs = { ada: { fid: "f1", members: ["ada", "bea"] }, zoe: { fid: "f2", members: ["zoe"] } };
    // ada y zoe no se han declarado nada, pero sus facciones sí están en guerra.
    const hit = F.foesOf([...feud], "ada", "zoe", 0, (w) => gangs[w] || null);
    A.equal(hit.foe, false, "el módulo puro no resuelve mociones: eso es del puerto");
    // El puerto lo hace con `feudFoes`: aquí se comprueba la pieza que usa.
    const foes = F.feudFoes(feud, "f1", ["ada", "bea"], 0);
    A.deepEqual(foes, [{ fid: "f1", to: "f2", at: 102 }]);
  });

  check("1.5.5 · conflicto interno: cuatro votaciones de dos tercios, gana la primera", () => {
    const mem = ["ada", "bea", "cid"],
      conf = [{ a: "ada", b: "bea", at: 200 }],
      votes = [
        { act: "vote", by: "ada", cand: "expel-b", feud: 200, clock: 201 },
        { act: "vote", by: "cid", cand: "expel-b", feud: 200, clock: 202 },
      ];
    const r = F.feudsOf(conf, votes, mem)[0];
    A.equal(r.need, 2);
    A.equal(r.status, "won");
    A.equal(r.kind, "expel-b");
    A.deepEqual(r.exiles, ["bea"]);
    A.ok(r.exileUntil > r.closed, "el que sale queda desterrado un tiempo");
    // «Que se queden» también gana, y entonces no sale nadie.
    const keep = F.feudsOf(
      conf,
      [
        { act: "vote", by: "ada", cand: "keep", feud: 200, clock: 201 },
        { act: "vote", by: "bea", cand: "keep", feud: 200, clock: 203 },
      ],
      mem,
    )[0];
    A.equal(keep.kind, "keep");
    A.deepEqual(keep.exiles, []);
    // Sin dos tercios y con el plazo vencido: no se echa a nadie.
    const late = F.feudsOf(conf, votes.slice(0, 1), mem, 200 + F.FOE_MOTION_MS + 1)[0];
    A.equal(late.status, "expired");
    A.deepEqual(late.exiles, []);
  });

  check("1.5.5 · los conflictos internos son parejas de miembros, no de fuera", () => {
    const mem = [{ by: "ada" }, { by: "bea" }],
      all = [decl("ada", "bea", 100), decl("ada", "zoe", 110)];
    const c = F.conflictsOf(all, mem);
    A.equal(c.length, 1);
    A.deepEqual(c[0], { a: "ada", b: "bea", at: 100 });
    // Un miembro no es candidato de la moción de enemistad de su propia casa.
    A.equal(F.feudCandidate("bea", mem), "foe-member");
    A.equal(F.feudCandidate("zoe", mem), "");
  });

  check("1.5.5 · cofres enemigos: 3 s de fuerza bruta que se pueden interrumpir", () => {
    let f = S.startForce("box0");
    A.equal(f.t, 0);
    // Un fotograma normal anda poco; el tope por paso evita que un tirón del
    // navegador regale el cofre entero de golpe.
    const fps = 1 / 60,
      step = (x) => S.stepForce(x, fps, true);
    f = step(f);
    A.ok(Math.abs(f.t - fps) < 1e-9);
    const jump = S.stepForce(S.startForce("box0"), 5, true);
    A.ok(jump.t <= 0.25, "un salto de reloj no adelanta la fuerza bruta");
    A.ok(Math.abs(S.forceProgress(f) - fps / S.FORCE_SECONDS) < 1e-9);
    // Soltar la mano interrumpe y no deja rastro: se empieza de cero.
    A.equal(S.stepForce(f, 0.1, false), null);
    f = S.startForce("box0");
    // El tope por paso va en fotogramas de 1/60: 3 s de juego son 180 pasos.
    for (let i = 0; i < S.FORCE_SECONDS * 60 && !f.done; i++) f = step(f);
    A.equal(f.done, true);
    A.equal(S.forceProgress(f), 1);
    A.equal(S.FORCE_SECONDS, 3);
  });

  check("1.5.5 · sólo se fuerza el cofre de una base enemiga, y con la mano encima", () => {
    const planet = { width: 6400 },
      ruin = { x: 1000, doorX: 1000 },
      base = { star: "s", body: "b", owner: "luz", x: 1100, y: 0 };
    const ok = {
      planet,
      ruin,
      bases: [base],
      planetX: 1000,
      ship: { free: true },
    };
    A.equal(S.forceReason(ok), "");
    // Sin bases enemigas no hay nada que forzar: un cofre neutral no se abre.
    A.equal(S.forceReason({ ...ok, bases: [] }), "force-enemy");
    // Fuera del radio de la base, tampoco.
    A.equal(
      S.forceReason({ ...ok, bases: [{ ...base, x: 5000 }] }),
      "force-enemy",
    );
    // Con la nave fuera del suelo no se puede.
    A.equal(S.forceReason({ ...ok, ship: { free: false } }), "force-ship");
    // Desde dentro de una sala no se fuerza: el cofre está en la superficie.
    A.equal(S.forceReason({ ...ok, inside: { room: "lab" } }), "force-busy");
    // Y a más de tile y medio, la herramienta no llega.
    A.equal(S.forceReason({ ...ok, planetX: 1200 }), "force-far");
    // El radio se mide en el cilindro: el otro lado del mundo también cuenta.
    // El radio se mide en el cilindro: una base al otro lado del cierre cuenta
    // igual que una al lado, siempre que la mano esté sobre el cofre.
    const wrap = {
      ...ok,
      planetX: 60,
      ruin: { x: 50, doorX: 50 },
      bases: [{ ...base, x: 6350 }],
    };
    A.equal(S.forceReason(wrap), "", "una base al otro lado del cierre cuenta igual");
  });

  check("1.5.5 · los rechazos dicen por qué, en los dos idiomas", () => {
    const es = { language: "es" },
      en = { language: "en" };
    A.match(F.foeReason("foe-target", null, null, es), /enemigos/);
    A.match(F.foeReason("foe-target", null, null, en), /enemies/);
    A.equal(F.foeReason("", null, null, es), "", "sin motivo no hay texto");
    A.equal(S.forceMessage("force-enemy", es).length > 0, true);
    A.match(S.forceMessage("force-far", en), /closer/i);
    A.match(F.foeLabel({ foe: true, why: "foe" }, es), /Enemigos/);
    A.match(F.foeLabel({ foe: true, why: "peace-in" }, en), /peace/i);
    A.equal(F.foeLabel({ foe: false }, es), "");
  });

  check("1.5.5 · el anuncio dice el hecho y los dos nombres, y nada más", () => {
    const es = { language: "es" },
      en = { language: "en" };
    A.match(F.foeNews(decl("ada", "luz", 1), "Luz", es), /Ada|Un piloto/);
    A.match(F.foeNews(decl("ada", "luz", 1), "Luz", en), /enemy/);
    A.match(F.foeNews(peace("ada", "luz", 2, 1), "Luz", es), /paz/);
    // El nombre se limpia: nada de saltos de línea ni marcas de dirección.
    A.equal(
      F.cleanName("  Ada\u202e\n  "),
      "Ada",
    );
  });

  check("1.5.5 · el libro de facciones acepta el acto `feud` y lo valida", () => {
    const found = (o) => ({ type: FL.FACTION_WIRE, v: 1, by: "ada", fid: "f1", act: "found", clock: 100, name: "Costa", hue: 1, mark: 1, ...o });
    A.ok(FL.factionEvent(found({})));
    const feud = FL.factionEvent({ ...found({ act: "feud", to: "luz", clock: 200 }) });
    A.ok(feud);
    A.equal(feud.to, "luz");
    A.equal(FL.factionEvent({ ...found({ act: "feud", to: "ada", clock: 200 }) }), null, "contra sí mismo no");
    const vote = FL.factionEvent({
      ...found({ act: "vote", clock: 201, mot: 200, feud: 200, cand: "luz" }),
    });
    A.ok(vote);
    A.equal(vote.feud, 200, "el voto de enemistad lleva a qué moción responde");
    // Y un voto de la moción del capitán no se confunde con el de enemistad.
    const cap = FL.factionEvent({ ...found({ act: "vote", clock: 202, mot: 200, cand: "bea" }) });
    A.equal("feud" in cap, false);
  });

  check("1.5.5 · una expulsión por conflicto interno se pliega como una expulsión", () => {
    const found = { type: FL.FACTION_WIRE, v: 1, by: "ada", fid: "f1", act: "found", clock: 100, name: "Costa", hue: 1, mark: 1 };
    const inv = (to, clock) => ({ ...found, act: "invite", to, clock });
    const join = (by, clock, ask) => ({ ...found, by, act: "join", clock, ask });
    const base = [found, inv("bea", 101), inv("cid", 102), join("bea", 103, 101), join("cid", 104, 102)];
    const before = FL.factionOf(base, "bea", 0);
    A.equal(before.why, "member");
    // Sin libro de enemistades no cambia nada: la expulsión viene de fuera.
    A.equal(FL.factionOf(base, "bea", 0).me.member, true);
    const view = FL.factionView(base, "bea", 0, [{ fid: "f1", by: "bea", until: 9e9 }]);
    A.equal(view.st.why, "exiled", "sale de la facción y queda desterrado");
    A.equal(view.exileFaction?.fid, "f1");
  });
};
