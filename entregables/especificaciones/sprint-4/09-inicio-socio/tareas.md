# Tareas · Pantalla de inicio del socio

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [x] T01 — Endpoint `/api/v1/inicio` (CA-01)
- [x] T02 — Pruebas de componente (CA-01 a CA-04)
- [x] T03 — Resumen y accesos en el inicio (CA-01 a CA-04)
- [x] T04 — Actualizar la matriz del sprint y pasar la spec a *Implementada*
- [x] T05 — Tarjeta «Compartir mi enlace» en el inicio (CA-02) · reemplazada el 2026-12-14 por «Nuevo referido» en el menú
- [x] T06 — Alinear CA-01 a CA-04, el backlog (HU-032) y RF-48 con la interfaz actual (2026-12-17)

## Verificación (2026-12-07)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 | `backend/test/sprint4.test.mjs` · `HU-032 / RF-48-1 y RF-48-2: datos del inicio del socio` | Sí |
| CA-04 | Revisión con teclado a 390 px y 1280 px del menú lateral, la barra inferior y «Más» | Sí |
| CA-02 y CA-03 («Nuevo referido» y aviso de apertura) | `e2e/smoke.cjs` · socio verificado y cuenta sin verificar (2026-12-17) | Sí |
| Pantallas | Revisión manual con teclado a 390 px y 1280 px (orden de tabulación, foco visible, contraste 4.5:1) | Sí |
| Aceptación del PO | Demostración con la Cooperativa | Pendiente |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
