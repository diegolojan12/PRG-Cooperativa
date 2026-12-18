# Especificación · Campañas de premios (temporadas) y motor de puntos

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-064 |
| Épicas | EPI-09 · EPI-10 |
| Casos de uso | CU-39 Gestionar campañas de premios · CU-08 · CU-08.1 |
| Requisitos | UR-24, UR-55 · RF-51, RF-51-1 a RF-51-4 · RF-12, RF-14, RF-16-1, RF-37 · RNF-01, RNF-20 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

La Cooperativa entrega sus premios por campañas. Cada campaña de premios dura 3 meses (configurable) y al cerrarla los puntos canjeables vuelven a 0: no se acumulan entre campañas. Todas las actividades del Sprint 4 (retos, trivia, capacitaciones, talleres, ajustes) acreditan puntos por un único motor que evita duplicados y alimenta niveles, insignias y retos.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Ve su saldo de la campaña vigente, cuántos días faltan para el cierre y el aviso previo |
| Administrador | Define la duración (meses) y consulta campañas anteriores |

## 3. Historias de usuario

- **HU-064** — Como *Administrador*, quiero que los premios se manejen por campañas de duración configurable y que los puntos canjeables se reinicien al cerrar cada una, para ordenar los canjes por periodos.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-064 | no hay una campaña de premios abierta | el sistema calcula el periodo | abre una campaña que dura los meses configurados (3 por defecto) |
| CA-02 | HU-064 | una campaña llegó a su fecha de cierre | se consulta el saldo | la campaña queda Cerrada, se abre la siguiente y el saldo canjeable empieza en 0 |
| CA-03 | RF-16-1 | un socio ganó puntos en una campaña anterior | consulta su nivel | el nivel usa los puntos acumulados históricos y no baja por el reinicio |
| CA-04 | HU-064 | faltan 7 días o menos para el cierre y el socio tiene saldo | corre la verificación horaria | recibe 1 sola notificación «Tus puntos vencen el …» |
| CA-05 | RF-12 | una actividad ya acreditó puntos con su clave | se intenta acreditar de nuevo | no se crea un segundo movimiento |
| CA-06 | HU-064 | el administrador cambia la duración a un valor fuera de 1 a 12 meses | guarda | el sistema lo rechaza y explica el rango |

## 5. Reglas de negocio

1. La duración vive en `Configuracion.temporadaMeses` (1 a 12, por defecto 3); afecta a la siguiente campaña, no a la vigente.
2. Saldo canjeable = suma de movimientos de la campaña vigente. Acumulado histórico = suma de todo lo ganado (sin canjes ni ajustes negativos).
3. Cada movimiento guarda la campaña en que ocurrió. Ninguna actividad acredita dos veces (clave única por actividad y usuario).
4. Las campañas de referidos del Sprint 3 siguen funcionando: definen cuántos puntos da un referido dentro del periodo.

## 6. Fuera de alcance

- Canje de premios y cupones (Sprint 5, HU-044 a HU-046 y HU-068).

## 7. Requisitos no funcionales aplicables

- RNF-20 — puntos acreditados una sola vez
- RNF-01 — consulta de saldo en máximo 3 s

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| -- | -------- | ---- | ------ |
| P-01 | Duración real de las campañas (se asume 3 meses) | Cooperativa | Supuesto vigente |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
