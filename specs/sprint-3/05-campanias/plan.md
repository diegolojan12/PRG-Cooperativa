# Plan técnico · Campañas de referidos

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Módulo `campanias` en la tabla `Modulo`; acceso por `admin(req,'campanias')` (alcance global + módulo) |
| III. Seguridad | Sí | Validación completa en el servidor (`Campania.validar`), SQL parametrizado, título sin HTML |
| IV. Trazabilidad | Sí | `Campaña creada`, `Campaña actualizada`, `Estado de campaña` (origen Sistema al vencer) |
| V. Prueba por criterio | Sí | `backend/test/sprint3.test.mjs` |
| VII. Arquitectura | Sí | Reglas en `dominio/campanias.mjs`; `api.mjs` orquesta; sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint3.sql`

| Cambio | Para qué |
| ------ | -------- |
| Tabla `Campania` (`titulo`, `descripcion`, `inicio`, `fin`, `provincias` JSON, `puntosSocio`, `puntosReferido`, `estado`, `activadaEn`, `finalizadaEn`) con `CHECK` de puntos 1–10 000, estados y `fin > inicio` | RF-13-1 a RF-13-5 |
| `Referido.campaniaId` y `MovimientoPuntos.campaniaId` | Saber qué campaña premió cada referido (RF-12-2, filtro RF-11-3) |
| `Notificacion.clave` única | Un aviso de activación por usuario (RF-37, RF-39-2) |
| Módulo `campanias` agregado al rol `ADMIN` en bases existentes | HU-002 |

## 3. API

| Método | Ruta | Acceso | Respuestas |
| ------ | ---- | ------ | ---------- |
| GET | `/api/v1/campanias?pagina&estado` | administrador + módulo `campanias` | 20 por página con `aprobados` |
| POST | `/api/v1/campanias` | ídem | 201 Borrador · 400 con `campos` |
| PUT | `/api/v1/campanias/:id` | ídem | 200 · 400 · 409 (Finalizada o superposición) |
| PATCH | `/api/v1/campanias/:id/estado` | ídem | 200 `{…, avisados}` · 409 (transición, superposición, fin vencido) |
| GET | `/api/v1/campanias/vigentes` | módulo `referidos` | `{provincia, items}` con `vistaSocio()` |

## 4. Dominio

`Campania` — `validar()`, `exigirEditable()`, `cambiarEstado(nuevo, ahora, hoy)`, `superponeCon(otra)`, `vistaSocio()`.
`ValidacionAutomatica.campaniaVigente(provinciaSocio)` elige la campaña Activa y vigente al aprobar un referido y pasa
los importes a `AcreditacionPuntos.registrar(…, importes, {detalles, campaniaId})`. El proceso automático
(`procesar()`, cada minuto) finaliza las campañas vencidas.

## 5. Frontend

| Pieza | Ruta | Archivos |
| ----- | ---- | -------- |
| Listado, formulario y cambios de estado con confirmación | `/panel/campanias` (administración) | `features/campanias/campanias.page.*` |
| Campañas vigentes | `/panel/referidos`, `/panel/puntos`, inicio del socio | `referidos.page.html`, `puntos/puntos.page.ts`, `comunidad/feed.page.html` |

## 6. Estrategia de pruebas (`backend/test/sprint3.test.mjs`)

| Criterio | Prueba |
| -------- | ------ |
| CA-01 a CA-05 | `HU-025 / RF-13-1 a RF-13-4: datos de la campaña` |
| CA-06 a CA-08, CA-10, CA-14 | `HU-026 / RF-13-5 a RF-13-7 / RF-37: estados, superposición y aviso a las provincias` |
| CA-09 | `RF-13-5: con la campaña Pausada no se acreditan sus puntos` |
| CA-11 | `RF-13-6: una campaña vencida se finaliza sola y deja de bonificar` |
| CA-12 | `HU-027 / RF-13-8: el socio ve las campañas vigentes de su provincia` |
| CA-13 | `RF-12-2 / HU-021: con campaña activa ambas partes reciben sus puntos, una sola vez` |
| Formulario | `features.spec.ts` · `Campañas (HU-025, RF-13-1, RF-13-4)` |
