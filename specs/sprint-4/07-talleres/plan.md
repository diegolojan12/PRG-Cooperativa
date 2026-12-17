# Plan técnico · Talleres, inscripción y asistencia

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Taller publicado`, `Taller cancelado`, `Asistencia registrada`. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `Taller` (id, titulo, descripcion, fecha, duracionMin, lugar, enlace, cupos, estado PUBLICADO/CANCELADO) | CA-01 a CA-04 |
| `InscripcionTaller` (tallerId, usuarioId, estado INSCRITO/ANULADA, asistencia, creadoEn) PK compuesta | CA-05 a CA-10 |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/talleres` | módulo `aprende` | activos por mes con mi inscripción |
| POST/PATCH | `/api/v1/talleres` | gestor | publicar, editar, cancelar |
| POST/DELETE | `/api/v1/talleres/:id/inscripcion` | módulo `aprende` | inscribir o anular · 409 |
| PUT | `/api/v1/talleres/:id/asistencia` | gestor | `[{usuarioId, asistio}]` |

## 4. Dominio

`Talleres.validar()`, `Talleres.puedeAnular()` y `Talleres.puedeMarcarAsistencia()` en `dominio/aprendizaje.mjs`.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Talleres del socio | `/panel/aprende` (pestaña Talleres) | `features/aprende/*` |
| Gestión de talleres y asistencia | `/panel/aprende` (gestor) | `features/aprende/gestion-*.ts` |

## 6. Bitácora

`Taller publicado`, `Taller cancelado`, `Asistencia registrada`.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-10 | Integración API | `backend/test/sprint4.test.mjs` |
| CA-11 | Sin prueba automatizada (pendiente); botón «Redactar descripción y agenda con IA» | `features/aprendizaje/aprende-gestion.page.ts` |

## 8. Decisiones y riesgos

Sin decisiones adicionales.

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
