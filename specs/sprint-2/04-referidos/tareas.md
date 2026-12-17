# Tareas · Gestión de referidos

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](../../validacion-automatica.md).

## Revisión de auditoría · trabajo pendiente

- [ ] A01 — Concretar con la Cooperativa la fuente institucional y el contrato de identidad, vigencia y condición habilitada (RF-50, RNF-23, RNF-24). *Avance 2026-11-29: interfaz `FuenteInstitucional` y réplica autorizada por corte CSV (`npm run db:replica`); titular por correo confirmado, a confirmar (P-01).*
- [x] A02 — Validación automática, persistencia de evidencia y reintentos cada 5 minutos; no decidir ante falla técnica (RF-05-4, RF-50-2). `dominio/validacion.mjs`, tabla `ValidacionCuenta` (2026-11-29).
- [x] A03 — Disparar reevaluación por registro activo, cuenta validada y asociación corregida (RF-11-4). También al dar de baja a la persona (2026-11-29).
- [x] A04 — Integridad, unicidad y transacción de estado, créditos de ambas partes y avisos idempotentes (RF-12-2, RNF-20). Índices únicos `referido_usuario_aprobado`, `validacion_pendiente_unica` y `notificacion_clave` (2026-11-29).
- [x] A05 — Retirar dictamen manual de API y pantallas; conservar consulta y seguimiento (UR-08, UR-16, RF-05-3, RF-11-3). Las rutas de dictamen responden 403 (2026-11-29).
- [x] A06a — Probar titularidad correcta e incorrecta, fuente caída o desactualizada, concurrencia, reinicio, rollback y autorización (`sprint.test.mjs`, `sprint3.test.mjs`, 2026-11-29).
- [ ] A06b — Medir plazos con 500 y 1 000 usuarios concurrentes (RNF-01, RNF-02).
- [x] A07a — Casos de uso y clases revisados en `SUMA-Diagramas_Vistas.eapx`, PDF y SVG (2026-11-26).
- [ ] A07b — Adaptar secuencias y actividades afectadas e ilustraciones antiguas de Word; el código ya está implementado (2026-11-29).

A02 a A06a quedaron implementados y verificados el 2026-11-29; A01, A06b y A07b siguen abiertos. Véase [la revisión general](../../validacion-automatica.md).

## Tareas y verificación históricas · flujo manual sustituido

Las casillas completadas y resultados siguientes se refieren a la versión anterior de los criterios y no acreditan la automatización.

Plan: [`plan.md`](plan.md) · Estado: Implementado (2026-11-29); contrato de la fuente institucional y mediciones de carga pendientes. P-01 confirmada en la especificación

## Fase 1 · Datos

- [x] T01 — Tabla `Referido` y `Notificacion` (`sprint1.sql`) (CA-01)
- [x] T02 — Columnas de baja lógica y fin del `UNIQUE(correo)` (`sprint1-auditoria.sql`) (CA-14, CA-15)
- [x] T03 — `fechaDecision`, `campania`, `provincia`, `correoIndice`, `MovimientoPuntos` (`sprint1-dominio.sql`) (CA-07, CA-12)
- [x] T04 — Migración de estados CONTACTADO→PENDIENTE, VALIDADO→APROBADO (G01)

## Fase 2 · Pruebas

- [x] T05 — `RF-11 / RNF-12`, `RF-11-4`, `RF-11-5`, `RF-11-6`, `días hábiles`
- [x] T06 — Prueba del límite de 30 días en la asociación manual (CA-18): `RF-11-5: no se asocia a quien se registró hace más de 30 días`

## Fase 3 · Backend

- [x] T07 — Alta con validación, consentimiento, saneamiento y duplicados (CA-01 a CA-05)
- [x] T08 — Listado de 20 por página con filtros, `porEstado` y `diasHabilesPendiente` (CA-06 a CA-08 · G08)
- [x] T09 — Aislamiento por socio en el servidor (CA-09)
- [x] T10 — Dictamen solo de administración con cuenta aprobada, puntos y notificación (CA-10 a CA-13 · G11)
- [x] T11 — Baja lógica con motivo (CA-14 a CA-16 · G06)
- [x] T12 — Asociación manual dentro de 30 días (CA-17, CA-18 · G12)
- [x] T13 — Exportación con los mismos filtros
- [x] T18 — Provincia heredada del usuario en el alta por código y en la asociación manual (CA-19 · 2026-11-16)
- [x] T19 — `ROLES_PARTICIPANTES` en asociables y asociación manual (CA-20 · 2026-11-16)

## Fase 4 · Frontend

- [x] T14 — Pantalla de referidos: alta, edición administrativa, filtros, paginación, atraso resaltado y baja con motivo; la edición del socio se sigue en T20
- [x] T15 — Dictamen y asociación manual en la vista de administración
- [x] T16 — Notificaciones del socio

## Fase 5 · Cierre

- [x] T17 — P-02 resuelta con el backlog; P-01 confirmada por el usuario al autorizar la corrección de HU-011/HU-012 en Jira (2026-11-19)

## Verificación

| Criterio | Prueba que lo cubre | ¿Pasa? |
| -------- | ------------------- | ------ |
| CA-01 a CA-07 | `RF-11 / RNF-12` | Sí |
| CA-08 | `días hábiles` · `RF-11 / RNF-12` | Sí |
| CA-09 a CA-13 | `RF-11-4` | Sí |
| CA-14 a CA-16 | `RF-11-6` | Sí |
| CA-17 | `RF-11-5` | Sí |
| CA-18 | `RF-11-5` (mismo usuario) · `RF-11-5: no se asocia… 30 días` | Sí |
| CA-19 | `T-01: la provincia es obligatoria en el registro y la hereda el referido` | Sí |
| CA-20 | `RF-11-5: no se asocia… 30 días` (lista de socios por rol participante) | Sí |

## Pendiente de integración de HU-011

- [x] T20 — Completar edición de referidos propios Pendientes y no vinculados para el socio desde la interfaz (2026-11-29: `GET /api/v1/referidos/:id`, prueba `HU-011: el socio corrige…`), con datos propios autorizados y prueba del recorrido completo (RF-11, CA-09). Conservar el listado privado y los permisos por propiedad.

<!-- TRAZABILIDAD-VIGENTE -->
## Trazabilidad revisada al 26 de noviembre de 2026

| Referencia | Valor |
| --- | --- |
| Sprint planificado | 2 |
| Historias | HU-011 · HU-012 |
| Épicas de BKL-G1 | EPI-05 |
| Requisitos de usuario | UR-13 · UR-16 · UR-17 · UR-54 |
| Requisitos funcionales | RF-11 · RF-11-3 · RF-11-4 · RF-11-5 · RF-11-6 |
| Requisitos no funcionales | RNF-12 · RNF-13 |
| Casos de uso | CU-06 Consultar referidos · CU-06.1 Filtrar (extend) · CU-06.2 Validar automáticamente (extend; revisado en auditoría 1) · CU-06.5 Gestionar los datos de un referido (extend) · CU-06.6 Asociar manualmente (extend) |
| Diagram_ID de comportamiento | 45 Sequence; 46 Activity; 47 Sequence; 48 Activity |
| Modelo UML revisado: casos de uso y clases | [SUMA-Diagramas_Vistas.eapx](../../../entregables/SUMA-Diagramas_Vistas.eapx) |
| Registro general | [Matriz completa de las 61 historias](../../TRAZABILIDAD.md) |

La construcción adelantada no cambia el sprint planificado. Los CA conservan sus identificadores y se interpretan junto con la ruta de esta especificación. Las pruebas y tareas conservan su evidencia; esta actualización documental no acredita verificaciones nuevas.
<!-- /TRAZABILIDAD-VIGENTE -->
