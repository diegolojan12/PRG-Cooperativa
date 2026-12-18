# Especificación · Administración: usuarios, configuración, bitácora y tablero

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](../../validacion-automatica.md).

| Campo | Valor |
| ----- | ----- |
| Épicas | EPI-03 |
| Sprint | 2 |
| Historias | HU-005 (tablero) · HU-006 (configuración) · HU-007 (bitácora) · revisión de cuentas (detallada en `06-cuenta-cooperativa`, HU-016) |
| Requisitos de usuario | UR-04 · UR-46 · UR-48 · UR-49 |
| Requisitos funcionales | RF-08-2 · RF-14 · RF-14-1 · RF-14-2 · RF-14-3 · RF-14-4 · RF-42 · RF-42-1 · RF-42-2 · RF-45-1 |
| Casos de uso (EAPX) | CU-17 Gestionar usuarios de la plataforma · CU-19 Configurar los parámetros (CU-19.1 puntos por acción, CU-19.2 versión de los términos) · CU-20 Consultar la bitácora (CU-20.1 filtrar) · CU-15 Consultar indicadores |
| No funcionales | RNF-08 · RNF-09 · RNF-13 · RNF-15 |
| Estado | Implementada y verificada (2026-11-29) con validación automática contra la réplica institucional; contrato definitivo de la fuente y mediciones de carga pendientes |
| Fuente previa | [`docs/CORRECCIONES-AUDITORIA-SPRINT1.md`](../../../docs/CORRECCIONES-AUDITORIA-SPRINT1.md) · auditoría G07, G10, G11, G13, G15 |

## 1. Problema y objetivo

La cooperativa necesita operar la plataforma sin depender de los programadores: crear cuentas internas,
consultar los resultados automáticos de las cuentas de los socios, ajustar parámetros, ver de un vistazo cómo va el programa
y poder auditar quién hizo qué.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Administrador | Todo lo de esta spec. |
| Gestor / Socio | Nada de esta spec; ven su propio resumen, no el tablero. |

## 3. Historias de usuario

- Como administrador, quiero crear cuentas de Gestor o Administrador para sumar personal sin compartir contraseñas.
- Como administrador, quiero consultar resultados e incidencias de la validación automática de cuentas, sin aprobarlas ni rechazarlas.
- **HU-006 · Configuración general** — Como administrador, deseo configurar las opciones generales de la plataforma para ajustar
  el funcionamiento básico; criterio: se pueden cambiar textos, límites y variables globales.
- **HU-007 · Bitácora** — Como administrador, deseo consultar el registro de actividades para revisar qué acciones han realizado
  los usuarios; criterio: toda acción operativa importante queda guardada en bitácora.
- **HU-005 · Panel central** — Como administrador, deseo usar un panel de administración central para navegar y controlar
  todas las opciones; criterio: existe un dashboard exclusivo para la administración.

## 4. Criterios de aceptación

### Usuarios

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-08-2 | un administrador | crea una cuenta con nombre, correo y rol | la cuenta se crea y la persona recibe un enlace para definir su contraseña, válido por 24 h |
| CA-02 | RF-08-2 | alguien que no es administrador | intenta crear una cuenta | se le niega |
| CA-03 | RF-08-2 | un rol que no existe | se usa al crear una cuenta | se rechaza |
| CA-04 | RF-08 | un administrador | cambia el rol o desactiva a un usuario | el cambio rige al instante (ver specs `sprint-1/01` y `sprint-1/02`) |
| CA-05 | HU-016 · RF-05-3 · RF-50 | una cuenta Pendiente | el administrador consulta | ve causa y reintento automático, sin aprobar ni rechazar; el sistema valida titularidad y unicidad y deja evidencia en bitácora |

### Configuración

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-06 | RF-14 | la pantalla de configuración | el administrador guarda puntos por referido con decimales | se rechaza indicando el campo |
| CA-07 | RF-14-1 | el mensaje de bienvenida | supera 500 caracteres | se rechaza |
| CA-08 | RF-14 | valores válidos | se guardan | rigen de inmediato (p. ej. cerrar el registro bloquea nuevas altas) |
| CA-09 | RF-14-2 | varios parámetros cambiados a la vez | se guardan | la bitácora tiene una fila por parámetro con valor anterior y nuevo |

### Bitácora

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-10 | RF-42-1 | cualquier acción registrada | se guarda | incluye autor, acción, detalle, fecha, IP, objetivo y datos |
| CA-11 | RF-42-2 | la bitácora | se consulta | muestra 50 por página y filtra por rango de fechas, usuario y acción; una fecha mal escrita se rechaza |
| CA-12 | RF-42 | un registro de la bitácora | alguien intenta modificarlo o borrarlo, incluso desde la base | se impide |

### Tablero (HU-005)

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-13 | RF-45-1 | un administrador | entra a su inicio | ve un tablero con 6 indicadores |
| CA-14 | RF-45-1 | un indicador cuyo módulo aún no existe | se muestra | indica desde qué sprint estará disponible |
| CA-15 | RF-45-1 | un socio | pide los indicadores | se le niega; ve su propio resumen |
| CA-17 | RF-45-1 | el indicador «usuarios activos en el mes» | se calcula | cuenta los usuarios de roles participantes con al menos 1 actividad distinta de iniciar o cerrar sesión; «socios activos» se calcula por roles participantes, no por el nombre `SOCIO` |

### Respaldo y conservación (RNF-08, RNF-09, RNF-13)

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-16 | RNF-08 · RNF-13 · RF-47-3 | la tarea programada de respaldo | se ejecuta cada día | genera 1 respaldo completo y conserva los diarios de 35 días y el del día 1 de cada mes durante 5 años |

## 5. Reglas de negocio

1. Parámetros configurables: `contacto` (correo), `registroAbierto` (sí/no), `mensajeBienvenida` (1 a 500 caracteres),
   `puntosReferido` (entero de 0 a 10000; valor inicial 100) y, adelantados de HU-029, los puntos por acción y el valor
   del punto. Los límites de trivia, talleres y retos se agregan con esos módulos (Sprint 4).
La publicación de términos y aviso desde Configuración es implementación adelantada: su aceptación se traslada a HU-057, Sprint 3, junto con los textos oficiales. Ver [spec de privacidad y acuerdos](../../sprint-3/07-privacidad-y-acuerdos/especificacion.md).
2. Un parámetro sin cambios no genera fila en la bitácora.
3. La bitácora es de solo lectura para todos, incluido el administrador.
4. Las cuentas creadas por el administrador no tienen contraseña hasta que la persona usa su enlace.

## 6. Fuera de alcance

- Reportes descargables (HU-054 · Sprint 5).
- Programar la tarea de respaldo en el servidor de producción (lo hace TI de la Cooperativa).

## 7. Requisitos no funcionales aplicables

- RNF-13 — Bitácora de acciones administrativas.
- RNF-15 — Accesibilidad de las pantallas de administración.

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| - | -------- | ---- | ------ |
| P-01 | ¿Qué números de HU corresponden a usuarios, configuración y bitácora? | PO | Resuelta: HU-006 configuración, HU-007 bitácora; usuarios internos = RF-08-2 sin HU propia |
| P-02 | ¿Se mantiene "SUMA" como nombre del producto? | PO | Abierta |
| P-03 | HU-005 no tenía requisito de usuario | PO | Resuelta en el backlog: HU-005 → UR-49 y CU-15 |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-11-26 | Primera auditoría: validación automática institucional; criterios revisados y verificación pendiente | Equipo |
| 2026-11 | Bitácora con IP, inmutable y filtros (G07); tablero de 6 indicadores (G10); revisión de cuentas (G11); una fila por parámetro (G13); alta de Gestor/Admin (G15) | Equipo |
| 2026-11-14 | Documentado como spec SDD a partir del código y las pruebas | Equipo |
| 2026-11-14 | HU-006 y HU-007 identificadas. Sprint 2: la revisión de cuentas se documenta en `sprint-2/06-cuenta-cooperativa` (HU-016) | Equipo |
| 2026-11-16 | Pasa del Sprint 1 al 2 (HU-005 a HU-007 son del Sprint 2 según el backlog). CA-05 con prueba; CA-16 respaldo y CA-17 usuarios activos nuevos; casos de uso CU-15, CU-17, CU-19 y CU-20 | Equipo |

## Resumen del administrador · 2026-11-22

El resumen muestra el total de cuentas registradas y de referidos aprobados vigentes. Las tarjetas de campañas activas y contenidos publicados muestran 0 y «Próximamente» en el Sprint 2. La gráfica, la actividad reciente y los pendientes se identifican como ejemplos. El tablero operativo de HU-005 se abre desde «Ver tablero completo», con acceso protegido por el rol y permiso de panel.

<!-- TRAZABILIDAD-VIGENTE -->
## Trazabilidad revisada al 26 de noviembre de 2026

| Referencia | Valor |
| --- | --- |
| Sprint planificado | 2 |
| Historias | HU-005 · HU-006 · HU-007 |
| Épicas de BKL-G1 | EPI-03 |
| Requisitos de usuario | UR-04 · UR-46 · UR-48 · UR-49 |
| Requisitos funcionales | RF-08-2 · RF-14 · RF-14-1 · RF-14-2 · RF-14-3 · RF-14-4 · RF-42 · RF-42-1 · RF-42-2 · RF-45-1 |
| Requisitos no funcionales | RNF-08 · RNF-09 · RNF-13 · RNF-15 |
| Casos de uso | CU-17 Gestionar usuarios de la plataforma · CU-19 Configurar los parámetros (CU-19.1 puntos por acción, CU-19.2 versión de los términos) · CU-20 Consultar la bitácora (CU-20.1 filtrar) · CU-15 Consultar indicadores |
| Diagram_ID de comportamiento | 71 Sequence; 72 Activity; CU-15 (tablero) y CU-20 (bitácora) tienen vistas Use Case 18 y 29, sin pareja de comportamiento propia |
| Modelo UML revisado: casos de uso y clases | [SUMA-Diagramas_Vistas.eapx](../../../entregables/SUMA-Diagramas_Vistas.eapx) |
| Registro general | [Matriz completa de las 61 historias](../../TRAZABILIDAD.md) |

La construcción adelantada no cambia el sprint planificado. Los CA conservan sus identificadores y se interpretan junto con la ruta de esta especificación. Las pruebas y tareas conservan su evidencia; esta actualización documental no acredita verificaciones nuevas.
<!-- /TRAZABILIDAD-VIGENTE -->
