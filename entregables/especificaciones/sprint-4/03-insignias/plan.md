# Plan técnico · Insignias

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Insignia creada`, `Insignia inactivada`; otorgamiento con origen Sistema. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `Insignia` (id, nombre, icono, tipoLogro, meta ≥ 1, activa) | CA-01 |
| `InsigniaUsuario` (usuarioId, insigniaId, fecha) PK compuesta | CA-03 |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET/POST/PATCH | `/api/v1/insignias` | administrador + `configuracion` | crear, editar, activar o inactivar |
| GET | `/api/v1/mis-insignias` | sesión | insignias del socio |

## 4. Dominio

`Insignias.evaluar(db, usuarioId, tipoLogro)` cuenta los logros y otorga con `ON CONFLICT DO NOTHING`.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Perfil: mis insignias | `/panel/perfil` | `features/perfil/perfil.page.ts` |
| Configuración: insignias | `/panel/configuracion` | `features/administracion/configuracion.page.*` |

## 6. Bitácora

`Insignia creada`, `Insignia inactivada`; otorgamiento con origen Sistema.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-05 | Integración API | `backend/test/sprint4.test.mjs` |

## 8. Decisiones y riesgos

Sin decisiones adicionales.

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
