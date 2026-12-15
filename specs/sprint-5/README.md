# Sprint 5 · Recompensas, comunidad y reportes

Estado: en curso. Historias: HU-044 a HU-051, HU-053, HU-054, HU-058, HU-059, HU-062, HU-063 (reorganización del 2026-11-29), HU-068, HU-069 y HU-071 (reunión con la Cooperativa del 2026-12-05) y HU-074 (agencias cercanas, agregada el 2026-12-07). HU-052, HU-056 y HU-057 pasaron al [Sprint 3](../sprint-3/README.md) porque ya están construidas y probadas; su spec está en [`sprint-3/07-privacidad-y-acuerdos`](../sprint-3/07-privacidad-y-acuerdos/especificacion.md). HU-070 (generación asistida con IA) se adelantó al [Sprint 4](../sprint-4/13-generacion-asistida-ia/especificacion.md).

| Funcionalidad | Historias | Spec | Plan | Tareas | Estado |
| --- | --- | --- | --- | --- | --- |
| Recompensas | HU-044, HU-045, HU-046, HU-058 | [spec](01-recompensas/especificacion.md) | — | — | Implementada y verificada el 2026-12-15; falta la aceptación del PO |
| Comunidad | HU-047 a HU-050 | [spec](02-comunidad/especificacion.md) | — | — | Implementada y verificada el 2026-12-15; falta la aceptación del PO |
| Indicadores y reportes | HU-054 | [spec](06-reportes/especificacion.md) | — | — | Implementada y verificada el 2026-12-15; falta la aceptación del PO |
| Bienestar, soporte, búsqueda global y mediciones | HU-051, HU-053, HU-059, HU-063 | Por especificar | — | — | Planificadas |
| Moderación previa de la comunidad (adelantada) | HU-048, HU-050 | [spec](02-comunidad/moderacion-previa.md) | — | — | Implementada y probada el 2026-11-29; en uso en el muro desde el 2026-12-15 |
| Cupones de convenios «desliza para usar» | HU-068 | Por especificar | — | — | Planificada · UR-60 · RF-58 |
| Beneficios en ahorro e inversión con puntos | HU-069 | Por especificar | — | — | Planificada · UR-61 · RF-59 |
| Términos de puntos, canjes y contacto comercial | HU-071 | Por especificar | — | — | Planificada · UR-52 · RF-47-5 |
| Agencias cercanas | HU-074 | Por especificar | — | — | Construida en el Sprint 3; falta su spec, pruebas y aceptación · UR-62 · RF-60 · RNF-29 |

## HU-074 · Agencias cercanas

La búsqueda de agencias se construyó en el Sprint 3 (Mi cuenta y seguimiento de la invitación) sin historia ni requisito propio. En este sprint se especifica, se prueba y se somete a aceptación:

- Lista oficial de 14 agencias (Loja, Zamora Chinchipe, El Oro, Santo Domingo de los Tsáchilas, Manabí y Pichincha) con dirección, horario y teléfono, tomada del sitio de la Cooperativa (consultado el 2026-12-04).
- Primero las de la provincia del perfil; búsqueda desde 2 letras sin tildes ni mayúsculas; orden por cercanía solo con permiso, sin enviar ni guardar la ubicación (RNF-29); «Cómo llegar» y llamada con 1 toque.
- Código: `frontend/src/app/shared/agencias/agencias.ts` y `agencias-cercanas.component.ts`.

Las demás historias se conservan en [backlog](../backlog.md).

## Referencias vigentes

Actualización documental del 22 de noviembre de 2026. Consultar [la matriz de trazabilidad](../TRAZABILIDAD.md) para identificadores, épicas, sprints y modelo UML. HU-055 es duplicada de HU-023/S3; HU-052, HU-056 y HU-057 pasaron a S3 el 2026-11-29. Los requisitos de HU-068 a HU-074 se asignaron el 2026-12-07 en `entregables/DocumentacionResumenRequisitos (1) (1).xlsx`. Los registros históricos conservan su fecha y las verificaciones pendientes conservan su estado.
