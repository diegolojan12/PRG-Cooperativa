/** Encuestas de satisfacción (HU-061), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioValoraciones} */
export function crearValoracionesPg(db) {
  return {
    async completoCapacitacion(usuarioId, capacitacionId) {
      return (await db.query('SELECT 1 FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [usuarioId, capacitacionId])).length > 0;
    },
    async asistioTaller(usuarioId, tallerId) {
      return (await db.query(`SELECT 1 FROM "InscripcionTaller" WHERE "usuarioId"=$1 AND "tallerId"=$2 AND asistencia='ASISTIO'`, [usuarioId, tallerId])).length > 0;
    },
    /** @returns false si esa persona ya había respondido */
    async crear({ actividad, actividadId, usuarioId, respuestas, comentario, fecha }) {
      const filas = await db.query(
        'INSERT INTO "Valoracion" (actividad,"actividadId","usuarioId",respuestas,comentario,fecha) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING fecha',
        [actividad, actividadId, usuarioId, JSON.stringify(respuestas), comentario, fecha],
      );
      return filas.length > 0;
    },
    todas: () => db.query('SELECT actividad,"actividadId",respuestas,comentario,fecha FROM "Valoracion" ORDER BY fecha DESC'),
    de: (actividad, ids) => db.query('SELECT "actividadId",respuestas FROM "Valoracion" WHERE actividad=$1 AND "actividadId" = ANY($2)', [actividad, ids]),
  };
}
