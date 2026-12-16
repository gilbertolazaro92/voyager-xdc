module.exports = ({ m, game, check }) => {
  const A = require("node:assert/strict"), Render = m["src/game/render.js"], Climate = m["src/game/orbital_climate.js"];

  check("1.7.6: los cuerpos lunares sin atmósfera no dibujan nubes; los planetas conservan su atmósfera", () => {
    const band = { near: 10, far: 100, inner: 40, outer: 70 };
    const moon = Climate.classifyBody({ kind: "luna", seed: 1 }, { dist: 50 }, band);
    const planet = Climate.classifyBody({ kind: "planeta", seed: 2 }, { dist: 50 }, band);
    A.equal(moon.hasAtmosphere, false);
    A.equal(planet.hasAtmosphere, true);

    const view = game.play.view, calls = [];
    const ctx = { globalAlpha: 1, save() {}, restore() {}, translate() {}, scale() {}, drawImage() { calls.push(1); } };
    view.drawClouds(ctx, 0, 0, "TEMPLATE", 1, { tipo: "lluvia", intensidad: 1, viento: 0, kind: "luna", atmosphere: true });
    A.equal(calls.length, 0, "el tipo luna debe suprimir nubes incluso si llega un indicador atmosférico inconsistente");
    view.drawClouds(ctx, 0, 0, "TEMPLATE", 1, { tipo: "lluvia", intensidad: 1, viento: 0, atmosphere: false });
    A.equal(calls.length, 0, "un cuerpo sin atmósfera tampoco debe dibujar nubes");
  });

  check("1.7.6: misma nube aprobada un 25% menor y ~35% menos cobertura en calma", () => {
    const view = game.play.view, all = view.clouds.flat(), max = Math.max(...all.map((c) => c.w));
    A.ok(max <= Math.ceil(150 * view.w / 320), "la capa más cercana debe respetar la reducción de tamaño");
    A.ok(all.every((c) => Number.isFinite(c.weight) && c.weight >= 0 && c.weight < 1));
    const calm = Render.cloudWeatherState({ tipo: "lluvia", intensidad: 0, viento: 0 });
    A.equal(calm.coverage, 0.65);
    A.equal(calm.scale, 0.75);
  });

  check("1.7.6: perfiles de lluvia, nieve, arena, ceniza y polvo responden a intensidad y viento", () => {
    const rain = Render.cloudWeatherState({ tipo: "lluvia", intensidad: 1, viento: 38 });
    const snow = Render.cloudWeatherState({ tipo: "nieve", intensidad: 1, viento: 0 });
    const sand = Render.cloudWeatherState({ tipo: "arena", intensidad: 1, viento: 0 });
    const ash = Render.cloudWeatherState({ tipo: "ceniza", intensidad: 1, viento: 0 });
    const dust = Render.cloudWeatherState({ tipo: "polvo", intensidad: 1, viento: 0 });
    A.ok(rain.coverage > sand.coverage);
    A.ok(snow.coverage > dust.coverage);
    A.ok(ash.yOffset > rain.yOffset && dust.yOffset > rain.yOffset);
    A.ok(rain.speed > snow.speed);
    A.ok(ash.opacity < rain.opacity);
  });

  check("1.7.6: el mal tiempo suma nubes de modo progresivo sin tocar sprite, bioma ni parallax", () => {
    const view = game.play.view, calls = [];
    const ctx = { globalAlpha: 1, save() {}, restore() {}, translate() {}, scale() {}, drawImage(img, x, y, w, h) { calls.push([x, y, w, h]); } };
    const sprite = view.cloudSprite, first = view.clouds[0][0];
    view.cloudForPalette({ cuerpo: "#e8f2ff", luz: "#ffffff", sombra: "#b9cfe8" });
    const tintCount = view.cloudTintCache.size;
    view.drawClouds(ctx, 0, 0, "TEMPLATE", 1, { tipo: "lluvia", intensidad: 0, viento: 0 });
    const calm = calls.length; calls.length = 0;
    view.drawClouds(ctx, 0, 0, "TEMPLATE", 1, { tipo: "lluvia", intensidad: 1, viento: 38 });
    const storm = calls.length;
    A.ok(storm > calm);
    A.equal(view.cloudSprite, sprite);
    A.equal(view.clouds[0][0], first);
    A.equal(view.cloudTintCache.size, tintCount);
  });
};
