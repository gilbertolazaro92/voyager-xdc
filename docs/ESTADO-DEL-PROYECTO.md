# Estado del proyecto VOYAGER

**Corte documental:** 16 de diciembre de 2026.

**Versión de la fuente:** 1.8.5 pre-release (`Voyager: 1.8`).

**Destino:** Webxdc offline, principalmente Delta Chat, y edición web estática individual para navegador.

## Resumen ejecutivo

VOYAGER es un juego espacial en pixel art con mundos generados por semilla, exploración, vuelo, supervivencia, minería, interiores, combate y funciones de expedición compartida. `make.py` construye un XDC y un ZIP web con código, arte y recursos locales.

La entrega **1.8.5** añade una edición web estática individual con servidor loopback, conservando el Canvas 2D y las optimizaciones de texto, biomas y flora de 1.8.4. La multijugador Webxdc no se traslada a ese formato. Un build local, una CI verde o la publicación de un tag no certifican comportamiento en navegadores o dispositivos.

La documentación vigente se ha consolidado en este archivo, README, arquitectura, implementación, pruebas, roadmap, decisiones, contribución y créditos. Los informes de lotes eliminados permanecen en el historial Git; los fixtures y verificadores históricos que todavía tienen consumidores se conservan fuera de la documentación de producto.

## Estado por área

| Área | Estado actual | Límite observable |
|---|---|---|
| Build y empaquetado | Operativo en la fuente 1.8.5 | Genera HTML, icono, XDC y `build/voyager-web.zip` con manifiestos, audio, MIDI, SF3, SpessaSynth y licencias. El HTML suelto no es autocontenido. |
| Edición web estática | Empaquetada y probada a nivel de ZIP/servidor | `serve.py` escucha sólo en `127.0.0.1`; es individual, usa `localStorage` y no incluye multijugador Webxdc ni service worker. Falta validación en navegador y Void i686 reales. |
| Juego y persistencia | Implementado; regresiones headless | Los mocks no certifican WebView, almacenamiento real, entrada física ni sincronización Delta Chat. |
| Efectos, tonos y camas | **146 recursos mono empaquetados** | 120 efectos + 5 camas + 21 tonos; 144 MP3 y 2 WAV; 659.528 bytes. Falta escucha y decodeAudioData en hosts objetivo. |
| Música | **13 MIDI + SF3 integrados** | 10 biomas + cueva + combate + intro; `voyager-gm.sf3` de 1.238.430 bytes y SpessaSynth local, con respaldo procedural. Falta AudioWorklet real, CPU/memoria y escucha. |
| Licencias y procedencia | Verificadas por manifiesto y hash | 145 recursos CC0 1.0/dominio público y `windPass` CC-BY 4.0; FluidR3 MIT y SpessaSynth Apache-2.0 con avisos incluidos. |
| Pruebas web actuales | Arneses actualizados; suites completas pendientes | `webview`, `equipo`, `interfaz` y `presentacion` extraen el XDC completo y sirven sus recorridos principales por rutas offline. En esta preparación no había navegador ni Playwright; no se han ejecutado todas las suites ni los hosts reales. |
| Compatibilidad histórica | Conservada deliberadamente | Varias suites aceptan sólo XDC 0.x, pre-1.0 o 1.5/1.6 y fixtures concretos; no son fallos de 1.8.5 ni deben reescribirse como pruebas actuales. |

## Validación de la preparación 1.8.5

En la preparación de esta entrega se ejecutaron correctamente:

```sh
PATH="$PWD/.venv/bin:$PATH" npm run build
npm run check
npm test
unzip -t voyager.xdc
unzip -t build/voyager-web.zip
python3 -m py_compile make.py scripts/serve_web.py test/web_static.py
git diff --check
```

Resultados observados:

- Build **VOYAGER 1.8.5 (XDC + web estático)**, suite headless **TODAS LAS PRUEBAS PASARON**, comprobación de sintaxis y ambos ZIP sin errores.
- `test/web_static.py` compara todos los recursos del XDC con los incluidos bajo `web/` y arranca el `serve.py` empaquetado en un puerto efímero de `127.0.0.1`; sirve correctamente HTML, JavaScript, manifiestos, MIDI y SpessaSynth.
- `test/smoke.js` verifica el bundle 1.8.5; `test/guardados.mjs` usa la versión actual 1.8.5, la anterior 1.8.4 y la futura 1.8.6.
- No había navegador ni Playwright instalado en el entorno. **No se ejecutaron** recorrido visual en navegador, Void i686, WebKit, AudioWorklet real, Delta Chat, escucha física ni rendimiento en hardware objetivo; por eso la edición web se publica como pre-release.

## Validación histórica de 1.8.4

En la preparación de esa entrega se ejecutaron correctamente:

```sh
PATH="$PWD/.venv/bin:$PATH" npm run build
npm run check
npm test
unzip -t voyager.xdc
git diff --check
```

Resultados observados:

- Build **VOYAGER 1.8.4**, suite headless **TODAS LAS PRUEBAS PASARON**, comprobación de sintaxis y ZIP sin errores.
- `test/smoke.js` verifica el bundle 1.8.4; `test/guardados.mjs` usa la versión actual 1.8.4, la anterior 1.8.3 y la futura 1.8.5.
- El tamaño y SHA-256 del XDC se calculan de nuevo en cada build; no se copian aquí como si fueran constantes.
- No se ejecutaron en esta preparación las cuatro suites web completas, WebKit, AudioWorklet real, Delta Chat, escucha física ni rendimiento móvil. Disponer de Chromium headless para sondas no equivale a validar esos hosts.

## Validación histórica de 1.8.3

En el entorno local se ejecutaron correctamente:

```sh
PATH="$PWD/.venv/bin:$PATH" npm run build
npm run check
npm test
PATH="$PWD/.venv/bin:$PATH" python3 scripts/prepare_audio.py --verify
python3 -m py_compile test/xdc_web.py test/webview.py test/equipo_web.py \
  test/interfaz_web.py test/presentacion_web.py
unzip -t voyager.xdc
git diff --check
```

Resultados observados:

- Build **VOYAGER 1.8.3**, suite headless **TODAS LAS PRUEBAS PASARON**, comprobación de sintaxis y ZIP sin errores.
- `prepare_audio.py --verify`: **146 recursos, 659.528 bytes**, hashes de fuente y salida correctos.
- `test/midi_music.mjs`: 13 MIDI, SF3 MIT, SpessaSynth Apache-2.0 y rutas de respaldo correctas bajo mocks.
- Extracción común probada contra las **172 entradas** del XDC; actualización del manifiesto SF3 probada con archivos temporales sin modificar el manifiesto real.
- Los cuatro arneses web modificados compilan sintácticamente. **No se han ejecutado con Playwright** porque el entorno no tiene el paquete ni navegadores instalados; tampoco se ha ejecutado ninguna otra suite Playwright.

El tamaño y SHA-256 del XDC se calculan de nuevo en cada build; no se copian aquí como si fueran constantes. Estas pruebas no certifican escucha, seek audible, AudioWorklet, rendimiento móvil ni comportamiento en Delta Chat.

## Pendientes y riesgos

1. Ejecutar las suites actuales con Playwright/Chromium y probar la edición web estática en un navegador y un Void i686 reales; después probar Webxdc en Chromium, WebKit y Delta Chat objetivo.
2. Verificar carga offline de MP3/WAV/MIDI/SF3, `decodeAudioData`, módulos ES y AudioWorklet, incluidos errores y cambio de contexto, tanto en el ZIP web como en el XDC.
3. Escuchar efectos, camas, transiciones y los 13 temas; ajustar niveles sin cambiar disparadores ni mecánica.
4. Medir arranque, memoria, CPU, pausa/reanudación y sincronía de intro en dispositivos modestos.
5. Ejecutar por separado las suites históricas con sus XDC base y fixtures; no presentarlas como cobertura de 1.8.5.

## Fuentes de verdad

- Comportamiento y módulos: [Arquitectura](ARQUITECTURA.md) e [Implementación](IMPLEMENTACION.md).
- Comandos y cobertura: [Pruebas](PRUEBAS.md); trabajo pendiente: [Roadmap](ROADMAP.md).
- Créditos, licencias y regeneración: [AUDIO-CREDITS](AUDIO-CREDITS.md), `assets/audio/manifest.json`, `music-manifest.json` y `provenance.json`.
- Contenido exacto de los paquetes: `make.py`, el XDC y `build/voyager-web.zip`; instrucciones web: [WEB](WEB.md); publicación: `.github/workflows/`.
