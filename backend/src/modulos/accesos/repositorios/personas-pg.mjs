/**
 * Contrato de Accesos para los demás módulos: todo lo que necesitan de una persona pasa por aquí.
 * Accesos es el único dueño de la tabla "Usuario". Las consultas que solo muestran nombres usan la
 * vista `pub_persona`. Los nombres con `clave` son huellas: sirven para buscar, no revelan el dato.
 */
const CUENTA_APROBADA = `('APROBADO','APROBADA')`;
const PARTICIPANTE = `rol IN (SELECT clave FROM "Rol" WHERE interfaz='COMUNIDAD' AND NOT "alcanceGlobal")`;

/** @returns {import('../aplicacion/puertos.mjs').Personas} */
export function crearPersonasPg(db) {
  const una = async (donde, valores, tx, bloquear = false) =>
    (await db.query(`SELECT * FROM "Usuario" WHERE ${donde}` + (bloquear ? ' FOR UPDATE' : ''), valores, tx))[0];
  return {
    /** Reserva a la persona hasta el final de la transacción: dos operaciones suyas no se cruzan. */
    async bloquear(id, tx) {
      return (await db.query('SELECT id,nombre FROM "Usuario" WHERE id=$1 FOR UPDATE', [id], tx))[0];
    },
    porId: (id, tx, { bloquear = false } = {}) => una('id=$1', [id], tx, bloquear),
    porCorreoClave: (clave, tx, { bloquear = false } = {}) => una('COALESCE("correoIndice",correo)=$1', [clave], tx, bloquear),
    /** Persona activa del programa de referidos. */
    participante: (id, tx, { bloquear = false } = {}) => una(`id=$1 AND activo AND ${PARTICIPANTE}`, [id], tx, bloquear),
    participantePorCodigo: (codigo, tx, { bloquear = false } = {}) =>
      una(`"codigoReferido"=$1 AND activo AND ${PARTICIPANTE}`, [codigo], tx, bloquear),
    /** Huellas con las que se buscan su correo y su cuenta. */
    async claves(id) {
      const [fila] = await db.queryRaw(
        'SELECT activo,"correoVerificado",COALESCE("correoIndice",correo) AS "correoClave",COALESCE("cuentaIndice",cuenta) AS "cuentaClave" FROM "Usuario" WHERE id=$1', [id]);
      return fila;
    },

    /* ---------- Cuenta de la Cooperativa: el resultado lo decide la validación automática ---------- */
    /** RF-05-2: reserva la cuenta, así dos solicitudes simultáneas no la aprueban para dos personas. */
    async cuentaEnUso(cuentaClave, excepto, tx) {
      await db.query('SELECT pg_advisory_xact_lock(15274002, hashtext($1))', [cuentaClave], tx);
      return (await db.queryRaw(
        `SELECT 1 FROM "Usuario" WHERE COALESCE("cuentaIndice",cuenta)=$1 AND id<>$2 AND "cuentaEstado" IN ${CUENTA_APROBADA}`, [cuentaClave, excepto], tx)).length > 0;
    },
    guardarResultadoCuenta: (id, { estado, causa, revisadaEn, titularIndice = null }, tx) =>
      db.query(
        `UPDATE "Usuario" SET "cuentaEstado"=$2,"cuentaCausa"=$3,"cuentaRevisadaEn"=$4,
           "titularIndice"=CASE WHEN $2='APROBADO' THEN $5 ELSE "titularIndice" END WHERE id=$1`,
        [id, estado, causa, revisadaEn, titularIndice], tx,
      ),
    /** @returns la persona, o undefined si ya estaba verificada */
    async reconocerCuenta(id, fecha, tx, vinculo = null) {
      const [fila] = await db.queryRaw(
        `UPDATE "Usuario" SET "cuentaEstado"='APROBADO',"tipoCuenta"=COALESCE("tipoCuenta",'ahorros'),"cuentaCausa"=NULL,"cuentaRevisadaEn"=$2,
           vinculo=COALESCE($3,vinculo)
          WHERE id=$1 AND activo AND COALESCE("cuentaEstado",'') NOT IN ${CUENTA_APROBADA} RETURNING id,rol,"codigoReferido"`,
        [id, fecha, vinculo], tx,
      );
      return fila;
    },
    /**
     * Socio o cliente, según la Cooperativa. Solo con la cuenta verificada.
     * @returns el vínculo anterior si cambió (null si no tenía), o undefined si no cambió
     */
    async guardarVinculo(id, vinculo, tx) {
      const [fila] = await db.queryRaw(
        `UPDATE "Usuario" u SET vinculo=$2 FROM (SELECT id, vinculo AS anterior FROM "Usuario" WHERE id=$1 FOR UPDATE) p
          WHERE u.id=p.id AND u."cuentaEstado" IN ${CUENTA_APROBADA} AND u.vinculo IS DISTINCT FROM $2 RETURNING p.anterior`,
        [id, vinculo], tx,
      );
      return fila ? fila.anterior : undefined;
    },
    /** Guarda el código para invitar. @returns false si ese código ya lo tiene otra persona */
    async asignarCodigo(id, codigo, tx) {
      await db.query('SELECT pg_advisory_xact_lock(15274005)', [], tx);
      return (await db.query(
        'UPDATE "Usuario" SET "codigoReferido"=$2 WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM "Usuario" WHERE "codigoReferido"=$2) RETURNING id', [id, codigo], tx)).length > 0;
    },

    /* ---------- Listas ---------- */
    conCuentaVerificada: () =>
      db.query(`SELECT id,nombre,correo FROM "Usuario" WHERE activo AND ${PARTICIPANTE} AND "cuentaEstado" IN ${CUENTA_APROBADA} ORDER BY nombre`),
    /** Participantes registrados desde esa fecha, con la huella de su correo. */
    registradosDesde: (fecha) =>
      db.query(
        `SELECT *, COALESCE("correoIndice",correo) AS "correoClave" FROM "Usuario" WHERE activo AND ${PARTICIPANTE} AND "creadoEn">=$1 ORDER BY id DESC`, [fecha]),
    /**
     * A quién preguntar en la ronda: quien dio su cédula desde `desde` y aún no tiene la cuenta verificada
     * (pasado ese plazo se le consulta solo cuando entra a «Mi perfil»), las personas de `ademas` y los
     * clientes, que pueden hacerse socios en la agencia. Sin cédula y fecha de nacimiento no hay qué preguntar.
     */
    porVerificar: (ademas, desde) =>
      db.query(
        `SELECT id,cedula,"fechaNacimiento",correo FROM "Usuario" WHERE activo AND "correoVerificado" AND ${PARTICIPANTE}
           AND ((COALESCE("cuentaEstado",'') NOT IN ${CUENTA_APROBADA} AND cedula IS NOT NULL
               AND "fechaNacimiento" IS NOT NULL AND "cedulaEn"::timestamptz >= $2::timestamptz)
             OR id = ANY($1)
             OR ("cuentaEstado" IN ${CUENTA_APROBADA} AND cedula IS NOT NULL AND COALESCE(vinculo,'CLIENTE')='CLIENTE')) ORDER BY id`,
        [ademas, desde],
      ),
    /** Personas activas cuyo rol tiene ese módulo. @param quienes 'administradores' o 'equipo' (sin alcance global) */
    conModulo: async (modulo, quienes) =>
      (await db.query(
        `SELECT u.id FROM "Usuario" u JOIN "Rol" r ON r.clave=u.rol JOIN "RolPermiso" p ON p.rol=u.rol
          WHERE u.activo AND u."correoVerificado" AND p.modulos::jsonb ? $1 AND r."alcanceGlobal"=$2`,
        [modulo, quienes === 'administradores'],
      )).map((u) => u.id),

    /* ---------- Reportes ---------- */
    async resumen() {
      const [fila] = await db.query(
        `SELECT COUNT(*)::int AS registrados, (COUNT(*) FILTER (WHERE activo AND ${PARTICIPANTE}))::int AS "sociosActivos" FROM "Usuario"`);
      return fila;
    },
    async porVinculo() {
      const [fila] = await db.query(
        `SELECT (COUNT(*) FILTER (WHERE verificada AND vinculo='SOCIO'))::int AS socios,
                (COUNT(*) FILTER (WHERE verificada AND vinculo IS DISTINCT FROM 'SOCIO'))::int AS clientes,
                (COUNT(*) FILTER (WHERE NOT verificada))::int AS "sinCuenta"
           FROM (SELECT vinculo, COALESCE("cuentaEstado",'') IN ${CUENTA_APROBADA} AS verificada FROM "Usuario" WHERE activo AND ${PARTICIPANTE}) p`);
      return fila;
    },
    // "creadoEn" de Usuario no lleva zona: se compara en la de la sesión, con la que se guardó.
    async registradasEntre(desde, hasta) {
      const [{ n }] = await db.query(
        `SELECT COUNT(*)::int AS n FROM "Usuario" WHERE ${PARTICIPANTE}
          AND "creadoEn">$1::timestamptz::timestamp AND "creadoEn"<=$2::timestamptz::timestamp`, [desde, hasta]);
      return n;
    },
    /** RF-45-1: participantes con al menos una actividad. Entrar o salir de SUMA no cuenta. */
    async conActividad(desde, hasta) {
      const [{ n }] = await db.query(
        `SELECT COUNT(DISTINCT "usuarioId")::int AS n FROM "Actividad"
          WHERE fecha::timestamptz>$1::timestamptz AND fecha::timestamptz<=$2::timestamptz AND accion NOT IN ('Inicio de sesión','Cierre de sesión')
            AND "usuarioId" IN (SELECT id FROM "Usuario" WHERE ${PARTICIPANTE})`,
        [desde, hasta],
      );
      return n;
    },
  };
}
