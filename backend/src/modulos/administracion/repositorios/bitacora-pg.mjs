/** Bitácora de acciones (tabla común "Actividad"), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioBitacora} */
export function crearBitacoraPg(db) {
  /** @param {import('../aplicacion/puertos.mjs').FiltroBitacora} f */
  const filtrar = (f) => {
    const donde = [];
    const valores = [];
    const agregar = (sql, valor) => {
      valores.push(valor);
      donde.push(sql.replace('?', '$' + valores.length));
    };
    if (f.desde) agregar('fecha>=?', f.desde);
    if (f.hasta) agregar('fecha<=?', f.hasta);
    if (f.sistema) donde.push(`"usuarioId" IS NULL AND actor='Sistema'`);
    else if (f.usuarioId) agregar('"usuarioId"=?', f.usuarioId);
    if (f.accion) agregar('accion=?', f.accion);
    return { sql: donde.length ? 'WHERE ' + donde.join(' AND ') : '', valores };
  };
  return {
    async buscar(filtros, limite, salto) {
      const { sql, valores } = filtrar(filtros);
      const [{ total }] = await db.query(`SELECT COUNT(*)::int AS total FROM "Actividad" ${sql}`, valores);
      const n = valores.length;
      const filas = await db.query(`SELECT * FROM "Actividad" ${sql} ORDER BY id DESC LIMIT $${n + 1} OFFSET $${n + 2}`, [...valores, limite, salto]);
      return { total, filas };
    },
    personas: () => db.query('SELECT id,nombre FROM pub_persona ORDER BY nombre'),
    acciones: async () => (await db.query('SELECT DISTINCT accion FROM "Actividad" ORDER BY accion')).map((x) => x.accion),
    /** Lo último que pasó, sin contar entradas y salidas. */
    recientes: (limite) =>
      db.query(`SELECT accion,detalle,fecha FROM "Actividad" WHERE accion NOT IN ('Inicio de sesión','Cierre de sesión') ORDER BY id DESC LIMIT $1`, [limite]),
  };
}
