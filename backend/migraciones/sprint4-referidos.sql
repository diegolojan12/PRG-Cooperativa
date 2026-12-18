-- Nueva lógica de referidos (2026-12): Inicial → En revisión de cuenta → Exitoso / Rechazado.
-- Un referido no puede ser cliente de la Cooperativa; se valida por correo contra la base de clientes.
ALTER TABLE "Referido" ADD COLUMN IF NOT EXISTS "linkEnviadoEn" TEXT;
DROP INDEX IF EXISTS referido_usuario_aprobado;
UPDATE "Referido" SET estado='EXITOSO' WHERE estado='APROBADO';
UPDATE "Referido" SET estado='INICIAL', "tipoCausa"=NULL, "siguienteReintento"=NULL WHERE estado='PENDIENTE';
ALTER TABLE "Referido" ALTER COLUMN estado SET DEFAULT 'INICIAL';
CREATE UNIQUE INDEX IF NOT EXISTS referido_usuario_exitoso ON "Referido"("usuarioId")
  WHERE estado = 'EXITOSO' AND "eliminadoEn" IS NULL AND "usuarioId" IS NOT NULL;
