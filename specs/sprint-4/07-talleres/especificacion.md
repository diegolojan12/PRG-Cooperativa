# Especificación · Talleres, inscripción y asistencia

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-041 · HU-042 · HU-043 |
| Épicas | EPI-12 |
| Casos de uso | CU-26 · CU-11 · CU-27 |
| Requisitos | UR-32, UR-33, UR-34 · RF-23, RF-23-1 a RF-23-5 · RF-57 · RF-24, RF-24-1 a RF-24-3 · RF-25, RF-25-1 a RF-25-3 · RF-40-1 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Los talleres presenciales (por ejemplo, «Criterios de economía circular» o «Charla de ahorro» en una agencia) tienen cupos, inscripción, recordatorio y asistencia con puntos.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Gestor de contenidos | Publica, edita o cancela talleres y marca asistencia |
| Socio | Se inscribe, anula y recibe recordatorio |

## 3. Historias de usuario

- **HU-041** — Como *Gestor de contenidos*, quiero publicar, editar o cancelar talleres para ofrecer talleres a los socios.
- **HU-042** — Como *Socio / Cliente*, quiero inscribirme en un taller y recibir un recordatorio para organizar mi tiempo para asistir.
- **HU-043** — Como *Gestor de contenidos*, quiero registrar la asistencia a un taller para otorgar puntos a quienes participaron.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-23-1 | la fecha es pasada o los cupos son 0 | se publica | se rechaza |
| CA-02 | RF-23-2 | hay talleres activos | el socio abre Talleres | los ve agrupados por mes |
| CA-03 | RF-23-3 | hay 5 inscritos | el gestor baja los cupos a 4 | se rechaza |
| CA-04 | RF-23-4 | el gestor cancela | se guarda | el taller queda Cancelado, se liberan todas las inscripciones y se avisa a los inscritos |
| CA-05 | RF-24-1 | hay cupos | el socio se inscribe | queda inscrito en máximo 3 pasos y se resta 1 cupo |
| CA-06 | RF-24-2 | el socio ya está inscrito | intenta otra vez | se rechaza |
| CA-07 | RF-24-3 | faltan más de 24 h | el socio anula | se devuelve 1 cupo; con menos de 24 h no puede anular |
| CA-08 | RF-40-1 | faltan entre 24 y 25 h | corre la verificación horaria | cada inscrito recibe 1 recordatorio |
| CA-09 | RF-25-1 · RF-25-3 | el gestor marca asistencia | está entre la hora de inicio y 48 h después | solo acepta Asistió o No asistió |
| CA-10 | RF-25-2 | un inscrito queda como Asistió | se guarda | recibe los puntos de asistencia una sola vez |
| CA-11 | RF-23-5 | el gestor escribe el título de un taller | pulsa «Redactar» | recibe un borrador con IA de la descripción y la agenda, que puede editar antes de publicar |

## 5. Reglas de negocio

1. Modalidad presencial (agencia de la lista oficial) o en línea con enlace; el enlace solo lo ven los inscritos. El taller lleva agenda y facilitador.
2. La descripción y la agenda pueden proponerse con IA y el gestor las edita antes de guardar ([13](../13-generacion-asistida-ia/especificacion.md)).
3. Puntos por asistencia: `Configuracion.puntosTaller`.

## 6. Fuera de alcance

- Nada adicional.

## 7. Requisitos no funcionales aplicables

- RNF-01

## 8. Preguntas abiertas

Ninguna.

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |
| 2026-12-07 | Se anota RF-23-5 (borrador del taller con IA) y CA-11, ya construido con HU-070 | Equipo SUMA |
| 2026-12-07 | Corrección de CA-02: el socio ve los talleres agrupados por mes (hora de Ecuador) | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
