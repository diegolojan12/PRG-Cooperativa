# Especificación · Pantalla de inicio del socio

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-032 |
| Épicas | EPI-10 |
| Casos de uso | CU-08 |
| Requisitos | UR-24 · RF-48, RF-48-1 a RF-48-3 |
| Estado | Implementada y verificada (2026-12-07); criterios alineados con la interfaz actual (2026-12-17) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

Que el socio vea lo importante sin buscarlo (saldo, nivel, lo que le falta y avisos) y tenga a 1 toque la opción de referir y los módulos de su rol, sin recargar el inicio.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Ve su resumen al iniciar sesión |

## 3. Historias de usuario

- **HU-032** — Como *Socio / Cliente*, quiero ver en la pantalla de inicio mi saldo, mi nivel y lo que me falta, y tener a 1 toque la opción de referir, para acceder a lo importante sin buscarlo.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-48-1 | el socio inicia sesión | carga el inicio | en máximo 3 s ve saldo, nivel, puntos faltantes y los días para que venzan los puntos de la campaña; el menú muestra las notificaciones sin leer |
| CA-02 | RF-48-2 | la cuenta está verificada | busca cómo referir | «Nuevo referido» en el menú (barra superior en celular) abre a 1 toque la invitación con enlace, QR y WhatsApp |
| CA-03 | RF-48-2 | la cuenta no está verificada | mira el inicio | ve el aviso para verificar su cuenta de la Cooperativa, y «Nuevo referido» no aparece |
| CA-04 | RF-48-3 | el socio mira el inicio | busca un módulo | llega a Referidos, Mis puntos, Comunidad, Capacitaciones y talleres, Juegos, Retos, Recompensas y Productos para ti desde el menú lateral en computador, y desde la barra inferior (Inicio, Capacitaciones y talleres, Juegos, Retos) y el menú «Más» en celular, sin repetirlos en el inicio |

## 5. Reglas de negocio

1. Los accesos a módulos que el rol no tiene no se muestran.
2. El inicio no repite botones que ya están en el menú: así queda limpio y cada acción tiene un solo lugar.

## 6. Fuera de alcance

- Nada adicional.

## 7. Requisitos no funcionales aplicables

- RNF-01

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| -- | -------- | ---- | ------ |
| P-01 | RF-48-2 cambia «Vincular mi cuenta» por el aviso de apertura en agencia (reconocimiento por cédula y fecha de nacimiento) y el botón «Compartir mi enlace» del inicio por «Nuevo referido» en el menú | PO | Propuesta |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |
| 2026-12-07 | Corrección de CA-02: se agrega «Compartir mi enlace» en el inicio para cuentas verificadas | Equipo SUMA |
| 2026-12-17 | CA-01 a CA-04 alineados con la interfaz actual: «Nuevo referido» en el menú reemplaza la tarjeta «Compartir mi enlace» del inicio, y los módulos se abren desde el menú | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
