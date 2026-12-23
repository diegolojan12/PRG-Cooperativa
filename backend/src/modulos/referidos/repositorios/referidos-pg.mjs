/**
 * Referidos en PostgreSQL. El correo y el celular se guardan cifrados; para buscar por correo se usa
 * su huella (`correoClave`). Los casos de uso trabajan siempre con los datos legibles.
 */
import { ESTADOS_ABIERTOS, ESTADOS_REFERIDO } from '../dominio/referidos.mjs';

const CLAVE = 'COALESCE("correoIndice",correo)';
const CON_SOCIO = 'FROM "Referido" r JOIN pub_persona u ON u.id=r."socioId"';

/** @returns {import('../aplicacion/puertos.mjs').RepositorioReferidos} */
export function crearReferidosPg(db, { cifrar, correoIndice, claveCorreo }) {
  /** Traduce el filtro a SQL. `nombreDePila`: solo se busca por el primer nombre (RF-39-1). */
  function condiciones(f) {
    const donde = ['r."eliminadoEn" IS NULL'];
    const valores = [];
    const valor = (v) => '$' + valores.push(v);
    if (f.socioId) donde.push(`r."socioId"=${valor(f.socioId)}`);
    if (f.abiertos) donde.push(`r.estado = ANY(${valor(ESTADOS_ABIERTOS)})`);
    if (f.estado) donde.push(`r.estado=${valor(f.estado)}`);
    if (f.desde) donde.push(`r."creadoEn">=${valor(f.desde)}`);
    if (f.hasta) donde.push(`r."creadoEn"<=${valor(f.hasta)}`);
    if (f.campania) donde.push(`r.campania=${valor(f.campania)}`);
    if (f.provincia) donde.push(`r.provincia=${valor(f.provincia)}`);
    if (f.buscar && f.nombreDePila)
      donde.push(`LOWER(SPLIT_PART(TRIM(r.nombre), ' ', 1)) LIKE ${valor('%' + f.buscar + '%')}`);
    else if (f.buscar) {
      const nombre = valor('%' + f.buscar + '%');
      const correo = valor(claveCorreo(f.buscar));
      donde.push(`(LOWER(r.nombre) LIKE ${nombre} OR COALESCE(r."correoIndice",r.correo)=${correo} OR LOWER(u.nombre) LIKE ${nombre})`);
    }
    return { sql: donde.join(' AND '), valores };
  }
  return {
    /* ---------- Consultas ---------- */
    async listar(filtro, limite, salto) {
      const { sql, valores } = condiciones(filtro);
      const [{ total }] = await db.query(`SELECT COUNT(*)::int AS total ${CON_SOCIO} WHERE ${sql}`, valores);
      const filas = await db.query(
        `SELECT r.*,u.nombre AS socio ${CON_SOCIO} WHERE ${sql} ORDER BY r.id DESC LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
        [...valores, limite, salto],
      );
      return { total, filas };
    },
    /** Datos de contacto de las invitaciones en curso (HU-024). */
    paraContacto(filtro) {
      const { sql, valores } = condiciones({ ...filtro, abiertos: true });
      return db.query(
        `SELECT r.nombre,r.correo,r.celular,u.nombre AS socio,r."creadoEn" ${CON_SOCIO} WHERE ${sql} ORDER BY r.id DESC`, valores);
    },
    /** Cantidad por estado, de un socio o de todos. */
    porEstado: (socioId = null) =>
      db.query(
        `SELECT estado, COUNT(*)::int AS total FROM "Referido"
          WHERE "eliminadoEn" IS NULL AND ($1::int IS NULL OR "socioId"=$1) GROUP BY estado`,
        [socioId],
      ),
    /** Campañas y provincias presentes, para los filtros. */
    opciones: () => db.query('SELECT DISTINCT campania, provincia FROM "Referido" WHERE "eliminadoEn" IS NULL'),
    async porId(id, tx, { bloquear = false } = {}) {
      return (await db.query('SELECT * FROM "Referido" WHERE id=$1 AND "eliminadoEn" IS NULL' + (bloquear ? ' FOR UPDATE' : ''), [id], tx))[0];
    },
    /** La invitación más reciente con la que llegó esa persona, con el nombre de quien la invitó. */
    async deInvitado(usuarioId) {
      const [fila] = await db.query(
        `SELECT r.*, u.nombre AS "nombreSocio" ${CON_SOCIO}
          WHERE r."usuarioId"=$1 AND r."eliminadoEn" IS NULL ORDER BY r."creadoEn" DESC LIMIT 1`,
        [usuarioId],
      );
      return fila;
    },
    /** Si esa persona ya fue referida, aunque la invitación se haya dado de baja después de registrarse. */
    async previo(usuarioId, correo, tx) {
      const [fila] = await db.query(
        `SELECT id,"socioId" FROM "Referido" WHERE "usuarioId"=$1 OR (${CLAVE}=$2 AND "eliminadoEn" IS NULL)`,
        [usuarioId, claveCorreo(correo)], tx,
      );
      return fila;
    },
    async activoPorCorreo(correo, tx) {
      const [fila] = await db.query(
        `SELECT id,"socioId",estado FROM "Referido" WHERE ${CLAVE}=$1 AND "eliminadoEn" IS NULL FOR UPDATE`, [claveCorreo(correo)], tx);
      return fila;
    },
    /** De esas personas, cuáles ya fueron referidas: por su cuenta o por su correo. */
    async yaReferidos(personas) {
      const filas = await db.query(
        `SELECT "usuarioId", CASE WHEN "eliminadoEn" IS NULL THEN ${CLAVE} END AS "correoClave" FROM "Referido"
          WHERE "usuarioId" = ANY($1) OR ${CLAVE} = ANY($2)`,
        [personas.map((p) => p.id), personas.map((p) => p.correoClave)],
      );
      const ids = new Set(filas.map((r) => r.usuarioId));
      const correos = new Set(filas.map((r) => r.correoClave));
      return new Set(personas.filter((p) => ids.has(p.id) || correos.has(p.correoClave)).map((p) => p.id));
    },

    /* ---------- Cambios ---------- */
    async crear({ nombre, correo, celular = '', socioId, creadoEn, notas = '', usuarioId = null, provincia = null }, tx) {
      const [fila] = await db.query(
        `INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn",notas,"usuarioId","correoIndice",provincia)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [nombre, cifrar('correo', correo), cifrar('celular', celular), socioId, creadoEn, notas, usuarioId, correoIndice(correo), provincia], tx,
      );
      return fila;
    },
    /** La persona invitada se registró: la invitación queda unida a su cuenta. */
    asociar: (id, { usuarioId, nombre, celular, provincia }, tx) =>
      db.query('UPDATE "Referido" SET "usuarioId"=$2,nombre=$3,celular=$4,provincia=$5 WHERE id=$1',
        [id, usuarioId, nombre, cifrar('celular', celular), provincia], tx),
    corregir: (id, { nombre, correo, celular, notas, provincia }, tx) =>
      db.query('UPDATE "Referido" SET nombre=$2,correo=$3,celular=$4,notas=$5,"correoIndice"=$6,provincia=$7 WHERE id=$1',
        [id, nombre, cifrar('correo', correo), cifrar('celular', celular), notas, correoIndice(correo), provincia], tx),
    /** RF-11-6: baja lógica que conserva el historial. */
    darDeBaja: (id, { fecha, por, motivo }, tx) =>
      db.query('UPDATE "Referido" SET "eliminadoEn"=$2,"eliminadoPor"=$3,"motivoBaja"=$4 WHERE id=$1', [id, fecha, por, motivo], tx),

    /* ---------- Validación automática ---------- */
    /** La invitación, solo si sigue en curso. */
    async abierto(id, tx, { bloquear = false } = {}) {
      const [fila] = await db.query(
        `SELECT *, ${CLAVE} AS "correoClave" FROM "Referido" WHERE id=$1 AND "eliminadoEn" IS NULL AND estado = ANY($2)` + (bloquear ? ' FOR UPDATE' : ''),
        [id, ESTADOS_ABIERTOS], tx,
      );
      return fila;
    },
    /** Invitaciones en curso de esa persona: por su cuenta o, si aún no estaba unida, por su correo. */
    abiertosDe: async (usuarioId, correoClave = null) =>
      (await db.query(
        `SELECT id FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado = ANY($3)
          AND ("usuarioId"=$1 OR ("usuarioId" IS NULL AND ${CLAVE}=$2))`,
        [usuarioId, correoClave, ESTADOS_ABIERTOS],
      )).map((f) => f.id),
    /** Nunca evaluadas, o detenidas por una falla técnica cuyo reintento ya toca. */
    porEvaluar: async (fecha, lote) =>
      (await db.query(
        `SELECT id FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado = ANY($2)
          AND ("tipoCausa" IS NULL OR ("tipoCausa"='TECNICA' AND "siguienteReintento"<=$1)) ORDER BY id LIMIT $3`,
        [fecha, ESTADOS_ABIERTOS, lote],
      )).map((f) => f.id),
    personasEnRevision: async () =>
      (await db.query(
        'SELECT DISTINCT "usuarioId" FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado=$1 AND "usuarioId" IS NOT NULL',
        [ESTADOS_REFERIDO.EN_REVISION],
      )).map((f) => f.usuarioId),
    async tieneOtroExitoso(usuarioId, excepto, tx) {
      return (await db.query(
        'SELECT 1 FROM "Referido" WHERE "usuarioId"=$1 AND id<>$2 AND estado=$3 AND "eliminadoEn" IS NULL',
        [usuarioId, excepto, ESTADOS_REFERIDO.EXITOSO], tx,
      )).length > 0;
    },
    guardarResultado: (id, r, tx) =>
      db.query(
        `UPDATE "Referido" SET estado=$2,causa=$3,"tipoCausa"=$4,intentos=intentos+1,"ultimoIntento"=$5,
           "siguienteReintento"=$6,"usuarioId"=COALESCE("usuarioId",$7),"fechaDecision"=$8,
           "campaniaId"=COALESCE($9,"campaniaId"),campania=COALESCE($10,campania),"linkEnviadoEn"=$11
         WHERE id=$1`,
        [id, r.estado, r.causa, r.tipoCausa, r.fecha, r.siguiente, r.usuarioId, r.fechaDecision, r.campania?.id ?? null, r.campania?.titulo ?? null, r.linkEnviadoEn],
        tx,
      ),
  };
}
