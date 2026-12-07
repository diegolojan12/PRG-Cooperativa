# Especificación · Ajuste manual de puntos

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-060 |
| Épicas | EPI-10 |
| Casos de uso | CU-37 |
| Requisitos | UR-47 · RF-15, RF-15-1 a RF-15-3 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Si hay un error en los puntos de un socio, la administración debe corregirlo dejando constancia del motivo.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Administrador | Suma o resta puntos con motivo |
| Socio | Ve el ajuste en su historial |

## 3. Historias de usuario

- **HU-060** — Como *Administrador*, quiero corregir el saldo de puntos de un usuario para resolver errores dejando constancia del motivo.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-15-3 | el motivo tiene menos de 10 o más de 200 caracteres | se envía el ajuste | se rechaza con el mensaje del rango |
| CA-02 | RF-15-1 | el ajuste deja el saldo de la campaña en negativo | se envía | se rechaza y se muestra el saldo actual |
| CA-03 | RF-15-2 | el ajuste es válido | se guarda | aparece como «Ajuste administrativo» en el historial del socio y en la bitácora, en máximo 3 s |
| CA-04 | RF-15 | el ajuste es positivo | se guarda | cuenta para el nivel; uno negativo no lo baja |

## 5. Reglas de negocio

1. Cantidad entera distinta de 0, entre −10 000 y 10 000.
2. Cada ajuste es un movimiento nuevo; no se editan movimientos.

## 6. Fuera de alcance

- Nada adicional.

## 7. Requisitos no funcionales aplicables

- RNF-20

## 8. Preguntas abiertas

Ninguna.

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
