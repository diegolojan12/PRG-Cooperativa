# Plan técnico · Campañas de premios (temporadas) y motor de puntos

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Temporada abierta`, `Temporada cerrada` (origen Sistema) y `Parámetro actualizado`. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `TemporadaPuntos` (id, nombre, inicio, fin, estado ABIERTA/CERRADA) | Periodo de la campaña de premios (CA-01, CA-02) |
| `MovimientoPuntos.temporadaId` | Saldo por campaña (CA-02) |
| `Configuracion.temporadaMeses` = 3 | Duración configurable (CA-06) |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/puntos` | módulo `puntos` | agrega `temporada {nombre, fin, diasRestantes}`, `disponible` de la campaña y `acumulado` histórico |
| GET | `/api/v1/temporadas` | administrador + `campanias` | campañas de premios con totales |

## 4. Dominio

`dominio/gamificacion.mjs`: `Temporadas.vigente(db, ahora)` abre o cierra de forma perezosa y en la verificación horaria; `MotorPuntos.acreditar()` envuelve `AcreditacionPuntos.registrar()` y luego recalcula nivel, insignias y retos.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Mis puntos: campaña vigente y días para el cierre | `/panel/puntos` | `features/puntos/puntos.page.ts` |
| Configuración: duración de la campaña | `/panel/configuracion` | `features/administracion/configuracion.page.*` |

## 6. Bitácora

`Temporada abierta`, `Temporada cerrada` (origen Sistema) y `Parámetro actualizado`.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-06 | Integración API | `backend/test/sprint4.test.mjs` |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Apertura y cierre perezosos más una verificación horaria | Tarea programada externa (cron del sistema) | Sin dependencias nuevas y funciona on-premise |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
