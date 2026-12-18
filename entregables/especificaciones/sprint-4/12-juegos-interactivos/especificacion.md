# Especificación · Juegos interactivos de educación financiera

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-072 · HU-073 |
| Épicas | EPI-11 |
| Casos de uso | CU-09, CU-09.3 Jugar un juego interactivo · CU-44 Gestionar juegos interactivos (44.1, 44.2) |
| Requisitos | UR-24, UR-29, UR-59 · RF-55, RF-55-1 a RF-55-5 · RF-56, RF-56-1 a RF-56-5 · RF-17-1 · RNF-12, RNF-15, RNF-20, RNF-25 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-06; aceptación del PO en la demostración con la Cooperativa |

> Esta especificación describe **qué** y **por qué**. Los detalles técnicos están en [`plan.md`](plan.md).

## 1. Problema y objetivo

La trivia sola se vuelve repetitiva. Tres juegos cortos (menos de 5 minutos, UR-29) enseñan con práctica: ordenar gastos e ingresos, unir conceptos con su significado y decidir qué hacer con el dinero de un mes. El gestor de contenidos los mantiene sin ayuda del área técnica.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio / Cliente | Juega los juegos publicados y gana puntos la primera vez |
| Gestor de contenidos | Crea, edita, prueba, publica y desactiva juegos, a mano o con un borrador de IA |
| Sistema | Corrige cada partida en el servidor y acredita los puntos una sola vez |

## 3. Historias de usuario (backlog `BKL-G1`)

- **HU-072** — Como *Socio / Cliente*, quiero jugar juegos interactivos de educación financiera (Clasifica, Parejas y Simulador del mes) para aprender de forma práctica y ganar puntos.
- **HU-073** — Como *Gestor de contenidos*, quiero crear, editar, probar, publicar y desactivar juegos interactivos, a mano o con un borrador de IA, para ofrecer a los socios juegos actualizados.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-56-1 | un juego Clasifica con menos de 2 o más de 3 canastas, fuera de 4 a 16 tarjetas o una canasta sin tarjeta | se guarda | se rechaza e indica la canasta o el campo |
| CA-02 | RF-56-2 | un juego Parejas con menos de 3 o más de 8 parejas o un concepto repetido | se guarda | se rechaza e indica el concepto repetido |
| CA-03 | RF-56-3 | un Simulador con menos de 3 o más de 6 situaciones o una situación sin exactamente 1 opción recomendada | se guarda | se rechaza e indica la situación |
| CA-04 | RF-56-4 | el gestor edita un juego | pulsa «Probar» | juega la vista previa sin acreditar puntos |
| CA-05 | RF-56-5 | un juego está en borrador o inactivo | el socio abre Juegos | no aparece; solo se ven los publicados |
| CA-06 | RF-55-2 | el socio termina una partida | se envían sus respuestas | el servidor la corrige y devuelve aciertos y puntos; no acepta un puntaje del cliente |
| CA-07 | RF-55-3 | el socio ya ganó puntos con ese juego | lo vuelve a completar | no recibe puntos otra vez y se le avisa |
| CA-08 | RF-55-4 | en el Simulador el ahorro quedaría negativo | elige una opción | el faltante sale del dinero y, si este queda negativo, pasa a deuda; el cambio mostrado es el real |
| CA-09 | RF-55-5 | el socio usa solo teclado | juega Clasifica o Parejas | puede elegir canasta o pareja sin arrastrar |
| CA-10 | RF-17-1 · RF-18 | hay insignias o retos de «Juegos completados» | el socio completa un juego | cuenta para la insignia y el reto |
| CA-11 | HU-073 · RF-57-3 | el juego es un borrador de IA | el gestor publica sin confirmar la revisión | se rechaza con «Revisa el contenido generado con IA antes de publicarlo» |

## 5. Reglas de negocio

1. 3 tipos: **Clasifica**, **Parejas** y **Simulador del mes**; cada uno lleva tema de la lista de educación financiera.
2. Puntos = proporcionales a los aciertos sobre `Configuracion.puntosJuego` («Juego completado»), solo la primera vez que el juego otorga puntos.
3. En Parejas los intentos fallidos restan al resultado.
4. Los textos no admiten etiquetas HTML ni código.
5. El contenido de partida (3 juegos) cumple las mismas validaciones que el gestor; «El mes de Rosa» del Simulador usa valores coherentes (el ahorro nunca queda negativo).

## 6. Fuera de alcance

- Juegos con tiempo o multijugador.
- Ranking por juego.

## 7. Requisitos no funcionales aplicables

- RNF-12 — validación en el servidor y puntaje calculado solo en el servidor
- RNF-15 — WCAG 2.2 AA, juego completo con teclado y movimiento reducido
- RNF-20 — puntos una sola vez
- RNF-25 — agregar un tipo de juego toca solo `dominio/juegos.mjs` y su componente

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| -- | -------- | ---- | ------ |
| P-01 | Valor de `puntosJuego` para producción | Cooperativa | Supuesto vigente (configurable) |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ----- | ----- |
| 2026-12-07 | Creación de la spec con lo construido y verificado en el Sprint 4 | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
