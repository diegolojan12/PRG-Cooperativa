-- Sprint 5 · Comunidad (HU-047 a HU-050 · RF-26 a RF-30).
CREATE TABLE IF NOT EXISTS "Publicacion" (
  id SERIAL PRIMARY KEY,
  "autorId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  oficial BOOLEAN NOT NULL DEFAULT FALSE,
  categoria TEXT NOT NULL DEFAULT 'COMUNIDAD' CHECK (categoria IN ('COMUNIDAD', 'ANUNCIO', 'PROGRAMA', 'RETO')),
  titulo TEXT NOT NULL DEFAULT '',
  texto TEXT NOT NULL,
  "imagenId" INTEGER REFERENCES "Archivo"(id),
  portada TEXT,
  enlace TEXT,
  estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'OCULTA', 'ELIMINADA')),
  "fijadaHasta" TEXT,
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT
);
CREATE INDEX IF NOT EXISTS publicacion_muro ON "Publicacion"(estado, id DESC);

CREATE TABLE IF NOT EXISTS "Comentario" (
  id SERIAL PRIMARY KEY,
  "publicacionId" INTEGER NOT NULL REFERENCES "Publicacion"(id),
  "autorId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  texto TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'OCULTA', 'ELIMINADA')),
  "creadoEn" TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS comentario_publicacion ON "Comentario"("publicacionId", id);

-- RF-28-1: una reacción por persona y publicación.
CREATE TABLE IF NOT EXISTS "Reaccion" (
  "publicacionId" INTEGER NOT NULL REFERENCES "Publicacion"(id),
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  "creadoEn" TEXT NOT NULL,
  PRIMARY KEY ("publicacionId", "usuarioId")
);

-- RF-30-1: un reporte por persona y contenido.
CREATE TABLE IF NOT EXISTS "ReporteContenido" (
  id SERIAL PRIMARY KEY,
  "publicacionId" INTEGER REFERENCES "Publicacion"(id),
  "comentarioId" INTEGER REFERENCES "Comentario"(id),
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  motivo TEXT NOT NULL CHECK (motivo IN ('OFENSIVO', 'SPAM', 'FALSO', 'OTRO')),
  resuelto BOOLEAN NOT NULL DEFAULT FALSE,
  "creadoEn" TEXT NOT NULL,
  CHECK (("publicacionId" IS NULL) <> ("comentarioId" IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS reporte_publicacion ON "ReporteContenido"("publicacionId", "usuarioId") WHERE "publicacionId" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reporte_comentario ON "ReporteContenido"("comentarioId", "usuarioId") WHERE "comentarioId" IS NOT NULL;

UPDATE "Modulo" SET disponible = TRUE WHERE clave IN ('comunidad', 'publicaciones');
