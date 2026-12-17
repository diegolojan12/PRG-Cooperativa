# Plan técnico · Niveles y ranking

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado (2026-12-07); aceptación del PO pendiente

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Parámetros en `Configuracion`; módulos en `Modulo` |
| III. Seguridad | Sí | Permisos validados en el servidor por módulo |
| IV. Trazabilidad | Sí | `Niveles actualizados` con la escala anterior y la nueva. |
| V. Prueba por criterio | Sí | Cada CA tiene prueba que cita su RF o HU |
| VI. Accesibilidad | Sí | WCAG 2.2 AA, teclado y 360 a 1920 px |
| VII. Arquitectura | Sí | Reglas en `dominio/`, migración `sprint4-gamificacion.sql`, sin dependencias nuevas |

## 2. Modelo de datos · `backend/migraciones/sprint4-gamificacion.sql`

| Cambio | Para qué |
| ------ | -------- |
| `Nivel` (id, nombre, umbral UNIQUE, orden) | CA-01 |
| Niveles semilla: Semilla 0, Brote 200, Raíz 600, Árbol 1500 | Datos iniciales |

## 3. API

| Método | Ruta | Acceso | Respuesta |
| ------ | ---- | ------ | --------- |
| GET | `/api/v1/niveles` | sesión | lista de niveles |
| PUT | `/api/v1/niveles` | administrador + `configuracion` | reemplaza la escala completa · 400 |
| GET | `/api/v1/ranking` | módulo `puntos` | 10 primeros de la campaña vigente |

## 4. Dominio

`EscalaNiveles.validar(lista)` y `EscalaNiveles.nivelDe(acumulado)` en `dominio/gamificacion.mjs`.

## 5. Frontend

| Pantalla | Ruta | Archivos |
| -------- | ---- | -------- |
| Mis puntos: nivel, barra de avance y ranking | `/panel/puntos` | `features/puntos/puntos.page.ts` |
| Configuración: escala de niveles | `/panel/configuracion` | `features/administracion/configuracion.page.*` |

## 6. Bitácora

`Niveles actualizados` con la escala anterior y la nueva.

## 7. Estrategia de pruebas

| Criterio | Tipo de prueba | Archivo |
| -------- | -------------- | ------- |
| CA-01 a CA-05 | Integración API | `backend/test/sprint4.test.mjs` |
| CA-03 | Componente | `features.spec.ts` |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| Ranking por campaña vigente | Ranking histórico | Da oportunidad a socios nuevos en cada campaña |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
