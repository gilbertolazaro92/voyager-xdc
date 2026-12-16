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

En el lote inicial se ejecutaron con éxito `npm run build`, `npm run check`, `npm test`, `unzip -t voyager.xdc` y una revisión de que los 20 recursos del manifiesto aparecen dentro del XDC. Esto verifica estructura, sintaxis, suite headless y empaquetado.

La ejecución de `npm run sonido` en ese entorno no arrancó: faltaba el módulo Python `playwright`. Por tanto están pendientes la verificación de `fetch` local/`decodeAudioData` en Webxdc, la escucha comparativa, los niveles, la pausa/retorno a primer plano y las mediciones en dispositivos móviles modestos. Ninguna de esas pruebas se considera aprobada por la prueba ZIP.

## Criterios de aceptación antes de una release

- Build limpio desde fuente y XDC con integridad de ZIP.
- Todas las rutas del manifiesto de audio existen, tienen licencia/procedencia documentada y están dentro del XDC.
- Headless test y checks de sintaxis pasan.
- Recorridos de navegador para menú, partida, guardar/cargar, input, pausa, audio, viaje y cambio de región.
- Verificación offline: sin dependencia externa para juego, código, fuentes o audio.
- Comprobación de modos teclado/tacto/mando pertinentes y de tamaños de ventana/móviles modestos.
- Medir en lugar de inferir rendimiento; registrar hardware/runtime, escenario, tamaño de paquete y limitaciones.
- Confirmar visualmente que no se redujo contenido, densidad, resolución interna, capas, efectos ni animaciones.
