# Especificación · Trivia de educación financiera

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-037 · HU-038 |
| Épicas | EPI-11 |
| Casos de uso | CU-24 · CU-09 |
| Requisitos | UR-28, UR-29 · RF-19, RF-19-1 a RF-19-4 · RF-20, RF-20-1 a RF-20-4 · RNF-15 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Aprender jugando: el gestor mantiene un banco de preguntas y el socio juega partidas cortas que suman puntos.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Gestor de contenidos | Crea, edita y desactiva preguntas |
| Socio | Juega partidas |

## 3. Historias de usuario

- **HU-037** — Como *Gestor de contenidos*, quiero crear, modificar o desactivar preguntas de educación financiera para mantener actualizado el banco de la trivia.
- **HU-038** — Como *Socio / Cliente*, quiero jugar partidas de trivia de educación financiera para aprender y ganar puntos.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-19-1 | una pregunta tiene menos de 2, más de 4 opciones o no exactamente 1 correcta | se guarda | se rechaza |
| CA-02 | RF-19-2 | falta el tema (Ahorro, Crédito, Presupuesto o Inversión) o la dificultad | se guarda | se rechaza |
| CA-03 | RF-19-3 | el gestor filtra por dificultad | consulta el banco | ve solo las de ese nivel |
| CA-04 | RF-19-4 | una pregunta está Inactiva | empieza una partida | no aparece |
| CA-05 | RF-20-2 | hay al menos 10 preguntas activas | el socio empieza una partida | recibe exactamente 10 al azar, sin la respuesta correcta |
| CA-06 | RF-20-3 | pasan 30 s sin responder | el socio envía | la pregunta cuenta como incorrecta |
| CA-07 | RF-20-1 | el socio completó 3 partidas en las últimas 24 h | intenta otra | se bloquea y ve cuándo puede volver a jugar |
| CA-08 | RF-20 · RF-20-4 | el socio responde la última pregunta | termina la partida | ve su puntaje en máximo 3 s y recibe los puntos ganados |

## 5. Reglas de negocio

1. Puntos = aciertos × `Configuracion.puntosTrivia` / 10 (redondeado).
2. El servidor controla el tiempo: guarda cuándo entregó cada pregunta.

## 6. Fuera de alcance

- Los juegos interactivos (Clasifica, Parejas y Simulador del mes) tienen su propia spec: [12 · Juegos interactivos](../12-juegos-interactivos/especificacion.md).
- Las preguntas propuestas por IA se revisan una por una antes de guardarlas: [13 · Generación asistida con IA](../13-generacion-asistida-ia/especificacion.md).

## 7. Requisitos no funcionales aplicables

- RNF-15 — se puede jugar solo con teclado

## 8. Preguntas abiertas

Ninguna.

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
