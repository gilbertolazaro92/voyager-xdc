# Contribuir a VOYAGER

## Flujo propuesto

1. Partir de la fuente y documentación vigentes, no de un HTML/XDC generado.
2. Identificar las reglas del subsistema y su cobertura en `test/`.
3. Cambiar una unidad lógica a la vez; no mezclar cambios de render, gameplay, guardado y audio sin necesidad.
4. Ejecutar `npm run build`, `npm run check`, `npm test` y las pruebas web pertinentes.
5. Actualizar documentación cuando el comportamiento aprobado cambie; no registrar como completada una función sin prueba adecuada.
6. Revisar `voyager.xdc` y archivos generados localmente, pero no incluir salidas de compilación como fuente del ZIP de GitHub.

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
- Para audio aceptar sólo CC0 o CC-BY, con crédito requerido para CC-BY.
- Antes de añadir un archivo, verificar la página y licencia del elemento concreto, conservar el origen y hash, registrar transformaciones y añadir crédito/manifiesto.
- No usar “royalty-free”, etiquetas de buscador ni un resultado de búsqueda como prueba suficiente de licencia.
- Los efectos en Webxdc deben quedar incluidos offline. No empaquetar en la release el ZIP entero de un proveedor si sólo se necesitan unos pocos archivos; los ZIP fuente de los recursos ya adoptados se conservan en el árbol fuente para reproducibilidad.

## Commits y documentación

Usar títulos descriptivos en español o inglés y describir el efecto observable. La documentación pública debe describir comportamiento que realmente está implementado desde la base actual, no conversaciones ni pasos de trabajo. Mantener la historia de versiones del juego en `src/game/changelog.js`; los informes repetidos por microversión no se conservan en la documentación principal.
