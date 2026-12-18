# Tareas · Talleres, inscripción y asistencia

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [x] T01 — Tablas de talleres e inscripciones (CA-01 a CA-10)
- [x] T02 — Pruebas de CA-01 a CA-10
- [x] T03 — Gestión de talleres (CA-01 a CA-04)
- [x] T04 — Inscripción y anulación (CA-05 a CA-07)
- [x] T05 — Recordatorio de 24 h (CA-08)
- [x] T06 — Asistencia con puntos (CA-09, CA-10)
- [x] T07 — Pantallas de talleres (CA-02, CA-05)
- [x] T08 — Actualizar la matriz del sprint y pasar la spec a *Implementada*
- [x] T09 — Borrador de la descripción y la agenda con IA (CA-11, RF-23-5)
- [ ] T10 — Prueba automatizada de CA-11
- [x] T11 — Agrupar los talleres por mes (CA-02)

## Verificación (2026-12-07)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 a CA-10 | `backend/test/sprint4.test.mjs` · `HU-041 a HU-043 / RF-23 a RF-25 / RF-40-1…` | Sí |
| CA-11 | — | Programado; sin prueba automatizada |
| CA-02 (agrupación) | `frontend/src/app/features/aprendizaje/aprendizaje.util.spec.ts` y revisión en el navegador | Sí |
| Pantallas | Revisión manual con teclado a 390 px y 1280 px (orden de tabulación, foco visible, contraste 4.5:1) | Sí |
| Aceptación del PO | Demostración con la Cooperativa | Pendiente |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
