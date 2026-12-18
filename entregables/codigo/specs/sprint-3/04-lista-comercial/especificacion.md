# Especificación · Lista de referidos pendientes para el equipo comercial

| Campo | Valor |
| ----- | ----- |
| Sprint | 3 |
| Historia | HU-024 |
| Épica | EPI-08 Validar automáticamente cuentas y referidos |
| Módulos y casos de uso | Referidos · CU-06.3 Exportar referidos pendientes |
| Requisitos | UR-17 · UR-18 · RF-11 · RF-11-3 · RF-42 · RNF-05 · RNF-12 |
| Estado | Implementada (2026-11-29) · aceptación del PO pendiente |

## 1. Problema y objetivo

El equipo comercial contacta a quienes aún no completan su alta. La lista sirve para ese contacto; no decide el estado
ni reemplaza la validación automática.

## 2. Historia

**HU-024** — Como administrador, deseo descargar la lista de referidos pendientes para entregarla al equipo comercial.

## 3. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-024 | el listado global | el administrador pulsa «Exportar pendientes» | en máximo 10 s descarga un CSV con nombre, correo, celular, socio referidor y fecha de registro de cada Pendiente |
| CA-02 | HU-024 · RF-11-3 | filtros de fecha, campaña, provincia o búsqueda | exporta | el CSV respeta esos filtros y solo incluye Pendientes |
| CA-03 | RNF-12 | un valor que empieza por `=`, `+`, `-` o `@` | se exporta | se neutraliza para que la hoja de cálculo no lo ejecute |
| CA-04 | RNF-05 | un socio u otro rol sin alcance global | pide el CSV | se niega (403) |
| CA-05 | RF-42 | una exportación | se descarga | queda en la bitácora con la cantidad de registros |

## 4. Fuera de alcance

- Marcar resultados del contacto comercial (no cambia el estado del referido).

## 5. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-11-29 | Especificada sobre el endpoint adelantado; se agrega la bitácora de la exportación | Equipo |
