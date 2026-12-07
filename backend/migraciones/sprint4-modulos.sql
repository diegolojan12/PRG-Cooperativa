-- Sprint 4 · Capacitaciones por módulos, inscripción con progreso, portadas y talleres con agenda.

ALTER TABLE "Capacitacion" ADD COLUMN IF NOT EXISTS portada TEXT;
ALTER TABLE "Capacitacion" ADD COLUMN IF NOT EXISTS nivel TEXT NOT NULL DEFAULT 'Básico';
ALTER TABLE "Capacitacion" ADD COLUMN IF NOT EXISTS aprendizajes TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Capacitacion" ADD COLUMN IF NOT EXISTS requisitos TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS "ModuloCapacitacion" (
  id SERIAL PRIMARY KEY,
  "capacitacionId" INTEGER NOT NULL REFERENCES "Capacitacion"(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  orden INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS modulo_capacitacion ON "ModuloCapacitacion"("capacitacionId", orden);

-- Cada lección pertenece a un módulo; las preguntas sin módulo forman la prueba final.
ALTER TABLE "MaterialCapacitacion" ADD COLUMN IF NOT EXISTS "moduloId" INTEGER REFERENCES "ModuloCapacitacion"(id) ON DELETE CASCADE;
ALTER TABLE "MaterialCapacitacion" ADD COLUMN IF NOT EXISTS minutos INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "PreguntaCapacitacion" ADD COLUMN IF NOT EXISTS "moduloId" INTEGER REFERENCES "ModuloCapacitacion"(id) ON DELETE CASCADE;
ALTER TABLE "PreguntaCapacitacion" ADD COLUMN IF NOT EXISTS explicacion TEXT NOT NULL DEFAULT '';
ALTER TABLE "IntentoCapacitacion" ADD COLUMN IF NOT EXISTS "moduloId" INTEGER REFERENCES "ModuloCapacitacion"(id) ON DELETE CASCADE;

-- Inscripción y progreso guardado del socio.
CREATE TABLE IF NOT EXISTS "InscripcionCapacitacion" (
  "capacitacionId" INTEGER NOT NULL REFERENCES "Capacitacion"(id) ON DELETE CASCADE,
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  completadas TEXT NOT NULL DEFAULT '[]',
  "modulosAprobados" TEXT NOT NULL DEFAULT '[]',
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL,
  PRIMARY KEY ("capacitacionId", "usuarioId")
);

ALTER TABLE "Taller" ADD COLUMN IF NOT EXISTS portada TEXT;
ALTER TABLE "Taller" ADD COLUMN IF NOT EXISTS modalidad TEXT NOT NULL DEFAULT 'PRESENCIAL';
ALTER TABLE "Taller" ADD COLUMN IF NOT EXISTS facilitador TEXT NOT NULL DEFAULT '';
ALTER TABLE "Taller" ADD COLUMN IF NOT EXISTS agenda TEXT NOT NULL DEFAULT '[]';
UPDATE "Taller" SET modalidad = 'VIRTUAL' WHERE enlace IS NOT NULL AND modalidad = 'PRESENCIAL';
