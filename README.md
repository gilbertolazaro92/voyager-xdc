# VOYAGER

**Descubre el universo.** VOYAGER es un juego de exploración espacial en pixel art distribuido como **Webxdc** para Delta Chat y otros hosts compatibles. Funciona offline: el XDC incluye código, arte, audio, partituras, sintetizador y licencias.

> **Versión actual:** **1.8.5** (`Voyager: 1.8`), como **pre-release de prueba**. Añade un prototipo visual pseudo-3D en superficie planetaria y un selector global **2D actual / 3D prototipo** en Ajustes → Gráficos; 2D sigue siendo el predeterminado y el fallback. La base 1.8.4 conserva sus optimizaciones de texto, biomas y flora. Incluye **146 recursos de audio mono** —120 efectos, 5 camas y 21 tonos; 144 MP3 y 2 WAV— y **13 partituras MIDI** con `voyager-gm.sf3` y SpessaSynth. De esos 146, hay 145 recursos CC0 1.0/dominio público y uno CC-BY 4.0 (`windPass`), atribuido en [Créditos de audio](docs/AUDIO-CREDITS.md). El XDC ocupa aproximadamente **2,76 MiB**. La validación en Delta Chat, dispositivos reales, AudioWorklet y escucha física sigue pendiente; véanse [Estado](docs/ESTADO-DEL-PROYECTO.md) y [Pruebas](docs/PRUEBAS.md).

## Qué ofrece

- Exploración de planetas y lunas generados por semilla, biomas, clima, ciclo de día/noche, cuevas, agua, hielo, lava, fauna y vestigios.
- EVA, jetpack, minería, equipo e inventario; vuelo de Alondra, navegación estelar, aterrizaje y astillero.
- Interiores, colonias, estaciones, comercio, fortificaciones y combate orbital/terrestre.
- Partidas locales importables/exportables y funciones de expedición compartida mediante las APIs del host Webxdc.
- Controles de teclado, puntero/tacto y mando según la escena.
- Prototipo pseudo-3D conmutable en superficie, sin cambiar física, colisiones, progreso ni guardados.
- Efectos y ambientes locales con respaldo procedural; música MIDI/SF3 offline con respaldo procedural si falla la carga o reproducción.

## Prototipo pseudo-3D (1.8.5)

Instala el XDC de la pre-release en un host Webxdc compatible, abre **Ajustes → Gráficos → Vista del mundo** y selecciona **3D · prototipo**. Puedes volver a **2D actual** en cualquier momento; la elección se recuerda en ese dispositivo.

El efecto es una proyección Canvas 2D por franjas, no un motor 3D nuevo. Se limita a la superficie planetaria: órbita, interiores, astilleros, transiciones y miniaturas usan el render 2D. La puntería se convierte de vuelta al espacio del mundo para conservar la correspondencia visual. Esta pre-release está destinada a pruebas; Delta Chat/Android, WebView y controles físicos siguen pendientes de validación.

## Requisitos

- **Node.js 20 o superior** para build y pruebas JavaScript; no hay dependencias npm de runtime que instalar.
- **Python 3.10 o superior** y Pillow (`requirements.txt`) para construir.
- **NumPy y SoundFile** (`requirements-audio.txt`) sólo para regenerar o verificar muestras y comprimir el SoundFont.
- **Playwright Python y navegadores** (`requirements-test.txt`) sólo para las suites web; no son necesarios para el build.

## Construir y comprobar

```sh
python3 -m pip install -r requirements.txt
npm run build
npm run check
npm test
unzip -t voyager.xdc
```

`npm run build` genera `index.html`, `icon.png` y `voyager.xdc`. El HTML integra código y arte, pero carga audio por URLs relativas: **no es autocontenido**. Para jugar o compartir se usa el XDC, que también contiene manifiestos, créditos, motor MIDI y textos de licencia. No se editan las salidas generadas.

Para crear manualmente un ZIP de fuentes fuera del repositorio:

```sh
python3 scripts/release.py /ruta/de/salida
```

El script vuelve a validar el build y crea `voyager-1.8.5-github.zip`; excluye `index.html`, `icon.png`, `voyager.xdc` y `build/`. La publicación del XDC y su SHA-256 se realiza desde GitHub Releases mediante `.github/workflows/release.yml`.

## Regenerar audio

Las muestras se regeneran desde los **11 ZIP conservados** en `assets/audio/source/`:

```sh
python3 -m pip install -r requirements-audio.txt
node scripts/generate_midis.mjs
python3 scripts/prepare_audio.py
python3 scripts/prepare_audio.py --verify
```

`prepare_audio.py` aplica los parámetros de `assets/audio/manifest.json` y reescribe `provenance.json`; `--verify` sólo comprueba. Los MIDI son deterministas. Los hashes de los archivos codificados pueden cambiar con las versiones de NumPy/SoundFile y de los códecs; deben revisarse los manifiestos después de regenerar.

La cadena del banco musical tiene una **dependencia externa explícita**: `FluidR3_GM.sf3` no está en Git. Su repositorio, nombre y SHA-256 están fijados en `assets/audio/music-manifest.json`. Con esa fuente y `spessasynth_core` **4.4.16** disponibles:

```sh
node scripts/trim_soundfont.mjs /ruta/FluidR3_GM.sf3 \
  --spessa-core=/ruta/spessasynth_core/dist/index.js \
  --python="$(command -v python3)"
python3 scripts/compress_sf3.py
```

El primer paso crea un **SF2 PCM16 intermedio no empaquetado**; el segundo genera el SF3 final y actualiza el manifiesto cuando usa las rutas por defecto. Los ZIP de muestras y las licencias sí se conservan en el repositorio.

## Documentación vigente

- [Estado del proyecto](docs/ESTADO-DEL-PROYECTO.md): estado real, validación y límites.
- [Roadmap](docs/ROADMAP.md): trabajo pendiente y criterios de cierre.
- [Arquitectura](docs/ARQUITECTURA.md): módulos, runtime, audio, persistencia y build.
- [Funcionalidades implementadas](docs/IMPLEMENTACION.md): comportamiento presente por subsistema.
- [Pruebas](docs/PRUEBAS.md): comandos, suites actuales, compatibilidad histórica y cobertura pendiente.
- [Contribuir](docs/CONTRIBUTING.md): flujo de cambios y reglas de calidad.
- [Decisiones de diseño](docs/DECISIONES.md): restricciones vigentes.
- [Créditos de audio](docs/AUDIO-CREDITS.md): autores, procedencia, licencias y transformaciones.
- [Licencia](LICENSE): MIT para el código original; los recursos de terceros conservan sus licencias.

## Estructura

```text
src/                 código del juego (core, escenas y sistemas)
assets/              imágenes, audio runtime, fuentes ZIP, vendor y manifiestos
art.py, font*.py     arte de marca, icono y tipografía usados por make.py
scripts/             build, audio, release y utilidades actuales/históricas
test/                pruebas headless/web y fixtures todavía referenciados
docs/                documentación vigente
make.py              genera HTML, icono y XDC
package.json         versión y tareas npm
```

No todo script histórico acepta el XDC actual: [Pruebas](docs/PRUEBAS.md) identifica las suites de compatibilidad que deben conservarse con sus versiones y fixtures. `src/game/changelog.js` se conserva como historial editable, pero en 1.8.5 queda fuera de `SOURCES` y no aparece en el menú.

## Licencia

El código original se distribuye bajo MIT. Las muestras, bancos y bibliotecas de terceros conservan sus propias licencias y avisos; MIT no sustituye ni amplía esos permisos. La atribución obligatoria de `windPass` viaja dentro del XDC.
