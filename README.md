# SUMA · Plataforma de referidos y fidelización

SUMA es la plataforma de referidos y fidelización de la Cooperativa de Ahorro y Crédito Padre Julián Lorente. Un socio invita a otras personas, gana puntos cuando abren su cuenta, sube de nivel, aprende, juega y accede a beneficios de la Cooperativa.

**Stack:** Angular 22 (PWA) · Node.js 24 + NestJS 12 sobre Express 5 · PostgreSQL 16. Sin Docker.

![Arquitectura de SUMA](docs/arquitectura/arquitectura-suma.png)

## Qué hace

| Área | Funcionalidad |
| ---- | ------------- |
| Acceso | Registro con confirmación por correo, inicio de sesión, recuperación de contraseña, segundo factor para roles que lo requieren, sesión con vencimiento a los 15 minutos |
| Referidos | Enlace e invitación (WhatsApp, Facebook, QR), vinculación y **validación automática** contra la réplica institucional con reintentos; hasta confirmarse, la persona aparece como «Referido» y no como socio |
| Puntos y campañas | Saldo y movimientos, temporadas, campañas con reglas, vencimiento y avisos |
| Gamificación (Sprint 4) | Niveles, insignias, retos, muro de la comunidad |
| Aprendizaje (Sprint 4) | Capacitaciones con evaluación y certificado, talleres con inscripción y valoración, trivia |
| Juegos e IA (Sprint 5, en curso) | Juegos interactivos y borradores asistidos por IA que el gestor revisa antes de publicar |
| Comercial | Productos de la Cooperativa, solicitud de contacto, bandeja del asesor, convenios |
| Administración | Usuarios, roles y permisos por módulo, configuración, bitácora inmutable, reportes |

## Estado por sprint

| Sprint | Contenido | Estado |
| ------ | --------- | ------ |
| 1 | Roles, menú por rol, sesión, protección de datos | Entregado |
| 2 | Registro, vinculación, invitaciones, perfil y cuenta cooperativa | Entregado |
| 3 | Campañas, saldo e historial de puntos, reglas | Entregado |
| 4 | Gamificación, aprendizaje, asesor comercial | Entregado (cierre 15 de dic.) |
| 5 | Juegos, IA, cupones y beneficios | En curso (entrega 22 de dic.) |

Después: pruebas de SonarQube, usabilidad y accesibilidad (5 de enero), documentación final (12 de enero) y presentación al usuario (19 de enero).

## Arquitectura

Monolito modular en tres niveles: el cliente (PWA en Angular), la aplicación (API REST en Node.js con NestJS) y los datos (PostgreSQL más archivos en disco). El detalle completo, siguiendo la *Guía de decisiones de arquitectura de software* (FIS), está en **[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)**.

| Dimensión | Decisión |
| --------- | -------- |
| Estructura | Monolito modular (un solo backend desplegable) |
| Organización | Capas: rutas → dominio → infraestructura |
| Interacción | Petición/respuesta y tareas programadas internas (cada minuto) |
| Integración | REST con el navegador; adaptadores para la fuente institucional, correo SMTP, IA y archivos |
| Partición | SPA/PWA desacoplada del servidor |
| Persistencia | PostgreSQL 16 único; cifrado AES-256-GCM; bitácora inmutable |
| Diseño interno y patrones | Dominio aislado con adaptadores (Adapter); cadena de proveedores de IA |
| Despliegue | Tres niveles, servidor propio, instalación directa (sin contenedores) |
| Seguridad | Autorización en el servidor, cookie `httpOnly`, hash con sal, 2FA, límites de intentos |

Matriz completa de 13 dimensiones, 8 registros de decisión (ADR), vistas 4+1 y trazabilidad requisito → decisión → evidencia: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Base de datos

PostgreSQL 16, base `suma`: 46 tablas, 51 relaciones y 13 migraciones (Sprints 1 a 5).

![Modelo de datos](docs/base-de-datos/modelo-datos.png)

Documentación, tablas por módulo y cuentas de prueba: [docs/base-de-datos/README.md](docs/base-de-datos/README.md) · esquema: [esquema.sql](docs/base-de-datos/esquema.sql).

## Cómo ejecutarla

Requisitos: **Node.js 24+** y **PostgreSQL 14+** (probado con 16). No usa Docker, Redis ni SQLite.

```powershell
# 1) Backend: instalar, crear la base y cargarla completa (una sola vez)
cd backend
npm ci
$env:PGADMIN_URL="postgresql://postgres:TU_CLAVE@localhost:5432/postgres"
npm run db:crear
npm run db:completa

# 2) Backend: compilar e iniciar (http://localhost:3000)
npm run build
npm run start:local

# 3) Frontend, en otra terminal (http://localhost:4200)
cd ../frontend
npm ci
npm start
```

Atajos en Windows: `INICIAR-POSTGRES.cmd` y `DETENER-POSTGRES.cmd` controlan el servicio de PostgreSQL; `INICIAR-SUMA.cmd` prepara todo, verifica el correo y abre el navegador (`scripts/iniciar.ps1` admite los modos `Todo`, `Backend` y `Frontend`, y `-CorreoReal`). El laboratorio de 3 PC y la configuración del correo están en [docs/LABORATORIO.md](docs/LABORATORIO.md) y [docs/CORREO-TRANSACCIONAL.md](docs/CORREO-TRANSACCIONAL.md).

### Variables de entorno principales (`backend/.env`)

| Variable | Uso |
| -------- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL (por defecto `postgresql://suma:suma_dev@localhost:5432/suma`) |
| `FRONTEND_URL` | Origen permitido por CORS y por la verificación de origen |
| `SUMA_DATA_KEY` | Clave de cifrado de datos personales (obligatoria en producción) |
| `SMTP_*` | Servidor de correo para códigos y avisos |
| `SEED_DEMO`, `SUMA_ADMIN_DEMO_EMAIL` | Datos y administrador de demostración (solo laboratorio) |
| `IA_PROVEEDORES` y claves | Orden y credenciales de los proveedores de IA |
| `SUMA_ARCHIVOS_DIR` | Carpeta de los materiales de capacitación |

No subas `backend/.env` ni claves al repositorio.

## Pruebas

```powershell
cd backend
npm test            # API y correo contra PostgreSQL (esquema aislado por prueba)
npm run lint
cd ../frontend
npm test            # pruebas de la web
npm run lint
npm run build
```

## Estructura del repositorio

```text
backend/      API (NestJS), dominio, infraestructura, migraciones, scripts y pruebas
frontend/     Aplicación Angular (core, shared, layout, features)
specs/        Especificaciones por sprint (SDD) y constitución del proyecto
docs/         Arquitectura, base de datos, laboratorio, auditorías y trazabilidad
entregables/  Documento de visión, diagramas UML, trazabilidad y guiones de defensa
scripts/      Arranque en Windows
```

## Documentación

- **Especificaciones (SDD), fuente de verdad del producto:** [specs/README.md](specs/README.md) · [constitución](specs/constitucion.md) · [trazabilidad](specs/TRAZABILIDAD.md)
- **Arquitectura:** [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) · **Base de datos:** [docs/base-de-datos/README.md](docs/base-de-datos/README.md)
- **Revisión de la primera auditoría (2026-11-26):** [Validación automática de asociados y referidos](specs/validacion-automatica.md). Implementada y probada el 2026-11-29; falta el contrato definitivo de la fuente con la Cooperativa.
- **Sprint 3 (HU-017 a HU-029):** [specs/sprint-3](specs/sprint-3/README.md)
- **Cómo ejecutarla y montar el laboratorio de 3 PC:** [docs/LABORATORIO.md](docs/LABORATORIO.md)
- **HU-001, HU-002 y HU-003 (roles, menú por rol, sesión):** [docs/SPRINT1-HU-001-002-003.md](docs/SPRINT1-HU-001-002-003.md) · **Trazabilidad del Sprint 1:** [docs/CORRECCIONES-AUDITORIA-SPRINT1.md](docs/CORRECCIONES-AUDITORIA-SPRINT1.md)
- **Trazabilidad del Sprint 2:** [docs/TRAZABILIDAD-SPRINT2.md](docs/TRAZABILIDAD-SPRINT2.md) · [specs/sprint-2](specs/sprint-2/README.md)
- **Documento de visión con diagramas:** [Anexo 02](entregables/Anexo_02_-_Documento_Vision_Proyecto_PRG%20(con%20diagramas).docx)
- **Diagramas UML:** [modelo editable](entregables/SUMA-Diagramas_Actualizados_2026-12-07.eapx), [PDF con casos y clases](entregables/SUMA-Casos-de-uso-y-clases-Auditoria1.pdf) e [índice de diagramas SVG](entregables/diagramas/Revision-auditoria-1/index.html). Las secuencias y actividades manuales anteriores están marcadas como históricas.
- **Clases:** [CRC en Word](entregables/SUMA-CRC-Clases.docx) y [diagrama único ampliable](entregables/SUMA-Clases-Unificado.pdf).
