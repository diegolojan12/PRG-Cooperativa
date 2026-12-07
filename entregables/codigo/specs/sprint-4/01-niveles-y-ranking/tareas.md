# Tareas · Niveles y ranking

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [x] T01 — Tabla `Nivel` y semilla (CA-01)
- [x] T02 — Pruebas de CA-01 a CA-05
- [x] T03 — `EscalaNiveles` y endpoints de niveles y ranking (CA-01 a CA-05)
- [x] T04 — Mis puntos: nivel, avance y ranking (CA-03, CA-04)
- [x] T05 — Configuración: editor de niveles accesible (CA-01)
- [x] T06 — Actualizar la matriz del sprint y pasar la spec a *Implementada*
- [x] T07 — Aviso de nivel al acreditar por referido o ajuste manual (CA-05)

## Verificación (2026-12-07)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 a CA-05 | `backend/test/sprint4.test.mjs` · `HU-030 / RF-16-4…` · `HU-031 / RF-16-1 a RF-16-3…` | Sí |
| CA-05 (referido y ajuste manual) | `backend/test/sprint4.test.mjs` · `Sprint 4: los logros por referidos y ajustes…` | Sí |
| Pantallas | Revisión manual con teclado a 390 px y 1280 px (orden de tabulación, foco visible, contraste 4.5:1) | Sí |
| Aceptación del PO | Demostración con la Cooperativa | Pendiente |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
