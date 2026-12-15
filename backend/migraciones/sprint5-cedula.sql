-- Verificación por cédula contra la API de la Cooperativa (2026-12).
-- La cédula se guarda cifrada; "cedulaIndice" es su huella HMAC y garantiza un perfil por persona.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS cedula TEXT;
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "cedulaIndice" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS usuario_cedula_indice ON "Usuario" ("cedulaIndice") WHERE "cedulaIndice" IS NOT NULL;

-- Cada consulta por lote a la Cooperativa: varias al día (automáticas) o pedidas por administración.
CREATE TABLE IF NOT EXISTS "VerificacionCooperativa" (
  id SERIAL PRIMARY KEY,
  origen TEXT NOT NULL CHECK (origen IN ('AUTOMATICA', 'MANUAL')),
  fecha TEXT NOT NULL,
  completa BOOLEAN NOT NULL,
  consultadas INTEGER NOT NULL DEFAULT 0,
  "nuevosSocios" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS verificacion_cooperativa_fecha ON "VerificacionCooperativa" (fecha);
