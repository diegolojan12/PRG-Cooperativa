# Tareas · Campañas de premios (temporadas) y motor de puntos

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [x] T01 — Migración `sprint4-gamificacion.sql`: `TemporadaPuntos`, `temporadaId`, parámetro `temporadaMeses` (CA-01, CA-06)
- [x] T02 — Pruebas de CA-01 a CA-06 en `sprint4.test.mjs`
- [x] T03 — `Temporadas.vigente()` y `MotorPuntos.acreditar()` (CA-01, CA-02, CA-05)
- [x] T04 — Verificación horaria con aviso de vencimiento (CA-04)
- [x] T05 — Mis puntos: campaña vigente y días para el cierre (CA-02)
- [x] T06 — Configuración: duración de la campaña (CA-06)
- [x] T07 — Actualizar la matriz del sprint y pasar la spec a *Implementada*

## Verificación (2026-12-07)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 a CA-06 | `backend/test/sprint4.test.mjs` · `HU-064: campaña de premios, aviso de vencimiento y reinicio del saldo` | Sí |
| Pantallas | Revisión manual con teclado a 390 px y 1280 px (orden de tabulación, foco visible, contraste 4.5:1) | Sí |
| Aceptación del PO | Demostración con la Cooperativa | Pendiente |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
