/** Juegos interactivos y sus partidas, en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioJuegos} */
export function crearJuegosPg(db) {
  return {
    async porId(id, tx) {
      return (await db.query('SELECT * FROM "Juego" WHERE id=$1', [id], tx))[0];
    },
    /** Para el equipo: todos, con cuántas partidas tiene cada uno. */
    todos: () =>
      db.query(
        `SELECT j.id,j.tipo,j.titulo,j.descripcion,j.tema,j.estado,j."generadoIA",j."actualizadoEn",
           (SELECT COUNT(*)::int FROM "PartidaJuego" p WHERE p."juegoId"=j.id) AS partidas
         FROM "Juego" j ORDER BY j."actualizadoEn" DESC`,
      ),
    /** Para el socio: los publicados, con su mejor resultado y si ya ganó los puntos. */
    publicados: (usuarioId) =>
      db.query(
        `SELECT j.id,j.tipo,j.titulo,j.descripcion,j.tema,
           (SELECT MAX(p.aciertos::float / NULLIF(p.total,0)) FROM "PartidaJuego" p WHERE p."juegoId"=j.id AND p."usuarioId"=$1) AS mejor,
           EXISTS (SELECT 1 FROM "PartidaJuego" p WHERE p."juegoId"=j.id AND p."usuarioId"=$1 AND p.puntos>0) AS ganado
         FROM "Juego" j WHERE estado='PUBLICADO' ORDER BY j."publicadoEn" DESC, j.id DESC`,
        [usuarioId],
      ),
    async yaGano(juegoId, usuarioId, tx) {
      return (await db.query('SELECT 1 FROM "PartidaJuego" WHERE "juegoId"=$1 AND "usuarioId"=$2 AND puntos>0', [juegoId, usuarioId], tx)).length > 0;
    },
    async crear(j, { generadoIA, creadoPor, fecha, estado = 'BORRADOR' }, tx) {
      const filas = await db.query(
        `INSERT INTO "Juego" (tipo,titulo,descripcion,tema,contenido,"generadoIA","creadoPor",estado,"creadoEn","actualizadoEn","publicadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,CASE WHEN $8='PUBLICADO' THEN $9 END) RETURNING *`,
        [j.tipo, j.titulo, j.descripcion, j.tema, JSON.stringify(j.contenido), generadoIA, creadoPor, estado, fecha], tx,
      );
      return filas[0];
    },
    async editar(id, j, { generadoIA, fecha }) {
      const filas = await db.query(
        'UPDATE "Juego" SET titulo=$2,descripcion=$3,tema=$4,contenido=$5,"actualizadoEn"=$6,"generadoIA"=("generadoIA" OR $7) WHERE id=$1 RETURNING *',
        [id, j.titulo, j.descripcion, j.tema, JSON.stringify(j.contenido), fecha, generadoIA],
      );
      return filas[0];
    },
    async cambiarEstado(id, estado, fecha) {
      const filas = await db.query(
        `UPDATE "Juego" SET estado=$2,"actualizadoEn"=$3,"publicadoEn"=CASE WHEN $2='PUBLICADO' THEN COALESCE("publicadoEn",$3) ELSE "publicadoEn" END WHERE id=$1 RETURNING *`,
        [id, estado, fecha],
      );
      return filas[0];
    },
    /** Marca en Configuración que el contenido de partida ya se agregó, para no volver a ponerlo si el equipo lo borra. */
    async sembrado(clave) {
      return (await db.query('SELECT 1 FROM "Configuracion" WHERE clave=$1', [clave])).length > 0;
    },
    marcarSembrado: (clave, tx) => db.query('INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING', [clave, 'true'], tx),
    async registrarPartida({ juegoId, usuarioId, aciertos, total, puntos, fecha }, tx) {
      const filas = await db.query(
        'INSERT INTO "PartidaJuego" ("juegoId","usuarioId",aciertos,total,puntos,fecha) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
        [juegoId, usuarioId, aciertos, total, puntos, fecha], tx,
      );
      return filas[0].id;
    },
  };
}
