/** Productos de la Cooperativa, solicitudes de contacto y marcas aliadas, en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioAsesoria} */
export function crearAsesoriaPg(db) {
  const donde = `WHERE ($1::text IS NULL OR s.estado=$1) AND ($2::text IS NULL OR s.producto=$2)`;
  return {
    productosActivos: () => db.query('SELECT clave,nombre,tipo,icono,resumen,condiciones FROM "ProductoCooperativa" WHERE activo ORDER BY orden'),
    productos: () => db.query('SELECT clave,nombre FROM "ProductoCooperativa" ORDER BY orden'),
    async productoActivo(clave) {
      return (await db.query('SELECT clave,nombre FROM "ProductoCooperativa" WHERE clave=$1 AND activo', [clave]))[0];
    },
    solicitudesDe: (usuarioId, limite) =>
      db.query(
        'SELECT id,producto,canal,horario,estado,"creadoEn","actualizadoEn" FROM "SolicitudContacto" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT $2',
        [usuarioId, limite],
      ),
    async abierta(usuarioId, producto, estados) {
      return (await db.query(`SELECT estado FROM "SolicitudContacto" WHERE "usuarioId"=$1 AND producto=$2 AND estado = ANY($3)`, [usuarioId, producto, estados]))[0];
    },
    async crear({ usuarioId, producto, canal, horario, mensaje, fecha }) {
      const [fila] = await db.query(
        `INSERT INTO "SolicitudContacto" ("usuarioId",producto,canal,horario,mensaje,"consentimientoEn","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$6,$6) RETURNING id`,
        [usuarioId, producto, canal, horario, mensaje, fecha],
      );
      return fila.id;
    },
    /** Bandeja del asesor: primero las nuevas, con los datos de contacto del socio. */
    async buscar({ estado, producto }, limite, salto) {
      const [{ total }] = await db.query(`SELECT COUNT(*)::int AS total FROM "SolicitudContacto" s ${donde}`, [estado, producto]);
      const filas = await db.query(
        `SELECT s.*, p.nombre AS "productoNombre", u.nombre, u.correo, u.celular, u.provincia, a.nombre AS "asesorNombre"
         FROM "SolicitudContacto" s JOIN "ProductoCooperativa" p ON p.clave=s.producto JOIN pub_persona u ON u.id=s."usuarioId"
         LEFT JOIN pub_persona a ON a.id=s."asesorId" ${donde} ORDER BY (s.estado='NUEVA') DESC, s."actualizadoEn" DESC LIMIT $3 OFFSET $4`,
        [estado, producto, limite, salto],
      );
      return { total, filas };
    },
    async conteos() {
      return Object.fromEntries((await db.query('SELECT estado, COUNT(*)::int AS n FROM "SolicitudContacto" GROUP BY estado')).map((c) => [c.estado, c.n]));
    },
    nuevas: async () => (await db.query(`SELECT COUNT(*)::int AS n FROM "SolicitudContacto" WHERE estado='NUEVA'`))[0].n,
    async bloquear(id, tx) {
      const filas = await db.query(
        'SELECT s.*, p.nombre AS "productoNombre" FROM "SolicitudContacto" s JOIN "ProductoCooperativa" p ON p.clave=s.producto WHERE s.id=$1 FOR UPDATE OF s',
        [id], tx,
      );
      return filas[0];
    },
    async actualizar(id, { estado, notas, asesorId, fecha }, tx) {
      const filas = await db.query(
        'UPDATE "SolicitudContacto" SET estado=$2,notas=$3,"asesorId"=$4,"actualizadoEn"=$5 WHERE id=$1 RETURNING *',
        [id, estado, JSON.stringify(notas), asesorId, fecha], tx,
      );
      return filas[0];
    },
    convenios: () =>
      db.query('SELECT marca AS nombre,logo,fondo,categoria,beneficio,ciudad,vigente FROM "Convenio" WHERE activo ORDER BY vigente DESC, orden'),
    /* ---------- Contenido de partida: no pisa lo que el equipo ya cambió ---------- */
    sembrarProducto: (p, orden) =>
      db.query(
        'INSERT INTO "ProductoCooperativa" (clave,nombre,tipo,icono,resumen,condiciones,orden) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (clave) DO NOTHING',
        [p.clave, p.nombre, p.tipo, p.icono, p.resumen, p.condiciones, orden],
      ),
    sembrarConvenio: (c, orden) =>
      db.query(
        'INSERT INTO "Convenio" (marca,logo,fondo,categoria,beneficio,ciudad,vigente,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (marca) DO NOTHING',
        [c.nombre, c.logo ?? null, c.fondo ?? null, c.categoria, c.beneficio, c.ciudad, c.vigente, orden],
      ),
  };
}
