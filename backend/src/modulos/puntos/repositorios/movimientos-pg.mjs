/** Movimientos de puntos en PostgreSQL. La clave primaria impide acreditar dos veces lo mismo (RNF-20). */

/** @returns {import('../aplicacion/puertos.mjs').Movimientos} */
export function crearMovimientosPg(db) {
  return {
    /** @returns false si ese movimiento ya estaba registrado */
    async agregar(m, tx) {
      const filas = await db.query(
        `INSERT INTO "MovimientoPuntos" (clave,"usuarioId","referidoId",actividad,cantidad,fecha,detalle,"campaniaId","temporadaId","cuentaLogro")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (clave) DO NOTHING RETURNING clave`,
        [m.clave, m.usuarioId, m.referidoId ?? null, m.actividad, m.cantidad, m.fecha, m.detalle, m.campaniaId ?? null, m.temporadaId, m.cuentaLogro ?? true],
        tx,
      );
      return filas.length > 0;
    },
    /** disponible: campaña de premios indicada; acumulado: todo lo ganado desde siempre. */
    async saldo(usuarioId, temporadaId, tx) {
      const [fila] = await db.query(
        `SELECT COALESCE(SUM(cantidad) FILTER (WHERE "temporadaId"=$2),0) AS disponible,
                COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0) AS acumulado, COUNT(*) AS total
           FROM "MovimientoPuntos" WHERE "usuarioId"=$1`,
        [usuarioId, temporadaId], tx,
      );
      return { disponible: Number(fila.disponible), acumulado: Number(fila.acumulado), total: Number(fila.total) };
    },
    historial: (usuarioId, limite, salto) =>
      db.query(
        `SELECT clave,actividad,cantidad,fecha,detalle FROM "MovimientoPuntos" WHERE "usuarioId"=$1
          ORDER BY fecha DESC, clave DESC LIMIT $2 OFFSET $3`,
        [usuarioId, limite, salto],
      ),
    /** Cuántas veces hizo la persona esa actividad (desde y hasta, opcionales). */
    async contar(usuarioId, actividad, { desde = null, hasta = null } = {}, tx) {
      const [fila] = await db.query(
        `SELECT COUNT(*) AS n FROM "MovimientoPuntos" WHERE "usuarioId"=$1 AND actividad=$2 AND "cuentaLogro"
          AND ($3::text IS NULL OR fecha >= $3) AND ($4::text IS NULL OR fecha <= $4)`,
        [usuarioId, actividad, desde, hasta], tx,
      );
      return Number(fila.n);
    },
    /** Los primeros de la campaña entre quienes tienen perfil público, con su acumulado para el nivel. */
    ranking: (temporadaId, limite) =>
      db.query(
        `SELECT t.id, t.nombre, t.puntos,
                (SELECT COALESCE(SUM(h.cantidad),0)::int FROM "MovimientoPuntos" h WHERE h."usuarioId"=t.id AND h.cantidad>0) AS acumulado
           FROM (SELECT u.id,u.nombre,SUM(m.cantidad)::int AS puntos FROM "MovimientoPuntos" m JOIN pub_persona u ON u.id=m."usuarioId"
                  WHERE m."temporadaId"=$1 AND m.cantidad>0 AND u.activo AND u."perfilPublico"
                  GROUP BY u.id,u.nombre ORDER BY puntos DESC, u.id LIMIT $2) t ORDER BY t.puntos DESC, t.id`,
        [temporadaId, limite],
      ),
    conSaldo: (temporadaId) =>
      db.query(
        'SELECT "usuarioId", SUM(cantidad)::int AS saldo FROM "MovimientoPuntos" WHERE "temporadaId"=$1 GROUP BY "usuarioId" HAVING SUM(cantidad)>0',
        [temporadaId],
      ),
    /** Quienes avanzaron en un reto y todavía no lo cumplen. */
    avanceDeReto: (reto, { desde, hasta }) =>
      db.query(
        `SELECT "usuarioId", COUNT(*)::int AS n FROM "MovimientoPuntos" m WHERE actividad=$1 AND "cuentaLogro" AND fecha>=$2 AND fecha<=$3
           AND NOT EXISTS (SELECT 1 FROM "RetoCumplido" c WHERE c."retoId"=$4 AND c."usuarioId"=m."usuarioId") GROUP BY "usuarioId"`,
        [reto.actividad, desde, hasta, reto.id],
      ),
    /** Los puntos anteriores a las campañas de premios pertenecen a la primera. */
    asignarTemporada: (temporadaId, tx) =>
      db.query('UPDATE "MovimientoPuntos" SET "temporadaId"=$1 WHERE "temporadaId" IS NULL', [temporadaId], tx),
    /** Suma de todos los movimientos, de una persona o de toda la comunidad. */
    async total(usuarioId = null) {
      const [fila] = await db.query(
        'SELECT COALESCE(SUM(cantidad),0) AS total FROM "MovimientoPuntos" WHERE $1::int IS NULL OR "usuarioId"=$1', [usuarioId]);
      return Number(fila.total);
    },
    async resumen() {
      const [fila] = await db.query(
        `SELECT COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0)::int AS otorgados,
                COALESCE(-SUM(cantidad) FILTER (WHERE actividad='CANJE'),0)::int AS canjeados,
                COALESCE(SUM(cantidad) FILTER (WHERE actividad='REFERIDO'),0)::int AS "porReferidos" FROM "MovimientoPuntos"`,
      );
      return fila;
    },
  };
}
