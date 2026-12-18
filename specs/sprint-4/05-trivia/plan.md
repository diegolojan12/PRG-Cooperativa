# Plan técnico · Trivia de educación financiera

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Pregunta creada`, `Pregunta editada`, `Pregunta desactivada`. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `PreguntaTrivia` (id, enunciado, opciones JSON, correcta, tema, dificultad, activa) | CA-01 a CA-04 |
| `PartidaTrivia` (id, usuarioId, preguntas JSON, respuestas JSON, inicio, fin, aciertos, puntos) | CA-05 a CA-08 |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET/POST/PATCH | `/api/v1/trivia/preguntas` | módulo `juegos` + rol con contenidos | banco con filtros |
| POST | `/api/v1/trivia/partidas` | módulo `juegos` | nueva partida · 429 si ya jugó 3 |
| POST | `/api/v1/trivia/partidas/:id/respuestas` | módulo `juegos` | responde una pregunta |
| POST | `/api/v1/trivia/partidas/:id/fin` | módulo `juegos` | puntaje y puntos |

## 4. Dominio

`BancoTrivia.validar(pregunta)` y `PartidaTrivia.calificar(partida, ahora)` en `dominio/aprendizaje.mjs`.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Juegos: trivia | `/panel/juegos` | `features/aprendizaje/trivia.page.ts` |
| Banco de preguntas (gestor) | `/panel/juegos` | `features/aprendizaje/aprende-gestion.page.ts` |

## 6. Bitácora

`Pregunta creada`, `Pregunta editada`, `Pregunta desactivada`.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-08 | Integración API | `backend/test/sprint4.test.mjs` |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Tiempo controlado en el servidor | Solo un contador en el navegador | Evita trampas cambiando el reloj |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
