# Plan técnico · Vinculación y verificación de la cuenta de la Cooperativa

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
| II. Nada quemado | Sí | Quién vincula sale de la experiencia del rol (`Rol.interfaz='COMUNIDAD'` sin `alcanceGlobal`), no de `rol === 'SOCIO'` |
| III. Seguridad | Sí | Número cifrado; bloqueo `pg_advisory_xact_lock` por número para evitar dos vinculaciones simultáneas |
| IV. Trazabilidad | Sí | `Vinculación solicitada` y `Revisión de cuenta vinculada` en `Actividad` |
| V. Prueba por criterio | Sí | Ver §7 |
| VII. Arquitectura | Sí | Reglas en `CuentaCooperativa` (`dominio/acceso.mjs`); un único punto de verificación (RNF-24) |

## 2. Modelo de datos

Sin tablas nuevas: usa las columnas del Sprint 1 (`Usuario.cuenta`, `tipoCuenta`, `cuentaEstado`, `cuentaIndice`,
`cuentaSolicitadaEn`, `cuentaRevisadaEn`). `cuentaEstado` acepta `PENDIENTE`, `APROBADO`/`APROBADA` y `RECHAZADO`/`RECHAZADA`
(los dos sufijos por compatibilidad con datos anteriores; `Usuario` siempre los publica como `APROBADO`/`RECHAZADO`).

## 3. API

| Método | Ruta | Acceso | Respuestas |
| ------ | ---- | ------ | ---------- |
| GET | `/api/v1/auth/cuenta?mostrar=1` | sesión, rol participante | 200 `{numero, tipo, estado}` (enmascarado salvo `mostrar=1`) · 403 |
| POST | `/api/v1/auth/cuenta` | sesión, rol participante | 201 `{cuentaEstado: 'PENDIENTE'}` · 400 · 403 · 409 (pendiente propia o número ya vinculado) |
| GET | `/api/v1/usuarios/cuentas-pendientes?pagina` | `admin(req,'usuarios')` | 200 `{items:[{id,nombre,tipo,numero,fecha,diasHabiles}], porPagina: 20}` |
| PATCH | `/api/v1/usuarios/:id/cuenta` | `admin(req,'usuarios')` | 200 · 400 (estado inválido o rechazo sin motivo) · 404 · 409 (no pendiente o número aprobado en otra cuenta) |
| GET | `/api/v1/notificaciones/bandeja` | sesión | 200 con `cuentaEstado` y `cuentaVerificada` para refrescar la interfaz sin volver a entrar |

Helpers en `modulos/accesos/aplicacion/sesiones.mjs`: `esParticipante(rol)`, `participa(clave)`, `ROLES_PARTICIPANTES` (subconsulta SQL).

## 4. Dominio

`CuentaCooperativa` — valida tipo y 10 dígitos, `aprobar(fecha)`, `rechazar(motivo, fecha)` (solo desde Pendiente),
`numeroEnmascarado()` (`******` + 4 últimos), `estaAprobada(estado)`.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Cuenta de la Cooperativa, dentro de *Mi perfil* (verificar y ver el estado) | `/panel/perfil` (shell Comunidad); `/panel/mi-cuenta` redirige | `features/perfil/cuenta-cooperativa.component.ts` |
| Paso 1 del registro (cédula y fecha de nacimiento, solo con invitación) | `/registro` | `features/publico/registro.page.html` |
| Cola de cuentas pendientes (resaltado > 2 días hábiles) | `/panel/usuarios` | `features/administracion/usuarios.page.*` |
| Aviso para abrir o verificar la cuenta | `/panel`, `/panel/referidos` | `features/comunidad/feed.page.html`, `features/referidos/referidos.page.html` |
| Estado de la cuenta en vivo | — | `NotificacionesStore.escuchar()` actualiza `cuentaEstado` cuando el servidor avisa por SSE |

## 6. Bitácora

| Acción | `datos` |
| ------ | ------- |
| `Vinculación solicitada` | `objetivoId` = usuario |
| `Revisión de cuenta vinculada` | `objetivoId`, `anterior`, `nuevo`, `motivo` |

## 7. Estrategia de pruebas

| Criterio | Prueba (`backend/test/sprint.test.mjs`) |
| -------- | --------------------------------------- |
| CA-01, CA-05 a CA-12 (bloqueo), CA-15 | `HU-015 / HU-016 / RF-06: vinculación, cola de revisión, rechazo y nuevo intento` |
| CA-02, CA-03, CA-04, CA-13 | `RF-11: vinculación, código, registro asociado y exportación privada` |
| CA-08 (número aprobado en otra cuenta) | `RF-11: vinculación…` |
| CA-12, CA-14 | Revisión de pantallas (inicio y Referidos); los módulos abiertos no consultan la cuenta |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Verificación manual en un único endpoint | Integración con la Cooperativa | Fuera de alcance (acta); RNF-24 pide un único punto de cambio |
| Autorizar por experiencia del rol | `rol === 'SOCIO'` (así venía en la rama `sprint-2`) | Constitución II; un rol nuevo con experiencia Comunidad también puede vincular |
| Sondeo de 3 s | WebSocket | Cumple el máximo de 5 s sin infraestructura extra; la consulta no renueva la sesión |

<!-- TRAZABILIDAD-VIGENTE -->
## Trazabilidad revisada al 26 de noviembre de 2026

| Referencia | Valor |
| --- | --- |
| Sprint planificado | 2 |
| Historias | HU-015 · HU-016 |
| Épicas de BKL-G1 | EPI-06 · EPI-08 |
| Requisitos de usuario | UR-07 · UR-08 · UR-09 · UR-14 · UR-44 |
| Requisitos funcionales | RF-05 (RF-05-1 a RF-05-6) · RF-06 (RF-06-1 a RF-06-3) · RF-39 · RF-42 |
| Requisitos no funcionales | RNF-05 · RNF-12 · RNF-16 · RNF-23 · RNF-24 |
| Casos de uso | CU-04 Solicitar vinculación de cuenta cooperativa · CU-04.1 Validar los datos y la unicidad de la cuenta (include) · CU-04.2 Registrar solicitud para validación automática (revisado en auditoría 1) (include) · CU-05.4 Comprobar que la cuenta vinculada esté aprobada (include de CU-05 y CU-12) · CU-18 Validar automáticamente una cuenta vinculada (revisado en auditoría 1) · CU-18.1 Generar el código y el enlace de referido (extend) |
| Diagram_ID de comportamiento | 43 Sequence; 44 Activity; 69 Sequence; 70 Activity; 101 Sequence; 102 Activity |
| Modelo UML revisado: casos de uso y clases | [SUMA-Diagramas_Vistas.eapx](../../../entregables/SUMA-Diagramas_Vistas.eapx) |
| Registro general | [Matriz completa de las 61 historias](../../TRAZABILIDAD.md) |

La construcción adelantada no cambia el sprint planificado. Los CA conservan sus identificadores y se interpretan junto con la ruta de esta especificación. Las pruebas y tareas conservan su evidencia; esta actualización documental no acredita verificaciones nuevas.
<!-- /TRAZABILIDAD-VIGENTE -->
