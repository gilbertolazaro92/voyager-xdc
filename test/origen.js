/** Invariantes del muelle sobre los módulos del XDC; sin tiempo de pared ni orden de entrega implícitos. */
module.exports = ({ m, check, game }) => {
  const A = require("node:assert/strict"),
    M = (n) => m["src/game/" + n + ".js"];
  const { ExpeditionLog, EXP_WIRE, parseRoot, callName } = M("expedition_log"),
    { DeckRadio } = M("deck_radio"),
    world = M("yard_plan").makeYard(17),
    wrap = (p) => ({ type: EXP_WIRE, v: 1, ...p });
  const offer = (s, n, i) => ({
      op: "offer",
      id: i.repeat(24),
      by: s,
      name: s,
      seed: n,
      gen: 1,
    }),
    a = offer("A", 0, "a"),
    b = offer("B", 4294967295, "b"),
    c = offer("C", 17, "c"),
    key = a.id + "." + b.id;
  const v = (by, rev, pick, round = key) => ({
      op: "ballot",
      by,
      rev,
      pick,
      round,
    }),
    walk = (seq) => {
      const l = new ExpeditionLog();
      for (const p of seq) l.ingest(wrap(p));
      return l;
    };
  check(
    "Muelle · 32 bits, edición 1.1 y semilla 0 sin sustitución por azar",
    () => {
      for (const n of ["0", "123456789", "4294967295"])
        A.equal(parseRoot(n), +n);
      for (const bad of ["-1", "1e8", "0xCA", "4294967296", "", null, {}, "-0"])
        A.equal(parseRoot(bad), null);
      const F = M("edition").orderEditions;
      A.equal(F("pre-1.0.999999", game.version), -1);
      A.equal(F("1.0.0-alpha.1", game.version), -1);
      A.equal(F("1.0.0-alpha.3",game.version),-1);
      A.equal(game.version, require('../package.json').version);
      A.equal(F("1.0.0-alpha.6", game.version), -1);
      A.equal(F("1.0.0-alpha.999999", game.version), -1);
      A.equal(F("1.0.0", game.version), -1);
      A.equal(F(game.version, game.version), 0);
      // Una revisión posterior a la vigente siempre es futuro.
      A.equal(F(game.version, game.version.replace(/\.(\d+)$/, (_, n) => "." + (Number(n) + 1))), -1);
      A.equal(callName("   A\u202e\n  B "), "A B");
    },
  );
  check(
    "Muelle · la repetición de una ficha no crea otra sala; voto ajeno no decide sobre el origen",
    () => {
      const l = walk([a, a]);
      A.equal(l.offers.size, 1);
      A.equal(l.view().winner.seed, 0);
      l.ingest(wrap(b));
      l.ingest(wrap(v("C", 100, a.id)));
      l.ingest(wrap(v("A", 1, a.id)));
      A.equal(l.view().mode, "dispute");
      A.equal(l.view().winner, null);
    },
  );
  check(
    "Muelle · dos creadores, acuerdo unánime y misma ficha en todas las permutaciones de entrega",
    () => {
      const all = [a, b, v("A", 1, a.id), v("B", 1, b.id), v("A", 2, b.id)];
      let count = 0;
      function permutations(q, rest) {
        if (!rest.length) {
          const l = walk([...q, ...q.slice(1, 4)]);
          A.equal(l.view().winner.id, b.id);
          A.equal(walk([l.sheet()]).view().winner.id, b.id);
          count++;
          return;
        }
        for (let j = 0; j < rest.length; j++)
          permutations(
            [...q, rest[j]],
            rest.filter((_, i) => i !== j),
          );
      }
      permutations([], all);
      A.equal(count, 120);
    },
  );
  check(
    "Muelle · no se crea otra expedición ni se proclama un ganador con un voto de ronda incompleta",
    () => {
      const va = v("A", 1, a.id),
        vb = v("B", 1, a.id);
      const l = walk([va]);
      A.equal(l.view().mode, "incomplete");
      l.ingest(wrap(a));
      A.equal(l.view().winner, null);
      A.equal(l.view().mode, "incomplete");
      l.ingest(wrap(b));
      A.equal(l.view().mode, "dispute");
      l.ingest(wrap(vb));
      A.equal(l.view().winner.id, a.id);
      // Una persona sin ficha propia no puede alterar una ronda ajena.
      A.equal(walk([a, v("OTRA", 1, b.id)]).view().winner.id, a.id);
    },
  );
  check(
    "Muelle · votos empatados por dos dispositivos de una cuenta esperan corrección; un tercer origen abre otra ronda",
    () => {
      const l = walk([a, b, v("A", 1, a.id), v("A", 1, b.id), v("B", 1, b.id)]);
      A.equal(l.view().mode, "dispute");
      l.ingest(wrap(v("A", 2, b.id)));
      A.equal(l.view().winner.id, b.id);
      l.ingest(wrap(c));
      A.equal(l.view().mode, "dispute");
      for (const by of ["A", "B", "C"])
        l.ingest(wrap(v(by, 1, a.id, l.view().round)));
      A.equal(l.view().winner.id, a.id);
    },
  );
  check(
    "Muelle · cabecera inválida, colisión de identificador o generador futuro nunca abren un mundo alternativo",
    () => {
      const l = walk([
        { ...a, seed: 1.2 },
        { ...a, id: "bad" },
      ]);
      A.equal(l.view().mode, "empty");
      l.ingest(wrap(a));
      l.ingest(wrap({ ...a, seed: 1 }));
      A.equal(l.view().mode, "unsupported");
      const z = walk([a]);
      z.ingest({ type: EXP_WIRE, v: 2, op: "offer" });
      A.equal(z.view().winner, null);
      A.equal(walk([a, { ...b, gen: 2 }]).view().mode, "unsupported");
    },
  );
  check(
    "Muelle · radio efímera: mismo cuerpo y sala, secuencia, caducidad, reconexión y despedida",
    () => {
      let t = 0,
        cb,
        closed = 0;
      const out = [],
        host = {
          joinRealtimeChannel: () => ({
            setListener: (f) => (cb = f),
            send: (b) => out.push(b),
            leave: () => closed++,
          }),
        };
      const r = new DeckRadio(host, "YO", "Yo", a.id, world, () => t),
        p = {
          v: 1,
          op: "pose",
          room: a.id,
          by: "ELLA",
          name: "Mara",
          sid: c.id,
          n: 4,
          star: "G00",
          body: "S0",
          node: "D0",
          x: 40,
          f: 1,
          w: 0.7,
          p: 1,
        };
      const y = { node: "D0", eva: { x: 50, walk: 0, phase: 1, facing: 1 } };
      r.tick(y);
      r.tick(y);
      A.equal(out.length, 1);
      for (const extra of [
        { room: b.id },
        { star: "G01" },
        { body: "P0" },
        { node: "missing" },
        { x: 0 },
        { x: Infinity },
        { by: "YO" },
      ])
        A.equal(r.take({ ...p, ...extra }, t), false);
      A.ok(r.take(p, t));
      A.ok(!r.take({ ...p, n: 3, x: 120 }, t));
      A.equal(r.visible("D0")[0].x, 40);
      A.equal(r.visible("H0").length, 0);
      t = 5000;
      r.tick(y);
      A.equal(r.visible("D0").length, 0);
      A.ok(!r.take(p, t));
      A.ok(r.take({ ...p, n: 8 }, t));
      A.ok(r.take({ ...p, n: 9, op: "bye" }, t));
      A.ok(!r.take({ ...p, n: 10 }, t));
      A.equal(r.peers.size, 0);
      r.close();
      A.equal(closed, 1);
    },
  );
  check(
    "Muelle · el canal que falla deja de anunciar presencias y sólo se reabre tras la espera",
    () => {
      let t = 0,
        tries = 0,
        exits = 0,
        fail = true,
        packets = 0;
      const host = {
        joinRealtimeChannel() {
          tries++;
          return {
            setListener() {},
            send() {
              if (fail) throw Error("sin radio");
              packets++;
            },
            leave() {
              exits++;
            },
          };
        },
      };
      const r = new DeckRadio(host, "YO", "Yo", a.id, world, () => t),
        y = { node: "D0", eva: { x: 50, walk: 0, phase: 1, facing: 1 } };
      r.tick(y);
      A.equal(r.ch, null);
      A.equal(tries, 1);
      A.equal(exits, 1);
      t = 2300;
      r.tick(y);
      A.equal(tries, 1);
      fail = false;
      t = 2500;
      r.tick(y);
      A.ok(r.ch);
      A.equal(tries, 2);
      A.equal(packets, 1);
      r.close();
      A.equal(packets, 2);
      A.equal(exits, 2);
    },
  );
};
