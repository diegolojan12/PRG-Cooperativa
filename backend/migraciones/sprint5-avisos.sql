-- RF-37, RF-38 y RF-39: PostgreSQL avisa a la API cuando cambia la bandeja de una persona.
-- El aviso sale solo si la transacción se confirma y no lleva el contenido de la notificación.
CREATE OR REPLACE FUNCTION avisar_notificacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('suma_notificaciones', TG_TABLE_SCHEMA || ':' || NEW."usuarioId");
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS avisar_notificacion ON "Notificacion";
CREATE TRIGGER avisar_notificacion AFTER INSERT OR UPDATE OF leida ON "Notificacion"
  FOR EACH ROW EXECUTE FUNCTION avisar_notificacion();
