# Tareas · Campañas de premios (temporadas) y motor de puntos

Plan: [`plan.md`](plan.md) · Estado: En construcción

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [ ] T01 — Migración `sprint4-gamificacion.sql`: `TemporadaPuntos`, `temporadaId`, parámetro `temporadaMeses` (CA-01, CA-06)
- [ ] T02 — Pruebas de CA-01 a CA-06 en `sprint4.test.mjs`
- [ ] T03 — `Temporadas.vigente()` y `MotorPuntos.acreditar()` (CA-01, CA-02, CA-05)
- [ ] T04 — Verificación horaria con aviso de vencimiento (CA-04)
- [ ] T05 — Mis puntos: campaña vigente y días para el cierre (CA-02)
- [ ] T06 — Configuración: duración de la campaña (CA-06)
- [ ] T07 — Actualizar la matriz del sprint y pasar la spec a *Implementada*

## Verificación

Pendiente: `npm run test:sprint`, `npx ng test --watch=false`, `npx ng lint` y `npx ng build`.

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05 (campañas de premios, convenios, asesor comercial); sus UR y RF se asignan al actualizar la matriz de requisitos.
