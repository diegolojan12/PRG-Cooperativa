# Tareas · Retos

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [x] T01 — Tablas `Reto` y `RetoCumplido` (CA-01, CA-04)
- [x] T02 — Pruebas de CA-01 a CA-06
- [x] T03 — Dominio y endpoints de retos (CA-01 a CA-05)
- [x] T04 — Recordatorio de 72 h en la verificación horaria (CA-06)
- [x] T05 — Pantallas de retos para socio y administración (CA-03, CA-05)
- [x] T06 — Actualizar la matriz del sprint y pasar la spec a *Implementada*
- [x] T07 — Acreditar el reto al validarse el referido, solo a quien invita (CA-04)

## Verificación (2026-12-07)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 a CA-06 | `backend/test/sprint4.test.mjs` · `HU-035 / HU-036 / RF-18-1 a RF-18-5: retos` | Sí |
| CA-04 (referidos) | `backend/test/sprint4.test.mjs` · `Sprint 4: los logros por referidos y ajustes…` | Sí |
| Pantallas | Revisión manual con teclado a 390 px y 1280 px (orden de tabulación, foco visible, contraste 4.5:1) | Sí |
| Aceptación del PO | Demostración con la Cooperativa | Pendiente |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
