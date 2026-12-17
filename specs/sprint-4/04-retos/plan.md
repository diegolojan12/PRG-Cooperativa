# Plan técnico · Retos

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Reto creado`, `Reto finalizado`; cumplimiento con origen Sistema. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `Reto` (id, titulo, descripcion, actividad, meta 1..1000, puntos, inicio, fin, estado) | CA-01, CA-02, CA-05 |
| `RetoCumplido` (retoId, usuarioId, fecha) PK compuesta | CA-04 |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/retos` | módulo `retos` | retos activos con avance del socio |
| POST/PATCH | `/api/v1/retos` | administrador + `retos` | crear, editar, finalizar |

## 4. Dominio

`Retos.avance(db, usuarioId, reto)` cuenta la actividad en el periodo; `Retos.evaluar()` acredita al llegar a la meta.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Retos del socio | `/panel/retos` | `features/retos/retos.page.ts` |
| Gestión de retos | `/panel/retos` (administración) | `features/retos/gestion-retos.page.ts` |

## 6. Bitácora

`Reto creado`, `Reto finalizado`; cumplimiento con origen Sistema.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-06 | Integración API | `backend/test/sprint4.test.mjs` |

## 8. Decisiones y riesgos

Sin decisiones adicionales.

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
