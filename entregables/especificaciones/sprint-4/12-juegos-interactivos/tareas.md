# Tareas · Juegos interactivos de educación financiera

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

Reglas: una tarea es un cambio pequeño y revisable y cita el criterio (`CA-##`) que habilita.

- [x] T01 — Migración `sprint5-juegos.sql` y parámetro `puntosJuego` (CA-06, CA-07)
- [x] T02 — Pruebas de dominio de validación, corrección y puntos (CA-01 a CA-03, CA-06 a CA-08, CA-11)
- [x] T03 — Validaciones por tipo en `dominio/juegos.mjs` (CA-01 a CA-03)
- [x] T04 — Rutas `/api/v1/juegos` y partidas con acreditación única (CA-05 a CA-07, CA-10)
- [x] T05 — Componentes Clasifica, Parejas y Simulador con teclado (CA-08, CA-09)
- [x] T06 — Editor del gestor con «Probar» y borrador de IA (CA-04, CA-11)
- [x] T07 — Contenido de partida de los 3 juegos y portadas (CA-05)
- [x] T08 — Insignias y retos de «Juegos completados» (CA-10)

## Verificación (2026-12-07)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 a CA-03, CA-06, CA-07, CA-11 | `backend/test/sprint5.test.mjs` · `HU-072 / RF-55…` y `HU-073 / RF-56…` (6 pruebas) | Sí |
| CA-08 | Simulador del mes en el navegador con «El mes de Rosa» | Sí |
| CA-10 | Revisión de código: `TIPOS_LOGRO` y `ACTIVIDADES_RETO` incluyen `JUEGO` | Sin prueba automática |
| CA-04, CA-05, CA-09 | Revisión manual con teclado a 390 px y 1280 px | Sí |
| Aceptación del PO | Demostración con la Cooperativa | Pendiente |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
