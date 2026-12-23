/** Bandeja de avisos de cada persona, en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioNotificaciones} */
export function crearNotificacionesPg(db) {
  return {
    ultimas: (usuarioId, limite) =>
      db.query('SELECT * FROM "Notificacion" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT $2', [usuarioId, limite]),
    async conteos(usuarioId) {
      const [fila] = await db.query(
        'SELECT COUNT(*)::int AS total, (COUNT(*) FILTER (WHERE NOT leida))::int AS "sinLeer" FROM "Notificacion" WHERE "usuarioId"=$1', [usuarioId]);
      return fila;
    },
    listar: (usuarioId, limite, salto) =>
      db.query(
        'SELECT id,titulo,mensaje,leida,fecha FROM "Notificacion" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT $2 OFFSET $3', [usuarioId, limite, salto]),
    /** @returns false si el aviso no existe o es de otra persona */
    async marcarLeida(id, usuarioId) {
      return (await db.query('UPDATE "Notificacion" SET leida=TRUE WHERE id=$1 AND "usuarioId"=$2 RETURNING id', [id, usuarioId])).length > 0;
    },
    marcarTodas: (usuarioId) => db.query('UPDATE "Notificacion" SET leida=TRUE WHERE "usuarioId"=$1', [usuarioId]),
  };
}
