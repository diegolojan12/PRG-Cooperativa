# Especificación · Recompensas

| Campo | Valor |
| ----- | ----- |
| Sprint | 5 |
| Historias | HU-044, HU-045, HU-046, HU-058 |
| Épicas | EPI-13 |
| Casos de uso | CU-12, CU-12.1 a CU-12.3, CU-32, CU-33, CU-34 |
| Requisitos | UR-39 a UR-42 · RF-32, RF-33, RF-34, RF-35 |
| Estado | Implementada y verificada (2026-12-15) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Pendiente |

## 1. Problema y objetivo

Los puntos no tenían en qué usarse. El socio cambia sus puntos por premios y los retira en su agencia con un código.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Ve el catálogo, guarda favoritos, elige una meta, canjea y consulta sus canjes |
| Administrador | Crea, edita, activa y desactiva premios; prepara y entrega los canjes |

## 3. Historias de usuario

- **HU-044** — Como *administrador*, quiero mantener el catálogo de premios.
- **HU-045** — Como *socio*, quiero canjear mis puntos por un premio.
- **HU-046** — Como *administrador*, quiero registrar la entrega de cada premio.
- **HU-058** — Como *socio*, quiero guardar favoritos y elegir una meta de canje.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-32 | ya existe un premio | el administrador crea otro con el mismo nombre | el campo avisa y no se guarda |
| CA-02 | RF-33-1 | el saldo no alcanza o no hay stock | el socio intenta canjear | se rechaza y no cambia ni el saldo ni el stock |
| CA-03 | RF-33 | el socio tiene saldo | confirma el canje | se descuentan los puntos, baja el stock y recibe un código de 8 caracteres |
| CA-04 | RF-33 | queda 1 unidad | llegan dos canjes a la vez | solo uno se registra |
| CA-05 | RF-33-4 | un canje está Pendiente | el administrador lo avanza | pasa a Listo para retiro y después a Entregado, sin saltos, y el socio recibe un aviso |
| CA-06 | RF-34, RF-35 | el socio eligió una meta | su saldo la alcanza | recibe un solo aviso |

## 5. Reglas de negocio

1. El descuento de puntos, el stock y el canje se guardan en una sola transacción.
2. El código omite caracteres que se confunden al leerlos (0, O, 1, I, L).
3. Un premio con stock 0 sigue visible como agotado.
4. Máximo 50 favoritos y una sola meta por socio.
5. La foto es JPG o PNG de hasta 2 MB; se revisa el contenido del archivo.
6. Sin conexión: los canjes vigentes (premio, código, estado y vigencia) se guardan en el teléfono como los talleres inscritos (`CopiaLocal`, clave por usuario, se borran al cerrar sesión). Muestran «Actualizado el…»; canjear necesita internet y la entrega se confirma en línea en la agencia.

## 6. Fuera de alcance

- Cupones de convenios (HU-068).
- Beneficios en ahorro e inversión (HU-069).
- Términos de puntos y canjes (HU-071).

## 7. Dónde está

| Parte | Ubicación |
| ----- | --------- |
| Dominio | `backend/src/modulos/puntos/dominio/recompensas.mjs` |
| API | `backend/src/modulos/puntos/rutas/recompensas.mjs`; casos de uso en `aplicacion/premios.mjs` y SQL en `repositorios/premios-pg.mjs` (`/premios`, `/canjes`, `/recompensas`) |
| Datos | `backend/migraciones/sprint5-recompensas.sql`: Premio, Canje, PremioFavorito, MetaCanje |
| Interfaz | `frontend/src/app/features/recompensas/` |
| Pruebas | `backend/test/comunidad-recompensas.test.mjs` y `frontend/src/app/features/features.spec.ts` |

## 8. Pendiente

- Los premios cargados son de demostración: el catálogo real lo define la Cooperativa.
- Aceptación del PO.
