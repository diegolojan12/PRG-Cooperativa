-- Sprint 4 (HU-030 a HU-043, HU-060, HU-061, HU-064 a HU-067): campañas de premios, niveles, insignias,
-- retos, trivia, capacitaciones, talleres, encuestas, asesor comercial y marcas aliadas.
-- Se aplica una sola vez con npm run db:init.

-- HU-064: campañas de premios (temporadas) con reinicio del saldo canjeable.
CREATE TABLE IF NOT EXISTS "TemporadaPuntos" (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  inicio TEXT NOT NULL,
  fin TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'ABIERTA' CHECK (estado IN ('ABIERTA', 'CERRADA')),
  "cerradaEn" TEXT,
  CHECK (fin > inicio)
);
CREATE UNIQUE INDEX IF NOT EXISTS temporada_abierta ON "TemporadaPuntos"(estado) WHERE estado = 'ABIERTA';
ALTER TABLE "MovimientoPuntos" ADD COLUMN IF NOT EXISTS "temporadaId" INTEGER REFERENCES "TemporadaPuntos"(id);
CREATE INDEX IF NOT EXISTS movimiento_temporada ON "MovimientoPuntos"("temporadaId", "usuarioId");
-- HU-060: el ajuste administrativo puede restar puntos; el resto de actividades solo suma.
ALTER TABLE "MovimientoPuntos" DROP CONSTRAINT IF EXISTS "MovimientoPuntos_cantidad_check";
ALTER TABLE "MovimientoPuntos" ADD CONSTRAINT movimiento_cantidad CHECK (cantidad >= 0 OR actividad IN ('AJUSTE', 'CANJE'));

-- HU-030 / HU-031: escala de niveles.
CREATE TABLE IF NOT EXISTS "Nivel" (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  umbral INTEGER NOT NULL UNIQUE CHECK (umbral >= 0),
  orden INTEGER NOT NULL
);

-- HU-033 / HU-034: insignias.
CREATE TABLE IF NOT EXISTS "Insignia" (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  icono TEXT NOT NULL,
  "tipoLogro" TEXT NOT NULL,
  meta INTEGER NOT NULL CHECK (meta >= 1),
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  "creadoEn" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "InsigniaUsuario" (
  "insigniaId" INTEGER NOT NULL REFERENCES "Insignia"(id),
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  fecha TEXT NOT NULL,
  PRIMARY KEY ("insigniaId", "usuarioId")
);

-- HU-035 / HU-036: retos.
CREATE TABLE IF NOT EXISTS "Reto" (
  id SERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  actividad TEXT NOT NULL,
  meta INTEGER NOT NULL CHECK (meta BETWEEN 1 AND 1000),
  puntos INTEGER NOT NULL CHECK (puntos BETWEEN 1 AND 10000),
  inicio TEXT NOT NULL,
  fin TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'FINALIZADO')),
  "creadoEn" TEXT NOT NULL,
  CHECK (fin > inicio)
);
CREATE TABLE IF NOT EXISTS "RetoCumplido" (
  "retoId" INTEGER NOT NULL REFERENCES "Reto"(id),
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  fecha TEXT NOT NULL,
  PRIMARY KEY ("retoId", "usuarioId")
);

-- HU-037 / HU-038: trivia.
CREATE TABLE IF NOT EXISTS "PreguntaTrivia" (
  id SERIAL PRIMARY KEY,
  enunciado TEXT NOT NULL,
  opciones TEXT NOT NULL,
  correcta INTEGER NOT NULL,
  explicacion TEXT NOT NULL DEFAULT '',
  tema TEXT NOT NULL,
  dificultad TEXT NOT NULL,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "PartidaTrivia" (
  id SERIAL PRIMARY KEY,
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  preguntas TEXT NOT NULL,
  respuestas TEXT NOT NULL DEFAULT '[]',
  inicio TEXT NOT NULL,
  fin TEXT,
  aciertos INTEGER,
  puntos INTEGER
);
CREATE INDEX IF NOT EXISTS partida_usuario ON "PartidaTrivia"("usuarioId", inicio DESC);

-- HU-039 / HU-040: capacitaciones, archivos y certificados.
CREATE TABLE IF NOT EXISTS "Archivo" (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  tamano INTEGER NOT NULL CHECK (tamano BETWEEN 1 AND 52428800),
  clave TEXT NOT NULL UNIQUE,
  "creadoPor" INTEGER REFERENCES "Usuario"(id),
  "creadoEn" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "Capacitacion" (
  id SERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  tema TEXT NOT NULL,
  "duracionMin" INTEGER NOT NULL DEFAULT 30,
  estado TEXT NOT NULL DEFAULT 'BORRADOR' CHECK (estado IN ('BORRADOR', 'PUBLICADA', 'INACTIVA')),
  "puntajeMinimo" INTEGER NOT NULL DEFAULT 70 CHECK ("puntajeMinimo" BETWEEN 50 AND 100),
  aleatorio BOOLEAN NOT NULL DEFAULT FALSE,
  "mostrarRespuestas" BOOLEAN NOT NULL DEFAULT TRUE,
  "creadoPor" INTEGER REFERENCES "Usuario"(id),
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL,
  "publicadaEn" TEXT
);
CREATE TABLE IF NOT EXISTS "MaterialCapacitacion" (
  id SERIAL PRIMARY KEY,
  "capacitacionId" INTEGER NOT NULL REFERENCES "Capacitacion"(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  url TEXT,
  "archivoId" INTEGER REFERENCES "Archivo"(id),
  contenido TEXT,
  transcripcion TEXT NOT NULL DEFAULT '',
  orden INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS "PreguntaCapacitacion" (
  id SERIAL PRIMARY KEY,
  "capacitacionId" INTEGER NOT NULL REFERENCES "Capacitacion"(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  enunciado TEXT NOT NULL,
  opciones TEXT NOT NULL DEFAULT '[]',
  correctas TEXT NOT NULL DEFAULT '[]',
  tema TEXT NOT NULL,
  orden INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS "IntentoCapacitacion" (
  id SERIAL PRIMARY KEY,
  "capacitacionId" INTEGER NOT NULL REFERENCES "Capacitacion"(id),
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  respuestas TEXT NOT NULL,
  puntaje INTEGER NOT NULL,
  aprobado BOOLEAN NOT NULL,
  "temasRevisar" TEXT NOT NULL DEFAULT '[]',
  fecha TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS intento_usuario ON "IntentoCapacitacion"("usuarioId", "capacitacionId", fecha DESC);
CREATE TABLE IF NOT EXISTS "Certificado" (
  codigo TEXT PRIMARY KEY,
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  "capacitacionId" INTEGER NOT NULL REFERENCES "Capacitacion"(id),
  puntaje INTEGER NOT NULL,
  fecha TEXT NOT NULL,
  UNIQUE ("usuarioId", "capacitacionId")
);

-- HU-041 a HU-043: talleres.
CREATE TABLE IF NOT EXISTS "Taller" (
  id SERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  fecha TEXT NOT NULL,
  "duracionMin" INTEGER NOT NULL,
  lugar TEXT NOT NULL,
  enlace TEXT,
  cupos INTEGER NOT NULL CHECK (cupos >= 1),
  estado TEXT NOT NULL DEFAULT 'PUBLICADO' CHECK (estado IN ('PUBLICADO', 'CANCELADO')),
  "creadoPor" INTEGER REFERENCES "Usuario"(id),
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "InscripcionTaller" (
  "tallerId" INTEGER NOT NULL REFERENCES "Taller"(id),
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  estado TEXT NOT NULL DEFAULT 'INSCRITO' CHECK (estado IN ('INSCRITO', 'ANULADA')),
  asistencia TEXT CHECK (asistencia IN ('ASISTIO', 'NO_ASISTIO')),
  "creadoEn" TEXT NOT NULL,
  PRIMARY KEY ("tallerId", "usuarioId")
);

-- HU-061: encuestas de satisfacción.
CREATE TABLE IF NOT EXISTS "Valoracion" (
  actividad TEXT NOT NULL,
  "actividadId" INTEGER NOT NULL,
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  respuestas TEXT NOT NULL,
  comentario TEXT NOT NULL DEFAULT '',
  fecha TEXT NOT NULL,
  PRIMARY KEY (actividad, "actividadId", "usuarioId")
);

-- HU-065 / HU-066: productos de la Cooperativa y solicitudes de contacto.
CREATE TABLE IF NOT EXISTS "ProductoCooperativa" (
  clave TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  icono TEXT NOT NULL,
  resumen TEXT NOT NULL,
  condiciones TEXT NOT NULL,
  orden INTEGER NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS "SolicitudContacto" (
  id SERIAL PRIMARY KEY,
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  producto TEXT NOT NULL REFERENCES "ProductoCooperativa"(clave),
  canal TEXT NOT NULL,
  horario TEXT NOT NULL,
  mensaje TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'NUEVA',
  "asesorId" INTEGER REFERENCES "Usuario"(id),
  notas TEXT NOT NULL DEFAULT '[]',
  "consentimientoEn" TEXT NOT NULL,
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS solicitud_abierta ON "SolicitudContacto"("usuarioId", producto)
  WHERE estado IN ('NUEVA', 'CONTACTADA', 'EN_TRAMITE');

-- HU-067: marcas aliadas.
CREATE TABLE IF NOT EXISTS "Convenio" (
  id SERIAL PRIMARY KEY,
  marca TEXT NOT NULL UNIQUE,
  logo TEXT,
  fondo TEXT,
  categoria TEXT NOT NULL,
  beneficio TEXT NOT NULL,
  ciudad TEXT NOT NULL,
  vigente BOOLEAN NOT NULL DEFAULT FALSE,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  orden INTEGER NOT NULL
);

-- Módulos que llegan en este sprint y permisos en bases existentes.
UPDATE "Modulo" SET disponible = TRUE WHERE clave IN ('aprende', 'juegos', 'retos');
UPDATE "RolPermiso" SET modulos = (modulos::jsonb || '["productos"]'::jsonb)::text
  WHERE rol = 'SOCIO' AND NOT (modulos::jsonb ? 'productos');
UPDATE "Rol" SET disponibles = (disponibles::jsonb || '["productos"]'::jsonb)::text
  WHERE clave = 'SOCIO' AND NOT (disponibles::jsonb ? 'productos');
UPDATE "RolPermiso" SET modulos = (modulos::jsonb || '["retos"]'::jsonb)::text
  WHERE rol = 'GESTOR' AND NOT (modulos::jsonb ? 'retos');
UPDATE "RolPermiso" SET modulos = (modulos::jsonb || '["oportunidades"]'::jsonb)::text
  WHERE rol = 'ADMIN' AND NOT (modulos::jsonb ? 'oportunidades');
-- Puntos por actividad: si nunca se configuraron (0), toman valores de partida.
UPDATE "Configuracion" SET valor = '100' WHERE clave = 'puntosCapacitacion' AND valor = '0';
UPDATE "Configuracion" SET valor = '50' WHERE clave = 'puntosTrivia' AND valor = '0';
UPDATE "Configuracion" SET valor = '80' WHERE clave = 'puntosTaller' AND valor = '0';
