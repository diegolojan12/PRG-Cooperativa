# Plan técnico · Saldo, historial y reglas de puntos

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Módulo `puntos` (rol SOCIO) y parámetros en `Configuracion` |
| III. Seguridad | Sí | Cada usuario consulta solo sus movimientos; los parámetros se validan en `ParametroGlobal` |
| IV. Trazabilidad | Sí | `Parámetro actualizado` con anterior y nuevo |
| V. Prueba por criterio | Sí | `backend/test/sprint3.test.mjs` y `features.spec.ts` |

## 2. Modelo de datos · `backend/migraciones/sprint3.sql`

| Cambio | Para qué |
| ------ | -------- |
| `MovimientoPuntos.detalle` | Historial legible (CA-02) |
| Índice `movimiento_usuario_fecha (usuarioId, fecha DESC)` | Historial paginado rápido (RNF-01) |
| Módulo `puntos` para el rol SOCIO en bases existentes | HU-002 |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/puntos?pagina` | módulo `puntos` | `{disponible, acumulado, valorPunto, items[20], total, pagina, porPagina}` |
| PUT | `/api/v1/configuracion` | administrador + `configuracion` | ya existente; acepta `puntosCapacitacion`, `puntosTrivia`, `puntosTaller`, `puntosReto`, `valorPunto` |

## 4. Dominio

`SaldoPuntos` y `ETIQUETAS_ACTIVIDAD` en `backend/src/modulos/puntos/dominio/movimientos.mjs`. `acreditacion.registrar()` (`backend/src/modulos/puntos/aplicacion/acreditacion.mjs`) guarda el detalle
y la campaña y notifica con clave única (`puntos:<clave del movimiento>`).

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Mis puntos (saldo, acumulado, campañas vigentes, historial) | `/panel/puntos` | `features/puntos/puntos.page.ts` |
| Puntos por acción y valor del punto | `/panel/configuracion` | `features/administracion/configuracion.page.*` (existente) |

## 6. Estrategia de pruebas

| Criterio | Prueba |
| -------- | ------ |
| CA-01 a CA-04 | `HU-028 / RF-12-3 / RF-12-4: saldo disponible, acumulado e historial de 20 por página` · `features.spec.ts` · `Mis puntos` |
| CA-05 a CA-07 | `HU-029 / RF-14-3 / RF-14-4: reglas de puntos con bitácora` · `RF-14 / RF-14-2 / RF-42` |
| CA-08 | `RF-11: vinculación, código, registro asociado y exportación privada` |
