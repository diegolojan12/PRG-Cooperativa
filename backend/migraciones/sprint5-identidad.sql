-- Registro por etapas (2026-12). La cédula se pide al verificar la cuenta o al aceptar una invitación, junto con
-- la fecha de nacimiento: la Cooperativa solo responde si las dos coinciden. La fecha se guarda cifrada.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "fechaNacimiento" TEXT;
-- Cuándo dio su cédula: desde ese día se cuenta el plazo de las rondas de consulta.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "cedulaEn" TEXT;
UPDATE "Usuario" SET "cedulaEn"="creadoEn" WHERE cedula IS NOT NULL AND "cedulaEn" IS NULL;
-- Intentos de verificación del día (hora de Ecuador): evita adivinar la fecha de nacimiento de otra persona.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "identidadDia" TEXT;
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "identidadIntentos" INTEGER NOT NULL DEFAULT 0;
-- El nombre en SUMA es libre; este es el que sale en los certificados. Vacío: se usa el de SUMA.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "nombreCertificado" TEXT;
CREATE OR REPLACE VIEW pub_persona AS
  SELECT u.id, u.nombre, u.correo, u.celular, u.provincia, u.rol, u.activo, u."perfilPublico",
         COALESCE(r.interfaz='COMUNIDAD' AND NOT r."alcanceGlobal", FALSE) AS participante,
         COALESCE(u."nombreCertificado", u.nombre) AS "nombreCertificado"
    FROM "Usuario" u LEFT JOIN "Rol" r ON r.clave=u.rol;
