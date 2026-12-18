# Especificación · Indicadores y reportes

| Campo | Valor |
| ----- | ----- |
| Sprint | 5 |
| Historias | HU-054 |
| Épicas | EPI-16 |
| Casos de uso | CU-15, CU-15.1, CU-15.2 |
| Requisitos | UR-49 · RF-43, RF-45 |
| Estado | Implementada y verificada (2026-12-15) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Pendiente |

## 1. Problema y objetivo

Parte del tablero y de las portadas mostraba ceros fijos o datos de ejemplo. Ahora todo sale de la base.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Administrador | Consulta el tablero y lo exporta en CSV |
| Gestor | Ve en su portada el estado y la participación de sus contenidos |

## 3. Historias de usuario

- **HU-054** — Como *administrador*, quiero ver y exportar los indicadores del programa.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-45 | hay canjes e inscripciones | el administrador abre el tablero | ve los puntos otorgados y canjeados y las inscripciones reales |
| CA-02 | RF-45 | hay referidos exitosos | abre el tablero | ve el costo por captación según los puntos entregados y el valor del punto |
| CA-03 | RF-45 | hay retos y juegos | abre el tablero | ve participantes, cuántos completaron y el porcentaje |
| CA-04 | RF-43 | el tablero está abierto | pulsa Exportar CSV | descarga los mismos indicadores |

## 5. Reglas de negocio

1. El tablero indica la fecha en que se generaron los datos.

## 6. Fuera de alcance

- Reportes en PDF o programados.

## 7. Dónde está

| Parte | Ubicación |
| ----- | --------- |
| API | `backend/src/modulos/administracion/aplicacion/reportes.mjs` y `rutas/indicadores.mjs`: `GET /indicadores`, `GET /indicadores/exportar`, `GET /gestion/portada` |
| Interfaz | `frontend/src/app/features/resumen/` |
| Pruebas | `backend/test/comunidad-recompensas.test.mjs` y `frontend/src/app/features/features.spec.ts` |

## 8. Pendiente

- Aceptación del PO.
