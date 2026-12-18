# Sprint 4 · Niveles, retos, aprendizaje y campañas de premios

> Implementado y verificado el 2026-12-07 (`backend/test/sprint4.test.mjs` y `sprint5.test.mjs`). Quedan pendientes la aceptación del PO en la demostración con la Cooperativa y las decisiones abiertas de cada spec.

| Campo | Valor |
| ----- | ----- |
| Estado | Implementado (2026-12-07): HU-030 a HU-043, HU-060, HU-061, HU-064 a HU-067, HU-070, HU-072 y HU-073. Pendientes: aceptación del PO, almacenamiento definitivo de videos, proveedor de IA para producción y uso de logos de marcas sin convenio |
| Semana | 15 |
| Historias | **HU-030 a HU-043, HU-060 y HU-061** (BKL-G1), **HU-064 a HU-067** y **HU-070** (reunión con la Cooperativa del 2026-12-05) y **HU-072 y HU-073** (juegos interactivos) |
| Objetivo | Que el socio gane puntos por aprender, jugar, cumplir retos y asistir a talleres; que vea su nivel; que pida contacto con un asesor; y que la portada muestre las marcas aliadas. Los premios se ordenan por campañas de 3 meses con reinicio de puntos y el gestor prepara contenidos con ayuda de IA |

## Funcionalidades

| # | Funcionalidad | HU | Casos de uso | Spec | Plan | Tareas | Estado |
| -- | ------------- | -- | ------------ | ---- | ---- | ------ | ------ |
| 00 | Campañas de premios (temporadas) y motor de puntos | HU-064 | CU-39 · CU-08 · CU-08.1 | [spec](00-temporadas-y-puntos/especificacion.md) | [plan](00-temporadas-y-puntos/plan.md) | [tareas](00-temporadas-y-puntos/tareas.md) | Implementada y verificada |
| 01 | Niveles y ranking | HU-030, HU-031 | CU-08 · CU-08.2 | [spec](01-niveles-y-ranking/especificacion.md) | [plan](01-niveles-y-ranking/plan.md) | [tareas](01-niveles-y-ranking/tareas.md) | Implementada y verificada |
| 02 | Ajuste manual de puntos | HU-060 | CU-37 | [spec](02-ajuste-de-puntos/especificacion.md) | [plan](02-ajuste-de-puntos/plan.md) | [tareas](02-ajuste-de-puntos/tareas.md) | Implementada y verificada |
| 03 | Insignias | HU-033, HU-034 | CU-08 | [spec](03-insignias/especificacion.md) | [plan](03-insignias/plan.md) | [tareas](03-insignias/tareas.md) | Implementada y verificada |
| 04 | Retos | HU-035, HU-036 | CU-22 · CU-23 | [spec](04-retos/especificacion.md) | [plan](04-retos/plan.md) | [tareas](04-retos/tareas.md) | Implementada y verificada |
| 05 | Trivia de educación financiera | HU-037, HU-038 | CU-24 · CU-09 | [spec](05-trivia/especificacion.md) | [plan](05-trivia/plan.md) | [tareas](05-trivia/tareas.md) | Implementada y verificada |
| 06 | Capacitaciones, evaluación y certificado | HU-039, HU-040 | CU-25 · CU-10 | [spec](06-capacitaciones/especificacion.md) | [plan](06-capacitaciones/plan.md) | [tareas](06-capacitaciones/tareas.md) | Implementada y verificada · almacenamiento de videos por decidir |
| 07 | Talleres, inscripción y asistencia | HU-041, HU-042, HU-043 | CU-26 · CU-11 · CU-27 | [spec](07-talleres/especificacion.md) | [plan](07-talleres/plan.md) | [tareas](07-talleres/tareas.md) | Implementada y verificada |
| 08 | Encuestas de satisfacción | HU-061 | CU-38 | [spec](08-encuestas/especificacion.md) | [plan](08-encuestas/plan.md) | [tareas](08-encuestas/tareas.md) | Implementada y verificada |
| 09 | Pantalla de inicio del socio | HU-032 | CU-08 | [spec](09-inicio-socio/especificacion.md) | [plan](09-inicio-socio/plan.md) | [tareas](09-inicio-socio/tareas.md) | Implementada y verificada · P-01 propuesta al PO |
| 10 | Productos de la Cooperativa y asesor comercial | HU-065, HU-066 | CU-40 · CU-41 | [spec](10-asesor-comercial/especificacion.md) | [plan](10-asesor-comercial/plan.md) | [tareas](10-asesor-comercial/tareas.md) | Implementada y verificada |
| 11 | Marcas aliadas en la página de inicio | HU-067 | CU-42 | [spec](11-marcas-aliadas/especificacion.md) | [plan](11-marcas-aliadas/plan.md) | [tareas](11-marcas-aliadas/tareas.md) | Implementada y verificada · uso de logos por confirmar |
| 12 | Juegos interactivos (Clasifica, Parejas y Simulador del mes) | HU-072, HU-073 | CU-09 · CU-09.3 · CU-44 | [spec](12-juegos-interactivos/especificacion.md) | [plan](12-juegos-interactivos/plan.md) | [tareas](12-juegos-interactivos/tareas.md) | Implementada y verificada |
| 13 | Generación asistida con IA (adelantada del Sprint 5) | HU-070 | CU-43 | [spec](13-generacion-asistida-ia/especificacion.md) | [plan](13-generacion-asistida-ia/plan.md) | [tareas](13-generacion-asistida-ia/tareas.md) | Implementada y verificada · proveedor de producción por decidir |

## Matriz de trazabilidad (actualizada el 2026-12-07)

| HU | Épica | UR | RF / RNF | Caso de uso | Prueba (`backend/test/sprint4.test.mjs` salvo indicación) |
| -- | ----- | -- | -------- | ----------- | -------------------------------------------------------- |
| HU-030 Definir niveles | EPI-10 | UR-25 | RF-16-4 | CU-08.2 | `HU-030 / RF-16-4…` |
| HU-031 Nivel y ranking | EPI-10 | UR-25 | RF-16, RF-16-1 a RF-16-3, RF-46-3 · RNF-01 | CU-08, CU-08.2 | `HU-031 / RF-16-1 a RF-16-3…` |
| HU-032 Inicio del socio | EPI-10 | UR-24, UR-25 | RF-48-1 a RF-48-3 | CU-08 | `HU-032 / RF-48-1 y RF-48-2…` · `e2e/smoke.cjs` |
| HU-033 Obtener insignias | EPI-10 | UR-26 | RF-17, RF-17-2, RF-17-3 · RNF-15 | CU-08 | `HU-033 / HU-034 / RF-17-1 a RF-17-4…` |
| HU-034 Gestionar insignias | EPI-10 | UR-26 | RF-17-1, RF-17-4 | CU-08 | `HU-033 / HU-034 / RF-17-1 a RF-17-4…` · `HU-034 / RF-17-4…` |
| HU-035 Gestionar retos | EPI-11 | UR-27 | RF-18-1, RF-18-2, RF-18-5 | CU-22 | `HU-035 / HU-036 / RF-18-1 a RF-18-5…` |
| HU-036 Avance de retos | EPI-11 | UR-27, UR-44 | RF-18-3, RF-18-4, RF-40-2 | CU-23 | `HU-035 / HU-036 / RF-18-1 a RF-18-5…` |
| HU-037 Banco de preguntas | EPI-11 | UR-28 | RF-19-1 a RF-19-4 | CU-24 | `HU-037 / RF-19-1 a RF-19-4…` |
| HU-038 Partidas de trivia | EPI-11 | UR-24, UR-29 | RF-20-1 a RF-20-4 · RNF-15 | CU-09 | `HU-038 / RF-20-1 a RF-20-4…` |
| HU-039 Publicar capacitaciones | EPI-12 | UR-30 | RF-21-1 a RF-21-4 | CU-25 | `HU-039 / RF-21-1 a RF-21-4…` · `HU-039: el contenido de partida…` |
| HU-040 Evaluación y certificado | EPI-12 | UR-24, UR-31 | RF-22-1 a RF-22-4 · RNF-15 | CU-10 | `HU-040 / RF-22-1 a RF-22-4…` |
| HU-041 Gestionar talleres | EPI-12 | UR-32 | RF-23-1 a RF-23-5 · RF-57 | CU-26 | `HU-041 a HU-043 / RF-23 a RF-25 / RF-40-1…` |
| HU-042 Inscripción y recordatorio | EPI-12 | UR-33, UR-44 | RF-24-1 a RF-24-3, RF-40-1 | CU-11 | `HU-041 a HU-043 / RF-23 a RF-25 / RF-40-1…` |
| HU-043 Asistencia | EPI-12 | UR-24, UR-34 | RF-25-1 a RF-25-3 · RNF-20 | CU-27 | `HU-041 a HU-043 / RF-23 a RF-25 / RF-40-1…` |
| HU-060 Ajuste de puntos | EPI-10 | UR-47 | RF-15-1 a RF-15-3, RF-42 · RNF-20 | CU-37 | `HU-060 / RF-15-1 a RF-15-3…` |
| HU-061 Encuestas | EPI-12 | UR-50 | RF-44, RF-44-1, RF-44-2 | CU-38 | `HU-061 / RF-44-1 / RF-44-2…` |
| HU-064 Campañas de premios | EPI-10 | UR-24, UR-55 | RF-51-1 a RF-51-4, RF-16-1 · RNF-20 | CU-39, CU-08.1 | `HU-064: campaña de premios, aviso de vencimiento y reinicio del saldo` |
| HU-065 Productos y contacto | EPI-21 | UR-56 | RF-52-1 a RF-52-4 · RNF-05 | CU-40, CU-40.1, CU-40.2 | `HU-065 / HU-066…` |
| HU-066 Bandeja del asesor | EPI-21 | UR-56 | RF-53-1 a RF-53-3, RF-37 | CU-41, CU-41.1, CU-41.2 | `HU-065 / HU-066…` |
| HU-067 Marcas aliadas | EPI-13 | UR-57 | RF-54-1 a RF-54-4 · RNF-15 | CU-42 | `HU-067: marcas aliadas públicas` |
| HU-070 Generación asistida con IA | EPI-12 | UR-58 | RF-57-1 a RF-57-5 · RNF-27, RNF-28 | CU-43, CU-43.1, CU-43.2 | `sprint5.test.mjs`: `HU-070 / RF-57…` (3 pruebas) y `HU-070 / HU-073 / RF-57: un borrador de IA…` |
| HU-072 Juegos interactivos | EPI-11 | UR-24, UR-29 | RF-55-1 a RF-55-5, RF-17-1 · RNF-12, RNF-15, RNF-20 | CU-09, CU-09.3 | `sprint5.test.mjs`: `HU-072 / RF-55…` |
| HU-073 Gestión de juegos | EPI-11 | UR-59 | RF-56-1 a RF-56-5 · RNF-25 | CU-44, CU-44.1, CU-44.2 | `sprint5.test.mjs`: `HU-073 / RF-56…` |

## Reparto de lo nuevo (reunión del 2026-12-05)

| Sprint 4 | Sprint 5 |
| -------- | -------- |
| HU-064 Campañas de premios y reinicio de puntos | HU-068 Cupones de convenios «desliza para usar» |
| HU-065 Productos para ti y pedir contacto | HU-069 Beneficios en ahorro e inversión aplicados por un asesor |
| HU-066 Bandeja del asesor comercial | HU-071 Términos de puntos, canjes y contacto comercial |
| HU-067 Marcas aliadas en la portada | HU-074 Agencias cercanas (construida en el Sprint 3, documentada en el Sprint 5) |
| HU-070 Generación asistida con IA (adelantada) | |

## Cambios respecto de lo planificado

| Requisito | Antes | Ahora | Motivo |
| --------- | ----- | ----- | ------ |
| RF-17-1 | 5 tipos de logro | 6 tipos: se suma «Juegos completados» | Llegada de los juegos interactivos (HU-072) |
| RF-21-2 | 1 material y 5 preguntas | Módulos con lección y evaluación, y prueba final de 5 preguntas calificables | Capacitaciones organizadas por módulos |
| RF-22-4 | 3 intentos cada 24 h | Intentos ilimitados, módulos en orden y respuestas solo al aprobar | La meta es aprender, no filtrar |
| HU-070 | Sprint 5 | Sprint 4, con capacitaciones solo desde un temario | Se adelantó; una capacitación no se genera a partir de otra |

## Base normativa

Las capacitaciones responden a la *Norma de Control sobre los Principios y Lineamientos de Educación Financiera* de la SEPS (Resolución SEPS-IGT-IGS-IGJ-INFMR-INGINT-2024-0172, agosto de 2024): las cooperativas de los segmentos 1 a 3 planifican, ejecutan y reportan cada año sus programas. SUMA deja la evidencia: inscritos, aprobados, puntajes y satisfacción.

## Decisiones abiertas con el Product Owner

| # | Decisión | Spec |
| - | -------- | ---- |
| 1 | Duración real de las campañas de premios (se asume 3 meses) | 00 · P-01 |
| 2 | Almacenamiento definitivo de videos | 06 · P-01 |
| 3 | Aviso de apertura en agencia en lugar de «Vincular mi cuenta» (RF-48-2) | 09 · P-01 |
| 4 | Uso de logos de marcas sin convenio firmado | 11 · P-01 |
| 5 | Puntos por juego para producción | 12 · P-01 |
| 6 | Proveedor y presupuesto de IA para producción | 13 · P-01 |

## Pendientes

1. Aceptación del PO de todas las historias en la demostración con la Cooperativa.
2. ~~Casos de uso para HU-065 a HU-067, HU-070 y HU-073~~ Asignados el 2026-12-18 (CU-39 a CU-44 y CU-09.3).
3. Prueba automática de insignias y retos de «Juegos completados» (12 · CA-10).
4. Mediciones de carga (RNF-01, RNF-02) y en dispositivos, que siguen en HU-063 del Sprint 5.

## Verificación del sprint (2026-12-07)

| Comando | Resultado |
| ------- | --------- |
| `cd backend && npm run test:sprint` | 85/85 pasan (incluye `sprint4.test.mjs` y `sprint5.test.mjs`) sobre PostgreSQL con esquema aislado |
| `cd backend && npm run test:correo` | 4/4 pasan |
| Revisión en el navegador a 390 px y 1280 px | Orden de tabulación, foco visible, contraste y sin desplazamiento horizontal |
| Generación real con IA (OpenRouter) | Capacitación completa, trivia, juego y taller generados y revisados |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
