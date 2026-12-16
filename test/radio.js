/** Pruebas de las mismas clases que se ejecutan dentro del XDC. */
module.exports = ({ m, check }) => {
  const A = require("node:assert/strict"),
    { chatMessage, ChatBook, CHAT_WIRE } = m["src/game/chat_log.js"],
    { LiveWatch } = m["src/game/live_watch.js"],
    room = "1".repeat(24),
    seed = 0,
    id = (i) => i.toString(16).padStart(24, "0"),
    msg = (i, text = "Hola", by = "Ada") =>
      chatMessage({
        type: CHAT_WIRE,
        v: 1,
        room,
        seed,
        id: id(i),
        clock: i,
        by,
        name: by,
        text,
      }),
    db = () => {
      const d = new Map();
      return {
        get length() {
          return d.size;
        },
        key: (i) => [...d.keys()][i],
        getItem: (k) => d.get(k),
        setItem: (k, v) => d.set(k, v),
      };
    },
    book = (s, by = "Ada") => {
      const b = new ChatBook(room, seed, by);
      b.attach(s);
      return b;
    };
  check(
    "Radio · solo texto no vacío, con semilla, expedición y autor válidos; el contenido no es una instrucción",
    () => {
      A.equal(msg(1, " \n"), null);
      A.equal(msg(1, "\nHola\u202E\t  ").text, "Hola");
      A.equal(msg(1, "<b>sí</b>").text, "<b>sí</b>");
      for (const k of [
        { room: "g" },
        { by: "A\nB" },
        { clock: 0 },
        { seed: 1.3 },
        { text: 123 },
      ])
        A.equal(chatMessage({ ...msg(8), ...k }), null);
    },
  );
  check(
    "Radio · escritura local atómica antes de enviar y rechazo de cuota sin mensaje fantasma",
    () => {
      const s = db(),
        b = book(s);
      s.setItem = () => {
        throw Error();
      };
      A.equal(b.compose("Ada", "vuelvo pronto", 10000), "store");
      A.equal(b.rows.size + b.pending.size, 0);
      A.equal(b.compose("Ada", "abcd", 12), "size");
    },
  );
  check(
    "Radio · mismo ID tras cierre; un eco antes de cargar el disco liquida el pendiente pero no vuelve a publicarlo",
    () => {
      const s = db(),
        a = book(s);
      A.equal(a.compose("Ada", "Ya voy", 10000), "");
      const m = a.list()[0].m,
        b = book(s);
      A.equal(b.pending.has(m.id), true);
      const c = new ChatBook(room, seed, "Ada");
      c.receive(m);
      c.attach(s);
      c.flush();
      A.equal(c.pending.size, 0);
      A.equal(c.rows.size, 1);
      A.equal(book(s).pending.size, 0);
      A.equal(c.unseen.size, 0);
    },
  );
  check(
    "Radio · tres mensajes reordenados, ecos y lectura privada: orden idéntico, incluso al llegar un mensaje antiguo",
    () => {
      const s = db(),
        a = book(s, "Luz"),
        b = book(db(), "Mar"),
        all = [msg(1), msg(2), msg(3)];
      for (const m of all) {
        a.receive(m);
        a.receive(m);
      }
      for (const m of all.toReversed()) b.receive(m);
      A.deepEqual(
        a.list().map((e) => e.m.id),
        b.list().map((e) => e.m.id),
      );
      A.equal(a.unseen.size, 3);
      a.read();
      A.equal(book(s, "Luz").unseen.size, 0);
      A.equal(b.unseen.size, 3);
      let z = msg(7);
      z.clock = 1;
      a.receive(z);
      A.equal(a.unseen.size, 1);
      A.equal(a.receive({ ...all[0], text: "texto distinto" }), false);
      A.equal(a.receive({ ...z, room: id(19) }), false);
    },
  );
  check(
    "Radio · pérdida a los 60 s, no al caducar el avatar; reaparición, chateo y despedida confirmada una vez",
    () => {
      const ev = [],
        l = new LiveWatch((k, n) => ev.push(k)),
        p = { by: "Ada", name: "Ada", sid: id(1), n: 1, talk: false };
      l.pose(p, 0);
      l.pose({ ...p, n: 2, talk: true }, 1);
      l.pose({ ...p, n: 2, talk: true }, 999);
      A.equal(l.talking().length, 1);
      l.tick(59999);
      A.deepEqual(ev, ["join", "talk"]);
      l.tick(60001);
      l.tick(70000);
      l.pose({ ...p, n: 3 }, 70001);
      l.bye({ ...p, why: "exit", n: 4 }, 71000);
      A.equal(l.pose({ ...p, n: 5 }, 75000), false);
      A.deepEqual(ev, ["join", "talk", "lost", "back", "leave"]);
    },
  );
  check(
    "Radio · minimizar no despide, un eco de la sesión vieja no rompe la nueva, el receptor sin canal no declara ausencias",
    () => {
      const ev = [],
        l = new LiveWatch((k) => ev.push(k)),
        p = { by: "Ada", name: "Ada", sid: id(5), n: 1, talk: false };
      l.pose(p, 0);
      l.bye({ ...p, n: 2, why: "away" }, 300);
      l.pose({ ...p, sid: id(6) }, 900);
      l.bye({ ...p, n: 3, why: "exit" }, 1000);
      l.suspend();
      l.tick(999999);
      A.deepEqual(ev, ["join"]);
      A.equal(l.talking().length, 0);
    },
  );
};
