-- Contratos de datos entre módulos (ADR-14). Un módulo no lee tablas de otro: usa lo que el dueño publica.

-- Accesos publica los datos de las personas que otros módulos muestran (sin cédula, cuenta ni contraseña).
-- participante: entra en el programa de referidos (RF-06), es decir, no es del equipo de gestión.
CREATE OR REPLACE VIEW pub_persona AS
  SELECT u.id, u.nombre, u.correo, u.celular, u.provincia, u.rol, u.activo, u."perfilPublico",
         COALESCE(r.interfaz='COMUNIDAD' AND NOT r."alcanceGlobal", FALSE) AS participante
    FROM "Usuario" u LEFT JOIN "Rol" r ON r.clave=u.rol;

-- Sistema publica el nombre y el tipo de los archivos subidos.
CREATE OR REPLACE VIEW pub_archivo AS SELECT id, nombre, tipo FROM "Archivo";

-- Puntos guarda si el movimiento cuenta para insignias y retos: la bienvenida de la persona invitada
-- suma puntos, pero no es un referido suyo. Antes se averiguaba leyendo la tabla de Referidos.
ALTER TABLE "MovimientoPuntos" ADD COLUMN IF NOT EXISTS "cuentaLogro" BOOLEAN NOT NULL DEFAULT TRUE;
UPDATE "MovimientoPuntos" m SET "cuentaLogro"=FALSE
 WHERE actividad='REFERIDO' AND NOT EXISTS (SELECT 1 FROM "Referido" r WHERE r.id=m."referidoId" AND r."socioId"=m."usuarioId");
CREATE INDEX IF NOT EXISTS movimiento_logro ON "MovimientoPuntos"("usuarioId", actividad, fecha) WHERE "cuentaLogro";
