# Especificación · Encuestas de satisfacción

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-061 |
| Épicas | EPI-12 |
| Casos de uso | CU-38 |
| Requisitos | UR-50 · RF-44, RF-44-1, RF-44-2 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Saber qué tan útiles fueron las capacitaciones y los talleres para mejorarlos (y reportarlo a la SEPS).

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Califica una actividad en la que participó |
| Gestor de contenidos | Ve el promedio por actividad |

## 3. Historias de usuario

- **HU-061** — Como *Socio / Cliente*, quiero calificar los talleres y capacitaciones en que participé para ayudar a mejorar las actividades.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-44-1 | el socio ya respondió la encuesta de una actividad | intenta otra vez | se rechaza |
| CA-02 | RF-44-2 | una respuesta no es un entero de 1 a 5 | se envía | se rechaza |
| CA-03 | HU-061 | el socio no participó (no aprobó la capacitación o no asistió al taller) | intenta responder | se rechaza |
| CA-04 | RF-44 | la respuesta es válida | se envía | se guarda en máximo 3 s |
| CA-05 | HU-061 | hay respuestas | el gestor abre la actividad | ve el promedio y el número de respuestas |

## 5. Reglas de negocio

1. 3 preguntas fijas de 1 a 5 estrellas (calidad, utilidad, recomendaría) y un comentario opcional de hasta 300 caracteres.

## 6. Fuera de alcance

- Nada adicional.

## 7. Requisitos no funcionales aplicables

- RNF-15 — estrellas operables con teclado (grupo de radio)

## 8. Preguntas abiertas

Ninguna.

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
