# Plan técnico · Recompensas

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-15); escrito a partir de lo construido el 2026-12-18

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --- | --- | --- |
| III. Seguridad | Sí | El catálogo lo cambia solo administración; el canje exige cuenta verificada |
| IV. Trazabilidad | Sí | Premios, canjes y entregas en la bitácora |
| V. Prueba por criterio | Sí | Una prueba por historia |
| VII. Arquitectura | Sí | Módulo hexagonal; migración propia, sin dependencias nuevas |

## 2. Modelo de datos

`backend/migraciones/sprint5-recompensas.sql`: `Premio`, `Canje`, `PremioFavorito` y `MetaCanje`. El descuento es un `MovimientoPuntos` de actividad `CANJE`.

## 3. API

| Método | Ruta | Acceso | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/v1/recompensas` | módulo `recompensas` | catálogo, saldo, favoritos y meta |
| POST · PUT | `/api/v1/premios`, `/api/v1/premios/:id` | administración | 201 · 200 · 400 · 409 |
| PATCH | `/api/v1/premios/:id/estado` | administración | 200 |
| POST | `/api/v1/premios/:id/canje` | socio con cuenta verificada | 201 · 403 · 409 |
| GET | `/api/v1/canjes/mios` | socio | mis canjes |
| GET · PATCH | `/api/v1/canjes`, `/api/v1/canjes/:id` | administración | 50 por página · avance de la entrega |
| PUT | `/api/v1/premios/:id/favorito`, `/api/v1/recompensas/meta` | socio | 200 |

## 4. Módulo

| Capa | Archivo |
| --- | --- |
| Dominio | `backend/src/modulos/puntos/dominio/recompensas.mjs` |
| Aplicación | `backend/src/modulos/puntos/aplicacion/premios.mjs` |
| Entrada | `backend/src/modulos/puntos/rutas/recompensas.mjs` |
| Salida | `backend/src/modulos/puntos/repositorios/premios-pg.mjs` |

## 5. Frontend

| Pantalla | Archivos |
| --- | --- |
| Catálogo, meta y mis canjes | `features/recompensas/recompensas.page.ts` |
| Gestión y entregas | `features/recompensas/premios-gestion.page.ts` |

## 6. Bitácora

Alta, edición y estado de los premios; canje creado y cada avance de la entrega.

## 7. Estrategia de pruebas

| Criterio | Prueba |
| --- | --- |
| CA-01 | `backend/test/comunidad-recompensas.test.mjs` · `HU-044 / RF-32…` |
| CA-02 a CA-04 | `backend/test/comunidad-recompensas.test.mjs` · `HU-045 / RF-33…` |
| CA-05 | `backend/test/comunidad-recompensas.test.mjs` · `HU-046 / RF-33-4 y RF-33-5…` |
| CA-06 | `backend/test/comunidad-recompensas.test.mjs` · `HU-058 / RF-34 y RF-35…` |

## 8. Decisiones

| Decisión | Motivo |
| --- | --- |
| Saldo, stock y canje en una sola transacción | Evita gastar dos veces o pasar del stock |
| Retiro en agencia con código | No hay envíos a domicilio |
