# SUMA · Backend

API REST de SUMA en Node.js 24 sobre PostgreSQL.

## Estructura

| Carpeta / archivo | Qué contiene |
| --- | --- |
| `src/main.ts` | Arranque con NestJS: cabeceras de seguridad (helmet), CORS y montaje de la API en `/api/v1`. |
| `src/app.module.ts` | Módulo raíz de Nest (observabilidad opcional con NestJS Observe). |
| `src/api.mjs` | Arma la aplicación: crea cada módulo y le entrega lo que necesita. No tiene rutas ni consultas. |
| `src/modulos/<módulo>/` | Un área: accesos, referidos, puntos, aprendizaje, comunidad, administración y sistema. Cada tabla es de un solo módulo. |
| `src/modulos/<módulo>/` | Los siete son hexagonales (ADR-14): `dominio/` (reglas), `aplicacion/` (casos de uso y `puertos.mts`, con las interfaces que cumplen los repositorios), `rutas/` (HTTP), `repositorios/` (SQL) y `modulo.mjs`, que los conecta y define qué pueden usar los demás. `arquitectura.test.mjs` vigila que cada capa importe solo lo permitido. |
| `src/modulos/<módulo>/dominio/` | Reglas de negocio (Rol, Usuario, Referido…), sin framework, base de datos ni red. |
| `src/comun/` | Lo que usan todos: entrada HTTP, validación de campos, bitácora, avisos, cifrado y fechas. |
| `src/database.mjs` | Acceso a PostgreSQL con SQL parametrizado (`pg`), cifrado de datos personales y aplicación de migraciones. |
| `src/infraestructura/` | Adaptadores externos: correo SMTP, la API de la Cooperativa (`cooperativa-api.mjs`) y la fuente institucional para la validación automática (`fuente-institucional.mjs`, RNF-24). |
| `cooperativa-api/` | API simulada de la Cooperativa: proceso aparte con su propio esquema, cargado desde `datos/*.csv`. Ver [API-COOPERATIVA.md](../docs/API-COOPERATIVA.md). |
| `migraciones/` | Cambios de esquema por sprint (`sprintN-tema.sql`), idempotentes. Se aplican una sola vez al iniciar. |
| `scripts/` | Tareas de operación: crear la base, migrar, cuentas de prueba, administrador, respaldo, correo. |
| `test/` | Pruebas de integración contra PostgreSQL (cada prueba usa un esquema aislado). |

## Comandos

```bash
npm ci
npm run db:crear      # crea usuario y base (necesita PGADMIN_URL)
npm run db:init       # aplica migraciones y datos de partida
npm run build
npm run start:local   # API en http://localhost:3000
npm run db:replica -- corte.csv REF-001   # carga un corte de la réplica institucional (RF-50)
npm run cooperativa:api        # API simulada de la Cooperativa en http://localhost:4100
npm run cooperativa:reiniciar  # la vuelve a cargar desde los CSV
npm test              # pruebas de la API y de correo
npm run tipos         # repositorios y casos de uso respetan los puertos
npm run lint
```

Para agregar una tabla o columna: crea `migraciones/sprintN-tema.sql` y añade su nombre a la lista
`MIGRACIONES` de `src/database.mjs`. No edites migraciones ya publicadas.

Guía completa (una PC y instalación en varios equipos): [docs/LABORATORIO.md](../docs/LABORATORIO.md).
