# Plan técnico · Indicadores y reportes

Especificación: [`especificacion.md`](especificacion.md) · Estado: En curso. Lo construido (2026-12-15) se describe en las secciones 1 a 8; lo pendiente, en la 9

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --- | --- | --- |
| III. Seguridad | Sí | Indicadores y CSV solo para administración |
| V. Prueba por criterio | Sí | Datos reales comprobados contra la base |
| VII. Arquitectura | Sí | Módulo hexagonal; migración propia, sin dependencias nuevas |

## 2. Modelo de datos

Sin tablas nuevas: se calcula con las existentes. Cada módulo entrega sus cifras por su propio repositorio de reportes.

## 3. API

| Método | Ruta | Acceso | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/v1/indicadores` | administración | indicadores, costo por captación y participación |
| GET | `/api/v1/indicadores/exportar` | administración | CSV |
| GET | `/api/v1/gestion/portada` | gestión de contenidos | estado de los contenidos |

## 4. Módulo

| Capa | Archivo |
| --- | --- |
| Aplicación | `backend/src/modulos/administracion/aplicacion/reportes.mjs` |
| Entrada | `backend/src/modulos/administracion/rutas/indicadores.mjs` |
| Salida | `backend/src/modulos/referidos/repositorios/reportes-pg.mjs`, `backend/src/modulos/aprendizaje/repositorios/reportes-pg.mjs`, `backend/src/modulos/comunidad/repositorios/reportes-pg.mjs` |

## 5. Frontend

| Pantalla | Archivos |
| --- | --- |
| Tablero | `features/resumen/tablero.page.ts` |
| Portadas de administración y gestión | `features/resumen/admin-resumen.page.ts`, `features/resumen/gestor.page.ts` |

## 6. Bitácora

Cada exportación queda registrada con su autor.

## 7. Estrategia de pruebas

| Criterio | Prueba |
| --- | --- |
| CA-01 a CA-04 | `backend/test/comunidad-recompensas.test.mjs` · `HU-054 / RF-45…` |

## 8. Decisiones

| Decisión | Motivo |
| --- | --- |
| Cada módulo aporta sus cifras por un puerto | Administración no consulta tablas ajenas |

## 9. Pendiente: reporte de referidos y PDF (CA-05 a CA-08)

- **Pantalla:** «Reportes» deja de abrir el tablero y pasa a tener la suya, con fechas, campaña, vista previa y los botones Descargar PDF y Descargar CSV.
- **API:** `GET /api/v1/reportes/referidos` con `desde`, `hasta`, `campania` y `formato`; los mismos filtros de fecha y formato en `/indicadores/exportar`.
- **Patrón:** Factory Method. `Reporte` reúne los pasos comunes (validar el rango, reunir los datos, generar el archivo y registrar la descarga); `ReportePDF` y `ReporteCSV` deciden qué exportador se crea. Se justifica porque hay dos formatos (ADR-16 en `docs/ARQUITECTURA.md`).
- **PDF:** el dibujo del certificado cubre una sola página; las tablas necesitan varias, con encabezado y número de página.
- **Módulos:** Referidos entrega el detalle por su contrato de reportes; Administración no consulta sus tablas.
