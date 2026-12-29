# Pruebas y verificación

## Niveles de validación

Un build, una prueba headless o un ZIP íntegro no equivalen a una validación visual, auditiva o en Delta Chat. Toda ejecución debe registrar comando, entorno, XDC/base utilizado y limitaciones. `package.json` inventaria comandos; **no implica que todas las suites acepten el paquete actual**.

## Requisitos

- Node.js 20+.
- Python 3.10+ y `requirements.txt` para construir.
- NumPy/SoundFile de `requirements-audio.txt` para verificar o regenerar audio.
- Para navegador: `requirements-test.txt` y los binarios de Playwright:

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium webkit
```

Playwright es opcional para compilar, pero obligatorio para las suites web. En el entorno de esta limpieza no está instalado; por eso ésas no se declaran ejecutadas.

## Comprobaciones básicas

```sh
python3 -m pip install -r requirements.txt
npm run build
npm run check
npm test
unzip -t voyager.xdc
unzip -t build/voyager-web.zip
```

- `build`: valida arte, módulos, manifiestos, licencias y hashes; genera HTML, XDC y `build/voyager-web.zip`.
- `check`: comprueba sintaxis de los JavaScript fuente, incluido el historial no empaquetado.
- `test`: ejecuta después del build las pruebas de guardados, intro, botín, humo, estación, carga de audio y MIDI con DOM/Web Audio simulados, más `test/web_static.py`; algunos modelos leen datos generados en `build/`.
- `unzip -t`: comprueba ambos contenedores, no el runtime visual o auditivo.

Para audio, sin reescribir recursos:

```sh
python3 scripts/prepare_audio.py --verify
```

La verificación actual informa de **146 recursos y 659.528 bytes**, además de contrastar los hashes de los ZIP fuente y de los archivos runtime. La cadena completa de regeneración y la dependencia externa FluidR3 están documentadas en README y [Créditos](AUDIO-CREDITS.md).

## Prueba del paquete web estático

`python3 test/web_static.py` (también incluido al final de `npm test` y disponible como `npm run test:web`) exige un build previo y comprueba:

1. Integridad y rutas seguras de `build/voyager-web.zip`, versión de `package.json`, manifiesto, HTML y instrucciones.
2. Que cada recurso del XDC esté incluido bajo `web/` con bytes idénticos; el `webxdc.js` estático es deliberadamente vacío.
3. Que el `serve.py` extraído arranque en un puerto efímero de `127.0.0.1` y entregue por HTTP el HTML, JavaScript, manifiesto, MIDI y procesador SpessaSynth con los bytes empaquetados.

Esta prueba cubre empaquetado y servidor, **no** renderizado, entrada, almacenamiento ni audio en un navegador real. Las instrucciones de uso están en [WEB](WEB.md).

## Suites web preparadas para el XDC actual

| Comando | Archivo | Alcance |
|---|---|---|
| `npm run webview` | `test/webview.py` | Chromium, escritorio/táctil/mando, persistencia y iframe aislado. |
| `npm run equipo` | `test/equipo_web.py` | Equipo, SIA, encuentros, guardado y entradas; `--base` activa una migración histórica concreta. |
| `npm run interfaz` | `test/interfaz_web.py` | Menú, HUD, tacto, mando y A/B; `--base` conserva su comparación histórica. |
| `npm run presentacion` | `test/presentacion_web.py` | Chromium/WebKit, intro con tiempo y Web Audio reales, rutas, móvil y fallback sin audio/almacenamiento. |

Los recorridos principales de estas cuatro suites usan `test/xdc_web.py`:

1. Comprueba ZIP, rutas seguras y las entradas obligatorias `index.html`, `icon.png` y `manifest.toml`, **sin exigir que sean las únicas**.
2. Extrae todo el paquete y añade un `webxdc.js` de prueba cuando corresponde.
3. Sirve los archivos mediante rutas Playwright en `https://voyager.invalid/`, sin abrir sockets. Fetch, módulos ES y AudioWorklet reciben las URLs relativas reales.
4. Cuenta como error toda petición HTTP(S) no perteneciente al paquete. `localStorage` sigue siendo el nativo del navegador. Las respuestas autorizan CORS sólo para los archivos extraídos, necesario al modelar un iframe de origen opaco; esto no certifica la política del host real.

El caso aislado de `webview` carga un HTML de prueba sin `webxdc.js` mediante su URL dentro de `sandbox="allow-scripts"`, no mediante `srcdoc` sobre `about:blank`. Comprueba un asset relativo, el bloqueo de `localStorage`, la ausencia de puente/mandos y el acceso a cabina. Las migraciones `--base` conservan sus procedimientos históricos específicos; no deben confundirse con esos recorridos principales.

En presentación, las esperas iniciales admiten la carga asíncrona MIDI y el cronómetro de 32 s comienza con la primera pista activa; no mezcla `AudioContext.currentTime` con `performance.now()` ni incluye la preparación previa en esa duración. La navegación de menú respeta la raíz actual y el submenú **Individual** introducido en 1.8.4.

Otras suites tienen arneses propios. `package.json` centraliza los comandos de recorrido (`carga`, `paisaje`, `astillero`, `fauna`, `multi:*`, etc.) y censos (`*:censo`, `grutas:*`, `horizontes:*`); deben leerse el docstring y los argumentos de cada archivo antes de usarlos como evidencia para 1.8.5. Algunas crean capturas en `build/` —no se incluyen en un commit como documentación— y usan datos o imágenes de `test/fixtures/`.

`sonido_web.py` conserva su extractor propio para efectos/camas/tones y una suite `assets`; no se ha migrado ni ejecutado en esta pasada. Su mapeo no incluye todo el motor/MIDI/SF3, por lo que **no debe reutilizarse como certificación de música** sin una revisión individual de rutas y cobertura.

## Compatibilidad histórica que se conserva

No se han convertido estas pruebas en aserciones genéricas de la versión actual porque perderían su propósito:

| Comando / archivo | Requisito histórico |
|---|---|
| `npm run pantalla` | Conjunto cerrado de tres archivos y comparación opcional con 0.29.0. |
| `npm run rotulo` | Golden masters y bases publicadas antiguas; versiones y capturas expresamente enumeradas. |
| `npm run pre:equipo` (`ajuste_web.py`) | Ediciones pre-1.0/CREW y paquete de tres archivos. |
| `npm run pre:luces` (`luces_web.py`) | Guardados pre-1.0 y nombres de ediciones antiguas. |
| `npm run multi:muelle` | Versiones 1.5/1.6 y paquete de tres archivos. |
| `npm run multi:colonias` | Migración 1.0→1.1 y paquete de tres archivos. |
| `scripts/verificar_1_*.py` | XDC anteriores identificados por versión/SHA-256. |

También se conservan generadores 0.x con importadores vivos, `scripts/juego_portatil.py`, `probar_xdc.py`, `probar_presentacion.py`, `probar_umbral.py` y los fixtures referenciados. Que una búsqueda estática no encuentre una referencia no demuestra que un script sea huérfano: puede ser entrada manual, módulo importado o usar rutas dinámicas.

## Estado de la preparación 1.8.5

Build, `npm run check`, `npm test`, `unzip -t` de ambos paquetes, compilación Python y `git diff --check` terminaron correctamente. El bundle y las pruebas de guardados están sincronizados con 1.8.5. `test/web_static.py` pasó la comparación de recursos XDC/web y el recorrido HTTP real del servidor loopback empaquetado.

**No ejecutado en esta preparación:** navegador o Playwright, Void i686, las cuatro suites web completas, WebKit, AudioWorklet real, Delta Chat, escucha física y rendimiento en hardware objetivo. La prueba HTTP no se presenta como certificación visual o auditiva. Las suites históricas tampoco se han dado por superadas. Véase [Estado](ESTADO-DEL-PROYECTO.md) para el detalle y los límites de validación.

## Estado histórico de la preparación 1.8.4

Build, `npm run check`, `npm test`, `unzip -t` y `git diff --check` terminaron correctamente. El bundle y las pruebas de guardados están sincronizados con 1.8.4; el XDC generado conserva sus recursos y manifiestos.

**No ejecutado en esa preparación:** las cuatro suites web completas, WebKit, AudioWorklet real, Delta Chat, escucha física y rendimiento móvil. Las suites históricas tampoco se habían dado por superadas.

## Estado histórico de la pasada 1.8.3

Build, `npm run check`, `npm test`, `prepare_audio.py --verify`, compilación Python de los cuatro arneses, prueba de extracción del XDC y `unzip -t` terminaron correctamente. La actualización temporal de metadatos SF3 también pasó sin tocar el manifiesto real.

**No ejecutado en esa pasada:** Chromium, WebKit, AudioWorklet real, Delta Chat, escucha física y rendimiento móvil. Las suites históricas tampoco se habían dado por superadas.

## Integración continua y release

`.github/workflows/ci.yml` ejecuta build, sintaxis, `npm test` y `unzip -t` de XDC y ZIP web; no instala Playwright. `.github/workflows/release.yml` repite esas comprobaciones, exige que el tag coincida con `package.json` y adjunta XDC, ZIP web y sus SHA-256. Un CI verde no certifica navegador ni escucha.

## Criterios antes de una release

- Build limpio, pruebas headless y ZIP íntegro.
- Todas las rutas de audio existen, están licenciadas, documentadas y dentro del XDC.
- Recorridos actuales en navegador para menú, partida, guardado/carga, entrada, pausa, audio, viaje y cambio de región.
- Compatibilidad histórica ejecutada con sus bases específicas cuando se modifican migraciones.
- Ausencia de dependencias externas en runtime y comprobación de teclado/tacto/mando y tamaños objetivo.
- Mediciones de rendimiento con hardware/runtime y escenario identificados.
- Validación auditiva y AudioWorklet en los hosts objetivo; ninguna de ellas se deduce de un mock o de un tag publicado.
