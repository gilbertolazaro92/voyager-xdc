/** Taller de sonido. Cada golpe combina resonadores de frecuencia barrida y bandas de
 * ruido con su propia envolvente. Sólo se sintetiza un timbre la primera vez que se usa.
 * Las muestras son mono; la posición en la escena y las dos turbinas se mezclan en estéreo. */
export const FOLEY_RATE = 22050;
const TAU = Math.PI * 2;
// duración, inicio/final de frecuencia, amplitud, desplazamiento, ataque, forma.
const ring = (dt, a, b, v, at = 0, attack = 0.004, shape = "sin") => ({ dt, a, b, v, at, attack, shape });
const dust = (dt, lo, hi, v, at = 0, attack = 0.005, flutter = 0) => ({ dt, lo, hi, v, at, attack, flutter });
const thud = (f, v = 0.46, at = 0, dt = 0.13) => ring(dt, f * 1.7, f * 0.79, v, at);
const tick = (f, at = 0, v = 0.2, dt = 0.075) => ring(dt, f, f * 0.985, v, at, 0.002, "reed");
const pin = (f, at = 0, v = 0.25, dt = 0.12) => ring(dt, f, f * 1.008, v, at, 0.008);
const grit = (lo, hi, at = 0, v = 0.65, dt = 0.105) => dust(dt, lo, hi, v, at, 0.003, 52);
// Precipitación de contacto. Cada capa dura milisegundos; sin base de aire, ni trémolo,
// ni fundido circular. La frecuencia de las gotas de agua sube un poco al romperse.
const bead = (at, f, k) => [
  dust(.026, 1350, 5100, .73*k, at, .0018),
  ring(.031, f, 1.36*f, .31*k, at+.002, .003),
  dust(.046, 1750, 5600, .25*k, at+.009, .005),
];
const grain = (at, hi, k, dt=.028) => dust(dt, 1550, hi, k, at, .0015);
const flake = (at, lo, hi, k, dt) => dust(dt, lo, hi, k, at, .006);
const glass = (at, f, k) => [ring(.066, f, .997*f, .42*k, at, .002),
  ring(.029, 1.59*f, 1.58*f, .14*k, at+.001, .002), grain(at, 5400, .31*k, .019)];
// Tres gestos por material, con pausas desiguales dentro de cada uno. El intervalo es
// entre comienzos a intensidad plena (segundos de juego); la ganancia es propia del material.
const kit = (interval, level, sounds) => ({interval, level, sounds, ids:Object.keys(sounds)});
export const PRECIP = {
  lluvia: kit(.26, .23, {
    rainBeads: [...bead(0, 1160, .92), ...bead(.075, 1820, .57), ...bead(.134, 1430, .73)],
    rainSplash: [...bead(0, 940, 1), grain(.038, 5900, .32, .043), ...bead(.157, 2070, .49)],
    rainPair: [...bead(0, 1650, .72), ...bead(.043, 1280, .89)],
  }),
  arena: kit(.34, .19, {
    sandSkips: [grain(0, 5700, .85), grain(.029, 4400, .43, .016), grain(.091, 4900, .66)],
    sandScatter: [grain(0, 4100, .60), grain(.063, 5300, .90, .033), grain(.084, 4700, .39, .017), grain(.147, 6100, .47)],
    sandTap: [grain(0, 4600, .92, .037), grain(.042, 5250, .55, .019)],
  }),
  nieve: kit(.65, .12, {
    snowFold: [flake(0, 820, 2950, .86, .092), flake(.105, 1200, 3500, .42, .044)],
    snowTouch: [flake(0, 930, 3400, .87, .057)],
    snowPair: [flake(0, 1150, 3700, .70, .051), flake(.066, 850, 2900, .78, .068)],
  }),
  ceniza: kit(.48, .15, {
    ashFlake: [flake(0, 1100, 3400, .92, .056), grain(.081, 4100, .47, .019)],
    ashSplit: [grain(0, 4300, .66), flake(.029, 900, 3600, .83, .063)],
    ashTick: [flake(0, 1200, 4200, .84, .042), grain(.127, 4700, .54, .018)],
  }),
  cristal: kit(.52, .15, {
    icePearl: [...glass(0, 2350, .93)],
    iceGlints: [...glass(0, 2870, .62), ...glass(.091, 2160, .79)],
    iceChip: [...glass(0, 1960, .85), grain(.055, 5000, .60, .023)],
  }),
  polvo: kit(.60, .12, {
    dustTouch: [flake(0, 1350, 3750, .98, .057)],
    dustBrush: [flake(0, 1480, 4280, .79, .077), flake(.108, 1260, 3300, .51, .036)],
    dustSkip: [grain(0, 4100, .67, .021), flake(.044, 1490, 3700, .90, .053)],
  }),
};
export const CUES = {
  ...Object.assign({}, ...Object.values(PRECIP).map(k => k.sounds)),
  // Gota grave + burbuja ascendente, con una sola reflexión corta; no es el golpe de lluvia ni un bucle.
  cavePlink: [ring(.072,540,812,.48,0,.002),ring(.12,1100,1340,.19,.006,.004),dust(.023,1400,4200,.24),ring(.14,612,705,.12,.092,.011)],
  caveTap: [dust(.035,800,3050,.37,0,.002),ring(.067,754,612,.28,.003),ring(.1,635,589,.09,.078,.012)],
  logEntry: [tick(815,0,.16,.036),ring(.12,582,776,.24,.048,.009)],
  pageTurn: [dust(.075,1180,3850,.30),tick(513,.065,.12,.035)],
  orePress: [thud(135,.32,0,.068),grit(670,1950,.04,.29,.065),tick(1130,.21,.19,.045),ring(.13,490,654,.22,.24)],
  robotBurst: [thud(106,.54,0,.19),dust(.16,210,2350,.52,.012),tick(1670,.085,.16,.064),tick(762,.18,.13,.065)],
  // Servo lejano → desbloqueo de la guía → dos apoyos cada vez más próximos. Deja libre el final de la pregunta.
  gateWake: [ring(.64,82,143,.31,0,.10,'reed'),dust(.40,260,1120,.26,.12,.04,12),tick(506,.35,.24,.09),ring(.38,173,96,.31,.53,.023),thud(88,.46,.68,.20),grit(420,1560,.70,.27,.11),thud(111,.52,1.02,.24),tick(636,1.065,.17,.095),ring(.18,390,418,.19,1.18,.018)],
  passAccept: [pin(746,0,.24,.09),pin(995,.11,.26,.15)],
  passReject: [ring(.15,301,207,.32),thud(165,.34,.16,.17)],
  boardClamp: [ring(.27,135,83,.32,0,.026,"reed"),thud(92,.53,.21,.16),tick(452,.36,.21,.09),dust(.25,370,1300,.23,.41)],
  relayReady: [pin(724,0,.31,.080),tick(422,.072,.18,.064)],
  chartStamp: [tick(419,0,.27,.049),pin(629,.054,.22,.094)],
  pursuitServo: [ring(.20,154,266,.28,0,.016,"reed"),dust(.11,530,1600,.31,.031),tick(894,.108,.16,.04)],
  boardApproach: [ring(.75,79,142,.36,0,.10,"reed"),dust(.55,200,1220,.29,.15,.09,8),ring(.36,227,145,.26,.54,.028),tick(543,.73,.15,.055)],
  boardTransfer: [thud(147,.43,0,.12),grit(470,1760,.065,.36,.22),tick(496,.19,.24,.09),ring(.32,180,118,.27,.28,.024,"reed"),grit(770,2270,.49,.26,.17),tick(701,.67,.18,.075)],
  manifestSeal: [tick(855,0,.28,.052),pin(633,.075,.24,.12),thud(191,.22,.15,.09)],
  acRay: [ring(.075,910,452,.38,0,.003),dust(.037,1950,4470,.32,.003)],
  acSeeker: [grit(675,3500,0,.49,.10),ring(.24,169,368,.39,.012,.014,"reed"),dust(.17,440,1800,.27,.085)],
  acIncoming: [ring(.10,474,249,.40,0,.006,"reed"),tick(1184,.021,.19,.046)],
  acImpact: [thud(115,.56,0,.16),grit(640,3540,.015,.40,.12),pin(322,.06,.24,.18)],
  reactorBurst: [ring(.32,130,49,.51,0,.007),grit(250,3650,.016,.64,.32),ring(.22,214,104,.35,.10,.015,"reed"),tick(1391,.19,.17,.10),dust(.25,335,1720,.25,.21,.024)],
  radioCut: [dust(.072,860,2600,.29,0,.005),ring(.055,386,178,.25,.013,.003)],
  linkPair: [ring(.125,496,506,.38,0,.018),ring(.19,660,672,.33,.155,.02)],
  returnLatch: [thud(180,.22,0,.055),tick(820,.075,.19,.035),ring(.15,620,448,.24,.16,.025)],
  portalLatch: [tick(1170,0,.22,.032), ring(.047,1745,1650,.11,.002,.003), dust(.019,1250,4100,.34,0,.0018)],
  windPass: { dt: 1.9, low: 420, high: 1840 }, // soplo finito, no usa el sintetizador de motores
  bootSoil: [thud(104, 0.38), dust(0.12, 150, 1200, 0.64), grit(800, 2350, 0.042, 0.3, 0.07)],
  bootSand: [thud(92, 0.25), dust(0.17, 300, 2900, 0.76, 0.012, 0.021, 28)],
  bootSnow: [thud(115, 0.22), grit(900, 4800, 0, 0.85, 0.09), dust(0.17, 500, 2900, 0.67, 0.04, 0.025, 49)],
  bootRock: [thud(151, 0.36), tick(660, 0, 0.26, 0.043), grit(900, 3300, 0.019, 0.4, 0.058)],
  bootMetal: [
    thud(166, 0.35),
    tick(431, 0, 0.29, 0.15),
    tick(998, 0.008, 0.13, 0.095),
    grit(690, 3200, 0, 0.34, 0.04),
  ],
  jump: [thud(118, 0.29), dust(0.16, 410, 2700, 0.78, 0, 0.035), ring(0.09, 235, 362, 0.14, 0.025)],
  land: [thud(89, 0.64, 0, 0.2), dust(0.15, 75, 1380, 0.72), grit(700, 2600, 0.06, 0.34, 0.08)],
  jetOn: [dust(0.14, 640, 4900, 0.89, 0, 0.009), ring(0.15, 180, 590, 0.18, 0.01, 0.032, "reed")],
  jetOff: [tick(565, 0, 0.17, 0.033), grit(880, 2450, 0, 0.24, 0.024)], // válvula, no otro soplido de motor
  jetDry: [dust(0.07, 380, 2000, 0.68), dust(0.05, 520, 2300, 0.54, 0.086), tick(195, 0.16, 0.22)],
  // Relé de las ópticas, no el motor ni el mecanismo pesado del tren.
  lampDeploy: [tick(718,0,.20,.049),ring(.18,210,398,.24,.016,.018,"reed"),tick(1020,.19,.16,.043)],
  lampFold: [ring(.15,351,170,.19,0,.015,"reed"),tick(555,.155,.25,.058)],
  rampMove: [
    thud(109, 0.36),
    ring(0.43, 105, 195, 0.21, 0.025, 0.064, "reed"),
    dust(0.49, 170, 1630, 0.49, 0.028, 0.065, 30),
  ],
  hatchOpen: [
    thud(167, 0.39),
    dust(0.48, 400, 3500, 0.78, 0.024, 0.026),
    ring(0.26, 382, 176, 0.14, 0.09, 0.03),
  ],
  hatchSeal: [dust(0.24, 300, 1740, 0.58), thud(96, 0.53, 0.105), tick(489, 0.115, 0.14, 0.11)],
  ignition: [
    dust(0.32, 85, 1950, 0.85, 0.02, 0.023),
    ring(0.36, 75, 204, 0.34, 0.025, 0.034, "reed"),
    tick(670, 0, 0.12),
  ],
  gearUp: [
    ring(0.35, 154, 295, 0.27, 0.012, 0.033, "reed"),
    grit(320, 1800, 0.028, 0.55, 0.27),
    thud(140, 0.27, 0.24),
  ],
  gearDown: [
    ring(0.33, 294, 132, 0.25, 0, 0.028, "reed"),
    grit(260, 1650, 0.012, 0.57, 0.28),
    tick(323, 0.28, 0.21, 0.09),
  ],
  skids: [
    thud(73, 0.67, 0, 0.31),
    dust(0.21, 95, 1700, 0.81),
    thud(133, 0.4, 0.07),
    tick(360, 0.09, 0.16, 0.22),
  ],
  radarRisk: [pin(641, 0, 0.32), pin(433, 0.12, 0.36, 0.19)],
  radarSafe: [pin(493, 0, 0.18, 0.13), pin(740, 0.105, 0.19, 0.16)],
  reserve: [tick(587, 0, 0.33, 0.18), tick(587, 0.21, 0.28, 0.16)],
  dry: [
    tick(415, 0, 0.36, 0.18),
    tick(312, 0.17, 0.36, 0.18),
    ring(0.33, 312, 147, 0.3, 0.34, 0.015, "reed"),
  ],
  shieldHit: [ring(0.18, 1160, 423, 0.3, 0, 0.004, "bell"), dust(0.1, 1250, 4500, 0.39)],
  shieldBreak: [
    ring(0.32, 1080, 129, 0.41, 0, 0.006, "bell"),
    grit(970, 4200, 0.02, 0.68, 0.25),
    tick(206, 0.24, 0.22),
  ],
  suitHit: [thud(82, 0.65, 0, 0.22), grit(285, 1800, 0, 0.68, 0.15), tick(248, 0.085, 0.2)],
  toolReady: [pin(613, 0, 0.25, 0.095), pin(920, 0.072, 0.27, 0.14)],
  wall: [tick(490, 0, 0.21, 0.07), grit(610, 3150, 0, 0.81, 0.13)],
  mineSoil: [dust(0.21, 130, 1560, 0.86, 0, 0.007, 47), thud(111, 0.36), grit(340, 2500, 0.055, 0.48)],
  mineSand: [dust(0.18, 900, 4200, 0.78, 0, 0.005, 62), grit(1400, 5200, 0.03, 0.42, 0.11)],
  mineAsh: [dust(0.19, 480, 2600, 0.72, 0, 0.009, 34), grit(900, 3200, 0.04, 0.34, 0.10)],
  mineSnow: [dust(0.17, 650, 3300, 0.80, 0, 0.006, 28), thud(96, 0.24, 0, 0.09)],
  mineStone: [
    thud(140, 0.43),
    grit(530, 3200, 0, 0.84),
    tick(523, 0.025, 0.28),
    tick(310, 0.077, 0.25, 0.11),
  ],
  mineSandstone: [
    thud(162, 0.38),
    grit(780, 3800, 0, 0.72, 0.11),
    tick(640, 0.02, 0.22, 0.08),
  ],
  mineIce: [grit(1100, 4800, 0, 0.71, 0.15), tick(1225, 0, 0.29, 0.14), tick(1705, 0.057, 0.22, 0.2)],
  mineOre: [
    thud(151, 0.41),
    tick(566, 0, 0.29, 0.18),
    tick(915, 0.033, 0.23, 0.25),
    grit(630, 2500, 0.019, 0.56),
  ],
  mineCopper: [thud(168, 0.32, 0, 0.09), pin(740, 0.005, 0.31, 0.19), pin(1180, 0.03, 0.20, 0.17)],
  mineIron: [thud(118, 0.48, 0, 0.13), tick(420, 0.004, 0.33, 0.21), grit(480, 2200, 0.015, 0.48, 0.09)],
  mineGold: [pin(988, 0, 0.32, 0.22), pin(1480, 0.035, 0.26, 0.27), tick(2120, 0.07, 0.15, 0.16)],
  mineCrystal: [
    grit(1000, 4600, 0, 0.47),
    pin(830, 0, 0.32, 0.28),
    pin(1281, 0.025, 0.29, 0.33),
    pin(1807, 0.074, 0.15, 0.27),
  ],
  mineThermoxite: [
    dust(0.22, 700, 4400, 0.66, 0, 0.005, 41),
    pin(690, 0.01, 0.28, 0.22),
    ring(0.18, 320, 145, 0.26, 0.02, 0.008, "reed"),
  ],
  mineVesperite: [
    grit(520, 3400, 0, 0.45),
    pin(620, 0, 0.32, 0.24),
    pin(930, 0.04, 0.25, 0.28),
  ],
  mineIolite: [
    grit(360, 2800, 0, 0.51),
    pin(524, 0, 0.33, 0.29),
    pin(793, 0.048, 0.28, 0.33),
    pin(1185, 0.09, 0.2, 0.36),
  ],
  minePlant: [dust(0.16, 700, 3900, 0.72, 0, 0.004, 38), tick(560, 0.01, 0.14, 0.05)],
  waterSplash: [
    dust(0.26, 520, 4400, 0.85, 0, 0.004, 24),
    ring(0.16, 480, 190, 0.28, 0.01, 0.006),
    dust(0.18, 1200, 5200, 0.45, 0.08, 0.012),
  ],
  lavaSplash: [
    thud(84, 0.56, 0, 0.20),
    dust(0.32, 220, 1850, 0.82, 0.01, 0.008, 18),
    ring(0.22, 260, 120, 0.30, 0.04, 0.012, "reed"),
  ],
  lavaBurn: [
    dust(0.34, 1100, 5400, 0.84, 0, 0.012, 32),
    dust(0.24, 650, 3200, 0.42, 0.06, 0.02),
  ],
  warpArrive: [
    thud(96, 0.48, 0, 0.22),
    ring(0.34, 620, 140, 0.32, 0.01, 0.008, "reed"),
    dust(0.28, 420, 3600, 0.52, 0.02, 0.015),
  ],
  morphSeal: [
    thud(92, 0.52, 0, 0.24),
    ring(0.55, 118, 68, 0.34, 0.03, 0.03, "reed"),
    dust(0.46, 260, 1650, 0.58, 0.08, 0.04, 18),
  ],
  morphWings: [
    ring(0.62, 185, 420, 0.30, 0, 0.04, "reed"),
    dust(0.54, 480, 2900, 0.52, 0.06, 0.05, 22),
    tick(640, 0.56, 0.24, 0.09),
  ],
  morphDrum: [
    grit(1400, 5600, 0, 0.62, 0.14),
    tick(1120, 0.04, 0.25, 0.05),
    tick(1280, 0.16, 0.25, 0.05),
    tick(1460, 0.28, 0.26, 0.05),
    tick(1660, 0.40, 0.28, 0.05),
    tick(1840, 0.52, 0.26, 0.05),
  ],
  morphRail: [
    dust(0.28, 1100, 5200, 0.60, 0, 0.008, 35),
    ring(0.32, 540, 260, 0.31, 0.02, 0.008, "reed"),
    tick(1320, 0.18, 0.26, 0.09),
  ],
  morphLock: [
    thud(148, 0.48, 0, 0.11),
    tick(880, 0.045, 0.30, 0.07),
    tick(1420, 0.13, 0.28, 0.09),
    pin(590, 0.18, 0.22, 0.14),
  ],
  morphFold: [
    ring(0.52, 340, 125, 0.30, 0, 0.03, "reed"),
    dust(0.42, 380, 2200, 0.48, 0.04, 0.03, 18),
    thud(96, 0.42, 0.38, 0.16),
  ],
  wingsUp: [
    dust(0.17, 180, 1980, 0.81, 0, 0.029),
    dust(0.15, 330, 2510, 0.76, 0.13, 0.023),
    dust(0.12, 380, 2800, 0.52, 0.26, 0.019),
  ],
  wingsRest: [
    dust(0.13, 410, 2260, 0.68, 0, 0.022),
    tick(508, 0.083, 0.13, 0.06),
    dust(0.09, 770, 3050, 0.44, 0.11, 0.015),
  ],
  hoof: [thud(183, 0.3, 0, 0.079), grit(540, 1890, 0.004, 0.52, 0.06), thud(217, 0.19, 0.041, 0.065)],
  dock: [thud(92, 0.5), tick(333, 0.06, 0.22, 0.18), ring(0.35, 150, 83, 0.22, 0.08, 0.023, "reed")],
  kitMotor: [ring(0.49, 156, 322, 0.28, 0, 0.05, "reed"), dust(0.48, 230, 2080, 0.52, 0.04, 0.04, 24)],
  kitDrop: [thud(114, 0.46), tick(677, 0.018, 0.23, 0.12), grit(350, 1800, 0.04, 0.37)],
  kitLatch: [tick(723, 0, 0.27, 0.1), thud(132, 0.37, 0.043), pin(961, 0.07, 0.18, 0.14)],
  unfold: [
    thud(102, 0.45),
    ring(0.5, 145, 284, 0.28, 0.025, 0.06, "reed"),
    dust(0.54, 250, 2440, 0.58, 0.05, 0.064, 27),
  ],
  struts: [
    tick(363, 0, 0.31, 0.15),
    thud(96, 0.42, 0.04),
    tick(477, 0.12, 0.24, 0.12),
    thud(112, 0.37, 0.15),
  ],
  pressure: [dust(0.65, 180, 2640, 0.86, 0, 0.08), ring(0.36, 186, 259, 0.17, 0.09, 0.045)],
  habReady: [thud(153, 0.32), pin(485, 0.05, 0.24, 0.21), pin(728, 0.19, 0.25, 0.24)],
  siteFound: [pin(496, 0, 0.2, 0.18), pin(993, 0.16, 0.24, 0.27)],
  packClose: [dust(0.12, 520, 3000, 0.52, 0.006, 0.012, 63), tick(294, 0.064, 0.18)],
  stack: [thud(208, 0.21, 0, 0.061), tick(610, 0.016, 0.21, 0.079)],
  mark: [tick(843, 0, 0.18), tick(1095, 0.04, 0.13)],
  send: [thud(205, 0.2), ring(0.14, 335, 703, 0.26, 0.02, 0.012, "reed")],
  receive: [ring(0.14, 701, 335, 0.25, 0, 0.012, "reed"), thud(196, 0.24, 0.1)],
  partial: [tick(574, 0, 0.23), tick(429, 0.089, 0.23)],
  deny: [ring(0.115, 228, 177, 0.23, 0, 0.008, "reed"), tick(177, 0.09, 0.17, 0.09)],
  detent: [tick(672, 0, 0.19, 0.034), grit(580, 2100, 0.005, 0.23, 0.025)],
  panel: [thud(223, 0.14, 0, 0.055), pin(483, 0.016, 0.22, 0.09)],
  switchOn: [tick(669, 0, 0.17, 0.08), pin(891, 0.046, 0.15, 0.1)],
};
// fuente continua: frecuencia del casco, banda de turbulencia, profundidad y color del grano.
export const BEDS = {
  turbine: [73, 90, 1260, 0.62, 0.49, 23],
  jet: [115, 220, 3730, 0.35, 0.86, 32],
  room: [95, 110, 850, 0.19, 0.32, 0],
  drillBeam: [152, 420, 2100, 0.38, 0.36, 41],
  warpTravel: [84, 180, 1850, 0.52, 0.54, 19],
};
function noise(id) {
  let s = 16777619;
  for (const c of id) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2147483648 - 1;
  };
}
const coef = (f) => 1 - Math.exp((-TAU * f) / FOLEY_RATE);
function hits(id, layers) {
  const rand = noise(id),
    data = new Float32Array(Math.ceil((Math.max(...layers.map((l) => l.at + l.dt)) + 0.006) * FOLEY_RATE));
  for (const l of layers) {
    const n = Math.round(l.dt * FOLEY_RATE),
      base = Math.round(l.at * FOLEY_RATE),
      high = coef(l.hi || 1),
      low = coef(l.lo || 1);
    let p = 0,
      x = 0,
      y = 0;
    for (let j = 0; j < n; j++) {
      const u = j / n,
        t = j / FOLEY_RATE,
        env = Math.min(1, t / l.attack) * Math.exp(-3.65 * u) * Math.min(1, (l.dt - t) / 0.012);
      let v;
      if (l.shape) {
        p += (TAU * (l.a + (l.b - l.a) * u)) / FOLEY_RATE;
        v = Math.sin(p);
        if (l.shape === "reed") v = 0.75 * v + 0.19 * Math.sin(p * 2) + 0.1 * Math.sin(p * 3);
        if (l.shape === "bell") v = 0.72 * v + 0.28 * Math.sin(p * 2.67);
      } else {
        x += high * (rand() - x);
        y += low * (x - y);
        v = 1.65 * (x - y) * (l.flutter ? 0.73 + 0.27 * Math.sin(TAU * l.flutter * t) : 1);
      }
      data[base + j] += v * env * l.v;
    }
  }
  return data;
}
function bed(id, spec) {
  // Dos segundos y un fundido circular: no hay un cero artificial ni clic al repetir.
  const n = 2 * FOLEY_RATE,
    seam = 1024,
    data = new Float32Array(n),
    rand = noise(id),
    [hz, lo, hi, hum, air, rattle] = spec;
  let x = 0, y = 0;
  const a = coef(hi),
    b = coef(lo);
  for (let j = 0; j < n + seam; j++) {
    const t = j / FOLEY_RATE,
      ph = TAU * t,
      white = rand();
    x += a * (white - x);
    y += b * (x - y);
    const flutter = rattle ? 0.82 + 0.18 * Math.sin(ph * rattle) : 1;
    let v = 1.85 * (x - y) * air * flutter * (0.8 + 0.12 * Math.sin(ph * 1.5) + 0.08 * Math.cos(ph * 2));
    if (hz) {
      const k = ph * hz;
      v +=
        hum *
        (0.49 * Math.sin(k) + 0.26 * Math.sin(2 * k) + 0.17 * Math.sin(3 * k) + 0.08 * Math.sin(5 * k)) *
        (0.91 + 0.09 * Math.sin(ph * 3.5));
    }
    if (j < n) data[j] = v;
    else {
      const i = j - n,
        k = i / seam;
      data[i] = data[i] * k + v * (1 - k);
    }
  }
  return data;
}
// Aire que roza, no empuje: doble corte de graves, agudos redondeados y una sola envolvente lenta.
// No contiene oscilador, traqueteo, muestra de turbina ni costura de loop. Empieza y termina a cero.
function windPass({dt, low, high}) {
  const n = Math.ceil(dt * FOLEY_RATE), pcm = new Float32Array(n), rand = noise("brisa:hoja"),
    hp1 = coef(low), hp2 = coef(280), lp1 = coef(high), lp2 = coef(1500);
  let x=0, y=0, z=0, air=0;
  const smooth=v=>v*v*(3-2*v);
  for (let j=1; j<n-1; j++) {
    const w = rand(); x += hp1*(w-x);
    const h = w-x; y += hp2*(h-y);
    z += lp1*(h-y-z); air += lp2*(z-air);
    const u=j/(n-1), rise=Math.min(1,u/.41), fall=Math.min(1,(1-u)/.59);
    pcm[j]=air * .46 * smooth(rise) * smooth(fall);
  }
  return pcm;
}
export function synthFoley(id) {
  if (id === "windPass") return windPass(CUES.windPass);
  return CUES[id] ? hits(id, CUES[id]) : BEDS[id] ? bed(id, BEDS[id]) : null;
}
