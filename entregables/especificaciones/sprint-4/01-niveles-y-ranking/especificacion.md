# Especificación · Niveles y ranking

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-030 · HU-031 |
| Épicas | EPI-10 |
| Casos de uso | CU-08 · CU-08.2 |
| Requisitos | UR-25 · RF-16, RF-16-1 a RF-16-4 · RF-48 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

El socio necesita ver su progreso: en qué nivel está, cuánto le falta para el siguiente y cómo va frente a la comunidad.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Ve su nivel, los puntos faltantes y el ranking |
| Administrador | Define entre 2 y 10 niveles |

## 3. Historias de usuario

- **HU-030** — Como *Administrador*, quiero definir los niveles de la plataforma para establecer las metas que los usuarios pueden alcanzar.
- **HU-031** — Como *Socio / Cliente*, quiero ver mi nivel, lo que me falta para el siguiente y el ranking para saber qué tan activo soy.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-16-4 | el administrador edita los niveles | guarda menos de 2 o más de 10, o umbrales repetidos o no crecientes | el sistema rechaza y señala el nivel con el problema |
| CA-02 | RF-16-1 | un socio canjea o pierde saldo al cerrar la campaña | consulta su nivel | el nivel no baja: usa el acumulado histórico |
| CA-03 | RF-16-2 | el socio está en la pantalla de inicio | abre Mis puntos | ve su nivel y los puntos faltantes (umbral siguiente − acumulado, mínimo 0) en máximo 2 pasos |
| CA-04 | RF-16-3 | hay socios con perfil Privado | se consulta el ranking | aparecen solo los 10 primeros de la campaña vigente, sin perfiles privados |
| CA-05 | RF-16 | se acreditan puntos | el socio pasa un umbral | su nivel se recalcula en máximo 1 s y recibe una notificación |

## 5. Reglas de negocio

1. El primer nivel tiene umbral 0.
2. El ranking es de la campaña vigente; el nivel es histórico.
3. En el ranking se muestra solo el nombre de pila y el nivel (RF-46-3).

## 6. Fuera de alcance

- Premios por nivel (Sprint 5).

## 7. Requisitos no funcionales aplicables

- RNF-01 — respuesta en máximo 3 s

## 8. Preguntas abiertas

Ninguna.

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |
| 2026-12-07 | Corrección de CA-05: el aviso de subida de nivel también llega por referido exitoso y por ajuste manual | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
