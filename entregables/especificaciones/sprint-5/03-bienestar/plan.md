# Plan técnico · Salud y bienestar

Especificación: [`especificacion.md`](especificacion.md) · Estado: Propuesto (2026-12-18); sin construir

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Beneficios y artículos en la base; el módulo `bienestar` ya existe y pasa a disponible |
| III. Seguridad | Sí | Permiso del módulo comprobado en el servidor; sin datos de salud |
| IV. Trazabilidad | Sí | Alta, edición, publicación y retiro en la bitácora |
| V. Prueba por criterio | Sí | Cada CA tendrá su prueba en `backend/test/bienestar.test.mjs` |
| VI. Accesibilidad | Sí | Etiquetas con texto, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Nuevo módulo hexagonal `bienestar`, con la misma forma que los siete actuales |

## 2. Modelo de datos · `backend/migraciones/sprint5-bienestar.sql`

| Cambio | Para qué |
| ------ | -------- |
| `ContenidoBienestar` (id, tipo `ARTICULO` o `BENEFICIO`, titulo, resumen, cuerpo, categoria, cobertura, dirigidoA, comoActivar, vigenteHasta, fuente, verificadoEn, portada, estado, producto, autorId, creadoEn, actualizadoEn) | CA-01 a CA-07 |
| `LecturaBienestar` (contenidoId, usuarioId, fecha), clave única por par | CA-13 |
| `ProductoCooperativa.tipo = 'SALUD'`: cada beneficio que admite contacto tiene su fila, y `SolicitudContacto` se reutiliza sin cambios | CA-09 a CA-11 |
| `Modulo.disponible = TRUE` para `bienestar` | CA-05, CA-14 |

`producto` es opcional y apunta a `ProductoCooperativa`. Así la bandeja, los estados, los avisos y el índice de «una sola solicitud abierta» sirven tal como están. «Productos para ti» deja de listar el tipo `SALUD`.

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/bienestar` | módulo `bienestar` | beneficios, convenios de salud, artículos y mis solicitudes |
| GET | `/api/v1/bienestar/:id` | módulo `bienestar` | detalle · 404 |
| POST | `/api/v1/bienestar/:id/lectura` | módulo `bienestar` (socio) | 201 · 200 si ya estaba leída |
| POST | `/api/v1/bienestar/:id/contacto` | módulo `bienestar` (socio) | 201 · 400 · 409 |
| GET · POST | `/api/v1/bienestar/gestion` | gestión de contenidos | listado · 201 · 400 |
| PATCH | `/api/v1/bienestar/gestion/:id` | gestión de contenidos | 200 · 400 · 404 |

## 4. Módulo hexagonal · `backend/src/modulos/bienestar/`

| Capa | Archivo | Contenido |
| ---- | ------- | --------- |
| Dominio | `dominio/contenido.mjs` | `ContenidoBienestar.validar()`, categorías y vigencia |
| Aplicación | `aplicacion/bienestar.mjs`, `aplicacion/puertos.mts` | Casos de uso y contratos |
| Entrada | `rutas/bienestar.mjs` | HTTP |
| Salida | `repositorios/contenidos-pg.mjs` | PostgreSQL |
| Composición | `modulo.mjs` | Une las piezas; `api.mjs` lo registra |

Puertos hacia otros módulos: **asesoría** (`solicitar`, `conveniosDeSalud`) de Administración y **retos** (actividad `BIENESTAR`) de Puntos. Bienestar no lee sus tablas.

Convenios de salud: los de categoría Salud, Salud dental, Farmacia, Óptica, Baile, Deporte o Actividad física.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Salud y bienestar (socio) | `/panel/bienestar` | `features/bienestar/bienestar.page.ts` |
| Detalle | `/panel/bienestar/:id` | `features/bienestar/contenido.page.ts` |
| Gestión (gestor) | `/panel/bienestar/gestion` | `features/bienestar/gestion.page.ts` |
| Pedir contacto | componente compartido con «Productos para ti» | se extrae de `features/asesoria/productos.page.ts` |

## 6. Bitácora

`Contenido de bienestar creado`, `actualizado`, `publicado` y `retirado`, con los datos anteriores y nuevos; `Solicitud de contacto creada`, que ya existe.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-04, CA-06 a CA-14 | Integración API con PostgreSQL | `backend/test/bienestar.test.mjs` |
| CA-05 | Pantalla y recorrido | `frontend/src/app/features/features.spec.ts`, `e2e/smoke.cjs` |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Reutilizar solicitudes y bandeja del asesor | Formulario y bandeja propios | Un solo lugar de atención y reglas ya probadas |
| Módulo propio | Sumarlo a Administración o a Comunidad | Tiene reglas y permisos distintos |
| «Por confirmar» mientras la Cooperativa no valide | Publicar lo que dice la prensa | Una condición equivocada de salud perjudica al socio |

Riesgo: sin la confirmación de P-01 la sección nace con todos los beneficios «Por confirmar».
