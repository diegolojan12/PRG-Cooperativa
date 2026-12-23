/** Campañas de premios en PostgreSQL. Un índice único garantiza que solo haya una abierta. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioTemporadas} */
export function crearTemporadasPg(db) {
  return {
    async abierta(tx) {
      return (await db.query(`SELECT * FROM "TemporadaPuntos" WHERE estado='ABIERTA'`, [], tx))[0];
    },
    abrir: ({ nombre, inicio, fin }, tx) =>
      db.query(
        `INSERT INTO "TemporadaPuntos" (nombre,inicio,fin,estado) VALUES ($1,$2,$3,'ABIERTA')
         ON CONFLICT (estado) WHERE estado='ABIERTA' DO NOTHING`,
        [nombre, inicio, fin], tx,
      ),
    /** @returns la campaña, o undefined si otro proceso ya la cerró */
    async cerrar(id, fecha, tx) {
      const [cerrada] = await db.query(
        `UPDATE "TemporadaPuntos" SET estado='CERRADA',"cerradaEn"=$2 WHERE id=$1 AND estado='ABIERTA' RETURNING id,nombre`,
        [id, fecha], tx,
      );
      return cerrada;
    },
    listar: () =>
      db.query(
        `SELECT t.*, (SELECT COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0)::int FROM "MovimientoPuntos" m WHERE m."temporadaId"=t.id) AS otorgados
           FROM "TemporadaPuntos" t ORDER BY t.inicio DESC`,
      ),
  };
}
