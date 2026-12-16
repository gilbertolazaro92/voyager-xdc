# VOYAGER

**Descubre el universo.** VOYAGER es un juego de exploración espacial en pixel art, distribuido como **Webxdc** para jugar dentro de Delta Chat y en otros hosts compatibles. El proyecto mantiene generación determinista, partidas locales y modos de expedición compartida; el paquete jugable se construye offline y contiene sus recursos.

> **Estado del repositorio:** versión **1.8.1** (`Voyager: 1.8`). Incluye **146 recursos de audio licenciados en mono** (`120` efectos, `5` camas continuas y `21` clips de tono; 145 CC0 1.0/dominio público + 1 CC-BY 4.0 `windPass` con atribución en `docs/AUDIO-CREDITS.md`), **13 partituras MIDI** (incluida `COMBAT`) y música MIDI/SF3 offline (`spessasynth_lib` + `voyager-gm.sf3` MIT) con respaldo procedural. Comprimido con compatibilidad universal iOS/Android/escritorio (`voyager.xdc` ≈ **`2,76 MiB`**). La validación en navegador real / Delta Chat móvil y escucha en altavoces físicos sigue pendiente; consulta [Estado del proyecto](docs/ESTADO-DEL-PROYECTO.md) y [Pruebas](docs/PRUEBAS.md).

## Qué ofrece

- Exploración de planetas y lunas generados por semilla, diez biomas, clima, ciclo de día/noche, cuevas naturales, agua, hielo, lava, fauna y vestigios.
- EVA con movimiento, salto, jetpack, minería, equipo y gestión de inventario; Alondra con vuelo, combustible, navegación estelar, aterrizaje y astillero.
- Interiores, colonias, estaciones, comercio, fortificaciones y combate orbital/terrestre.
- Partidas individuales guardables e importables/exportables; funciones de expedición compartida que intercambian actualizaciones mediante el host Webxdc.
- Controles de teclado, puntero/tacto y mando según la escena. El arte conserva pixel art nítido y escalado propio del juego.
- Audio integrado offline: **146 recursos licenciados en mono** (`120` efectos, `5` camas continuas, `21` clips de tono en MP3 mono —conservando `uiTick.wav` y `jetOff.wav` por tamaño—; 145 CC0 1.0/dominio público + 1 CC-BY 4.0 `windPass`) y **13 piezas MIDI** con `voyager-gm.sf3` (MIT, `1,18 MiB`) y `spessasynth_lib` (Apache-2.0), manteniendo síntesis procedural como respaldo.

## Requisitos

- **Node.js 20 o superior** para las comprobaciones y scripts JavaScript (sin dependencias npm de runtime).
- **Python 3.10 o superior** y Pillow para construir el HTML/XDC.
- Para regenerar las muestras de audio desde sus archivos fuente: instalar también `requirements-audio.txt` (NumPy y SoundFile).
- Para las pruebas de navegador: instalar `requirements-test.txt` y los navegadores de Playwright indicados en [Pruebas](docs/PRUEBAS.md). Las pruebas web son opcionales para el build; no se sustituyen por afirmaciones no verificadas.

## Construir y comprobar

Desde la raíz del proyecto:

```sh
python3 -m pip install -r requirements.txt
npm run build
npm run check
npm test
```

`npm run build` genera `index.html`, `icon.png` y `voyager.xdc`. El HTML suelto es un artefacto de compilación; para jugar/compartir, usa el XDC. El empaquetador verifica manifiesto/licencias de los recursos de audio e incorpora los recursos runtime y los créditos al paquete.

Para generar un único ZIP versionado de fuentes listo para cargar a GitHub:

```sh
python3 scripts/release.py /ruta/de/salida
```

La ruta de salida debe estar fuera del repositorio. El script valida un build local y crea `voyager-1.8.1-github.zip`; excluye `index.html`, `voyager.xdc`, `icon.png` y `build/`, que son artefactos generados, no fuentes editables. El paquete jugable `.xdc` y su `.sha256` se publican desde **GitHub Releases** mediante `.github/workflows/release.yml`.

## Documentación vigente

- [Estado del proyecto](docs/ESTADO-DEL-PROYECTO.md): versión base, estado real, limitaciones y verificaciones.
- [Roadmap](docs/ROADMAP.md): fases y criterios de finalización.
- [Arquitectura](docs/ARQUITECTURA.md): módulos, runtime, persistencia y construcción.
- [Funcionalidades implementadas](docs/IMPLEMENTACION.md): mapa de comportamiento actual por subsistema.
- [Pruebas](docs/PRUEBAS.md): comandos, cobertura y huecos conocidos.
- [Contribuir](docs/CONTRIBUTING.md): flujo de cambios y reglas de calidad.
- [Decisiones de diseño](docs/DECISIONES.md): restricciones funcionales/visuales y criterios vigentes.
- [Inventario sonoro](docs/INVENTARIO-SONORO-VOYAGER.md): cues, música, reemplazos y estado.
- [Evaluación MIDI/SF2 y lote actual](docs/EVALUACION-MIDI-SF2.md): auditoría RMS/silencios y comparativa de motores y bancos GM para Fase C.
- [Créditos de audio](docs/AUDIO-CREDITS.md): procedencia, licencias y modificaciones de los recursos seleccionados.
- [Licencia](LICENSE): MIT para el código del proyecto; los recursos de terceros conservan sus propias licencias y excepciones.

## Estructura

```text
src/                 código del juego (core, escenas y sistemas)
assets/              recursos visuales y audio local/licenciado
art/                 arte fuente usado por el empaquetador
scripts/              build, release y herramientas de proyecto
test/                 pruebas y fixtures reproducibles
 docs/                documentación vigente del proyecto
make.py               genera HTML autocontenido y XDC
package.json          tareas npm; no instala runtime externo
```

El historial visible para el jugador se mantiene en `src/game/changelog.js`. Los antiguos documentos de tareas/versiones no son la fuente de verdad: la lista anterior apunta a la documentación consolidada.

## Licencia

El código original se distribuye bajo MIT. Las muestras de audio de Kenney del lote integrado están bajo CC0 1.0 y se identifican en el manifiesto y en [AUDIO-CREDITS](docs/AUDIO-CREDITS.md). La licencia MIT no sustituye ni amplía las licencias específicas de contenido de terceros.
