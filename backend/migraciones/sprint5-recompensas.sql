-- Sprint 5 · Recompensas (HU-044, HU-045, HU-046, HU-058 · RF-32 a RF-35).
CREATE TABLE IF NOT EXISTS "Premio" (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  costo INTEGER NOT NULL CHECK (costo > 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  "imagenId" INTEGER REFERENCES "Archivo"(id),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS premio_nombre ON "Premio"(lower(nombre));

-- El nombre y el costo se copian: editar el premio no cambia los canjes ya hechos.
CREATE TABLE IF NOT EXISTS "Canje" (
  id SERIAL PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  "premioId" INTEGER NOT NULL REFERENCES "Premio"(id),
  premio TEXT NOT NULL,
  costo INTEGER NOT NULL CHECK (costo > 0),
  estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'LISTO', 'ENTREGADO')),
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS canje_usuario ON "Canje"("usuarioId", id DESC);
CREATE INDEX IF NOT EXISTS canje_fecha ON "Canje"("creadoEn" DESC);

CREATE TABLE IF NOT EXISTS "PremioFavorito" (
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  "premioId" INTEGER NOT NULL REFERENCES "Premio"(id),
  "creadoEn" TEXT NOT NULL,
  PRIMARY KEY ("usuarioId", "premioId")
);
-- RF-35-1: la clave primaria garantiza una sola meta por persona.
CREATE TABLE IF NOT EXISTS "MetaCanje" (
  "usuarioId" INTEGER PRIMARY KEY REFERENCES "Usuario"(id),
  "premioId" INTEGER NOT NULL REFERENCES "Premio"(id),
  "creadoEn" TEXT NOT NULL,
  "avisadaEn" TEXT
);

UPDATE "Modulo" SET disponible = TRUE WHERE clave IN ('recompensas', 'reportes');
UPDATE "RolPermiso" SET modulos = (modulos::jsonb || '["recompensas"]'::jsonb)::text
  WHERE rol = 'ADMIN' AND NOT (modulos::jsonb ? 'recompensas');
