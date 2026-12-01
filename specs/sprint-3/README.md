# Sprint 3 · Invitaciones, seguimiento y fidelización

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](../validacion-automatica.md).

| Campo | Valor |
| ----- | ----- |
| Estado | Implementado (2026-11-29): HU-017 a HU-029, HU-052, HU-056 y HU-057 con validación automática, campañas, saldo, historial y privacidad del perfil. Pendientes: aceptación del PO, contrato definitivo de la fuente institucional, pruebas en dispositivos (RNF-19, RNF-21) y de carga (RNF-01, RNF-02) |
| Semanas | 13–14 |
| Historias | **HU-017 a HU-029, HU-052, HU-056 y HU-057** (columna *Sprint* de la hoja `BKL-G1`, reorganizada el 2026-11-29) |
| Objetivo | Que el socio verificado invite con su enlace o QR, siga a sus referidos y reciba puntos, y que la administración maneje campañas y reglas de puntos. Niveles e insignias corresponden al Sprint 4 |

## Funcionalidades

| # | Funcionalidad | HU | Casos de uso | Spec | Plan | Tareas | Estado |
| - | ------------- | -- | ------------ | ---- | ---- | ------ | ------ |
| 01 | Enlace, QR, compartir y alta por enlace | HU-017, HU-018, HU-019 | CU-05, CU-05.1 a CU-05.4, CU-01.3, CU-18.1 | [spec](01-invitacion/especificacion.md) | [plan](01-invitacion/plan.md) | [tareas](01-invitacion/tareas.md) | Verificada · pruebas en dispositivo pendientes |
| 02 | Estado y validación automática de referidos y puntos | HU-020, HU-021, HU-022 | CU-06, CU-06.2, CU-06.4, CU-36 | [spec](02-seguimiento-y-puntos/especificacion.md) | [plan](02-seguimiento-y-puntos/plan.md) | [tareas](02-seguimiento-y-puntos/tareas.md) | Implementada y verificada (2026-11-29) · contrato de la fuente pendiente |
| 03 | Datos del perfil y baja | HU-023 (HU-055 duplicada) | CU-03 | [spec](03-configuracion-perfil/especificacion.md) | [plan](03-configuracion-perfil/plan.md) | [tareas](03-configuracion-perfil/tareas.md) | Implementación adelantada; aceptación pendiente |
| 04 | Lista comercial de pendientes | HU-024 | CU-06.3 | [spec](04-lista-comercial/especificacion.md) | [plan](04-lista-comercial/plan.md) | [tareas](04-lista-comercial/tareas.md) | Implementada y verificada |
| 05 | Campañas de referidos | HU-025, HU-026, HU-027 | CU-07, CU-07.1, CU-07.2, CU-21, CU-36 | [spec](05-campanias/especificacion.md) | [plan](05-campanias/plan.md) | [tareas](05-campanias/tareas.md) | Implementada y verificada · aceptación del PO pendiente |
| 06 | Saldo, historial y reglas de puntos | HU-028, HU-029 | CU-08, CU-08.1, CU-19.1 | [spec](06-puntos/especificacion.md) | [plan](06-puntos/plan.md) | [tareas](06-puntos/tareas.md) | Implementada y verificada |
| 07 | Privacidad del perfil y acuerdos (antes en Sprint 5) | HU-052, HU-056, HU-057 | CU-03.2, CU-19.2 | [spec](07-privacidad-y-acuerdos/especificacion.md) | [plan](07-privacidad-y-acuerdos/plan.md) | [tareas](07-privacidad-y-acuerdos/tareas.md) | Implementada y probada (`HU-055 / HU-056 / RF-03 / RF-46`, `RF-47-4`); textos oficiales a cargo de la Cooperativa |

## Matriz de trazabilidad (actualizada el 2026-11-29)

| HU | Épica | UR | RF / RNF | Caso de uso | Prueba (`backend/test/sprint.test.mjs` salvo indicación) |
| -- | ----- | -- | -------- | ----------- | -------------------------------------------------------- |
| HU-017 Enlace y QR | EPI-07 | UR-10, UR-11 | RF-09-1 a RF-09-3, RF-06-2 · RNF-19 | CU-05.1, CU-05.2, CU-18.1 | `RF-11: vinculación…` |
| HU-018 Compartir | EPI-07 | UR-12 | RF-10-1 a RF-10-3 · RNF-17, RNF-21 | CU-05.3 | `e2e/smoke.cjs` |
| HU-019 Alta por enlace | EPI-07 | UR-13 | RF-01-5, RF-11, RF-11-1 | CU-01.3 | `RF-11: vinculación…` · `HU-019 / CA-13` · `e2e/smoke.cjs` |
| HU-020 Estado de referidos | EPI-07 | UR-15, UR-44 | RF-11-2, RF-39-1, RF-39-2 | CU-06, CU-36 | `RF-11 / RNF-12…` · `RF-39…` |
| HU-021 Validación automática | EPI-08 | UR-16, UR-19 | RF-11-4, RF-50, RF-12-2, RF-42 | CU-06.2, CU-06.4 | `RF-11-4 / RF-12-2…` · `RF-11: vinculación…` · `RF-42: la validación automática del referido…` · `sprint3.test.mjs`: `RF-11-4: autorreferencia…`, `RNF-20…` |
| HU-022 Puntos automáticos | EPI-10 | UR-24 | RF-12-1, RF-14-3, RF-14-4, RF-38-1 · RNF-20 | CU-06.4 | `HU-022…` · `RF-11: vinculación…` |
| HU-023 Perfil y baja | EPI-06 | UR-06 | RF-03-1 a RF-03-3, RF-42 · RNF-04, RNF-05, RNF-12, RNF-16 | CU-03, CU-03.1, CU-03.3, CU-03.4 | Prueba histórica `HU-055 / HU-056 / RF-03 / RF-46: configuración del perfil`; HU-055 duplicada, aceptación de HU-023 pendiente |
| HU-024 Lista comercial | EPI-08 | UR-17, UR-18 | RF-11, RF-11-3, RF-42 | CU-06.3 | `sprint3.test.mjs` · `HU-024: CSV de pendientes…` |
| HU-025 Crear campañas | EPI-09 | UR-20, UR-21, UR-22 | RF-13-1 a RF-13-4 | CU-07, CU-07.1, CU-07.2 | `HU-025 / RF-13-1 a RF-13-4…` · `features.spec.ts` |
| HU-026 Estado de campaña | EPI-09 | UR-23, UR-44 | RF-13-5 a RF-13-7, RF-37 | CU-21, CU-36 | `HU-026 / RF-13-5 a RF-13-7 / RF-37…` · `RF-13-5: con la campaña Pausada…` · `RF-13-6…` |
| HU-027 Campañas vigentes | EPI-09 | UR-21 | RF-13-8, RF-12-2 | CU-07 | `HU-027 / RF-13-8…` · `RF-12-2 / HU-021: con campaña activa…` |
| HU-028 Saldo e historial | EPI-10 | UR-24 | RF-12-3, RF-12-4 · RNF-20 | CU-08, CU-08.1 | `HU-028 / RF-12-3 / RF-12-4…` · `features.spec.ts` |
| HU-029 Reglas de puntos | EPI-10 | UR-46 | RF-14-2 a RF-14-4 | CU-19.1 | `HU-029 / RF-14-3 / RF-14-4…` · `RF-14 / RF-14-2 / RF-42` |
| HU-052 Perfil público o privado | EPI-15 | UR-51 | RF-46 | CU-03.2 | `HU-055 / HU-056 / RF-03 / RF-46: configuración del perfil` (misma funcionalidad que HU-056) |
| HU-056 Privacidad del perfil | EPI-20 | UR-51 | RF-46 | CU-03.2 | `HU-055 / HU-056 / RF-03 / RF-46: configuración del perfil` |
| HU-057 Acuerdos de privacidad | EPI-20 | UR-52 | RF-47-4 | CU-19.2 | `RF-47-4…` · textos oficiales a cargo de la Cooperativa |

## Decisiones abiertas con el Product Owner

| # | Decisión | Spec |
| - | -------- | ---- |
| 1 | Dominio oficial del enlace y texto del mensaje de WhatsApp | 01 · P-01, P-02 |
| 2 | Puntos del referido mientras no haya campañas: aplicado `puntosReferido` para ambas partes (RF-12-2), falta confirmación | 02 · P-01 |

## Pendientes

1. Lectura del QR con cámara nativa (RNF-19) y compartir en 15 segundos (RNF-21) con usuarios y dispositivos.
2. Lo que no se construyó pasó al Sprint 5: conexión con la base real de la Cooperativa (HU-062) y mediciones con usuarios, dispositivos y carga (HU-063).
3. Aceptación del PO de HU-023 a HU-029, HU-052, HU-056 y HU-057 y decisiones abiertas de campañas (05 · P-01, P-02).
4. Textos oficiales de términos y aviso de privacidad (07 · T04), a cargo de la Cooperativa.
5. Contrato definitivo de la fuente institucional con la Cooperativa (A01) y pruebas de carga (A06b).

## Verificación del sprint (2026-11-29)

| Comando | Resultado |
| ------- | --------- |
| `cd backend && npm run test:sprint` | 49/49 pasan (`sprint.test.mjs` 33 · `sprint3.test.mjs` 16) sobre PostgreSQL 16 con esquema aislado |
| `cd backend && npm run test:correo` | 4/4 pasan |
| Compilación Angular con plantillas estrictas (`ngc`) | Sin errores (aplicación y pruebas) |
| `npx ng test`, `npx ng lint`, `npx ng build` y `node e2e/smoke.cjs` | Por ejecutar en el equipo del laboratorio |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. HU-055 es duplicada de HU-023/S3; HU-052, HU-056 y HU-057 pasaron a S3 el 2026-11-29. Los registros históricos conservan su fecha y las verificaciones pendientes conservan su estado.
