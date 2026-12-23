/** Presets visuales y preferencias de rendimiento. La calidad nunca modifica la simulación. */
export const GRAPHICS_PRESET_IDS = Object.freeze(["ultrabajo", "bajo", "medio", "alto", "ultra", "supremo"]);
export const DEFAULT_GRAPHICS_PRESET = "alto";

const QUALITY_KEYS = Object.freeze(["resolutionScale", "starCount", "maxParticles", "cloudLayers", "ridgeLayers", "tileVariants", "glow", "sunHalo", "blend", "wind"]);
const DEFAULT_CUSTOM = Object.freeze({ resolutionScale: 1, starCount: 100, maxParticles: 116, cloudLayers: 3, ridgeLayers: 3, tileVariants: 3, glow: true, sunHalo: true, blend: true, wind: true });
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const num = (v, d, lo, hi) => Number.isFinite(Number(v)) ? clamp(Number(v), lo, hi) : d;
const bool = (v, d) => typeof v === "boolean" ? v : d;

export const GRAPHICS_PRESETS = Object.freeze({
  ultrabajo: Object.freeze({ id:"ultrabajo", label:"ULTRA BAJO", resolutionScale:1, starCount:30, particleMultiplier:.25, maxParticles:24, glow:false, detail:0, cloudLayers:0, ridgeLayers:1, tileVariants:1, blend:false, sunHalo:false, wind:false, summary:"1x - sin nubes ni adornos" }),
  bajo: Object.freeze({ id:"bajo", label:"BAJO", resolutionScale:1, starCount:50, particleMultiplier:.5, maxParticles:48, glow:false, detail:1, cloudLayers:1, ridgeLayers:2, tileVariants:1, blend:false, sunHalo:false, wind:true, summary:"1x - una capa de nubes" }),
  medio: Object.freeze({ id:"medio", label:"MEDIO", resolutionScale:2, starCount:70, particleMultiplier:.75, maxParticles:80, glow:false, detail:2, cloudLayers:2, ridgeLayers:3, tileVariants:2, blend:true, sunHalo:true, wind:true, summary:"2x - nubes y horizonte completo" }),
  alto: Object.freeze({ id:"alto", label:"ALTO", resolutionScale:2, starCount:100, particleMultiplier:1, maxParticles:116, glow:true, detail:3, cloudLayers:3, ridgeLayers:3, tileVariants:3, blend:true, sunHalo:true, wind:true, summary:"2x - tres capas y bloques variados" }),
  ultra: Object.freeze({ id:"ultra", label:"ULTRA", resolutionScale:3, starCount:126, particleMultiplier:1.35, maxParticles:164, glow:true, detail:4, cloudLayers:3, ridgeLayers:3, tileVariants:3, blend:true, sunHalo:true, wind:true, summary:"3x - resplandores y mas estrellas" }),
  supremo: Object.freeze({ id:"supremo", label:"ORIGINAL", resolutionScale:4, starCount:150, particleMultiplier:1.7, maxParticles:220, glow:true, detail:5, cloudLayers:3, ridgeLayers:3, tileVariants:3, blend:true, sunHalo:true, wind:true, summary:"4x - maximo detalle" }),
});

function cleanCustom(value, base = DEFAULT_CUSTOM) {
  const v = value && typeof value === "object" ? value : {};
  return {
    resolutionScale: Math.round(num(v.resolutionScale, base.resolutionScale, .5, 4) * 4) / 4,
    starCount: Math.round(num(v.starCount, base.starCount, 0, 150)),
    maxParticles: Math.round(num(v.maxParticles, base.maxParticles, 0, 220)),
    cloudLayers: Math.round(num(v.cloudLayers, base.cloudLayers, 0, 3)),
    ridgeLayers: Math.round(num(v.ridgeLayers, base.ridgeLayers, 0, 3)),
    tileVariants: Math.round(num(v.tileVariants, base.tileVariants, 1, 3)),
    glow: bool(v.glow, base.glow), sunHalo: bool(v.sunHalo, base.sunHalo),
    blend: bool(v.blend, base.blend), wind: bool(v.wind, base.wind),
  };
}

function adaptQuality(base, level) {
  const p = { ...base };
  if (level >= 1) p.resolutionScale = Math.max(.5, p.resolutionScale - .25 * Math.min(level, 4));
  if (level >= 2) {
    p.cloudLayers = Math.max(0, p.cloudLayers - Math.max(1, level - 1));
    p.maxParticles = Math.floor(p.maxParticles * (level >= 4 ? .45 : level >= 3 ? .65 : .8));
    p.starCount = Math.floor(p.starCount * (level >= 3 ? .7 : .85));
  }
  if (level >= 3) p.ridgeLayers = Math.max(0, p.ridgeLayers - (level - 2));
  if (level >= 4) { p.tileVariants = 1; p.glow = false; p.sunHalo = false; p.blend = false; p.wind = false; }
  p.performanceLevel = level;
  return p;
}

/** Ajustes individuales, guardados localmente y compatibles con partidas antiguas. */
export class GraphicsSettings {
  constructor(stage, canvas, storage = globalThis.localStorage, key = "voyager.graphics", renderer = null) {
    this.stage = stage; this.canvas = canvas; this.storage = storage; this.key = key; this.renderer = renderer;
    this.options = { preset:DEFAULT_GRAPHICS_PRESET, custom:false, customGraphics:null, zoom:100, portalMotion:"full", viewMode:"2d", adaptive:false, adaptiveTarget:60, fpsCap:0 };
    try {
      const saved = JSON.parse(storage?.getItem(key) || "{}");
      if (GRAPHICS_PRESET_IDS.includes(saved.preset)) this.options.preset = saved.preset;
      if (saved.custom === true) { this.options.custom = true; this.options.customGraphics = cleanCustom(saved.customGraphics, GRAPHICS_PRESETS[this.options.preset]); }
      if (["system","full","reduce"].includes(saved.portalMotion)) this.options.portalMotion = saved.portalMotion;
      if (["2d","3d"].includes(saved.viewMode)) this.options.viewMode = saved.viewMode;
      if (Number.isFinite(saved.zoom)) this.options.zoom = clamp(Math.round(saved.zoom),75,180);
      this.options.adaptive = saved.adaptive === true;
      if ([30,45,60].includes(saved.adaptiveTarget)) this.options.adaptiveTarget = saved.adaptiveTarget;
      if ([0,30,45,60].includes(saved.fpsCap)) this.options.fpsCap = saved.fpsCap;
    } catch {}
    this.performanceLevel = 0; this.pendingApply=false; this._presetCache=null; this.lastPresented = 0; this.lastRenderCheck=0; this.renderElapsed=0; this.sampleStart = 0; this.sampleFrames = 0;
    this.lowWindows = 0; this.highWindows = 0; this.fps = 0;
    this.apply(); this.save();
  }
  basePreset() {
    const p = GRAPHICS_PRESETS[this.options.preset] || GRAPHICS_PRESETS[DEFAULT_GRAPHICS_PRESET];
    return this.options.custom ? { ...p, ...cleanCustom(this.options.customGraphics, p), id:"custom", label:"PERSONALIZADO" } : p;
  }
  // Perfil estable: render y simulación pueden consultarlo muchas veces por segundo.
  getPreset() {
    if (!this._presetCache) this._presetCache=Object.freeze(adaptQuality(this.basePreset(),this.options.adaptive?this.performanceLevel:0));
    return this._presetCache;
  }
  setPreset(id) {
    if (!GRAPHICS_PRESET_IDS.includes(id)) throw new Error("Preset desconocido: " + id);
    this.options.preset=id; this.options.custom=false; this.options.customGraphics=null; this.performanceLevel=0; this.apply(); this.save();
  }
  setCustomOption(key, value) {
    if (!QUALITY_KEYS.includes(key)) throw new Error("Opción gráfica desconocida: " + key);
    if (!this.options.custom) { this.options.customGraphics = { ...this.basePreset() }; this.options.custom = true; }
    this.options.customGraphics = cleanCustom({ ...this.options.customGraphics, [key]:value }, this.basePreset());
    this.performanceLevel=0; this.apply(); this.save();
  }
  resetCustom() { this.options.custom=false; this.options.customGraphics=null; this.performanceLevel=0; this.apply(); this.save(); }
  cyclePreset(dir=1) { const i=GRAPHICS_PRESET_IDS.indexOf(this.options.preset), n=GRAPHICS_PRESET_IDS.length; this.setPreset(GRAPHICS_PRESET_IDS[(i+dir+n)%n]); }
  setAdaptive(enabled) { this.options.adaptive=!!enabled; this.performanceLevel=0; this.lowWindows=this.highWindows=0; this.apply(); this.save(); }
  setAdaptiveTarget(fps) { if (![30,45,60].includes(fps)) return; this.options.adaptiveTarget=fps; this.lowWindows=this.highWindows=0; this.save(); }
  setFpsCap(fps) { if (![0,30,45,60].includes(fps)) return; this.options.fpsCap=fps; this.lastPresented=0; this.lastRenderCheck=0; this.renderElapsed=0; this.save(); }
  setPortalMotion(id) { if (!["system","full","reduce"].includes(id) || this.options.portalMotion===id) return; this.options.portalMotion=id; this.save(); }
  setViewMode(id) { if (!["2d","3d"].includes(id) || this.options.viewMode===id) return; this.options.viewMode=id; this.save(); }
  rememberZoom(value) { const n=clamp(Math.round(value*100),75,180); if (Number.isFinite(n) && this.options.zoom!==n) { this.options.zoom=n; this.save(); } }
  save() { try { this.storage?.setItem(this.key,JSON.stringify(this.options)); } catch {} }
  resize(logicalWidth, logicalHeight) { this.renderer?.resize(logicalWidth,logicalHeight,this.getPreset().resolutionScale); }
  shouldRender(timestamp) {
    const cap=this.options.fpsCap;
    if (!cap) { this.lastRenderCheck=timestamp; this.renderElapsed=0; return true; }
    if (!this.lastRenderCheck) { this.lastRenderCheck=timestamp; return true; }
    const interval=1000/cap, elapsed=Math.max(0,timestamp-this.lastRenderCheck);
    this.lastRenderCheck=timestamp;
    this.renderElapsed=Math.min(interval*2,this.renderElapsed+elapsed);
    if (this.renderElapsed+0.25<interval) return false;
    this.renderElapsed=Math.max(0,this.renderElapsed-interval);
    return true;
  }
  recordRender(timestamp) {
    this.lastPresented=timestamp;
    if (!this.sampleStart) this.sampleStart=timestamp;
    this.sampleFrames++;
    const elapsed=timestamp-this.sampleStart;
    if (elapsed < 1000) return;
    this.fps=this.sampleFrames*1000/Math.max(1,elapsed);
    this.sampleFrames=0; this.sampleStart=timestamp;
    if (!this.options.adaptive) { this.lastPresented=timestamp; return; }
    const target=this.options.fpsCap ? Math.min(this.options.adaptiveTarget,this.options.fpsCap) : this.options.adaptiveTarget;
    this.onMeasure?.(this.fps);
    if (this.fps < target*.82) { this.lowWindows++; this.highWindows=0; }
    else if (this.fps >= target*.96) { this.highWindows++; this.lowWindows=0; }
    else { this.lowWindows=this.highWindows=0; }
    let next=this.performanceLevel;
    if (this.lowWindows >= 2) { next=Math.min(4,next+1); this.lowWindows=0; }
    else if (this.highWindows >= 6) { next=Math.max(0,next-1); this.highWindows=0; }
    if (next!==this.performanceLevel) { this.performanceLevel=next; this._presetCache=null; this.pendingApply=true; }
    this.lastPresented=timestamp;
  }
  prepareRender() { if(this.pendingApply)this.apply(); }
  apply() {
    this.pendingApply=false;
    this._presetCache=null;
    const p=this.getPreset();
    if (this.renderer && this.renderer.resolutionScale!==p.resolutionScale) this.renderer.setResolutionScale(p.resolutionScale);
    this.stage?.classList?.toggle("high-fx",p.glow);
    for (const id of GRAPHICS_PRESET_IDS) this.stage?.classList?.toggle("quality-"+id,!this.options.custom && id===this.options.preset);
  }
}
