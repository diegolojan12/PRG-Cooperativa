/** Niveles, insignias y retos en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioLogros} */
export function crearLogrosPg(db) {
  const existe = async (tabla) => (await db.query(`SELECT 1 FROM "${tabla}" LIMIT 1`)).length > 0;
  const primera = async (consulta) => (await consulta)[0];
  return {
    niveles: (tx) => db.query('SELECT id,nombre,umbral,orden FROM "Nivel" ORDER BY umbral', [], tx),
    async reemplazarNiveles(escala, tx) {
      await db.query('DELETE FROM "Nivel"', [], tx);
      for (const n of escala)
        await db.query('INSERT INTO "Nivel" (nombre,umbral,orden) VALUES ($1,$2,$3)', [n.nombre, n.umbral, n.orden], tx);
    },
    hayNiveles: () => existe('Nivel'),

    hayInsignias: () => existe('Insignia'),
    insignias: () =>
      db.query('SELECT i.*, (SELECT COUNT(*) FROM "InsigniaUsuario" x WHERE x."insigniaId"=i.id)::int AS otorgadas FROM "Insignia" i ORDER BY i.id'),
    insigniasDe: (usuarioId) =>
      db.query(
        `SELECT i.id,i.nombre,i.descripcion,i.icono,x.fecha FROM "InsigniaUsuario" x JOIN "Insignia" i ON i.id=x."insigniaId"
          WHERE x."usuarioId"=$1 ORDER BY x.fecha DESC`,
        [usuarioId],
      ),
    crearInsignia: (i, fecha) =>
      primera(db.query(
        'INSERT INTO "Insignia" (nombre,descripcion,icono,"tipoLogro",meta,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
        [i.nombre, i.descripcion, i.icono, i.tipoLogro, i.meta, fecha],
      )),
    activarInsignia: (id, activa) => primera(db.query('UPDATE "Insignia" SET activa=$2 WHERE id=$1 RETURNING *', [id, activa])),
    insigniasPendientes: (usuarioId, tx) =>
      db.query(
        `SELECT * FROM "Insignia" i WHERE activa AND NOT EXISTS
          (SELECT 1 FROM "InsigniaUsuario" x WHERE x."insigniaId"=i.id AND x."usuarioId"=$1)`,
        [usuarioId], tx,
      ),
    /** @returns false si ya la tenía */
    async otorgarInsignia(insigniaId, usuarioId, fecha, tx) {
      return (await db.query(
        'INSERT INTO "InsigniaUsuario" ("insigniaId","usuarioId",fecha) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING fecha',
        [insigniaId, usuarioId, fecha], tx,
      )).length > 0;
    },

    retos: () =>
      db.query('SELECT r.*, (SELECT COUNT(*) FROM "RetoCumplido" c WHERE c."retoId"=r.id)::int AS cumplidos FROM "Reto" r ORDER BY r.estado, r.fin DESC'),
    retosActivos: () => db.query(`SELECT * FROM "Reto" WHERE estado='ACTIVO'`),
    /** Retos en curso ese día, con la fecha en que la persona lo cumplió (o null). */
    retosEnCurso: (usuarioId, dia) =>
      db.query(
        `SELECT r.*, c.fecha AS "cumplidoEn" FROM "Reto" r LEFT JOIN "RetoCumplido" c ON c."retoId"=r.id AND c."usuarioId"=$1
          WHERE r.estado='ACTIVO' AND r.inicio<=$2 AND r.fin>=$2 ORDER BY r.fin`,
        [usuarioId, dia],
      ),
    retosPorCumplir: (usuarioId, dia, tx) =>
      db.query(
        `SELECT * FROM "Reto" r WHERE estado='ACTIVO' AND inicio<=$2 AND fin>=$2 AND NOT EXISTS
          (SELECT 1 FROM "RetoCumplido" c WHERE c."retoId"=r.id AND c."usuarioId"=$1)`,
        [usuarioId, dia], tx,
      ),
    crearReto: (r, fecha) =>
      primera(db.query(
        'INSERT INTO "Reto" (titulo,descripcion,actividad,meta,puntos,inicio,fin,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [r.titulo, r.descripcion, r.actividad, r.meta, r.puntos, r.inicio, r.fin, fecha],
      )),
    /** Solo se editan y finalizan los retos activos. */
    editarReto: (id, r) =>
      primera(db.query(
        `UPDATE "Reto" SET titulo=$2,descripcion=$3,actividad=$4,meta=$5,puntos=$6,inicio=$7,fin=$8 WHERE id=$1 AND estado='ACTIVO' RETURNING *`,
        [id, r.titulo, r.descripcion, r.actividad, r.meta, r.puntos, r.inicio, r.fin],
      )),
    finalizarReto: (id) => primera(db.query(`UPDATE "Reto" SET estado='FINALIZADO' WHERE id=$1 AND estado='ACTIVO' RETURNING *`, [id])),
    /** @returns false si ya estaba cumplido */
    async cumplirReto(retoId, usuarioId, fecha, tx) {
      return (await db.query(
        'INSERT INTO "RetoCumplido" ("retoId","usuarioId",fecha) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING fecha',
        [retoId, usuarioId, fecha], tx,
      )).length > 0;
    },
    /** RF-45-3: participantes y personas que completaron cada reto. */
    participacion: () =>
      db.query(
        `SELECT r.titulo AS nombre,'Reto' AS tipo,
           (SELECT COUNT(*)::int FROM "RetoCumplido" c WHERE c."retoId"=r.id) AS completaron,
           (SELECT COUNT(DISTINCT m."usuarioId")::int FROM "MovimientoPuntos" m WHERE m.actividad=r.actividad AND m."cuentaLogro"
              AND m.fecha::timestamptz >= (r.inicio||'T00:00:00-05:00')::timestamptz
              AND m.fecha::timestamptz <= (r.fin||'T23:59:59.999-05:00')::timestamptz) AS participantes
         FROM "Reto" r ORDER BY r.id DESC LIMIT 50`,
      ),
  };
}
