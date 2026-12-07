# Plan técnico · Pantalla de inicio del socio

Especificación: [`especificacion.md`](especificacion.md) · Estado: En construcción

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | No aplica. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

Sin cambios de esquema.

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/inicio` | sesión | `{saldo, nivel, faltan, sinLeer, verificada}` |

## 4. Dominio

Reutiliza `SaldoPuntos` y `EscalaNiveles`.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Inicio del socio | `/panel` | `features/comunidad/feed.page.*` |

## 6. Bitácora

No aplica.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-04 | Componente | `features.spec.ts` |

## 8. Decisiones y riesgos

Sin decisiones adicionales.

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05 (campañas de premios, convenios, asesor comercial); sus UR y RF se asignan al actualizar la matriz de requisitos.
