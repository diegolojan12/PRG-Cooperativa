# Especificación · Pantalla de inicio del socio

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-032 |
| Épicas | EPI-10 |
| Casos de uso | CU-08 |
| Requisitos | UR-24 · RF-48, RF-48-1 a RF-48-3 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Que el socio vea lo importante sin buscarlo: saldo, nivel, lo que le falta, avisos y accesos directos.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Ve su resumen al iniciar sesión |

## 3. Historias de usuario

- **HU-032** — Como *Socio / Cliente*, quiero ver en la pantalla de inicio mi saldo, mi nivel y el botón para compartir para acceder a lo importante sin buscarlo.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-48-1 | el socio inicia sesión | carga el inicio | ve saldo, nivel, puntos faltantes y notificaciones sin leer en máximo 3 s |
| CA-02 | RF-48-2 | la cuenta está verificada | mira el inicio | tiene «Compartir mi enlace» a 1 toque |
| CA-03 | RF-48-2 | la cuenta no está verificada | mira el inicio | ve el aviso para abrir su cuenta en una agencia con el mismo correo (reemplaza «Vincular mi cuenta») |
| CA-04 | RF-48-3 | el socio mira el inicio | busca accesos | llega a Referidos, Mis puntos, Retos, Juegos, Capacitaciones y Comunidad desde el menú lateral en computador y desde la barra inferior en celular, sin repetirlos en el resumen |

## 5. Reglas de negocio

1. Los accesos a módulos que el rol no tiene no se muestran.

## 6. Fuera de alcance

- Nada adicional.

## 7. Requisitos no funcionales aplicables

- RNF-01

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| -- | -------- | ---- | ------ |
| P-01 | RF-48-2 cambia «Vincular mi cuenta» por el aviso de apertura en agencia (reconocimiento por correo) | PO | Propuesta |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |
| 2026-12-07 | Corrección de CA-02: se agrega «Compartir mi enlace» en el inicio para cuentas verificadas | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
