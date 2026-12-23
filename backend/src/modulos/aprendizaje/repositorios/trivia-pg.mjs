/** Preguntas y partidas de trivia (HU-037, HU-038), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioTrivia} */
export function crearTriviaPg(db) {
  return {
    preguntas: (tema, dificultad) =>
      db.query(
        `SELECT * FROM "PreguntaTrivia" WHERE ($1::text IS NULL OR tema=$1) AND ($2::text IS NULL OR dificultad=$2) ORDER BY activa DESC, id DESC`,
        [tema, dificultad],
      ),
    async crearPregunta(p, fecha) {
      const filas = await db.query(
        'INSERT INTO "PreguntaTrivia" (enunciado,opciones,correcta,explicacion,tema,dificultad,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$7) RETURNING *',
        [p.enunciado, JSON.stringify(p.opciones), p.correcta, p.explicacion, p.tema, p.dificultad, fecha],
      );
      return filas[0];
    },
    async editarPregunta(id, p, fecha) {
      const filas = await db.query(
        'UPDATE "PreguntaTrivia" SET enunciado=$2,opciones=$3,correcta=$4,explicacion=$5,tema=$6,dificultad=$7,"actualizadoEn"=$8 WHERE id=$1 RETURNING *',
        [id, p.enunciado, JSON.stringify(p.opciones), p.correcta, p.explicacion, p.tema, p.dificultad, fecha],
      );
      return filas[0];
    },
    async activarPregunta(id, activa, fecha) {
      return (await db.query('UPDATE "PreguntaTrivia" SET activa=$2,"actualizadoEn"=$3 WHERE id=$1 RETURNING *', [id, activa, fecha]))[0];
    },
    activas: (tx) => db.query('SELECT id,enunciado,opciones,tema,dificultad FROM "PreguntaTrivia" WHERE activa', [], tx),
    cuantasActivas: async () => (await db.query('SELECT COUNT(*)::int AS n FROM "PreguntaTrivia" WHERE activa'))[0].n,
    async solucion(preguntaId, tx) {
      return (await db.query('SELECT correcta,explicacion FROM "PreguntaTrivia" WHERE id=$1', [preguntaId], tx))[0];
    },
    hayPreguntas: async () => (await db.query('SELECT 1 FROM "PreguntaTrivia" LIMIT 1')).length > 0,
    /* ---------- Partidas ---------- */
    partidasDesde: (usuarioId, desde, tx) =>
      db.query('SELECT inicio FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND inicio>$2 ORDER BY inicio', [usuarioId, desde], tx),
    historial: (usuarioId, limite) =>
      db.query('SELECT id,inicio,aciertos,puntos FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND fin IS NOT NULL ORDER BY inicio DESC LIMIT $2', [usuarioId, limite]),
    async crearPartida(usuarioId, preguntas, inicio, tx) {
      return (await db.query('INSERT INTO "PartidaTrivia" ("usuarioId",preguntas,inicio) VALUES ($1,$2,$3) RETURNING id', [usuarioId, JSON.stringify(preguntas), inicio], tx))[0].id;
    },
    async bloquearPartida(id, usuarioId, tx) {
      return (await db.query('SELECT * FROM "PartidaTrivia" WHERE id=$1 AND "usuarioId"=$2 FOR UPDATE', [id, usuarioId], tx))[0];
    },
    guardarRespuestas: (id, respuestas, tx) => db.query('UPDATE "PartidaTrivia" SET respuestas=$2 WHERE id=$1', [id, JSON.stringify(respuestas)], tx),
    terminar: (id, { fin, aciertos, puntos }, tx) => db.query('UPDATE "PartidaTrivia" SET fin=$2,aciertos=$3,puntos=$4 WHERE id=$1', [id, fin, aciertos, puntos], tx),
  };
}
