const A = require("node:assert/strict");
module.exports = ({ m, check, game }) => {
  const M = (n) => m["src/game/" + n + ".js"],
    F = M("field_notes"),
    H = M("habitat"),
    s = game.play;
  const open = (id) => {
    H.enterHab(
      s,
      s.ruins.find((q) => q.id === id),
    );
    s.inside.x = M("ice_beacon").LOG_X;
    s.inside.flash = 0;
    H.walkHab(s, 0.02, 0, true);
    A.ok(["iceLog", "trailLog"].includes(s.supplyModal.kind));
    s.supplyModal = null;
    H.exitHab(s);
  };
  check(
    "Rastros: leer la placa antes del parte no bloquea el mismo mástil. Guardar en medio y volver desde una luna sin cambiar el botín",
    () => {
      game.state.seed = 400;
      game.state.planetType = "normal";
      game.startGame();
      let p = s.planet;
      const rows = [...p.notes.values()].filter((r) => r.to.kind === "beacon"),
        lab = rows.find((r) => r.from.kind === "lab"),
        dome = rows.find((r) => r.from.kind === "dome");
      A.ok(lab && dome);
      A.equal(lab.to.id, dome.to.id);
      A.notEqual(F.noteText(s, lab).detail, F.noteText(s, dome).detail);
      const stock = s.workshop.credits;
      open(dome.from.id);
      const half = F.writeNotes(s),
        snap = s.captureState();
      A.equal(half.links.filter((q) => q[2]).length, 1);
      game.startGame(snap);
      A.deepEqual(F.writeNotes(s), half);
      A.equal(F.relayNote(s), false);
      open(lab.from.id);
      const full = F.writeNotes(s);
      A.equal(full.links.filter((q) => q[2]).length, 2);
      const b = s.cuerpo;
      s.progreso[b.id] = s.progresoActual();
      s.cargarCuerpo(
        s.sistema.bodies.find((o) => o.kind === "luna"),
        false,
      );
      A.ok(!s.planet.notes);
      s.cargarCuerpo(b, false);
      A.deepEqual(F.writeNotes(s), full);
      A.equal(s.workshop.credits, stock);
    },
  );
  check(
    "Rastros: .54.2 conserva el único parte original. No se crean destinos en una visita sin enlaces ni al recibir un registro de otra estrella",
    () => {
      game.state.seed = 4;
      game.startGame();
      const snap = s.captureState(),
        own = snap.progreso.P3,
        reg = own.fieldNotes;
      delete own.fieldNotes;
      game.startGame(snap);
      A.ok(!s.planet.notes && s.planet.beacon);
      H.enterHab(
        s,
        s.ruins.find((q) => q.id === s.planet.beacon.lab),
      );
      A.ok(M("ice_beacon").logBearing(s));
      A.equal(F.roomNote(s), null);
      H.exitHab(s);
      const invalid = [
        { ...reg, star: "G08" },
        { ...reg, body: "P6" },
        { ...reg, links: [["ghost", "B:111", false]] },
      ];
      for (const k of invalid) {
        own.fieldNotes = k;
        game.startGame(snap);
        A.ok(!s.planet.notes);
      }
      A.equal(
        F.fieldNotes(
          s,
          null,
          { entry: { v: 1, firstSurface: true, iceSurvey: 1 } },
          false,
        ),
        null,
      );
    },
  );
  check(
    "Rastros: doble laboratorio sin baliza, rumbo corto por la costura y consulta sin consumo de terreno ni azar",
    () => {
      game.state.seed = 39;
      game.startGame();
      const p = s.planet,
        n = p.notes;
      A.ok(n && !p.beacon);
      const ds = [...n.values()];
      A.ok(
        ds.every(
          (r) => r.to !== r.from && s.ruins.some((v) => v.id === r.to.id),
        ),
      );
      const rec = F.writeNotes(s);
      s.ruins.reverse();
      p.notes = F.fieldNotes(s, { fieldNotes: rec }, null, true);
      A.deepEqual(F.writeNotes(s), rec);
      const a = {
          from: { kind: "lab", x: p.width - 12 },
          to: { kind: "dome", x: 3 },
        },
        tr = s.game.i18n;
      tr.setLanguage("es");
      A.ok(F.noteText(s, a).heading.includes("este"));
      tr.setLanguage("en");
      A.ok(F.noteText(s, a).heading.includes("east"));
      tr.setLanguage("es");
    },
  );
  check(
    "ARCORN: sólo placa, ningún laboratorio fantasma. ORBOSS: el racor queda al este del mástil 383 aunque su columna sea 6",
    () => {
      game.state.seed = 435;
      game.startGame();
      const single = [...s.planet.notes.values()].filter(
        (r) => r.to.kind === "beacon",
      );
      A.deepEqual(
        single.map((r) => r.from.kind),
        ["dome"],
      );
      open(single[0].from.id);
      A.ok(!s.planet.beacon.lab && s.planet.beacon.stage === "field");
      game.state.seed = 7;
      game.startGame();
      const p = s.planet,
        r = [...p.notes.values()].find(
          (r) => r.from.kind === "dome" && r.to.kind === "beacon",
        );
      A.equal(p.beacon.tx, 383);
      A.equal(p.beacon.end, 6);
      A.ok(F.noteText(s, r).detail.includes("al este"));
      A.ok(![...p.notes.values()].some((row) => row.read));
    },
  );
};
