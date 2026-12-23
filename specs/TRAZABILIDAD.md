# Matriz de trazabilidad de las especificaciones de SUMA

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](validacion-automatica.md).

Revisión 18 de diciembre de 2026. Fuente de planificación: `entregables/Backlog_del_producto (3).xlsx`, hoja BKL-G1. Fuente de requisitos: `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`. Modelo: `entregables/SUMA-Diagramas_Actualizados_2026-12-18.eapx`. Las rutas anteriores son relativas a la raíz del proyecto.

HU-055 se conserva como duplicada de HU-023; el perfil se planifica en Sprint 3 y EPI-06. HU-052, HU-056 y HU-057 pasaron al Sprint 3 el 2026-11-29 porque ya están construidas (EPI-15 y EPI-20). Los cuatro IDs nuevos corresponden a HU-058 (favoritos/meta), HU-059 (búsqueda), HU-060 (ajuste) y HU-061 (encuestas). «Usuario General» es una categoría que agrupa usuarios; las reglas de acceso de cada función se documentan por capacidad y propiedad.

Las HU del Sprint 1 y 2 usan los RF y UR delimitados en sus especificaciones y en la revisión de trazabilidad. Para historias posteriores sin spec propia, la relación procede de la matriz UR del Excel y expresa contribución al RF padre, sin acreditar cada subrequisito ni su implementación. Los CU reproducen las etiquetas guardadas en EA; las historias transversales de interfaz no requieren un CU independiente.

## Las historias del backlog (HU-001 a HU-076)

| Historia | Épica | Sprint | UR | RF asociados | CU etiquetados en EA | Especificación o planificación |
| --- | --- | --- | --- | --- | --- | --- |
| HU-001 | EPI-01 | 1 | UR-04 | RF-08, RF-08-1, RF-08-2, RF-08-5 | CU-16, CU-17 | [sprint-1/01-roles-y-permisos](sprint-1/01-roles-y-permisos/especificacion.md); [sprint-2/08-correo-transaccional](sprint-2/08-correo-transaccional/especificacion.md) |
| HU-002 | EPI-01 | 1 | UR-04 | RF-08-3, RF-08-4 | CU-16, CU-02.4 | [sprint-1/01-roles-y-permisos](sprint-1/01-roles-y-permisos/especificacion.md) |
| HU-003 | EPI-02 | 1 | UR-03 | RF-04, RF-04-1, RF-04-2, RF-04-3, RF-04-4 | CU-02, CU-02.1, CU-02.2, CU-02.6 | [sprint-1/02-sesion-y-acceso](sprint-1/02-sesion-y-acceso/especificacion.md); [sprint-2/08-correo-transaccional](sprint-2/08-correo-transaccional/especificacion.md) |
| HU-004 | EPI-02 | 2 | UR-05 | RF-07, RF-07-1, RF-07-2 | CU-02.3, CU-02.5 | [sprint-2/01-recuperacion-de-acceso](sprint-2/01-recuperacion-de-acceso/especificacion.md); [sprint-2/08-correo-transaccional](sprint-2/08-correo-transaccional/especificacion.md) |
| HU-005 | EPI-03 | 2 | UR-04, UR-49 | RF-45-1, RF-08-3, RF-08-4 | CU-15 | [sprint-2/02-administracion](sprint-2/02-administracion/especificacion.md) |
| HU-006 | EPI-03 | 2 | UR-46 | RF-14, RF-14-1, RF-14-2, RF-14-3, RF-14-4 | CU-19 | [sprint-2/02-administracion](sprint-2/02-administracion/especificacion.md) |
| HU-007 | EPI-03 | 2 | UR-48 | RF-42, RF-42-1, RF-42-2 | CU-20.1, CU-20 | [sprint-2/02-administracion](sprint-2/02-administracion/especificacion.md) |
| HU-008 | EPI-04 | 2 | UR-04, UR-53 | RF-49-4, RF-08-3, RF-08-4 | CU-02.4 | [sprint-2/03-interfaz](sprint-2/03-interfaz/especificacion.md) |
| HU-009 | EPI-04 | 2 | UR-53 | RF-49, RF-49-3 | Transversal de interfaz | [sprint-2/03-interfaz](sprint-2/03-interfaz/especificacion.md) |
| HU-010 | EPI-04 | 2 | UR-53 | RF-49-1, RF-49-2 | Transversal de interfaz | [sprint-2/03-interfaz](sprint-2/03-interfaz/especificacion.md) |
| HU-011 | EPI-05 | 2 | UR-54, UR-13 | RF-11, RF-11-5, RF-11-6 | CU-06.5, CU-06.6 | [sprint-2/04-referidos](sprint-2/04-referidos/especificacion.md) |
| HU-012 | EPI-05 | 2 | UR-16, UR-17 | RF-11-3, RF-11-4 | CU-06, CU-06.1, CU-06.6 | [sprint-2/04-referidos](sprint-2/04-referidos/especificacion.md) |
| HU-013 | EPI-06 | 2 | UR-01, UR-13, UR-14, UR-52 | RF-01, RF-01-1, RF-01-2, RF-01-3, RF-01-4, RF-01-5, RF-01-6, RF-47-1, RF-47-2, RF-08-2 | CU-01, CU-01.1, CU-01.4 | [sprint-2/05-registro-y-confirmacion](sprint-2/05-registro-y-confirmacion/especificacion.md) |
| HU-014 | EPI-06 | 2 | UR-02 | RF-02, RF-02-1, RF-02-2, RF-02-3 | CU-01.2 | [sprint-2/05-registro-y-confirmacion](sprint-2/05-registro-y-confirmacion/especificacion.md); [sprint-2/08-correo-transaccional](sprint-2/08-correo-transaccional/especificacion.md) |
| HU-015 | EPI-06 | 2 | UR-07, UR-09, UR-14 | RF-05-1, RF-05-2, RF-05-5, RF-05-6, RF-06, RF-06-1, RF-06-2, RF-06-3, RF-50, RF-50-3 | CU-04, CU-04.1, CU-04.2, CU-05.4 | [sprint-2/06-cuenta-cooperativa](sprint-2/06-cuenta-cooperativa/especificacion.md) |
| HU-016 | EPI-08 | 2 | UR-08, UR-44 | RF-05-3, RF-05-4, RF-50, RF-39, RF-39-1, RF-39-2, RF-42 | CU-18 | [sprint-2/06-cuenta-cooperativa](sprint-2/06-cuenta-cooperativa/especificacion.md) |
| HU-017 | EPI-07 | 3 | UR-09, UR-10, UR-11 | RF-06, RF-09 | CU-05, CU-05.1, CU-05.2, CU-05.4, CU-18.1 | [sprint-3/01-invitacion](sprint-3/01-invitacion/especificacion.md) |
| HU-018 | EPI-07 | 3 | UR-12 | RF-10, RF-48 | CU-05, CU-05.3 | [sprint-3/01-invitacion](sprint-3/01-invitacion/especificacion.md) |
| HU-019 | EPI-07 | 3 | UR-13 | RF-01, RF-11 | CU-01, CU-01.3 | [sprint-3/01-invitacion](sprint-3/01-invitacion/especificacion.md) |
| HU-020 | EPI-07 | 3 | UR-15, UR-44 | RF-11, RF-39, RF-37, RF-38, RF-40 | CU-06, CU-36 | [sprint-3/02-seguimiento-y-puntos](sprint-3/02-seguimiento-y-puntos/especificacion.md) |
| HU-021 | EPI-08 | 3 | UR-16, UR-19 | RF-11, RF-50, RF-12 | CU-06.2, CU-06.4 | [sprint-3/02-seguimiento-y-puntos](sprint-3/02-seguimiento-y-puntos/especificacion.md) |
| HU-022 | EPI-10 | 3 | UR-24, UR-44 | RF-12, RF-20, RF-22, RF-25, RF-38, RF-48, RF-37, RF-39, RF-40 | CU-36, CU-06.4 | [sprint-3/02-seguimiento-y-puntos](sprint-3/02-seguimiento-y-puntos/especificacion.md) |
| HU-023 | EPI-06 | 3 | UR-06 | RF-03 | CU-03, CU-03.1, CU-03.3, CU-03.4 | [sprint-2/08-correo-transaccional](sprint-2/08-correo-transaccional/especificacion.md); [sprint-3/03-configuracion-perfil](sprint-3/03-configuracion-perfil/especificacion.md) |
| HU-024 | EPI-08 | 3 | UR-18 | RF-11 | CU-06.3 | [Spec](sprint-3/04-lista-comercial/especificacion.md) |
| HU-025 | EPI-09 | 3 | UR-20, UR-21, UR-22 | RF-13 | CU-07, CU-07.1, CU-07.2 | [Spec](sprint-3/05-campanias/especificacion.md) |
| HU-026 | EPI-09 | 3 | UR-23, UR-44 | RF-13, RF-37, RF-38, RF-39, RF-40 | CU-36, CU-21 | [Spec](sprint-3/05-campanias/especificacion.md) |
| HU-027 | EPI-09 | 3 | UR-21 | RF-13 | Véase relación por caso padre | [Spec](sprint-3/05-campanias/especificacion.md) |
| HU-028 | EPI-10 | 3 | UR-24 | RF-12, RF-20, RF-22, RF-25, RF-38, RF-48 | CU-08, CU-08.1 | [Spec](sprint-3/06-puntos/especificacion.md) |
| HU-029 | EPI-10 | 3 | UR-46 | RF-14 | CU-19.1 | [Spec](sprint-3/06-puntos/especificacion.md) |
| HU-030 | EPI-10 | 4 | UR-25 | RF-16, RF-16-4 | Véase relación por caso padre | [sprint-4/01-niveles-y-ranking](sprint-4/01-niveles-y-ranking/especificacion.md) |
| HU-031 | EPI-10 | 4 | UR-25 | RF-16, RF-16-1 a RF-16-3, RF-48 | CU-08, CU-08.2 | [sprint-4/01-niveles-y-ranking](sprint-4/01-niveles-y-ranking/especificacion.md) |
| HU-032 | EPI-10 | 4 | UR-24, UR-25 | RF-48, RF-48-1 a RF-48-3 | Véase relación por caso padre | [sprint-4/09-inicio-socio](sprint-4/09-inicio-socio/especificacion.md) |
| HU-033 | EPI-10 | 4 | UR-26 | RF-17, RF-17-2, RF-17-3 | CU-08 | [sprint-4/03-insignias](sprint-4/03-insignias/especificacion.md) |
| HU-034 | EPI-10 | 4 | UR-26 | RF-17-1, RF-17-4 | Véase relación por caso padre | [sprint-4/03-insignias](sprint-4/03-insignias/especificacion.md) |
| HU-035 | EPI-11 | 4 | UR-27 | RF-18-1, RF-18-2, RF-18-5 | CU-22 | [sprint-4/04-retos](sprint-4/04-retos/especificacion.md) |
| HU-036 | EPI-11 | 4 | UR-27, UR-44 | RF-18-3, RF-18-4, RF-40-2 | CU-23 | [sprint-4/04-retos](sprint-4/04-retos/especificacion.md) |
| HU-037 | EPI-11 | 4 | UR-28 | RF-19, RF-19-1 a RF-19-4 | CU-24 | [sprint-4/05-trivia](sprint-4/05-trivia/especificacion.md) |
| HU-038 | EPI-11 | 4 | UR-24, UR-29 | RF-20, RF-20-1 a RF-20-4 | CU-09, CU-09.1, CU-09.2 | [sprint-4/05-trivia](sprint-4/05-trivia/especificacion.md) |
| HU-039 | EPI-12 | 4 | UR-30 | RF-21, RF-21-1 a RF-21-4 | CU-25 | [sprint-4/06-capacitaciones](sprint-4/06-capacitaciones/especificacion.md) |
| HU-040 | EPI-12 | 4 | UR-24, UR-31 | RF-22, RF-22-1 a RF-22-4 | CU-10, CU-10.1, CU-10.2 | [sprint-4/06-capacitaciones](sprint-4/06-capacitaciones/especificacion.md) |
| HU-041 | EPI-12 | 4 | UR-32 | RF-23, RF-23-1 a RF-23-5, RF-57 | CU-26 | [sprint-4/07-talleres](sprint-4/07-talleres/especificacion.md) |
| HU-042 | EPI-12 | 4 | UR-33, UR-44 | RF-24, RF-24-1 a RF-24-3, RF-40-1 | CU-11, CU-11.1, CU-11.2 | [sprint-4/07-talleres](sprint-4/07-talleres/especificacion.md) |
| HU-043 | EPI-12 | 4 | UR-24, UR-34 | RF-25, RF-25-1 a RF-25-3 | CU-27 | [sprint-4/07-talleres](sprint-4/07-talleres/especificacion.md) |
| HU-044 | EPI-13 | 5 | UR-39 | RF-32 | CU-32 | [Spec](sprint-5/01-recompensas/especificacion.md) |
| HU-045 | EPI-13 | 5 | UR-40 | RF-33 | CU-12, CU-12.1, CU-12.2, CU-12.3 | [Spec](sprint-5/01-recompensas/especificacion.md) |
| HU-046 | EPI-13 | 5 | UR-41 | RF-33 | CU-33 | [Spec](sprint-5/01-recompensas/especificacion.md) |
| HU-047 | EPI-14 | 5 | UR-35 | RF-26, RF-27, RF-28 | CU-13, CU-13.4 | [Spec](sprint-5/02-comunidad/especificacion.md) |
| HU-048 | EPI-14 | 5 | UR-35 | RF-26, RF-27, RF-28 | CU-13.1, CU-13.2 | [Spec](sprint-5/02-comunidad/especificacion.md) |
| HU-049 | EPI-14 | 5 | UR-36 | RF-26, RF-29 | CU-28 | [Spec](sprint-5/02-comunidad/especificacion.md) |
| HU-050 | EPI-14 | 5 | UR-37 | RF-30 | CU-13.3, CU-29 | [Spec](sprint-5/02-comunidad/especificacion.md) |
| HU-051 | EPI-15 | 5 | UR-38 | RF-31, RF-31-1, RF-31-3, RF-31-4 | CU-30, CU-30.1 a CU-30.4 | [Spec](sprint-5/03-bienestar/especificacion.md) |
| HU-052 | EPI-15 | 3 | UR-51 | RF-46 | CU-03.2 (misma funcionalidad que HU-056) | [sprint-3/07-privacidad-y-acuerdos](sprint-3/07-privacidad-y-acuerdos/especificacion.md) |
| HU-053 | EPI-15 | 5 | UR-45 | RF-41 | CU-14, CU-14.1, CU-14.2 | [Backlog](backlog.md) |
| HU-054 | EPI-16 | 5 | UR-49 | RF-43 (pendiente), RF-45 | CU-15, CU-15.1, CU-15.2 | [Spec](sprint-5/06-reportes/especificacion.md) |
| HU-055 | EPI-20 | 3 (duplicada de HU-023) | UR-06 | RF-03 | CU-03 (histórico; véase HU-023) | [sprint-3/03-configuracion-perfil](sprint-3/03-configuracion-perfil/especificacion.md) |
| HU-056 | EPI-20 | 3 | UR-51 | RF-46 | CU-03.2 | [sprint-3/07-privacidad-y-acuerdos](sprint-3/07-privacidad-y-acuerdos/especificacion.md) |
| HU-057 | EPI-20 | 3 | UR-52 | RF-47 | CU-19.2 | [sprint-3/07-privacidad-y-acuerdos](sprint-3/07-privacidad-y-acuerdos/especificacion.md) |
| HU-058 | EPI-13 | 5 | UR-42 | RF-34, RF-35 | CU-34 | [Spec](sprint-5/01-recompensas/especificacion.md) |
| HU-059 | EPI-15 | 5 | UR-43 | RF-36 | CU-35 | [Backlog](backlog.md) |
| HU-060 | EPI-10 | 4 | UR-47 | RF-15, RF-15-1 a RF-15-3 | CU-37 | [sprint-4/02-ajuste-de-puntos](sprint-4/02-ajuste-de-puntos/especificacion.md) |
| HU-061 | EPI-12 | 4 | UR-50 | RF-44, RF-44-1, RF-44-2 | CU-38 | [sprint-4/08-encuestas](sprint-4/08-encuestas/especificacion.md) |
| HU-062 | EPI-08 | 5 | UR-07, UR-08, UR-16 | RF-50, RF-50-1 | CU-18, CU-06.2 | [Backlog](backlog.md) · bloqueada hasta recibir la estructura de la base de la Cooperativa |
| HU-063 | EPI-03 | 5 | — | RNF-01, RNF-02, RNF-08, RNF-10, RNF-14, RNF-15, RNF-17, RNF-19, RNF-21 | — | [Backlog](backlog.md) |
| HU-064 | EPI-10 | 4 | UR-24, UR-55 | RF-51, RF-51-1 a RF-51-4, RF-16-1 | CU-39, CU-08.1 | [sprint-4/00-temporadas-y-puntos](sprint-4/00-temporadas-y-puntos/especificacion.md) |
| HU-065 | EPI-21 | 4 | UR-56 | RF-52, RF-52-1 a RF-52-4 | CU-40, CU-40.1, CU-40.2 | [sprint-4/10-asesor-comercial](sprint-4/10-asesor-comercial/especificacion.md) |
| HU-066 | EPI-21 | 4 | UR-56 | RF-53, RF-53-1 a RF-53-3 | CU-41, CU-41.1, CU-41.2 | [sprint-4/10-asesor-comercial](sprint-4/10-asesor-comercial/especificacion.md) |
| HU-067 | EPI-13 | 4 | UR-57 | RF-54, RF-54-1 a RF-54-4 | CU-42 | [sprint-4/11-marcas-aliadas](sprint-4/11-marcas-aliadas/especificacion.md) |
| HU-068 | EPI-13 | 5 | UR-60 | RF-58, RF-58-1 a RF-58-3 | CU-45, CU-45.1 | [Backlog](backlog.md) |
| HU-069 | EPI-21 | 5 | UR-61 | RF-59, RF-59-1 a RF-59-3 | CU-46, CU-46.1 | [Backlog](backlog.md) |
| HU-070 | EPI-12 | 4 | UR-58 | RF-57, RF-57-1 a RF-57-5 · RNF-27, RNF-28 | CU-43, CU-43.1, CU-43.2 | [sprint-4/13-generacion-asistida-ia](sprint-4/13-generacion-asistida-ia/especificacion.md) |
| HU-071 | EPI-20 | 5 | UR-52 | RF-47-5 | CU-19.2 | [Backlog](backlog.md) |
| HU-072 | EPI-11 | 4 | UR-24, UR-29 | RF-55, RF-55-1 a RF-55-5, RF-17-1 | CU-09, CU-09.3 | [sprint-4/12-juegos-interactivos](sprint-4/12-juegos-interactivos/especificacion.md) |
| HU-073 | EPI-11 | 4 | UR-59 | RF-56, RF-56-1 a RF-56-5 | CU-44, CU-44.1, CU-44.2 | [sprint-4/12-juegos-interactivos](sprint-4/12-juegos-interactivos/especificacion.md) |
| HU-074 | EPI-06 | 5 (construida en 3) | UR-62 | RF-60, RF-60-1 a RF-60-5 · RNF-29 | CU-47, CU-47.1, CU-47.2 | [Spec](sprint-5/13-agencias/especificacion.md) · código en `frontend/src/app/shared/agencias/` |
| HU-075 | EPI-15 | 5 | UR-38, UR-56 | RF-31-2, RF-31-4 a RF-31-7, RF-52, RF-53 | CU-31, CU-31.1 a CU-31.5 | [Spec](sprint-5/03-bienestar/especificacion.md) |
| HU-076 | EPI-04 | 5 | UR-63 | RF-61, RF-61-1 a RF-61-4 · RNF-15 | Transversal de interfaz | [Backlog](backlog.md) |

## Uso del modelo UML

El modelo `SUMA-Diagramas_Actualizados_2026-12-18.eapx` contiene 382 diagramas:

| Tipo | Cantidad | Qué muestra | Dónde está en el modelo |
| ---- | -------- | ----------- | ----------------------- |
| Casos de uso | 150 | CU-01 a CU-47 y los 60 RF con sus 227 subrequisitos | Vista de Escenarios |
| Secuencia | 146 | Una por operación de cada RF | Vista de Procesos |
| Actividad | 60 | Una por RF principal | Vista de Procesos |
| Clases | 15 | 92 clases, interfaces y tablas, con su estado real en el código | Vista Lógica |
| Componentes | 9 | Arquitectura hexagonal: visión general, contratos y los 7 módulos | Vista de Despliegue |
| Despliegue | 1 | Las tres capas físicas | Vista Física |
| Contexto | 1 | SUMA y los sistemas externos | Vista de Escenarios |

Los componentes y las clases se leyeron de `backend/src`. Lo planificado (cupones, beneficios financieros, Salud y bienestar) está marcado como propuesta. La revisión de posiciones y la exportación de imágenes se harán una sola vez, al cerrar el proyecto.

## Convenciones de evidencia

Las pruebas que conservan el nombre histórico HU-055/HU-056 son localizadores del código existente; la parte RF-03 se asigna a HU-023/S3 y la parte RF-46 a HU-052 y HU-056/S3. Los resultados fechados se mantienen como históricos. Los requisitos de sprints posteriores no se califican como incumplidos por estar planificados.
