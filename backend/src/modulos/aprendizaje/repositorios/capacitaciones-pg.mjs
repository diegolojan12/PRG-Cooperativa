/** Capacitaciones por módulos, inscripciones, intentos y certificados (HU-039, HU-040), en PostgreSQL. */
const SIGUIENTE = (tabla) => `(SELECT COALESCE(MAX(orden),0)+1 FROM "${tabla}" WHERE "capacitacionId"=$1)`;

/** @returns {import('../aplicacion/puertos.mjs').RepositorioCapacitaciones} */
export function crearCapacitacionesPg(db) {
  const datos = (c) => [c.titulo, c.descripcion, c.tema, c.duracionMin, c.puntajeMinimo, c.aleatorio, c.mostrarRespuestas, c.nivel, c.portada,
    JSON.stringify(c.aprendizajes), JSON.stringify(c.requisitos)];
  const tocar = (id, fecha) => db.query('UPDATE "Capacitacion" SET "actualizadoEn"=$2 WHERE id=$1', [id, fecha]);
  return {
    /** La capacitación con sus módulos, lecciones (con el archivo, si tiene) y preguntas. */
    async completa(id, tx) {
      const [c] = await db.query('SELECT * FROM "Capacitacion" WHERE id=$1', [id], tx);
      if (!c) return null;
      return {
        capacitacion: c,
        modulos: await db.query('SELECT * FROM "ModuloCapacitacion" WHERE "capacitacionId"=$1 ORDER BY orden, id', [id], tx),
        materiales: await db.query(
          `SELECT m.*, a.nombre AS "archivoNombre", a.tipo AS "archivoTipo" FROM "MaterialCapacitacion" m
           LEFT JOIN pub_archivo a ON a.id=m."archivoId" WHERE "capacitacionId"=$1 ORDER BY orden, m.id`,
          [id], tx,
        ),
        preguntas: await db.query('SELECT * FROM "PreguntaCapacitacion" WHERE "capacitacionId"=$1 ORDER BY orden, id', [id], tx),
      };
    },
    async publicada(id) {
      return (await db.query(`SELECT titulo FROM "Capacitacion" WHERE id=$1 AND estado='PUBLICADA'`, [id]))[0];
    },
    /** Para el equipo: todas, con su tamaño y resultados. */
    todas: () =>
      db.query(
        `SELECT c.*, (SELECT COUNT(*)::int FROM "ModuloCapacitacion" m WHERE m."capacitacionId"=c.id) AS modulos,
           (SELECT COUNT(*)::int FROM "MaterialCapacitacion" m WHERE m."capacitacionId"=c.id) AS lecciones,
           (SELECT COUNT(*)::int FROM "PreguntaCapacitacion" p WHERE p."capacitacionId"=c.id AND p.tipo<>'ABIERTA') AS preguntas,
           (SELECT COUNT(*)::int FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id) AS participantes,
           (SELECT COUNT(*)::int FROM "Certificado" x WHERE x."capacitacionId"=c.id) AS aprobados
         FROM "Capacitacion" c ORDER BY c."actualizadoEn" DESC`,
      ),
    /** Catálogo del socio: publicadas, con su certificado y si está inscrito. */
    async catalogo(usuarioId, limite, salto) {
      const [{ total }] = await db.query(`SELECT COUNT(*)::int AS total FROM "Capacitacion" WHERE estado='PUBLICADA'`);
      const filas = await db.query(
        `SELECT c.id,c.titulo,c.descripcion,c.tema,c.nivel,c.portada,c."duracionMin",c."puntajeMinimo",
           (SELECT codigo FROM "Certificado" x WHERE x."capacitacionId"=c.id AND x."usuarioId"=$1) AS certificado,
           EXISTS (SELECT 1 FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id AND i."usuarioId"=$1) AS inscrito,
           (SELECT COUNT(*)::int FROM "ModuloCapacitacion" m WHERE m."capacitacionId"=c.id) AS modulos,
           (SELECT COUNT(*)::int FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id) AS estudiantes
         FROM "Capacitacion" c WHERE estado='PUBLICADA' ORDER BY c."publicadaEn" DESC, c.id DESC LIMIT $2 OFFSET $3`,
        [usuarioId, limite, salto],
      );
      return { total, filas };
    },
    estudiantes: async (id) => (await db.query('SELECT COUNT(*)::int AS n FROM "InscripcionCapacitacion" WHERE "capacitacionId"=$1', [id]))[0].n,
    async valorada(id, usuarioId) {
      return (await db.query(`SELECT 1 FROM "Valoracion" WHERE actividad='CAPACITACION' AND "actividadId"=$1 AND "usuarioId"=$2`, [id, usuarioId])).length > 0;
    },
    async crear(c, creadoPor, fecha) {
      const filas = await db.query(
        `INSERT INTO "Capacitacion" (titulo,descripcion,tema,"duracionMin","puntajeMinimo",aleatorio,"mostrarRespuestas",nivel,portada,aprendizajes,requisitos,"creadoPor","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING *`,
        [...datos(c), creadoPor, fecha],
      );
      return filas[0];
    },
    async editar(id, c, fecha) {
      const filas = await db.query(
        `UPDATE "Capacitacion" SET titulo=$2,descripcion=$3,tema=$4,"duracionMin"=$5,"puntajeMinimo"=$6,aleatorio=$7,"mostrarRespuestas"=$8,
           nivel=$9,portada=$10,aprendizajes=$11,requisitos=$12,"actualizadoEn"=$13
         WHERE id=$1 RETURNING *`,
        [id, ...datos(c), fecha],
      );
      return filas[0];
    },
    async cambiarEstado(id, estado, fecha) {
      const filas = await db.query(
        `UPDATE "Capacitacion" SET estado=$2,"actualizadoEn"=$3,"publicadaEn"=CASE WHEN $2='PUBLICADA' THEN COALESCE("publicadaEn",$3) ELSE "publicadaEn" END WHERE id=$1 RETURNING *`,
        [id, estado, fecha],
      );
      return filas[0];
    },
    /** Guarda en BORRADOR una capacitación completa hecha con IA. @returns su id */
    guardarGenerada: ({ capacitacion: c, modulos, final, minutos, creadoPor, fecha }) =>
      db.transaction(async (tx) => {
        const [fila] = await db.query(
          `INSERT INTO "Capacitacion" (titulo,descripcion,tema,"duracionMin","puntajeMinimo",aleatorio,"mostrarRespuestas",nivel,portada,aprendizajes,requisitos,"creadoPor","creadoEn","actualizadoEn","generadoIA")
           VALUES ($1,$2,$3,$4,70,false,true,$5,NULL,$6,'[]',$7,$8,$8,true) RETURNING id`,
          [c.titulo, c.descripcion, c.tema, minutos, c.nivel, JSON.stringify(c.aprendizajes), creadoPor, fecha], tx,
        );
        let ordenLeccion = 0;
        let ordenPregunta = 0;
        const guardarPregunta = (p, moduloId) =>
          db.query(
            'INSERT INTO "PreguntaCapacitacion" ("capacitacionId","moduloId",tipo,enunciado,opciones,correctas,tema,explicacion,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
            [fila.id, moduloId, p.tipo, p.enunciado, JSON.stringify(p.opciones), JSON.stringify(p.correctas), p.tema, p.explicacion, ++ordenPregunta], tx,
          );
        for (const [i, m] of modulos.entries()) {
          const [mod] = await db.query('INSERT INTO "ModuloCapacitacion" ("capacitacionId",titulo,descripcion,orden) VALUES ($1,$2,$3,$4) RETURNING id',
            [fila.id, m.titulo, m.descripcion, i + 1], tx);
          for (const l of m.lecciones)
            await db.query(
              'INSERT INTO "MaterialCapacitacion" ("capacitacionId","moduloId",tipo,titulo,contenido,transcripcion,minutos,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
              [fila.id, mod.id, 'TEXTO', l.titulo, l.contenido, '', l.minutos, ++ordenLeccion], tx,
            );
          for (const p of m.preguntas) await guardarPregunta(p, mod.id);
        }
        for (const p of final) await guardarPregunta(p, null);
        return fila.id;
      }),
    /* ---------- Módulos, lecciones y preguntas ---------- */
    async modulo(id, moduloId, tx) {
      return (await db.query('SELECT * FROM "ModuloCapacitacion" WHERE id=$1 AND "capacitacionId"=$2', [moduloId, id], tx))[0];
    },
    async agregarModulo(id, m, fecha) {
      const [fila] = await db.query(
        `INSERT INTO "ModuloCapacitacion" ("capacitacionId",titulo,descripcion,orden) VALUES ($1,$2,$3,${SIGUIENTE('ModuloCapacitacion')}) RETURNING *`,
        [id, m.titulo, m.descripcion],
      );
      await tocar(id, fecha);
      return fila;
    },
    async editarModulo(id, moduloId, m) {
      return (await db.query('UPDATE "ModuloCapacitacion" SET titulo=$3,descripcion=$4 WHERE id=$2 AND "capacitacionId"=$1 RETURNING *', [id, moduloId, m.titulo, m.descripcion]))[0];
    },
    async quitarModulo(id, moduloId) {
      return (await db.query('DELETE FROM "ModuloCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING titulo', [id, moduloId]))[0];
    },
    async archivoExiste(archivoId) {
      return (await db.query('SELECT 1 FROM pub_archivo WHERE id=$1', [archivoId])).length > 0;
    },
    async agregarLeccion(id, moduloId, m, fecha) {
      const [fila] = await db.query(
        `INSERT INTO "MaterialCapacitacion" ("capacitacionId","moduloId",tipo,titulo,url,"archivoId",contenido,transcripcion,minutos,orden)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,${SIGUIENTE('MaterialCapacitacion')}) RETURNING *`,
        [id, moduloId, m.tipo, m.titulo, m.url, m.archivoId, m.contenido, m.transcripcion, m.minutos],
      );
      await tocar(id, fecha);
      return fila;
    },
    async quitarLeccion(id, leccionId) {
      return (await db.query('DELETE FROM "MaterialCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING titulo', [id, leccionId]))[0];
    },
    async agregarPregunta(id, moduloId, p, fecha) {
      const [fila] = await db.query(
        `INSERT INTO "PreguntaCapacitacion" ("capacitacionId","moduloId",tipo,enunciado,opciones,correctas,tema,explicacion,orden)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,${SIGUIENTE('PreguntaCapacitacion')}) RETURNING *`,
        [id, moduloId, p.tipo, p.enunciado, JSON.stringify(p.opciones), JSON.stringify(p.correctas), p.tema, p.explicacion],
      );
      await tocar(id, fecha);
      return fila;
    },
    async quitarPregunta(id, preguntaId) {
      return (await db.query('DELETE FROM "PreguntaCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING enunciado', [id, preguntaId]))[0];
    },
    /* ---------- Avance del socio ---------- */
    async inscripcion(usuarioId, id, tx, { bloquear = false } = {}) {
      return (await db.query('SELECT * FROM "InscripcionCapacitacion" WHERE "usuarioId"=$1 AND "capacitacionId"=$2' + (bloquear ? ' FOR UPDATE' : ''), [usuarioId, id], tx))[0];
    },
    /** @returns false si ya estaba inscrito */
    async inscribir(id, usuarioId, fecha) {
      return (await db.query(
        'INSERT INTO "InscripcionCapacitacion" ("capacitacionId","usuarioId","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$3) ON CONFLICT DO NOTHING RETURNING "creadoEn"',
        [id, usuarioId, fecha],
      )).length > 0;
    },
    guardarAvance: (id, usuarioId, { completadas, modulosAprobados }, fecha, tx) =>
      db.query(
        'UPDATE "InscripcionCapacitacion" SET completadas=$3,"modulosAprobados"=$4,"actualizadoEn"=$5 WHERE "capacitacionId"=$1 AND "usuarioId"=$2',
        [id, usuarioId, JSON.stringify(completadas), JSON.stringify(modulosAprobados), fecha], tx,
      ),
    registrarIntento: ({ id, moduloId, usuarioId, respuestas, puntaje, aprobado, temasRevisar, fecha }, tx) =>
      db.query(
        'INSERT INTO "IntentoCapacitacion" ("capacitacionId","moduloId","usuarioId",respuestas,puntaje,aprobado,"temasRevisar",fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [id, moduloId, usuarioId, JSON.stringify(respuestas).slice(0, 20000), puntaje, aprobado, JSON.stringify(temasRevisar), fecha], tx,
      ),
    /* ---------- Certificados ---------- */
    async certificado(usuarioId, id, tx) {
      return (await db.query('SELECT codigo,puntaje,fecha FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [usuarioId, id], tx))[0];
    },
    /** @returns false si ya tenía certificado: los puntos solo se dan la primera vez */
    async certificar({ codigo, usuarioId, id, puntaje, fecha }, tx) {
      return (await db.query(
        'INSERT INTO "Certificado" (codigo,"usuarioId","capacitacionId",puntaje,fecha) VALUES ($1,$2,$3,$4,$5) ON CONFLICT ("usuarioId","capacitacionId") DO NOTHING RETURNING codigo',
        [codigo, usuarioId, id, puntaje, fecha], tx,
      )).length > 0;
    },
    certificadosDe: (usuarioId) =>
      db.query(
        `SELECT x.codigo, x.puntaje, x.fecha, c.id AS "capacitacionId", c.titulo, c.tema, c.portada
         FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId"
         WHERE x."usuarioId"=$1 ORDER BY x.fecha DESC, x.codigo`,
        [usuarioId],
      ),
    /** Para el PDF: solo su dueño lo descarga. */
    async certificadoDe(codigo, usuarioId) {
      return (await db.query(
        `SELECT x.*, c.titulo, u."nombreCertificado" AS nombre FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId" JOIN pub_persona u ON u.id=x."usuarioId"
         WHERE x.codigo=$1 AND x."usuarioId"=$2`,
        [codigo, usuarioId],
      ))[0];
    },
    async porCodigo(codigo) {
      return (await db.query(
        `SELECT x.fecha, c.titulo, u."nombreCertificado" AS nombre FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId" JOIN pub_persona u ON u.id=x."usuarioId" WHERE x.codigo=$1`,
        [codigo],
      ))[0];
    },
  };
}
