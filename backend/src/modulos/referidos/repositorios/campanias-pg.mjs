/** Campañas de referidos en PostgreSQL. */
import { Campania } from '../dominio/campanias.mjs';

/** @returns {import('../aplicacion/puertos.mjs').RepositorioCampanias} */
export function crearCampaniasPg(db) {
  return {
    async listar(estado, limite, salto) {
      const [{ total }] = await db.query('SELECT COUNT(*)::int AS total FROM "Campania" WHERE ($1::text IS NULL OR estado=$1)', [estado]);
      const filas = await db.query(
        `SELECT c.*, (SELECT COUNT(*)::int FROM "Referido" r WHERE r."campaniaId"=c.id AND r.estado='EXITOSO') AS aprobados
           FROM "Campania" c WHERE ($1::text IS NULL OR c.estado=$1) ORDER BY c.id DESC LIMIT $2 OFFSET $3`,
        [estado, limite, salto],
      );
      return { total, items: filas.map((f) => ({ ...new Campania(f), aprobados: f.aprobados })) };
    },
    async reservar(id, tx) {
      const [fila] = await db.query('SELECT * FROM "Campania" WHERE id=$1 FOR UPDATE', [id], tx);
      return fila && new Campania(fila);
    },
    /** Las demás campañas activas. Nadie más puede activar otra hasta que termine la transacción. */
    async otrasActivas(id, tx) {
      await db.query('SELECT pg_advisory_xact_lock(15274006)', [], tx);
      return (await db.query(`SELECT * FROM "Campania" WHERE estado='ACTIVA' AND id<>$1`, [id], tx)).map((f) => new Campania(f));
    },
    vigentes: async (provincia, hoy, tx) =>
      (await db.query(
        `SELECT * FROM "Campania" WHERE estado='ACTIVA' AND inicio<=$1 AND fin>=$1 AND provincias::jsonb ? $2 ORDER BY fin,id`,
        [hoy, provincia], tx,
      )).map((f) => new Campania(f)),
    async crear(d, por, fecha, tx) {
      const [fila] = await db.query(
        `INSERT INTO "Campania" (titulo,descripcion,inicio,fin,provincias,"puntosSocio","puntosReferido",estado,"creadoPor","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,'BORRADOR',$8,$9,$9) RETURNING *`,
        [d.titulo, d.descripcion, d.inicio, d.fin, JSON.stringify(d.provincias), d.puntosSocio, d.puntosReferido, por, fecha], tx,
      );
      return new Campania(fila);
    },
    guardarDatos: (id, d, fecha, tx) =>
      db.query(
        `UPDATE "Campania" SET titulo=$2,descripcion=$3,inicio=$4,fin=$5,provincias=$6,"puntosSocio"=$7,"puntosReferido"=$8,"actualizadoEn"=$9 WHERE id=$1`,
        [id, d.titulo, d.descripcion, d.inicio, d.fin, JSON.stringify(d.provincias), d.puntosSocio, d.puntosReferido, fecha], tx,
      ),
    guardarEstado: (c, fecha, tx) =>
      db.query('UPDATE "Campania" SET estado=$2,"activadaEn"=$3,"finalizadaEn"=$4,"actualizadoEn"=$5 WHERE id=$1',
        [c.id, c.estado, c.activadaEn, c.finalizadaEn, fecha], tx),
    /** Finaliza las que pasaron su fecha de fin y devuelve cuáles fueron. */
    finalizarVencidas: (hoy, fecha) =>
      db.query(
        `UPDATE "Campania" SET estado='FINALIZADA',"finalizadaEn"=$2,"actualizadoEn"=$2
          WHERE estado IN ('ACTIVA','PAUSADA') AND fin<$1 RETURNING id,titulo`,
        [hoy, fecha],
      ),
    /** RF-37: un solo aviso por campaña a cada participante de sus provincias. @returns cuántos se crearon */
    async avisar(campania, titulo, mensaje, fecha, tx) {
      const avisos = await db.query(
        `INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave)
         SELECT u.id, $1, $2, $3, 'campania:' || $4 || ':' || u.id FROM pub_persona u
          WHERE u.activo AND u.participante AND u.provincia = ANY($5::text[])
         ON CONFLICT (clave) DO NOTHING RETURNING id`,
        [titulo, mensaje, fecha, String(campania.id), campania.provincias], tx,
      );
      return avisos.length;
    },
  };
}
