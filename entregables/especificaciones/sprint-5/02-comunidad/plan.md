# Plan técnico · Comunidad

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-15); escrito a partir de lo construido el 2026-12-18

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --- | --- | --- |
| III. Seguridad | Sí | Cada quien edita solo lo suyo; moderar exige el permiso |
| IV. Trazabilidad | Sí | Decisiones de moderación en la bitácora |
| V. Prueba por criterio | Sí | Una prueba por historia |
| VII. Arquitectura | Sí | Módulo hexagonal; migración propia, sin dependencias nuevas |

## 2. Modelo de datos

`backend/migraciones/sprint5-comunidad.sql`: `Publicacion`, `Comentario`, `Reaccion` y `ReporteContenido`, con clave única por persona en reacciones y reportes.

## 3. API

| Método | Ruta | Acceso | Respuesta |
| --- | --- | --- | --- |
| GET · POST | `/api/v1/muro` | módulo de comunidad | 10 por página · 201 |
| POST | `/api/v1/muro/imagenes` | autor | JPG o PNG de hasta 2 MB |
| PUT · DELETE | `/api/v1/muro/:id` | autor | 200 · 403 |
| PUT | `/api/v1/muro/:id/fijar` | gestor o administración | hasta 3 fijadas |
| GET · POST | `/api/v1/muro/:id/comentarios` | módulo de comunidad | 200 · 201 |
| PUT | `/api/v1/muro/:id/reaccion` | módulo de comunidad | 200 |
| POST | `/api/v1/muro/:id/reportes` | módulo de comunidad | 1 por persona |
| GET · PATCH | `/api/v1/moderacion`, `/api/v1/moderacion/:tipo/:id` | administración | ocultar, restaurar o eliminar |
| POST | `/api/v1/comunidad/validar` | módulo de comunidad | revisión previa del texto |

## 4. Módulo

| Capa | Archivo |
| --- | --- |
| Dominio | `backend/src/modulos/comunidad/dominio/muro.mjs`, `backend/src/modulos/comunidad/dominio/moderacion.mjs` |
| Aplicación | `backend/src/modulos/comunidad/aplicacion/muro.mjs`, `moderacion.mjs`, `moderacion-previa.mjs` |
| Entrada | `backend/src/modulos/comunidad/rutas/muro.mjs` |
| Salida | `backend/src/modulos/comunidad/repositorios/muro-pg.mjs`, `backend/src/modulos/comunidad/repositorios/reportes-pg.mjs` |

## 5. Frontend

| Pantalla | Archivos |
| --- | --- |
| Muro | `features/comunidad/muro.component.ts`, `features/comunidad/feed.page.ts` |
| Contenido oficial | `features/comunidad/publicaciones.page.ts` |

## 6. Bitácora

Publicaciones y comentarios creados, editados o eliminados; contenido fijado, reportado o bloqueado; y cada decisión de moderación.

## 7. Estrategia de pruebas

| Criterio | Prueba |
| --- | --- |
| CA-01, CA-02, CA-03 | `backend/test/comunidad-recompensas.test.mjs` · `HU-047…` |
| CA-04 | `backend/test/comunidad-recompensas.test.mjs` · `HU-048…` |
| CA-05 | `backend/test/comunidad-recompensas.test.mjs` · `HU-049…` |
| CA-06 | `backend/test/comunidad-recompensas.test.mjs` · `HU-050…` |
| CA-07 | `backend/test/sprint3.test.mjs` y la spec de [moderación previa](moderacion-previa.md) |

## 8. Decisiones

| Decisión | Motivo |
| --- | --- |
| Filtro antes de guardar | El texto ofensivo no llega a publicarse y no se pierde lo escrito |
| Ocultar con 3 reportes y decidir después | Protege rápido sin borrar sin revisión |
