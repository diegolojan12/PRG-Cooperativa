# Plan técnico · Agencias cercanas

Especificación: [`especificacion.md`](especificacion.md) · Estado: Construido (Sprint 3)

| Parte | Dónde |
| ----- | ----- |
| Datos y distancia | `frontend/src/app/shared/agencias/agencias.ts` (`AGENCIAS`, `distanciaKm`) |
| Componente | `frontend/src/app/shared/agencias/agencias-cercanas.component.ts` |
| Se usa en | `features/perfil/cuenta-cooperativa.component.ts` y `features/referidos/mi-invitacion-estado.component.ts` |
| API y base de datos | No usa: la lista va con la aplicación y funciona sin conexión |

## Pruebas por escribir

| Criterio | Prueba |
| -------- | ------ |
| CA-01 a CA-04 | Unitarias de la búsqueda, el orden y la distancia |
| CA-05, CA-06 | Componente, con permiso concedido y negado |

## Decisión

La lista vive en el frontend porque cambia muy poco. Si la Cooperativa quiere editarla, pasaría a una tabla con su pantalla de gestión.
