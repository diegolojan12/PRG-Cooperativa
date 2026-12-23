/** Códigos para confirmar el correo al registrarse y al cambiarlo (HU-055), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioConfirmaciones} */
export function crearConfirmacionesPg(db) {
  return {
    crear: ({ usuarioId, token, tokenExpira, huella, vence }, tx) =>
      db.query('INSERT INTO "ConfirmacionCorreo" ("usuarioId",token,"tokenExpira",huella,vence) VALUES ($1,$2,$3,$4,$5)', [usuarioId, token, tokenExpira, huella, vence], tx),
    /** @returns false si la persona no tiene una confirmación pendiente */
    async nuevoToken(usuarioId, token, tokenExpira) {
      return (await db.query('UPDATE "ConfirmacionCorreo" SET token=$2,"tokenExpira"=$3 WHERE "usuarioId"=$1 RETURNING "usuarioId"', [usuarioId, token, tokenExpira])).length > 0;
    },
    /** Bloquea primero a la persona y luego su confirmación, en el mismo orden que el resto de operaciones. */
    async vigente(token, ahora, tx) {
      await db.query('SELECT u.id FROM "Usuario" u JOIN "ConfirmacionCorreo" c ON c."usuarioId"=u.id WHERE c.token=$1 FOR NO KEY UPDATE OF u', [token], tx);
      return (await db.query(
        'SELECT c.*,u.correo,u.activo,u."correoVerificado" FROM "ConfirmacionCorreo" c JOIN "Usuario" u ON u.id=c."usuarioId" WHERE c.token=$1 AND c."tokenExpira">$2 FOR UPDATE OF c',
        [token, ahora], tx,
      ))[0];
    },
    fallar: (usuarioId, tx) => db.query('UPDATE "ConfirmacionCorreo" SET intentos=intentos+1 WHERE "usuarioId"=$1 AND intentos<5', [usuarioId], tx),
    async confirmar(usuarioId, tx) {
      await db.query('UPDATE "Usuario" SET "correoVerificado"=$2 WHERE id=$1', [usuarioId, true], tx);
      await db.query('DELETE FROM "ConfirmacionCorreo" WHERE "usuarioId"=$1', [usuarioId], tx);
    },
    reemitir: (usuarioId, { huella, vence }, reenvios, tx) =>
      db.query('UPDATE "ConfirmacionCorreo" SET huella=$2,vence=$3,intentos=0,reenvios=$4 WHERE "usuarioId"=$1', [usuarioId, huella, vence, JSON.stringify(reenvios)], tx),

    /* ---------- Cambio de correo: el correo nuevo se guarda cifrado hasta confirmarlo ---------- */
    pedirCambio: (usuarioId, correo, correoIndice, { huella, vence }, tx) =>
      db.query(
        `INSERT INTO "CambioCorreo" ("usuarioId",correo,"correoIndice",huella,vence,intentos) VALUES ($1,$2,$3,$4,$5,0)
         ON CONFLICT ("usuarioId") DO UPDATE SET correo=$2,"correoIndice"=$3,huella=$4,vence=$5,intentos=0`,
        [usuarioId, correo, correoIndice, huella, vence], tx,
      ),
    /** Sin descifrar: el correo pasa tal cual a la persona. */
    async cambio(usuarioId, tx) {
      return (await db.queryRaw('SELECT * FROM "CambioCorreo" WHERE "usuarioId"=$1 FOR UPDATE', [usuarioId], tx))[0];
    },
    fallarCambio: (usuarioId, tx) => db.query('UPDATE "CambioCorreo" SET intentos=intentos+1 WHERE "usuarioId"=$1', [usuarioId], tx),
    olvidarCambio: (usuarioId, tx) => db.query('DELETE FROM "CambioCorreo" WHERE "usuarioId"=$1', [usuarioId], tx),
  };
}
