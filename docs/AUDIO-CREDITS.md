# Créditos y procedencia de audio

## Estado

Séptimo lote integrado en la rama de trabajo (**146 recursos**: **120 de 120 cues nombrados**, **5 de 5 camas continuas** y **21 clips de tono directo**, más **13 archivos MIDI** con **`voyager-gm.sf2`** intacto). **145** recursos son **CC0 1.0 / dominio público** y **1** (`windPass`) es **CC-BY 4.0** (atribución obligatoria detallada abajo). El proyecto fuente conserva los ZIP originales en `assets/audio/source/`, el manifiesto de correspondencias y parámetros en `assets/audio/manifest.json` y hashes/métricas finales en `assets/audio/provenance.json`. Todos los efectos puntuales (`120/120`), camas (`5/5`) y clips de tono (`21/21`) se exportan en **mono** (WAV PCM16 para efectos/tonos, OGG Vorbis para camas; el paneo espacial lo aplica `StereoPannerNode` en runtime). El XDC lleva solo los clips runtime seleccionados, manifiestos, procedencia y este documento de créditos.

## Kenney — Impact Sounds

- Autor/distribuidor: Kenney — https://kenney.nl
- Paquete y licencia declarada: [Impact Sounds](https://kenney.nl/assets/impact-sounds), Creative Commons Zero 1.0 (CC0).
- Archivo original conservado: `assets/audio/source/kenney-impact-sounds.zip` (incluye `License.txt`).
- Archivos seleccionados (26): `footstep_grass_000.ogg` → `bootSoil`; `footstep_snow_000.ogg` → `bootSnow`; `footstep_concrete_000.ogg` → `bootRock`; `footstep_carpet_000.ogg` → `bootSand`; `impactTin_medium_000.ogg` → `bootMetal`; `impactSoft_heavy_000.ogg` → `land`; `footstep_wood_000.ogg` → `hoof`; `impactPunch_heavy_000.ogg` → `suitHit`; `impactSoft_medium_000.ogg` → `mineSoil`; `impactMining_000.ogg` → `mineStone`; `impactGlass_medium_000.ogg` → `mineIce`; `impactMetal_heavy_000.ogg` → `mineOre`; `impactGlass_heavy_000.ogg` → `mineCrystal`; `impactBell_heavy_002.ogg` → `mineIolite`; `impactMetal_light_000.ogg` → `wall`; `impactPlank_medium_000.ogg` → `kitDrop`; `impactMetal_medium_001.ogg` → `kitLatch`; `impactPlate_heavy_001.ogg` → `struts`; `impactPlate_heavy_000.ogg` → `skids`; `impactGeneric_light_001.ogg` → `caveTap`; `impactGlass_light_000.ogg` → `cavePlink`; `impactTin_medium_001.ogg` → `stack`; `impactGlass_light_001.ogg` → `mark`; `impactSoft_medium_001.ogg` → `packClose`; `impactWood_light_000.ogg` → `detent`; `impactWood_light_001.ogg` → `panel`.
- Adaptación reproducible (`scripts/prepare_audio.py`): recorte de silencios al umbral de 2 % del pico (márgenes de 2 ms al inicio y 15 ms al final), fundidos cortos de borde, normalización de RMS activo hacia la referencia `synthFoley(id)` con techo de pico lineal 0,90 (sin clipping) y exportación WAV PCM16. Detalle exacto por archivo en `assets/audio/provenance.json`.

## Kenney — Sci-fi Sounds

- Autor/distribuidor: Kenney — https://kenney.nl
- Paquete y licencia declarada: [Sci-fi Sounds](https://kenney.nl/assets/sci-fi-sounds), Creative Commons Zero 1.0 (CC0).
- Archivo original conservado: `assets/audio/source/kenney-sci-fi-sounds.zip` (incluye `License.txt`).
- Archivos seleccionados (22): `doorOpen_000.ogg` → `hatchOpen`; `doorClose_000.ogg` → `hatchSeal`; `doorOpen_002.ogg` → `rampMove`; `doorClose_002.ogg` → `unfold`; `laserRetro_000.ogg` → `acRay`; `laserLarge_000.ogg` → `acSeeker`; `laserSmall_000.ogg` → `acIncoming`; `explosionCrunch_000.ogg` → `acImpact`; `forceField_000.ogg` → `shieldHit`; `forceField_001.ogg` → `shieldBreak`; `explosionCrunch_001.ogg` → `robotBurst`; `lowFrequency_explosion_000.ogg` → `reactorBurst`; `lowFrequency_explosion_001.ogg` → `ignition`; `thrusterFire_001.ogg` → `jetOn`; `thrusterFire_000.ogg` → `pressure`; `spaceEngineSmall_000.ogg` → `kitMotor`; `impactMetal_000.ogg` → `dock`; `impactMetal_001.ogg` → `orePress`; `impactMetal_002.ogg` → `boardClamp`; `engineCircular_000.ogg` → cama `turbine`; `thrusterFire_002.ogg` → cama `jet`; `computerNoise_000.ogg` → cama `room`.
- Adaptación reproducible (`scripts/prepare_audio.py`): efectos con recorte de silencios al 2 % del pico (límite explícito de duración y fundidos en `ignition` 460 ms, `kitMotor` 520 ms, `pressure` 650 ms y `jetOn` 200 ms), normalización de RMS activo hacia `synthFoley(id)` con techo de pico lineal 0,90 y exportación WAV PCM16. Para las tres camas continuas se preparó un loop OGG Vorbis con crossfade circular de 80 ms, normalización hacia `synthFoley(id)` (techo 0,83 previo a Vorbis y soft-limit suave sobre rodilla de 0,75×techo en `turbine` y `jet` para evitar clipping manteniendo picos inter-muestra controlados). Detalle exacto por archivo en `assets/audio/provenance.json`.

## Kenney — Digital Audio, Interface Sounds y RPG Audio

- Autor/distribuidor: Kenney — https://kenney.nl (CC0 1.0, `License.txt` verbatim conservado dentro de cada ZIP).
- Archivos originales conservados en `assets/audio/source/` (obtenidos del espejo `sigco3111/assets-audio`):
  - `kenney-digital-audio.zip` (SHA-256 `c2183bdfe3b3b36a07df799943ecadde5d2b69c02efb6e25841ed031258e2a37`, [Digital Audio](https://kenney.nl/assets/digital-audio)) — 11 seleccionados: `lowThreeTone.ogg` → `gateWake`; `tone1.ogg` → `relayReady`; `phaserUp5.ogg` → `pursuitServo`; `phaseJump1.ogg` → `boardApproach`; `twoTone1.ogg` → `boardTransfer`; `twoTone2.ogg` → `linkPair`; `phaseJump5.ogg` → `jump`; `pepSound2.ogg` → `reserve`; `highDown.ogg` → `dry`; `highUp.ogg` → `habReady`; `threeTone2.ogg` → `siteFound`.
  - `kenney-interface-sounds.zip` (SHA-256 `937278be0d14917a3a290e7fc78bf4aac136c640d8d9259c1b8f409d8ba012cf`, [Interface Sounds](https://kenney.nl/assets/interface-sounds)) — 21 seleccionados: `select_006.ogg` → `logEntry`; `confirmation_001.ogg` → `passAccept`; `error_005.ogg` → `passReject`; `drop_003.ogg` → `chartStamp`; `confirmation_004.ogg` → `manifestSeal`; `glitch_004.ogg` → `radioCut`; `select_001.ogg` → `portalLatch`; `click_002.ogg` → `jetOff`; `error_004.ogg` → `jetDry`; `switch_006.ogg` → `lampDeploy`; `switch_007.ogg` → `lampFold`; `minimize_007.ogg` → `gearUp`; `maximize_007.ogg` → `gearDown`; `error_006.ogg` → `radarRisk`; `glass_001.ogg` → `radarSafe`; `select_005.ogg` → `toolReady`; `drop_004.ogg` → `send`; `bong_001.ogg` → `receive`; `drop_002.ogg` → `partial`; `back_002.ogg` → `deny`; `toggle_001.ogg` → `switchOn`.
  - `kenney-rpg-audio.zip` (SHA-256 `4aa23e821281bdeeea8105511e47e08281f37141328b09405fcd512ecdb44786`, [RPG Audio](https://kenney.nl/assets/rpg-audio)) — 4 seleccionados: `bookFlip3.ogg` → `pageTurn`; `metalLatch.ogg` → `returnLatch`; `cloth2.ogg` → `wingsUp`; `cloth3.ogg` → `wingsRest`.
- Adaptación reproducible (`scripts/prepare_audio.py`): recorte de silencios al 2 % del pico antes de aplicar `maxMs`, fundidos cortos, normalización de RMS activo hacia `synthFoley(id)` (techo de pico lineal 0,90) y WAV PCM16.

## OpenMMO — Clima/lluvia (CC0 1.0)

- Archivo original conservado: `assets/audio/source/openmmo-cc0-fishing-weather.zip` (SHA-256 `20cde494f15931e02424043c8289596fccbc29a173385cc733be6e28eca727e2`, `CC0-1.0.txt`, `CREDITS.md` y `SHA256SUMS.txt` verificados; origen `Julian-adv/OpenMMO@ab07210ab50918893228c9f4099db72aaba02e6a`, espejo `sigco3111/assets-audio`).
- Archivos seleccionados (2):
  - `rain-loop.ogg` (Kresiek The Furry, [amb-rain-loop-2](https://opengameart.org/content/amb-rain-loop-2), CC0 1.0) → `rainBeads` (segmento desde `1200 ms`, `110 ms`, pasa-altos suave `420 Hz`, fundidos `8/28 ms`, `lo=0,0468`).
  - `fishing-splash.ogg` (rubberduck, [40-cc0-water-splash-slime-sfx](https://opengameart.org/content/40-cc0-water-splash-slime-sfx), CC0 1.0) → `rainSplash` (`trim`, `maxMs=120 ms`, fundidos `4/25 ms`, `lo=0,0150`).

## Precipitación, hielo y viento (cuarto lote: CC0 1.0 + 1 CC-BY 4.0)

- **`assets/audio/source/free-sfx-weather-cc0.zip`** (SHA-256 `88b587ed6749c8c048f9dfd6251f453ebd6b4920b05743542ff4f49c73c4d083`, subconjunto curado de [Robj1925/free-sfx-library](https://github.com/Robj1925/free-sfx-library), incluye `SOURCE.txt` y licencias verbatim `plinkfx-LICENSE-SOUNDS.txt` y `sfx-kit-LICENSE.txt`, **CC0 1.0**) — 5 seleccionados:
  - `plinkfx/nature/rain-drop-1.ogg` (Maximilian Feix, `plinkfx`) → `rainPair`.
  - `plinkfx/world/fire-crackle-1..3.ogg` (Maximilian Feix, `plinkfx`) → `ashFlake`, `ashSplit`, `ashTick` (cortes de `65–80 ms`, pasa-altos `900–950 Hz`).
  - `sfx-kit/shimmers/shimmer-short-sparkle.wav` (Wyzowl, `sfx-kit`) → `icePearl` (`maxMs=70 ms`, pasa-altos `900 Hz`).
- **`assets/audio/source/ice-spells.zip`** (SHA-256 `45f02a204fc7cc896a17487080376c521ac2e564fe3da4d24cffa0086f8d6a54`, `bart` en [OpenGameArt — Ice spells](https://opengameart.org/content/ice-spells), vía `sigco3111/assets-audio`, **CC0 1.0**) — 2 seleccionados:
  - `coldsnap.wav` → `iceGlints` (`maxMs=85 ms`, pasa-altos `900 Hz`).
  - `ice.wav` → `iceChip` (`startMs=146 ms`, `maxMs=65 ms`, pasa-altos `900 Hz`).
- **`assets/audio/source/quiet-lattice-weather.zip`** (SHA-256 `a27f8b2f690e07b859c708cd5f9205d0c5f335f5318a445f83009ef8995ea07a`, subconjunto curado de [snowdamiz/quiet-lattice](https://github.com/snowdamiz/quiet-lattice), incluye `CREDITS-EXCERPT.md` verbatim) — 10 seleccionados:
  - **CC0 1.0 (9):** `step_sand_1..3.ogg` (Fantozzi, vía `qubodup`, [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone)) → `sandSkips`, `sandScatter`, `sandTap` (pasa-altos `500 Hz`, `55–95 ms`); `step_sand_4..6.ogg` (mismo autor y licencia) → `dustTouch`, `dustBrush`, `dustSkip` (pasa-altos `1100 Hz`, `55–80 ms`); `step_snow_1..3.ogg` (Corsica_S, vía `qubodup`, [42 Snow and Gravel Footsteps](https://opengameart.org/content/42-snow-and-gravel-footsteps)) → `snowFold`, `snowTouch`, `snowPair` (pasa-altos `950 Hz`, `55–85 ms`).
  - **CC-BY 4.0 (1, atribución obligatoria):** **`windPass`** — derivado de `Weather_Desert Wind.flac` en *JC Sounds - Nature Ambient Pack Vol 1* (`sfx/wind_loop.ogg` en `quiet-lattice`) por **JC Sounds**, [OpenGameArt](https://opengameart.org/content/jc-sounds-nature-ambient-pack-vol-1), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cambios realizados en VOYAGER: corte desde `33300 ms` (`maxMs=1850 ms`), mezcla a mono, pasa-altos suave de fase cero `650 Hz`, fundidos `680/680 ms`, normalización RMS→`0,0389` (`peak=0,233`) y exportación WAV PCM16.

## Minería diferenciada, líquidos y viaje rápido (sexto lote: CC0 1.0)

- **`assets/audio/source/free-sfx-gameplay-cc0.zip`** (`362,548` B, SHA-256 `593564cf9214131bd38d61c5dccb6786d03aaea21eaf5ebb2afcbd01d81cba6c`, subconjunto curado de [Robj1925/free-sfx-library](https://github.com/Robj1925/free-sfx-library), rama `main`, colección `lavender-cc0-sounds`; incluye `LICENSE.txt` verbatim CC0 1.0 y `SOURCE-NOTES.md`, **CC0 1.0**) — 10 seleccionados:
  - `sfx100v2_air_01.ogg` (`100-cc0-sfx-2`) → `mineSand`.
  - `sfx100v2_stones_01.ogg` (`100-cc0-sfx-2`) → `mineSandstone`.
  - `item_coins_02.ogg` (`80-CC0-RPG-SFX`) → `mineGold`.
  - `spell_fire_01.ogg` (`80-CC0-RPG-SFX`) → `mineThermoxite`.
  - `item_gem_02.ogg` (`80-CC0-RPG-SFX`) → `mineVesperite`.
  - `splash_02.ogg` (`40-cc0-water-splash-slime-sfx`) → `waterSplash`.
  - `slime_09.ogg` (`40-cc0-water-splash-slime-sfx`) → `lavaSplash`.
  - `Hiss1.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `lavaBurn`.
  - `loop_machine_02.ogg` (`50-cc0-sci-fi-sfx`) → cama `warpTravel` (mezcla a mono, crossfade circular `120 ms`, grupo `ui`, familia `ship`).
  - `teleport_01.ogg` (`50-cc0-sci-fi-sfx`) → `warpArrive`.
- **Reutilización adicional de ZIPs Kenney ya incluidos (CC0 1.0, 6):**
  - `kenney-sci-fi-sounds.zip`: `Audio/forceField_002.ogg` → cama `drillBeam` (crossfade circular `80 ms`, familia `field`).
  - `kenney-rpg-audio.zip`: `kenney_rpgaudio/Audio/cloth1.ogg` → `mineAsh`.
  - `kenney-impact-sounds.zip`: `Audio/footstep_snow_001.ogg` → `mineSnow`; `Audio/impactMetal_light_001.ogg` → `mineCopper`; `Audio/impactMetal_heavy_001.ogg` → `mineIron`; `Audio/footstep_grass_001.ogg` → `minePlant`.

## Transformación robótica Alondra ↔ Alcaudón y combate orbital (séptimo lote: CC0 1.0 / dominio público)

- **`assets/audio/source/free-sfx-mech-cc0.zip`** (`404,693` B, SHA-256 `02b29bcd693648409b3363835be170b6c5cdd137fed88ea52e1fff4af51f4967`, subconjunto curado de [Robj1925/free-sfx-library](https://github.com/Robj1925/free-sfx-library), rama `main`, colección `lavender-cc0-sounds`; incluye `LICENSE.txt` verbatim CC0 1.0 y `SOURCE-NOTES.md`) — 6 seleccionados:
  - `Hydraulic4.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphSeal` (acto 01: sellar cabina).
  - `Hydraulic2.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphWings` (acto 02: extender alas).
  - `RatchetHarsh1.wav` (*bb - Smol Mechanisms (May 2021)*, **Ben Burnes**, dominio público) → `morphDrum` (acto 03: girar tambor).
  - `SpringBlade1.wav` (*bb - Smol Mechanisms (May 2021)*, **Ben Burnes**, dominio público) → `morphRail` (acto 04: armar soporte).
  - `Reload1.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphLock` (cierre mecánico final y confirmación al omitir).
  - `Hydraulic6.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphFold` (repliegue Alcaudón → Alondra al salir del combate).
- **Música de combate original (`COMBAT`, `assets/audio/runtime/music/combat.mid`, `4,991` B, `150 BPM`, `25,60 s` en loop):** generada por `scripts/generate_midis.mjs` usando únicamente los 10 programas GM ya recortados en `voyager-gm.sf2` (`Taiko Drum`, `Contrabass`, `String Ensemble 1`, `Warm Pad`, `Bowed Pad`, `Crystal`, `Glockenspiel`), con respaldo procedural equivalente en `src/game/biome_music.js`.

## Música — Fase C (prototipo MIDI/SF2 offline con respaldo procedural)

### FluidR3 GM (sub-banco SF2 recortado)

- Autor/licencia: Frank Wen (`fluid-soundfont-gm 3.1-6`, Debian), **MIT** (`Copyright (c) 2000-2002, 2008 Frank Wen <getfrank@gmail.com>`).
- Origen utilizado para recorte reproducible (`scripts/trim_soundfont.mjs`): `FluidR3_GM.sf3` de [mineevgleb/data](https://github.com/mineevgleb/data) (SHA-256 `9ab144686de1ac2e731fe3a385cdcf22f81d910862188168c51cc082d087e542`), acompañado de `assets/audio/runtime/music/FLUIDR3-LICENSE.txt` verbatim.
- Artefacto empaquetado: `assets/audio/runtime/music/voyager-gm.sf3` (`1.238.430` bytes / `1,18 MiB`), recortado a los **10 presets** y teclas usadas por las 13 piezas MIDI (`9` Glockenspiel, `12` Marimba, `43` Contrabass, `48` Strings, `73` Flute, `89` Warm Pad, `92` Bowed Glass, `98` Crystal, `115` Woodblock, `116` Taiko Drum) mediante `scripts/trim_soundfont.mjs` y recomprimido a **SF3 Ogg Vorbis** (`q=0.45`, `ifil=3.0`, `sampleType |= 0x10`) por `scripts/compress_sf3.py` (−85,2 % frente al SF2 PCM16 de `8.340.746` bytes). Las 65 muestras se decodifican dentro del `AudioWorklet` mediante el `stb_vorbis` WASM integrado en `spessasynth_processor.min.js` (sin depender del decodificador OGG del WebView en iOS). Hashes y lista de presets en `assets/audio/music-manifest.json`.

### Compresión universal de recursos runtime (novena ronda)

- Para compatibilidad total en iOS (incluido WKWebView), Android WebView y escritorio sin perder duración ni bucle:
  - `effects` y `tones` (`141` clips): **MP3 mono** (`MPEG_LAYER_III`, `compression_level=0.5`, frecuencia original 44,1/48 kHz, techo pico pre-codificación `0.82` con re-atenuación automática si supera `0.94`), conservando `.wav` PCM16 cuando es más pequeño (`uiTick.wav` y `jetOff.wav`, `928 B` cada uno frente a `1.252 B` en MP3).
  - `beds` (`5` bucles continuos): **MP3 mono** (`q=0.5`, cabeceras `Xing`/`Info` + `LAME` gapless verificadas en las 5 pistas; `209.672` B en total).
  - Resultado total de `assets/audio/runtime/{effects,tones,beds}`: **`659.528` bytes** (frente a `3.385.552` bytes sin comprimir, −80,5 %), `voyager.xdc` **`2.888.292` bytes (`2,75 MiB`)** (frente a `12.012.448` bytes / `11,46 MiB`, −76,0 %).

### spessasynth_lib (síntesis MIDI/SF2 en navegador)

- Proyecto y licencia: [spessasynth_lib](https://github.com/spessasus/spessasynth_lib) `4.4.13` y `spessasynth_core` `4.4.16`, **Apache-2.0**.
- Dependencias incluidas dentro del bundle: `fflate` `0.8.3` (**MIT**, Copyright (c) 2026 Arjun Barrett) y `stb-vorbis` `0.0.8` (**Apache-2.0**, Copyright spessasus).
- Artefactos empaquetados en `assets/audio/vendor/spessasynth/`: `spessasynth_client.min.js` (bundle `esbuild` ESM con `{ WorkletSynthesizer, Sequencer }`), `spessasynth_processor.min.js` (original de `dist/`), `LICENSE` (Apache-2.0 verbatim) y `NOTICE.txt`. Hashes SHA-256 verificados por `make.py` y `test/midi_music.mjs`.

### Partituras MIDI originales de VOYAGER

- Doce archivos SMF formato 1 (`assets/audio/runtime/music/*.mid`, `7.157` bytes en total) generados de forma determinista por `scripts/generate_midis.mjs` a partir de `src/game/biome_music.js` (10 biomas + cueva) y `src/game/intro_score.js` (*Espacio profundo*, 32 s exactos). Código y partituras bajo la licencia MIT del proyecto.

## Nota de licencia

CC0 no exige atribución; se conservan estos créditos y los ZIP originales para auditoría y trazabilidad. Para **`windPass`** (**CC-BY 4.0**), este archivo incluye la atribución obligatoria (autor, título, enlace, licencia y modificaciones) y viaja empaquetado dentro de `voyager.xdc`. Los textos de licencia MIT de `FluidR3 GM` y Apache-2.0 / `NOTICE` de `spessasynth_lib` también se incluyen en `voyager.xdc`. Con la sexta ronda quedan cubiertos los **100 de 100 cues nombrados**, las **3 de 3 camas continuas** y las **50/50 llamadas `.tone(..., cue)` activas en 13 módulos** (mediante **21 clips CC0 1.0** en `assets/audio/runtime/tones/`, con respaldo al oscilador original si un buffer aún no ha cargado o se invoca sin `cue`).

### Lote 5 — Clips de tono directo (`tones`, 21 recursos CC0 1.0)

Reutiliza cinco ZIP CC0 ya incluidos en `assets/audio/source/` (sin descargas ni licencias nuevas):

- `kenney-interface-sounds.zip` (`click_003.ogg`, `open_002.ogg`, `confirmation_002.ogg`, `back_003.ogg`, `scratch_001.ogg`, `switch_001.ogg`, `error_001.ogg`) → `uiTick`, `uiOpen`, `uiConfirm`, `uiCancel`, `drillTick`, `toolSwitch`, `toolLock` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/interface-sounds>).
- `kenney-digital-audio.zip` (`laser1.ogg`, `powerUp1.ogg`, `powerUp3.ogg`, `zap1.ogg`, `pepSound1.ogg`, `laser4.ogg`, `zap2.ogg`, `phaserUp2.ogg`, `phaserUp4.ogg`, `threeTone1.ogg`) → `toolShot`, `pickupItem`, `pickupHeart`, `beaconPing`, `robotAlert`, `robotShot`, `hazardBurn`, `jumpCharge`, `jumpLaunch`, `bayCraft` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/digital-audio>).
- `kenney-sci-fi-sounds.zip` (`laserRetro_001.ogg`, `spaceEngineLow_000.ogg`) → `robotBeam`, `reentryRumble` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/sci-fi-sounds>).
- `kenney-impact-sounds.zip` (`impactWood_heavy_000.ogg`, `impactSoft_heavy_001.ogg`) → `treeChop`, `fallHit` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/impact-sounds>).
