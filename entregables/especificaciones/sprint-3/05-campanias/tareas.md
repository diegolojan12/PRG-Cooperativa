# Tareas · Campañas de referidos

Plan: [`plan.md`](plan.md) · Estado: Implementado; aceptación del PO pendiente

## Fase 1 · Pruebas

- [x] T01 — Pruebas de validación, estados, superposición, avisos, pausa, vencimiento y campañas vigentes (CA-01 a CA-14)

## Fase 2 · Backend

- [x] T02 — Migración `sprint3.sql`: tabla `Campania`, `campaniaId` en referidos y movimientos, clave única de avisos
- [x] T03 — `dominio/campanias.mjs` (CA-01 a CA-07, CA-10)
- [x] T04 — Rutas `/api/v1/campanias` y `/api/v1/campanias/vigentes` (CA-05 a CA-12, CA-14)
- [x] T05 — Puntos de campaña en la aprobación automática del referido (CA-09, CA-13)
- [x] T06 — Finalización automática por fecha en el proceso de cada minuto (CA-11)

## Fase 3 · Frontend

- [x] T07 — Pantalla *Campañas* con filtro, formulario de 24 provincias (máximo 8) y confirmación de estado
- [x] T08 — Campañas vigentes en Referidos, Mis puntos e inicio del socio (CA-12)

## Fase 4 · Cierre

- [ ] T09 — Cronometrar con Marketing la creación en menos de 15 minutos (HU-025)
- [ ] T10 — Confirmar P-01 y P-02 con el PO

## Verificación (2026-11-29)

| Criterio | Prueba | ¿Pasa? |
| -------- | ------ | ------ |
| CA-01 a CA-14 | `backend/test/sprint3.test.mjs` | Sí |
| Formulario | `features.spec.ts` (compilación verificada; ejecutar `npx ng test`) | Pendiente de ejecución local |
