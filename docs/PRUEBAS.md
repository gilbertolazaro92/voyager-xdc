# Pruebas y verificación

## Alcance

Las comprobaciones se dividen en cuatro niveles. Un build y una suite headless correctos no equivalen a una validación visual en WebView ni a una certificación en un teléfono físico. Cada informe debe nombrar el entorno y la ruta ejecutada.

## Requisitos

- Node.js 20+.
- Python 3.10+ y dependencias de `requirements.txt` para construir.
- Playwright Python y navegadores instalados para las pruebas web; ver `requirements-test.txt`.
- SoundFile/NumPy de `requirements-audio.txt` sólo para regenerar recursos sonoros.

## Comprobaciones básicas

```sh
python3 -m pip install -r requirements.txt
npm run build
npm run check
npm test
unzip -t voyager.xdc
```

- `npm run build`: valida arte, sintaxis del bundle y crea HTML/XDC con recursos locales.
- `npm run check`: comprueba sintaxis de los módulos fuente.
- `npm test`: pruebas headless de humo y modelos; requiere que el build haya generado datos de `build/`.
- `unzip -t`: verifica el contenedor ZIP, no el funcionamiento del runtime dentro de Delta Chat.

## Pruebas web

Los nombres de scripts disponibles están centralizados en `package.json`. En general:

- `npm run webview`: ciclo básico en navegador.
- `npm run sonido`: escenarios Web Audio y paisaje sonoro.
- `npm run presentacion`, `npm run ajustes`, `npm run interfaz`, `npm run astillero`, `npm run linterna`, `npm run alcaudon`, `npm run fortaleza` y equivalentes: recorridos funcionales/visuales por sistema.
- `npm run multi:*`: pruebas de presencia, radio, intercambio, relaciones y colonias del modo compartido.
- Comandos `*:censo`, `grutas:*`, `horizontes:*`, `relieves:*` y `carga`: censos o pruebas de mayor coste para áreas concretas.

Consulta `npm run` para la lista exacta vigente. Algunas pruebas crean capturas en `build/`; no se deben comprometer como documentación vigente. Los datos de visita/partida y referencias de imagen utilizados por los tests residen en `test/fixtures/`.

## Estado comprobado de la migración de audio

En la sexta ronda (`v1.8.0`) se ejecutaron con éxito `scripts/prepare_audio.py --verify` (124 recursos SFX/beds/tones en mono, `2.658.168` bytes, `clip=0`, `0` llamadas `.tone(` sin `cue` de 50 activas), `make.py` (valida también `assets/audio/music-manifest.json`, 12 MIDI, `voyager-gm.sf2`, `spessasynth` y SHA-256), `npm run check`, `npm test`, `test/sonido.js` (`12 ok, 0 fail`), `test/audio_loader.mjs`, `test/midi_music.mjs` y `unzip -t voyager.xdc` (`~10,82 MiB` / `11.084,6 KB`). En la novena ronda (`1.8.1`) se añadieron 22 recursos de jugabilidad/transformación (`146` en total), la pista `combat.mid` (`13` MIDIs) y compresión universal (`voyager-gm.sf3` + MP3 mono con WAV para `uiTick`/`jetOff`): `prepare_audio.py --verify` (`659.528` bytes), `scripts/compress_sf3.py` (`65/65` muestras sin errores), `make.py`, `unzip -t voyager.xdc` (`2,76 MiB`), `npm run check`, `npm test` y `scripts/release.py` pasaron en verde. También se actualizó `test/sonido_bordes.py` para aceptar el clip `robotBeam` además del oscilador `394 Hz`. Pendiente fuera del sandbox: `npm run sonido` (sin Playwright/Chromium), `AudioWorklet` en navegador/Delta Chat móvil y escucha en altavoces físicos.

`test/sonido_web.py` ahora extrae todos los archivos del XDC (no solo `index.html`) y añade una comprobación (`--suite assets`) sobre un origen virtual offline (`stable_origin=True` en `test/astillero_web.py`) para verificar que `fetch` local y `decodeAudioData` decodifican sin fallos; también se actualizaron las rutas a `test/fixtures/` en `test/sonido_web.py`, `test/escucha_web.py`, `test/orbe_materiales_web.py` y `test/visitas_ajuste_web.py`.

La ejecución de `npm run sonido` continúa **pendiente** en este entorno porque no está instalado el módulo Python `playwright`. Por tanto siguen pendientes la verificación en navegador real/Webxdc, la escucha comparativa, el ajuste de niveles y las mediciones en dispositivos móviles modestos. Ninguna de esas pruebas se considera aprobada por las pruebas headless ni por el ZIP.

## Criterios de aceptación antes de una release

- Build limpio desde fuente y XDC con integridad de ZIP.
- Todas las rutas del manifiesto de audio existen, tienen licencia/procedencia documentada y están dentro del XDC.
- Headless test y checks de sintaxis pasan.
- Recorridos de navegador para menú, partida, guardar/cargar, input, pausa, audio, viaje y cambio de región.
- Verificación offline: sin dependencia externa para juego, código, fuentes o audio.
- Comprobación de modos teclado/tacto/mando pertinentes y de tamaños de ventana/móviles modestos.
- Medir en lugar de inferir rendimiento; registrar hardware/runtime, escenario, tamaño de paquete y limitaciones.
- Confirmar visualmente que no se redujo contenido, densidad, resolución interna, capas, efectos ni animaciones.
