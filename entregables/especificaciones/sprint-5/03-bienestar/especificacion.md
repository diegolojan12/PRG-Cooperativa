# Especificación · Salud y bienestar

| Campo | Valor |
| ----- | ----- |
| Sprint | 5 |
| Historias | HU-051 (gestor de contenidos) · HU-075 (socio) |
| Épicas | EPI-15 |
| Casos de uso | CU-30 (30.1 a 30.4) · CU-31 (31.1 a 31.5) |
| Requisitos | UR-38 · RF-31, RF-31-1 a RF-31-7 · reutiliza RF-18, RF-12, RF-52, RF-53 y RF-54 · RNF-05, RNF-12, RNF-15 |
| Estado | Especificada; sin construir. Hoy el módulo solo enseña una vista previa |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Pendiente |

## 1. Problema y objetivo

Los socios no siempre saben qué beneficios de salud les da la Cooperativa ni cómo se activan. Esta sección los explica, reúne los convenios de salud de las marcas aliadas, ofrece contenido para cuidarse y permite pedir que un asesor los contacte, con el mismo flujo que ya usan los créditos en «Productos para ti».

SUMA informa y conecta. **No da diagnósticos, no agenda citas y no pide datos de salud.**

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio / Cliente | Consulta beneficios, convenios y artículos; participa en retos de bienestar; pide contacto |
| Gestor de contenidos | Publica, edita y retira beneficios y artículos |
| Administrador | Crea los retos de bienestar (RF-18) y mantiene las marcas aliadas (RF-54) |
| Asesor comercial | Atiende las solicitudes en su bandeja actual (HU-066) |

## 3. Historias de usuario

- **HU-051** — Como *Gestor de contenidos*, deseo publicar los beneficios de salud de la Cooperativa y artículos de bienestar, para que los socios los conozcan y los usen.
- **HU-075** — Como *Socio / Cliente*, deseo conocer los beneficios y convenios de salud y pedir que un asesor me contacte, para usarlos cuando los necesite.

## 4. Las cuatro partes de la sección

| Parte | Qué muestra | De dónde sale |
| ----- | ----------- | ------------- |
| Beneficios de la Cooperativa | Qué cubre, para quién, cómo se activa y hasta cuándo rige | Nuevo contenido (RF-31-4) |
| Convenios de salud | Marcas aliadas de salud, dental, farmacia y actividad física | Marcas aliadas que ya existen (RF-54) |
| Artículos y retos | Lecturas de 4 categorías y retos de bienestar | Nuevo contenido (RF-31, RF-31-1) y retos que ya existen (RF-18) |
| Pedir contacto | Canal, horario y consentimiento | Solicitudes que ya existen (RF-52, RF-53) |

## 5. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-051 · RF-31 · RF-31-1 | el gestor crea un artículo | guarda sin categoría, o con una que no existe | se rechaza; se aceptan solo Nutrición, Actividad física, Salud mental o Prevención |
| CA-02 | HU-051 · RF-31-4 | el gestor crea un beneficio | deja vacío qué cubre, para quién, cómo se activa o la fuente | se rechaza indicando el campo |
| CA-03 | HU-051 · RF-31-4 | un beneficio aún no fue validado por la Cooperativa | el socio lo consulta | lleva la etiqueta «Por confirmar» y no permite darlo por vigente |
| CA-04 | HU-051 · RF-31-3 | un contenido publicado | el gestor lo despublica | pasa a «Borrador» y deja de verse para los socios en la siguiente carga |
| CA-05 | HU-075 · RF-31-2 | el socio está en el inicio | entra a Salud y bienestar | llega en máximo 2 pasos y ve tres secciones separadas: Beneficios, Convenios y Artículos |
| CA-06 | HU-075 · RF-31-4 | hay un beneficio publicado | el socio lo abre | ve qué cubre, para quién, cómo se activa, la vigencia y «Las condiciones pueden cambiar; confírmalas con la Cooperativa» |
| CA-07 | HU-075 · RF-31-4 | un beneficio pasó su fecha de vigencia | el socio abre la sección | ya no aparece |
| CA-08 | HU-075 · RF-31-5 | hay marcas aliadas de salud | el socio abre Convenios | ve primero las vigentes; las de ejemplo llevan la etiqueta «Ejemplo» |
| CA-09 | HU-075 · RF-31-6 | el socio pide contacto por un beneficio | no elige canal u horario, o no acepta el contacto | no se envía y se explica qué falta |
| CA-10 | HU-075 · RF-31-6 | ya tiene una solicitud abierta por ese beneficio | pide otra | se rechaza y ve el estado de la que tiene |
| CA-11 | HU-075 · RF-31-6 · RF-53 | una solicitud de salud se envió | el asesor abre su bandeja | la ve junto con las demás, la filtra por el beneficio y, al cambiar el estado, el socio recibe un aviso |
| CA-12 | HU-075 · RF-31-6 | el formulario de contacto | el socio lo abre | ningún campo pide datos médicos y una nota advierte no escribirlos |
| CA-13 | RF-31-7 | hay un reto activo de artículos de bienestar | el socio termina de leer un artículo | suma 1 al avance; el mismo artículo no cuenta dos veces |
| CA-14 | RNF-12 | un rol sin el módulo `bienestar` | llama a la API | recibe 403 |

## 6. Reglas de negocio

1. Cada beneficio guarda su **fuente** (enlace o documento) y la fecha en que se verificó. Sin verificar se publica solo con «Por confirmar».
2. Pedir contacto no activa un beneficio ni garantiza una cobertura: el asesor confirma las condiciones.
3. El mensaje opcional admite hasta 300 caracteres, igual que en «Productos para ti».
4. El consentimiento se guarda con fecha (LOPDP). SUMA no guarda datos de salud.
5. Un artículo cuenta como leído cuando el socio llega al final y lo marca como leído.
6. Los puntos salen únicamente de los retos; leer o pedir contacto no da puntos por sí solo.

## 7. Contenido inicial por confirmar

Las condiciones cambian de un año a otro, así que ninguno se dará por vigente sin la confirmación de la Cooperativa.

| Beneficio | Qué dicen las fuentes públicas | Qué debe confirmar la Cooperativa |
| --------- | ------------------------------ | --------------------------------- |
| Seguro médico y dental ligado a créditos | Notas de prensa locales de 2024 y 2026 | Créditos que lo incluyen, cobertura, familiares y vigencia |
| Consultas médicas y medicinas para socios | Nota de prensa de junio de 2026 | Número de consultas, quién accede y en qué agencias |
| Dispensario de la Cooperativa | Nota de prensa por su aniversario | Si sigue atendiendo, dirección y horario |
| Convenio dental con Tooth & Teeth | Marca aliada registrada en SUMA | Vigencia y cómo se identifica el socio |

## 8. Fuera de alcance

- Agendar citas, historia clínica, recetas o telemedicina.
- Cupones de convenios (HU-068) y beneficios financieros con puntos (HU-069).
- Integración con la aseguradora o con el dispensario.

## 9. Requisitos no funcionales aplicables

- RNF-05 — datos de contacto cifrados.
- RNF-12 — permisos comprobados en el servidor.
- RNF-15 — WCAG 2.2 AA; las etiquetas «Por confirmar» y «Ejemplo» no dependen solo del color.

## 10. Preguntas abiertas

| # | Pregunta | Para | Estado |
| - | -------- | ---- | ------ |
| P-01 | ¿Qué beneficios de salud están vigentes y con qué condiciones? | Cooperativa | Abierta; mientras tanto se publican «Por confirmar» |
| P-02 | ¿Las solicitudes de salud las atiende el mismo asesor comercial? | Cooperativa | Propuesta: sí, con la bandeja actual |

## 11. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-18 | Creación: beneficios, convenios, artículos y contacto con un asesor | Equipo SUMA |
