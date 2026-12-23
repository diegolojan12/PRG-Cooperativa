/** Enlaces de un solo uso para crear o recuperar la contraseña (RF-07), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioRecuperacion} */
export function crearRecuperacionPg(db) {
  return {
    /** Reemplaza el enlace anterior de la persona. */
    async crear(token, usuarioId, expira, tx) {
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [usuarioId], tx);
      await db.query('DELETE FROM "Recuperacion" WHERE "usuarioId"=$1', [usuarioId], tx);
      await db.query('INSERT INTO "Recuperacion" (token,"usuarioId",expira) VALUES ($1,$2,$3)', [token, usuarioId, expira], tx);
    },
    /** Consume el enlace. @returns el id de la persona, o undefined si venció o ya se usó */
    async consumir(token, ahora, tx) {
      const [pendiente] = await db.query('SELECT "usuarioId" FROM "Recuperacion" WHERE token=$1 AND expira>$2', [token, ahora], tx);
      if (!pendiente) return undefined;
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [pendiente.usuarioId], tx);
      return (await db.query('DELETE FROM "Recuperacion" WHERE token=$1 AND expira>$2 RETURNING "usuarioId"', [token, ahora], tx))[0]?.usuarioId;
    },
  };
}
