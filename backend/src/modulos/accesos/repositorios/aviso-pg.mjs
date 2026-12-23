/** Versiones del aviso de privacidad y términos, y su aceptación (RF-47), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioAviso} */
export function crearAvisoPg(db) {
  return {
    async vigente(tx) {
      return (await db.query('SELECT version,terminos,privacidad FROM "AvisoPrivacidad" WHERE vigente', [], tx))[0];
    },
    /** La primera aceptación deja fijada como vigente la versión de la configuración. */
    fijarInicial: (aviso, fecha, tx) =>
      db.query('INSERT INTO "AvisoPrivacidad" (version,terminos,privacidad,vigente,"publicadoEn") VALUES ($1,$2,$3,TRUE,$4) ON CONFLICT DO NOTHING',
        [aviso.version, aviso.terminos, aviso.privacidad, fecha], tx),
    historial: () => db.query('SELECT version,vigente,"publicadoEn" FROM "AvisoPrivacidad" ORDER BY "publicadoEn" DESC NULLS LAST, version DESC'),
    aceptaciones: async () => (await db.query('SELECT COUNT(*)::int AS total FROM "AceptacionTerminos"'))[0].total,
    /** Evita que dos versiones se publiquen a la vez o cambien durante un registro. */
    bloquear: (tx) => db.query('LOCK TABLE "AvisoPrivacidad" IN SHARE ROW EXCLUSIVE MODE', [], tx),
    async existe(version, tx) {
      return (await db.query('SELECT 1 FROM "AvisoPrivacidad" WHERE version=$1', [version], tx)).length > 0;
    },
    async publicar({ version, terminos, privacidad }, publicadoPor, fecha, tx) {
      await db.query('UPDATE "AvisoPrivacidad" SET vigente=FALSE WHERE vigente', [], tx);
      await db.query('INSERT INTO "AvisoPrivacidad" (version,terminos,privacidad,vigente,"publicadoEn","publicadoPor") VALUES ($1,$2,$3,TRUE,$4,$5)',
        [version, terminos, privacidad, fecha, publicadoPor], tx);
    },
    aceptar: (usuarioId, version, fecha, tx) =>
      db.query('INSERT INTO "AceptacionTerminos" ("usuarioId",version,fecha) VALUES ($1,$2,$3)', [usuarioId, version, fecha], tx),
  };
}
