/** Contrato de Referidos para el tablero y la portada: otros módulos no leen sus tablas. */

/** @returns {import('../aplicacion/puertos.mjs').Reportes} */
export function crearReportesReferidos(db) {
  const contar = async (sql, valores = []) => (await db.query(sql, valores))[0].n;
  return {
    /** Total, registrados en el mes `AAAA-MM` y cantidad por estado; de un socio o de toda la comunidad. */
    async resumen(mes, socioId = null) {
      const filas = await db.query(
        `SELECT estado, COUNT(*)::int AS n, (COUNT(*) FILTER (WHERE starts_with("creadoEn",$1)))::int AS mes
           FROM "Referido" WHERE "eliminadoEn" IS NULL AND ($2::int IS NULL OR "socioId"=$2) GROUP BY estado`,
        [mes, socioId],
      );
      const sumar = (campo) => filas.reduce((total, f) => total + f[campo], 0);
      return { total: sumar('n'), mes: sumar('mes'), estados: Object.fromEntries(filas.map((f) => [f.estado, f.n])) };
    },
    registradosEntre: (desde, hasta) =>
      contar(
        `SELECT COUNT(*)::int AS n FROM "Referido" WHERE "eliminadoEn" IS NULL
          AND "creadoEn"::timestamptz>$1::timestamptz AND "creadoEn"::timestamptz<=$2::timestamptz`,
        [desde, hasta],
      ),
    /** RF-50-2: validaciones detenidas por una falla técnica, que se reintentan solas. */
    incidenciasTecnicas: () =>
      contar(
        `SELECT ((SELECT COUNT(*) FROM "ValidacionCuenta" WHERE estado='PENDIENTE' AND "tipoCausa"='TECNICA')
          + (SELECT COUNT(*) FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado IN ('INICIAL','EN_REVISION') AND "tipoCausa"='TECNICA'))::int AS n`),
    campaniasActivas: () => contar(`SELECT COUNT(*)::int AS n FROM "Campania" WHERE estado='ACTIVA'`),
  };
}
