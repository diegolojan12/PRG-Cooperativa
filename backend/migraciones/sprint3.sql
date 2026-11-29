-- Sprint 3 (HU-015, HU-016, HU-020 a HU-029) y revisión de la primera auditoría (2026-11-26).
-- Validación automática contra la base institucional, campañas, saldo e historial de puntos.
-- Idempotente: se aplica una sola vez con npm run db:init.

-- RF-50-1 / RNF-23 / RNF-24: réplica autorizada de la base institucional, solo con huellas.
-- No guarda saldos, movimientos ni números de cuenta en claro.
CREATE TABLE IF NOT EXISTS "CargaInstitucional" (
  id SERIAL PRIMARY KEY,
  referencia TEXT NOT NULL,
  "fechaCorte" TEXT NOT NULL,
  "cargadoEn" TEXT NOT NULL,
  registros INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS "RegistroInstitucional" (
  "cuentaIndice" TEXT PRIMARY KEY,
  "tipoCuenta" TEXT NOT NULL CHECK ("tipoCuenta" IN ('ahorros', 'corriente')),
  "titularIndice" TEXT NOT NULL,
  "correoIndice" TEXT,
  habilitada BOOLEAN NOT NULL,
  "cargaId" INTEGER NOT NULL REFERENCES "CargaInstitucional"(id)
);

-- RF-05-3 / RF-05-4 / RF-50-2: cada solicitud de vinculación y su evidencia; una sola pendiente por usuario.
CREATE TABLE IF NOT EXISTS "ValidacionCuenta" (
  id SERIAL PRIMARY KEY,
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  "tipoCuenta" TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'APROBADO', 'RECHAZADO')),
  "tipoCausa" TEXT CHECK ("tipoCausa" IN ('REQUISITO', 'TECNICA', 'INCUMPLIMIENTO')),
  causa TEXT,
  intentos INTEGER NOT NULL DEFAULT 0,
  "ultimoIntento" TEXT,
  "siguienteReintento" TEXT,
  "reglaVersion" TEXT,
  "fuenteReferencia" TEXT,
  "fuenteFecha" TEXT,
  "creadoEn" TEXT NOT NULL,
  "resueltoEn" TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS validacion_pendiente_unica ON "ValidacionCuenta"("usuarioId") WHERE estado = 'PENDIENTE';
CREATE INDEX IF NOT EXISTS validacion_reintento ON "ValidacionCuenta"("siguienteReintento") WHERE estado = 'PENDIENTE';
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "titularIndice" TEXT;
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "cuentaCausa" TEXT;

-- Las solicitudes que esperaban la revisión manual pasan a la validación automática.
INSERT INTO "ValidacionCuenta" ("usuarioId","tipoCuenta",estado,"tipoCausa",causa,"siguienteReintento","creadoEn")
SELECT u.id, COALESCE(u."tipoCuenta", 'ahorros'), 'PENDIENTE', 'TECNICA', 'En espera de la primera validación automática.',
  to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  COALESCE(u."cuentaSolicitadaEn", to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
FROM "Usuario" u
WHERE u."cuentaEstado" = 'PENDIENTE' AND u.cuenta IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "ValidacionCuenta" v WHERE v."usuarioId" = u.id AND v.estado = 'PENDIENTE');

-- RF-11-3 / RF-11-4 / HU-020: causa del estado del referido, intentos y una sola relación aprobada por persona.
ALTER TABLE "Referido" ADD COLUMN IF NOT EXISTS causa TEXT;
ALTER TABLE "Referido" ADD COLUMN IF NOT EXISTS "tipoCausa" TEXT;
ALTER TABLE "Referido" ADD COLUMN IF NOT EXISTS intentos INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Referido" ADD COLUMN IF NOT EXISTS "ultimoIntento" TEXT;
ALTER TABLE "Referido" ADD COLUMN IF NOT EXISTS "siguienteReintento" TEXT;
ALTER TABLE "Referido" ADD COLUMN IF NOT EXISTS "campaniaId" INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS referido_usuario_aprobado ON "Referido"("usuarioId")
  WHERE estado = 'APROBADO' AND "eliminadoEn" IS NULL AND "usuarioId" IS NOT NULL;

-- RF-39-2: una sola notificación por evento y destinatario.
ALTER TABLE "Notificacion" ADD COLUMN IF NOT EXISTS clave TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS notificacion_clave ON "Notificacion"(clave);

-- HU-025 a HU-027 (RF-13): campañas de referidos.
CREATE TABLE IF NOT EXISTS "Campania" (
  id SERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  inicio TEXT NOT NULL,
  fin TEXT NOT NULL,
  provincias TEXT NOT NULL,
  "puntosSocio" INTEGER NOT NULL CHECK ("puntosSocio" BETWEEN 1 AND 10000),
  "puntosReferido" INTEGER NOT NULL CHECK ("puntosReferido" BETWEEN 1 AND 10000),
  estado TEXT NOT NULL DEFAULT 'BORRADOR' CHECK (estado IN ('BORRADOR', 'ACTIVA', 'PAUSADA', 'FINALIZADA')),
  "creadoPor" INTEGER REFERENCES "Usuario"(id),
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL,
  "activadaEn" TEXT,
  "finalizadaEn" TEXT,
  CHECK (fin > inicio)
);
CREATE INDEX IF NOT EXISTS campania_estado ON "Campania"(estado);

-- HU-028 (RF-12-3): historial legible y consulta por usuario del más reciente al más antiguo.
ALTER TABLE "MovimientoPuntos" ADD COLUMN IF NOT EXISTS detalle TEXT;
ALTER TABLE "MovimientoPuntos" ADD COLUMN IF NOT EXISTS "campaniaId" INTEGER REFERENCES "Campania"(id);
CREATE INDEX IF NOT EXISTS movimiento_usuario_fecha ON "MovimientoPuntos"("usuarioId", fecha DESC);

-- Módulos nuevos en bases existentes: Campañas (administración) y Mis puntos (socio).
UPDATE "RolPermiso" SET modulos = (modulos::jsonb || '["campanias"]'::jsonb)::text
  WHERE rol = 'ADMIN' AND NOT (modulos::jsonb ? 'campanias');
UPDATE "RolPermiso" SET modulos = (modulos::jsonb || '["puntos"]'::jsonb)::text
  WHERE rol = 'SOCIO' AND NOT (modulos::jsonb ? 'puntos');
UPDATE "Rol" SET disponibles = (disponibles::jsonb || '["puntos"]'::jsonb)::text
  WHERE clave = 'SOCIO' AND NOT (disponibles::jsonb ? 'puntos');
