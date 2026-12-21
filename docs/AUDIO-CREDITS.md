# Créditos y procedencia de audio

## Estado

Lote vigente (**146 recursos mono**: **120 efectos**, **5 camas continuas** y **21 tonos directos**, más **13 MIDI** con **`voyager-gm.sf3`**). **145** recursos son **CC0 1.0 / dominio público** y **1** (`windPass`) es **CC-BY 4.0**, con la atribución obligatoria detallada abajo. El formato final es **144 MP3 + 2 WAV PCM16** (`uiTick` y `jetOff`), con 659.528 bytes en efectos/camas/tonos; el paneo espacial lo aplica `StereoPannerNode` en runtime.

El proyecto conserva los **11 ZIP originales** en `assets/audio/source/`, las correspondencias y parámetros en `assets/audio/manifest.json`, y hashes/métricas del archivo final en `assets/audio/provenance.json`. El XDC incluye los clips runtime seleccionados, MIDI, SF3, SpessaSynth, manifiestos, procedencia, licencias/`NOTICE` y este documento. La integración no certifica por sí sola escucha ni reproducción en Delta Chat.

## Kenney — Impact Sounds

- Autor/distribuidor: Kenney — https://kenney.nl
- Paquete y licencia declarada: [Impact Sounds](https://kenney.nl/assets/impact-sounds), Creative Commons Zero 1.0 (CC0).
- Archivo original conservado: `assets/audio/source/kenney-impact-sounds.zip` (incluye `License.txt`).
- Archivos seleccionados (26): `footstep_grass_000.ogg` → `bootSoil`; `footstep_snow_000.ogg` → `bootSnow`; `footstep_concrete_000.ogg` → `bootRock`; `footstep_carpet_000.ogg` → `bootSand`; `impactTin_medium_000.ogg` → `bootMetal`; `impactSoft_heavy_000.ogg` → `land`; `footstep_wood_000.ogg` → `hoof`; `impactPunch_heavy_000.ogg` → `suitHit`; `impactSoft_medium_000.ogg` → `mineSoil`; `impactMining_000.ogg` → `mineStone`; `impactGlass_medium_000.ogg` → `mineIce`; `impactMetal_heavy_000.ogg` → `mineOre`; `impactGlass_heavy_000.ogg` → `mineCrystal`; `impactBell_heavy_002.ogg` → `mineIolite`; `impactMetal_light_000.ogg` → `wall`; `impactPlank_medium_000.ogg` → `kitDrop`; `impactMetal_medium_001.ogg` → `kitLatch`; `impactPlate_heavy_001.ogg` → `struts`; `impactPlate_heavy_000.ogg` → `skids`; `impactGeneric_light_001.ogg` → `caveTap`; `impactGlass_light_000.ogg` → `cavePlink`; `impactTin_medium_001.ogg` → `stack`; `impactGlass_light_001.ogg` → `mark`; `impactSoft_medium_001.ogg` → `packClose`; `impactWood_light_000.ogg` → `detent`; `impactWood_light_001.ogg` → `panel`.
- Adaptación reproducible (`scripts/prepare_audio.py`): mezcla a mono, recorte de silencios al umbral de 2 % del pico (márgenes de 2 ms al inicio y 15 ms al final), fundidos cortos y normalización de RMS activo hacia `targetRms` con el techo declarado por recurso/formato. La salida sigue `path` del manifiesto: MP3 en este lote, salvo los dos WAV explícitos. Detalle exacto por archivo en `assets/audio/provenance.json`.

## Kenney — Sci-fi Sounds

- Autor/distribuidor: Kenney — https://kenney.nl
- Paquete y licencia declarada: [Sci-fi Sounds](https://kenney.nl/assets/sci-fi-sounds), Creative Commons Zero 1.0 (CC0).
- Archivo original conservado: `assets/audio/source/kenney-sci-fi-sounds.zip` (incluye `License.txt`).
- Archivos seleccionados (22): `doorOpen_000.ogg` → `hatchOpen`; `doorClose_000.ogg` → `hatchSeal`; `doorOpen_002.ogg` → `rampMove`; `doorClose_002.ogg` → `unfold`; `laserRetro_000.ogg` → `acRay`; `laserLarge_000.ogg` → `acSeeker`; `laserSmall_000.ogg` → `acIncoming`; `explosionCrunch_000.ogg` → `acImpact`; `forceField_000.ogg` → `shieldHit`; `forceField_001.ogg` → `shieldBreak`; `explosionCrunch_001.ogg` → `robotBurst`; `lowFrequency_explosion_000.ogg` → `reactorBurst`; `lowFrequency_explosion_001.ogg` → `ignition`; `thrusterFire_001.ogg` → `jetOn`; `thrusterFire_000.ogg` → `pressure`; `spaceEngineSmall_000.ogg` → `kitMotor`; `impactMetal_000.ogg` → `dock`; `impactMetal_001.ogg` → `orePress`; `impactMetal_002.ogg` → `boardClamp`; `engineCircular_000.ogg` → cama `turbine`; `thrusterFire_002.ogg` → cama `jet`; `computerNoise_000.ogg` → cama `room`.
- Adaptación reproducible (`scripts/prepare_audio.py`): efectos con recorte de silencios al 2 % del pico, límites de duración y fundidos configurados por ID (`ignition`, `kitMotor`, `pressure` y `jetOn`, entre otros), normalización hacia `targetRms` y formato final MP3/WAV según manifiesto. Para `turbine`, `jet` y `room` se aplica crossfade circular de 80 ms y salida MP3 mono; `turbine`/`jet` declaran techo 0,83 y soft-limit, con atenuación adicional si la medición del MP3 la requiere. Detalle exacto por archivo en `assets/audio/provenance.json`.

## Kenney — Digital Audio, Interface Sounds y RPG Audio

- Autor/distribuidor: Kenney — https://kenney.nl (CC0 1.0, `License.txt` verbatim conservado dentro de cada ZIP).
- Archivos originales conservados en `assets/audio/source/` (obtenidos del espejo `sigco3111/assets-audio`):
  - `kenney-digital-audio.zip` (SHA-256 `c2183bdfe3b3b36a07df799943ecadde5d2b69c02efb6e25841ed031258e2a37`, [Digital Audio](https://kenney.nl/assets/digital-audio)) — 11 seleccionados: `lowThreeTone.ogg` → `gateWake`; `tone1.ogg` → `relayReady`; `phaserUp5.ogg` → `pursuitServo`; `phaseJump1.ogg` → `boardApproach`; `twoTone1.ogg` → `boardTransfer`; `twoTone2.ogg` → `linkPair`; `phaseJump5.ogg` → `jump`; `pepSound2.ogg` → `reserve`; `highDown.ogg` → `dry`; `highUp.ogg` → `habReady`; `threeTone2.ogg` → `siteFound`.
  - `kenney-interface-sounds.zip` (SHA-256 `937278be0d14917a3a290e7fc78bf4aac136c640d8d9259c1b8f409d8ba012cf`, [Interface Sounds](https://kenney.nl/assets/interface-sounds)) — 21 seleccionados: `select_006.ogg` → `logEntry`; `confirmation_001.ogg` → `passAccept`; `error_005.ogg` → `passReject`; `drop_003.ogg` → `chartStamp`; `confirmation_004.ogg` → `manifestSeal`; `glitch_004.ogg` → `radioCut`; `select_001.ogg` → `portalLatch`; `click_002.ogg` → `jetOff`; `error_004.ogg` → `jetDry`; `switch_006.ogg` → `lampDeploy`; `switch_007.ogg` → `lampFold`; `minimize_007.ogg` → `gearUp`; `maximize_007.ogg` → `gearDown`; `error_006.ogg` → `radarRisk`; `glass_001.ogg` → `radarSafe`; `select_005.ogg` → `toolReady`; `drop_004.ogg` → `send`; `bong_001.ogg` → `receive`; `drop_002.ogg` → `partial`; `back_002.ogg` → `deny`; `toggle_001.ogg` → `switchOn`.
  - `kenney-rpg-audio.zip` (SHA-256 `4aa23e821281bdeeea8105511e47e08281f37141328b09405fcd512ecdb44786`, [RPG Audio](https://kenney.nl/assets/rpg-audio)) — 4 seleccionados: `bookFlip3.ogg` → `pageTurn`; `metalLatch.ogg` → `returnLatch`; `cloth2.ogg` → `wingsUp`; `cloth3.ogg` → `wingsRest`.
- Adaptación reproducible (`scripts/prepare_audio.py`): mezcla a mono, recorte de silencios al 2 % del pico antes de aplicar `maxMs`, fundidos cortos y normalización de RMS activo hacia `targetRms` con el techo del manifiesto. El formato final es MP3, excepto `jetOff` y `uiTick`, que conservan WAV PCM16 por ser más pequeños.

## OpenMMO — Clima/lluvia (CC0 1.0)

- Archivo original conservado: `assets/audio/source/openmmo-cc0-fishing-weather.zip` (SHA-256 `20cde494f15931e02424043c8289596fccbc29a173385cc733be6e28eca727e2`, `CC0-1.0.txt`, `CREDITS.md` y `SHA256SUMS.txt` verificados; origen `Julian-adv/OpenMMO@ab07210ab50918893228c9f4099db72aaba02e6a`, espejo `sigco3111/assets-audio`).
- Archivos seleccionados (2):
  - `rain-loop.ogg` (Kresiek The Furry, [amb-rain-loop-2](https://opengameart.org/content/amb-rain-loop-2), CC0 1.0) → `rainBeads` (segmento desde `1200 ms`, `110 ms`, pasa-altos suave `420 Hz`, fundidos `8/28 ms`, `lo=0,0468`).
  - `fishing-splash.ogg` (rubberduck, [40-cc0-water-splash-slime-sfx](https://opengameart.org/content/40-cc0-water-splash-slime-sfx), CC0 1.0) → `rainSplash` (`trim`, `maxMs=120 ms`, fundidos `4/25 ms`, `lo=0,0150`).

## Precipitación, hielo y viento (CC0 1.0 + 1 CC-BY 4.0)

- **`assets/audio/source/free-sfx-weather-cc0.zip`** (SHA-256 `88b587ed6749c8c048f9dfd6251f453ebd6b4920b05743542ff4f49c73c4d083`, subconjunto curado de [Robj1925/free-sfx-library](https://github.com/Robj1925/free-sfx-library), incluye `SOURCE.txt` y licencias verbatim `plinkfx-LICENSE-SOUNDS.txt` y `sfx-kit-LICENSE.txt`, **CC0 1.0**) — 5 seleccionados:
  - `plinkfx/nature/rain-drop-1.ogg` (Maximilian Feix, `plinkfx`) → `rainPair`.
  - `plinkfx/world/fire-crackle-1..3.ogg` (Maximilian Feix, `plinkfx`) → `ashFlake`, `ashSplit`, `ashTick` (cortes de `65–80 ms`, pasa-altos `900–950 Hz`).
  - `sfx-kit/shimmers/shimmer-short-sparkle.wav` (Wyzowl, `sfx-kit`) → `icePearl` (`maxMs=70 ms`, pasa-altos `900 Hz`).
- **`assets/audio/source/ice-spells.zip`** (SHA-256 `45f02a204fc7cc896a17487080376c521ac2e564fe3da4d24cffa0086f8d6a54`, `bart` en [OpenGameArt — Ice spells](https://opengameart.org/content/ice-spells), vía `sigco3111/assets-audio`, **CC0 1.0**) — 2 seleccionados:
  - `coldsnap.wav` → `iceGlints` (`maxMs=85 ms`, pasa-altos `900 Hz`).
  - `ice.wav` → `iceChip` (`startMs=146 ms`, `maxMs=65 ms`, pasa-altos `900 Hz`).
- **`assets/audio/source/quiet-lattice-weather.zip`** (SHA-256 `a27f8b2f690e07b859c708cd5f9205d0c5f335f5318a445f83009ef8995ea07a`, subconjunto curado de [snowdamiz/quiet-lattice](https://github.com/snowdamiz/quiet-lattice), incluye `CREDITS-EXCERPT.md` verbatim) — 10 seleccionados:
  - **CC0 1.0 (9):** `step_sand_1..3.ogg` (Fantozzi, vía `qubodup`, [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone)) → `sandSkips`, `sandScatter`, `sandTap` (pasa-altos `500 Hz`, `55–95 ms`); `step_sand_4..6.ogg` (mismo autor y licencia) → `dustTouch`, `dustBrush`, `dustSkip` (pasa-altos `1100 Hz`, `55–80 ms`); `step_snow_1..3.ogg` (Corsica_S, vía `qubodup`, [42 Snow and Gravel Footsteps](https://opengameart.org/content/42-snow-and-gravel-footsteps)) → `snowFold`, `snowTouch`, `snowPair` (pasa-altos `950 Hz`, `55–85 ms`).
  - **CC-BY 4.0 (1, atribución obligatoria):** **`windPass`** — derivado de `Weather_Desert Wind.flac` en *JC Sounds - Nature Ambient Pack Vol 1* (`sfx/wind_loop.ogg` en `quiet-lattice`) por **JC Sounds**, [OpenGameArt](https://opengameart.org/content/jc-sounds-nature-ambient-pack-vol-1), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cambios realizados en VOYAGER: corte desde `33300 ms` (`maxMs=1850 ms`), mezcla a mono, pasa-altos suave de fase cero `650 Hz`, fundidos `680/680 ms`, normalización RMS→`0,0389` y codificación MP3 mono q=0,5. En el archivo final `provenance.json` registra RMS activo `0,039`, pico `0,223`, duración `1,85 s` y SHA-256 `bd43dd5a954b38ee3768ec79cf856f7ee3fd9095c4cc46ffde69e8e13cabdbc4`.

## Minería diferenciada, líquidos y viaje rápido (CC0 1.0)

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

## Transformación robótica Alondra ↔ Alcaudón y combate orbital (CC0 1.0 / dominio público)

- **`assets/audio/source/free-sfx-mech-cc0.zip`** (`404,693` B, SHA-256 `02b29bcd693648409b3363835be170b6c5cdd137fed88ea52e1fff4af51f4967`, subconjunto curado de [Robj1925/free-sfx-library](https://github.com/Robj1925/free-sfx-library), rama `main`, colección `lavender-cc0-sounds`; incluye `LICENSE.txt` verbatim CC0 1.0 y `SOURCE-NOTES.md`) — 6 seleccionados:
  - `Hydraulic4.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphSeal` (acto 01: sellar cabina).
  - `Hydraulic2.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphWings` (acto 02: extender alas).
  - `RatchetHarsh1.wav` (*bb - Smol Mechanisms (May 2021)*, **Ben Burnes**, dominio público) → `morphDrum` (acto 03: girar tambor).
  - `SpringBlade1.wav` (*bb - Smol Mechanisms (May 2021)*, **Ben Burnes**, dominio público) → `morphRail` (acto 04: armar soporte).
  - `Reload1.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphLock` (cierre mecánico final y confirmación al omitir).
  - `Hydraulic6.ogg` (*MMRetroArcadeSoundsPack1_0_5*, **The Motion Monkey**, CC0 1.0) → `morphFold` (repliegue Alcaudón → Alondra al salir del combate).
- **Música de combate original (`COMBAT`, `assets/audio/runtime/music/combat.mid`, `4991` bytes, `150 BPM`, `25,60 s` en loop):** generada por `scripts/generate_midis.mjs` con programas GM incluidos en `voyager-gm.sf3` (`Taiko Drum`, `Contrabass`, `String Ensemble 1`, `Warm Pad`, `Bowed Pad`, `Crystal` y `Glockenspiel`), con respaldo procedural equivalente en `src/game/biome_music.js`.

## Música — MIDI/SF3 offline con respaldo procedural

### FluidR3 GM (sub-banco SF3 recortado)

- Autor/licencia: Frank Wen (`fluid-soundfont-gm 3.1-6`, Debian), **MIT** (`Copyright (c) 2000-2002, 2008 Frank Wen <getfrank@gmail.com>`).
- Origen utilizado para el recorte (`scripts/trim_soundfont.mjs`): `FluidR3_GM.sf3` de [mineevgleb/data](https://github.com/mineevgleb/data), SHA-256 `9ab144686de1ac2e731fe3a385cdcf22f81d910862188168c51cc082d087e542`. **La fuente no está incluida en Git**; se necesita descargarla separadamente para regenerar. La licencia se conserva verbatim en `assets/audio/runtime/music/FLUIDR3-LICENSE.txt`.
- Artefacto empaquetado: `assets/audio/runtime/music/voyager-gm.sf3` (`1.238.430` bytes / `1,18 MiB`), recortado a los **10 presets** y teclas usadas por las 13 piezas MIDI (`9` Glockenspiel, `12` Marimba, `43` Contrabass, `48` Strings, `73` Flute, `89` Warm Pad, `92` Bowed Glass, `98` Crystal, `115` Woodblock, `116` Taiko Drum). `trim_soundfont.mjs` crea un SF2 PCM16 intermedio de `8.340.746` bytes; `compress_sf3.py` lo recomprime a **SF3 Ogg Vorbis** (`q=0.45`, `ifil=3.0`, `sampleType |= 0x10`) y actualiza el manifiesto con las rutas por defecto. Hash, intermedio y presets constan en `assets/audio/music-manifest.json`.
- Las 65 muestras Ogg se decodifican mediante el `stb_vorbis` WASM integrado en `spessasynth_processor.min.js`, sin depender del decodificador OGG del WebView. Es la arquitectura implementada; su funcionamiento real en AudioWorklet/iOS/Android/Delta Chat sigue pendiente de validación.

### Formatos de los recursos runtime actuales

- `effects` y `tones`: **141 recursos = 139 MP3 mono + 2 WAV PCM16 mono**. MP3 usa `MPEG_LAYER_III`, calidad 0,5 y las frecuencias de origen; se reatenúa si la medición supera el límite. `uiTick.wav` y `jetOff.wav` se conservan por ocupar 928 bytes cada uno frente a 1.252 bytes en su alternativa MP3.
- `beds`: **5 MP3 mono**, `209.672` bytes en total, con los crossfade y parámetros declarados por recurso.
- Total de `assets/audio/runtime/{effects,tones,beds}`: **146 recursos, 144 MP3 + 2 WAV, `659.528` bytes**. Esta elección de formato no certifica compatibilidad ni calidad auditiva en iOS/Android/escritorio; esa validación sigue pendiente.

### spessasynth_lib (síntesis MIDI/SF3 en navegador)

- Proyecto y licencia: [spessasynth_lib](https://github.com/spessasus/spessasynth_lib) `4.4.13` y `spessasynth_core` `4.4.16`, **Apache-2.0**.
- Dependencias incluidas dentro del bundle: `fflate` `0.8.3` (**MIT**, Copyright (c) 2026 Arjun Barrett) y `stb-vorbis` `0.0.8` (**Apache-2.0**, Copyright spessasus).
- Artefactos empaquetados en `assets/audio/vendor/spessasynth/`: `spessasynth_client.min.js` (bundle `esbuild` ESM con `{ WorkletSynthesizer, Sequencer }`), `spessasynth_processor.min.js` (original de `dist/`), `LICENSE` (Apache-2.0 verbatim) y `NOTICE.txt`. Hashes SHA-256 verificados por `make.py` y `test/midi_music.mjs`.

### Partituras MIDI originales de VOYAGER

- **Trece archivos SMF formato 1** (`assets/audio/runtime/music/*.mid`, `12.148` bytes en total) generados de forma determinista por `scripts/generate_midis.mjs`: diez biomas y cueva desde `src/game/biome_music.js`, combate definido en el generador con respaldo en `biome_music.js`, y *Espacio profundo* (32 s) desde `src/game/intro_score.js`. Código y partituras originales bajo la licencia MIT del proyecto.

## Clips de tono directo (`tones`, 21 recursos CC0 1.0)

Reutiliza cuatro ZIP CC0 ya incluidos en `assets/audio/source/` (sin descargas ni licencias nuevas):

- `kenney-interface-sounds.zip` (`click_003.ogg`, `open_002.ogg`, `confirmation_002.ogg`, `back_003.ogg`, `scratch_001.ogg`, `switch_001.ogg`, `error_001.ogg`) → `uiTick`, `uiOpen`, `uiConfirm`, `uiCancel`, `drillTick`, `toolSwitch`, `toolLock` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/interface-sounds>).
- `kenney-digital-audio.zip` (`laser1.ogg`, `powerUp1.ogg`, `powerUp3.ogg`, `zap1.ogg`, `pepSound1.ogg`, `laser4.ogg`, `zap2.ogg`, `phaserUp2.ogg`, `phaserUp4.ogg`, `threeTone1.ogg`) → `toolShot`, `pickupItem`, `pickupHeart`, `beaconPing`, `robotAlert`, `robotShot`, `hazardBurn`, `jumpCharge`, `jumpLaunch`, `bayCraft` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/digital-audio>).
- `kenney-sci-fi-sounds.zip` (`laserRetro_001.ogg`, `spaceEngineLow_000.ogg`) → `robotBeam`, `reentryRumble` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/sci-fi-sounds>).
- `kenney-impact-sounds.zip` (`impactWood_heavy_000.ogg`, `impactSoft_heavy_001.ogg`) → `treeChop`, `fallHit` (Kenney, **CC0 1.0**, <https://kenney.nl/assets/impact-sounds>).

## Nota de licencia

CC0 no exige atribución; se conservan estos créditos y los ZIP originales para auditoría y trazabilidad. Para **`windPass`** (**CC-BY 4.0**), este archivo incluye autor, título, enlace, licencia y modificaciones, y viaja empaquetado dentro de `voyager.xdc`. También se incluyen la licencia MIT de `FluidR3 GM` y las licencias Apache-2.0/MIT con `NOTICE` de SpessaSynth y sus dependencias.

El manifiesto vigente mapea **146 IDs: 120 efectos, 5 camas y 21 tonos directos**; sus licencias se detallan arriba. Si un buffer aún no ha cargado, falla o se invoca `tone()` sin `cue`, se conserva el respaldo procedural/oscilador. Estas correspondencias y las pruebas headless no sustituyen la comprobación de todas las llamadas ni la escucha en los hosts objetivo.
