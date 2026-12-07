# Especificación · Insignias

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-033 · HU-034 |
| Épicas | EPI-10 |
| Casos de uso | CU-08 |
| Requisitos | UR-26 · RF-17, RF-17-1 a RF-17-4 |
| Estado | En construcción |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Reconocer los logros del socio con insignias visibles en su perfil.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Obtiene insignias y las ve en su perfil |
| Administrador | Crea e inactiva insignias |

## 3. Historias de usuario

- **HU-033** — Como *Socio / Cliente*, quiero obtener insignias por mis logros para sentirme reconocido por mi participación.
- **HU-034** — Como *Administrador*, quiero crear e inactivar insignias para motivar distintos tipos de participación.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-17-1 | el administrador crea una insignia | omite el tipo de logro o la meta es menor a 1 | se rechaza |
| CA-02 | RF-17 | un socio cumple la meta de una insignia activa | se registra la actividad | la insignia se otorga en máximo 5 s y llega una notificación |
| CA-03 | RF-17-2 | el socio ya tiene la insignia | vuelve a cumplir la meta | no se otorga de nuevo |
| CA-04 | RF-17-3 | el socio tiene insignias | abre su perfil | las ve de la más reciente a la más antigua |
| CA-05 | RF-17-4 | se inactiva una insignia | otro socio cumple la meta | no se otorga, y quienes ya la tenían la conservan |

## 5. Reglas de negocio

1. 5 tipos de logro: referidos aprobados, capacitaciones aprobadas, retos cumplidos, partidas de trivia y talleres asistidos.
2. La imagen es un icono de la biblioteca de iconos de SUMA (no emojis).

## 6. Fuera de alcance

- Insignias con imagen subida por el administrador.

## 7. Requisitos no funcionales aplicables

- RNF-15 — el icono lleva texto alternativo

## 8. Preguntas abiertas

Ninguna.

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05 (campañas de premios, convenios, asesor comercial); sus UR y RF se asignan al actualizar la matriz de requisitos.
