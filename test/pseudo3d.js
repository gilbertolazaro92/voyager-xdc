// Prototipo pseudo-3D: proyección reversible, alcance y fallback sin DOM.
const assert = require('node:assert/strict');

module.exports = function ({ m, check, game = null, frames = null }) {
  const {
    Pseudo3DPresenter, pseudo3DProjection, projectPseudo3D, unprojectPseudo3D,
    pseudo3DEligible, pointerToWorldScreen,
  } = m['src/game/pseudo3d.js'];
  const near = (a, b, eps = 1e-7) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

  check('pseudo-3D: la proyección y su inversa conservan cielo y puntos del terreno', () => {
    const p = pseudo3DProjection(480, 270, 150);
    assert.deepEqual(projectPseudo3D(20, 100, p), { x: 20, y: 100 });
    for (const point of [{ x: 0, y: 150 }, { x: 240, y: 180 }, { x: 480, y: 270 }, { x: 120, y: 240 }]) {
      const visible = projectPseudo3D(point.x, point.y, p);
      const restored = unprojectPseudo3D(visible.x, visible.y, p);
      near(restored.x, point.x); near(restored.y, point.y);
    }
    const farLeft = projectPseudo3D(0, 151, p), farRight = projectPseudo3D(480, 151, p);
    const nearLeft = projectPseudo3D(0, 269, p), nearRight = projectPseudo3D(480, 269, p);
    assert.ok(nearRight.x - nearLeft.x > farRight.x - farLeft.x, 'la base cercana debe abrir el trapecio');
    for (const y of [151, 180, 220, 269]) {
      const left = projectPseudo3D(0, y, p), right = projectPseudo3D(480, y, p);
      assert.ok(left.x <= 0 && right.x >= 480, 'cada franja debe cubrir todo el ancho sin bordes artificiales');
    }
  });

  check('pseudo-3D: la preferencia global no activa órbita, interiores ni miniaturas', () => {
    const scene = {
      game: { graphics: { options: { viewMode: '2d' } }, renderer: { width: 480, height: 270, worldW: 480, worldH: 270 } },
      planet: {}, player: { x: 100, y: 180 }, ship: { aboard: false, spaceBlend: 0, inOrbit: false },
      cam: { x: 0, y: 0 }, horizonY: 150,
    };
    assert.equal(pseudo3DEligible(scene), false);
    scene.game.graphics.options.viewMode = '3d';
    assert.equal(pseudo3DEligible(scene), true);
    assert.equal(pseudo3DEligible(scene, true), false);
    scene.ship.inOrbit = true; assert.equal(pseudo3DEligible(scene), false);
    scene.ship.inOrbit = false; scene.inside = {}; assert.equal(pseudo3DEligible(scene), false);
    scene.inside = null; scene.yard = {}; assert.equal(pseudo3DEligible(scene), false);
    scene.yard = null; scene.ship.spaceBlend = 0.5; assert.equal(pseudo3DEligible(scene), false);
    scene.ship.spaceBlend = 0;
    const source = { x: 120, y: 220 }, p = pseudo3DProjection(480, 270, 150);
    const visible = projectPseudo3D(source.x, source.y, p);
    scene.pseudo3d = { lastProjection: null };
    assert.deepEqual(pointerToWorldScreen(scene, visible), visible,
      'sin un frame 3D presente, el puntero debe usar la imagen 2D');
    scene.pseudo3d.lastProjection = p;
    const restored = pointerToWorldScreen(scene, visible);
    near(restored.x, source.x); near(restored.y, source.y);
    scene.pseudo3d.lastProjection = pseudo3DProjection(240, 135, 75);
    assert.deepEqual(pointerToWorldScreen(scene, visible), visible,
      'una proyección de otro tamaño no debe aplicarse al frame actual');
  });

  check('pseudo-3D: el presentador dibuja franjas limitadas y cae a 2D sin DOM', () => {
    const oldDocument = globalThis.document;
    const makeContext = () => ({
      setTransform() {}, clearRect() {}, save() {}, restore() {}, fillRect() {},
      drawImage() {}, imageSmoothingEnabled: false, globalAlpha: 1, globalCompositeOperation: 'source-over',
    });
    const canvas = { width: 0, height: 0, getContext() { return this.ctx ||= makeContext(); } };
    globalThis.document = { createElement: () => canvas };
    const calls = [];
    const destination = makeContext();
    destination.drawImage = (...args) => calls.push(args);
    const scene = {
      horizonY: 150, cam: { x: 0, y: 0 }, player: { y: 180 }, ship: { aboard: false },
      renderScene(ctx, w, h) { assert.equal(w, 480); assert.equal(h, 270); return { x: 4, y: 5 }; },
    };
    try {
      const presenter = new Pseudo3DPresenter();
      assert.deepEqual(presenter.render(scene, destination, 480, 270), { x: 4, y: 5 });
      assert.ok(presenter.lastStrips > 0 && presenter.lastStrips <= 128);
      assert.ok(calls.length >= presenter.lastStrips, 'debe proyectar el cielo y las franjas');
      assert.equal(calls.some(a => a.length === 9 && a[2] === 150 && a[4] === 120), false,
        'no debe quedar una hoja 2D completa bajo el terreno');
      assert.ok(presenter.lastProjection);
      presenter.render(scene, destination, 480, 270, null, 2);
      assert.equal(canvas.width, 960);
      assert.equal(canvas.height, 540);
      assert.equal(presenter.lastProjection.w, 480, 'la proyección sigue en coordenadas lógicas');
      globalThis.document = undefined;
      let fallback = 0, lighting = 0;
      scene.renderScene = (ctx) => { assert.strictEqual(ctx, destination); fallback++; return { x: 8, y: 9 }; };
      assert.deepEqual(presenter.render(scene, destination, 480, 270, () => lighting++), { x: 8, y: 9 });
      assert.equal(fallback, 1);
      assert.equal(lighting, 0, 'la escena principal debe aplicar la iluminación 2D en fallback');
      assert.equal(presenter.lastProjection, null);
      assert.equal(presenter.lastStrips, 0);
    } finally {
      if (oldDocument === undefined) delete globalThis.document;
      else globalThis.document = oldDocument;
    }
  });

  if (game && frames) check('pseudo-3D: alternar la vista no modifica la partida serializada', () => {
    const priorMode = game.graphics.options.viewMode, priorCrew = game.crew.active;
    try {
      game.crew.active = null;
      game.startGame(null); frames(3);
      const scene = game.play, renderer = game.renderer;
      scene.inside = scene.yard = scene.air = scene.viaje = scene.returning = scene.supplyModal = null;
      scene.ship.inOrbit = false; scene.ship.spaceBlend = 0;
      game.graphics.setViewMode('3d');
      const before = JSON.stringify(scene.captureState());
      scene.renderWorld(renderer.ctx, renderer.worldW, renderer.worldH, false);
      assert.equal(scene.pseudo3DActive(), true);
      assert.ok(scene.pseudo3d.lastStrips > 0, 'la superficie debe usar el presentador 3D');
      assert.equal(JSON.stringify(scene.captureState()), before, 'render 3D modificó la partida');
      const projection = scene.pseudo3d.lastProjection, strips = scene.pseudo3d.lastStrips;
      scene.renderWorld(renderer.ctx, renderer.worldW, renderer.worldH, true);
      assert.strictEqual(scene.pseudo3d.lastProjection, projection, 'una captura auxiliar borró la proyección principal');
      assert.equal(scene.pseudo3d.lastStrips, strips, 'una captura auxiliar alteró el contador principal');
      game.graphics.setViewMode('2d');
      assert.equal(scene.pseudo3DActive(), false);
      scene.renderWorld(renderer.ctx, renderer.worldW, renderer.worldH, false);
      assert.equal(scene.pseudo3d.lastStrips, 0);
      assert.equal(scene.pseudo3d.lastProjection, null);
      assert.equal(JSON.stringify(scene.captureState()), before, 'render 2D modificó la partida');
    } finally {
      game.graphics.setViewMode(priorMode);
      game.crew.active = priorCrew;
    }
  });
};
