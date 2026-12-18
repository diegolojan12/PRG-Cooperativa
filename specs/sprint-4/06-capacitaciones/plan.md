# Plan técnico · Capacitaciones, evaluación y certificado

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Capacitación creada`, `Capacitación publicada`, `Capacitación desactivada`; certificados con origen Sistema. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `Capacitacion` (id, titulo, descripcion, tema, estado BORRADOR/PUBLICADA/INACTIVA, puntajeMinimo, aleatorio, mostrarRespuestas, puntos) | CA-02 a CA-05 |
| `MaterialCapacitacion` (id, capacitacionId, tipo, titulo, url, archivoId, orden) | CA-01, CA-02 |
| `PreguntaCapacitacion` (id, capacitacionId, tipo, enunciado, opciones JSON, correctas JSON, tema, orden) | CA-05, CA-06 |
| `IntentoCapacitacion` (id, capacitacionId, usuarioId, respuestas JSON, puntaje, aprobado, temasRevisar JSON, fecha) | CA-05 a CA-07 |
| `Certificado` (codigo UNIQUE, usuarioId, capacitacionId, fecha) | CA-08, CA-10 |
| `Archivo` (id, nombre, tipo, tamano, clave, creadoPor, creadoEn) | CA-01 |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/capacitaciones?pagina` | módulo `aprende` | 10 por página |
| GET | `/api/v1/capacitaciones/:id` | módulo `aprende` | detalle sin respuestas correctas |
| POST/PATCH | `/api/v1/capacitaciones` | rol con `aprende` y sin interfaz de comunidad | crear, editar, publicar, desactivar |
| POST | `/api/v1/archivos` | gestor | subida binaria, máximo 50 MB · 413 |
| POST | `/api/v1/capacitaciones/:id/intentos` | módulo `aprende` | calificación |
| GET | `/api/v1/certificados/:codigo.pdf` | dueño | PDF |
| GET | `/api/v1/certificados/:codigo` | público | verificación |

## 4. Dominio

`Evaluacion.calificar(preguntas, respuestas, minimo)` y `Certificado.pdf(datos)` (PDF generado sin dependencias) en `dominio/aprendizaje.mjs`; `Almacenamiento` en `backend/src/infraestructura/almacenamiento.mjs` con adaptador de disco.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Capacitaciones del socio (catálogo, curso, evaluación, resultado) | `/panel/aprende` | `features/aprende/*` |
| Gestión de capacitaciones (gestor) | `/panel/aprende` | `features/aprende/gestion-*.ts` |
| Verificar certificado | `/verificar-certificado` | `features/publico/verificar-certificado.page.ts` |

## 6. Bitácora

`Capacitación creada`, `Capacitación publicada`, `Capacitación desactivada`; certificados con origen Sistema.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-10 | Integración API | `backend/test/sprint4.test.mjs` |
| CA-06 | Componente | `features.spec.ts` |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Certificado sin QR, con código y página de verificación | QR | No hay un servicio externo que valide el QR; el código basta |
| PDF generado a mano (texto y formas) | Librería de PDF | Constitución VII-5: sin dependencias nuevas |
| Almacenamiento con interfaz compatible S3 | Guardar archivos en PostgreSQL | Los videos inflarían la base y los respaldos |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
