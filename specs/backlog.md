# Backlog · HU todavía sin especificar

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](validacion-automatica.md).

Cuando se planifica un sprint, cada HU de su bloque pasa a `specs/sprint-N/NN-funcionalidad/` con su
`especificacion.md` en estado *Borrador*. Una HU no entra al sprint hasta que su spec esté *Aprobada*.

## Reparto por sprint (columna *Sprint* de `BKL-G1`, corregida la tabla el 2026-11-16)

| Sprint | Historias | Dónde están especificadas |
| ------ | --------- | ------------------------- |
| 1 | HU-001 a HU-003 | [`sprint-1/`](sprint-1/README.md) |
| 2 | HU-004 a HU-016 | [`sprint-2/`](sprint-2/README.md) |
| 3 | HU-017 a HU-029, HU-052, HU-056 y HU-057 | [`sprint-3/`](sprint-3/README.md) (construidas; HU-052, HU-056 y HU-057 en [privacidad y acuerdos](sprint-3/07-privacidad-y-acuerdos/especificacion.md)) |
| 4 | HU-030 a HU-043, HU-060, HU-061, HU-064 a HU-067, HU-070, HU-072 y HU-073 | [`sprint-4/`](sprint-4/README.md) (implementadas y verificadas el 2026-12-07) |
| 5 | HU-044 a HU-051, HU-053, HU-054, HU-058, HU-059, HU-062, HU-063, HU-068, HU-069, HU-071 y HU-074 a HU-076 | Abajo |

Reorganización del 2026-11-29: los Sprints 2 y 3 solo contienen historias ya construidas; lo pendiente pasó a los Sprints 4 y 5 (HU-052, HU-056 y HU-057 al Sprint 3; HU-058 a HU-063 a los Sprints 4 y 5).

## Sprint 3 · Perfil, campañas y puntos (especificadas el 2026-11-29)

| HU | Título | Agrupación sugerida |
| -- | ------ | ------------------- |
| HU-023 | Perfil y baja | Historia principal; HU-055 está vinculada como duplicada. [Spec](sprint-3/03-configuracion-perfil/especificacion.md) |
| HU-024 | Lista comercial | [04-lista-comercial](sprint-3/04-lista-comercial/especificacion.md) |
| HU-025 | Crear campañas | [05-campanias](sprint-3/05-campanias/especificacion.md) |
| HU-026 | Estado de campaña | [05-campanias](sprint-3/05-campanias/especificacion.md) |
| HU-027 | Campañas vigentes | [05-campanias](sprint-3/05-campanias/especificacion.md) |
| HU-028 | Saldo e historial | [06-puntos](sprint-3/06-puntos/especificacion.md) |
| HU-029 | Reglas de puntos | [06-puntos](sprint-3/06-puntos/especificacion.md) |

## Sprint 4 · Niveles, insignias, participación y aprendizaje (implementadas el 2026-12-07)

| HU | Título | Agrupación sugerida |
| -- | ------ | ------------------- |
| HU-030 | Niveles | [01-niveles-y-ranking](sprint-4/01-niveles-y-ranking/especificacion.md) |
| HU-031 | Nivel y ranking | [01-niveles-y-ranking](sprint-4/01-niveles-y-ranking/especificacion.md) |
| HU-032 | Inicio del socio | [09-inicio-socio](sprint-4/09-inicio-socio/especificacion.md) |
| HU-033 | Obtener insignias | [03-insignias](sprint-4/03-insignias/especificacion.md) |
| HU-034 | Gestionar insignias | [03-insignias](sprint-4/03-insignias/especificacion.md) |
| HU-035 | Crear y finalizar retos | [04-retos](sprint-4/04-retos/especificacion.md) |
| HU-036 | Participación y avance | [04-retos](sprint-4/04-retos/especificacion.md) |
| HU-037 | Banco de preguntas | [05-trivia](sprint-4/05-trivia/especificacion.md) |
| HU-038 | Partida de trivia | [05-trivia](sprint-4/05-trivia/especificacion.md) |
| HU-039 | Publicar capacitaciones | [06-capacitaciones](sprint-4/06-capacitaciones/especificacion.md) |
| HU-040 | Evaluación y certificado | [06-capacitaciones](sprint-4/06-capacitaciones/especificacion.md) |
| HU-041 | Gestionar talleres | [07-talleres](sprint-4/07-talleres/especificacion.md) |
| HU-042 | Inscripción | [07-talleres](sprint-4/07-talleres/especificacion.md) |
| HU-043 | Asistencia | [07-talleres](sprint-4/07-talleres/especificacion.md) |
| HU-060 | Ajuste manual de puntos | [02-ajuste-de-puntos](sprint-4/02-ajuste-de-puntos/especificacion.md) · UR-47 · RF-15 · CU-37 |
| HU-061 | Encuestas de satisfacción | [08-encuestas](sprint-4/08-encuestas/especificacion.md) · UR-50 · RF-44 · CU-38 |
| HU-064 | Campañas de premios y reinicio de puntos | [00-temporadas-y-puntos](sprint-4/00-temporadas-y-puntos/especificacion.md) · nueva (2026-12-05) |
| HU-065 | Productos para ti y pedir contacto | [10-asesor-comercial](sprint-4/10-asesor-comercial/especificacion.md) · nueva (2026-12-05) · EPI-21 |
| HU-066 | Bandeja del asesor comercial | [10-asesor-comercial](sprint-4/10-asesor-comercial/especificacion.md) · nueva (2026-12-05) · EPI-21 |
| HU-067 | Marcas aliadas en la portada | [11-marcas-aliadas](sprint-4/11-marcas-aliadas/especificacion.md) · nueva (2026-12-05) · UR-57 · RF-54 |
| HU-070 | Generación asistida con IA (adelantada del Sprint 5) | [13-generacion-asistida-ia](sprint-4/13-generacion-asistida-ia/especificacion.md) · UR-58 · RF-57 · RNF-27, RNF-28 |
| HU-072 | Juegos interactivos | [12-juegos-interactivos](sprint-4/12-juegos-interactivos/especificacion.md) · UR-29 · RF-55 |
| HU-073 | Gestión de juegos | [12-juegos-interactivos](sprint-4/12-juegos-interactivos/especificacion.md) · UR-59 · RF-56 |

## Sprint 5 · Recompensas, comunidad y reportes

| HU | Título | Agrupación sugerida |
| -- | ------ | ------------------- |
| HU-044 | Catálogo de premios | [01-recompensas](sprint-5/01-recompensas/especificacion.md) · implementada el 2026-12-15 |
| HU-045 | Canjear | [01-recompensas](sprint-5/01-recompensas/especificacion.md) · implementada el 2026-12-15 |
| HU-046 | Entrega | [01-recompensas](sprint-5/01-recompensas/especificacion.md) · implementada el 2026-12-15 |
| HU-047 | Muro | [02-comunidad](sprint-5/02-comunidad/especificacion.md) · implementada el 2026-12-15 |
| HU-048 | Comentarios y reacciones | [02-comunidad](sprint-5/02-comunidad/especificacion.md) · implementada el 2026-12-15 |
| HU-049 | Contenido oficial | [02-comunidad](sprint-5/02-comunidad/especificacion.md) · implementada el 2026-12-15 |
| HU-050 | Moderación | [02-comunidad](sprint-5/02-comunidad/especificacion.md) · implementada el 2026-12-15 |
| HU-051 | Publicar beneficios y artículos de salud | [03-bienestar](sprint-5/03-bienestar/especificacion.md) · especificada el 2026-12-18 · UR-38 · RF-31 · CU-30 |
| HU-075 | Consultar beneficios y pedir contacto | [03-bienestar](sprint-5/03-bienestar/especificacion.md) · nueva (2026-12-18) · UR-38 · RF-31-2, RF-31-4 a RF-31-7 · CU-31 |
| HU-053 | Soporte | 05-soporte |
| HU-054 | Indicadores y reportes | [06-reportes](sprint-5/06-reportes/especificacion.md) · tablero implementado el 2026-12-15; reporte de referidos (RF-43) y PDF pendientes |
| HU-058 | Favoritos y meta de canje | [01-recompensas](sprint-5/01-recompensas/especificacion.md) · implementada el 2026-12-15 · UR-42 · RF-34, RF-35 · CU-34 |
| HU-059 | Búsqueda global | 07-busqueda · UR-43 · RF-36 · CU-35 |
| HU-062 | Conectar la validación con la base institucional real | 08-integracion-institucional · RF-50, RF-50-1 · RNF-03, RNF-24 · depende de que la Cooperativa entregue la estructura de sus tablas |
| HU-063 | Verificaciones de rendimiento, accesibilidad y respaldo | 09-verificacion · RNF-01, RNF-02, RNF-08, RNF-10, RNF-14, RNF-15, RNF-17, RNF-19, RNF-21 |
| HU-068 | Cupones de convenios «desliza para usar» | 01-recompensas · nueva (2026-12-05) · UR-60 · RF-58 · CU-45 · un uso, vigencia, frente al cajero sin que el comercio use SUMA |
| HU-069 | Beneficios en ahorro e inversión | 10-beneficios-financieros · nueva (2026-12-05) · EPI-21 · UR-61 · RF-59 · CU-46 · los aplica un asesor, sujeto a evaluación |
| HU-071 | Términos de puntos, canjes y contacto comercial | 12-terminos · nueva (2026-12-05) · UR-52 · RF-47-5 · nueva versión de HU-057 · incluye el cuidado de la cédula y la fecha de nacimiento (ver abajo) |
| HU-074 | Agencias cercanas | [13-agencias](sprint-5/13-agencias/especificacion.md) · CU-47 · EPI-06 · UR-62 · RF-60 · RNF-29 · construida en el Sprint 3 (commits «Seguimiento del referido y agencias cercanas» y «Buscador agencias agregado»); en el Sprint 5 se documenta y se acepta |
| HU-076 | Tema claro y oscuro | 14-tema · nueva (2026-12-22) · EPI-04 · UR-63 · RF-61 · RNF-15 · transversal, sin CU |

HU-052, HU-056 y HU-057 pasaron al Sprint 3 porque ya están construidas y probadas; los textos oficiales de términos y privacidad siguen a cargo de la Cooperativa.

HU-055 se conserva como duplicada de HU-023, sin contar una entrega adicional.

## Ampliación de la reunión con la Cooperativa (2026-12-05)

HU-064 a HU-071 nacen de la reunión: premios por campañas de 3 meses con reinicio de puntos, convenios con marcas, asesor comercial y capacitaciones dentro de la plataforma. Se reparten entre el Sprint 4 y el Sprint 5; HU-070 se adelantó al Sprint 4. EPI-21 (*Productos de la Cooperativa*) es una épica nueva. Sus requisitos se asignaron el 2026-12-07: UR-55 a UR-61, RF-51 a RF-59, RF-47-5 y RNF-27, RNF-28.

## Agencias cercanas (2026-12-07)

La búsqueda de agencias se construyó en el Sprint 3 sin historia ni requisito propio. Se registra como HU-074 en el Sprint 5 (UR-62, RF-60, RNF-29) para especificarla, probarla y someterla a aceptación. La lista de 21 agencias sale de la banca virtual (2026-12-04) y del sitio web de la Cooperativa (2026-12-20).

## Salud y bienestar (2026-12-18)

HU-051 se amplía y se agrega HU-075 (EPI-15): beneficios de salud de la Cooperativa, convenios de salud, artículos y retos, y contacto con un asesor con el mismo flujo de los créditos (RF-52, RF-53). Las condiciones de cada beneficio las confirma la Cooperativa.

## Tema claro y oscuro (2026-12-22)

HU-076 (EPI-04): en Mi perfil se elige Claro, Oscuro o Como mi dispositivo; la elección se recuerda en ese dispositivo. No necesita un requisito no funcional nuevo: RNF-15 (WCAG 2.2 AA) cubre el contraste de los dos temas.

## Aviso de privacidad de HU-071 (2026-12-22)

Los campos de cédula y fecha de nacimiento dejaron de decir «Se guarda cifrada»: junto al campo queda para qué se piden y quién no las ve. La nueva versión del aviso de privacidad debe explicar para qué se usan, quién puede verlas, cuánto tiempo se conservan, cómo se pide corregirlas o eliminarlas y que se guardan cifradas (LOPDP, arts. 12 y 37).

## HU que antes estaban por planificar

HU-060 (ajuste manual de puntos · UR-47 · RF-15 · CU-37) y HU-061 (encuestas · UR-50 · RF-44 · CU-38) pasan al Sprint 4; HU-058 y HU-059 al Sprint 5 (2026-11-29).

## Pendientes heredados

| Origen | Pendiente | Destino propuesto |
| ------ | --------- | ----------------- |
| Auditoría G24 | ~~Respaldo diario y retención de 5 años~~ `npm run db:respaldo`; falta programarlo en el servidor | Hecho 2026-11-16 |
| Sesión · P-02 | ~~`AvisoPrivacidad` / `AceptacionTerminos` en el registro~~ | Hecho en `sprint-2/05-registro-y-confirmacion` (HU-013) |
| `sprint-1/01` · P-01 | Permisos por persona (`UsuarioPermiso`) | Solo si el PO lo pide (RF-08-1 propone permisos por rol) |
| `sprint-2/02` | Indicador de premios canjeados | Sprint 5 · 01-recompensas |
| `sprint-2/05` | RF-47-4: gestión del aviso | Hecho: HU-057 en Sprint 3; los textos oficiales los entrega la Cooperativa |
| `sprint-3/02` | ~~Puntos del referido distintos de los del socio (campañas, RF-13-3)~~ | Hecho 2026-11-29 en `sprint-3/05-campanias` |
| `sprint-3/01` | Pruebas de QR en dispositivo (RNF-19) y de compartir en 15 s (RNF-21) | Sprint 5 · HU-063 |
| `sprint-2/06` · `sprint-3/02` | Conexión con la base institucional real de la Cooperativa | Sprint 5 · HU-062 |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. HU-055 es duplicada de HU-023/S3; HU-052, HU-056 y HU-057 pasaron a S3 el 2026-11-29. Los registros históricos conservan su fecha y las verificaciones pendientes conservan su estado.
