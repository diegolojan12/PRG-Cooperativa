# Especificación · Campañas de referidos

| Campo | Valor |
| ----- | ----- |
| Sprint | 3 |
| Historias | HU-025 · HU-026 · HU-027 |
| Épicas | EPI-09 Administrar campañas de referidos |
| Módulos y casos de uso | Campañas · CU-07 Configurar una campaña de referidos · CU-07.1 Delimitar la campaña · CU-07.2 Definir los premios · CU-21 Controlar la vigencia de una campaña · CU-36 Consultar notificaciones |
| Requisitos | UR-20 · UR-21 · UR-22 · UR-23 · UR-44 · RF-13 (RF-13-1 a RF-13-8) · RF-12-2 · RF-37 · RF-42 · RNF-01 · RNF-12 · RNF-25 |
| Estado | Implementada (2026-11-29) · aceptación del PO pendiente |

> Esta especificación describe **qué** y **por qué**. Los detalles técnicos están en [`plan.md`](plan.md).

## 1. Problema y objetivo

Marketing necesita impulsar los referidos en provincias y fechas concretas, cambiando el premio sin depender del
área técnica. Funciona si una campaña se crea en menos de 15 minutos, rige solo en su vigencia y provincias, y los
socios saben cuánto ganan por referir.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Administrador | Crea, edita, activa, pausa y finaliza campañas. |
| Socio / Cliente | Ve las campañas activas de su provincia con los puntos para él y su referido. |
| Sistema | Aplica los puntos de la campaña a los referidos aprobados en su vigencia, avisa al activarla y la finaliza al vencer. |

## 3. Historias de usuario (backlog `BKL-G1`)

- **HU-025** — Como administrador, deseo crear y configurar campañas de referidos para definir cuándo, dónde y con qué premio funcionan.
- **HU-026** — Como administrador, deseo activar, pausar o finalizar una campaña para controlar su vigencia.
- **HU-027** — Como socio/cliente, deseo ver las campañas vigentes y sus premios para saber cuánto gano por referir.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-025 · RF-13-2 | un título de más de 100 caracteres o con etiquetas HTML | se guarda | se rechaza indicando el campo |
| CA-02 | HU-025 · RF-13-1 | una fecha de fin igual o anterior a la de inicio | se guarda | se bloquea con el mensaje «La fecha de fin debe ser posterior a la de inicio» |
| CA-03 | HU-025 · RF-13-4 | 0 provincias, más de 8 o una que no existe | se guarda | se rechaza indicando el campo |
| CA-04 | HU-025 · RF-13-3 | puntos para el socio o el referido fuera de 1 a 10 000 o con decimales | se guarda | se rechaza indicando el campo |
| CA-05 | HU-025 | datos válidos | se guarda | la campaña queda en Borrador y aparece en el listado (20 por página) |
| CA-06 | HU-026 · RF-13-5 | una campaña | el administrador cambia su estado | pasa entre Borrador, Activa, Pausada y Finalizada en máximo 2 s; las transiciones no permitidas (p. ej. Borrador → Pausada) se rechazan |
| CA-07 | HU-026 · RF-13-7 | otra campaña Activa que comparte provincia en fechas superpuestas | se intenta activar | se rechaza nombrando la campaña y las provincias en conflicto |
| CA-08 | HU-026 · RF-37 | una campaña que se activa por primera vez | se confirma | cada usuario activo de sus provincias recibe 1 aviso en máximo 60 s; pausar y reactivar no repite el aviso |
| CA-09 | HU-026 · RF-13-5 · RF-12-2 | una campaña Pausada | se aprueba un referido de su provincia | no se acreditan los puntos de la campaña; rige «Puntos por referido» |
| CA-10 | HU-026 · RF-13-6 | una campaña Finalizada | se intenta editar o reactivar | se rechaza; deja de bonificar |
| CA-11 | HU-026 · RF-13-6 | una campaña Activa o Pausada cuya fecha de fin ya pasó | corre el proceso automático | queda Finalizada y se registra en la bitácora con origen Sistema |
| CA-12 | HU-027 · RF-13-8 | un socio con provincia | abre Referidos, Mis puntos o su inicio | ve las campañas Activas y vigentes de su provincia con título, puntos para él, puntos para su referido y fecha de fin |
| CA-13 | RF-12-2 | una campaña Activa y vigente en la provincia del socio referidor | se aprueba automáticamente su referido | el socio recibe los puntos del socio y el referido los del referido, una sola vez, y el referido queda asociado a la campaña |
| CA-14 | RF-42 | crear, editar o cambiar el estado | se guarda | queda en la bitácora con el estado anterior y el nuevo |

## 5. Reglas de negocio

1. Una campaña nace en **Borrador**. Transiciones: Borrador → Activa o Finalizada; Activa → Pausada o Finalizada; Pausada → Activa o Finalizada. Finalizada no cambia.
2. La provincia que decide la campaña de un referido es la del **socio referidor** (la misma con la que el socio ve sus campañas).
3. Mientras no haya una campaña Activa y vigente en esa provincia, ambas partes reciben «Puntos por referido» (RF-12-2). Pausada cuenta como sin campaña.
4. La superposición se controla al activar y al editar una campaña Activa; un Borrador puede superponerse hasta que se active.
5. La vigencia usa fechas calendario de Ecuador continental (UTC−5), con inicio y fin incluidos.

## 6. Fuera de alcance

- Reporte de conversión por campaña (RF-43 · Sprint 5).
- Tipos de campaña distintos a referidos (RNF-25 queda preparado: la regla vive en una sola clase).

## 7. Preguntas abiertas

| # | Pregunta | Para | Estado |
| - | -------- | ---- | ------ |
| P-01 | ¿La campaña se decide por la provincia del socio referidor (aplicado) o por la del referido? | Jefatura de Marketing | Abierta |
| P-02 | ¿En Pausada se acredita «Puntos por referido» (aplicado) o ningún punto hasta reanudar? | PO | Abierta |

## 8. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-11-29 | Especificación, implementación y pruebas de HU-025 a HU-027 | Equipo |
