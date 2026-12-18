# Especificación · Generación asistida con IA

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 (planificada para el 5; se adelantó) |
| Historias | HU-070 |
| Épicas | EPI-12 |
| Casos de uso | CU-43 Generar contenido con asistencia de IA (43.1, 43.2; apoya a CU-24, CU-25 y CU-26) |
| Requisitos | UR-58 · RF-57, RF-57-1 a RF-57-5 · RF-19, RF-21, RF-23, RF-56 · RNF-27, RNF-28 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

> Esta especificación describe **qué** y **por qué**. Los detalles técnicos están en [`plan.md`](plan.md).

## 1. Problema y objetivo

Preparar una capacitación, un banco de preguntas o un juego toma horas. El gestor sube su temario y recibe un borrador que corrige y completa. La IA propone; el gestor decide: nada generado se publica sin su revisión.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Gestor de contenidos | Sube un temario, pide un borrador, lo revisa, lo edita y lo publica |
| Sistema | Extrae el texto, consulta los proveedores en orden y valida la respuesta |
| Administración tecnológica | Configura proveedores, modelos y claves en el servidor |

## 3. Historias de usuario (backlog `BKL-G1`)

- **HU-070** — Como *Gestor de contenidos*, quiero generar con un asistente de IA configurable borradores de capacitaciones, preguntas de trivia, juegos y talleres a partir de un temario o de una capacitación, para preparar contenidos más rápido sin perder el control de lo que se publica.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-57-1 | el gestor sube un archivo que no es PDF, Word (.docx) ni texto, o pesa más de 10 MB | lo envía | se rechaza (415 o 413) con el formato o el límite |
| CA-02 | RF-57-2 | el gestor pide una capacitación nueva sin temario | genera | se rechaza: «Sube el temario en PDF, Word o texto para generar la capacitación.» |
| CA-03 | RF-57-2 | hay un temario | genera una capacitación | recibe módulos con lecciones, preguntas por módulo y una prueba final de 10 preguntas, en borrador «IA · por revisar» |
| CA-04 | RF-57-2 | hay un temario o una capacitación | pide preguntas de trivia o un juego | recibe un borrador que revisa elemento por elemento antes de guardar |
| CA-05 | RF-57-2 | el gestor escribe el título de un taller | pulsa «Redactar» | recibe descripción y agenda que puede editar |
| CA-06 | RF-57-3 | un contenido viene de IA | el gestor publica sin marcar «Revisé…» | «Publicar» está deshabilitado y el servidor también lo rechaza |
| CA-07 | RF-57-4 | el primer modelo falla, se queda sin saldo o tarda más del tiempo de espera | se genera | se usa el siguiente modelo de la lista |
| CA-08 | RF-57-4 | un modelo responde un JSON inválido | se genera | se reintenta 1 vez el mismo modelo antes de pasar al siguiente |
| CA-09 | RF-57-5 | no hay proveedores configurados | el gestor abre el asistente | recibe 409 con un aviso y sigue creando a mano |
| CA-10 | RNF-27 | se arma la consulta | se envía al proveedor | lleva solo tema, nivel y texto educativo, sin datos de socios |

## 5. Reglas de negocio

1. Proveedores con formato `chat/completions`: OpenRouter, DeepSeek u Ollama, en el orden de `IA_PROVEEDORES` y, dentro de cada uno, en el orden de sus modelos.
2. Tiempo de espera por modelo: `IA_ESPERA_SEGUNDOS` (90 por defecto). Si todo falla, el servidor responde 424 y nada se guarda.
3. Del temario se usan hasta 24 000 caracteres.
4. Una capacitación nueva solo se genera desde un temario: no tiene sentido generar una capacitación a partir de otra. Las preguntas de trivia y los juegos sí pueden partir de las lecciones de una capacitación existente.
5. Lo generado queda en borrador con `generadoIA = true` y la etiqueta «IA · por revisar».
6. Las claves viven solo en `backend/.env`, que no se sube al repositorio.

## 6. Fuera de alcance

- Generar imágenes o videos.
- Publicación automática sin revisión.

## 7. Requisitos no funcionales aplicables

- RNF-27 — privacidad y tiempo de espera
- RNF-28 — respaldo entre modelos y creación manual siempre disponible
- RNF-15 — el asistente se usa con teclado y anuncia su estado

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| -- | -------- | ---- | ------ |
| P-01 | Proveedor y presupuesto para producción (en la nube o Ollama en servidor propio) | Cooperativa | Abierta |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ----- | ----- |
| 2026-12-07 | Creación de la spec con lo construido y verificado en el Sprint 4; capacitaciones solo desde temario | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
