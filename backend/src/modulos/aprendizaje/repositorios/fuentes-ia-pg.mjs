/** Archivos que el gestor sube como fuente de la IA. Se guardan solo 24 horas. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioFuentesIA} */
export function crearFuentesIAPg(db) {
  return {
    olvidarAnteriores: (fecha) => db.query(`DELETE FROM "FuenteIA" WHERE "creadoEn" < $1`, [fecha]),
    async guardar(nombre, texto, creadoPor, fecha) {
      return (await db.query('INSERT INTO "FuenteIA" (nombre,texto,"creadoPor","creadoEn") VALUES ($1,$2,$3,$4) RETURNING id', [nombre, texto, creadoPor, fecha]))[0].id;
    },
    /** Solo quien la subió puede usarla. */
    async de(id, usuarioId) {
      return (await db.query('SELECT nombre,texto FROM "FuenteIA" WHERE id=$1 AND "creadoPor"=$2', [id, usuarioId]))[0];
    },
  };
}
