# Especificaciones de SUMA · Spec-Driven Development (SDD)

> Revisión de auditoría 2026-11-26: la validación de cuentas y referidos es automática contra la base institucional autorizada. El administrador solo consulta. Implementada y probada el 2026-11-29 contra la réplica institucional (`backend/test/sprint.test.mjs` y `sprint3.test.mjs`); quedan pendientes el contrato definitivo de la fuente con la Cooperativa y las mediciones de carga. La evidencia del flujo manual es histórica. Véase [validación automática](validacion-automatica.md).

**Revisión 2026-11-19:** implementación funcional verificada no equivale a cierre integral al 100 %.
Gmail está configurado y se confirmó una recepción real de 2FA. Quedan mediciones, operación y pruebas con usuarios diferidas; el Sprint 3 sigue parcial. Privacidad y acuerdos pasaron al Sprint 3 el 2026-11-29.
Ver [auditoría G2 de los sprints 1 a 3](../../docs/AUDITORIA-G2-SPRINTS-1-3-2026-11-19.md) y la
[ampliación de correo transaccional](sprint-2/08-correo-transaccional/especificacion.md).

En este proyecto **la especificación es la fuente de verdad**. El código, las pruebas y la documentación
salen de ella. Si el código y la spec no coinciden, se corrige uno de los dos y se deja constancia en el
*Historial* de la spec.

## Flujo de trabajo

| # | Fase | Artefacto | Pregunta que responde | Aprueba |
| - | ---- | --------- | --------------------- | ------- |
| 0 | Constitución | [`constitucion.md`](constitucion.md) | ¿Qué reglas no se negocian en ningún sprint? | Equipo |
| 1 | Especificar | `especificacion.md` | **Qué** se construye y **por qué** (HU, criterios, reglas). Sin tecnología. | Product Owner |
| 2 | Planificar | `plan.md` | **Cómo** se construye (datos, API, pantallas, riesgos). | Equipo técnico |
| 3 | Desglosar | `tareas.md` | Pasos pequeños, cada uno ligado a un criterio `CA-##`. | Equipo |
| 4 | Implementar | código + pruebas | Primero la prueba que falla, después el código. | Revisión del PR |
| 5 | Verificar | sección *Verificación* de `tareas.md` | ¿Pasan todas las pruebas? ¿Se cumplen todos los criterios? | Product Owner |

Si un criterio falla o cambia el alcance, se vuelve a la fase 1: primero se corrige la spec y después el código.

## Estructura

```
specs/
├── README.md                ← este archivo
├── constitucion.md          ← principios del proyecto
├── backlog.md               ← HU de sprints futuros (aún sin especificar)
├── _plantillas/             ← copiar al crear una funcionalidad nueva
│   ├── especificacion.md
│   ├── plan.md
│   └── tareas.md
└── sprint-N/
    ├── README.md            ← objetivo, alcance, estado y matriz de trazabilidad
    └── NN-funcionalidad/
        ├── especificacion.md
        ├── plan.md
        └── tareas.md
```

## Convenciones

- **Identificadores.** Se reutilizan los de la documentación de requisitos: `HU-###` y `EPI-##` (hoja `BKL-G1` del backlog),
  `UR-##`, `RF-##-#`, `RNF-##` (matriz de requisitos) y `CU-##` (casos de uso de `SUMA-Diagramas_Actualizados_2026-12-18.eapx`, CU-01 a CU-47).
  Dentro de una spec, los criterios se numeran `CA-01`, `CA-02`… y cada uno cita el RF que cubre.
- **Criterios de aceptación** en formato *Dado / Cuando / Entonces*, verificables.
- **Todo criterio tiene una prueba**, y el nombre de la prueba cita el RF o la HU
  (p. ej. `t.test('RF-04-2: bloqueo de 15 minutos…')` en `backend/test/sprint.test.mjs`).
- **Estados de una spec:** `Borrador` → `Aprobada` → `En construcción` → `Implementada` → `Verificada`.
- **Decisiones abiertas** se anotan en la sección *Preguntas abiertas* de la spec y en el README del sprint.
- **Una funcionalidad puede agrupar varias HU** si comparten el modelo de datos.
- **Migraciones** por sprint en `backend/migraciones/sprintN-<tema>.sql`, idempotentes.

## Índice

| Sprint | Estado | Funcionalidades |
| ------ | ------ | --------------- |
| [Sprint 1](sprint-1/README.md) · HU-001 a HU-003 | Implementado y verificado | [Roles y permisos](sprint-1/01-roles-y-permisos/especificacion.md) · [Sesión y acceso](sprint-1/02-sesion-y-acceso/especificacion.md) · [Protección de datos](sprint-1/03-proteccion-datos/especificacion.md) |
| [Sprint 2](sprint-2/README.md) · HU-004 a HU-016 | Implementado (2026-11-29); contrato de la fuente institucional pendiente | [Recuperación de acceso](sprint-2/01-recuperacion-de-acceso/especificacion.md) · [Administración](sprint-2/02-administracion/especificacion.md) · [Interfaz](sprint-2/03-interfaz/especificacion.md) · [Referidos](sprint-2/04-referidos/especificacion.md) · [Registro y confirmación](sprint-2/05-registro-y-confirmacion/especificacion.md) · [Cuenta de la Cooperativa](sprint-2/06-cuenta-cooperativa/especificacion.md) |
| [Sprint 3](sprint-3/README.md) · HU-017 a HU-029, HU-052, HU-056 y HU-057 | Implementado (2026-11-29); aceptación del PO pendiente | [Invitación](sprint-3/01-invitacion/especificacion.md) · [Seguimiento y puntos](sprint-3/02-seguimiento-y-puntos/especificacion.md) · [Perfil y baja](sprint-3/03-configuracion-perfil/especificacion.md) · [Lista comercial](sprint-3/04-lista-comercial/especificacion.md) · [Campañas](sprint-3/05-campanias/especificacion.md) · [Saldo y reglas de puntos](sprint-3/06-puntos/especificacion.md) · [Privacidad y acuerdos](sprint-3/07-privacidad-y-acuerdos/especificacion.md) |
| [Sprint 4](sprint-4/README.md) · HU-030 a HU-043, HU-060, HU-061, HU-064 a HU-067, HU-070, HU-072 y HU-073 | Implementado (2026-12-07); aceptación del PO pendiente | [Campañas de premios](sprint-4/00-temporadas-y-puntos/especificacion.md) · [Niveles y ranking](sprint-4/01-niveles-y-ranking/especificacion.md) · [Ajuste de puntos](sprint-4/02-ajuste-de-puntos/especificacion.md) · [Insignias](sprint-4/03-insignias/especificacion.md) · [Retos](sprint-4/04-retos/especificacion.md) · [Trivia](sprint-4/05-trivia/especificacion.md) · [Capacitaciones](sprint-4/06-capacitaciones/especificacion.md) · [Talleres](sprint-4/07-talleres/especificacion.md) · [Encuestas](sprint-4/08-encuestas/especificacion.md) · [Inicio del socio](sprint-4/09-inicio-socio/especificacion.md) · [Asesor comercial](sprint-4/10-asesor-comercial/especificacion.md) · [Marcas aliadas](sprint-4/11-marcas-aliadas/especificacion.md) · [Juegos interactivos](sprint-4/12-juegos-interactivos/especificacion.md) · [Generación asistida con IA](sprint-4/13-generacion-asistida-ia/especificacion.md) |
| [Sprint 5](sprint-5/README.md) · HU-044 a HU-051, HU-053, HU-054, HU-058, HU-059, HU-062, HU-063, HU-068, HU-069, HU-071 y HU-074 a HU-076 | En curso: recompensas, comunidad y agencias implementadas; reportes en parte (falta el de referidos, en PDF y CSV); bienestar especificado; el resto por especificar | [Recompensas](sprint-5/01-recompensas/especificacion.md) · [Comunidad](sprint-5/02-comunidad/especificacion.md) · [Moderación previa](sprint-5/02-comunidad/moderacion-previa.md) · [Salud y bienestar](sprint-5/03-bienestar/especificacion.md) · [Reportes](sprint-5/06-reportes/especificacion.md) · [Agencias](sprint-5/13-agencias/especificacion.md) · [`backlog.md`](backlog.md) |

El reparto sigue la columna *Sprint* de la hoja `BKL-G1` (reorganizado el 2026-11-16). Los criterios `CA-##` que se
trasladaron de una spec a otra conservan su número original y el destino queda anotado en la spec de origen.

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. HU-055 es duplicada de HU-023/S3; HU-052, HU-056 y HU-057 pasaron a S3 el 2026-11-29. Los registros históricos conservan su fecha y las verificaciones pendientes conservan su estado.

## Copias de entrega

`entregables/especificaciones/` es una copia completa de esta colección (corte del 2026-12-18). `entregables/codigo/` conserva el corte del código del 2026-12-07. En la copia únicamente se ajustan los enlaces externos según la ubicación. Los ZIP de especificaciones y perfil se regeneran desde estas fuentes.

## Documentación de arquitectura y base de datos (2026-12-14)

- Base `suma` completa y conectada: `npm run db:completa` (idempotente) deja 46 tablas, 13 migraciones y datos de demostración; el backend responde `/api/v1/health` contra ella.
- Documentación: `docs/ARQUITECTURA.md` (matriz de 13 dimensiones, 8 ADR, vistas 4+1), `docs/arquitectura/arquitectura-suma.png`, `docs/base-de-datos/` (README, `esquema.sql`, `modelo-datos.png`) y `README.md` ampliado.
