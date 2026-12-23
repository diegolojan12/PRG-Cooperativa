# Especificación · Vinculación y verificación de la cuenta de la Cooperativa

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](../../validacion-automatica.md).

| Campo | Valor |
| ----- | ----- |
| Sprint | 2 |
| Historias | HU-015 · HU-016 |
| Épicas | EPI-06 (HU-015) · EPI-08 Verificar cuentas y referidos (HU-016) |
| Requisitos de usuario | UR-07 · UR-08 · UR-09 · UR-14 · UR-44 |
| Requisitos funcionales | RF-05 (RF-05-1 a RF-05-6) · RF-06 (RF-06-1 a RF-06-3) · RF-39 · RF-42 · RF-50 (RF-50-1 a RF-50-3) |
| No funcionales | RNF-01 · RNF-02 · RNF-03 · RNF-05 · RNF-07 · RNF-08 · RNF-09 · RNF-11 · RNF-12 · RNF-13 · RNF-16 · RNF-20 · RNF-23 · RNF-24 |
| Casos de uso (EAPX) | CU-04 Solicitar vinculación de cuenta cooperativa · CU-04.1 Validar los datos y la unicidad de la cuenta (include) · CU-04.2 Registrar solicitud para validación automática (revisado en auditoría 1) (include) · CU-05.4 Comprobar que la cuenta vinculada esté aprobada (include de CU-05 y CU-12) · CU-18 Validar automáticamente una cuenta vinculada (revisado en auditoría 1) · CU-18.1 Generar el código y el enlace de referido (extend) |
| Clases de la implementación anterior | `CuentaCooperativa` (`numeroCuenta`, `tipoCuenta`, `estado`, `motivo`, `fechaRevision`; `aprobar`, `rechazar`, `numeroEnmascarado`, `estaAprobada`) · `Usuario 1 — 0..1 CuentaCooperativa` |
| Estado | Implementada y verificada (2026-11-29) con validación automática contra la réplica institucional; contrato definitivo de la fuente y mediciones de carga pendientes |

## 1. Problema y objetivo

Solo quien tiene cuenta validada puede referir y canjear (UR-09). El sistema comprueba automáticamente existencia, titularidad y condición habilitada en la base institucional autorizada (RF-50, obligatorio). El prospecto participa en las demás funciones mientras completa sus requisitos.

## 2. Actores

| Actor | Qué hace |
| ----- | -------- |
| Socio / Cliente o prospecto | Da su cédula y su fecha de nacimiento al aceptar una invitación o desde *Mi perfil*; ve su estado; las corrige si están mal escritas. |
| Administrador | Consulta resultados e incidencias; no aprueba ni rechaza cuentas. |
| Sistema | Coteja la cuenta con la fuente institucional, persiste evidencia y resultado, reintenta y notifica. |

## 3. Historias de usuario (backlog `BKL-G1`)

- **HU-015** — Como socio/cliente, deseo que la Cooperativa reconozca mi cuenta de ahorros por mi cédula y mi fecha de nacimiento para activar los beneficios de referir y canjear.
- **HU-016** — Como socio/cliente, deseo que mi cuenta vinculada se valide automáticamente contra la base institucional para confirmar mi titularidad sin esperar al administrador.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-015 · RF-05-1 | una persona que acepta una invitación o está en *Mi perfil* | escribe su cédula y su fecha de nacimiento | se aceptan solo una cédula de 10 dígitos con dígito verificador válido y una fecha válida; no se piden el tipo ni el número de cuenta |
| CA-02 | HU-015 · RF-05-2 · UR-14 | una cédula que ya está en otro perfil | se intenta guardar | se rechaza sin decir de quién es |
| CA-03 | HU-015 · RF-05 · RF-50-3 | una cédula y una fecha de nacimiento válidas | se guardan | se registran en máximo 3 s y se consulta a la Cooperativa en ese momento; si responde, el resultado completo llega en máximo 5 s |
| CA-04 | HU-015 · RF-05-5 | una cuenta vinculada antes por número | se muestra | solo se ven los 4 últimos dígitos; de una cuenta reconocida por la cédula se ve solo su estado |
| CA-05 | RF-05 · RF-50-2 | una solicitud Pendiente | se repite o reintenta | se reutiliza la solicitud, sin duplicados; una incidencia técnica se reintenta cada 5 minutos |
| CA-06 | HU-015 · RF-05-6 | una cuenta sin verificar | el titular corrige su cédula o su fecha de nacimiento | se consulta de nuevo al guardar; se permiten 3 correcciones al día y ninguna con la cuenta verificada |
| CA-07 | HU-016 · RF-05-3 · UR-08 | el administrador consulta pendientes | se carga el listado | ve 20 por página, causa, último intento y siguiente reintento, sin acciones de aprobar o rechazar |
| CA-08 | HU-016 · RF-05-4 · RF-50 | fuente institucional disponible y vigente | responde al cotejo | el sistema aprueba con existencia, titularidad y condición habilitada confirmadas o rechaza con causa por incumplimiento; falla técnica conserva Pendiente |
| CA-09 | HU-016 · RF-39 | un resultado automático persistido | se confirma la transacción | el titular recibe aviso en máximo 5 s, una sola vez por evento |
| CA-10 | HU-016 · RF-42 · RNF-13 | un intento automático | se ejecuta | queda evidencia inmutable con origen Sistema, fecha, estados, causa, intento, versión de regla y referencia y vigencia de la fuente |
| CA-11 | RF-06-1 | un usuario sin cuenta Aprobada | intenta referir o generar su enlace | se bloquea |
| CA-12 | RF-06-2 | un usuario sin cuenta Aprobada | abre el inicio o *Referidos* | ve 1 aviso que explica que la cuenta se abre en una agencia con su cédula, con el acceso «Verificar mi cuenta» |
| CA-13 | RF-06 · RF-09 | cuenta aprobada automáticamente | se confirma el resultado | se habilitan beneficios y código en máximo 3 s y se reevalúa el referido asociado |
| CA-14 | RF-06-3 | un usuario sin cuenta verificada | usa capacitaciones, juegos, retos o comunidad | no se le bloquea por la cuenta |
| CA-15 | — | un rol sin experiencia Comunidad (Gestor, Administrador) | intenta vincular una cuenta | se rechaza |
| CA-16 | RF-06 | una persona sin cuenta Aprobada (recién registrada) | aparece en su sesión o en la lista de Usuarios | figura como «Comunidad SUMA»; al reconocerse su cuenta pasa a «Socio / Cliente». «Referido» se usa solo para las invitaciones |
| CA-17 | RF-50-3 | una persona con cédula y sin cuenta reconocida | llega el turno de las 8, 12, 16 o 20 horas, o pulsa «Volver a consultar» en Mi perfil | SUMA consulta a la Cooperativa (a pedido, a lo más 1 vez por minuto por persona; antes repite la última respuesta y dice cuántos segundos faltan); si hay una cuenta activa y coincide la fecha de nacimiento, pasa a «Socio / Cliente» y recibe un aviso |
| CA-18 | RF-50-3 | la cédula pertenece a otra persona o la fecha de nacimiento no coincide | se consulta | no se confirma y la respuesta no revela de quién es |
| CA-19 | HU-015 · RF-05 | una persona sin cuenta verificada | escribe su cédula y su fecha de nacimiento en *Mi perfil* | se consulta al momento; puede corregirlas hasta 3 veces al día y luego se rechaza hasta el día siguiente |

## 5. Reglas de negocio

1. Estados de la vinculación: **Pendiente → Aprobado** o **Pendiente → Rechazado**.
2. La plataforma guarda la cédula y la fecha de nacimiento cifradas (RNF-05, RNF-23) y conserva cifrado el número de las cuentas vinculadas antes; nunca saldos ni movimientos.
3. Unicidad de la cédula entre todos los perfiles, y del número entre las cuentas vinculadas antes, comparando el índice HMAC.
4. La validación vive en un servicio interno con acceso institucional de solo lectura y reglas documentadas (RNF-24). Ninguna ruta administrativa acepta decisiones manuales.
5. Pendiente expresa procesamiento, requisito faltante o reintento técnico. Los errores de conexión no implican rechazo. Las cuentas vinculadas por número se reintentan cada 5 minutos; la consulta por cédula se repite en el siguiente turno (8, 12, 16 y 20 horas) o a pedido.
6. La fuente debe ser autorizada y vigente; una declaración del usuario o coincidencia de nombres no demuestra titularidad. Cada intento y resultado se audita como Sistema.

## 6. Fuera de alcance

- Consulta de saldos o movimientos financieros y operaciones sobre cuentas institucionales.
- Desvincular una cuenta Aprobada.

## 7. Preguntas abiertas

| # | Pregunta | Para | Estado |
| - | -------- | ---- | ------ |
| P-01 | Concretar fuente autorizada, esquema, vínculo verificable de identidad, condición habilitada y vigencia de datos. | Administración Tecnológica de la Cooperativa | Pendiente de definición técnica; validación automática requerida |

## 8. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-11-26 | Primera auditoría: validación automática institucional; criterios revisados y verificación pendiente | Equipo |
| 2026-11-10 | Primera implementación en la rama `sprint-2` | Equipo |
| 2026-11-14 | Integrada en `main`; autorización por experiencia del rol en vez de `rol === 'SOCIO'`; prueba de la cola de revisión | Equipo |
| 2026-11-16 | Carpeta renumerada a `06-cuenta-cooperativa`; casos de uso CU-18, CU-18.1 y CU-05.4 (antes faltaba el caso de uso del administrador que verifica la cuenta, UR-08) | Equipo |
| 2026-12-07 | CA-16: la lista de Usuarios del administrador muestra «Referido» mientras la cuenta no se reconoce (la sesión de la persona ya lo hacía) | Equipo SUMA |
| 2026-12-22 | CA-16 a CA-19: verificación con cédula y fecha de nacimiento en *Mi cuenta*; el correo y el celular ya no se comparan | Equipo SUMA |
| 2026-12-22 | *Mi cuenta* pasa a ser una sección de *Mi perfil*: con la cuenta verificada solo se muestra el estado, porque no hay nada que editar | Equipo SUMA |
| 2026-12-22 | HU-015 y CA-01 a CA-04, CA-06 y CA-12 describen el reconocimiento por cédula y fecha de nacimiento; sustituyen la vinculación por tipo y número de cuenta | Equipo SUMA |

<!-- TRAZABILIDAD-VIGENTE -->
## Trazabilidad revisada al 26 de noviembre de 2026

| Referencia | Valor |
| --- | --- |
| Sprint planificado | 2 |
| Historias | HU-015 · HU-016 |
| Épicas de BKL-G1 | EPI-06 · EPI-08 |
| Requisitos de usuario | UR-07 · UR-08 · UR-09 · UR-14 · UR-44 |
| Requisitos funcionales | RF-05 (RF-05-1 a RF-05-6) · RF-06 (RF-06-1 a RF-06-3) · RF-39 · RF-42 · RF-50 (RF-50-1 a RF-50-3) |
| Requisitos no funcionales | RNF-01 · RNF-02 · RNF-03 · RNF-05 · RNF-07 · RNF-08 · RNF-09 · RNF-11 · RNF-12 · RNF-13 · RNF-16 · RNF-20 · RNF-23 · RNF-24 |
| Casos de uso | CU-04 Solicitar vinculación de cuenta cooperativa · CU-04.1 Validar los datos y la unicidad de la cuenta (include) · CU-04.2 Registrar solicitud para validación automática (revisado en auditoría 1) (include) · CU-05.4 Comprobar que la cuenta vinculada esté aprobada (include de CU-05 y CU-12) · CU-18 Validar automáticamente una cuenta vinculada (revisado en auditoría 1) · CU-18.1 Generar el código y el enlace de referido (extend) |
| Diagram_ID de comportamiento | 43 Sequence; 44 Activity; 69 Sequence; 70 Activity; 101 Sequence; 102 Activity |
| Modelo UML revisado: casos de uso y clases | [SUMA-Diagramas_Vistas.eapx](../../../entregables/SUMA-Diagramas_Vistas.eapx) |
| Registro general | [Matriz completa de las 61 historias](../../TRAZABILIDAD.md) |

La construcción adelantada no cambia el sprint planificado. Los CA conservan sus identificadores y se interpretan junto con la ruta de esta especificación. Las pruebas y tareas conservan su evidencia; esta actualización documental no acredita verificaciones nuevas.
<!-- /TRAZABILIDAD-VIGENTE -->
