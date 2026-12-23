/** Sesiones y desafíos del segundo factor, en PostgreSQL. Los tokens y códigos se guardan como huella. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioSesiones} */
export function crearSesionesPg(db) {
  return {
    async usuarioDe(token, ahora) {
      return (await db.query('SELECT u.* FROM "Sesion" s JOIN "Usuario" u ON u.id=s."usuarioId" WHERE s.token=$1 AND s.expira>$2', [token, ahora]))[0];
    },
    /** Alarga la sesión solo si aún está vigente. */
    renovar: (token, expira, ahora) => db.query('UPDATE "Sesion" SET expira=$2 WHERE token=$1 AND expira<$2 AND expira>$3', [token, expira, ahora]),
    async abrir(token, usuarioId, expira, ahora, tx) {
      await db.query('DELETE FROM "Sesion" WHERE expira<$1', [ahora], tx);
      await db.query('INSERT INTO "Sesion" (token,"usuarioId",expira) VALUES ($1,$2,$3)', [token, usuarioId, expira], tx);
    },
    cerrar: (token) => db.query('DELETE FROM "Sesion" WHERE token=$1', [token]),
    /** Cierra todas las sesiones de la persona, salvo la indicada. */
    cerrarDe: (usuarioId, tx, excepto = null) =>
      excepto
        ? db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1 AND token<>$2', [usuarioId, excepto], tx)
        : db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1', [usuarioId], tx),

    /* ---------- Segundo factor (RNF-06) ---------- */
    async nuevoDesafio(id, usuarioId, codigo, expira, ahora, tx) {
      await db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1 OR expira<$2', [usuarioId, ahora], tx);
      await db.query('INSERT INTO "DosFactor" (id,"usuarioId",codigo,expira) VALUES ($1,$2,$3,$4)', [id, usuarioId, codigo, expira], tx);
    },
    async desafio(id, ahora) {
      return (await db.query('SELECT * FROM "DosFactor" WHERE id=$1 AND expira>$2', [id, ahora]))[0];
    },
    fallarDesafio: (id, maximo) => db.query('UPDATE "DosFactor" SET intentos=intentos+1 WHERE id=$1 AND intentos<$2', [id, maximo]),
    /** @returns false si venció, ya se usó o agotó sus intentos */
    async consumirDesafio(id, ahora, maximo, tx) {
      return (await db.query('DELETE FROM "DosFactor" WHERE id=$1 AND expira>$2 AND intentos<$3 RETURNING id', [id, ahora, maximo], tx)).length > 0;
    },
    olvidarDesafios: (usuarioId, tx) => db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1', [usuarioId], tx),
  };
}
