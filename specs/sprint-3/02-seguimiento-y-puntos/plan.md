# Plan técnico · Estado de referidos, dictamen y puntos automáticos

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](../../validacion-automatica.md).

## Diseño vigente tras auditoría · 2026-11-26

Aplicar [la revisión de validación automática](../../validacion-automatica.md). El código y las API descritos en el antecedente todavía implementan decisiones manuales y no acreditan este diseño.

1. Implementar un servicio interno de validación con acceso institucional de solo lectura o réplica autorizada y vigente. Comprobar identidad institucional, cuenta, condición habilitada y unicidad; no usar datos autodeclarados como prueba.
2. Persistir solicitud, intentos, causa, resultado, fuente, versión de regla y próximo reintento. Las fallas técnicas conservan Pendiente y se reintentan cada 5 minutos; requisitos no completados disparan reevaluación al cambiar.
3. Ejecutar reevaluación tras registro activo, vinculación aprobada y asociación corregida. Conservar alta manual, filtros y exportación comercial; no equivalen a aprobar.
4. Sustituir los contratos de dictamen manual `PATCH /api/v1/usuarios/:id/cuenta` y `PATCH /api/v1/referidos/:id/dictamen`: ningún usuario, incluido administrador, puede decidir estados. El servicio interno persiste el resultado. Las rutas de vinculación y consulta siguen autorizadas por sesión, capacidad y propiedad.
5. Usar restricciones únicas e integridad referencial para cuentas y relaciones. Confirmar aprobación de referido, créditos a ambas partes y eventos de aviso en una transacción; deduplicar por evento y destinatario, con recuperación después de reinicio.
6. Retirar botones de aprobar/rechazar y la cola de revisión humana. Mostrar resultado, requisito faltante o incidencia y reintento. La administración conserva consulta de resultados, configuración, reportes y bitácora.
7. Verificar tiempos de RF-50 (5 s total), RF-11-4 (2 s), RF-12-2 (2 s), RF-39 (5 s), concurrencia, recuperación e imposibilidad de forzar aprobación desde cliente o administración. Los límites y sus puntos de medición figuran en la revisión general.

Dependencias: acceso autorizado, diccionario de datos, vínculo de identidad verificable, condición habilitada y vigencia de la fuente. Migraciones y contrato concreto se definirán al implementar; no se acreditan tablas, rutas nuevas ni pruebas inexistentes.

## Antecedente técnico del flujo manual · sustituido

El contenido siguiente conserva las decisiones y pruebas del código anterior. Sus rutas de aprobación, colas de revisión y decisiones manuales quedan sustituidas por el diseño vigente anterior.

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-11-29); contrato de la fuente institucional pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Valores de puntos en `Configuracion`; la vista de socio o de administración depende de `esAdmin`, no del nombre del rol |
| III. Seguridad | Sí | El socio solo recibe la proyección `consultaSocio()`; dictamen bajo `FOR UPDATE` |
| IV. Trazabilidad | Sí | `Dictamen de referido`, `Parámetro actualizado`; movimientos inmutables por clave |
| V. Prueba por criterio | Sí | Ver §7 |
| VII. Arquitectura | Sí | `crearAcreditacion` en `backend/src/modulos/puntos/aplicacion/acreditacion.mjs` y `MovimientoPuntos` en `backend/src/modulos/puntos/dominio/movimientos.mjs`; `Referido.consultaSocio()` en `dominio/referidos.mjs` |

## 2. Modelo de datos · `backend/migraciones/sprint2.sql`

| Cambio | Para qué |
| ------ | -------- |
| `MovimientoPuntos.clave` como nueva clave primaria (`actividad:evento:usuario`) | Varios destinatarios por referido e idempotencia (CA-07, CA-11) |
| `MovimientoPuntos.actividad` (obligatoria) y `referidoId` opcional | Actividades que no son referidos (CA-09) |
| Datos anteriores migrados a `referido:<id>:<usuario>` con actividad `REFERIDO` | Conservar los créditos del Sprint 1 (CA-13) |
| Índice `notificacion_destinatario (usuarioId, id)` | Bandeja rápida al consultarla |
| Parámetros `puntosCapacitacion`, `puntosTrivia`, `puntosTaller`, `puntosReto` (0) y `valorPunto` (0.00) | RF-14-3, RF-14-4 (sembrados en `Database.init()`) |

## 3. API

| Método | Ruta | Acceso | Respuestas |
| ------ | ---- | ------ | ---------- |
| GET | `/api/v1/referidos?pagina&estado&buscar` | módulo `referidos` | Socio: 10 por página con `{id, nombre (de pila), creadoEn, estado}`; administración: 20 con todos los datos |
| PATCH | `/api/v1/referidos/:id/dictamen` | `admin(req,'referidos')` | 200 · 409 (no pendiente o cuenta no Aprobada); acredita a socio y referido |
| GET | `/api/v1/notificaciones/bandeja?pagina` | módulo `notificaciones`, **sin renovar sesión** | 200 `{items, sinLeer, porPagina: 20, cuentaEstado, cuentaVerificada}` |
| PATCH | `/api/v1/notificaciones/:id/leer` · `/api/v1/notificaciones/leer` | destinatario | 200 · 404 si no es suyo |
| PUT | `/api/v1/configuracion` | `admin(req,'configuracion')` | acepta los puntos por acción y `valorPunto` |

## 4. Dominio

- `Referido.consultaSocio()` → `{id, nombre: nombreDePila, creadoEn, estado}` (RF-39-1).
- `Referido.aprobar(estadoCuenta, fecha)` exige `CuentaCooperativa.estaAprobada`.
- `AcreditacionPuntos.registrar(actividad, eventoId, usuarios, fecha, client, importes?)` — exige transacción;
  lee el parámetro de la actividad; `INSERT … ON CONFLICT (clave) DO NOTHING`; notifica solo si insertó.
- `MovimientoPuntos(usuarioId, actividad, eventoId, cantidad, fecha)` — entero de 0 a 10 000.
- `ParametroGlobal` acepta `valorPunto` con 2 decimales.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Mis referidos (10 por página, nombre de pila, fecha, estado) | `/panel/referidos` | `features/referidos/referidos.page.*` |
| Dictamen | `/panel/referidos` (administración) | `features/referidos/referidos.page.*` |
| Bandeja de notificaciones con «sin leer» y avisos en vivo por SSE | `/panel/notificaciones` + ambos shells | `features/notificaciones/notificaciones.page.ts`, `notificaciones.store.ts` (`escuchar()`) |
| Puntos por acción y valor del punto | `/panel/configuracion` | `features/administracion/configuracion.page.*` |

## 6. Bitácora

`Dictamen de referido` (`datos: {anterior, nuevo}`) · `Parámetro actualizado` (`datos: {parametro, anterior, nuevo}`).

## 7. Estrategia de pruebas

| Criterio | Prueba (`backend/test/sprint.test.mjs`) |
| -------- | --------------------------------------- |
| CA-01, CA-02 | `RF-11 / RNF-12: valida, rechaza código y pagina de 10 para socio o 20 para administración` · `RF-11: vinculación…` (nombre de pila) |
| CA-03, CA-04 | `RF-39: las notificaciones se leen por destinatario sin renovar la sesión al consultar` · `RF-11-4` (aviso al socio) |
| CA-05 | `RF-11-4: dictamen reservado a administración y con cuenta vinculada aprobada` |
| CA-06, CA-07, CA-10, CA-12, CA-13 | `RF-11: vinculación…` (dos aprobaciones simultáneas → 200 y 409; 2 créditos de 100; «Ganaste 100 puntos.»; cambio a 500 no altera lo acreditado) |
| CA-09, CA-11 | `HU-022: acreditar una actividad interna es idempotente y usa su parámetro` |
| CA-08 | `RF-42: el dictamen deja en la bitácora el estado anterior y el nuevo` |
| CA-12 (bitácora de parámetros) | `RF-14 / RF-14-2 / RF-42` |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Clave determinista por evento y destinatario | Bandera «acreditado» en el referido | Idempotencia para cualquier actividad futura |
| Mismo `puntosReferido` para ambas partes | Inventar un parámetro de bienvenida | Las campañas (HU-025, Sprint 3) definen los dos valores; la regla quedó en RF-12-2 (P-01 por confirmar con el PO) |
| Sondeo de la bandeja que no renueva la sesión | Renovar en cada consulta | Si renovara, una pestaña abierta impediría el cierre por inactividad (RF-04-3) |

<!-- TRAZABILIDAD-VIGENTE -->
## Trazabilidad revisada al 26 de noviembre de 2026

| Referencia | Valor |
| --- | --- |
| Sprint planificado | 3 |
| Historias | HU-020 · HU-021 · HU-022 |
| Épicas de BKL-G1 | EPI-07 · EPI-08 · EPI-10 |
| Requisitos de usuario | UR-15 · UR-16 · UR-19 · UR-24 · UR-44 |
| Requisitos funcionales | RF-11-2 · RF-11-4 · RF-12 (RF-12-1, RF-12-2) · RF-14-3 · RF-14-4 · RF-38 (RF-38-1) · RF-39 (RF-39-1, RF-39-2) · RF-42 |
| Requisitos no funcionales | RNF-01 · RNF-13 · RNF-20 |
| Casos de uso | CU-06 Consultar referidos · CU-06.2 Validar automáticamente un referido (revisado en auditoría 1) (extend) · CU-06.4 Acreditar los puntos al socio y al referido (extend de CU-06.2) · CU-36 Consultar notificaciones |
| Diagram_ID de comportamiento | 45 Sequence; 46 Activity; 47 Sequence; 48 Activity |
| Modelo UML revisado: casos de uso y clases | [SUMA-Diagramas_Vistas.eapx](../../../entregables/SUMA-Diagramas_Vistas.eapx) |
| Registro general | [Matriz completa de las 61 historias](../../TRAZABILIDAD.md) |

La construcción adelantada no cambia el sprint planificado. Los CA conservan sus identificadores y se interpretan junto con la ruta de esta especificación. Las pruebas y tareas conservan su evidencia; esta actualización documental no acredita verificaciones nuevas.
<!-- /TRAZABILIDAD-VIGENTE -->
