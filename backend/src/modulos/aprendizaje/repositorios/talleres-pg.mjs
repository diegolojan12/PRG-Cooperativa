/** Talleres e inscripciones (HU-041 a HU-043), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioTalleres} */
export function crearTalleresPg(db) {
  const columnas = (t) => [t.titulo, t.descripcion, t.fecha, t.duracionMin, t.lugar, t.enlace, t.cupos, t.modalidad, t.facilitador, JSON.stringify(t.agenda), t.portada];
  return {
    async porId(id, tx, { bloquear = false } = {}) {
      return (await db.query('SELECT * FROM "Taller" WHERE id=$1' + (bloquear ? ' FOR UPDATE' : ''), [id], tx))[0];
    },
    inscritos: async (id, tx) =>
      (await db.query(`SELECT COUNT(*)::int AS n FROM "InscripcionTaller" WHERE "tallerId"=$1 AND estado='INSCRITO'`, [id], tx))[0].n,
    /** Para el equipo: todos, con inscritos y asistentes. */
    todos: () =>
      db.query(
        `SELECT t.*, (SELECT COUNT(*)::int FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.estado='INSCRITO') AS inscritos,
           (SELECT COUNT(*)::int FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.asistencia='ASISTIO') AS asistentes
         FROM "Taller" t ORDER BY t.fecha DESC`,
      ),
    /** Para el socio: los próximos publicados y los suyos de los últimos días, con su inscripción. */
    delSocio: (usuarioId, ahora, desde) =>
      db.query(
        `SELECT t.id,t.titulo,t.descripcion,t.fecha,t."duracionMin",t.lugar,t.cupos,t.estado,t.modalidad,t.facilitador,t.portada,
           (SELECT COUNT(*)::int FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.estado='INSCRITO') AS inscritos,
           i.estado AS "miEstado", i.asistencia AS "miAsistencia",
           EXISTS (SELECT 1 FROM "Valoracion" v WHERE v.actividad='TALLER' AND v."actividadId"=t.id AND v."usuarioId"=$1) AS valorado
         FROM "Taller" t LEFT JOIN "InscripcionTaller" i ON i."tallerId"=t.id AND i."usuarioId"=$1
         WHERE (t.estado='PUBLICADO' AND t.fecha>$2) OR (i."usuarioId" IS NOT NULL AND t.fecha>$3)
         ORDER BY t.fecha`,
        [usuarioId, ahora, desde],
      ),
    async inscripcion(tallerId, usuarioId, tx) {
      return (await db.query('SELECT estado,asistencia FROM "InscripcionTaller" WHERE "tallerId"=$1 AND "usuarioId"=$2', [tallerId, usuarioId], tx))[0];
    },
    async valoro(tallerId, usuarioId) {
      return (await db.query(`SELECT 1 FROM "Valoracion" WHERE actividad='TALLER' AND "actividadId"=$1 AND "usuarioId"=$2`, [tallerId, usuarioId])).length > 0;
    },
    async crear(t, creadoPor, fecha) {
      const filas = await db.query(
        `INSERT INTO "Taller" (titulo,descripcion,fecha,"duracionMin",lugar,enlace,cupos,modalidad,facilitador,agenda,portada,"creadoPor","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING *`,
        [...columnas(t), creadoPor, fecha],
      );
      return filas[0];
    },
    async editar(id, t, fecha, tx) {
      const filas = await db.query(
        `UPDATE "Taller" SET titulo=$2,descripcion=$3,fecha=$4,"duracionMin"=$5,lugar=$6,enlace=$7,cupos=$8,modalidad=$9,facilitador=$10,agenda=$11,portada=$12,"actualizadoEn"=$13
         WHERE id=$1 RETURNING *`,
        [id, ...columnas(t), fecha], tx,
      );
      return filas[0];
    },
    /** Cancela el taller, anula sus inscripciones y devuelve a quiénes hay que avisar. */
    async cancelar(id, fecha, tx) {
      await db.query(`UPDATE "Taller" SET estado='CANCELADO',"actualizadoEn"=$2 WHERE id=$1`, [id, fecha], tx);
      return (await db.query(`UPDATE "InscripcionTaller" SET estado='ANULADA' WHERE "tallerId"=$1 AND estado='INSCRITO' RETURNING "usuarioId"`, [id], tx)).map((f) => f.usuarioId);
    },
    inscribir: (tallerId, usuarioId, fecha, tx) =>
      db.query(
        `INSERT INTO "InscripcionTaller" ("tallerId","usuarioId",estado,"creadoEn") VALUES ($1,$2,'INSCRITO',$3)
         ON CONFLICT ("tallerId","usuarioId") DO UPDATE SET estado='INSCRITO',"creadoEn"=$3`,
        [tallerId, usuarioId, fecha], tx,
      ),
    /** @returns false si no estaba inscrito */
    async anular(tallerId, usuarioId, tx) {
      return (await db.query(`UPDATE "InscripcionTaller" SET estado='ANULADA' WHERE "tallerId"=$1 AND "usuarioId"=$2 AND estado='INSCRITO' RETURNING 1`, [tallerId, usuarioId], tx)).length > 0;
    },
    listaDeInscritos: (tallerId) =>
      db.query(
        `SELECT u.id, u.nombre, i.asistencia FROM "InscripcionTaller" i JOIN pub_persona u ON u.id=i."usuarioId"
         WHERE i."tallerId"=$1 AND i.estado='INSCRITO' ORDER BY u.nombre`,
        [tallerId],
      ),
    /** @returns false si esa persona no está inscrita */
    async marcarAsistencia(tallerId, usuarioId, asistio, tx) {
      return (await db.query(`UPDATE "InscripcionTaller" SET asistencia=$3 WHERE "tallerId"=$1 AND "usuarioId"=$2 AND estado='INSCRITO' RETURNING 1`,
        [tallerId, usuarioId, asistio ? 'ASISTIO' : 'NO_ASISTIO'], tx)).length > 0;
    },
    publicadosEntre: (desde, hasta) => db.query(`SELECT * FROM "Taller" WHERE estado='PUBLICADO' AND fecha > $1 AND fecha <= $2`, [desde, hasta]),
    async inscritosIds(tallerId) {
      return (await db.query(`SELECT "usuarioId" FROM "InscripcionTaller" WHERE "tallerId"=$1 AND estado='INSCRITO'`, [tallerId])).map((f) => f.usuarioId);
    },
  };
}
