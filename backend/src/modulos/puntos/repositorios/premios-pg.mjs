/** Premios, canjes, favoritos y metas en PostgreSQL. */
export function crearPremiosPg(db) {
  const primera = async (consulta) => (await consulta)[0];
  return {
    async hayPremios() {
      return (await db.query('SELECT 1 FROM "Premio" LIMIT 1')).length > 0;
    },
    /** @param opciones.bloquear reserva el premio hasta el final de la transacción */
    premio: (id, tx, { bloquear = false } = {}) =>
      primera(db.query('SELECT * FROM "Premio" WHERE id=$1' + (bloquear ? ' FOR UPDATE' : ''), [id], tx)),
    catalogoCompleto: () =>
      db.query('SELECT p.*, (SELECT COUNT(*)::int FROM "Canje" c WHERE c."premioId"=p.id) AS canjes FROM "Premio" p ORDER BY p.activo DESC, lower(p.nombre)'),
    disponibles: (usuarioId) =>
      db.query(
        `SELECT p.id,p.nombre,p.descripcion,p.costo,p.stock,p."imagenId",
                EXISTS (SELECT 1 FROM "PremioFavorito" f WHERE f."premioId"=p.id AND f."usuarioId"=$1) AS favorito
           FROM "Premio" p WHERE p.activo AND p.stock>0 ORDER BY p.costo, p.id`,
        [usuarioId],
      ),
    crear: (p, fecha, tx) =>
      primera(db.query(
        'INSERT INTO "Premio" (nombre,descripcion,costo,stock,"imagenId","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$6) RETURNING *',
        [p.nombre, p.descripcion, p.costo, p.stock, p.imagenId ?? null, fecha], tx,
      )),
    editar: (id, p, fecha, tx) =>
      primera(db.query(
        'UPDATE "Premio" SET nombre=$2,descripcion=$3,costo=$4,stock=$5,"imagenId"=$6,"actualizadoEn"=$7 WHERE id=$1 RETURNING *',
        [id, p.nombre, p.descripcion, p.costo, p.stock, p.imagenId, fecha], tx,
      )),
    activar: (id, activo, fecha) =>
      primera(db.query('UPDATE "Premio" SET activo=$2,"actualizadoEn"=$3 WHERE id=$1 RETURNING *', [id, activo, fecha])),
    descontarStock: (id, tx) => db.query('UPDATE "Premio" SET stock=stock-1 WHERE id=$1', [id], tx),

    crearCanje: ({ codigo, usuarioId, premio }, fecha, tx) =>
      primera(db.query(
        `INSERT INTO "Canje" (codigo,"usuarioId","premioId",premio,costo,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$6)
         RETURNING id,codigo,premio,costo,estado,"creadoEn"`,
        [codigo, usuarioId, premio.id, premio.nombre, premio.costo, fecha], tx,
      )),
    canjeParaCambiar: (id, tx) => primera(db.query('SELECT * FROM "Canje" WHERE id=$1 FOR UPDATE', [id], tx)),
    cambiarEstado: (id, estado, fecha, tx) =>
      primera(db.query(
        'UPDATE "Canje" SET estado=$2,"actualizadoEn"=$3 WHERE id=$1 RETURNING id,codigo,premio,costo,estado', [id, estado, fecha], tx)),
    canjesDe: (usuarioId) =>
      db.query(
        'SELECT id,codigo,premio,costo,estado,"creadoEn","actualizadoEn" FROM "Canje" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 100', [usuarioId]),
    async canjes({ desde, hasta, estado }, limite, salto) {
      const filtros = [desde, hasta, estado];
      const where = `WHERE ($1::text IS NULL OR c."creadoEn">=$1) AND ($2::text IS NULL OR c."creadoEn"<=$2) AND ($3::text IS NULL OR c.estado=$3)`;
      const [{ total }] = await db.query(`SELECT COUNT(*)::int AS total FROM "Canje" c ${where}`, filtros);
      const items = await db.query(
        `SELECT c.id,c.codigo,c.premio,c.costo,c.estado,c."creadoEn",c."actualizadoEn",u.nombre AS socio
           FROM "Canje" c JOIN pub_persona u ON u.id=c."usuarioId" ${where} ORDER BY c.id DESC LIMIT $4 OFFSET $5`,
        [...filtros, limite, salto],
      );
      return { items, total };
    },
    async porEntregar() {
      return (await primera(db.query(`SELECT COUNT(*)::int AS n FROM "Canje" WHERE estado<>'ENTREGADO'`))).n;
    },

    async contarFavoritos(usuarioId, excepto, tx) {
      return (await primera(db.query(
        'SELECT COUNT(*)::int AS n FROM "PremioFavorito" WHERE "usuarioId"=$1 AND "premioId"<>$2', [usuarioId, excepto], tx))).n;
    },
    guardarFavorito: (usuarioId, premioId, fecha, tx) =>
      db.query('INSERT INTO "PremioFavorito" ("usuarioId","premioId","creadoEn") VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [usuarioId, premioId, fecha], tx),
    quitarFavorito: (usuarioId, premioId, tx) =>
      db.query('DELETE FROM "PremioFavorito" WHERE "usuarioId"=$1 AND "premioId"=$2', [usuarioId, premioId], tx),

    meta: (usuarioId) =>
      primera(db.query(
        'SELECT p.id,p.nombre,p.costo FROM "MetaCanje" m JOIN "Premio" p ON p.id=m."premioId" WHERE m."usuarioId"=$1 AND p.activo', [usuarioId])),
    /** Elegir otra vez el mismo premio no reinicia su aviso. */
    elegirMeta: (usuarioId, premioId, fecha) =>
      db.query(
        `INSERT INTO "MetaCanje" ("usuarioId","premioId","creadoEn") VALUES ($1,$2,$3)
         ON CONFLICT ("usuarioId") DO UPDATE SET "premioId"=$2,"creadoEn"=$3,"avisadaEn"=NULL WHERE "MetaCanje"."premioId"<>$2`,
        [usuarioId, premioId, fecha],
      ),
    /** Sin `premioId`, quita la meta que haya. */
    quitarMeta: (usuarioId, premioId = null, tx) =>
      db.query('DELETE FROM "MetaCanje" WHERE "usuarioId"=$1 AND ($2::int IS NULL OR "premioId"=$2)', [usuarioId, premioId], tx),
    metasSinAvisar: () =>
      db.query(
        `SELECT m."usuarioId",m."creadoEn",p.id,p.nombre,p.costo FROM "MetaCanje" m JOIN "Premio" p ON p.id=m."premioId"
          WHERE m."avisadaEn" IS NULL AND p.activo AND p.stock>0`,
      ),
    async marcarMetaAvisada(usuarioId, premioId, fecha, tx) {
      return (await db.query(
        'UPDATE "MetaCanje" SET "avisadaEn"=$3 WHERE "usuarioId"=$1 AND "premioId"=$2 AND "avisadaEn" IS NULL RETURNING "usuarioId"',
        [usuarioId, premioId, fecha], tx,
      )).length > 0;
    },
  };
}
