# Moderación previa de la comunidad · adelantada (2026-11-29)

Historias relacionadas: HU-048 (comentarios) y HU-050 (moderación), Sprint 5 · UR-35, UR-37 · RF-26-1, RF-27-1, RF-30 · RNF-12 · CU-13.1, CU-13.3.

## Qué hace

Antes de mostrar una publicación o un comentario, el servidor revisa el texto. Si incumple las normas, no se publica: la persona ve un mensaje general («no cumple las normas de la comunidad») y conserva su texto para corregirlo. No se le muestra la lista de reglas ni la palabra detectada.

Se bloquea:

| Motivo (RF-30-1) | Ejemplos |
| --- | --- |
| Ofensivo | Insultos y obscenidades, también disfrazados: «mrd», «M1ERD4aaa», «p.u.t.a», «m r d», «hdp» |
| Datos personales | Celulares o teléfonos de Ecuador y correos electrónicos |
| Spam | Enlaces y relleno (un carácter 10 veces o la misma palabra 5 veces seguidas) |

El administrador añade términos propios en Configuración → «Palabras bloqueadas en la comunidad» (parámetro `palabrasBloqueadas`, separado por comas, máximo 2 000 caracteres). Cada intento bloqueado queda en la bitácora como «Contenido bloqueado», con el autor, el tipo y el motivo, sin guardar el texto.

Límites de longitud: 500 caracteres para publicaciones (RF-26-1) y 250 para comentarios (RF-27-1).

## Implementación

| Capa | Archivo |
| --- | --- |
| Dominio | `backend/src/dominio/moderacion.mjs` (`FiltroContenido`, `MOTIVO_BLOQUEO`, `LIMITE_TEXTO`) |
| API | `POST /api/comunidad/validar` y la función `moderar()` en `backend/src/api.mjs` |
| Configuración | `palabrasBloqueadas` en `PUT /api/configuracion` y en `configuracion.page` |
| Interfaz | `frontend/src/app/features/comunidad/feed.page.ts` (`aprobado()`, `publicar()`, `comentar()`) |
| Pruebas | `backend/test/sprint3.test.mjs` · «RF-27-1 / RF-30 / RNF-12: moderación previa» |

El muro todavía es una vista previa con contenido de ejemplo. Cuando HU-047 y HU-048 guarden publicaciones y comentarios, sus rutas deben llamar a `moderar()` antes de insertar.

## Cambio de requisito recomendado

RF-30 solo contempla la moderación posterior (ocultar con 3 reportes). Se recomienda añadir **RF-30-4 · Validar (Contenido prohibido):** «El sistema deberá rechazar, antes de publicarlos, el 100 % de las publicaciones y comentarios que contengan términos ofensivos de la lista vigente, enlaces o datos de contacto, sin indicar al usuario el término detectado, y registrar el intento en la bitácora sin guardar el texto.» No se modificó la ERS: queda para su revisión.
