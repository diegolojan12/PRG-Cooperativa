# Tareas · Saldo, historial y reglas de puntos

Plan: [`plan.md`](plan.md) · Estado: Implementado; aceptación del PO pendiente

- [x] T01 — Pruebas de saldo, acumulado, orden y paginación (CA-01 a CA-04)
- [x] T02 — Pruebas de reglas de puntos y bitácora (CA-05 a CA-07)
- [x] T03 — `MovimientoPuntos.detalle`, índice por usuario y fecha, módulo `puntos`
- [x] T04 — `GET /api/v1/puntos`
- [x] T05 — Pantalla *Mis puntos* y enlace desde el inicio del socio
- [ ] T06 — Verificación diaria automatizada de RNF-20 (saldo = suma de movimientos) en el servidor

## Verificación (2026-11-29)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 a CA-08 | `backend/test/sprint3.test.mjs` · `backend/test/sprint.test.mjs` | Sí |
