# Especificación · Indicadores y reportes

| Campo | Valor |
| ----- | ----- |
| Sprint | 5 |
| Historias | HU-054 |
| Épicas | EPI-16 |
| Casos de uso | CU-15, CU-15.1, CU-15.2 |
| Requisitos | UR-49 · RF-43, RF-45 |
| Estado | En curso: tablero y CSV de indicadores implementados y verificados (2026-12-15); reporte de referidos, rango de fechas y PDF pendientes |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Pendiente |

## 1. Problema y objetivo

Parte del tablero y de las portadas mostraba ceros fijos o datos de ejemplo. Ahora todo sale de la base.

Falta el reporte de conversión de referidos que pide RF-43. La revisión del 2026-12-22 encontró que se había dado por hecho con el CSV del tablero, que es otro requisito (RF-45-4).

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Administrador | Consulta el tablero y lo exporta en CSV. Pendiente: el reporte de referidos y la descarga en PDF |
| Gestor | Ve en su portada el estado y la participación de sus contenidos |

## 3. Historias de usuario

- **HU-054** — Como *administrador*, quiero consultar y exportar los indicadores y el reporte de referidos, para evaluar la captación, la fidelización y el costo por captación.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-45 | hay canjes e inscripciones | el administrador abre el tablero | ve los puntos otorgados y canjeados y las inscripciones reales |
| CA-02 | RF-45 | hay referidos exitosos | abre el tablero | ve el costo por captación según los puntos entregados y el valor del punto |
| CA-03 | RF-45 | hay retos y juegos | abre el tablero | ve participantes, cuántos completaron y el porcentaje |
| CA-04 | RF-45-4 | el tablero está abierto | pulsa Exportar CSV | descarga los mismos indicadores |
| CA-05 (pendiente) | RF-43, RF-43-2, RF-43-3 | el administrador está en Reportes | elige fechas y, si quiere, una campaña | ve el % de referidos exitosos sobre el total y, por referido, el socio que lo refirió, la campaña, la provincia, el estado y la fecha |
| CA-06 (pendiente) | RF-43 | el reporte de referidos está en pantalla | pulsa Descargar PDF o Descargar CSV | obtiene en máximo 10 segundos un archivo con los mismos datos y filtros |
| CA-07 (pendiente) | RF-43-1, RF-45 | el administrador elige un rango mayor a 12 meses | consulta o descarga | ve un error y no se genera el archivo |
| CA-08 (pendiente) | RF-45, RF-45-4 | el administrador está en los indicadores | elige un rango de fechas y descarga en PDF o CSV | el archivo tiene los indicadores de ese rango |

## 5. Reglas de negocio

1. El tablero indica la fecha en que se generaron los datos.
2. (Pendiente) El PDF es para presentar los resultados, con el logo de la Cooperativa; el CSV, para trabajar los datos.
3. (Pendiente) Cada descarga queda en la bitácora con su autor, el reporte y el formato.
4. La lista para el equipo comercial (RF-11-7) sigue solo en CSV: es una lista de contactos para trabajar.

## 6. Fuera de alcance

- Reportes programados.

## 7. Dónde está

| Parte | Ubicación |
| ----- | --------- |
| API | `backend/src/modulos/administracion/aplicacion/reportes.mjs` y `rutas/indicadores.mjs`: `GET /indicadores`, `GET /indicadores/exportar`, `GET /gestion/portada` |
| Interfaz | `frontend/src/app/features/resumen/` |
| Pruebas | `backend/test/comunidad-recompensas.test.mjs` y `frontend/src/app/features/features.spec.ts` |

## 8. Pendiente

- CA-05 a CA-08: pantalla propia de Reportes, reporte de referidos, rango de fechas y PDF. Hoy «Reportes» abre el mismo tablero que «Resumen».
- Aceptación del PO.
