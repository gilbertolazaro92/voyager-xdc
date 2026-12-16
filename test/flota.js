/** Votos, ecos y rondas sobre el MISMO módulo que empaqueta el XDC. */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    { FleetLog, FLEET_WIRE } = m["src/game/fleet_log.js"],
    room = "4".repeat(24),
    seed = 13,
    star = "G00",
    body = "P0";
  const id = (i) => i.toString(16).padStart(24, "0"),
    row = (i, op, by, extra) => ({
      type: FLEET_WIRE,
      v: 1,
      room,
      seed,
      id: id(i),
      op,
      by,
      name: by,
      rev: i,
      star,
      body,
      ...extra,
    });
  const claim = (i, by) =>
      row(i, "claim", by, {
        hab: {
          seed,
          body,
          x: 250,
          y: 1560,
          feet: [1568, 1568, 1568, 1568],
          door: 1568,
        },
      }),
    a = claim(1, "Ada"),
    b = claim(2, "Luz"),
    c = claim(3, "Noa");
  const round = [a.id, b.id],
    vote = (i, by, pick, turn = 0, ids = round) =>
      row(i, "vote", by, { round: ids, pick, turn }),
    v1 = vote(4, a.by, a.id),
    v2 = vote(5, b.by, b.id),
    v3 = vote(6, a.by, b.id, 1),
    v4 = vote(7, b.by, b.id, 1);
  const fresh = () => new FleetLog(room, seed),
    site = (l) => l.site(star, body),
    apply = (l, rows) => {
      for (const r of rows) A.ok(l.ingest(r));
      return site(l);
    };
  function* orders(rows) {
    if (!rows.length) {
      yield [];
      return;
    }
    for (let i = 0; i < rows.length; i++)
      for (const rest of orders(rows.filter((_, j) => j !== i)))
        yield [rows[i], ...rest];
  }
  check(
    "Flota · 720 órdenes y duplicados: una vuelta dividida no decide; sólo la siguiente unanimidad devuelve un kit",
    () => {
      let n = 0;
      for (const seq of orders([a, b, v1, v2, v3, v4])) {
        const l = fresh();
        for (const r of seq) {
          l.ingest(r);
          l.ingest(r);
        }
        const v = site(l);
        A.equal(v.owner?.id, b.id);
        A.equal(v.lost.size, 1);
        A.ok(v.lost.has(a.id));
        n++;
      }
      A.equal(n, 720);
    },
  );
  check(
    "Flota · un voto en bandeja no decide; el mismo piloto no firma dos candidatos de la misma vuelta",
    () => {
      const l = fresh();
      apply(l, [a, b]);
      A.ok(l.ingest(vote(8, a.by, b.id), false));
      A.equal(l.canVote(site(l), a.by), false);
      apply(l, [v2]);
      A.equal(site(l).mode, "dispute");
      l.ingest(vote(8, a.by, b.id));
      A.equal(site(l).owner.id, b.id);
    },
  );
  check(
    "Flota · una firma futura o ajena no salta una vuelta; historial parcial no proclama propietario",
    () => {
      const l = fresh();
      apply(l, [v3, b, v4]);
      A.equal(site(l).mode, "incomplete");
      apply(l, [a, vote(10, "Otra", b.id)]);
      A.equal(site(l).mode, "dispute");
      apply(l, [v1]);
      A.equal(site(l).mode, "dispute");
      apply(l, [v2]);
      A.equal(site(l).owner.id, b.id);
    },
  );
  check(
    "Flota · reclamante tardío: sólo finalistas; ni un voto viejo ni una nueva reclamación resucitan un kit cedido",
    () => {
      const l = fresh();
      apply(l, [v4, c, v2, b, v1, v3, a]);
      let v = site(l);
      A.deepEqual([...v.round], [b.id, c.id]);
      A.equal(l.canVote(v, a.by), false);
      apply(l, [
        vote(8, b.by, c.id, 0, v.round),
        vote(9, c.by, c.id, 0, v.round),
      ]);
      v = site(l);
      A.equal(v.owner.id, c.id);
      A.equal(v.lost.size, 2);
    },
  );
  check(
    "Flota · un kit no queda comprometido en dos cohortes que todavía puedan cerrar acuerdos incompatibles",
    () => {
      const l = fresh();
      apply(l, [a, b, v1, c]);
      A.equal(l.canVote(site(l), a.by), false);
      apply(l, [vote(9, b.by, null)]);
      A.equal(l.canVote(site(l), a.by), true);
      A.equal(site(l).mode, "dispute");
    },
  );
  check(
    "Flota · rumbo retirado no reaparece al recibir el anterior; rechaza otro adjunto, semilla y cuerpos inválidos",
    () => {
      const l = fresh(),
        send = row(8, "route", a.by, {}),
        remove = row(9, "route", a.by, { star: null, body: null });
      apply(l, [remove, send, remove]);
      A.equal(l.routes().length, 0);
      for (const bad of [
        { ...send, room: id(90) },
        { ...send, seed: seed + 1 },
        { ...a, body: "__proto__" },
        { ...v1, turn: -2 },
      ])
        A.equal(l.ingest(bad), false);
    },
  );
};
