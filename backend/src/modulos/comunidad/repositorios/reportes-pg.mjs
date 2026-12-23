/** Contrato de Comunidad para el tablero y las portadas: otros módulos no leen sus tablas. */

/** @returns {import('../aplicacion/puertos.mjs').Reportes} */
export function crearReportesComunidad(db) {
  const contar = async (sql) => (await db.query(sql))[0].n;
  return {
    publicacionesOficiales: () => contar(`SELECT COUNT(*)::int AS n FROM "Publicacion" WHERE oficial AND estado='ACTIVA'`),
    porModerar: () =>
      contar(`SELECT ((SELECT COUNT(*) FROM "Publicacion" WHERE estado='OCULTA') + (SELECT COUNT(*) FROM "Comentario" WHERE estado='OCULTA'))::int AS n`),
    recientes: (limite) =>
      db.query(
        `SELECT 'Publicación' AS tipo,titulo,estado,COALESCE("actualizadoEn","creadoEn") AS fecha FROM "Publicacion"
          WHERE oficial AND estado<>'ELIMINADA' ORDER BY fecha DESC LIMIT $1`,
        [limite],
      ),
  };
}
