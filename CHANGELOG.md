# Registro de cambios

## v2.0 (2026-11-28)

Prototipo jugable del proyecto final.

- Zona 1 jugable en el navegador (`prototype/dist/chixi.html`).
- Patrones nuevos: Object Pool, Facade, Command y Observer, junto con State, Adapter y Factory Method.
- Seguridad: guardado firmado con HMAC-SHA256 y validacion por lista blanca (RNF-01).
- Disponibilidad: respaldo A/B, almacenamiento en memoria si el navegador bloquea el guardado y aislamiento de fallos por cuadro (RNF-02).
- Tiempo real: paso fijo de 1/60 s y calidad del reflejo adaptativa (RNF-03).
- 28 pruebas con node:test, agregadas a la integracion continua.

## v1.1 (2026-11-11)

Linea base de proceso para la auditoria CMMI.

- Requisitos REQ-01 a REQ-09 con trazabilidad a codigo y pruebas.
- Suite de 14 pruebas en C# sobre las clases reales (corrige DEF-02 y DEF-03).
- Integracion continua: compila, prueba, ejecuta la comparativa y mide (DEF-05).
- Modo `--bench` y `tools/metricas.py` para el analisis estadistico.
- Plan del proyecto, riesgos, seguimiento, gestion de configuracion y registro de defectos.
- REQ-03 precisado a 29 cuadros (DEF-06).
- Tag `v0` creado a posteriori sobre 298f07b.

## v1.0 (2026-09-24)

- Refactorizacion con State, Adapter y Factory Method.
- Comparativa v0 contra v1.0: 1760 a 164 operaciones sobre plataformas.
- Corrige DEF-01 (estado reportado en el cuadro de salida).

## v0 (2026-09-24)

- Version original del nucleo de gameplay con deuda tecnica.
