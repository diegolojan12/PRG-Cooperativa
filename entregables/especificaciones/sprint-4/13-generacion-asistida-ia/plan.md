# Plan técnico · Generación asistida con IA

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Proveedores, modelos y tiempo de espera en variables de entorno |
| III. Seguridad | Sí | Permisos de gestor en el servidor; claves solo en `backend/.env` |
| IV. Trazabilidad | Sí | Lo generado queda marcado `generadoIA` hasta su publicación revisada |
| V. Prueba por criterio | Sí | Pruebas de respaldo, reintento, extracción de JSON y revisión |
| VI. Accesibilidad | Sí | Modal con título enfocado, estado anunciado y teclado |
| VII. Arquitectura | Parcial | 2 dependencias nuevas para leer temarios: `unpdf` (PDF) y `mammoth` (Word) |

## 2. Modelo de datos · `backend/migraciones/sprint5-ia.sql`

| Cambio | Para qué |
| ------ | -------- |
| `Capacitacion.generadoIA` | CA-03, CA-06 |
| `FuenteIA` (id, nombre, texto, creadoPor, creadoEn) | CA-01 a CA-04 |
| `Juego.generadoIA` (en `sprint5-juegos.sql`) | CA-04, CA-06 |

## 3. API (`backend/src/modulos/aprendizaje/rutas/borradores-ia.mjs`)

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/ia/estado` | gestor | si hay proveedores configurados |
| POST / GET | `/api/v1/ia/fuentes` | gestor | sube un temario (máx. 10 MB) · 413 · 415 |
| POST | `/api/v1/ia/borradores/juego` | gestor | borrador de juego |
| POST | `/api/v1/ia/borradores/trivia` | gestor | preguntas propuestas |
| POST | `/api/v1/ia/borradores/taller` | gestor | descripción y agenda |
| POST | `/api/v1/ia/capacitaciones` | gestor | crea la capacitación en borrador · 400 sin `fuenteId` · 409 sin proveedor · 424 si falla |

## 4. Infraestructura

`ClienteIA` en `backend/src/infraestructura/ia.mjs`: recorre proveedores y modelos, corta cada consulta con `AbortSignal.timeout`, extrae el JSON aunque venga con razonamiento o bloque de código y reintenta 1 vez el mismo modelo si la respuesta no valida.

## 5. Frontend

| Pantalla | Archivos |
| -------- | -------- |
| Componente del asistente (temario, tema, nivel, estado) | `features/aprendizaje/ia-borrador.component.ts` |
| «Generar con IA» en capacitaciones (solo archivo) y «Redactar» en talleres | `aprende-gestion.page.ts` |
| Banda «IA · por revisar» y casilla «Revisé…» antes de publicar | `capacitacion-gestion.page.ts` |
| Revisión de preguntas propuestas | `trivia.page.ts` |
| Borrador en el editor de juegos | `juego-editor.page.ts` |

## 6. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-06 a CA-09 | Unitaria | `backend/test/sprint5.test.mjs` |
| CA-01 a CA-05 | Generación real con OpenRouter en el equipo de desarrollo | — |

## 7. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Varios proveedores y modelos con respaldo | Un solo proveedor | Los modelos gratuitos se saturan (429) |
| Reintento único del mismo modelo ante JSON inválido | Pasar de inmediato al siguiente | Un segundo intento suele corregir el formato sin perder calidad |
| Prueba final de 10 preguntas | 5 preguntas | Deja margen si el gestor descarta alguna y cumple RF-21-2 |
| Revisión humana obligatoria | Publicar directo | Los modelos pueden inventar datos; la información debe ser veraz y de Ecuador |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
