/** Publicaciones, comentarios, reacciones y reportes en PostgreSQL. `tipo` es 'publicacion' o 'comentario'. */
const TABLAS = { publicacion: 'Publicacion', comentario: 'Comentario' };
const tabla = (tipo) => {
  if (!Object.hasOwn(TABLAS, tipo)) throw new Error('Tipo de contenido desconocido: ' + tipo);
  return TABLAS[tipo];
};

/** @returns {import('../aplicacion/puertos.mjs').RepositorioMuro} */
export function crearMuroPg(db) {
  /** Publicaciones con lo que necesita quien las mira: si es suya, si le gustó y si la reportó. */
  const consultar = (donde, valores, { usuarioId, ahora }, resto = '') =>
    db.query(
      `SELECT p.*, u.nombre AS "autorNombre", (p."fijadaHasta" IS NOT NULL AND p."fijadaHasta">$2) AS fijada, p."autorId"=$1 AS mia,
         (SELECT COUNT(*)::int FROM "Reaccion" r WHERE r."publicacionId"=p.id) AS reacciones,
         (SELECT COUNT(*)::int FROM "Comentario" c WHERE c."publicacionId"=p.id AND c.estado='ACTIVA') AS comentarios,
         EXISTS (SELECT 1 FROM "Reaccion" r WHERE r."publicacionId"=p.id AND r."usuarioId"=$1) AS "meGusta",
         EXISTS (SELECT 1 FROM "ReporteContenido" x WHERE x."publicacionId"=p.id AND x."usuarioId"=$1) AS reportada
       FROM "Publicacion" p JOIN pub_persona u ON u.id=p."autorId" WHERE ${donde} ${resto}`,
      [usuarioId, ahora, ...valores],
    );
  return {
    /* ---------- Publicaciones ---------- */
    async listar(mirada, categoria, limite, salto) {
      const [{ total }] = await db.query(
        `SELECT COUNT(*)::int AS total FROM "Publicacion" WHERE estado='ACTIVA' AND ($1::text IS NULL OR categoria=$1)`, [categoria]);
      const filas = await consultar(
        `p.estado='ACTIVA' AND ($3::text IS NULL OR p.categoria=$3)`, [categoria, limite, salto], mirada, 'ORDER BY fijada DESC, p.id DESC LIMIT $4 OFFSET $5');
      return { total, filas };
    },
    /** Publicaciones con título desde esa fecha, es decir, las oficiales. */
    oficialesDesde: (mirada, desde, limite) =>
      consultar(`p.estado='ACTIVA' AND p.titulo<>'' AND p."creadoEn">=$3`, [desde, limite], mirada, 'ORDER BY p.id DESC LIMIT $4'),
    vista: async (mirada, id) => (await consultar('p.id=$3', [id], mirada))[0],
    async crear(autorId, p, fecha) {
      const [fila] = await db.query(
        `INSERT INTO "Publicacion" ("autorId",oficial,categoria,titulo,texto,"imagenId",portada,enlace,"creadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [autorId, p.oficial, p.categoria, p.titulo, p.texto, p.imagenId ?? null, p.portada ?? null, p.enlace, fecha],
      );
      return fila.id;
    },
    editar: (id, p, fecha) =>
      db.query(
        `UPDATE "Publicacion" SET categoria=$2,titulo=$3,texto=$4,"imagenId"=$5,enlace=$6,"actualizadoEn"=$7 WHERE id=$1 AND estado='ACTIVA'`,
        [id, p.categoria, p.titulo, p.texto, p.imagenId, p.enlace, fecha],
      ),
    /** Cuántas hay fijadas además de esa. Un solo cambio a la vez: dos gestores no superan juntos el máximo. */
    async otrasFijadas(id, ahora, tx) {
      await db.query('SELECT pg_advisory_xact_lock(15274029)', [], tx);
      const [{ n }] = await db.query(
        `SELECT COUNT(*)::int AS n FROM "Publicacion" WHERE estado='ACTIVA' AND "fijadaHasta">$1 AND id<>$2`, [ahora, id], tx);
      return n;
    },
    fijar: (id, hasta, tx) => db.query('UPDATE "Publicacion" SET "fijadaHasta"=$2 WHERE id=$1', [id, hasta], tx),
    hayPublicaciones: async () => (await db.query('SELECT 1 FROM "Publicacion" LIMIT 1')).length > 0,
    async primerGestor() {
      return (await db.query(`SELECT id FROM pub_persona WHERE rol='GESTOR' ORDER BY id LIMIT 1`))[0]?.id;
    },

    /* ---------- Publicaciones y comentarios por igual ---------- */
    async porId(tipo, id, tx, { bloquear = false } = {}) {
      return (await db.query(`SELECT * FROM "${tabla(tipo)}" WHERE id=$1 AND estado<>'ELIMINADA'` + (bloquear ? ' FOR UPDATE' : ''), [id], tx))[0];
    },
    async cambiarEstado(tipo, id, estado, tx) {
      await db.query(`UPDATE "${tabla(tipo)}" SET estado=$2 WHERE id=$1`, [id, estado], tx);
      if (tipo === 'publicacion' && estado === 'ELIMINADA') await this.fijar(id, null, tx);
    },

    /* ---------- Comentarios y reacciones ---------- */
    comentarios: (publicacionId, usuarioId, limite) =>
      db.query(
        `SELECT c.id,c.texto,c."creadoEn",c."autorId"=$2 AS mio,u.nombre,
           EXISTS (SELECT 1 FROM "ReporteContenido" x WHERE x."comentarioId"=c.id AND x."usuarioId"=$2) AS reportado
         FROM "Comentario" c JOIN pub_persona u ON u.id=c."autorId" WHERE c."publicacionId"=$1 AND c.estado='ACTIVA' ORDER BY c.id LIMIT $3`,
        [publicacionId, usuarioId, limite],
      ),
    async comentar(publicacionId, autorId, texto, fecha) {
      const [fila] = await db.query(
        'INSERT INTO "Comentario" ("publicacionId","autorId",texto,"creadoEn") VALUES ($1,$2,$3,$4) RETURNING id,texto,"creadoEn"',
        [publicacionId, autorId, texto, fecha],
      );
      return fila;
    },
    /** Pone o quita el «me gusta» y devuelve cuántos quedan. */
    async reaccionar(publicacionId, usuarioId, meGusta, fecha) {
      if (meGusta)
        await db.query('INSERT INTO "Reaccion" ("publicacionId","usuarioId","creadoEn") VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [publicacionId, usuarioId, fecha]);
      else await db.query('DELETE FROM "Reaccion" WHERE "publicacionId"=$1 AND "usuarioId"=$2', [publicacionId, usuarioId]);
      return (await db.query('SELECT COUNT(*)::int AS n FROM "Reaccion" WHERE "publicacionId"=$1', [publicacionId]))[0].n;
    },

    /* ---------- Reportes y moderación ---------- */
    /** @returns cuántos reportes abiertos tiene, o null si esa persona ya lo había reportado */
    async reportar(tipo, id, usuarioId, motivo, fecha, tx) {
      tabla(tipo);
      const [creado] = await db.query(
        `INSERT INTO "ReporteContenido" ("${tipo}Id","usuarioId",motivo,"creadoEn") VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`,
        [id, usuarioId, motivo, fecha], tx,
      );
      if (!creado) return null;
      return (await db.query(`SELECT COUNT(*)::int AS n FROM "ReporteContenido" WHERE "${tipo}Id"=$1 AND NOT resuelto`, [id], tx))[0].n;
    },
    cerrarReportes: (tipo, id, tx) => {
      tabla(tipo);
      return db.query(`UPDATE "ReporteContenido" SET resuelto=TRUE WHERE "${tipo}Id"=$1`, [id], tx);
    },
    /** Lo oculto primero y después lo que tiene más reportes abiertos. */
    porModerar(limite) {
      const parte = (tipo) => `SELECT '${tipo}' AS tipo,x.id,x.texto,x.estado,x."creadoEn",u.nombre AS autor,
          (SELECT COALESCE(json_object_agg(m.motivo,m.n),'{}'::json) FROM
            (SELECT motivo,COUNT(*)::int AS n FROM "ReporteContenido" r WHERE r."${tipo}Id"=x.id AND NOT r.resuelto GROUP BY motivo) m) AS motivos,
          (SELECT COUNT(*)::int FROM "ReporteContenido" r WHERE r."${tipo}Id"=x.id AND NOT r.resuelto) AS reportes
        FROM "${tabla(tipo)}" x JOIN pub_persona u ON u.id=x."autorId"
        WHERE x.estado='OCULTA' OR (x.estado='ACTIVA' AND EXISTS (SELECT 1 FROM "ReporteContenido" r WHERE r."${tipo}Id"=x.id AND NOT r.resuelto))`;
      return db.query(
        `SELECT * FROM (${parte('publicacion')} UNION ALL ${parte('comentario')}) t ORDER BY (estado='OCULTA') DESC, reportes DESC, "creadoEn" DESC LIMIT $1`,
        [limite],
      );
    },
  };
}
