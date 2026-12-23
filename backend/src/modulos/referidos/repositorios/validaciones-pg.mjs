/** Solicitudes de validación de cuenta y ejecuciones de la verificación con la Cooperativa, en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioValidaciones} */
export function crearValidacionesPg(db) {
  return {
    /** RF-05: un reintento no crea otra solicitud mientras exista una pendiente. */
    async solicitar(usuarioId, tipoCuenta, fecha, tx) {
      const [fila] = await db.query(
        `INSERT INTO "ValidacionCuenta" ("usuarioId","tipoCuenta",estado,"siguienteReintento","creadoEn")
         VALUES ($1,$2,'PENDIENTE',$3,$3)
         ON CONFLICT ("usuarioId") WHERE estado='PENDIENTE' DO UPDATE SET "tipoCuenta"=EXCLUDED."tipoCuenta"
         RETURNING id`,
        [usuarioId, tipoCuenta, fecha], tx,
      );
      return fila.id;
    },
    async ultimaDe(usuarioId) {
      const [fila] = await db.query(
        `SELECT estado,"tipoCausa",causa,intentos,"ultimoIntento","siguienteReintento"
           FROM "ValidacionCuenta" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 1`,
        [usuarioId],
      );
      return fila;
    },
    /** @returns identificador de la solicitud pendiente, si la hay */
    async pendienteDe(usuarioId) {
      return (await db.query(`SELECT id FROM "ValidacionCuenta" WHERE "usuarioId"=$1 AND estado='PENDIENTE'`, [usuarioId]))[0]?.id;
    },
    async pendiente(id, tx, { bloquear = false } = {}) {
      return (await db.query(
        `SELECT * FROM "ValidacionCuenta" WHERE id=$1 AND estado='PENDIENTE'` + (bloquear ? ' FOR UPDATE' : ''), [id], tx))[0];
    },
    /** RF-05-3: pendientes, de la más antigua a la más reciente, y la última carga de la fuente. */
    async pendientes(limite, salto) {
      const desde = `FROM "ValidacionCuenta" v JOIN pub_persona u ON u.id=v."usuarioId" WHERE v.estado='PENDIENTE' AND u.activo`;
      const [{ total }] = await db.query('SELECT COUNT(*)::int AS total ' + desde);
      const filas = await db.query(
        `SELECT v."usuarioId",u.nombre,v."tipoCuenta",v."creadoEn",v."tipoCausa",v.causa,v.intentos,v."ultimoIntento",v."siguienteReintento"
         ${desde} ORDER BY v."creadoEn",v.id LIMIT $1 OFFSET $2`,
        [limite, salto],
      );
      const [fuente] = await db.query('SELECT referencia,"fechaCorte","cargadoEn",registros FROM "CargaInstitucional" ORDER BY id DESC LIMIT 1');
      return { total, filas, fuente: fuente ?? null };
    },
    porReintentar: async (fecha, lote) =>
      (await db.query(
        `SELECT id FROM "ValidacionCuenta" WHERE estado='PENDIENTE' AND "siguienteReintento"<=$1
          ORDER BY "siguienteReintento" LIMIT $2`,
        [fecha, lote],
      )).map((f) => f.id),
    guardarResultado: (id, r, tx) =>
      db.query(
        `UPDATE "ValidacionCuenta" SET estado=$2,"tipoCausa"=$3,causa=$4,intentos=$5,"ultimoIntento"=$6,
           "siguienteReintento"=$7,"reglaVersion"=$8,"fuenteReferencia"=$9,"fuenteFecha"=$10,"resueltoEn"=$11
         WHERE id=$1`,
        [id, r.estado, r.tipoCausa, r.causa, r.intento, r.fecha, r.siguiente, r.reglaVersion, r.fuenteReferencia, r.fuenteFecha, r.resueltoEn],
        tx,
      ),

    /* ---------- Verificación por lote con la Cooperativa ---------- */
    /** La mejor ejecución desde esa fecha: primero una completa y, si no hay, la más reciente. */
    async verificacionDesde(fecha) {
      const [fila] = await db.query(
        'SELECT fecha,completa FROM "VerificacionCooperativa" WHERE fecha>=$1 ORDER BY completa DESC, fecha DESC LIMIT 1', [fecha]);
      return fila;
    },
    async guardarVerificacion({ origen, fecha, completa, consultadas, nuevosSocios }) {
      const [fila] = await db.query(
        `INSERT INTO "VerificacionCooperativa" (origen,fecha,completa,consultadas,"nuevosSocios")
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [origen, fecha, completa, consultadas, nuevosSocios],
      );
      return fila;
    },
    ultimasVerificaciones: (limite) =>
      db.query('SELECT id,origen,fecha,completa,consultadas,"nuevosSocios" FROM "VerificacionCooperativa" ORDER BY id DESC LIMIT $1', [limite]),
  };
}
