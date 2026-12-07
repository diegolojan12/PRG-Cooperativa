-- Sprint 5 · Borradores con IA: marca de contenido generado y textos fuente subidos por el gestor.
-- La capacitación generada queda en BORRADOR y marcada hasta que el gestor la revise.
ALTER TABLE "Capacitacion" ADD COLUMN IF NOT EXISTS "generadoIA" BOOLEAN NOT NULL DEFAULT false;
-- Texto extraído de un archivo que el gestor sube como fuente (temario, PDF, Word). Se borra a las 24 h.
CREATE TABLE IF NOT EXISTS "FuenteIA" (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  texto TEXT NOT NULL,
  "creadoPor" INTEGER NOT NULL REFERENCES "Usuario"(id),
  "creadoEn" TEXT NOT NULL
);
