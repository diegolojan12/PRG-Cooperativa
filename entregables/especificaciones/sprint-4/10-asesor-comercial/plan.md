# Plan técnico · Productos de la Cooperativa y asesor comercial

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Solicitud de contacto creada`, `Solicitud actualizada` (estado anterior y nuevo). |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `ProductoCooperativa` (clave, nombre, tipo, resumen, condiciones, orden, activo) | CA-01 |
| `SolicitudContacto` (id, usuarioId, producto, canal, horario, mensaje, estado, asesorId, notas JSON, consentimientoEn, creadoEn, actualizadoEn) | CA-02 a CA-06 |
| Rol `ASESOR` y módulos `productos` (socio) y `oportunidades` (asesor) | CA-07 |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/productos` | módulo `productos` | catálogo y mis solicitudes |
| POST | `/api/v1/productos/solicitudes` | módulo `productos` | 201 · 400 · 409 |
| GET | `/api/v1/oportunidades` | módulo `oportunidades` | bandeja paginada |
| PATCH | `/api/v1/oportunidades/:id` | módulo `oportunidades` | estado y nota |

## 4. Dominio

`SolicitudContacto.validar()` y `SolicitudContacto.cambiarEstado()` en `backend/src/modulos/administracion/dominio/oportunidades.mjs`; casos de uso en `aplicacion/asesoria.mjs` y SQL en `repositorios/asesoria-pg.mjs`.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Productos para ti (socio) | `/panel/productos` | `features/asesoria/productos.page.ts` |
| Bandeja del asesor | `/panel/oportunidades` | `features/asesoria/oportunidades.page.ts` |

## 6. Bitácora

`Solicitud de contacto creada`, `Solicitud actualizada` (estado anterior y nuevo).

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-07 | Integración API | `backend/test/sprint4.test.mjs` |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Rol nuevo «Asesor comercial» con interfaz de administración | Dar la bandeja al administrador | Separa funciones y respeta el mínimo privilegio |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
