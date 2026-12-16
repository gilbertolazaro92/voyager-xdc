module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    { CommsRail, noticeWords } = m["src/game/comms_rail.js"],
    { ChatBook } = m["src/game/chat_log.js"];
  const db = () => {
    const map = new Map();
    return {
      get length() {
        return map.size;
      },
      key: (i) => [...map.keys()][i],
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
    };
  };
  const o = { id: "1".repeat(24), seed: 8 },
    make = (store, by = "A") =>
      new CommsRail({
        store,
        by,
        g: { i18n: { language: "es" } },
        chat: { book: null },
        personal: { box: null },
      });
  check(
    "Avisos · silencio reversible por expedición, piloto y dispositivo, no por nombre ni por semilla sola",
    () => {
      const d = db(),
        r = make(d);
      r.select(o);
      A.equal(r.muted, false);
      r.toggle();
      A.equal(r.muted, true);
      r.select({ ...o, id: "2".repeat(24) });
      A.equal(r.muted, false);
      let n = make(d, "B");
      n.select(o);
      A.equal(n.muted, false);
      n = make(db());
      n.select(o);
      A.equal(n.muted, false);
      n = make(d);
      n.select(o);
      A.equal(n.muted, true);
      n.toggle();
      r.select(o);
      A.equal(r.muted, false);
    },
  );
  check(
    "Avisos · cuota de preferencias rechazada: sólo esta sesión, el grupo no se bloquea",
    () => {
      const d = db(),
        r = make(d);
      r.select(o);
      d.setItem = () => {
        throw Error("cuota");
      };
      r.toggle();
      A.equal(r.muted, true);
      A.equal(r.storeIssue, true);
      r.select(o);
      A.equal(r.muted, false);
    },
  );
  check(
    "Avisos · atender el HUD no lee Grupo y su marca sobrevive al replay anterior al disco",
    () => {
      const d = db(),
        book = () => new ChatBook(o.id, o.seed, "A"),
        a = book(),
        msg = {
          type: "voyager.group-chat.v1",
          v: 1,
          room: o.id,
          seed: o.seed,
          id: "a".repeat(24),
          by: "B",
          name: "Iria",
          clock: 1,
          text: "Texto de prueba",
        };
      a.attach(d);
      a.receive(msg);
      a.ackHud(a.unseen);
      A.equal(a.unseen.size, 1);
      A.equal(a.list()[0].hud, true);
      const b = book();
      b.receive(msg);
      b.attach(d);
      b.flush();
      b.receive(msg);
      A.equal(b.list().length, 1);
      A.equal(b.list()[0].hud, true);
      A.equal(b.unseen.size, 1);
      b.read();
      A.equal(b.unseen.size, 0);
    },
  );
  check(
    "Avisos · el resumen distingue los dos tipos, no contiene datos del remitente y respeta ES/EN",
    () => {
      A.equal(
        noticeWords(
          { p: 2, g: 3, text: "Secreto", name: "Iria", r: 9 },
          true,
          false,
        ),
        "Al volver: 2 personales · 3 de grupo",
      );
      A.equal(noticeWords({ p: 1 }, false, true), "Personal message");
      // 1.6.5 · Ya no hay solicitudes que anunciar: ese tipo no produce resumen.
      A.equal(noticeWords({ r: 1 }, false, false), "");
      A.equal(noticeWords({ r: 1, g: 1 }, false, true), "Group message");
      A.equal(noticeWords({ g: 0 }, true, true), "");
    },
  );
};
