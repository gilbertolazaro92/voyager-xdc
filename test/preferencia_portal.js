// Ajustes de un perfil nuevo, actualización y almacenamiento defectuoso. La partida no se toca.
const assert = require('node:assert/strict');
module.exports = function ({ m, check }) {
  const { GraphicsSettings } = m['src/core/effects.js'];
  const stage = { classList: { toggle() {} } };
  const key = 'voyager.graphics';
  function profile(raw) {
    const store = new Map([['partida de control', 'intacta']]);
    if (raw !== undefined) store.set(key, raw);
    const storage = { getItem: k => store.get(k) ?? null, setItem(k,v) { assert.equal(k,key);store.set(k,v); } };
    return { store, open: () => new GraphicsSettings(stage, {}, storage) };
  }
  check('portal: un perfil nuevo o sin una opción válida parte de Animado (1 s)', () => {
    for (const raw of [undefined, '{}', '{"portalMotion":"antiguo","zoom":120}', 'null', '{']) {
      const p = profile(raw), g = p.open();
      assert.equal(g.options.portalMotion, 'full');
      assert.equal(JSON.parse(p.store.get(key)).portalMotion, 'full');
      assert.equal(p.store.get('partida de control'), 'intacta');
    }
    const denied = { getItem() { throw Error('no disponible'); }, setItem() { throw Error('no disponible'); } };
    assert.equal(new GraphicsSettings(stage, {}, denied).options.portalMotion,'full');
  });
  check('gráficos: personalizar permite sub-1x y conserva controles independientes, FPS y modo adaptativo', () => {
    const p=profile(), renderer={resolutionScale:1,setResolutionScale(v){this.resolutionScale=v;}};
    const g=new GraphicsSettings(stage,{}, {getItem:k=>p.store.get(k)??null,setItem:(k,v)=>p.store.set(k,v)},'voyager.graphics',renderer);
    const cachedPreset=g.getPreset();assert.strictEqual(g.getPreset(),cachedPreset,'el perfil gráfico debe ser estable entre lecturas');
    g.setCustomOption('resolutionScale',.5);assert.notStrictEqual(g.getPreset(),cachedPreset,'un cambio debe invalidar el perfil memorizado');
    g.setCustomOption('cloudLayers',0);g.setCustomOption('maxParticles',20);
    g.setFpsCap(30);g.setAdaptiveTarget(45);g.setAdaptive(true);
    assert.equal(g.getPreset().resolutionScale,.5);assert.equal(g.getPreset().cloudLayers,0);assert.equal(g.getPreset().maxParticles,20);
    assert.equal(g.shouldRender(100),true);g.recordRender(100);assert.equal(g.shouldRender(120),false);assert.equal(g.shouldRender(134),true);
    const again=p.open();assert.equal(again.options.custom,true);assert.equal(again.getPreset().resolutionScale,.5);
    assert.equal(again.options.fpsCap,30);assert.equal(again.options.adaptive,true);assert.equal(again.options.adaptiveTarget,45);
    const { PixelRenderer }=m['src/core/renderer.js'],canvas={width:0,height:0,getContext(){return {setTransform(){},drawImage(){},imageSmoothingEnabled:false};}};
    const low=new PixelRenderer(canvas,480,270,.5);assert.equal(low.resolutionScale,.5);assert.equal(canvas.width,240);assert.equal(canvas.height,135);
    low.beginWorld(1.5);assert.equal(low.worldW,320);assert.equal(low.worldH,180);assert.equal(low.world.width,160);assert.equal(low.world.height,90);low.endWorld();
    const { GameEngine }=m['src/core/engine.js'];let updates=0,renders=0;g.lastPresented=0;g.lastRenderCheck=0;g.renderElapsed=0;const oldRAF=global.requestAnimationFrame;global.requestAnimationFrame=()=>{};
    try{const engine=new GameEngine({canvas:{},input:{endStep(){}},renderer:{beginFrame(){},endFrame(){}},graphics:g,step:.01});
      engine.running=true;engine.scene={update(){updates++;},render(){renders++;}};engine.frame(100);engine.frame(110);
      assert.equal(updates,1,'el límite de dibujo debe dejar avanzar la simulación fija');assert.equal(renders,1,'el límite debe saltar sólo el dibujo del segundo frame');
    }finally{global.requestAnimationFrame=oldRAF;}
    again.setPreset('alto');assert.equal(again.options.custom,false);assert.equal(again.getPreset().resolutionScale,2);
  });
  check('vista: 2D predeterminado, 3D persistente y valores inválidos seguros', () => {
    for (const raw of [undefined, '{}', '{"viewMode":"otro"}', 'null', '{']) {
      const p = profile(raw), g = p.open();
      assert.equal(g.options.viewMode, '2d');
      assert.equal(JSON.parse(p.store.get(key)).viewMode, '2d');
    }
    const p = profile('{"viewMode":"3d","zoom":130}'), g = p.open();
    assert.equal(g.options.viewMode, '3d');
    g.setViewMode('2d'); assert.equal(g.options.viewMode, '2d');
    g.setViewMode('3d'); g.setViewMode('desconocido');
    assert.equal(g.options.viewMode, '3d');
    assert.equal(p.open().options.viewMode, '3d');
    assert.equal(p.open().options.zoom, 130);
    assert.equal(p.store.get('partida de control'), 'intacta');
  });
  check('portal: actualizar y volver a abrir conserva los tres modos, calidad y zoom', () => {
    for (const v of ['system','reduce','full']) {
      const p = profile(JSON.stringify({ portalMotion:v, zoom:130, preset:'bajo' }));
      const g = p.open();
      assert.equal(g.options.portalMotion,v); assert.equal(g.options.zoom,130); assert.equal(g.options.preset,'bajo');
      const chosen = v === 'reduce' ? 'full' : 'reduce';g.setPortalMotion(chosen);g.setPortalMotion('desconocido');
      assert.equal(p.open().options.portalMotion,chosen);assert.equal(p.store.get('partida de control'),'intacta');
    }
  });
};
