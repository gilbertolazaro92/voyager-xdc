module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    { privateEvent, threadView, publicCard, PRIVATE_CARD } = m[
      "src/game/private_journal.js"
    ];
  const id = (i) => i.toString(16).padStart(32, "0"),
    sid = id(70);
  const row = (i, own, op, extras = {}, opt = {}) => ({
    key: (own ? "o:" : "i:") + id(i),
    own,
    e: { op, n: i, sid, ...extras },
    ...opt,
  });
  const say = row(5, false, "say", { text: "En la gruta" }),
    mine = row(6, true, "say", { text: "Voy para allá" }),
    end = row(7, false, "end");
  check(
    "Mensaje privado · el evento en claro sólo admite texto, coordenadas y cierre",
    () => {
      A.ok(privateEvent(say.e));
      A.ok(privateEvent(row(1, true, "place", {
        star: "sol1",
        body: "luna2",
        x: 1.5,
        y: -2.5,
        at: 1000,
      }).e));
      A.ok(privateEvent(end.e));
      for (const e of [
        { ...say.e, extra: 1 },
        { ...say.e, text: "" },
        { ...say.e, text: 5 },
        { ...say.e, op: "ask" },
        { ...say.e, op: "yes" },
        { ...say.e, op: "verify", proof: id(9) },
        { ...say.e, n: 0 },
        { ...say.e, sid: "corta" },
      ])
        A.equal(privateEvent(e), null);
    },
  );
  check(
    "Mensaje privado · escribir no pide permiso: el primer mensaje abre el hilo",
    () => {
      const v = threadView([say]);
      A.equal(v.history.length, 1);
      A.equal(v.unread, 1);
      A.ok(v.current);
      A.equal(v.current.sid, sid);
      A.equal(v.request, false);
    },
  );
  check(
    "Mensaje privado · el historial es de la pareja: cerrar y volver a escribir no lo borra",
    () => {
      const v = threadView([say, end, mine]);
      A.equal(v.history.length, 2);
      // La sesión cerrada deja de admitir mensajes; el siguiente abre otra,
      // pero el historial de la pareja se sigue leyendo entero.
      const closed = v.sessions.get(sid);
      A.equal(closed.ended, true);
      A.equal(v.open.length, 0);
      A.equal(v.current, null);
    },
  );
  check(
    "Mensaje privado · bloquear no abre hilo y no toca el historial ya escrito",
    () => {
      const v = threadView([say, mine], true);
      A.equal(v.current, null);
      A.equal(v.open.length, 0);
      A.equal(v.history.length, 2);
      A.equal(v.request, false);
    },
  );
  check(
    "Mensaje privado · los mensajes se ordenan por su número, vengan como vengan",
    () => {
      const v = threadView([mine, say]);
      A.equal(v.history[0], say);
      A.equal(v.history[1], mine);
      A.equal(v.unread, 1);
      A.equal(threadView([{ ...say, seen: true }]).unread, 0);
    },
  );
  check(
    "Mensaje privado · dos sesiones abiertas: se escribe en la última usada",
    () => {
      const a = row(3, true, "say", { text: "una" }),
        b = row(9, false, "say", { sid: id(91), text: "otra" });
      const v = threadView([a, b]);
      A.equal(v.open.length, 2);
      A.equal(v.current.sid, id(91));
      A.equal(v.history.length, 2);
    },
  );
  check(
    "Mensaje privado · la tarjeta del piloto ya no lleva clave pública",
    () => {
      const c = publicCard({
        type: PRIVATE_CARD,
        v: 1,
        room: "0123456789abcdef01234567",
        seed: 7,
        by: "instalacion-1",
        name: "Selene",
      });
      A.ok(c);
      A.equal(c.pk, undefined);
      A.equal(c.by, "instalacion-1");
      A.equal(
        publicCard({ ...c, pk: "B" + "a".repeat(86) }),
        null,
      );
    },
  );
};
