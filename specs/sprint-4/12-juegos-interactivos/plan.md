# Plan técnico · Juegos interactivos de educación financiera

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Puntos en `Configuracion.puntosJuego`; juegos en base de datos |
| III. Seguridad | Sí | Permiso del módulo `juegos` validado en el servidor; corrección en el servidor |
| IV. Trazabilidad | Sí | Creación, publicación y desactivación quedan en la bitácora |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado, 360 a 1920 px y movimiento reducido |
| VII. Arquitectura | Sí | Reglas en `dominio/juegos.mjs`, migración `sprint5-juegos.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint5-juegos.sql`

| Cambio | Para qué |
| ------ | -------- |
| `Juego` (id, tipo CLASIFICA/PAREJAS/SIMULADOR, titulo, descripcion, tema, contenido JSON, estado BORRADOR/PUBLICADO/INACTIVO, generadoIA, creadoPor, fechas) | CA-01 a CA-05, CA-11 |
| `PartidaJuego` (id, juegoId, usuarioId, aciertos, total, puntos, fecha) | CA-06, CA-07 |
| `Configuracion.puntosJuego` y actividad `JUEGO` en el motor de puntos | CA-07, CA-10 |

## 3. API (`backend/src/modulos/aprendizaje/rutas/juegos.mjs`)

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/juegos` | módulo `juegos` | publicados (socio) o todos (gestor), con mejor resultado |
| GET | `/api/v1/juegos/:id` | módulo `juegos` | contenido para jugar o editar |
| POST / PUT | `/api/v1/juegos`, `/api/v1/juegos/:id` | gestor | 201 / 200 · 400 con el campo |
| PATCH | `/api/v1/juegos/:id/estado` | gestor | publicar o desactivar · 400 si falta la revisión de IA |
| POST | `/api/v1/juegos/:id/partidas` | módulo `juegos` | 201 con aciertos, total, puntos y `yaGanado` |

## 4. Dominio

`Juego.validar`, `Juego.validarPublicacion`, `Juego.corregir` y `Juego.puntos` en `dominio/juegos.mjs`; acreditación por `acreditar('JUEGO', …)` con clave única.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Catálogo de juegos con portadas | `/panel/juegos` | `features/aprendizaje/juegos.page.ts` · `public/portadas/juego-*.svg` |
| Jugar | `/panel/juegos/:id` | `juego.page.ts`, `juego-clasifica`, `juego-parejas`, `juego-simulador` |
| Editor del gestor (con «Probar» y borrador de IA) | `/panel/juegos/:id` (gestor) | `juego-editor.page.ts`, `ia-borrador.component.ts` |

Ambas páginas se suscriben a los parámetros de la ruta para recargar al cambiar de juego sin salir de la pantalla.

## 6. Bitácora

Juego creado, actualizado, publicado y desactivado.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-03, CA-06 a CA-08, CA-11 | Unitaria de dominio | `backend/test/sprint5.test.mjs` |
| CA-04, CA-05, CA-09 | Revisión manual con teclado a 390 px y 1280 px | — |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Contenido del juego como JSON validado por tipo | Una tabla por tipo | Agregar un tipo toca un solo módulo (RNF-25) |
| Puntos solo la primera vez | Puntos por cada partida | Evita acumular puntos repitiendo el mismo juego |
| Elegir canasta con botones además de arrastrar | Solo arrastrar | WCAG 2.5.7 (movimientos de arrastre) |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
