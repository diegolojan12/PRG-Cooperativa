# Especificación · Productos de la Cooperativa y asesor comercial

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-065 · HU-066 |
| Épicas | EPI-21 |
| Casos de uso | CU-40 Consultar productos y pedir contacto (40.1, 40.2) · CU-41 Atender solicitudes de contacto (41.1, 41.2) |
| Requisitos | UR-56 · RF-52, RF-52-1 a RF-52-4 · RF-53, RF-53-1 a RF-53-3 · RNF-05, RNF-12 |
| Estado | Implementada y verificada (2026-12-07) · aceptación del PO pendiente |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

La Cooperativa quiere saber quién se interesa por un crédito u otro producto y que una persona lo contacte. SUMA muestra los productos reales (Ahorro Programado, Ahorro Socio, Inversiones a plazo fijo, Crédito de consumo, Microcrédito, Crédito con depósito a plazo fijo) y registra el interés; la evaluación y la aprobación las hace siempre un asesor.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio | Ve productos para él y pide que lo contacten por el canal que elige |
| Asesor comercial (rol nuevo) | Atiende las solicitudes y registra su seguimiento |
| Administrador | Consulta cuántas solicitudes hay y cómo terminaron |

## 3. Historias de usuario

- **HU-065** — Como *Socio / Cliente*, quiero conocer los productos de la Cooperativa que tengo disponibles y pedir que un asesor me contacte por el canal que prefiera, para acceder a un crédito u otro producto.
- **HU-066** — Como *Asesor comercial*, quiero una bandeja con las solicitudes de contacto y su seguimiento, para atender a cada socio interesado.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-065 | el socio abre «Productos para ti» | carga la página | ve los productos con sus condiciones públicas y un botón «Me interesa» |
| CA-02 | HU-065 | el socio pide contacto | no elige canal o no acepta el consentimiento de contacto comercial | no se envía y se explica qué falta |
| CA-03 | HU-065 | el socio ya tiene una solicitud abierta del mismo producto | pide otra | se rechaza y ve el estado de la que tiene |
| CA-04 | HU-065 | el socio acumuló los puntos del umbral de atención preferente | abre el inicio | ve «Tienes atención preferente» con acceso a los productos |
| CA-05 | HU-066 | hay solicitudes | el asesor abre su bandeja | las ve filtrables por estado y producto, con nombre, canal, horario y contacto |
| CA-06 | HU-066 | el asesor cambia el estado | guarda | queda Contactada, En trámite, Cerrada o No interesado, con nota y fecha (obligatoria al cerrar o marcar No interesado), y el socio recibe un aviso |
| CA-07 | HU-066 | un rol sin el módulo `oportunidades` llama a la bandeja | pide los datos | recibe 403 |

## 5. Reglas de negocio

1. SUMA no aprueba, no precalifica ni promete créditos: el texto dice «sujeto a evaluación de la Cooperativa».
2. Canales: correo, llamada, celular o WhatsApp, con horario preferido (mañana, tarde, cualquier hora).
3. El consentimiento de contacto comercial se guarda con fecha y la versión de los términos (LOPDP).
4. El umbral de atención preferente vive en `Configuracion.puntosAtencionPreferente` (por defecto 300).

## 6. Fuera de alcance

- Beneficios aplicados en productos de ahorro e inversión (HU-069, Sprint 5).
- Integración con el sistema bancario.

## 7. Requisitos no funcionales aplicables

- RNF-05 — datos de contacto cifrados

## 8. Preguntas abiertas

Ninguna.

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |
| 2026-12-07 | Implementada y verificada; criterios ajustados a lo construido | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05; sus requisitos se asignaron el 2026-12-07 (UR-55 a UR-62, RF-51 a RF-60, RF-47-5 y RNF-27 a RNF-29) en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`.
