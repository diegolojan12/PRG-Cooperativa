# Especificación · Capacitaciones, evaluación y certificado

| Campo | Valor |
| ----- | ----- |
| Sprint | 4 |
| Historias | HU-039 · HU-040 |
| Épicas | EPI-12 |
| Casos de uso | CU-25 · CU-10 |
| Requisitos | UR-30, UR-31 · RF-21, RF-21-1 a RF-21-4 · RF-22, RF-22-1 a RF-22-4 |
| Estado | En construcción |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Equipo, 2026-12-05; aceptación del PO en la demostración con la Cooperativa |

## 1. Problema y objetivo

La norma de educación financiera de la SEPS (Resolución SEPS-IGT-IGS-IGJ-INFMR-INGINT-2024-0172) obliga a la Cooperativa a ejecutar y reportar programas de educación financiera. Las capacitaciones se crean y se rinden dentro de SUMA y dejan evidencia (inscritos, aprobados, puntajes).

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Gestor de contenidos | Crea la capacitación con materiales y evaluación |
| Socio | Estudia, rinde la evaluación y descarga el certificado |

## 3. Historias de usuario

- **HU-039** — Como *Gestor de contenidos*, quiero publicar capacitaciones para ofrecer formación financiera en línea.
- **HU-040** — Como *Socio / Cliente*, quiero rendir la evaluación de una capacitación y descargar mi certificado para acreditar lo que aprendí.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-21-1 | el gestor sube un archivo de más de 50 MB | lo adjunta | se rechaza con el límite |
| CA-02 | RF-21-2 | la capacitación no tiene material o tiene menos de 5 preguntas | se publica | se rechaza y se indica qué falta |
| CA-03 | RF-21-3 | hay capacitaciones publicadas | el socio abre Capacitaciones | ve las activas, 10 por página |
| CA-04 | RF-21-4 | el gestor desactiva una capacitación | se consulta | queda Inactiva y conserva intentos y certificados |
| CA-05 | RF-22-1 | el socio responde la evaluación | obtiene el puntaje mínimo configurado (70 % por defecto) | la capacitación queda Completada |
| CA-06 | HU-040 | el socio no alcanza el mínimo | ve el resultado | ve su puntaje, el mínimo, los temas a revisar y los intentos restantes |
| CA-07 | RF-22-4 | el socio usó 3 intentos en 24 h | intenta otra vez | se bloquea y ve cuándo podrá volver |
| CA-08 | RF-22-2 | el socio aprobó | descarga el certificado | obtiene un PDF con un código único, sin QR, en máximo 10 s |
| CA-09 | RF-22-3 | el socio vuelve a aprobar | termina | no recibe puntos otra vez |
| CA-10 | HU-040 | alguien tiene un código de certificado | lo escribe en «Verificar certificado» | ve el nombre de pila, la capacitación y la fecha, o «no existe» |

## 5. Reglas de negocio

1. Tipos de pregunta: opción única, selección múltiple, verdadero o falso y abierta. Las abiertas no se califican: se guardan para el gestor.
2. Cada pregunta tiene un tema; los temas de las preguntas falladas forman «Temas a revisar».
3. Configurable por capacitación: puntaje mínimo (50 a 100 %, 70 por defecto), orden aleatorio y mostrar respuestas correctas al final.
4. Materiales: video (enlace de YouTube o archivo), PDF, enlace o texto. Los archivos se guardan con un almacenamiento intercambiable: disco local on-premise, MinIO o Amazon S3 (compatible S3).
5. Los videos llevan subtítulos o transcripción (WCAG 1.2.2).

## 6. Fuera de alcance

- Generación asistida con IA (HU-070, Sprint 5).
- Integración con Moodle.

## 7. Requisitos no funcionales aplicables

- RNF-15
- RNF-01

## 8. Preguntas abiertas

| # | Pregunta | Para | Estado |
| -- | -------- | ---- | ------ |
| P-01 | Almacenamiento definitivo de videos (YouTube no listado, servicio de streaming, MinIO on-premise o S3) | Cooperativa | Abierta |

## 9. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-05 | Creación a partir de BKL-G1 y de la reunión con la Cooperativa | Equipo SUMA |

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. Las HU-064 a HU-071 nacen de la reunión con la Cooperativa del 2026-12-05 (campañas de premios, convenios, asesor comercial); sus UR y RF se asignan al actualizar la matriz de requisitos.
