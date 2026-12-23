/**
 * Cuentas de SUMA (tabla "Usuario"): ingreso, registro, perfil y administración, en PostgreSQL.
 * Los datos personales llegan ya cifrados; los `indice` son huellas para buscar sin descifrar.
 */
const POR_ID = 'SELECT * FROM "Usuario" WHERE id=$1';

/** @returns {import('../aplicacion/puertos.mjs').RepositorioCuentas} */
export function crearCuentasPg(db) {
  return {
    async porId(id, tx, { bloquear = false } = {}) {
      return (await db.query(POR_ID + (bloquear ? ' FOR UPDATE' : ''), [id], tx))[0];
    },
    async porCorreo(clave) {
      return (await db.query('SELECT * FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [clave]))[0];
    },

    /* ---------- Ingreso (RF-04) ---------- */
    /** Suma un intento fallido y bloquea al llegar al máximo. @returns hasta cuándo quedó bloqueada, si se bloqueó */
    async fallarIngreso(usuario, maximo, hasta, ahora) {
      const [fila] = await db.query(
        `UPDATE "Usuario" SET "intentosFallidos"=CASE WHEN "intentosFallidos"+1 >= $2 THEN 0 ELSE "intentosFallidos"+1 END,
         "bloqueadoHasta"=CASE WHEN "intentosFallidos"+1 >= $2 THEN $3 ELSE NULL END
         WHERE id=$1 AND ("bloqueadoHasta" IS NULL OR "bloqueadoHasta"<=$4) AND "passwordHash"=$5
         RETURNING "bloqueadoHasta"`,
        [usuario.id, maximo, hasta, ahora, usuario.passwordHash],
      );
      return fila?.bloqueadoHasta;
    },
    /** @returns false si la cuenta cambió desde que se leyó */
    async ingresoCorrecto(usuario, ahora, tx) {
      return (await db.query(
        'UPDATE "Usuario" SET "intentosFallidos"=0, "bloqueadoHasta"=NULL WHERE id=$1 AND "passwordHash"=$2 AND rol=$3 AND activo=$4 AND ("bloqueadoHasta" IS NULL OR "bloqueadoHasta"<=$5) RETURNING id',
        [usuario.id, usuario.passwordHash, usuario.rol, true, ahora], tx,
      )).length > 0;
    },
    nuevaClave: (id, hash, tx) => db.query('UPDATE "Usuario" SET "passwordHash"=$2, "intentosFallidos"=0, "bloqueadoHasta"=NULL WHERE id=$1', [id, hash], tx),

    /* ---------- Unicidad: el bloqueo evita dos altas simultáneas con el mismo dato ---------- */
    async celularEnUso(clave, excepto, tx) {
      await db.query('SELECT pg_advisory_xact_lock(15274004, hashtext($1))', [clave], tx);
      return (await db.query('SELECT id FROM "Usuario" WHERE COALESCE("celularIndice",celular)=$1 AND id<>$2', [clave, excepto ?? 0], tx)).length > 0;
    },
    async cedulaEnUso(clave, excepto, tx) {
      await db.query('SELECT pg_advisory_xact_lock(15274005, hashtext($1))', [clave], tx);
      return (await db.query('SELECT id FROM "Usuario" WHERE COALESCE("cedulaIndice",cedula)=$1 AND id<>$2', [clave, excepto ?? 0], tx)).length > 0;
    },
    /** Cuenta pendiente o aprobada de otra persona. */
    async cuentaEnUso(clave, tx) {
      await db.query('SELECT pg_advisory_xact_lock(15274002, hashtext($1))', [clave], tx);
      return (await db.query('SELECT id FROM "Usuario" WHERE COALESCE("cuentaIndice",cuenta)=$1 AND "cuentaEstado" IN ($2,$3,$4)',
        [clave, 'PENDIENTE', 'APROBADA', 'APROBADO'], tx)).length > 0;
    },
    /** Sin descifrar: compara huellas. */
    async correoEnUso(clave, excepto, tx) {
      return (await db.queryRaw('SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1 AND id<>$2', [clave, excepto ?? 0], tx)).length > 0;
    },

    /* ---------- Registro y perfil ---------- */
    async registrar(u, tx) {
      const filas = await db.query(
        'INSERT INTO "Usuario" (nombre,correo,celular,"passwordHash",cuenta,"tipoCuenta","cuentaEstado","correoIndice","cuentaIndice","cuentaSolicitadaEn","celularIndice","correoVerificado",provincia,cedula,"cedulaIndice","fechaNacimiento","cedulaEn","identidadDia","identidadIntentos") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING *',
        [u.nombre, u.correo, u.celular, u.passwordHash, u.cuenta, u.tipoCuenta, u.cuentaEstado, u.correoIndice, u.cuentaIndice, u.cuentaSolicitadaEn,
          u.celularIndice, false, u.provincia, u.cedula, u.cedulaIndice, u.fechaNacimiento, u.cedulaEn, u.identidadDia, u.identidadDia ? 1 : 0],
        tx,
      );
      return filas[0];
    },
    /** @param cambios columnas de "Usuario" con su valor */
    actualizar(id, cambios, tx) {
      const columnas = Object.keys(cambios);
      return db.query(`UPDATE "Usuario" SET ${columnas.map((c, i) => `"${c}"=$${i + 2}`).join(',')} WHERE id=$1`, [id, ...Object.values(cambios)], tx);
    },
    async publico(id) {
      return (await db.query('SELECT id,nombre,activo,"perfilPublico" FROM "Usuario" WHERE id=$1', [id]))[0];
    },
    async estadoCuenta(id) {
      return (await db.query('SELECT "cuentaEstado" FROM "Usuario" WHERE id=$1', [id]))[0]?.cuentaEstado;
    },
    /** @returns false si la cuenta ya está verificada: su identidad no se cambia */
    async cambiarIdentidad(id, { cedula, cedulaIndice, fechaNacimiento, cedulaEn, dia, intentos }, tx) {
      return (await db.query(
        `UPDATE "Usuario" SET cedula=$2,"cedulaIndice"=$3,"fechaNacimiento"=$4,"cedulaEn"=$5,"identidadDia"=$6,"identidadIntentos"=$7
         WHERE id=$1 AND (cedula IS NULL OR COALESCE("cuentaEstado",'') NOT IN ('APROBADO','APROBADA')) RETURNING id`,
        [id, cedula, cedulaIndice, fechaNacimiento, cedulaEn, dia, intentos], tx,
      )).length > 0;
    },
    vincularCuenta: (id, { cuenta, tipoCuenta, cuentaIndice, estado, fecha }, tx) =>
      db.query(
        'UPDATE "Usuario" SET cuenta=$2,"tipoCuenta"=$3,"cuentaIndice"=$4,"cuentaEstado"=$5,"cuentaSolicitadaEn"=$6,"cuentaRevisadaEn"=NULL,"cuentaCausa"=NULL WHERE id=$1',
        [id, cuenta, tipoCuenta, cuentaIndice, estado, fecha], tx,
      ),
    darDeBaja: (id, fecha, motivo, tx) => db.query('UPDATE "Usuario" SET activo=FALSE,"bajaEn"=$2,"bajaMotivo"=$3 WHERE id=$1', [id, fecha, motivo], tx),

    /* ---------- Administración (RF-08) ---------- */
    async buscar(texto, correoClave, limite, salto) {
      const valores = texto ? ['%' + texto + '%', correoClave] : [];
      const donde = texto ? 'WHERE LOWER(nombre) LIKE $1 OR COALESCE("correoIndice",correo)=$2' : '';
      const [{ total }] = await db.query(`SELECT COUNT(*)::int AS total FROM "Usuario" ${donde}`, valores);
      const filas = await db.query(`SELECT * FROM "Usuario" ${donde} ORDER BY id LIMIT ${Number(limite)} OFFSET ${Number(salto)}`, valores);
      return { total, filas };
    },
    async numerosDeCuenta(ids) {
      return new Map((await db.query('SELECT id,cuenta FROM "Usuario" WHERE id = ANY($1)', [ids])).map((u) => [u.id, u.cuenta]));
    },
    async crearDelEquipo(nombre, correo, rol, correoIndice, tx) {
      return (await db.query('INSERT INTO "Usuario" (nombre,correo,rol,"correoIndice") VALUES ($1,$2,$3,$4) RETURNING *', [nombre, correo, rol, correoIndice], tx))[0];
    },
    async otrosAdministradoresActivos(excepto, tx) {
      return (await db.query(
        'SELECT COUNT(*)::int AS total FROM "Usuario" u JOIN "Rol" r ON r.clave=u.rol WHERE u.activo=$1 AND r."alcanceGlobal"=$2 AND u.id<>$3', [true, true, excepto], tx,
      ))[0].total;
    },
  };
}
