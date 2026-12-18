# Plan técnico · Lista comercial

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado

| Pieza | Detalle |
| ----- | ------- |
| API | `GET /api/v1/referidos/exportar` (administrador + módulo `referidos`), mismos filtros que el listado, solo Pendientes, BOM UTF-8 y celdas protegidas contra fórmulas (`csv()` en `api.mjs`) |
| Bitácora | `Exportación de referidos pendientes` con `datos.registros` |
| Frontend | Botón «Exportar pendientes» en `/panel/referidos` (`referidos.page.*`) |
| Pruebas | `HU-024: CSV de pendientes para el equipo comercial` (`sprint3.test.mjs`) · `RF-11: vinculación…` (`sprint.test.mjs`) |
