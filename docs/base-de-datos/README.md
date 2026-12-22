# Base de datos de SUMA

PostgreSQL 16, base `suma`, usuario `suma` (puerto 5432, solo local). El backend se conecta con la variable `DATABASE_URL` de `backend/.env`.

![Modelo de datos](modelo-datos.png)

*Modelo de datos: 55 tablas y 67 relaciones. Esquema completo: [esquema.sql](esquema.sql). La imagen es anterior a `VerificacionCooperativa` y a las tablas de recompensas y comunidad.*

## Dejarla completa y lista

```powershell
cd backend
npm run db:crear      # una sola vez: crea usuario y base (necesita PGADMIN_URL)
npm run db:completa   # migraciones + datos de partida + demostración
```

`npm run db:completa` ([base-completa.mjs](../../backend/scripts/base-completa.mjs)) es **idempotente**: se puede repetir sin duplicar datos. Hace lo siguiente:

1. Aplica las 23 migraciones pendientes (Sprints 1 a 5) y los datos de partida (roles, módulos, configuración).
2. Siembra referidos de demostración, niveles, insignias, retos, capacitaciones, talleres, trivia, juegos, productos, convenios, premios y publicaciones oficiales.
3. Carga una réplica institucional de demostración si no hay ninguna.
4. Imprime el resumen de conexión (sin contraseña), tablas, relaciones y filas por grupo, y las cuentas de prueba.

Se niega a ejecutarse con `NODE_ENV=production`.

## Cuentas de prueba

Contraseña de todas: `Suma2026!` (solo laboratorio).

| Rol | Correo |
| --- | ------ |
| Administrador | admin@suma.ec (o el definido en `SUMA_ADMIN_DEMO_EMAIL`) |
| Gestor | gestor@suma.ec |
| Socio | socio@suma.ec · jorge@suma.ec · maria@suma.ec |
| Asesor comercial | asesor@suma.ec |

## Tablas por módulo

| Módulo | Tablas |
| ------ | ------ |
| Acceso, roles y privacidad | Usuario, Rol, RolPermiso, Modulo, Sesion, DosFactor, Recuperacion, ConfirmacionCorreo, CambioCorreo, AvisoPrivacidad, AceptacionTerminos, Configuracion |
| Referidos y validación | Referido, ValidacionCuenta, VerificacionCooperativa, CargaInstitucional, RegistroInstitucional |
| Puntos, campañas y logros | TemporadaPuntos, Campania, MovimientoPuntos, Nivel, Insignia, InsigniaUsuario, Reto, RetoCumplido |
| Aprendizaje, talleres y juegos | Capacitacion, ModuloCapacitacion, MaterialCapacitacion, PreguntaCapacitacion, InscripcionCapacitacion, IntentoCapacitacion, Certificado, Archivo, Taller, InscripcionTaller, Valoracion, PreguntaTrivia, PartidaTrivia, Juego, PartidaJuego, FuenteIA |
| Recompensas | Premio, Canje, PremioFavorito, MetaCanje |
| Comunidad | Publicacion, Comentario, Reaccion, ReporteContenido |
| Comercial y operación | ProductoCooperativa, SolicitudContacto, Convenio, Notificacion, Actividad, SumaMigracion |

## Reglas que la base garantiza

- **Datos personales cifrados** (correo, celular, cédula, fecha de nacimiento) con AES-256-GCM y búsqueda por índice HMAC; la clave es `SUMA_DATA_KEY`.
- **Bitácora inmutable:** `Actividad` rechaza `UPDATE` y `DELETE` mediante el trigger `bitacora_inmutable`.
- **Saldo de puntos** = suma de `MovimientoPuntos`; no se guarda aparte.
- **Migraciones** en `backend/migraciones/sprintN-tema.sql`, idempotentes y registradas en `SumaMigracion`. No se editan las ya publicadas.

## Respaldo y restauración

```powershell
cd backend
npm run db:respaldo
```

Genera un respaldo con `pg_dump`. En Windows, `pg_dump.exe` está en `C:\Program Files\PostgreSQL\16\bin` y puede no estar en el `PATH`. La programación diaria y la prueba de restauración siguen planificadas (RNF-08, RNF-09).
