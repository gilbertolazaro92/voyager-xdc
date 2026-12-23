import { gateEnter } from './guardian_gate.js';
import { millSerial } from './mill.js';
import { bindBook,bookRecord,bookStep } from './cabinet.js';
import { bookHUD,openBook } from './cabinet_ui.js';
import { courseBook, localLeg, footProof, flipCourse } from './course_log.js';
import { readReturns,returnFields } from './return_ledger.js';
import { loseSignal,stepDisconnect,maintainReturns,nearReturns,useReturn,visorReturn } from './return_field.js';
import { boxesArt,syncSuit,disconnectHUD } from './return_art.js';
/**
 * Escena de juego: un planeta generado proceduralmente, el explorador a pie y
 * Alondra para despegar, alcanzar orbita y volver a aterrizar.
 * El estado se puede capturar y restaurar en cualquiera de los tres espacios
 * de guardado (la generacion del planeta es determinista, asi que basta la
 * semilla y las posiciones).
 */
import { placeBeacon,beaconRecord,resumeBeaconSky,snowNotice,uncovered,beaconNear,useBeacon } from './ice_beacon.js';
import { beaconOutside,clippedSensor } from './ice_beacon_art.js';
import { fieldNotes,writeNotes,relayNote } from './field_notes.js';
import { firstSurvey, surveyOf, exposureAt } from './environment.js';
import { stepWorkLights,nightSurface } from './night_watch.js';
import { hullLights } from './night_art.js';
import { lampArea,lampStep } from './headlamp.js';
import { lowLuminosity } from './night_watch.js';
import { lampButton,lampButtonRect,caveLight } from './headlamp_art.js';
import { Soundscape } from './soundscape.js';
import { mineralCue } from './sound_events.js';
import { reactorRecord } from './reactor_model.js';
import {readFlightLog,flightFields,issueTicket,makeContact,beginBoarding,checkpoint,restoreLeg,unloadSalvage,heldSalvage,warpLabel} from './flight_route.js';
import {stepFlight,bindFlight,syncFlight} from "./flight_scene.js";
import {flightView} from "./flight_art.js";
import { blockadePlan, canLand, clearedPhases } from "./blockade.js";
import {alcaudonRecord,stepShipShield} from './alcaudon_model.js';
import { HEAT_YIELD, heatFacet, heatArt } from './thermoxite.js';
import { VESPERITE_YIELD, vesperFacet, vesperiteArt } from './vesperite.js';
import { amountOfVein, veinFacet } from './supply_logic.js';
import { placeVestiges, VESTIGES, ruinNear, cableNear, reservedSurface, fixedFoot } from './vestige_sites.js';
import { fillVestiges, saveVestiges, LOCKER_SIZE, openBox } from './vestige_chest.js';
import { FORCE_SECONDS, stepForce, forceProgress, forceMessage, forceReason } from './foe_siege.js';
import { ruinsOutside, ruinRoomArt } from './vestige_art.js';
import { restoreHab, STRUCTURE_TIME, ROOMS, atHab, enterHab, walkHab, insideNear, buriedFoot } from './habitat.js';
import { oreArt, fieldHabArt, habRoomArt } from './supply_art.js';
import { stepSupply, supplyPanel, cabinHUD } from './supply_ui.js';
import { focusBody, pinAt } from './pilot_radar.js';
import { Planet, TILE, BIOMES, THERMOXITE } from "./world.js";
import { PlanetRenderer } from "./render.js";
import { Pseudo3DPresenter, pseudo3DEligible, pointerToWorldScreen } from "./pseudo3d.js";
import { Player } from "./player.js";
import { Ship } from "./ship.js";
import { YardVisit } from "./yard_visit.js";
import { yardWorld, yardHUD } from "./yard_scene.js";
import { stepFort, allClear } from "./fort_watch.js";
import { makeFortress } from "./yard_plan.js";
import { cleanedRooms, fortGuards, canBoardFort, forceFortressWeapon, saveFortGuardHealth } from "./fort_inside.js";
import { makeWreck, wreckRecord, boardRecord, restoreBoard, knownSignal, radioRange, hearWreck, tuneWreck, moorStep } from './orbital_wreck.js';
import { flybyWreck, wreckInterior } from './wreck_art.js';
import { stepWatch } from './watch_room.js';
import { fieldLayout, homeHosts } from './field_layout.js';
import { drawOutpost, drawSiteLight } from "./selene_art.js";
import { LandingRadar } from "./landing_radar.js";
import { Hud, phaseLabel, contextualHint } from "./hud.js";
import { drawText } from "./assets.js";
import { SLOT_COUNT, AUTO_INDEX } from "./saves.js";
import { encodeVisited, decodeVisited } from "./saves.js";
import { surfaceStamp, addedSpan } from './surface_extent.js';
import { bornIn } from './save_file.js';
import { switchBank, eraseDialog, renderSlotPicker, renderSlotConfirm } from "./slots_ui.js";
import { clamp, wrap, wrapDelta, approach } from "./util.js";
import { snapDrill, nextDrill } from './drill_run.js';
import { quarryMark, tileBreakColors } from './land_strata.js';
import { makeBlockBurst, stepBlockBursts, drawBlockBursts } from "./harvest_fx.js";
import { drawVegetation, drawPlants, treeInReach, plantInReach, treeAtPoint, plantAtPoint, beginTreeBreak } from "./vegetation.js";
import { diagnostics } from "../core/diagnostics.js";
import { freshPack,updatePack,packBack,closePack } from './pack_ops.js';
import { PackPointer } from './pack_pointer.js';
import { CARGO_SLOTS, Inventory, ITEMS } from "./inventory.js";
import { attachSheet } from "./ice_sheet.js";
import { drawSheet } from "./ice_art.js";
import { stepLiquids } from "./water_flow.js";
import { surfaceWater, surfaceLava } from "./water_field.js";
import { drawLava, glowLava } from "./lava_art.js";
import { reliefSource,layRelief } from './cave_relief.js';
import { drawRelief } from './cave_relief_art.js';
import { grottoEyes } from './grotto_drip.js';
import { drawGrotto,grottoDrops } from './grotto_art.js';
import { visitGrotto,grottoRecord,restoreGrottoRim } from './grotto_field.js';
import { drawWater } from "./water_art.js";
import { pickTile, itemColor, TOOL_NAME, tileEnPunto, tileAlAlcance, tiempoPicado, tiempoRecoleccion } from "./mining.js";
import { drawLoot } from './salvage.js';
import { newWorkshop } from './supply_logic.js';
import { effectiveMiningMultiplier, shotLimit, suitStats } from './eva_upgrades.js';
import { applyBanco, bancoNotice, fortressTestFlags } from './banco.js';
import { drawRoster, shelter } from './patrol.js';
import { ScrewUnit, aimFire } from './field_combat.js';
import { drawPost } from './probe_art.js';
import { drawTool, drawRayo, puntaHerramienta, muzzleFlash } from "./tool.js";
import { cicloDia, HORAS_POR_SEGUNDO, applySolarLight } from "./render.js";
import { drawPrairie } from './prairie_art.js';
import { Weather } from "./weather.js";
import { Reentry } from "./reentry.js";
import { restoreChart,chartedSystem,chartState } from "./galaxy.js";
import { finishCrewJump, jumpQuote } from './jump_drive.js';
import { pendCard, readPlace, cardState, planCard, planWhy } from './place_card.js';
import { renderGalaxy,showGalaxy,backChart,galaxyHit,stepGalaxy } from "./galaxy_ui.js";
import { cuerpoInicial, visitables } from "./starsystem.js";
import { ChartGesture, surveyRows, dossier } from './atlas_chart.js';
import { renderStarMap, renderWarp } from "./starmap_ui.js";
import { fleetBadgeRect } from "./colony_chart.js";
import { renderInventory, inventorySummary } from "./inv_ui.js";

const GOLD = "#ffcf6b";
const CYAN = "#7ee7ef";

/** Flora que perdería su apoyo al excavar una celda y botín que soltaría. */
export function floraPlan(scene, tx, ty) {
  const p = scene.planet;
  const trees = (p.treesInColumn(tx) || []).filter(
    (t) => Math.floor(t.y / TILE) === ty,
  );
  const column = wrap(tx, p.widthTiles);
  const inColumn = p.plantsInColumn ? p.plantsInColumn(tx) :
    (p.plants || []).filter((q) => !q.talado && Math.floor(q.x / TILE) === column);
  const plants = inColumn.filter((q) => Math.floor(q.y / TILE) === ty);
  return {
    tx, ty, trees, plants,
    drops: [
      ...trees.map(() => ({ id: "wood", n: 2 })),
      ...plants.filter((q) => q.drop).map((q) => ({ id: q.drop, n: 1 })),
    ],
  };
}

/** Efectos de una flora cuyo botín ya ha sido entregado por la transacción. */
function applyFloraPlan(scene, plan) {
  for (const t of plan.trees) {
    beginTreeBreak(t, scene.time, scene.player.facing);
    scene.soltarFlyer({ tx: plan.tx, ty: plan.ty - 1 }, itemColor("wood"));
  }
  for (const q of plan.plants) {
    q.talado = 1;
    if (q.drop) scene.soltarFlyer({ tx: plan.tx, ty: plan.ty - 1 }, itemColor(q.drop));
  }
}

export class GameScene {
  constructor(game) {
    this.game = game;
    this.pseudo3d = new Pseudo3DPresenter();
    this.ear = new Soundscape(this);
    this.radar = new LandingRadar();
    this.hud = new Hud(game.renderer.width, game.renderer.height);
    this.planet = null;
    this.paused = false;
    this.pauseIndex = 0;
    this.pauseMode = "root";   // root | save
    this.slotIndex = 0;
    this.pendingSave = null;
    this.time = 0;
    this.hora = 10;
    this.pauseRects = [];
    this.slotRects = [];
    this.slotButtons = { back: null, del: null };
    this.slotPendiente = -1;     // espacio esperando el "¿sobreescribir?"
    this.slotConfirmOpcion = 0;  // 0 cancelar, 1 sobreescribir
    this.slotConfirmRects = null;
    this.skyAlt = 0;      // altitud suavizada que usa el cielo
    this.horizonY = null; // fila del horizonte, suavizada (evita bandazos)
    this.invOpen = false; // panel del inventario
    this.invUi = null;    // rectangulos del panel, para el dedo y el raton
    this.flyers = [];     // materiales volando hacia el saco
    this.blockBursts = []; // fragmentos visuales, efímeros y sin efecto de juego
    this.swing = 0;       // golpe de la herramienta: 1 recien dado, 0 en reposo
    this.drillRun = null; // gesto efímero: jamás se incluye en la partida
    this.minando = null;  // bloque que se esta rompiendo ahora mismo
    this.rayo = null;     // linea de la herramienta al bloque apuntado
    this.avisoLlenoEn = 0;
    this.sistema = null;  // sistema solar de la partida (sale de la semilla)
    this.yard = null;    // visita construida, excluyente con la superficie natural
    this.cuerpo = null;   // planeta o luna en el que se esta ahora
    this.inventario = null; // el saco: viaja con el explorador de cuerpo en cuerpo
    this.progreso = {};   // lo hecho en cada cuerpo, guardado por id
    this.mapaAbierto = false;
    this.mapIndex = 0;
    this.mapRects = [];
    this.survey=null;
    this.pack=freshPack();
    this.packPointer=new PackPointer(game.canvas,()=>this.invOpen?this.invUi:null,()=>game.renderer);
    this.gesture=new ChartGesture(game.canvas,()=>this.mapaAbierto,(x,y)=>this.chartHit(x,y),()=>game.renderer);
    this.viaje = null;    // animacion de viaje rapido en curso
  }

  enter(engine) {
    const { state } = this.game;
    const save = this.pendingSave,
      fortressTest = this.game.devFortressTest === true;
    this.game.devFortressTest = false;
    this.createdWith=save?bornIn(save):this.game.version;
    this.loadedImport=this.game.saves.importedIndex(save);
    this.air=null;this.rigSeen=save?.rigSeen===true;
    this.pendingSave = null;this.erase=null;this.slotPendiente=-1;this.invIndex=0;
    // el sistema sale de la semilla de la partida: no se guarda, se recalcula
    const chart=restoreChart(state.seed,save);this.atlas=chart.atlas;this.starId=chart.here;this.navMark=Object.hasOwn(this.atlas.byId,save?.galaxy?.mark)?save.galaxy.mark:null;this.distant=chart.away;this.galView=null;
    this.returns=readReturns(save?.returns);this.returning=null;this.returnIndex=null;this.returnRetry=null;this.returnEchoes=[];
    this.millCount=millSerial(save?.millCount);this.course=courseBook(save?.course);this.flightLog=readFlightLog(this,save);this.legBase=null;
    // 1.5.0 · coordenadas del hilo privado: si venían con la ficha, se recuerdan
    // hasta que la nave esté en órbita; entonces llegan en mano, no por correo.
    this.placePend=readPlace(save?.placePend);
    this.progreso = { ...(save?.progreso || {}) }; // La copia activa, nunca la de otra ranura.
    this.sistema=chartedSystem(this.atlas.byId[this.starId],state.planetType,this.progreso,save);
    this.workshop=newWorkshop(save?.workshop);this.sia=new ScrewUnit(save?.equipo,shotLimit(this.workshop.levels));this.reactor=reactorRecord(save?.reactor);this.alcaudon=alcaudonRecord(save?.alcaudon);
    this.book=null;this.bookDirty=false;this.inventario = new Inventory();
    this.bodega = new Inventory(null,CARGO_SLOTS);
    this.pack=freshPack();this.packPointer.reset();
    this.mapaAbierto = false;
    this.viaje = null;
    this.audioInWater = null;
    this.audioLavaSizzle = 0;
    this.audioLavaFlip = 0;
    this.audioSwimStroke = 0;
    const entry=save?.entry?.v===1?save.entry:null;
    // 1.6.3 · Una partida guardada dentro de la fortaleza se reanuda allí; la órbita es el resto.
    this.fortVisitResume = save?.fortVisit && save?.cuerpo
      ? { v: save.fortVisit, player: save.player || {}, fuel: save.ship?.fuel }
      : null;
    const enFort = !!this.fortVisitResume;
    this.cargarCuerpo(cuerpoInicial(this.sistema, save && save.cuerpo), !!entry && !enFort, entry, save);
    this.paused = false;
    this.pauseMode = "root";
    this.invOpen = false;
    this.invUi = null;
    this.game.touch.setActive(true);
    this.time = 0;
    if (save) {
      if(entry){this.inventario.load(save.inventory);this.bodega.load(save.cargo);this.time=Number.isFinite(save.elapsed)?save.elapsed:0;this.hora=Number.isFinite(save.hora)?save.hora:10;}
      else this.applyState(save);
      this.landfall=this.yard?0:Math.max(1,footProof(this.progreso[this.cuerpo.id]),(!entry&&!this.ship.mooredWreck&&this.ship.state==='landed')?2:1);
      this.lampOn=save.headlamp===true && !!lampArea(this);
      if(restoreLeg(this,save))bindFlight(this,false);
      this.hud.toast(this.game.i18n.t("loaded"), CYAN, 2.6);
    } else {
      this.hud.toast(this.game.i18n.t("arrival", { name: this.planet.name }), CYAN, 3.4);
    }
    bindBook(this,save?.wiki);
    // 1.6.6 · Banco de pruebas: lo marcado en el menú principal se aplica aquí,
    // al empezar o cargar, nunca a una expedición que ya estaba en marcha.
    const banco=applyBanco(this,fortressTest?fortressTestFlags():undefined);
    if(fortressTest){
      const target=this.sistema.bodies.find(b=>b.kind==="planeta"&&b.fortress)||this.sistema.bodies.find(b=>b.kind==="planeta");
      if(target){
        // En el caso excepcional de un sistema de un solo planeta, el modo de prueba
        // marca el cuerpo sólo en esta partida efímera para poder abrir F0.
        target.fortress=true;
        this.cuerpo=target;
        if(this.fondeaFortaleza(true))this.hud.toast(this.game.i18n.language==="en"?"F0 TEST · EVA + SHRIKE MAXED":"F0 · PRUEBA · EVA Y ALCAUDÓN AL MÁXIMO",GOLD,4.2);
      }
    }else if(banco.length)this.hud.toast(bancoNotice(banco,this.game.i18n),GOLD,4.2);
    if(this.game.crew?.active)this.game.crew.resumeScene(this,save);
  }

  /**
   * Genera el planeta o la luna indicada y coloca al explorador y a Alondra en
   * su punto de aterrizaje. Con `enOrbita` la nave aparece en el espacio, que
   * es como se llega al viajar desde otro cuerpo.
   */
  cargarCuerpo(cuerpo, enOrbita = false, entryCrew=null, legacy=null) {
    this.game.controls.resetJetHold();
    this.ear.leave();
    // Solo el salto entre cuerpos transporta estos recursos; una partida nueva no hereda nada.
    const crew = entryCrew || enOrbita && { health:this.player.health, shield:this.player.shield,
      returnGrace:this.player.returnGrace||0,shieldRechargeDelay:this.player.shieldRechargeDelay, jetFuel:this.player.jetFuel, fuel:this.ship.fuel };
    if(this.game.crew?.active&&!this.game.crew.loading)this.game.crew.fleet.snapshot(this);
    this.nightRig=null;this.lampOn=false;this.hud.lampRect=this.game.touch.lampRect=null;
    this.wreck=null;this.ruins=[];this.locker=new Inventory(null,LOCKER_SIZE);
    // 1.6.3 · Reanudar dentro de la estación fortaleza: se vuelve a su cubierta, no a la
    // órbita. El plano es el del cuerpo, así que se regenera en vez de guardarse entero.
    const fortVisit = this.fortVisitResume && cuerpo.fortress ? this.fortVisitResume : null;
    this.fortVisitResume = null;
    if (fortVisit) {
      this.cuerpo = cuerpo;
      this.yard = new YardVisit(makeFortress(cuerpo, this.sistema.seed), null, this.inventario, this.bodega, null, this.workshop.levels, cuerpo, this.progreso[cuerpo.id]);
      this.yard.restore(fortVisit.v);
      // El traje y la nave vuelven con la vida y el combustible que traían al guardar.
      const pv = this.yard.eva;
      for (const [k, hi] of Object.entries({ health: pv.maxHealth, shield: pv.maxShield, jetFuel: pv.maxJet, shieldRechargeDelay: 4 }))
        if (Number.isFinite(fortVisit.player?.[k])) pv[k] = clamp(fortVisit.player[k], 0, hi);
      if (Number.isFinite(fortVisit.fuel)) this.yard.ship.fuel = clamp(fortVisit.fuel, 0, 100);
      this.yard.eva.livery = this.yard.ship.livery = this.game.crew?.liveryNow?.() ?? (this.game.crew?.livery || null);
      this.planet = this.view = this.clima = this.reentrada = this.post = this.site = this.field = null;
      this.player = this.yard.eva; this.ship = this.yard.ship; this.visited = null;
      this.orbitReached = true; this.cam = { x: 0, y: 0 };
      this.hud.toasts.length = 0;
      this.game.touch.yardKeys = this.game.touch.yardButtons = null;
      forceFortressWeapon(this.sia); closePack(this); this.invIndex = 0;
      return;
    }
    this.landfall=cuerpo.kind==='estacion'?0:Math.max(enOrbita?1:2,footProof(this.progreso[cuerpo.id]));
    this.cuerpo = cuerpo;this.fauna=null;this.hab=this.inside=this.supplyModal=null;this.veins=[];this.heatVeins=[];this.vesperVeins=[];
    this.radar.reset();
    this.yard=null;this.game.touch.yardKeys=null;this.game.touch.yardButtons=null;
    this.envSince = null;
    if(cuerpo.kind==='estacion'){
      this.flightLog.lastPort=this.starId;
      this.planet=this.view=this.clima=this.reentrada=this.post=this.site=this.field=null;
      this.yard=new YardVisit(cuerpo,crew,this.inventario,this.bodega,this.progreso[cuerpo.id]?.seen,this.workshop.levels);
      this.yard.eva.livery=this.yard.ship.livery=this.game.crew?.liveryNow?.() ?? (this.game.crew?.livery || null);
      this.player=this.yard.eva;this.player.returnGrace=clamp(crew?.returnGrace||0,0,3);this.ship=this.yard.ship;this.orbitReached=true;this.cam={x:0,y:0};
      this.visited=null;this.sia.interrupt();this.sia.padAim=null;this.game.touch.siaRect=null;
      this.clearDrill();this.padCursor=null;this.game.touch.fireTouch=false;
      this.hud.toasts.length=0;this.hud.packButton=this.hud.toolRect=null;this.flyers.length=this.blockBursts.length=this.swing=0;
      this.mapaAbierto=false;this.survey=this.chartUi=null;closePack(this);this.invIndex=0;return;
    }
    this.planet = new Planet(cuerpo);
    this.consoleHeld = false;this.padCursor=null;
    const parent = cuerpo.kind === "luna" ? this.sistema.porId[cuerpo.parent] : null;
    const moons = cuerpo.kind === "planeta"
      ? (cuerpo.moons || []).map((id) => this.sistema.porId[id]).filter(Boolean)
      : [];
    const celestialSky = {
      star: this.sistema.star,
      band: this.sistema.band,
      solarBody: parent || cuerpo,
      moons,
      fortress: cuerpo.fortress === true,
    };
    this.view = new PlanetRenderer(this.planet, this.game.renderer.width, this.game.renderer.height, parent, celestialSky);
    this.player = new Player(this.planet, this.planet.spawnX, this.planet.spawnY,this.workshop.levels);
    this.player.foley = (id,k,side) => this.ear.suit(id,k,side);
    this.player.inventory = this.inventario;   // el saco no se pierde al viajar
    this.ship = new Ship(this.planet, this.planet.spawnX + 6 * TILE);
    this.player.livery=this.ship.livery=this.game.crew?.liveryNow?.() ?? (this.game.crew?.livery || null);
    this.ship.cargo=this.bodega;  // el modelo de vuelo se recrea por cuerpo; la bodega es de la expedición
    closePack(this);this.invIndex=0;
    this.player.carrier=this.ship;
    const p=this.planet;Object.assign(this,fieldLayout(this.sistema,cuerpo,p,this.ship));
    this.field.refuge=(x,y)=>shelter(this,x,y);
    this.sia.interrupt();this.sia.padAim=null;this.game.touch.siaRect=null;
    this.clearDrill();
    this.audioInWater = null;
    this.audioLavaSizzle = 0;
    this.audioSwimStroke = 0;
    this.visited = new Uint8Array(this.planet.widthTiles);
    this.orbitReached = false;
    this.cam = { x: this.player.x - 160, y: this.player.y - 90 };
    this.skyAlt = 0;
    this.horizonY = null;
    this.flyers.length = 0;
    this.swing = 0;
    this.hud.toasts.length = 0;
    this.mapaAbierto = false;
    this.clima = new Weather(this.planet, this.game.renderer.width, this.game.renderer.height);
    this.reentrada = new Reentry(this.ship);
    const own=this.progreso[cuerpo.id];
    // 1.6.2 · El bloqueo orbital vive en la ficha del mundo. Se aparta antes de montar el
    // terreno (que reescribe la ficha) y se devuelve al final del montaje.
    const fases=Array.isArray(own?.cleared)?own.cleared:null;
    this.envSince = firstSurvey(own, legacy, this.game.version);
    this.wreck=makeWreck(this.sistema,cuerpo,this.starId,own?.wreck);
    p.ruins=this.ruins=fillVestiges(placeVestiges(this,own,legacy,this.starId==='G00'&&!own?.vestiges?homeHosts(this):null),cuerpo.seed);
    const resuming=!!legacy && !(entryCrew && legacy.entry?.firstSurface===true && !own);
    // Un diario de Orillas (0.53.9) lleva firstSurface pero NO un sello de anchura: recrear aquella llegada.
    const shores=!!addedSpan(cuerpo) || (!resuming && entryCrew && legacy?.version==='0.53.9');
    if(own||resuming)this.fauna?.settle(this,own,resuming);
    const surveyed=Object.hasOwn(this.progreso,cuerpo.id);
    const natural=reliefSource(p,own,resuming||surveyed);
    restoreGrottoRim(p,own);
    this.aplicarProgreso(cuerpo);
    if(this.game.crew?.active){this.game.crew.fleet.mount(this);this.game.crew.ground.mount(this);}
    // El relieve, las ruinas y cada excavación se restauran ANTES que el líquido.
    p.water = surfaceWater(this,own,resuming,shores);
    p.lava = surfaceLava(this,own,resuming,shores);
    p.sheet = attachSheet(p,own,resuming);
    if(shores && !own && !resuming)this.fauna?.settle(this,null,false);
    if(!this.game.crew?.active && this.hab && own?.locker)this.locker.load(own.locker);
    // 1.6.4 · En la fortaleza se ignora cualquier guarnición guardada por una partida anterior:
    // el suelo vuelve a estar entero cada vez que se aterriza.
    this.field.restoreVisit(cuerpo.fortress?null:this.progreso[cuerpo.id]?.patrol,enOrbita);
    // Una mina nueva puede cambiar el mejor amarre. En la vuelta, reservar primero el mástil ya guardado.
    if(surveyed)p.beacon=placeBeacon(this,own,legacy,true);
    this.ship.x=this.ship.berth(this.ship.x);
    if(!surveyed)p.beacon=placeBeacon(this,null,legacy,false);
    p.notes=fieldNotes(this,own,legacy,surveyed);
    p.grotto=visitGrotto(this,own,resuming||surveyed);
    p.relief=layRelief(p,natural,p.grotto);
    if(p.water&&!p.sheet&&p.grotto?.beds.length)p.sheet=attachSheet(p,own,resuming);
    resumeBeaconSky(this,own?.iceBeacon);
    if (enOrbita) {
      this.player.returnGrace=clamp(crew?.returnGrace||0,0,3);
      this.ship.fuel = crew.fuel;
      for (const k of ["health","shield","shieldRechargeDelay","jetFuel"]) this.player[k] = crew[k];
      this.ship.arrive(this.player);
      this.reentrada.desdeEspacio = true;
      this.cam.x = wrap(this.ship.x - this.game.renderer.worldW/2, this.planet.width);
      this.cam.y = this.ship.y - this.ship.h*.45 - this.game.renderer.worldH/2;
      this.skyAlt = this.ship.altitude;
      this.orbitReached = true;
      this.markVisited(this.ship.x);
    } else {
      this.ship.y=this.ship.floorY;
      this.player.putOnSurface(this.ship.doorFoot-18);
      this.cam.x=wrap(this.player.x-this.game.renderer.worldW/2,this.planet.width);
      this.cam.y=this.player.y-19-this.game.renderer.worldH/2;
      this.markVisited(this.player.x);
    }
    // 1.6.2 · La ficha recién montada se queda con las fases que ya tenía el mundo.
    if (fases) this.progreso[cuerpo.id] = { ...this.progreso[cuerpo.id], cleared: fases };
  }

  exit() {this.game.touch.lampRect=this.hud.lampRect=null;this.game.settings?.close();this.game.controls.resetJetHold();this.ear.leave();this.game.audio.clear();this.game.touch.yardKeys=this.game.touch.yardButtons=null;this.game.touch.siaRect=null;this.game.touch.fireTouch=false;this.sia?.interrupt();this.clearDrill();this.audioInWater=null;this.audioLavaSizzle=0;}

  /** La pantalla cambio de tamano: el clima dibuja con estas medidas. */
  resize(w, h) {
    this.hud.w=w;this.hud.h=h;
    if (this.view) this.view.resize(w, h);
    if (this.clima) this.clima.resize(w, h);
  }

  respawnPlayer() { return loseSignal(this); }

  // ------------------------------------------------------------------ guardado

  capturedPlanetName() { return this.cuerpo?.name || "?"; }

  /** Estado serializable de la partida actual. */
  captureState() {
    const p = this.player, s = this.ship;
    if(this.yard)return {...returnFields(this),millCount:this.millCount,wiki:bookRecord(this),course:courseBook(this.course),galaxy:chartState(this),createdWith:this.createdWith,version:this.game.version,actorSchema:2,seed:this.game.state.seed,planetType:this.game.state.planetType,
      cuerpo:this.cuerpo.id,planetName:this.cuerpo.name,explored:this.yard.roomCount/Math.max(1,this.yard.def.rooms.length),orbitReached:true,elapsed:this.time,hora:this.hora,
      equipo:this.sia.save(),workshop:newWorkshop(this.workshop),reactor:reactorRecord(this.reactor),alcaudon:alcaudonRecord(this.alcaudon),rigSeen:!!this.rigSeen,...flightFields(this),inventory:this.inventario.toJSON(),cargo:this.bodega.toJSON(),progreso:this.todoElProgreso(),
      // 1.6.3 · La fortaleza se guarda como visita propia (`fortVisit`); el astillero solar sigue en `yard`.
      ...(this.yard.def?.fortress?{fortVisit:this.yard.snapshot()}:{yard:this.yard.snapshot()}),player:{health:p.health,shield:p.shield,jetFuel:p.jetFuel,shieldRechargeDelay:p.shieldRechargeDelay},ship:{fuel:s.fuel}};
    return {
      createdWith:this.createdWith,
      version: this.game.version || "0.0.0",
      ...returnFields(this),millCount:this.millCount,wiki:bookRecord(this),course:courseBook(this.course),galaxy:chartState(this),actorSchema: 2,
      seed: this.game.state.seed,
      planetType: this.game.state.planetType,
      reentryFromSpace: this.reentrada.desdeEspacio,
      ...(this.lampOn&&lampArea(this)?{headlamp:true}:{}),
      planetName: this.planet.name,
      explored: this.explored(),
      orbitReached: this.orbitReached,
      elapsed: this.time,
      hora: this.hora,
      visited: encodeVisited(this.visited),
      visitedLen: this.visited.length,
      inventory: this.player.inventory.toJSON(),
      cargo:this.bodega.toJSON(),
      equipo:this.sia.save(),workshop:newWorkshop(this.workshop),reactor:reactorRecord(this.reactor),alcaudon:alcaudonRecord(this.alcaudon),rigSeen:!!this.rigSeen,...flightFields(this),
      talados: this.encodeChopped(),
      recogidas: this.encodePicked(),
      plantados: this.encodePlanted(),
      excavado: this.encodeExcavated(),
      cuerpo: this.cuerpo ? this.cuerpo.id : null,
      progreso: this.todoElProgreso(),
      ...(this.inside?.orbital?{wreckVisit:boardRecord(this)}:this.inside?{[this.inside.site?'ruinVisit':'habVisit']:{seed:this.sistema.seed,body:this.cuerpo.id,room:this.inside.room,x:this.inside.x,dir:this.inside.dir,...(this.hab?.claim?{claim:this.hab.claim,doorX:this.hab.x-56}:{}),...(this.inside.site?{site:this.inside.site}:{})}}:{}),
      player: p.snapshot(), ship: s.snapshot(),
    };
  }

  /** Restaura una partida sobre el planeta ya generado. */
  applyState(save) {
    if (!save) return;
    const p = this.player, s = this.ship;
    if(this.yard){
      this.inventario.load(save.inventory);this.bodega.load(save.cargo);this.yard.restore(save.yard);p.returnGrace=clamp(Number(save.player?.returnGrace)||0,0,3);
      for(const [k,hi] of Object.entries({health:p.maxHealth,shield:p.maxShield,jetFuel:p.maxJet,shieldRechargeDelay:4}))if(Number.isFinite(save.player?.[k]))p[k]=clamp(save.player[k],0,hi);
      if(Number.isFinite(save.ship?.fuel))s.fuel=clamp(save.ship.fuel,0,100);
      this.time=Number.isFinite(save.elapsed)?save.elapsed:0;this.hora=Number.isFinite(save.hora)?save.hora%24:10;return;
    }
    if (save.visited) {
      const bytes = decodeVisited(save.visited, this.visited.length);
      if (bytes) this.visited.set(bytes);
    }
    if (save.inventory) this.player.inventory.load(save.inventory);
    this.bodega.load(save.cargo); // ranura anterior sin bodega: vacía, nunca se hereda la de otra partida
    if (save.talados) this.decodeChopped(save.talados);
    if (save.recogidas) this.decodePicked(save.recogidas);
    if (save.plantados) this.decodePlanted(save.plantados);
    // los campos sueltos son los del cuerpo actual, asi que coinciden con lo
    // que ya ha restaurado cargarCuerpo; en las partidas de antes del sistema
    // solar son la unica copia que existe
    if (save.excavado) this.decodeExcavated(save.excavado);
    // El terreno editado se restaura antes de resolver apoyos y pasarela.
    p.restore(save.player); s.restore(save.ship,save.actorSchema||0);
    const hv=save.habVisit;
    if(this.hab && s.free && (!this.game.crew?.active||hv?.claim===this.hab.claim) && hv?.seed===this.sistema.seed && hv.body===this.cuerpo.id && ['lock','bunk'].includes(hv.room)&&Number.isFinite(hv.x)){
      this.inside={room:hv.room,x:clamp(hv.x,14,ROOMS[hv.room].width-14),dir:hv.dir===-1?-1:1,walk:0,phase:0,flash:.2};}
    if(this.game.crew?.active&&hv&&s.free&&!this.inside&&Number.isFinite(hv.doorX))p.putOnSurface(hv.doorX);
    const rv=save.ruinVisit;
    if(!this.inside&&s.free&&rv?.seed===this.sistema.seed&&rv.body===this.cuerpo.id&&Number.isFinite(rv.x)&&this.ruins.some(q=>q.id===rv.site&&q.kind===rv.room)){
      this.inside={site:rv.site,room:rv.room,x:clamp(rv.x,14,ROOMS[rv.room].width-14),dir:rv.dir===-1?-1:1,walk:0,phase:0,flash:.2};}
    if(!this.inside && save.wreckVisit)restoreBoard(this,save.wreckVisit);
    if(!save.actorSchema && s.free)p.resolveStance();
    if (s.aboard) {p.scorch=null;p.inLava=false;p.x=s.x; p.y=s.y-19.2; p.vx=p.vy=p.power=0;}
    this.reentrada.desdeEspacio = !!save.reentryFromSpace || s.inOrbit;
    this.skyAlt = s.aboard || s.mooredWreck ? s.altitude : 0;
    this.orbitReached = !!save.orbitReached;
    this.time = Number.isFinite(save.elapsed) ? save.elapsed : 0;
    this.hora = Number.isFinite(save.hora) ? save.hora % 24 : 10;
    const r0 = this.game.renderer;
    this.cam.x = wrap((this.ship.aboard ? this.ship.x : this.player.x) - r0.worldW / 2, this.planet.width);
    this.cam.y = (s.aboard ? s.y-s.h*.45 : p.y-20) - r0.worldH/2;
  }

  /**
   * Los arboles talados se guardan como una cadena de indices: el dibujo se
   * regenera siempre igual a partir de la semilla, asi que solo hace falta
   * saber cuales se han caido.
   */
  encodeChopped() {
    if (!this.planet.trees) return "";
    const out = [];
    for (let i = 0; i < this.planet.trees.length; i++) if (this.planet.trees[i].talado) out.push(i);
    return out.join(",");
  }

  decodeChopped(txt) {
    if (!this.planet.trees || !txt) return;
    for (const trozo of String(txt).split(",")) {
      const i = parseInt(trozo, 10);
      if (Number.isInteger(i) && i >= 0 && i < this.planet.trees.length) this.planet.trees[i].talado = 1;
    }
  }

  /**
   * Miniatura de 96x54 para el espacio de guardado. No vale copiar el canvas
   * del juego: en ese momento esta dibujado el menu de pausa encima, y la
   * miniatura salia del menu en lugar del planeta. Se vuelve a pintar el
   * escenario en un lienzo aparte, sin interfaz, y luego se reduce.
   */
  /**
   * Devuelve a un cuerpo recien generado lo que el jugador ya habia hecho en
   * el: columnas vistas, arboles talados y huecos excavados. Se llama tanto
   * al viajar como al cargar una partida.
   */
  aplicarProgreso(cuerpo) {
    const propio = cuerpo && this.progreso ? this.progreso[cuerpo.id] : null;
    if (!propio) return;
    const bytes = decodeVisited(propio.visitado, this.visited.length);
    if (bytes) this.visited.set(bytes);
    this.decodeChopped(propio.talados);
    this.decodePicked(propio.recogidas);
    this.decodePlanted(propio.plantados);
    this.decodeExcavated(propio.excavado);
    this.player.trail.load(propio.huellas);
    if(this.site) this.site.load(propio.selene);
    this.post?.load(propio.sonda);
    this.planet.habitation=this.hab=this.game.crew?.active?null:restoreHab(this,propio.hab);
    if (Number.isFinite(propio.hora)) this.hora = propio.hora % 24;
  }

  /** Lo que se ha hecho en el cuerpo actual: columnas vistas, talas y huecos. */
  progresoActual() {
    // 1.6.2 · Las fases del bloqueo orbital se ganan en órbita y viven en la misma ficha:
    // el estado vivo no las conoce, así que se arrastran desde lo ya guardado del cuerpo.
    const clear = this.progreso?.[this.cuerpo?.id]?.cleared;
    const inside = this.progreso?.[this.cuerpo?.id]?.inside;
    // 1.6.3 · Las salas limpias y los cofres abiertos se ganan DENTRO de la estación y
    // viajan en la misma ficha, con la misma regla que las fases del bloqueo.
    const siege = { ...(Array.isArray(clear) ? { cleared: clear } : {}),
      ...(inside && typeof inside === "object" ? { inside } : {}) };
    if(this.yard)return {...siege, seen:[...this.yard.seen]};
    const frost=this.planet.sheet?.snapshot();
    return {
      ...siege,
      surface:surfaceStamp(this.cuerpo),
      ...(this.planet.relief?{relief:{...this.planet.relief.stamp}}:{}),
      ...(this.planet.grotto?{grotto:grottoRecord(this.planet.grotto)}:{}),
      ...(this.planet.notes?{fieldNotes:writeNotes(this)}:{}),
      ...(this.planet.beacon?{iceBeacon:beaconRecord(this)}:{}),
      ...(Number.isInteger(this.fauna?.pocketTx)?{pocketTx:this.fauna.pocketTx}:{}),
      ...(this.envSince ? {envSince:this.envSince} : {}),
      ...(frost?{frost}:{}),
      ...(this.heatVeins.length?{thermal:this.heatVeins.reduce((n,q)=>n+(this.planet.tileAt(q.tx,q.ty)===THERMOXITE?HEAT_YIELD:0),0)}:{}),
      ...(this.planet.water ? {water:this.planet.water.snapshot()} : {}),
      ...(this.planet.lava ? {lava:this.planet.lava.snapshot()} : {}),
      landfall:this.landfall,visitado: encodeVisited(this.visited),
      huellas: this.player.trail.save(),
      vestiges:saveVestiges(this),
      ...(this.wreck?.heard?{wreck:wreckRecord(this.wreck)}:{}),
      ...(this.game.crew?.active?{crewLandfall:this.landfall}:{}),
      ...(this.hab&&!this.game.crew?.active?{hab:{...this.hab,feet:[...this.hab.feet]},locker:this.locker.toJSON()}:{}),
      ...(this.site ? {selene:this.site.save()} : {}),
      ...(this.post ? {sonda:this.post.save()} : {}),
      // 1.6.4 · La guarnición de una fortaleza se regenera al volver: no se apunta. El resto de
      // mundos conserva el registro de siempre, con lo abatido y la oleada.
      ...(this.field?.robots.length && !this.cuerpo?.fortress ? {patrol:this.field.saveVisit()} : {}),
      talados: this.encodeChopped(),
      recogidas: this.encodePicked(),
      plantados: this.encodePlanted(),
      excavado: this.encodeExcavated(),
      hora: this.hora,
    };
  }

  /**
   * El progreso de todos los cuerpos visitados, con el actual refrescado en
   * el ultimo momento (si no, al guardar se perderia lo hecho desde el viaje).
   * 1.6.2 · El refresco mezcla: el bloqueo orbital del cuerpo se apunta desde la órbita, donde el
   * mundo todavía no tiene relieve ni terreno, y sobrescribirlo borraría las fases ganadas.
   */
  todoElProgreso() {
    const out = {};
    for (const id of Object.keys(this.progreso)) out[id] = this.progreso[id];
    if (this.cuerpo) {
      const vivo = this.progresoActual();
      const antes = this.progreso[this.cuerpo.id];
      out[this.cuerpo.id] = Array.isArray(antes?.cleared) ? { ...vivo, cleared: antes.cleared } : vivo;
    }
    return out;
  }

  /** Plantas recogidas: se guardan como una lista de posiciones en la lista. */
  encodePicked() {
    if (!this.planet.plants) return "";
    const out = [];
    for (let i = 0; i < this.planet.plants.length; i++) if (this.planet.plants[i].talado) out.push(i);
    return out.join(",");
  }

  decodePicked(txt) {
    if (!this.planet.plants || !txt) return;
    for (const trozo of String(txt).split(",")) {
      const i = parseInt(trozo, 10);
      if (Number.isInteger(i) && i >= 0 && i < this.planet.plants.length) this.planet.plants[i].talado = 1;
    }
  }

  /**
   * Los arboles plantados por el jugador no salen de la semilla del mundo,
   * asi que hay que guardarlos enteros: donde estan, de que especie y por que
   * fase de crecimiento van.
   */
  encodePlanted() {
    if (!this.planet.trees) return "";
    return this.planet.trees.filter((t) => t.plantado && !t.talado)
      .map((t) => Math.floor(t.x / TILE) + ":" + t.kind + ":" + t.fase + ":" + Math.round(t.t))
      .join(",");
  }

  decodePlanted(txt) {
    if (!this.planet.trees || !txt) return;
    for (const trozo of String(txt).split(",")) {
      const partes = trozo.split(":");
      if (partes.length < 2) continue;
      const tx = parseInt(partes[0], 10);
      if (!Number.isInteger(tx)) continue;
      const arbol = this.planet.plantar(tx, partes[1]);
      if (!arbol) continue;
      arbol.fase = Math.max(0, Math.min(2, parseInt(partes[2], 10) || 0));
      arbol.t = parseInt(partes[3], 10) || 0;
    }
  }

  /**
   * Los tiles excavados se guardan como una lista de posiciones: el terreno
   * se regenera igual con la misma semilla, asi que solo hace falta recordar
   * que huecos ha abierto el jugador.
   */
  encodeExcavated() {
    if (!this.planet.rotos) return "";
    return Array.from(this.planet.rotos).map((idx) => {
      const ty = Math.floor(idx / this.planet.widthTiles);
      return (idx % this.planet.widthTiles) + "x" + ty;
    }).join(",");
  }

  decodeExcavated(txt) {
    if (!this.planet.rotos || !txt) return;
    for (const trozo of String(txt).split(",")) {
      const partes = trozo.split("x");
      const tx = parseInt(partes[0], 10), ty = parseInt(partes[1], 10);
      if (!Number.isInteger(tx) || !Number.isInteger(ty)) continue;
      if (ty < 0 || ty >= this.planet.heightTiles) continue;
      const idx = ty * this.planet.widthTiles + wrap(tx, this.planet.widthTiles);
      if (this.planet.tiles[idx] === 0) continue;   // ya era aire: no cuenta
      this.planet.setTile(tx,ty,0);
      this.planet.rotos.add(idx);
    }
    // una sola pasada de recalculo, al final, no por cada tile
    for (const idx of this.planet.rotos) this.planet.refreshColumn(idx % this.planet.widthTiles);
  }

  captureThumb() {
    try {
      const w = this.game.renderer.width, h = this.game.renderer.height;
      const grande = document.createElement("canvas");
      grande.width = w; grande.height = h;
      const gctx = grande.getContext("2d");
      gctx.imageSmoothingEnabled = false;
      const view = this.renderScene(gctx, w, h);
      if (view && nightSurface(this.hora)) {
        const cycle = cicloDia(this.hora);
        gctx.save();gctx.globalAlpha=cycle.alpha;gctx.fillStyle=cycle.tinte;gctx.fillRect(0,0,w,h);gctx.restore();
        this.surfaceBeams(gctx,view,w,h);
      }

      const c = document.createElement("canvas");
      c.width = 96; c.height = 54;
      const ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(grande, 0, 0, 96, 54);
      return c.toDataURL("image/png");
    } catch {
      return null; // sin miniatura: la partida se guarda igual
    }
  }

  /**
   * 1.6.6 · Autoguardado. Se escribe en su propio espacio al salir al menú y al
   * cerrar el juego, para que «Continuar» no dependa de haber guardado a mano.
   * No interrumpe una expedición en cooperativo (ahí guarda el carril de la
   * tripulación) y no dice nada: es una red, no una acción del jugador.
   */
  autosave() {
    if(this.game.crew?.active)return false;
    try{
      const rec=this.game.saves.save(AUTO_INDEX,this.captureState(),this.captureThumb());
      return !!rec;
    }catch{return false;}
  }

  saveToSlot(index) {
    if(this.game.crew?.active)return false;
    const thumb = this.captureThumb();
    if(!this.game.saves.save(index,this.captureState(),thumb)){this.hud.toast(this.game.i18n.language==='en'?'Not saved: local storage unavailable':'No guardado: almacenamiento no disponible',GOLD,3);return false;}
    this.hud.toast(this.game.i18n.t("saved") + " (" + (index<3?this.game.i18n.t("slot"):this.game.i18n.t("importedSlot")) + " " + (index%3 + 1) + ")", GOLD, 2.4);
    this.game.audio.tone(740, 0.09, "triangle", 0.25, "ui", "ui", "uiConfirm");
    this.pauseMode = "root";
    this.pauseIndex = 1;
  }

  // ------------------------------------------------------------------ mundo

  markVisited(x) {
    const p = this.planet;
    const tx = Math.floor(wrap(x, p.width) / TILE);
    for (let k = -1; k <= 1; k++) this.visited[wrap(tx + k, p.widthTiles)] = 1;
  }

  explored() {
    // La fortaleza no tiene superficie: el avance es el de sus salas, no `body.rooms`.
    if(this.yard)return this.yard.roomCount/(this.cuerpo.rooms?.length||this.yard.def.rooms.length);
    let n = 0;
    for (let i = 0; i < this.visited.length; i++) n += this.visited[i];
    return n / this.visited.length;
  }

  // ------------------------------------------------------------------ update

  update(dt,input) {
    if(this.game.crew?.active && !this.game.worldVisible)return;
    const chat=this.game.crew?.chatDesk,c=this.game.controls;
    if(chat?.active){chat.pad(c);return;}
    if(this.game.crew?.activeDesk?.active){this.game.crew.activeDesk.pad(c);return;}
    if(this.game.crew?.handoffDesk?.active){this.game.crew.handoffDesk.pad(c);return;}
    if(this.game.crew?.console?.active){this.game.crew.console.pad(this.game.controls);return;}
    if(this.game.desk?.active){this.game.desk.pad(this.game.controls);return;}
    if(this.game.settings.active){this.game.settings.pad(this.game.controls);return;}
    if(this.game.bearingPanel){this.game.controls.resetJetHold();this.game.audio.stopJet();if(this.game.controls.padBack())this.game.bearingPanel.close();else if(this.game.controls.padEdge(0))this.game.bearingPanel.commit();return;}
    // En un salto no se llega al manejador ordinario de Pausa. No dejar a los táctiles fuera.
    if(this.game.crew?.active && (this.viaje||this.air||this.returning)){
      if(this.paused){if(c.menuPressed()||c.padBack())this.paused=false;else this.updatePause(c);
        if(!this.paused && this.game.crew?.active){this.game.touch.setActive(!!this.travelTouch);this.game.cancelHeld();}
        return;
      }
      // AC-01 conserva su propia consola de combate. P abre Pausa de expedición; Start también desde su espera.
      const specialKey=!this.air ? c.menuPressed() : c.input.wasPressed('p')||((this.air.phase==='hold'||this.air.boardHold)&&c.padEdge(9));
      if(specialKey){this.openTravelPause();return;}
    }
    const grace=this.player?.returnGrace||0;this.returnLive=false;
    const jetPower = this.stepGame(dt,input);bookStep(this,dt);
    stepWorkLights(this,dt,this.returnLive && !this.returning && !this.invOpen && !this.paused && !this.supplyModal && !this.mapaAbierto && !this.game.portal?.active);
    if(grace>0 && this.returnLive && !this.returning)this.player.returnGrace=Math.max(0,grace-dt);
    if(!lampArea(this)){this.lampOn=false;this.hud.lampRect=this.game.touch.lampRect=null;}
    if (jetPower === undefined) this.game.controls.resetJetHold(); // no se leyó el stick en EVA
    if(this.game.engine.scene===this)this.ear.step(dt, jetPower);
  }

  stepGame(dt, input) {
    const g = this.game;
    const c = g.controls;
    if(this.air){stepFlight(this,dt,c);if(this.game.engine.scene===this)this.ear.flight(dt);return;}
    if(this.returning){stepDisconnect(this,dt);return;}
    if(!this.yard && !this.viaje && this.player.health<=0 && this.respawnPlayer())return;
    if(this.inside&&gateEnter(this))return;
    this.time += dt;
    this.hora = (this.hora + dt * HORAS_POR_SEGUNDO) % 24;
    this.hud.update(dt);
    if(this.viaje||this.invOpen||this.paused||this.mapaAbierto||this.erase){this.sia.interrupt();this.clearDrill();}

    // el viaje rapido manda sobre todo: mientras dura, el juego no corre
    if (this.viaje) { this.updateViaje(dt); return; }
    if(eraseDialog(this,c))return;
    if(this.supplyModal){if(c.sampler.lost&&this.supplyModal.kind!=='passcode'){g.audio.clear();this.supplyModal=null;this.paused=true;this.pauseIndex=0;this.pauseMode='root';g.touch.setActive(false);return;}stepSupply(this,dt,c);return;}
    if(c.sampler.lost && !this.paused && !this.invOpen && !this.mapaAbierto){g.audio.clear();
      this.sia.interrupt();this.paused=true;this.pauseMode='root';this.pauseIndex=0;this.clearDrill();
      g.touch.setActive(false);this.hud.toast(g.i18n.t('padLost'),GOLD,3);return;
    }

    // se leen una sola vez: si se volviera a preguntar despues de abrir el
    // panel, la misma pulsacion lo cerraria en el mismo fotograma
    if(openBook(this,c))return;
    const abreMapa = c.starMapPressed();
    const abreInventario = c.inventoryPressed() || (!this.invOpen && !this.paused && !this.mapaAbierto &&
      this.hud.packButton && g.mouse.consumeClick(this.hud.packButton));
    if (abreInventario && !this.paused && !this.mapaAbierto) {
      if(this.invOpen){closePack(this,true);g.touch.setActive(true);return;}
      this.invOpen=true;this.invUi=null;this.invIndex=0;this.pack=freshPack();this.packPointer.reset();
      g.audio.tone(620, 0.06, "square", 0.18, "ui", "ui", "uiOpen");
    }
    // el mapa estelar: solo en orbita y con la nave. Se atiende antes que la
    // pausa para que ESC cierre el mapa en lugar de abrir el menu detras.
    if (this.mapaAbierto) {
      if (c.menuPressed() || abreMapa || c.padBack()) {
        if(this.galView)backChart(this);else if(this.survey)this.survey=null;else this.mapaAbierto=false;
        this.gesture.reset();
      } else this.updateStarMap(c,dt);
      g.touch.setActive(false);
      return;
    }
    if (abreMapa && !this.paused && !this.invOpen &&
        this.ship.canNavigate) {
      this.abrirMapa();
      g.touch.setActive(false); return;
    }

    const yardPause=(this.yard||this.inside)&&!this.paused&&!this.invOpen&&(this.yard?.keys||this.inside?.keys||[]).some(q=>q.key==='P'&&g.mouse.consumeClick(q));
    if (yardPause || c.menuPressed() || (c.padBack() && (this.invOpen||this.paused))) {
      if (this.invOpen) {
        if(!packBack(this)){closePack(this,true);g.touch.setActive(true);}return;
      } else if (this.paused && this.slotPendiente >= 0) {
        this.resolverSobreescribir(false);
      } else if (this.paused && this.pauseMode !== "root") {
        this.closeSlotPanel(this.pauseMode);
      } else {
        this.paused = !this.paused;this.pauseHoverX=g.mouse.x;this.pauseHoverY=g.mouse.y;if(this.paused)g.audio.clear();else g.audio.play("packClose",.56);
        this.pauseIndex = 0;
        this.pauseMode = "root";
      }
    }
    // el stick y los botones solo viven mientras se juega: en pausa (o con el
    // inventario abierto) el dedo debe poder pulsar las opciones del panel
    g.touch.setActive(!this.paused && !this.invOpen && !this.mapaAbierto);

    // con el saco o la pausa abiertos no se apunta: el rayo se apaga
    if (this.invOpen || this.paused) { this.sia.interrupt();this.clearDrill(); }

    if (this.invOpen) {
      this.updateInventory(c);
      return;
    }
    void abreInventario;

    if (this.paused) {
      this.updatePause(c);
      return;
    }

    if(g.worldVisible){this.returnLive=true;maintainReturns(this,dt);stepShipShield(this.alcaudon,dt);unloadSalvage(this); }
    g.audio.setWorld(g.worldVisible); // el primer aviso tras Continuar también debe oírse
    if(c.padEdge(4)||c.padEdge(5))g.setZoom(c.padEdge(5)?g.zoom*1.25:g.zoom/1.25,true);
    if(this.inside){const a=this.inside;this.player.coolInside(dt);
      if(a.orbital && moorStep(this,dt))return;
      const before=insideNear(a,this);
      const action=c.actionPressed()||a.keys?.some(q=>q.key==='B'&&g.mouse.consumeClick(q));
      if(action && !a.moor && useReturn(this))return;
      if(walkHab(this,dt,c.moveX(),action)){if(this.supplyModal){this.sia.interrupt();g.audio.play('panel');g.touch.setActive(false);}return;}
      if(a.site||a.orbital){lampStep(this,c,!before&&!insideNear(a,this)&&!nearReturns(this).length);this.player.service(dt);stepWatch(this,c,dt,ROOMS[a.room]);
        if(this.player.health<=0)this.respawnPlayer();}
      return;}
    if(this.yard){
      const y=this.yard,prev=y.stage,node=y.node,clicked=(k)=>y.keys.some(q=>q.key===k&&g.mouse.consumeClick(q));
      if(clicked('S')&&this.ship.canNavigate){this.abrirMapa();g.touch.setActive(false);return;}
      // En F0 sólo existe el arma de fuego: no alternar a la broca, incluso si se
      // reanuda una partida antigua que guardó el modo BROCA.
      if(y.def?.fortress)forceFortressWeapon(this.sia);
      let fortChanged = false;
      if (y.def?.fortress) {
        fortChanged = stepFort(this, y, dt, this.sia.mode === 'fuego' && c.shotHeld());
        // stepFort puede dejar a EVA en cero en este mismo paso; comparar con una
        // "salud previa" leída después del pulso hacía imposible detectar el derribo.
        if (this.player.health <= 0) {
          // Caer dentro de la fortaleza cuesta tiempo, no progreso: las salas limpias se conservan.
          this.progreso = { ...this.progreso };
          this.yardDefeat();
          return;
        }
      }
      const yardUse = c.actionPressed() || clicked('B');
      const service = y.step(dt,c.moveX(),c.jumpPressed()||clicked('A'),yardUse,this);
      if (service === 'chest') { g.audio.play('panel'); g.touch.setActive(false); return; }
      if (fortChanged) this.progreso = { ...this.progreso };
      // 1.6.3 · Embarcar o soltar amarras en la fortaleza devuelve a la órbita del planeta.
      if (y.def?.fortress && ((prev === 'board' && y.stage === 'berth') || y.stage === 'hold')) {
        this.dejarFortaleza();
        return;
      }
      if(service==='mineralMill'){this.supplyModal={kind:'mineralMill',focus:2,rects:[]};g.audio.play('panel');g.touch.setActive(false);}
      if(service==='armory'){this.supplyModal={kind:'armory',rects:[]};g.audio.play('panel');g.touch.setActive(false);}
      if(service==='shipyard'){this.supplyModal={kind:'shipyard',rects:[]};g.audio.play('panel');g.touch.setActive(false);}
      if (service === 'shop' || service === 'workbench') {
        this.supplyModal = service === 'shop' ? { kind: 'shop', ix: 1, rects: [] } : { kind: 'workbench', branch: 0, rects: [] };
        g.touch.setActive(false);
      }
      if(node!==y.node)g.audio.play('hatchOpen',.60);
      else if(prev!==y.stage&&y.stage==='walk')g.audio.play('rampMove',.67);
      return;
    }
    const ship = this.ship, player = this.player;
    g.touch.setMapaVisible(ship.canNavigate);
    if(this.hab && this.hab.t<1)this.hab.t=Math.min(1,this.hab.t+dt/STRUCTURE_TIME);
    const action=c.actionPressed();
    // 1.6.3 · En órbita de una fortaleza ya limpia, el botón de contexto aborda la
    // estación; A sigue despegando o aterrizando como siempre. Nunca se pierde el descenso.
    if(action&&this.fortBoarding())return;
    // La placa de pista es también el botón del abordaje, y se consume una sola vez.
    const hintClick=this.hud.hintRect&&g.mouse.consumeClick(this.hud.hintRect);
    if(hintClick&&this.fortBoarding())return;
    if(radioRange(this)){hearWreck(this);if((action || hintClick) && tuneWreck(this))return;}
    if(action&&useReturn(this))return;
    if(action&&atHab(this)){enterHab(this);return;}
    if(action){const ruin=ruinNear(this);if(ruin){enterHab(this,ruin);return;}}
    if (!c.contextHeld()) this.consoleHeld=false;
    const atConsole=this.site?.atConsole(ship,player) && !(this.site.online && ship.canBoard(player));
    const message=action && atConsole && this.site.interact(ship,player);
    if(message){
      this.consoleHeld=true;
      this.hud.toast(g.i18n.t(message),(message==='siteNeeds' || message==='siteNeedImport')?'#ffcd80':'#a5f6d9',3.7);
      g.audio.tone(message==='siteLit'?880:390,.15,'triangle',.22,'world','field',message==='siteLit'?'uiConfirm':'uiCancel');
    }
    const reboot=action && !message && !ship.canBoard(player) && this.post?.atPost(ship,player);
    if(reboot){this.post.reset();this.consoleHeld=true;this.hud.toast(g.i18n.t('probeOn'),'#ebbf91',2);g.audio.tone(525,.17,'triangle',.18,'world','field','beaconPing');}
    const bHere=beaconNear(this);
    const station=action && !message && !reboot && useBeacon(this,bHere);
    if(station){this.consoleHeld=true;if(bHere==='bRead')relayNote(this);}
    const interact=message || reboot || station || (action && ship.context(player));
    const use=!interact&&!this.consoleHeld&&ship.free, u=this.sia;
    // La activación contextual ya pasó primero por cofre, puerta, consola y pasarela.
    // bDig es sólo una pista para la broca: nunca recibe B/X. El pulsador dedicado no es la broca.
    if (!interact && ship.free) lampStep(this,c,() =>
      !this.consoleHeld && !atConsole && (!bHere || bHere==='bDig') && !this.post?.atPost(ship,player) &&
      !ship.canBoard(player) && !atHab(this) && !ruinNear(this) && !nearReturns(this).length);

    const changed=use&&c.modePressed(this.hud.toolRect);
    if(changed){u.toggle();this.padCursor=null;this.swing=0;this.clearDrill();g.audio.tone(u.mode==='broca'?440:665,.055,'triangle',.12,'world','field','toolSwitch');}
    if(!use)u.interrupt();
    const trigger=u.mode==='fuego'?c.shotHeld():c.aimHeld();if(use&&!trigger)u.waitRelease=false;
    if (use && g.worldVisible && c.touch?.pinch==null && u.mode==='broca' && !changed && (!u.waitRelease||!trigger)) {
      if (c.toolTapPressed() && !c.aim() && (this.chopTree(player) || this.recogerPlanta(player))) this.drillRun={stopped:true};
      this.updateTool(c,dt,player);
    } else { this.clearDrill();this.swing=0; }
    // Un flanco, una sola operación: nunca despegar y saltar ni bajar y picar el mismo paso.
    if (!interact && !ship.free && c.jumpPressed()) {
      // 1.6.2 · Sello de la fortaleza: la orden de aterrizaje no empieza y no cuesta casco.
      // Despegar sigue permitido; sólo se cierra el descenso.
      const plan = blockadePlan(this.sistema, this.cuerpo);
      // El registro se lee por cuerpo: `progresoActual()` es la ficha viva del mundo en curso.
      const registro = { [this.cuerpo.id]: this.progresoActual() };
      if (plan && !canLand(registro, plan) && ship.phase === "flight") {
        this.hud.toast(this.game.i18n.t("fortLandDenied"), "#ff9378", 3.4);
        this.game.audio.tone(196, 0.16, "square", 0.18, "ui", "ship", "uiCancel");
      } else ship.primary();
    }
    const suitStep = ship.free && !interact;
    if (suitStep) player.update(dt,c,g.worldVisible ? c.evaThrust(dt) : 0); else player.service(dt);
    if(g.worldVisible && ship.spaceBlend<1){stepLiquids(this.planet);this.planet.sheet?.step(player);const g=this.planet.grotto;if(g?.beds.length)g.t=(g.t+1)%1440;}
    const wasEmergency=ship.emergency;
    ship.update(dt,player,{x:c.moveX(),y:c.moveY()});
    if(ship.phase==='touchdown'||ship.phase==='landed'){if(this.landfall===1)g.audio.play('chartStamp',.36);this.landfall=2;}
    if(ship.spaceBlend<1){
      const lavaEntry = player.heatStep(dt,ship.free?this.swing:null);
      if(lavaEntry){
        this.hud.toast(g.i18n.t('lavaContact'),'#ffac66',2);
        g.audio.play('lavaSplash',0.88,0,0.94);
        g.audio.play('lavaBurn',0.86,0,1);
        this.audioLavaSizzle=0.65;
      } else if(player.inLava){
        this.audioLavaSizzle=(this.audioLavaSizzle||0)-dt;
        if(this.audioLavaSizzle<=0){
          this.audioLavaSizzle=0.65;
          this.audioLavaFlip^=1;
          g.audio.play('lavaBurn',0.52,0,this.audioLavaFlip?0.93:1.07);
        }
      } else this.audioLavaSizzle=0;
      const inWater = ship.free && !player.aboard && (player.medium?.water||0) > 0;
      if(this.audioInWater===null){
        this.audioInWater=inWater;
        this.audioSwimStroke=Math.floor((player.stroke||0)/Math.PI);
      } else if(inWater!==this.audioInWater){
        const spd=Math.abs(player.vy||0);
        if(inWater)g.audio.play('waterSplash',clamp(0.42+spd/170,0.42,0.95),0,clamp(1.06-spd/420,0.85,1.08));
        else g.audio.play('waterSplash',0.26,0,1.22);
        this.audioInWater=inWater;
        this.audioSwimStroke=Math.floor((player.stroke||0)/Math.PI);
      } else if(inWater && player.swimCarry){
        const sk=Math.floor((player.stroke||0)/Math.PI);
        if(sk!==this.audioSwimStroke){
          this.audioSwimStroke=sk;
          g.audio.play('waterSplash',0.18,0,1.08+(sk&1)*0.08);
        }
      }
    } else {
      this.audioLavaSizzle=0;
    }
    // Las balas existentes avanzan antes del tiro nuevo. Se toma la mano después de mover al actor.
    // Validar el aviso contra el encuadre que verá el jugador, no contra el del fotograma
    // anterior. Se aplica la cámara en su punto habitual, después de leer la puntería de EVA.
    const frame = g.renderer.worldSizeAt(this.escalaMundo());
    let nextCam = this.cameraPosition(dt, frame);
    const alertView = ship.free && this.field.robots.length && g.worldVisible
      ? { ...nextCam, w: frame.w, h: frame.h } : null;
    this.field.step(dt, this, alertView);
    const armed=use && ship.free && u.mode==='fuego' && !changed;
    const aim=armed?aimFire(this,c,{...nextCam,w:frame.w,h:frame.h}):null;
    const wasLocked=u.lock>0;
    if(u.step(dt,!!(armed&&trigger&&!u.waitRelease)) && aim){this.field.shoot(this,aim.hand,aim.tip,u.angle);
      g.audio.tone(315,.047,'triangle',.16,'world','field','toolShot');if(u.lock)g.audio.tone(157,.12,'square',.065,'world','field','toolLock');}
    if(wasLocked&&!u.lock)g.audio.play('toolReady',.85);
    this.radar.update(ship, dt);
    if (this.site?.survey(ship,player)) {this.hud.toast(g.i18n.t('siteFound'),'#ffcd80',3.2);g.audio.play('siteFound',.84);}
    if (!wasEmergency && ship.emergency) this.hud.toast(g.i18n.t("fuelEmergency"),"#ff8f6b",3);

    if (player.fallDamageEvent) {
      const ev = player.fallDamageEvent;
      player.fallDamageEvent = null;
      g.audio.tone(140, 0.14, "sawtooth", 0.35,'world','field','fallHit');
      this.hud.toast("-" + ev.damage + " HP (" + ev.blocks + " " + g.i18n.t("blocks") + ")", "#ff6b6b", 1.8);
    }

    if(player.health<=0 && this.respawnPlayer())return;

    this.markVisited(ship.aboard ? ship.x : player.x);

    this.updateFlyers(dt);
    this.planet.updateTrees(dt);
    // el clima sigue al explorador (o a la nave mientras baja): llueve donde
    // estas tu, no en otra punta del planeta
    if (this.reentrada) {
      this.reentrada.update(dt);
      // el trueno de la reentrada: un gravo grave y corto, de vez en cuando
      if (this.reentrada.nivel > 0.25) {
        this.ruidoReentrada = (this.ruidoReentrada || 0) + dt;
        if (this.ruidoReentrada > 0.22) {
          this.ruidoReentrada = 0;
          this.game.audio.tone(52 + Math.random() * 26, 0.18, "sawtooth", 0.05 * this.reentrada.nivel,'world','ship','reentryRumble');
        }
      }
    }
    if (this.clima) {
      const preset = this.game.graphics ? this.game.graphics.getPreset() : null;
      const foco = this.ship.aboard ? this.ship.x : this.player.x;
      this.clima.update(dt, this.cam.x, this.cam.y, this.planet.biomeBlendAt(foco),
        preset ? preset.maxParticles : 80);
      if(snowNotice(this))this.hud.toast(g.i18n.t('bSnow'),'#a8e7fc',3.6);
    }

    this.fauna?.step(dt,this,frame);

    if (!this.orbitReached && ship.state === "space") {
      this.orbitReached = true;
      this.hud.toast(g.i18n.t("hintOrbit"), "#c39bff", 3.2);
      g.onOrbitReached(this.planet);
    }

    Object.assign(this.cam, nextCam);
    this.updateHorizon(dt, frame.w);

    // suavizado: sin el, al subir o bajar de la nave el cielo daria un salto
    const targetAlt = ship.aboard ? ship.altitude : 0;
    this.skyAlt += (targetAlt - this.skyAlt) * (1 - Math.exp(-3.5 * dt));
    // Sólo este camino ha leído el mando y aplicado el empuje en el paso actual.
    if (suitStep && ship.free && g.worldVisible) return player.jetActive ? player.power : 0;
  }

  /** El inventario se cierra con ESC, con la mochila o pulsando su boton. */
  updateInventory(c) {
    updatePack(this,c);
  }

  /**
   * Tala el arbol en pie mas cercano. Solo a pie, en el suelo y a menos de
   * medio tile del tronco: si hay nave al alcance manda entrar en ella, que
   * es lo que hace la rama anterior.
   */
  chopTree(player, objetivo = null) {
    if (!player.onGround) return false;
    // con el puntero se apunta a un arbol concreto; si no, el de al lado
    const t = objetivo || treeInReach(this.planet, player.x, 20);
    if (!t || t.talado) return false;
    const inv = player.inventory;
    const madera = t.kind === "cactus" || t.kind === "seco" || t.kind === "muerto" ? 1 : 2;
    // No consumas el azar de las semillas si ni siquiera cabe la madera.
    if (!inv || inv.room("wood") < madera) {
      this.hud.toast(this.game.i18n.t("inventoryFull"), "#ff8f6b", 1.8);
      return false;
    }
    // y de paso suelta semillas, mas cuantos mas bloques mida el arbol
    const semillas = Math.random() < 0.65 ? 1 + (t.bloques >= 5 ? 1 : 0) : 0;
    const drops = [{ id: "wood", n: madera }];
    if (semillas) drops.push({ id: "seeds", n: semillas });
    // La tala es irreversible: madera y semillas deben caber juntas.
    if (!inv.addAll(drops)) {
      this.hud.toast(this.game.i18n.t("inventoryFull"), "#ff8f6b", 1.8);
      return false;
    }
    beginTreeBreak(t, this.time, player.facing);
    this.hud.toast(this.game.i18n.t("chopped"), GOLD, 1.6);
    this.game.audio.tone(180, 0.12, "square", 0.22,'world','field','treeChop');
    return true;
  }

  /**
   * Un golpe de la Screw-It-All: rompe el tile elegido, suelta el material y lo manda
   * volando hasta el saco. Si el saco esta lleno no se rompe nada, que no
   * tiene sentido destruir el terreno para perder lo que suelta.
   */
  mineWithTool(player) {
    const objetivo = pickTile(this.planet, player.x, player.y, player.facing);
    if (!objetivo) return false;
    return this.romperTile(objetivo, player);
  }

  /** Rompe un tile concreto: suelta el material, el destello y el aviso. */
  romperTile(objetivo, player) {
    const l=this.game.crew;
    if (l?.active) return l.ground.mine(this,objetivo,player,(q,p)=>this.romperTileLocal(q,p));
    return this.romperTileLocal(objetivo,player);
  }
  romperTileLocal(objetivo, player) {
    const inv = player.inventory;
    if(this.inside||this.yard||!this.ship.free)return false;
    if(fixedFoot(this,objetivo.tx,objetivo.ty)){this.hud.toast(this.game.i18n.t('vFoot'),'#efb182',1.5);return false;}
    if(buriedFoot(this,objetivo.tx,objetivo.ty)){this.hud.toast(this.game.i18n.t('habProtected'),'#efb182',1.6);return false;}
    if(objetivo.tile!=null && this.planet.tileAt(objetivo.tx,objetivo.ty)!==objetivo.tile)return false;
    const units=this.drillYield(objetivo.item);
    // Reserva el premio del tile y el de la flora que perderá su apoyo antes
    // de modificar el terreno; no se puede comprobar cada material por separado.
    const flora = floraPlan(this, objetivo.tx, objetivo.ty);
    const drops = [{ id: objetivo.item, n: units }, ...flora.drops];
    if (!inv || !inv.canAddAll(drops)) {
      if (this.time > this.avisoLlenoEn) {
        this.hud.toast(this.game.i18n.t("inventoryFull"), "#ff8f6b", 1.8);
        this.game.audio.play('deny');
        this.avisoLlenoEn = this.time + 2.5;
      }
      return false;
    }
    const b=this.planet.beacon;
    const cover=b?.stage==='field' && objetivo.tx===b.end && (objetivo.ty===b.row || objetivo.ty===b.row-1);
    if (this.planet.mine(objetivo.tx, objetivo.ty) === null) return false;
    this.blockBursts.push(makeBlockBurst(
      objetivo.tx * TILE + TILE / 2, objetivo.ty * TILE + TILE / 2,
      tileBreakColors(objetivo.tile, itemColor(objetivo.item)), objetivo.tx, objetivo.ty,
    ));
    if (this.blockBursts.length > 24) this.blockBursts.shift();

    inv.addAll(drops);
    this.soltarFlyer(objetivo, itemColor(objetivo.item));
    this.swing = 1;
    this.game.audio.play(mineralCue(objetivo),.94);
    const nombre = (ITEMS[objetivo.item] || {})[this.game.i18n.language] || objetivo.item;
    this.hud.toast(this.game.i18n.t("picked", { item: nombre+(units>1?" x"+units:"") }), CYAN, 1.2);
    if(cover && uncovered(this.planet)){
      if(this.drillRun)this.drillRun.stopped=true;
      this.hud.toast(this.game.i18n.t('bFound'),'#a8e7fc',2.6);
    }
    this.derribarSinSuelo(objetivo.tx, objetivo.ty, { plan: flora, dropsAdded: true });
    return true;
  }

  /**
   * La Screw-It-All con puntero: se apunta a un bloque y, mientras se mantiene
   * pulsado, sale un rayo desde la broca que lo va rompiendo. Mantiene el radio
   * habitual y permite alcanzar tres alturas desde la cabeza; la diagonal
   * llega a dos tiles y sigue la orientación de EVA.
   */
  padToolPoint(c,dt,p){
    if(!c.usingPad){this.padCursor=null;return null;}
    const a=c.pad()?.axes || [], ax=a[2]||0, ay=a[3]||0, len=Math.hypot(ax,ay);
    const cur=this.padCursor || (this.padCursor={x:p.facing*17,y:5});
    if(len>.22){const speed=76*dt*(Math.min(1,len)-.22)/(.78*len);
      cur.x=clamp(cur.x+ax*speed,-62,62);cur.y=clamp(cur.y+ay*speed,-80,57);}
    const r=this.game.renderer;
    return {x:(wrapDelta(this.cam.x,p.x,this.planet.width)+cur.x)*r.width/r.worldW,
      y:(p.y+cur.y-this.cam.y)*r.height/r.worldH};
  }
  drillYield(item) {
    return item==='termoxita' ? HEAT_YIELD : item==='iolite' ? amountOfVein(this.cuerpo) : item==='vesperita' ? VESPERITE_YIELD : 1;
  }
  clearDrill() { this.drillRun=this.minando=this.rayo=null; this.game?.audio?.release?.("drillBeam"); }
  // Primero el bloque señalado. Las facetas son parte del propio bloque aunque sobresalgan; plantas/árboles no encadenan.
  drillPoint(wx,wy,player,turn=false) {
    const p=this.planet, direct=tileEnPunto(p,wx,wy);
    const facet=this.site?.facetAt(wx,wy)||vesperFacet(this,wx,wy)||heatFacet(this,wx,wy)||veinFacet(this,wx,wy);
    const tile=direct && (!facet || direct.tx!==facet.tx || direct.ty!==facet.ty) ? direct : facet;
    let goal=tile ? {...tile,clase:'tile'} : null;
    if (!goal) {
      const tree=treeAtPoint(p,wx,wy), ser=tree||plantAtPoint(p,wx,wy);
      if (ser) goal={clase:tree?'arbol':'planta',ser,item:tree?'wood':ser.drop,
        tx:Math.floor(wrap(ser.x,p.width)/TILE),ty:Math.floor(ser.y/TILE),wx,wy};
    }
    if (goal) {
      if (turn && goal.clase==='tile') {
        const dx=wrapDelta(player.x,(goal.tx+.5)*TILE,p.width);
        if (Math.abs(dx)>4) player.facing=Math.sign(dx);
      }
      goal.cerca=tileAlAlcance(p,player.x,player.y,goal.tx,goal.ty,player.facing);
      goal.desdePuntero=true;
    }
    return goal;
  }
  /**
   * 1.5.5 · Cofre enemigo: 3 s de fuerza bruta con la herramienta.
   *
   * Se mantiene pulsado como en cualquier picado; soltar interrumpe y no deja
   * rastro. Al ceder se abre el cofre con las reglas de siempre: pila a pila, y
   * lo que no quepa se queda dentro. El dueño se entera en su juego.
   */
  /** ¿Hay un cofre de ruinas bajo la mano, y es de una base enemiga? */
  forceTarget(aim) {
    const p=this.planet;
    if(!p||!this.ruins?.length) return null;
    for(const q of this.ruins){
      const x=p.width?wrapDelta(aim.x, q.doorX, p.width):0;
      if(Math.abs(x)>22) continue;
      const key=VESTIGES[q.kind].items.find(([k])=>String(k).startsWith('box'))?.[0];
      if(!key) continue;
      const port=this.game.crew?.foes;
      const bases=port?.enemyBases?.().filter(b=>b.star===this.starId&&b.body===this.cuerpo.id)||[];
      if(!bases.length) return null;
      // El motivo lo da el módulo puro: aquí no se repite la regla.
      const why=forceReason({planet:p,ruin:q,bases,paused:this.paused,invOpen:this.invOpen,
        mapaAbierto:this.mapaAbierto,viaje:this.viaje,yard:this.yard,inside:this.inside,
        ship:this.ship,planetX:this.player.x});
      return why ? null : {ruin:q,key};
    }
    return null;
  }
  forceChest(c,dt,ruin,held) {
    const crew=this.game.crew, port=crew?.foes;
    if(!crew?.active||!port){this.forcing=null;return;}
    this.forcing=stepForce(this.forcing,dt,held);
    if(!this.forcing) return;
    if(!this.forcing.done) return;
    // Cede: se abre y se avisa. El aviso se repite si el mensajero no lo tenía.
    const key=this.forcing.key;
    this.forcing=null;
    this.game.audio.play('receive',.8);
    this.rob(key,ruin);
    // El robo viaja firmado por el carril de enemistad: el dueño sabrá en su
    // juego que le han forzado el cofre, aunque no estuviera delante.
    const link=this.game.crew;
    if(link?.foes)link.foes.sendRob?.({act:'rob',star:this.starId,body:this.cuerpo.id,
      label:(this.hab?.name||''),key,by:link.by,name:link.name,clock:link.foes.clock(),
      owner:this.robOwner||''});
    openBox(this,key);
    if(this.supplyModal?.kind==='chest')this.supplyModal.enemy=true;
  }
  /** Deja constancia firmada del cofre forzado, para que el dueño lo vea. */
  rob(key,ruin) {
    const crew=this.game.crew, port=crew?.foes, s=this;
    if(!port) return 'private-unavailable';
    const base=(port.enemyBases?.()||[]).find(b=>b.star===s.starId&&b.body===s.cuerpo.id)||null;
    if(!base) return 'foe-target';
    const box=(ruin.chests||[]).find(b=>b.key===key);
    const took=box?box.bag.slots.filter(Boolean).map(q=>({id:q.id,n:q.n})):[];
    port.robbery({
      star:s.starId, body:s.cuerpo.id, label:base.label||s.hab?.name||'',
      key, by:crew.by, name:crew.name, clock:port.clock(),
      owner:base.owner, took,
    });
    return '';
  }
  updateTool(c,dt,player) {
    const p=this.planet, held=c.aimHeld(), padMira=this.padToolPoint(c,dt,player), mira=padMira||c.aim();
    if (!held) {this.clearDrill();this.forcing=null;}
    const available=(tx,ty,item)=>!fixedFoot(this,tx,ty) && !buriedFoot(this,tx,ty) && player.inventory?.room(item)>=this.drillYield(item);
    const aim={x:wrap(player.x+player.facing*1.25*TILE,p.width),y:player.y-TILE*.5};
    let goal=null;
    if (mira) {
      const r=this.game.renderer;
      // padToolPoint parte de un blanco del mundo y sólo lo escala al lienzo:
      // el mando deshace ese zoom. Ratón y dedo nacen en la imagen visible y,
      // además, necesitan deshacer la proyección antes de buscar el bloque.
      const point=padMira ? {x:mira.x*r.worldW/r.width,y:mira.y*r.worldH/r.height} : this.pointerForWorld(mira);
      aim.x=wrap(this.cam.x+point.x,p.width);aim.y=this.cam.y+point.y;
    }
    // 1.5.5 · Mano sobre un cofre de una base enemiga: no se pica, se fuerza.
    // Va antes que el picado para que el mismo gesto (mantener pulsado) sirva.
    if(held && this.game.crew?.active && this.planet){
      const hit=this.forceTarget(aim);
      if(hit){
        if(!this.forcing || this.forcing.key!==hit.key)
          this.forcing={key:hit.key,t:0,done:false};
        this.rayo=null;
        this.forceChest(c,dt,hit.ruin,held);
        return;
      }
      this.forcing=null;
    }
    const run=held ? (this.drillRun ||= {target:null,last:null,stopped:false}) : null;
    if (run?.stopped) {this.rayo=this.minando=null;return;}
    if (run?.target) {
      goal=run.target;
      // El blanco se fija sólo durante su propia dureza, incluso si el cursor se desplaza al retirar el suelo.
      if (!tileAlAlcance(p,player.x,player.y,goal.tx,goal.ty,player.facing) ||
          (goal.clase==='tile' && goal.tile!=null && p.tileAt(goal.tx,goal.ty)!==goal.tile) || goal.ser?.talado) {
        run.stopped=true;this.rayo=this.minando=null;return;
      }
    } else if (run?.last) {
      goal=nextDrill(p,player,aim,run.last,available);
      if (!goal) {run.stopped=true;this.rayo=this.minando=null;return;}
    } else if (mira) {
      goal=this.drillPoint(aim.x,aim.y,player,held);
      const assisted=c.usingPad || (c.sampler?.mode==='touch' && c.touch?.aim?.down && c.touch.pinch==null);
      if (!goal && assisted) goal=snapDrill(p,player,aim,available);
      if (!goal) {
        const tx=Math.floor(aim.x/TILE),ty=Math.floor(aim.y/TILE);
        goal={clase:'aire',item:null,tx,ty,cerca:tileAlAlcance(p,player.x,player.y,tx,ty,player.facing),desdePuntero:true};
      }
    } else {
      const tile=heatFacet(this,player.x+player.facing*13,player.y-3)||heatFacet(this,player.x,player.y-2)||veinFacet(this,player.x+player.facing*13,player.y-3)||pickTile(p,player.x,player.y,player.facing);
      if (tile) goal={...tile,clase:'tile',cerca:tileAlAlcance(p,player.x,player.y,tile.tx,tile.ty,player.facing)};
    }
    const fire=held && !!goal?.item && goal.cerca;
    this.rayo=goal ? {...goal,disparando:fire} : null;
    if (!fire) {this.minando=null;this.game.audio?.release?.("drillBeam");return;}
    run.target=goal;
    const dx=wrapDelta(player.x,(goal.tx+.5)*TILE,p.width);
    if (Math.abs(dx)>4 && Math.abs(c.moveX())<.15) player.facing=Math.sign(dx);
    if (!this.minando) this.minando={tx:goal.tx,ty:goal.ty,clase:goal.clase,ser:goal.ser,progreso:0};
    const mineFactor=effectiveMiningMultiplier(this.workshop.levels.mine);
    const duracion=goal.clase==='tile' ? tiempoPicado(goal.item,!!run.last,mineFactor) : tiempoRecoleccion(goal.item);
    this.minando.progreso+=dt/duracion;
    this.swing=Math.min(1,this.swing+dt*5);
    this.game.audio?.bed?.("drillBeam","drillBeam",0.36,0.90+0.28*clamp(this.minando.progreso,0,1),clamp(dx/70,-0.45,0.45));
    if (this.minando.progreso<1) return;
    this.minando=null;run.target=null;
    if (goal.clase==='tile' && this.romperTile(goal,player)) run.last={tx:goal.tx,ty:goal.ty};
    else {
      if (goal.clase==='arbol') this.chopTree(player,goal.ser);
      else if (goal.clase==='planta') this.recogerPlanta(player,goal.ser);
      run.stopped=true;
    }
  }

  /**
   * El rayo de la herramienta y la marca de lo que hay debajo del puntero.
   * El rayo solo sale mientras se esta apretando: apuntar sin mas deja una
   * marca cuadrada sobre el bloque, para que no parezca que el explorador
   * lleva un hilo atado a la broca.
   */
  /** 1.5.5 · Barra de fuerza bruta sobre el cofre: el jugador ve cuánto falta. */
  drawForce(ctx, camX, camY, player) {
    if(!this.forcing||this.inside||this.paused||this.invOpen)return;
    const sx=Math.round(player.screenX(camX));
    const barW=34, x=Math.round(sx-barW/2), y=Math.round(player.y-camY-player.h-14);
    const n=Math.round(barW*forceProgress(this.forcing));
    ctx.fillStyle='#132126';ctx.fillRect(x-1,y-1,barW+2,6);
    ctx.fillStyle='#3d5b5b';ctx.fillRect(x,y,barW,4);
    ctx.fillStyle='#ffcd80';ctx.fillRect(x,y,n,4);
    ctx.fillStyle='#ffe9c2';ctx.fillRect(x+n,y,1,4);
  }
  drawToolAim(ctx, camX, camY, player, grip) {
    const r = this.rayo;
    if(this.padCursor && this.game.controls.usingPad && !this.paused && !this.invOpen && this.ship.free){
      const x=Math.round(player.screenX(camX)+this.padCursor.x),y=Math.round(player.y-camY+this.padCursor.y);
      ctx.fillStyle='#142637';ctx.fillRect(x-5,y-1,11,3);ctx.fillRect(x-1,y-5,3,11);
      ctx.fillStyle=(r?.cerca && r.item)?'#b3ffda':'#a5bace';ctx.fillRect(x-5,y,3,1);ctx.fillRect(x+3,y,3,1);ctx.fillRect(x,y-5,1,3);ctx.fillRect(x,y+3,1,3);
    }
    if (!r || (!r.disparando && !r.desdePuntero)) return;
    const p = this.planet;
    const punta = puntaHerramienta(grip, player.facing, this.swing);
    const tx = wrapDelta(camX, r.wx ?? (r.tx+.5)*TILE, p.width);
    const ty = (r.wy ?? (r.ty+.5)*TILE)-camY;
    const progreso = this.minando && this.minando.tx === r.tx && this.minando.ty === r.ty
      ? this.minando.progreso : 0;
    if(r.clase==='tile' && r.item){
      if(r.disparando)drawRayo(ctx,punta.x,punta.y,tx,ty,this.time,true,progreso,true);
      // Última capa del contacto: ni el núcleo blanco del haz tapa las ramas de la fisura.
      quarryMark(ctx,Math.round(tx-8),Math.round(ty-8),r.cerca,progreso,r.tx,r.ty);
      return;
    }
    if (!r.disparando) {
      if(!r.item)return;
      // solo señalado: un marco fino alrededor de lo que hay debajo del dedo
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = r.cerca && r.item ? "#7ee7ef" : "#8a93a8";
      for (let i = -5; i <= 5; i++) {
        ctx.fillRect(Math.round(tx + i), Math.round(ty - 5), 1, 1);
        ctx.fillRect(Math.round(tx + i), Math.round(ty + 5), 1, 1);
        ctx.fillRect(Math.round(tx - 5), Math.round(ty + i), 1, 1);
        ctx.fillRect(Math.round(tx + 5), Math.round(ty + i), 1, 1);
      }
      ctx.restore();
      return;
    }
    drawRayo(ctx, punta.x, punta.y, tx, ty, this.time, r.disparando, progreso);
    if (!r.cerca) {
      // fuera del alcance: una cruz apagada para que se vea que no llega
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#ff8f6b";
      for (let i = -4; i <= 4; i++) {
        ctx.fillRect(Math.round(tx + i), Math.round(ty + i), 1, 1);
        ctx.fillRect(Math.round(tx + i), Math.round(ty - i), 1, 1);
      }
      ctx.restore();
    }
  }

  /** Recoge la planta al alcance: da fibra, cristal o nada, segun la clase. */
  recogerPlanta(player, objetivo = null) {
    const p = objetivo || plantInReach(this.planet, player.x, 20);
    if (!p || p.talado || !p.drop) return false;
    const inv = player.inventory;
    const drops = [{ id: p.drop, n: 1 }];
    if (!inv || !inv.addAll(drops)) {
      this.hud.toast(this.game.i18n.t("inventoryFull"), "#ff8f6b", 1.8);
      return false;
    }
    p.talado = 1;
    const regla = (ITEMS[p.drop] || {})[this.game.i18n.language] || p.drop;
    this.hud.toast(this.game.i18n.t("picked", { item: regla }), CYAN, 1.2);
    this.soltarFlyer({ tx: Math.floor(p.x / TILE), ty: Math.floor(p.y / TILE) - 1 }, itemColor(p.drop));
    this.game.audio.play(p.drop === "crystal" ? "mineCrystal" : "minePlant", 0.88);
    return true;
  }

  /** Siembra una semilla del saco en la columna donde esta el explorador. */
  plantarSemilla(slot=null) {
    const player = this.player;
    if (this.inside || this.yard || !this.ship.free) return false;
    const inv = player.inventory;
    if (!inv || !inv.has("seeds", 1) || (slot!==null && inv.slots[slot]?.id!=="seeds")) {
      this.hud.toast(this.game.i18n.t("noSeeds"), "#ff8f6b", 1.6);
      return false;
    }
    const tx = Math.floor(player.x / TILE);
    if(this.hab&&Math.abs(wrapDelta(this.hab.x,(tx+.5)*TILE,this.planet.width))<70)return false;
    if(reservedSurface(this.planet,(tx+.5)*TILE,8)){this.hud.toast(this.game.i18n.t('vBlocked'),GOLD,1.5);return false;}
    const arbol = this.planet.plantar(tx);
    if (!arbol) {
      this.hud.toast(this.game.i18n.t("cantPlant"), "#ff8f6b", 1.6);
      return false;
    }
    if(slot===null)inv.remove("seeds",1);else inv.removeAt(slot,"seeds",1);
    this.hud.toast(this.game.i18n.t("planted"), CYAN, 1.6);
    this.game.audio.tone(660, 0.08, "triangle", 0.18, "ui", "ui", "uiConfirm");
    return true;
  }

  /**
   * Si al excavar se quita la tierra que sostenia un arbol, el arbol se cae
   * (y suelta su madera) en lugar de quedarse flotando.
   */
  derribarSinSuelo(tx, ty, prepared = null) {
    const plan = prepared?.plan || floraPlan(this, tx, ty);
    const inv = this.player.inventory;
    // `prepared` es la reserva ya realizada por romperTileLocal, que incluye
    // también el material del tile. La llamada normal hace su propia reserva.
    if (!prepared?.dropsAdded && plan.drops.length) {
      if (!inv || !inv.addAll(plan.drops)) {
        this.hud.toast(this.game.i18n.t("inventoryFull"), "#ff8f6b", 1.8);
        return false;
      }
    }
    applyFloraPlan(this, plan);
    return true;
  }

  /** Material que sale del bloque roto y vuela hasta el resumen del saco. */
  soltarFlyer(objetivo, color) {
    const destination=this.hud.materialTarget(this.game.touchDetected&&!this.game.controls.usingPad);
    const x0 = wrapDelta(this.cam.x, objetivo.tx * TILE + TILE / 2, this.planet.width);
    const y0 = objetivo.ty * TILE + TILE / 2 - this.cam.y;
    this.flyers.push({
      x0, y0, color, t: 0, dur: 0.42,
      // destino: la linea del saco en el HUD, que baja si hay botones tactiles
      x1: destination.x, y1: destination.y,
      salto: 22 + Math.random() * 10,
    });
  }

  updateFlyers(dt) {
    stepBlockBursts(this.blockBursts, dt);
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt;
      if (f.t >= f.dur) {
        this.flyers.splice(i, 1);
        this.game.audio.tone(880, 0.04, "triangle", 0.12,'world','field','pickupItem');   // llega al saco
      }
    }
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 3.4);
  }

  /** Los materiales volando, dibujados en pantalla (no en el mundo). */
  renderFlyers(ctx) {
    for (const f of this.flyers) {
      const u = Math.min(1, f.t / f.dur);
      // entrada rapida y llegada suave: se nota que "cae" en el saco
      const end=this.hud.materialTarget(this.game.touchDetected&&!this.game.controls.usingPad);f.x1=end.x;f.y1=end.y;
      const k = u * u * (3 - 2 * u);
      const x = Math.round(f.x0 + (f.x1 - f.x0) * k);
      const y = Math.round(f.y0 + (f.y1 - f.y0) * k - Math.sin(u * Math.PI) * f.salto);
      const tam = Math.max(2, Math.round(5 - 3 * u));
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(x + 1, y + 1, tam, tam);
      ctx.fillStyle = f.color;
      ctx.fillRect(x, y, tam, tam);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(x, y, tam, 1);
    }
  }

  // ------------------------------------------------------- mapa estelar
  /** Centro el mapa en una señal de piloto, sin mover a nadie de sitio. */
  focusPilot(pin) {
    const b = focusBody(this, pin);
    if (!b) return false;
    const lista = visitables(this.sistema);
    const i = lista.findIndex((x) => x.id === b.id);
    if (i < 0) return false;
    if (!this.mapaAbierto) this.abrirMapa();
    if (!this.mapaAbierto) return false;
    this.galView = null;
    this.mapIndex = i;
    this.survey = null;
    this.mapFocus = { by: pin.by, name: pin.name, id: b.id };
    return true;
  }

  /** Abre el mapa con el cuerpo actual marcado. */
  abrirMapa() {
    if (!this.ship.canNavigate) return;
    const lista = visitables(this.sistema);
    const i = lista.findIndex((b) => b.id === this.cuerpo.id);
    this.mapIndex = i >= 0 ? i : 0;
    this.galView=null;this.mapRects = []; this.mapSignal=null;this.chartUi=null;this.survey=null;this.gesture.reset();
    this.mapFocus = null;
    // 1.5.0 · Si venías de una tarjeta de coordenadas, ese cuerpo queda elegido.
    const nota = this.takePlace();
    if (nota) {
      const n = lista.findIndex((b) => b.id === nota.body);
      if (n >= 0) this.mapIndex = n;
    }
    this.mapaAbierto = true;
    this.game.audio.tone(720, 0.09, "triangle", 0.22, "ui", "ui", "uiOpen");
  }

  chartHit(x,y) {
    const u=this.fleetRect;if(this.game.crew?.active&&u&&x>=u.x&&y>=u.y&&x<u.x+u.w&&y<u.y+u.h)return 'fleet';
    if(this.galView)return galaxyHit(this,x,y);
    const hit=r=>r && x>=r.x && y>=r.y && x<r.x+r.w && y<r.y+r.h;
    if(this.survey)return hit(this.survey.dismiss)?'dismiss':null;
    const ui=this.chartUi;if(!ui)return null;
    for(const key of ['close','route','galaxy','inspect','travel','prev','next','signal','yardPin'])if(hit(ui[key]))return key;
    const tag=ui.colonies?.find(t=>hit(t.box));if(tag)return 'body:'+tag.id;
    for(const p of ui.pilotPins||[]){
      if(p.transit)continue;
      if(Math.hypot(x-p.x,y-p.y)<=Math.max(9,p.r+6))return 'pilot:'+p.by;
    }
    if(ui.sol && Math.hypot(x-ui.sol.x,y-ui.sol.y)<=ui.sol.r)return null;
    let best=null,d=Infinity;
    for(const r of ui.rects){const v=Math.hypot(x-r.cx,y-r.cy);if(v<=Math.max(12,r.r+4) && v<=d){best=r.id;d=v;}}
    return best?'body:'+best:null;
  }
  openSurvey(b){this.survey={id:b.id,rows:surveyRows(b),ambient:surveyOf(this,b),dismiss:null};}
  updateStarMap(c,dt) {
    if(this.game.crew?.active&&(this.gesture.events[0]?.target==='fleet'||c.input.wasPressed('t')||c.padEdge(11))){this.gesture.reset();this.game.crew.console.open();return;}
    if(this.galView)return stepGalaxy(this,c,dt);
    const list=visitables(this.sistema),evt=this.gesture.step(dt),act=evt?.target;
    if(this.survey){if(act==='dismiss'||c.inspectPressed()||c.confirmPressed())this.survey=null;return;}
    if(act==='route'||c.input.wasPressed('v')||c.padEdge(10)){flipCourse(this);return;}
    if(act==='galaxy'||c.input.wasPressed('g')||c.padEdge(5)){showGalaxy(this);return;}
    if(act==='close'){this.mapaAbierto=false;return;}
    if(act?.startsWith('pilot:')){
      const p=(this.chartUi?.pilotPins||[]).find(q=>q.by===act.slice(6));
      const b=p&&focusBody(this,p);
      if(b){const n=list.findIndex(x=>x.id===b.id);if(n>=0){this.mapIndex=n;this.mapFocus={by:p.by,name:p.name,id:b.id};if(evt?.held)this.openSurvey(list[n]);}}
      return;
    }
    if(act==='signal' || act==='yardPin' || act?.startsWith('body:') || c.input.wasPressed('r') || c.padEdge(4)){
      const id=act?.startsWith('body:')?act.slice(5):act==='yardPin'?this.sistema.yard.id:this.sistema.seleneId;
      const n=list.findIndex(b=>b.id===id);if(n>=0){this.mapIndex=n;if(evt?.held)this.openSurvey(list[n]);}return;
    }
    const d=c.mapPadStep();
    const back=act==='prev'||d<0||['arrowleft','a','arrowup','w'].some(k=>c.input.wasPressed(k));
    const next=act==='next'||d>0||['arrowright','d','arrowdown','s'].some(k=>c.input.wasPressed(k));
    if(back||next){this.mapIndex=(this.mapIndex+(back?-1:1)+list.length)%list.length;this.game.audio.tone(560,.04,'square',.14,'ui','ui','uiTick');return;}
    if(act==='inspect'||c.inspectPressed()){this.openSurvey(list[this.mapIndex]);return;}
    if(act==='travel'||c.confirmPressed())this.empezarViaje(list[this.mapIndex].id);
  }

  /** 1.5.0 · «Ir» de una tarjeta de coordenadas.
   * En tierra no hay rumbo: se avisa y no se gasta nada. En órbita se usa el
   * mismo viaje de siempre, con su coste; desde otra estrella se abre el atlas
   * con esa estrella elegida y el salto se paga como cualquier otro. */
  useCard(card) {
    const T = (a, b) => (this.game.i18n.language === "en" ? b : a);
    if (!card) return false;
    if (cardState(card, Math.round(this.time * 1000)).state !== "fresh") {
      this.hud.toast(planWhy("old", this.game.i18n), GOLD, 3.2);
      return false;
    }
    if (card.star === this.starId) {
      const plan = planCard(this, card);
      if (!plan.ok) {
        this.hud.toast(planWhy(plan.why, this.game.i18n), GOLD, 3.2);
        return false;
      }
      this.empezarViaje(card.body);
      return true;
    }
    const star = this.atlas.byId[card.star];
    if (!star) {
      this.hud.toast(planWhy("range", this.game.i18n), GOLD, 3.2);
      return false;
    }
    if (!this.ship.canNavigate || this.viaje || this.air) {
      this.hud.toast(planWhy("orbit", this.game.i18n), GOLD, 3.4);
      return false;
    }
    const plan = planCard(this, card, jumpQuote(this, star));
    if (!plan.ok) {
      this.hud.toast(planWhy(plan.why, this.game.i18n), GOLD, 3.4);
      return false;
    }
    // La nota queda escrita en la ficha: al llegar, la carta ya viene elegida.
    this.placePend = pendCard(card);
    showGalaxy(this);
    this.galView = { index: star.i, detail: null };
    this.game.crew?.seal(true);
    this.hud.toast(T("Rumbo a ", "Course to ") + star.name, CYAN, 2.6);
    return true;
  }

  /** Al abrir la carta se gasta la nota: una tarjeta vieja no puede mover nada
   * dos veces, y si el cuerpo no está en este sistema, se descarta. */
  takePlace() {
    const p = this.placePend;
    if (!p) return null;
    this.placePend = null;
    return p.star === this.starId ? p : null;
  }

  empezarViaje(id) {
    if (this.viaje || this.air || !this.ship.canNavigate) return;
    const destino = this.sistema.porId[id];
    if (!destino) return;
    if (destino.id === this.cuerpo.id) {
      this.mapaAbierto = false;
      this.hud.toast(this.game.i18n.t("alreadyThere"), CYAN, 1.6);
      return;
    }
    // lo hecho en este cuerpo se guarda antes de irse: al volver, el terreno
    // excavado y los arboles talados siguen como estaban
    // 1.6.2 · Se apunta encima de lo guardado: las fases del bloqueo orbital no se pierden.
    const fases = this.progreso[this.cuerpo.id]?.cleared;
    this.progreso[this.cuerpo.id] = {
      ...this.progresoActual(),
      ...(Array.isArray(fases) ? { cleared: fases } : {}),
    };
    this.mapaAbierto = false;
    this.viaje = {
      destino, t: 0, dur: 1.7,
      nombre: destino.name,
      tint: destino.tint,
    };
    if(!issueTicket(this,destino))return;
    if(this.game.crew?.active&&!this.viaje.ticket&&!this.game.crew.seal(true)){this.viaje=null;this.abrirMapa();return;}
    this.game.audio.tone(300, 0.5, "sawtooth", 0.16, "ui", "ship", "jumpLaunch");
    this.game.audio.bed("warp", "warpTravel", 0.36, 0.78, 0, "ui");
  }

  updateViaje(dt) {
    const v=this.viaje;if(!v || this.air)return;
    if(v.crewStar){
      v.t=Math.min(v.dur,v.t+dt);
      const prog=clamp(v.t/Math.max(0.01,v.dur),0,1);
      this.game.audio.bed("warp","warpTravel",prog>0.85?0.36*(1-(prog-0.85)/0.15):0.36,0.78+0.60*prog,0,"ui");
      if(v.t>=v.dur)finishCrewJump(this);
      return;
    }
    v.t+=dt;const k=v.ticket;
    const warpProg=clamp(v.t/Math.max(0.01,v.dur),0,1);
    if(k?.contact&&!k.settled&&v.t>=.55){
      this.game.audio.release("warp");
      v.t=.55;const f=makeContact(this);this.sia.interrupt();bindFlight(this,false);
      if(!f.stock.laser&&!f.stock.missiles&&f.stock.hull>0){beginBoarding(this);return;}
      syncFlight(this);
      this.game.audio.tone(465,.14,'triangle',.16,'ui','ship','robotAlert');return;
    }
    if(v.t<v.dur){
      this.game.audio.bed("warp","warpTravel",warpProg>0.85?0.36*(1-(warpProg-0.85)/0.15):0.36,0.78+0.60*warpProg,0,"ui");
      return;
    }
    this.game.audio.release("warp");
    this.game.audio.play("warpArrive", 0.78);
    this.viaje=null;this.legBase=null;
    if(v.interstellar){if(v.newEdge)this.game.audio.play('chartStamp',.40);this.abrirMapa();this.game.touch.setActive(false);return;}
    const outcome=k?.settled, en=this.game.i18n.language==='en', stationLanding=k?.landFortress===true&&outcome==='won'&&k.siege?.key==='guns'&&k.siege.body===v.destino?.id&&v.destino?.fortress===true;
    if(outcome==='lost')this.towAlondra();
    else if(outcome!=='retired'&&outcome!=='boarded'){const fresh=localLeg(this.course,this.starId,this.cuerpo.id,v.destino.id);this.cargarCuerpo(v.destino,true);if(fresh)this.game.audio.play('chartStamp',.42);}
    // En retirada la órbita y la tripulación del origen seguían congeladas: ni recarga ni reinicio del mundo.
    if(k){bindFlight(this,false);this.game.touch.yardWalk=false;this.game.touch.setActive(true);}
    // La fase orbital final desembarca en F0 alrededor del planeta conquistado; jamás en S0 heliocéntrico.
    if(stationLanding){
      if(this.fondeaFortaleza()){
        this.game.touch.yardWalk=false;this.game.touch.setActive(true);
        this.hud.toast(this.game.i18n.t("fortDocked"),CYAN,3.4);
        if(!checkpoint(this))this.hud.toast(en?'Station entry could not be saved':'No se pudo guardar la entrada a la estación',GOLD,4);
      } else {
        // No seguir en silencio por la ruta normal: eso puede presentar S0 como si fuera F0.
        this.hud.toast(en?'Fortress docking failed; remaining in planetary orbit':'Falló el acoplamiento a la fortaleza; sigues en órbita planetaria',GOLD,4);
        if(!checkpoint(this))this.hud.toast(en?'Orbit state could not be saved':'No se pudo guardar la órbita',GOLD,4);
      }
      return;
    }
    const msg=outcome==='lost'?(en?'Towed to ':'Remolque a ')+this.cuerpo.name+' / D0':(outcome==='retired'||outcome==='boarded')?(en?'Back in orbit: ':'Órbita de salida: ')+this.cuerpo.name:this.game.i18n.t('arrival',{name:v.destino.name});
    this.hud.toast(msg,CYAN,3.4);
    if(outcome==='won'&&heldSalvage(this.flightLog))this.hud.toast((en?'Salvage held: ':'Salvamento en espera: ')+heldSalvage(this.flightLog),GOLD,4);
    if(k&&!checkpoint(this))this.hud.toast(en?'Route logged; arrival will replay on load':'Ruta guardada; se repetirá sólo la llegada',GOLD,4);
    if(!this.yard&&outcome!=='retired'&&outcome!=='boarded')this.game.onOrbitReached(this.planet);
  }

  /**
   * 1.6.3 · Abordar la estación fortaleza desde la órbita del planeta.
   *
   * Sólo con la órbita limpia (tres fases cerradas), en el espacio y con Alondra en
   * vuelo. El plano sale del cuerpo, no del sistema: cada fortaleza tiene el suyo y el
   * astillero solar no cambia. Se guarda antes de entrar; si no hay guardado, no se entra.
   */
  /** ¿Se puede abordar ahora? Consulta pura, para el aviso y para el botón. */
  canFortBoard() {
    const cuerpo = this.cuerpo,
      plan = cuerpo?.fortress ? blockadePlan(this.sistema, cuerpo) : null;
    if (!plan) return false;
    return canBoardFort(this, plan, canLand({ [cuerpo.id]: this.progresoActual() }, plan));
  }

  /** ¿Se puede abordar ahora, y procede? Devuelve `true` si ya se entró. */
  fortBoarding() {
    return this.fondeaFortaleza();
  }

  fondeaFortaleza(forceTest = false) {
    const cuerpo = this.cuerpo;
    if (!cuerpo?.fortress || this.yard || this.inside || this.viaje) return false;
    if(!forceTest){
      const plan=blockadePlan(this.sistema,cuerpo),registro={[cuerpo.id]:this.progresoActual()};
      if(!canBoardFort(this,plan,canLand(registro,plan)))return false;
    }
    const def = makeFortress(cuerpo, this.sistema.seed),
      stats=suitStats(this.workshop.levels);
    this.progreso[cuerpo.id] = { ...this.progreso[cuerpo.id] };
    const crew=forceTest
      ? {health:stats.maxHealth,shield:stats.maxShield,returnGrace:0,shieldRechargeDelay:0,jetFuel:stats.maxJet,fuel:100}
      : {health:this.player.health,shield:this.player.shield,returnGrace:0,
          shieldRechargeDelay:this.player.shieldRechargeDelay,jetFuel:this.player.jetFuel,fuel:this.ship.fuel};
    this.yard = new YardVisit(
      def,
      crew,
      this.inventario, this.bodega, null, this.workshop.levels, cuerpo, this.progreso[cuerpo.id],
    );
    this.yard.eva.livery = this.yard.ship.livery = this.game.crew?.liveryNow?.() ?? (this.game.crew?.livery || null);
    this.player = this.yard.eva;
    this.ship = this.yard.ship;
    this.planet = this.view = this.clima = this.reentrada = this.post = this.site = this.field = null;
    this.visited = null;
    this.hud.toasts.length = 0;
    this.mapaAbierto = false;
    closePack(this);
    forceFortressWeapon(this.sia);
    this.game.touch.yardKeys = this.game.touch.yardButtons = null;
    // El test de desarrollo aparece caminando en D0; la llegada normal conserva la pasarela.
    this.yard.go(forceTest?"walk":"berth");
    if(forceTest){this.yard.node="D0";this.yard.eva.x=this.yard.ship.doorFoot;}
    this.yard.seen.add("D0");
    this.cam = { x: 0, y: 0 };
    return true;
  }

  /**
   * Copia al registro del cuerpo el estado vivo de la visita antes de abandonarla.
   * Las fases orbitales y el progreso interior son independientes, pero comparten ficha;
   * consolidarlos aquí evita que salir de F0 selle de nuevo el aterrizaje o el reingreso.
   */
  guardarProgresoFortalezaActiva() {
    if (!this.yard?.def?.fortress || !this.cuerpo?.id) return false;
    const id = this.cuerpo.id,
      previous = this.progreso?.[id] && typeof this.progreso[id] === "object" ? this.progreso[id] : {},
      current = this.progresoActual();
    this.progreso = { ...(this.progreso || {}), [id]: { ...previous, ...current } };
    this.progreso = saveFortGuardHealth(this.progreso,id,this.yard.fortHp,this.yard.def,this.yard.body);
    this.yard.progresoRecord = this.progreso[id];
    return true;
  }

  /**
   * 1.6.3 · Volver de la fortaleza a la órbita del planeta.
   *
   * Se conserva todo lo cerrado: salas limpias y fases del bloqueo viven en la ficha del
   * cuerpo. Vuelve al espacio, con el casco que traía y la nave en vuelo.
   */
  dejarFortaleza() {
    const y = this.yard;
    if (!y?.def?.fortress) return false;
    const cuerpo = this.cuerpo;
    const crew = { health: this.player.health, shield: this.player.shield, returnGrace: 0,
      shieldRechargeDelay: this.player.shieldRechargeDelay, jetFuel: this.player.jetFuel, fuel: y.ship.fuel };
    const limpia = allClear(y);
    this.guardarProgresoFortalezaActiva();
    this.yard = null;
    this.fortBoxLive = null;
    this.cargarCuerpo(cuerpo, true, crew);
    if (limpia) this.hud.toast(this.game.i18n.t("fortTaken"), GOLD, 4);
    else this.hud.toast(this.game.i18n.t("fortBack"), CYAN, 3.2);
    return true;
  }

  /**
   * 1.6.3 · El traje cae dentro de la fortaleza: se vuelve a la órbita con el equipo
   * entero (nada se pierde) y las salas ganadas siguen ganadas.
   */
  yardDefeat() {
    const y = this.yard;
    if (!y?.def?.fortress) return false;
    this.game.audio.play("radioCut", 0.68);
    const crew = { health: this.player.maxHealth, shield: this.player.maxShield, returnGrace: 3,
      shieldRechargeDelay: 0, jetFuel: this.player.maxJet, fuel: y.ship.fuel };
    const cuerpo = this.cuerpo;
    this.guardarProgresoFortalezaActiva();
    // Haber llegado a F0 prueba que el bloqueo orbital quedó conquistado. Al expulsar
    // a EVA no se debe volver a sellar la estación ni exigir repetir las tres fases.
    const plan = blockadePlan(this.sistema, cuerpo);
    if (plan) {
      const prev = this.progreso?.[cuerpo.id] || {};
      this.progreso = { ...this.progreso, [cuerpo.id]: { ...prev, cleared: plan.phases.map(q => q.key) } };
    }
    this.yard = null;
    this.fortBoxLive = null;
    this.cargarCuerpo(cuerpo, true, crew);
    this.hud.toast(this.game.i18n.t("fortRepelled"), "#ff9378", 4);
    return true;
  }

  towYard() {
    const id=this.flightLog.lastPort;
    return id===this.starId?this.sistema.yard:chartedSystem(this.atlas.byId[id],this.game.state.planetType,this.distant[id]).yard;
  }

  towAlondra() {
    const dest=this.flightLog.lastPort;
    if(dest!==this.starId){
      const record=this.distant[dest]||{};
      this.distant={...this.distant,[this.starId]:this.todoElProgreso()};delete this.distant[dest];
      this.starId=dest;this.sistema=chartedSystem(this.atlas.byId[dest],this.game.state.planetType,record);this.progreso={...record};
      if(this.navMark===dest)this.navMark=null;
    }
    this.galView=null;this.cargarCuerpo(this.sistema.yard,true);
    this.yard.go('berth');this.yard.seen.add('D0');
  }

  openTravelPause() {
    const g=this.game;if(!g.crew?.active||this.paused||!(this.viaje||this.air||this.returning)||!g.crew.alerts.canDisplay())return;
    this.travelTouch=g.touch.active;g.cancelHeld();g.touch.setActive(false);g.audio.clear();
    this.paused=true;this.pauseMode='root';this.pauseIndex=0;this.pauseHoverX=g.mouse.x;this.pauseHoverY=g.mouse.y;
    g.controls.sampler.requireRelease(g.controls.pad());g.canvas.focus?.({preventScroll:true});
  }
  updatePause(c) {
    if (this.pauseMode !== "root") return this.updateSlotPanel(c, this.pauseMode);
    const opts = this.pauseOptions();
    const dir = c.nav;
    if (dir === 'up' || c.input.wasPressed("arrowup") || c.input.wasPressed("w")) this.pauseIndex = (this.pauseIndex + opts.length - 1) % opts.length;
    if (dir === 'down' || c.input.wasPressed("arrowdown") || c.input.wasPressed("s")) this.pauseIndex = (this.pauseIndex + 1) % opts.length;
    const opt = opts[this.pauseIndex];
    const moved=c.mouse&&(c.mouse.x!==this.pauseHoverX||c.mouse.y!==this.pauseHoverY);
    this.pauseHoverX=c.mouse?.x;this.pauseHoverY=c.mouse?.y;
    for (let i = 0; i < opts.length && i < this.pauseRects.length; i++) {
      if ((moved||c.touch?.tap?.down) && c.hovering(this.pauseRects[i])) this.pauseIndex = i;
      if (c.clicked(this.pauseRects[i])) { this.activatePause(opts[i].id); return; }
    }

    if (c.confirmPressed()) this.activatePause(opt.id);
  }

  activatePause(id) {
    const g = this.game;
    if(id==='chat'&&g.crew?.active){g.crew.chatDesk.open();return;}
    // 1.5.3 · Facción: el botón está desactivado hasta pertenecer a una, y una
    // opción desactivada no responde ni por teclado ni por puntero.
    if(id==='faction'&&g.crew?.active){
      if(!g.crew.factions?.state?.()?.me)return;
      g.crew.factionDesk?.open();return;
    }
    if(id==='active'&&g.crew?.active){g.crew.activeDesk.open();return;}
    if(id==='handoff'&&g.crew?.active){g.crew.handoffDesk.open();return;}
    if(id==='fleet'&&g.crew?.active){g.crew.console.open();return;}
    if(g.crew?.active && (id==='load'||id==='save'))return;
    if (id === "resume") this.paused = false;
    else if (id === "save") {
      this.pauseMode = "save";
      this.slotMouseX=g.mouse.x;this.slotMouseY=g.mouse.y;this.slotIndex=this.loadedImport>=0&&!g.saves.isEmpty(3+this.loadedImport)?3+this.loadedImport:Math.max(0,g.saves.latest());
    } else if (id === "load") {
      this.pauseMode = "load";
      this.slotMouseX=g.mouse.x;this.slotMouseY=g.mouse.y;this.slotIndex=this.loadedImport>=0&&!g.saves.isEmpty(3+this.loadedImport)?3+this.loadedImport:Math.max(0,g.saves.latest());
    } else if (id === "settings") g.settings.open();
    else if (id === "radar") this.radar.toggle();
    else if (id === "menu") g.leaveExpedition();
  }

  /**
   * Panel de espacios, en modo 'save' o en modo 'load'.
   * Guardar responde siempre: un espacio libre es, precisamente, donde cabe
   * la partida nueva. Cargar descarta la partida en curso, asi que solo
   * responde en los espacios que tienen algo.
   */
  updateSlotPanel(c, mode) {
    const g = this.game;
    // con el aviso en pantalla el panel deja de responder: solo manda el aviso
    if (this.slotPendiente >= 0) { this.updateSlotConfirm(c); return; }

    if(switchBank(this,c))return;
    // 1.6.6 · El cuarto renglón es el autoguardado: no es un espacio manual.
    const base=this.slotIndex>=3?3:0,rows=mode==='save'?3:4;
    const filled=(i)=>i===AUTO_INDEX?!!g.saves.autoRecord():!g.saves.isEmpty(i);
    if(c.padEdge(3)&&filled(this.slotIndex)){this.erase={index:this.slotIndex,yes:false};return;}
    const idx=()=>this.slotIndex===AUTO_INDEX?base:(this.slotIndex-base+3)%3;
    if (c.nav==='up' || c.input.wasPressed("arrowup") || c.input.wasPressed("w")) this.slotIndex=rows===4&&this.slotIndex===AUTO_INDEX?base+2:base+(idx()+2)%3;
    if (c.nav==='down' || c.input.wasPressed("arrowdown") || c.input.wasPressed("s")) this.slotIndex=rows===4&&this.slotIndex===AUTO_INDEX?base:(this.slotIndex===base+2?AUTO_INDEX:base+(idx()+1)%3);

    // raton y dedo: se elige y se confirma el espacio en el mismo gesto
    const moved=this.slotMouseX!==g.mouse.x||this.slotMouseY!==g.mouse.y;this.slotMouseX=g.mouse.x;this.slotMouseY=g.mouse.y;
    for (let i = 0; i < this.slotRects.length; i++) {
      if (moved && c.hovering(this.slotRects[i])) this.slotIndex = i>=3?AUTO_INDEX:base+i;
      if (c.clicked(this.slotRects[i])) {
        const pick=i>=3?AUTO_INDEX:base+i;
        if (this.slotAcepta(mode, pick)) this.useSlot(mode, pick);
        return;
      }
    }

    // volver y borrar: raton y dedo
    const botones = this.slotButtons;
    if (botones.back && c.clicked(botones.back)) { this.closeSlotPanel(mode); return; }
    if (botones.del && c.clicked(botones.del) && filled(this.slotIndex)) {
      this.erase={index:this.slotIndex,yes:false};
      return;
    }

    // confirmar y actuar son gestos distintos: enter vale como los dos, asi
    // que hay que salir aqui o borraria lo que acaba de guardar
    if (c.confirmPressed()) {
      if (this.slotAcepta(mode, this.slotIndex)) this.useSlot(mode, this.slotIndex);
      return;
    }
    if (c.actionPressed() && !c.padEdge(2)) {
      if (!filled(this.slotIndex)) {
        this.closeSlotPanel(mode); // sin ESC en tactil: B sobre un espacio libre vuelve
      } else {
        this.erase={index:this.slotIndex,yes:false};
      }
    }
  }

  /**
   * Aviso de "¿sobreescribir?": las flechas cambian de opcion, confirmar
   * acepta y la accion (o ESC) cancela. Empieza puesto en cancelar, que es lo
   * que menos duele si el jugador da a lo que sea sin mirar.
   */
  updateSlotConfirm(c) {
    const g = this.game;
    const mueve = c.mapPadStep() || ["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"]
      .some((k) => c.input.wasPressed(k));
    if (mueve) {
      this.slotConfirmOpcion = this.slotConfirmOpcion ? 0 : 1;
      g.audio.tone(520, 0.04, "square", 0.1, "ui", "ui", "uiTick");
    }
    const rects = this.slotConfirmRects;
    if (rects) {
      if (c.clicked(rects.yes)) { this.resolverSobreescribir(true); return; }
      if (c.clicked(rects.no)) { this.resolverSobreescribir(false); return; }
    }
    if (c.confirmPressed()) { this.resolverSobreescribir(this.slotConfirmOpcion === 1); return; }
    if (c.actionPressed()) this.resolverSobreescribir(false);
  }

  /** Cierra el aviso y, si el jugador ha dicho que si, guarda en ese espacio. */
  resolverSobreescribir(acepta) {
    const index = this.slotPendiente;
    this.slotPendiente = -1;
    this.slotConfirmRects = null;
    this.slotConfirmOpcion = 0;
    if (acepta && index >= 0) this.saveToSlot(index);
  }

  /** Un espacio sirve para guardar siempre; para cargar, solo si esta ocupado. */
  slotAcepta(mode, index) {
    // El autoguardado no se escribe a mano nunca: sólo se carga o se borra.
    if (index === AUTO_INDEX) return mode !== "save" && !!this.game.saves.autoRecord();
    return mode === "save" && index<3 || !this.game.saves.isEmpty(index);
  }

  /** Vuelve al menu de pausa dejando marcada la opcion de la que se salio. */
  closeSlotPanel(mode) {
    this.slotPendiente = -1;
    this.slotConfirmRects = null;
    this.pauseMode = "root";
    const ids = this.pauseOptions().map((o) => o.id);
    const i = ids.indexOf(mode);
    this.pauseIndex = i >= 0 ? i : 0;
  }

  /** Confirma un espacio segun el modo: guarda la partida o carga la guardada. */
  useSlot(mode, index) {
    if (mode === "load") {
      const rec = this.game.saves.get(index);
      if (!rec) return;
      this.game.enterExpedition(rec);
      return;
    }
    // guardar encima de una partida hecha pide confirmacion: un dedazo no
    // puede borrar veinte horas de exploracion
    if (!this.game.saves.isEmpty(index)) {
      this.slotPendiente = index;
      this.slotConfirmOpcion = 0;
      this.game.audio.tone(300, 0.07, "square", 0.2, "ui", "ui", "uiCancel");
      return;
    }
    this.saveToSlot(index);
  }

  pauseOptions() {
    const { i18n } = this.game;
    if(this.game.crew?.active){
      // 1.5.3 · El botón de facción está siempre a la vista: si no perteneces a
      // una, se ve **desactivado con su motivo**, no desaparece.
      const st=this.game.crew.factions?.state?.(),en=i18n.language==='en';
      const mine=!!st?.me;
      // Sin facción el botón se ve **apagado y sin frase**: el estado se lee en
      // el propio aspecto, no en un renglón de texto dentro del botón. El motivo
      // completo sigue estando en Pausa → Facciones y en la ficha del contacto.
      return [{id:'resume',label:i18n.t('resume')},{id:'fleet',icon:'map',label:en?'Expedition atlas':'Atlas de la expedición'},{id:'chat',icon:'contact',label:'Chat'},{id:'active',icon:'contact',label:en?'Active pilots':'Jugadores activos'},{id:'faction',icon:'contact',label:mine?(en?'Faction: ':'Facción: ')+st.name:(en?'Factions':'Facciones'),off:!mine,why:''},{id:'handoff',icon:'contact',label:en?'Continue here':'Continuar aquí'},{id:'settings',label:i18n.t('settings')},{id:'menu',label:en?'Leave expedition':'Salir de la expedición'}];
    }
    return [
      { id: "resume", label: i18n.t("resume") },
      { id: "save", label: i18n.t("saveGame") },
      { id: "load", label: i18n.t("loadGame") },
      { id: "settings", label: i18n.t("settings") },
      { id: "radar", label: i18n.t("radarSetting") + ": " + i18n.t(this.radar.enabled ? "rdOn" : "rdOff") },
      { id: "menu", label: i18n.t("toMenu") },
    ];
  }

  cameraPosition(dt, { w, h }) {
    // Mismo lienzo que renderScene, también en el primer paso tras una pinza o un giro.
    const target = this.ship.aboard ? this.ship : this.player;
    const lead = this.ship.aboard ? clamp(this.ship.vx * 0.28, -46, 46) : clamp(this.player.vx * 0.5, -30, 30);
    const desiredX = target.x + lead - w / 2;
    const desiredY = target.y - h/2 - (this.ship.aboard ? this.ship.h*.45 : 19);

    return {
      x: wrap(this.cam.x + wrapDelta(this.cam.x, desiredX, this.planet.width) * (1 - Math.exp(-9 * dt)), this.planet.width),
      y: Math.min(approach(this.cam.y, desiredY, 7, dt), Math.max(0, this.planet.height - h)),
    };
  }

  /**
   * Fila del horizonte para las sierras lejanas. Se promedia el suelo de toda
   * la pantalla y despues se suaviza despacio: tomar la altura de una columna
   * sola hacia que el horizonte saltase cada vez que el explorador pisaba una
   * loma, y las sierras subian y bajaban de golpe.
   */
  updateHorizon(dt, w) {
    let suma = 0, n = 0;
    for (let x = 0; x <= w; x += 32) {
      suma += this.planet.surfaceAt(this.cam.x + x);
      n++;
    }
    const objetivo = suma / n - this.cam.y;
    if (this.horizonY === null) this.horizonY = objetivo;
    else this.horizonY += (objetivo - this.horizonY) * (1 - Math.exp(-1.8 * dt));
  }

  // ------------------------------------------------------------------ render

  /** Acercamiento del mundo: 1 es el tamaño normal del escenario. */
  escalaMundo() {
    const z = this.game ? this.game.zoom : 1;
    return Number.isFinite(z) ? z : 1;
  }

  /** La preferencia es global; el prototipo sólo se aplica a superficie natural. */
  pseudo3DActive(worldOnly = false) {
    return pseudo3DEligible(this, worldOnly);
  }

  /** Dibuja la escena original o su proyección visual, sin cambiar el estado del juego. */
  renderWorld(ctx, w, h, worldOnly = false) {
    // Portal y miniaturas son capturas 2D auxiliares: no deben alterar los
    // datos de proyección que el puntero está usando en la pantalla principal.
    if (worldOnly) return this.renderScene(ctx, w, h);
    this.pseudo3d.lastProjection = null;
    this.pseudo3d.lastStrips = 0;
    return this.pseudo3DActive(false)
      ? this.pseudo3d.render(
          this, ctx, w, h,
          (source, view, sw, sh) => this.renderWorldLighting(source, view, sw, sh, sw, sh, this.ship, this.player),
          this.game.renderer.resolutionScale)
      : this.renderScene(ctx, w, h);
  }

  /** Convierte ratón/dedo visible a coordenadas de la hoja 2D para apuntar. */
  pointerForWorld(point) {
    return pointerToWorldScreen(this, point);
  }

  /**
   * Dibuja el escenario: cielo, sierras, terreno, arboles y personajes.
   * Nada de interfaz. Lo usan tanto la pantalla como la miniatura de la
   * partida guardada, que antes salia del menu de pausa y no del planeta.
   */
  renderScene(ctx, w, h) {
    if(this.inside){if(this.inside.orbital)wreckInterior(ctx,w,h,this);else if(this.inside.site)ruinRoomArt(ctx,w,h,this);else habRoomArt(ctx,w,h,this);return;}
    if(this.yard){yardWorld(ctx,w,h,this);return;}
    const ship = this.ship, player = this.player;
    // Actualiza los controles gráficos también en órbita, no sólo en superficie.
    this.view.setPreset(this.game.graphics ? this.game.graphics.getPreset() : null);
    const plan=this.supplyModal?.kind==='plan'?this.supplyModal.plan:null;
    const camX=plan?wrap(plan.x-w*.5+clamp(wrapDelta(plan.x,player.x,this.planet.width)*.42,-w*.16,w*.16),this.planet.width):this.cam.x;
    const camY=plan?plan.y-h*.62:this.cam.y;
    const blend = ship.spaceBlend;
    // el bioma no cambia de golpe en la frontera: se funde con el vecino
    const rawMix = this.planet.biomeBlendAt(ship.aboard ? ship.x : player.x);
    const mix = this.view.preset.blend ? rawMix : rawMix.a;
    const biome = typeof mix === 'string' ? mix : mix.a;
    // El cielo sigue la altitud de la nave y, a pie, baja a cero despacio.
    // Antes se tomaba la altura del explorador sobre el terreno, que salta
    // cada vez que pisa un desnivel: de ahi el parpadeo de color.
    const focusAlt = this.skyAlt;

    if (blend < 1) {
      const skyEnd=diagnostics.start("scene.sky_horizon_clouds");
      const fundido = clamp(1 - focusAlt / 1400, 0, 1);
      const ciclo = cicloDia(this.hora);
      // de noche salen las estrellas ademas de por la altitud
      const estrellas = Math.max(clamp((focusAlt - 380) / 560, 0, 1), ciclo.estrellas * fundido);
      const luzSolar = ciclo.luz * this.view.daylight;
      this.view.drawSky(ctx, camY, focusAlt, mix, estrellas, luzSolar);
      // El disco corresponde a la estrella de este sistema, no a la paleta del bioma.
      this.view.drawSun(ctx, camX, focusAlt, mix, this.hora, this.view.daylight);
      this.view.drawParent(ctx,camX,focusAlt);
      this.view.drawSurfaceMoons(ctx, camX, focusAlt, this.hora, this.time, this.view.daylight);
      this.view.drawClouds(ctx, camX, this.time, mix, fundido, { ...this.clima, kind: this.cuerpo?.kind, atmosphere: this.cuerpo?.hasAtmosphere !== false });
      this.view.drawRidges(ctx, camX, camY, focusAlt, mix, this.horizonY);
      skyEnd?.();
      const terrainEnd=diagnostics.start("scene.terrain");
      this.view.drawTerrain(ctx, camX, camY);
      terrainEnd?.();
      const caveEnd=diagnostics.start("scene.caves_water_relief");
      drawBlockBursts(ctx, this.blockBursts, camX, camY, this.planet.width);
      const eye=grottoEyes(this);drawRelief(ctx,this.planet,camX,camY,w,h,eye);drawGrotto(ctx,this.planet,camX,camY,w,h,eye);
      drawWater(ctx,this.planet.water,camX,camY,w,h,this.time,eye);
      grottoDrops(ctx,this.planet,camX,camY,w,h,eye);
      drawLava(ctx,this.planet.lava,camX,camY,w,h,this.time);
      drawSheet(ctx,this.planet.sheet,camX,camY,w,h);
      caveEnd?.();
      player.trail.draw(ctx,camX,camY,w,h);
      const vegetationEnd=diagnostics.start("scene.vegetation_fauna_effects");
      drawVegetation(ctx,this.planet,camX,camY,w,this.time,this.view.preset.wind?this.clima?.viento||0:0,this.view.preset.tileVariants>1);
      drawPlants(ctx, this.planet, camX, camY, w);
      drawPrairie(ctx,this.fauna,camX,camY,w,h);
      oreArt(ctx,this,camX,camY,w,h);
      heatArt(ctx,this,camX,camY,w,h);
      vesperiteArt(ctx,this,camX,camY,w,h);
      if(this.site) drawOutpost(ctx,this.site,camX,camY,w,h,this.time,nightSurface(this.hora));
      vegetationEnd?.();
    }
    if (blend < 1 && this.clima) {
      const weatherEnd=diagnostics.start("scene.weather");
      this.clima.draw(ctx,mix,camX,camY);
      weatherEnd?.();
    }
    if (blend > 0) {
      const orbitEnd=diagnostics.start("scene.orbit");
      ctx.save();
      ctx.globalAlpha = blend;
      // La silueta se consulta del cuerpo activo en cada frame: al volver a órbita desde F0
      // no depende de que una instancia de renderer antigua conserve el indicador inicial.
      this.view.drawSpace(ctx, ship.altitude, ship.x, this.time,
        this.cuerpo?.kind === "planeta" && this.cuerpo.fortress === true);
      if(this.wreck && ship.canNavigate)flybyWreck(ctx,w,h,this);
      ctx.restore();
      orbitEnd?.();
    }

    if (this.reentrada) this.reentrada.drawTras(ctx, camX, camY, w);
    if (!this.paused && !this.invOpen && !this.mapaAbierto && !this.viaje) this.radar.guides(ctx, camX, camY, ship);
    if(ship.free&&blend<1){drawPost(ctx,this.post,camX,camY,w,h);drawRoster(ctx,this,camX,camY,w,h);drawLoot(ctx,this.field,camX,camY,this.time);}
    if(blend<1){beaconOutside(ctx,this,camX,camY,w,h);ruinsOutside(ctx,this,camX,camY,w,h);fieldHabArt(ctx,this,camX,camY,w,h);}
    if(ship.free && this.lampOn && lampArea(this)==='cave')caveLight(ctx,this,camX,camY);
    // En una toma superpuesta el casco y el traje propios quedan en primer plano; nunca se desplaza el pie físico.
    const radio=this.game.crew?.radio, peers=radio?.fieldShips(ctx,this,camX,camY,w,h);
    ship.render(ctx,camX,camY);
    hullLights(ctx,this,camX,camY,w,h,true);
    if (this.reentrada) {this.reentrada.drawDelante(ctx,camX,camY);this.reentrada.drawBordes(ctx,w,h); }
    player.fx.draw(ctx,camX,camY);
    if(blend<1)boxesArt(ctx,this,camX,camY,w,h);
    radio?.fieldSuits(ctx,this,peers);
    if(this.returning?.phase==='sync' && ship.visibleEVA){
      syncSuit(ctx,this,player.screenX(camX),player.y-camY,player.h,()=>player.render(ctx,camX,camY));
    }else if (ship.visibleEVA) {
      let tip;
      const held=ship.free?(dst,hand,dx,dy)=>{const q=drawTool(dst,hand,player.facing,this.swing,this.time,this.sia);tip={x:q.x+dx,y:q.y+dy};}:null;
      const grip=player.render(ctx,camX,camY,ship.free ? this.swing : null,lampArea(this)?!!this.lampOn:null,held);
      clippedSensor(ctx,this,camX,camY);
      if (grip) {
        if(this.sia.mode==='broca'){this.drawToolAim(ctx,camX,camY,player,grip);this.drawForce(ctx,camX,camY,player);}
        else {if(this.sia.flash>0)muzzleFlash(ctx,tip,this.sia.angle,player.facing);
          if(this.game.controls.usingPad&&!this.paused&&!this.invOpen){const dx=Math.cos(this.sia.angle)*player.facing,dy=Math.sin(this.sia.angle),x=Math.round(tip.x+dx*36),y=Math.round(tip.y+dy*36);
            ctx.fillStyle='#263439';ctx.fillRect(x-3,y-1,7,3);ctx.fillRect(x-1,y-3,3,7);ctx.fillStyle='#ffd582';ctx.fillRect(x-3,y,2,1);ctx.fillRect(x+2,y,2,1);ctx.fillRect(x,y-3,1,2);ctx.fillRect(x,y+2,1,2);}}

      }
    }
    if(ship.free)this.field.draw(ctx,camX,camY);
    radio?.fieldNames(ctx,peers);
    return { x:camX, y:camY };
  }

  // Fuentes emisivas, no un tinte de toda la pantalla. La cámara puede estar centrada
  // en el emplazamiento de un puesto en vez de EVA; usar siempre el origen que realmente se pintó.
  surfaceBeams(ctx,view,w,h) {
    hullLights(ctx,this,view.x,view.y,w,h);
    if(this.lampOn && ['surfaceNight','lowLightSurface'].includes(lampArea(this)))caveLight(ctx,this,view.x,view.y);
  }

  /** Iluminación del mundo; en 3D se ejecuta antes de proyectar la hoja. */
  renderWorldLighting(ctx, view, w, h, worldW, worldH, ship = this.ship, player = this.player) {
    const ciclo = cicloDia(this.hora);
    if (view && this.view && ship.spaceBlend < 1 && !ship.inOrbit) {
      applySolarLight(ctx, w, h, this.view.daylight, ciclo.luz,
        this.view.star?.tint || "#ffdb8f", 1 - ship.spaceBlend);
    }
    if (ciclo.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = ciclo.alpha;
      ctx.fillStyle = ciclo.tinte;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if(view && (nightSurface(this.hora) || lowLuminosity(this)) && !ship.inOrbit){
      ctx.save();ctx.scale(w/worldW,h/worldH);this.surfaceBeams(ctx,view,worldW,worldH);ctx.restore();
    }
    if(ship.spaceBlend<1 && this.planet.lava?.cells.size && ciclo.luz<.44){
      ctx.save();ctx.scale(w/worldW,h/worldH);
      glowLava(ctx,this.planet.lava,this.cam.x,this.cam.y,worldW,worldH,ciclo.luz,1-ship.spaceBlend);
      ctx.restore();
    }
    if(this.site?.online && ciclo.alpha>.08){
      ctx.save();ctx.scale(w/worldW,h/worldH);
      drawSiteLight(ctx,this.site,this.cam.x,this.cam.y,worldW,worldH,this.time,ciclo.alpha,ship,player);
      ctx.restore();
    }
  }

  render(renderer, alpha = 0, worldOnly = false) {
    const ctx = renderer.ctx;
    const w = renderer.width, h = renderer.height;
    if(!worldOnly)this.game.touch.wikiRect=this.bookRect=null;
    if(!worldOnly)this.hud.lampRect=this.game.touch.lampRect=null;
    if(!worldOnly && this.game.crew?.active && this.paused && (this.viaje||this.air||this.returning)){
      if(this.air){flightView(ctx,w,h,this);}else if(this.viaje)renderWarp(ctx,w,h,this.game.i18n,warpLabel(this),this.ship);else{ctx.fillStyle='#142a31';ctx.fillRect(0,0,w,h);}
      this.game.touch.setActive(false);this.pauseRects=this.hud.renderPause(ctx,this.game.i18n,this.pauseIndex,this.pauseOptions());return;
    }
    if(this.air&&!worldOnly){flightView(ctx,w,h,this);return;}
    if(!worldOnly && (this.viaje || this.mapaAbierto&&this.galView)){this.game.touch.setActive(false);this.renderPanels(ctx,w,h);return;}
    const ship = this.ship, player = this.player;
    // el mundo, con el zoom que tenga puesto el jugador; la interfaz va
    // despues, sobre el lienzo entero y siempre del mismo tamaño
    const ctxMundo = renderer.beginWorld(this.escalaMundo());
    const worldW = renderer.worldW, worldH = renderer.worldH;
    this.view?.syncSize(worldW, worldH);
    if (this.clima) this.clima.resize(worldW, worldH);
    if(diagnostics.enabled){diagnostics.gauge("scene.worldWidth",worldW);diagnostics.gauge("scene.worldHeight",worldH);}
    const sceneEnd=diagnostics.start("scene.renderScene");
    const view = this.renderWorld(ctxMundo, worldW, worldH, worldOnly);
    // Sólo se omite la pasada 2D si la proyección realmente se pudo crear.
    const projected = !worldOnly && this.pseudo3d.lastProjection !== null;
    sceneEnd?.();
    renderer.endWorld();
    if(this.returning && !worldOnly){disconnectHUD(ctx,w,h,this);return;}
    if(worldOnly && (this.inside || this.yard))return;
    if(this.supplyModal && !worldOnly){this.game.touch.setActive(false);this.hud.packButton=this.hud.toolRect=null;supplyPanel(ctx,w,h,this);return;}
    if(this.inside){cabinHUD(ctx,w,h,this,!this.paused&&!this.invOpen);this.renderPanels(ctx,w,h);return;}
    if(this.yard){
      const clear=!this.paused&&!this.invOpen&&!this.mapaAbierto&&!this.viaje,t=this.game.touch,y=this.yard;
      t.setMapaVisible(ship.canNavigate);t.setActionIcon(y.near()?.to==='ship'?'nave':'letra');
      t.yardWalk=y.walk;t.yardButtons=[...y.actions().map(q=>q[0]),'P','M',...(ship.canNavigate?['S']:[])];
      if(!this.mapaAbierto&&!this.viaje)yardHUD(ctx,w,h,this,clear);
      t.yardKeys=clear?y.keys:null;t.siaRect=null;t.fireTouch=false;
      if(y.def?.fortress&&y.walk){
        // 1.6.3 · Marcador propio de la fortaleza, en el mismo HUD de siempre.
        const p=this.player;
        this.hud.render(ctx,{touch:t&&this.game.touchDetected&&!this.game.controls.usingPad,pad:this.game.controls.usingPad,
          phaseLabel:'',fuelLabel:'',placeName:y.body?.name||y.def.name,
          biomeLabel:this.game.i18n.language==='en'?'F0 FORTRESS':'F0 · FORTALEZA',
          health:p.health,shield:p.shield,maxHealth:p.maxHealth,maxShield:p.maxShield,
          unit:this.sia,toolFixed:true,toolDown:this.game.touch.buttons.T.down,bag:inventorySummary(this.inventario,this.game.i18n),
          pointerBag:!this.game.controls.usingPad&&!this.game.touchDetected,hora:this.hora,fps:this.game.fps||60,
          explored:y.roomCount/Math.max(1,(y.body?.rooms?.length||y.def.rooms.length)),playerU:0,shipU:0,
          lampRect:null},this.game.i18n);
        t.siaRect=this.hud.toolRect;t.fireTouch=this.sia.mode==='fuego';
      }
      this.renderPanels(ctx,w,h);return;
    }
    // En 2D se conserva el orden histórico; en 3D ya viajó dentro de la hoja.
    if (!projected) this.renderWorldLighting(ctx, view, w, h, worldW, worldH, ship, player);
    if(worldOnly)return; // el portal muestra la escena iluminada, sin pausa, ranuras ni HUD
    const biome = this.planet.biomeAt(ship.aboard ? ship.x : player.x);
    const state = {
      planet: this.planet,
      exposure: exposureAt(this),
      biomeLabel: (BIOMES[biome] ? BIOMES[biome][this.game.i18n.language] : biome),
      aboard: ship.aboard,
      altitude: ship.aboard ? ship.altitude : 0,
      jetFuel: player.jetFuel,maxJet:player.maxJet,maxHealth:player.maxHealth,maxShield:player.maxShield,
      phaseLabel: phaseLabel(ship, this.game.i18n,player),
      fuelLabel: Math.round(ship.fuel) + "%",
      fuelLow: ship.fuel < 25,
      space: ship.state === "space",
      explored: this.explored(),
      health: this.player.health,
      shield: this.player.shield,
      playerU: wrap(player.x, this.planet.width) / this.planet.width,
      shipU: wrap(ship.x, this.planet.width) / this.planet.width,
      bag: inventorySummary(this.player.inventory, this.game.i18n),
      unit:ship.free&&!this.paused&&!this.invOpen&&!this.mapaAbierto&&!this.viaje?this.sia:null,
      pad:this.game.controls.usingPad,postU:ship.free&&this.post?this.post.base/this.planet.width:null,
      pointerBag:!this.invOpen&&!this.paused&&!this.mapaAbierto&&!this.viaje&&!this.game.controls.usingPad&&!this.game.touchDetected,
      hora: this.hora,          // reloj del planeta, en el panel de la izquierda
      fps: this.game.fps || 60,
      touch: this.game.touchDetected,   // el resumen del saco baja si hay botones
      hint: contextualHint({
        swimming: ship.free && player.medium.fill>0 && (player.medium.deep||player.swimCarry),
        pad:this.game.controls.usingPad,
        phase: ship.phase, emergency: ship.emergency, fuel:ship.fuel,
        aboard: ship.aboard,
        emptyBag: !ship.aboard && this.player.inventory.total() === 0,
        touch: this.game.touchDetected,
        nearShip: !ship.aboard && ship.canBoard(player),
        space: ship.state === "space",
        landed: ship.state === "landed",
        altitude: ship.altitude,
      }, this.game.i18n),
    };
    if(state.touch&&!state.pad){const t=this.game.touch;
      const bbox=(b,rad)=>({x:b.x-rad,y:b.y-rad,w:2*rad+1,h:2*rad+1});
      state.touchRects=[bbox(t.stickBase,34),...t.botonesActivos().map(n=>bbox(t.buttons[n],t.buttons[n].r))];}
    this.hud.lampRect=this.game.touch.lampRect=state.lampRect=lampButtonRect(this,w);
    state.mouse=!state.pad&&!state.touch?this.game.mouse:null;state.toolDown=!!this.game.touch.buttons.T.down;
    const keyAct=state.pad?'X':state.touch?'B':'E';
    // 1.6.3 · En órbita de una fortaleza limpia, el aviso y su placa ofrecen el abordaje.
    if(ship.state==='space'&&this.canFortBoard()){
      state.hint=this.game.i18n.t(state.pad?'fortBoardHintPad':state.touch?'fortBoardHintTouch':'fortBoardHint');
    }
    if(state.unit && !ship.canBoard(player)){
      if(this.sia.mode==='fuego')state.hint=this.game.i18n.t(state.pad?'fireHintPad':state.touch?'fireHintTouch':'fireHint');
      if(this.post?.state==='aviso')state.hint=this.game.i18n.t('probeWarn');
      if(this.post?.atPost(ship,player))state.hint=this.game.i18n.t('probeReset',{key:keyAct});
    }
    const consoleHere = this.site?.atConsole(ship,player) && !(this.site.online && ship.canBoard(player));
    if(ship.free && this.site?.seen && !ship.canBoard(player) && Math.abs(wrapDelta(player.x,this.site.terminalX,this.planet.width))<260) {
      state.hint=this.site.online?null:this.game.i18n.t(player.inventory.has('crystal')?'siteReturn':this.site.hasVein()?'siteFindOre':'siteNeedImport');
    }
    if(consoleHere){
      const key=this.game.controls.usingPad?'X':this.game.touchDetected?'B':'E';
      state.hint=this.game.i18n.t(this.site.online?'siteRead':player.inventory.has('crystal')?'siteInstall':'siteInspect',{key});
    }
    const nr=ruinNear(this);if(nr)state.hint=this.game.i18n.t(VESTIGES[nr.kind].mode==='surface'?'vEnterLab':'vEnterDome',{key:keyAct});
    else if(cableNear(this))state.hint=this.game.i18n.t('vCable');
    const bHere=beaconNear(this);if(bHere)state.hint=this.game.i18n.t(bHere,{key:keyAct});
    if(radioRange(this))state.hint=this.game.i18n.t('wBeacon',{key:keyAct});
    if(this.hab){state.habU=this.hab.x/this.planet.width;if(atHab(this))state.hint=this.game.i18n.t('habAccess',{key:keyAct});}
    const clear=!this.paused&&!this.invOpen&&!this.mapaAbierto&&!this.viaje;
    const nearBox=clear&&nearReturns(this).length>0;
    if(nearBox)state.hint=keyAct+' / '+this.game.i18n.t('lrOpen');
    state.returnReadout=clear?visorReturn(this):'';
    state.radarRect=clear?this.radar.panel(ctx,w,h,ship,this.game.i18n):null;
    state.siteNav=!!this.site&&clear;
    if (!this.mapaAbierto && !this.viaje) this.hud.render(ctx, state, this.game.i18n);

    if(this.site && !this.paused && !this.invOpen && !this.mapaAbierto && !this.viaje)
      this.site.navigation(ctx,w,h,ship.aboard?ship.x:player.x,this.game.i18n);

    const lb=!!state.lampRect&&!nearBox&&!nr&&(!bHere||bHere==='bDig')&&!atHab(this)&&!consoleHere&&!this.post?.atPost(ship,player)&&!ship.canBoard(player);
    this.game.touch.lampLit=this.lampOn;lampButton(ctx,this,state.lampRect);
    this.game.touch.setActionIcon(lb?'lamp':!nearBox && !consoleHere && !ship.aboard && ship.canBoard(player) ? "nave" : "letra");
    if(clear)this.renderFlyers(ctx);
    this.game.touch.siaRect=state.unit?this.hud.toolRect:null;this.game.touch.fireTouch=!!state.unit&&this.sia.mode==='fuego';
    this.renderPanels(ctx,w,h);
  }

  renderPanels(ctx,w,h) {
    // los controles tactiles van despues del panel de pausa para que sigan
    // visibles y pulsables mientras el jugador navega por el menu
    if (this.paused) {
      if (this.pauseMode !== "root") {
        const ui = renderSlotPicker(ctx, w, h, this.game.saves, this.slotIndex,
          this.game.i18n, this.pauseMode,
          this.game.i18n.t(this.pauseMode === "save" ? "saveGame" : "loadGame"),this.game.controls.usingPad,this.slotPendiente<0);
        this.slotRects = ui.rows;
        this.slotButtons = { back: ui.back, del: ui.del, keys:ui.keys };
        if(this.erase){const q=this.erase;q.rects=renderSlotConfirm(ctx,w,h,this.game.saves,q.index,+q.yes,this.game.i18n,true,true);}
        if (this.slotPendiente >= 0) {
          this.slotConfirmRects = renderSlotConfirm(ctx, w, h, this.game.saves,
            this.slotPendiente, this.slotConfirmOpcion, this.game.i18n,false,this.game.controls.usingPad);
        } else {
          this.slotConfirmRects = null;
        }
      } else {
        this.pauseRects = this.hud.renderPause(ctx, this.game.i18n, this.pauseIndex, this.pauseOptions());
      }
    }
    if(this.mapaAbierto && this.galView){this.chartUi=renderGalaxy(ctx,w,h,this);}
    else if (this.mapaAbierto) {
      const ui = renderStarMap(ctx, w, h, this.game.i18n, this.sistema, this.time, this.mapIndex, this.game.touchDetected, this.site || this.progreso[this.sistema.seleneId]?.selene,this.game.controls.usingPad,this);
      this.chartUi=ui;
      if(this.survey)this.survey.dismiss=dossier(ctx,w,h,this.game.i18n,this.sistema.porId[this.survey.id],this.survey.rows,this.survey.id===this.cuerpo.id?this.hab:this.progreso[this.survey.id]?.hab,knownSignal(this,this.sistema.porId[this.survey.id]),this.survey.ambient,this.progreso[this.survey.id],this.game.crew?.active?this.game.crew.fleet.site(this,this.survey.id):null);
      this.mapRects = ui.rects;
      this.mapClose = ui.close;
      this.mapSignal = ui.signal;
    }
    this.fleetRect=null;
    if(this.game.crew?.active&&this.mapaAbierto&&!this.viaje){const l=this.game.crew,en=this.game.i18n.language==='en',n=l.ground.book.pendingCount;const survey=!!this.survey;
      const r=this.fleetRect=survey?{x:Math.max(4,Math.floor((w-Math.min(380,w-14))/2)+8),y:Math.floor((h+Math.min(207,h-8))/2)-25,w:Math.min(211,w-150),h:18}:fleetBadgeRect(w,!!this.galView);
      ctx.fillStyle='#10282f';ctx.fillRect(r.x,r.y,r.w,r.h);ctx.fillStyle=l.storageIssue?'#ff9b71':n?'#efc17e':'#8ac6b2';ctx.fillRect(r.x,r.y,2,r.h);
      if(survey){const v=l.fleet.site(this,this.survey.id);drawText(ctx,(v?.mode==='dispute'?(en?'Vote':'Votar'):v?.owner?(en?'Founder':'Fundador'):'Atlas')+'  /  '+(v?.owner?v.owner.name.slice(0,16):v?.mode==='free'?(en?'Unclaimed':'Sin colonia'):(en?'Disputed':'En disputa')),r.x+5,r.y+5,'#daeadc');}
      else{drawText(ctx,(l.storageIssue?(en?'NOT SAVED':'SIN GUARDAR'):l.radio?.ch?(en?'Live link':'Directo'):(en?'No live link':'Sin directo'))+(this.game.controls.usingPad?' · R3':' · T'),r.x+5,r.y+4,'#daeadc');drawText(ctx,(en?'Pending digs: ':'Excav. pend.: ')+n,r.x+5,r.y+15,n?'#efc17e':'#9bb6ae');}}
    if (this.viaje) renderWarp(ctx, w, h, this.game.i18n, warpLabel(this), this.ship);
    if (this.invOpen) {
      this.invUi = renderInventory(ctx,w,h,this);
    }
    if(!this.paused&&!this.invOpen&&!this.mapaAbierto&&!this.viaje)bookHUD(ctx,w,h,this);
    this.game.touch.render(ctx);
    if(this.game.crew?.active&&this.game.crew.storageIssue&&!this.mapaAbierto){const msg=this.game.i18n.language==='en'?'LOCAL SAVE FAILED':'SIN GUARDAR';ctx.fillStyle='#3b2327';ctx.fillRect(w-103,4,98,13);drawText(ctx,msg,w-99,7,'#ffbd91');}
  }
}
