# Tareas · Generación asistida con IA

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [x] T01 — `ClienteIA` con proveedores, modelos, tiempo de espera y extracción de JSON (CA-07 a CA-09)
- [x] T02 — Pruebas de respaldo, reintento, sin proveedor y revisión (CA-06 a CA-09)
- [x] T03 — Migración `sprint5-ia.sql` y subida de temarios PDF, Word o texto (CA-01)
- [x] T04 — Borradores de juego, trivia y taller (CA-04, CA-05)
- [x] T05 — Capacitación completa solo desde temario (CA-02, CA-03)
- [x] T06 — Bloqueo de publicación sin revisión en la interfaz y el servidor (CA-06)
- [x] T07 — Componente del asistente y pantallas del gestor (CA-01 a CA-06)

## Verificación (2026-12-07)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-06 | `backend/test/sprint5.test.mjs` · `HU-070 / HU-073 / RF-57: un borrador de IA solo se publica si el gestor confirma la revisión` | Sí |
| CA-07, CA-08 | `IA: si el proveedor falla pasa al siguiente modelo; si el JSON no valida, reintenta una vez` · `IA: extrae el JSON…` | Sí |
| CA-09 | `IA: sin proveedores configurados responde 409…` | Sí |
| CA-01 a CA-05 | Generación real en el navegador con OpenRouter (capacitación completa en 116 s, trivia, juego y taller) | Sí |
| CA-10 | Revisión de las instrucciones enviadas: solo tema, nivel y texto educativo | Sí |
| Aceptación del PO | Demostración con la Cooperativa | Pendiente |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
