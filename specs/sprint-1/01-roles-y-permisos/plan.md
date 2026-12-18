# Plan técnico · Roles, permisos y menú según el rol

Especificación: [`especificacion.md`](especificacion.md) · Estado: Implementado

## 1. Chequeo contra la constitución

| Principio | ¿Se cumple? | Nota |
| --------- | ----------- | ---- |
| II. Nada quemado | Sí | Roles, módulos y permisos en BD; `catalogo-inicial.mjs` solo es semilla (`ON CONFLICT DO NOTHING`) |
| III. Seguridad | Sí | Permisos leídos en cada petición en el servidor; un rol nuevo no puede tener `alcanceGlobal` |
| IV. Trazabilidad | Sí | `Rol creado`, `Rol actualizado`, `Permisos actualizados`, `Rol eliminado` en `Actividad` |
| V. Prueba por criterio | Sí | Ver §7 |
| VI. Accesibilidad | Sí | Menú desplegable bajo 768 px (`panel.css`), barra inferior en la comunidad |
| VII. Arquitectura | Sí | Reglas en `dominio/acceso.mjs`; guards y `loadComponent` en el frontend |

## 2. Modelo de datos

Migración `backend/migraciones/sprint1-roles.sql` (+ `RolPermiso` en `sprint1.sql`):

| Tabla | Columnas clave |
| ----- | -------------- |
| `Rol` | `clave` (PK), `nombre`, `descripcion`, `sistema`, `requiereSegundoFactor`, `alcanceGlobal`, `interfaz` (`COMUNIDAD`/`ADMINISTRACION`), `disponibles` (JSON), `obligatorios` (JSON), `creadoEn` |
| `Modulo` | `clave` (PK), `etiqueta`, `grupo`, `icono`, `orden`, `ambito` (`ADMIN`/`COMUN`), `disponible` |
| `RolPermiso` | `rol` (PK), `modulos` (JSON con los módulos asignados hoy) |

Semilla: `backend/src/modulos/accesos/dominio/catalogo-inicial.mjs` (16 módulos, 3 roles).

## 3. API

| Método | Ruta | Módulo requerido | Respuestas |
| ------ | ---- | ---------------- | ---------- |
| GET | `/api/v1/modulos` | `roles` | 200 |
| GET | `/api/v1/roles` | `roles` | 200 |
| GET | `/api/v1/roles/opciones` | `usuarios` | 200 |
| POST | `/api/v1/roles` | `roles` | 201 · 400 (clave inválida, módulo de administración) · 403 · 409 (duplicado) |
| PUT | `/api/v1/roles/:rol` | `roles` | 200 · 400 · 403 · 404 |
| DELETE | `/api/v1/roles/:rol` | `roles` | 200 · 409 (rol del sistema o en uso) |
| GET | `/api/v1/auth/me` | sesión | 200 con `rol`, `modulos`, `menu`, `interfaz`, `esAdmin` |

Autorización: `admin(req, modulo)` / `current(req)` en `modulos/accesos/aplicacion/sesiones.mjs` consultan `RolPermiso` + `Rol.alcanceGlobal` en cada petición.

## 4. Dominio

`backend/src/modulos/accesos/dominio/acceso.mjs`:

- `Rol.crear({...}, catalogo)` — valida la clave (mayúsculas, sin espacios), fija `alcanceGlobal=false` y `sistema=false`.
- `Rol#validarPermisos(modulos, catalogo)` — exige los obligatorios, limita a los disponibles y rechaza
  módulos `ambito='ADMIN'` si el rol no tiene alcance global.
- `Modulo#esDeAdministracion`.
- `INTERFACES = ['COMUNIDAD', 'ADMINISTRACION']`.

## 5. Frontend

| Pantalla / componente | Ruta | Guard | Archivos |
| --------------------- | ---- | ----- | -------- |
| Roles y permisos | `/panel/roles` | `authGuard` + `moduloGuard` | `features/administracion/roles.page.ts` |
| Panel administrativo | `/panel` | `authGuard`, `esAdminMatch` | `layout/shell.component.*` |
| Interfaz del socio | `/panel` | `authGuard`, `interfazMatch('COMUNIDAD')` | `layout/comunidad-shell.component.*` |
| Acceso denegado | `/panel/acceso-denegado` | — | `features/ayuda/acceso-denegado.page.ts` |
| Módulo aún no construido | `/panel/:modulo` | `moduloGuard` | `features/ayuda/proximamente.page.ts` |
| Guards | — | — | `core/auth/guards.ts`, `core/auth/session.store.ts` |

El menú se dibuja con `menu` que entrega el servidor; el frontend no compara nombres de rol.

## 6. Bitácora

| Acción | `datos` |
| ------ | ------- |
| `Rol creado` | clave y nombre del rol |
| `Permisos actualizados` | rol y módulos asignados |
| `Rol actualizado` / `Usuario actualizado` | `objetivoId`, `rolAnterior`, `rolNuevo`, `activo` |
| `Rol eliminado` | clave del rol |

## 7. Estrategia de pruebas

| Criterio | Prueba (`backend/test/sprint.test.mjs`) |
| -------- | --------------------------------------- |
| CA-01, CA-07, CA-10, CA-11 | `RF-08-1 / RF-08-4: 3 roles y acceso denegado en servidor` |
| CA-02, CA-03, CA-04, CA-06, CA-08 | `HU-001: roles y permisos se crean, editan y eliminan sin tocar el código` |
| CA-05 | `RF-08: permisos por rol se aplican de inmediato` |
| CA-08, CA-09 | `RF-04-1 / RNF-06: …` (comprueba `menu` e `interfaz` del socio) |
| CA-12 | `RF-14 / RF-14-2 / RF-42: configuración y bitácora completa` (`rolNuevo`, `objetivoId`) |
| CA-10 (frontend) | `frontend/src/app/features/features.spec.ts` (guards, menú por rol) · `e2e/smoke.cjs` (móvil 390 px) |

## 8. Decisiones y riesgos

| Decisión | Alternativas descartadas | Motivo |
| -------- | ------------------------ | ------ |
| RBAC: permisos por rol | Permisos por usuario | Lo pide el comentario de la HU ("Roles") y es más simple de auditar |
| Autorizar por `alcanceGlobal` y módulo | `rol === 'ADMIN'` | Permite roles nuevos sin tocar código |
| Semilla que nunca pisa cambios | Migración con datos fijos | Respeta lo que el administrador ya configuró |
| Experiencia según `Rol.interfaz` | Según el nombre del rol | Un rol nuevo elige su experiencia |

<!-- TRAZABILIDAD-VIGENTE -->
## Trazabilidad vigente al 22 de noviembre de 2026

| Referencia | Valor |
| --- | --- |
| Sprint planificado | 1 |
| Historias | HU-001 · HU-002 |
| Épicas de BKL-G1 | EPI-01 |
| Requisitos de usuario | UR-04 |
| Requisitos funcionales | RF-08 · RF-08-1 · RF-08-2 · RF-08-3 · RF-08-4 · RF-08-5 |
| Requisitos no funcionales | RNF-13 · RNF-15 · RNF-18 |
| Casos de uso | CU-16 Gestionar roles y permisos · CU-17 Gestionar usuarios de la plataforma · CU-02.4 Cargar el menú y los permisos del rol (include de CU-02) |
| Diagram_ID de comportamiento | 63 Sequence; 64 Activity; 65 Sequence; 66 Activity; 67 Sequence; 68 Activity |
| Modelo UML vigente | [SUMA-Diagramas_Vistas.eapx](../../../entregables/SUMA-Diagramas_Vistas.eapx) |
| Registro general | [Matriz completa de las 61 historias](../../TRAZABILIDAD.md) |

La construcción adelantada no cambia el sprint planificado. Los CA conservan sus identificadores y se interpretan junto con la ruta de esta especificación. Las pruebas y tareas conservan su evidencia; esta actualización documental no acredita verificaciones nuevas.
<!-- /TRAZABILIDAD-VIGENTE -->
