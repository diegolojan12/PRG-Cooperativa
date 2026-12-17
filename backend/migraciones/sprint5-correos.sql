-- RNF-14: bandeja de salida de correos. Cada correo se guarda en la misma transacción que la
-- operación que lo origina; el worker lo publica en la cola y lo envía. Destinatario y texto van
-- cifrados (SUMA_DATA_KEY) y se borran en cuanto el correo se envía o deja de ser vigente.
CREATE TABLE IF NOT EXISTS "CorreoPendiente" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destinatario TEXT,
  asunto TEXT NOT NULL,
  cuerpo TEXT,
  vence TIMESTAMPTZ,
  -- Qué registro debe seguir vigente para que el correo aún sirva (código o enlace de un solo uso).
  "vigenciaTipo" TEXT CHECK ("vigenciaTipo" IN ('DOS_FACTOR', 'CONFIRMACION', 'CAMBIO_CORREO', 'RECUPERACION')),
  "vigenciaClave" TEXT,
  estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'ENCOLADO', 'ENVIADO', 'VENCIDO', 'FALLIDO')),
  intentos INTEGER NOT NULL DEFAULT 0,
  causa TEXT,
  "mensajeId" TEXT,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "terminadoEn" TIMESTAMPTZ,
  CHECK (("vigenciaTipo" IS NULL) = ("vigenciaClave" IS NULL))
);
CREATE INDEX IF NOT EXISTS correo_por_enviar ON "CorreoPendiente" ("creadoEn") WHERE estado IN ('PENDIENTE', 'ENCOLADO');
