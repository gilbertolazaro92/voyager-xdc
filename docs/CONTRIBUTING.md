# Contribuir a VOYAGER

## Flujo propuesto

1. Partir de la fuente y documentación vigentes, no de un HTML/XDC generado.
2. Identificar las reglas del subsistema y su cobertura en `test/`.
3. Cambiar una unidad lógica a la vez; no mezclar cambios de render, gameplay, guardado y audio sin necesidad.
4. Ejecutar `npm run build`, `npm run check`, `npm test` y las pruebas pertinentes. Si una suite es histórica, usar su XDC base y fixtures específicos; no adaptarla silenciosamente a la versión actual.
5. Para suites del paquete actual, reutilizar `test/xdc_web.py`: extrae todo el XDC y sirve sus assets offline. No volver a exigir un ZIP de sólo tres archivos ni abrir un servidor externo.
6. Actualizar documentación cuando cambie el comportamiento aprobado; registrar comando/entorno y declarar expresamente cualquier navegador, escucha o dispositivo no probado.
7. Revisar `voyager.xdc` y archivos generados localmente, pero no incluir salidas de compilación como fuente del ZIP de GitHub. El HTML suelto necesita los recursos relativos y no es autocontenido.

## Contratos que hay que preservar

- **Juego:** semillas, mundo generado, entradas, física, progreso, economía, guardados e interoperabilidad no deben cambiar de forma colateral.
- **Pixel art:** mantener nitidez y composición. No borrar efectos, capas, partículas, objetos, vegetación, densidad, animaciones o resolución para ganar velocidad sin autorización explícita.
- **Calidad gráfica:** máximo preset se llama «Original» y conserva su aspecto actual. No añadir un séptimo preset. En presets menores, no cambiar qué se muestra ni el aspecto sin consultar; preferir optimización interna visualmente equivalente.
- **Rendimiento:** caches con límites, claves completas e invalidación correcta. Medir antes de afirmar que hubo mejora; si no se puede validar, declararlo expresamente.
- **Webxdc/offline:** código, arte, fuentes y audio de juego deben ser locales; no introducir peticiones CDN/streaming. Evitar `localhost` como dependencia del runtime.
- **Audio:** cambios de fuentes no deben cambiar disparadores, prioridad, espacialización, panorama, controles de mezcla, pausa o fundidos. Cada asset se audita antes de incluirse; si no hay un clip licenciado apropiado, mantener el sintetizado temporalmente.
- **Aleatoriedad:** no consumir el PRNG de generación/botín para variaciones acústicas o de dibujo.

## Licencias de recursos

- El código original está bajo MIT; el material de terceros mantiene sus licencias particulares.
- Para nuevas muestras de audio aceptar sólo CC0 o CC-BY, con atribución requerida para CC-BY. Las excepciones MIT/Apache-2.0 ya integradas conservan sus textos y `NOTICE`; una nueva excepción requiere aprobación expresa.
- Antes de añadir un archivo, verificar la página y licencia del elemento concreto, conservar origen y hash, registrar transformaciones y actualizar crédito/manifiestos/procedencia.
- No usar “royalty-free”, etiquetas de buscador ni un resultado de búsqueda como prueba suficiente de licencia.
- Los efectos en Webxdc deben quedar incluidos offline. No empaquetar el ZIP entero de un proveedor en el XDC si sólo se necesitan unos pocos archivos; los 11 ZIP fuente ya adoptados se conservan en el árbol fuente para reproducibilidad y auditoría.
- Al regenerar música, distinguir el SF2 intermedio del SF3 empaquetado y declarar las dependencias externas FluidR3/SpessaSynth; no prometer una cadena autocontenida si falta alguna fuente.

## Commits y documentación

Usar títulos descriptivos en español o inglés y describir el efecto observable. La documentación pública debe describir comportamiento real de la base actual, no conversaciones ni pasos de trabajo. Las entradas de `src/game/changelog.js` describen su propia versión histórica; actualmente ese archivo queda fuera de `SOURCES` y del menú. No reescribir sus cifras antiguas para hacerlas parecer actuales ni convertir informes por microversión en documentación principal.
