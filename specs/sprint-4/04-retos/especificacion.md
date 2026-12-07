# Especificación · Retos

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-035 · HU-036 |
| Épicas | EPI-11 |
| Casos de uso | CU-22 · CU-23 |
| Requisitos | UR-27 · RF-18, RF-18-1 a RF-18-5 · RF-40, RF-40-2 |
| Estado | En construcción |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Ofrecer metas con fecha límite (por ejemplo «completa 3 partidas de trivia esta semana») que dan puntos extra.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Ve los retos activos y su avance |
| Administrador | Crea y finaliza retos |

## 3. Historias de usuario

- **HU-035** — Como *Administrador*, quiero crear y finalizar retos para ofrecer actividades para ganar más puntos.
- **HU-036** — Como *Socio / Cliente*, quiero participar en los retos y ver mi avance para ganar puntos adicionales al cumplir metas.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-18-1 | la fecha de fin es igual o anterior a la de inicio | se crea el reto | se rechaza |
| CA-02 | RF-18-2 | la meta está fuera de 1 a 1 000 | se crea el reto | se rechaza |
| CA-03 | RF-18-3 | el socio tiene actividad que cuenta para el reto | abre Retos | ve una barra de 0 % a 100 % |
| CA-04 | RF-18-4 | el socio llega al 100 % | se registra la actividad | recibe los puntos del reto una sola vez |
| CA-05 | RF-18-5 | el administrador finaliza un reto | el socio abre Retos | ya no aparece entre los activos |
| CA-06 | RF-40-2 | faltan entre 72 y 73 h para el cierre y el avance es mayor a 0 % | corre la verificación horaria | el socio recibe 1 recordatorio |

## 5. Reglas de negocio

1. Cada reto mide una actividad: partidas de trivia, capacitaciones aprobadas, talleres asistidos o referidos aprobados.
2. Solo cuenta la actividad hecha entre el inicio y el fin del reto.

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

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05 (campañas de premios, convenios, asesor comercial); sus UR y RF se asignan al actualizar la matriz de requisitos.
