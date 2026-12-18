# Especificación · Comunidad

| Campo | Valor |
| ----- | ----- |
| Sprint | 5 |
| Historias | HU-047, HU-048, HU-049, HU-050 |
| Épicas | EPI-14 |
| Casos de uso | CU-13, CU-13.1 a CU-13.4, CU-28, CU-29 |
| Requisitos | UR-35 a UR-37 · RF-26 a RF-30 · RF-46 · RNF-12 |
| Estado | Implementada y verificada (2026-12-15) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Pendiente |

## 1. Problema y objetivo

El muro era una vista previa con contenido inventado. Ahora guarda las publicaciones, los comentarios, las reacciones y los reportes.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Publica con imagen, edita y elimina lo suyo, comenta, reacciona y reporta |
| Gestor | Publica contenido oficial y lo fija |
| Administrador | Además, resuelve los reportes |

## 3. Historias de usuario

- **HU-047** — Como *socio*, quiero publicar en el muro.
- **HU-048** — Como *socio*, quiero comentar y reaccionar.
- **HU-049** — Como *gestor*, quiero publicar contenido oficial y fijarlo.
- **HU-050** — Como *administrador*, quiero moderar lo reportado.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-26 | una publicación es de otra persona | el socio intenta editarla o eliminarla | se rechaza |
| CA-02 | RF-26-2 | un archivo no es JPG ni PNG | el socio lo adjunta | se rechaza aunque tenga extensión de imagen |
| CA-03 | RF-26-6 | hay más de 10 publicaciones | el socio pide más | llegan de 10 en 10 sin repetirse |
| CA-04 | RF-27, RF-28 | una publicación existe | el socio comenta o reacciona | el comentario aparece en orden y cuenta una sola reacción por persona |
| CA-05 | RF-29 | hay 3 publicaciones fijadas | el gestor fija otra | se rechaza; cada una se fija de 1 a 30 días |
| CA-06 | RF-30 | 3 personas distintas reportan un contenido | llega el tercer reporte | se oculta solo y queda para decisión del administrador |
| CA-07 | RNF-12 | el texto tiene términos ofensivos, enlaces o datos de contacto | el socio publica o comenta | se rechaza antes de guardar y el texto no se pierde |

## 5. Reglas de negocio

1. El muro muestra solo el nombre y la inicial del apellido del autor.
2. Cada persona reporta una vez cada contenido.
3. El administrador puede ocultar, restaurar o eliminar lo reportado.
4. El filtro previo es el de [moderación previa](moderacion-previa.md).

## 6. Fuera de alcance

- Mensajes privados y seguimiento entre socios.

## 7. Dónde está

| Parte | Ubicación |
| ----- | --------- |
| Dominio | `backend/src/modulos/comunidad/dominio/muro.mjs` y `moderacion.mjs` |
| API | `backend/src/modulos/comunidad/rutas/muro.mjs` (`/muro`, `/moderacion`); casos de uso en `aplicacion/` y SQL en `repositorios/` |
| Datos | `backend/migraciones/sprint5-comunidad.sql`: Publicacion, Comentario, Reaccion, ReporteContenido |
| Interfaz | `frontend/src/app/features/comunidad/` |
| Pruebas | `backend/test/comunidad-recompensas.test.mjs` y `frontend/src/app/features/features.spec.ts` |

## 8. Pendiente

- Aceptación del PO.
