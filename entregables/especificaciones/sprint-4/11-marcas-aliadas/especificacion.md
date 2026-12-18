# Especificación · Marcas aliadas en la página de inicio

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-067 |
| Épicas | EPI-13 |
| Casos de uso | CU-42 Consultar marcas aliadas |
| Requisitos | UR-57 · RF-54, RF-54-1 a RF-54-4 · RNF-15 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Los testimonios inventados de la portada no aportan. La portada muestra las marcas con las que el socio obtiene beneficios: los convenios vigentes de la Cooperativa y marcas de ejemplo para la demostración.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Visitante | Ve las marcas aliadas y su beneficio |
| Administrador | Activa, ordena o retira marcas |

## 3. Historias de usuario

- **HU-067** — Como *visitante*, quiero ver las marcas con las que obtengo beneficios al ser socio, para motivarme a unirme.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-067 | hay marcas activas | el visitante llega a la sección | ve logo, beneficio, categoría y ciudad de cada una |
| CA-02 | HU-067 | una marca es de ejemplo | se muestra | lleva la etiqueta «Ejemplo» y no se presenta como convenio firmado |
| CA-03 | HU-067 | una marca está inactiva | se carga la portada | no aparece |
| CA-04 | RNF-15 | un lector de pantalla recorre la sección | llega a un logo | escucha el nombre de la marca y su beneficio |
| CA-05 | HU-067 | el usuario prefiere movimiento reducido | ve la sección | no hay desplazamiento automático |

## 5. Reglas de negocio

1. Los logos son los oficiales de cada marca, guardados como archivo local.
2. Convenios vigentes según el PDF «Descuentos para socios» publicado por la Cooperativa.

## 6. Fuera de alcance

- Canje de cupones (HU-068, Sprint 5).

## 7. Requisitos no funcionales aplicables

- RNF-15

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| -- | -------- | ---- | ------ |
| P-01 | Uso de logos de marcas sin convenio firmado: solo para la demostración | Cooperativa | Abierta |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
