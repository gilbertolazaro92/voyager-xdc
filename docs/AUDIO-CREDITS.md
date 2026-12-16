# Créditos y procedencia de audio

## Estado

Segundo lote de la Fase B integrado en la rama de trabajo (**48 recursos**: 45 efectos de 100 cues nombrados y 3 camas continuas). Todos los recursos actualmente seleccionados son CC0 1.0; no hay material CC-BY en este lote. El proyecto fuente conserva los ZIP originales en `assets/audio/source/`, además del manifiesto de correspondencias y parámetros de procesado en `assets/audio/manifest.json` y hashes/métricas finales en `assets/audio/provenance.json`. El XDC lleva solo los clips runtime seleccionados, el manifiesto, la procedencia y este documento de créditos.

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

## Música — Fase C (prototipo MIDI/SF2 offline con respaldo procedural)

### FluidR3 GM (sub-banco SF2 recortado)

- Autor/licencia: Frank Wen (`fluid-soundfont-gm 3.1-6`, Debian), **MIT** (`Copyright (c) 2000-2002, 2008 Frank Wen <getfrank@gmail.com>`).
- Origen utilizado para recorte reproducible (`scripts/trim_soundfont.mjs`): `FluidR3_GM.sf3` de [mineevgleb/data](https://github.com/mineevgleb/data) (SHA-256 `9ab144686de1ac2e731fe3a385cdcf22f81d910862188168c51cc082d087e542`), acompañado de `assets/audio/runtime/music/FLUIDR3-LICENSE.txt` verbatim.
- Artefacto empaquetado: `assets/audio/runtime/music/voyager-gm.sf2` (`8.340.746` bytes / `7,95 MiB`), recortado a los **10 presets** y teclas usadas por las 12 piezas MIDI (`9` Glockenspiel, `12` Marimba, `43` Contrabass, `48` Strings, `73` Flute, `89` Warm Pad, `92` Bowed Glass, `98` Crystal, `115` Woodblock, `116` Taiko Drum), con las 65 muestras Ogg Vorbis decodificadas a PCM16 plano (delta máx. `0` frames) para evitar el bug SF3 de Chromium en `AudioWorklet`. Hashes y lista de presets en `assets/audio/music-manifest.json`.

### spessasynth_lib (síntesis MIDI/SF2 en navegador)

- Proyecto y licencia: [spessasynth_lib](https://github.com/spessasus/spessasynth_lib) `4.4.13` y `spessasynth_core` `4.4.16`, **Apache-2.0**.
- Dependencias incluidas dentro del bundle: `fflate` `0.8.3` (**MIT**, Copyright (c) 2026 Arjun Barrett) y `stb-vorbis` `0.0.8` (**Apache-2.0**, Copyright spessasus).
- Artefactos empaquetados en `assets/audio/vendor/spessasynth/`: `spessasynth_client.min.js` (bundle `esbuild` ESM con `{ WorkletSynthesizer, Sequencer }`), `spessasynth_processor.min.js` (original de `dist/`), `LICENSE` (Apache-2.0 verbatim) y `NOTICE.txt`. Hashes SHA-256 verificados por `make.py` y `test/midi_music.mjs`.

### Partituras MIDI originales de VOYAGER

- Doce archivos SMF formato 1 (`assets/audio/runtime/music/*.mid`, `7.157` bytes en total) generados de forma determinista por `scripts/generate_midis.mjs` a partir de `src/game/biome_music.js` (10 biomas + cueva) y `src/game/intro_score.js` (*Espacio profundo*, 32 s exactos). Código y partituras bajo la licencia MIT del proyecto.

## Nota de licencia

CC0 no exige atribución; se conservan estos créditos y los ZIP originales para facilitar auditoría y trazabilidad. Los textos de licencia MIT de `FluidR3 GM` y Apache-2.0 / `NOTICE` de `spessasynth_lib` se incluyen dentro de `voyager.xdc`. Los 55 identificadores de efectos aún no cubiertos (precipitación/clima fino, alas, soplo de viento y señales tonales de interfaz) mantienen provisionalmente sus sonidos sintetizados hasta contar con fuentes licenciadas que encajen acústicamente.
