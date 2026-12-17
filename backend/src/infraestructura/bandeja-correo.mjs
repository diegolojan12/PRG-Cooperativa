const REENVIABLE = `estado='FALLIDO' AND cuerpo IS NOT NULL AND (vence IS NULL OR vence>now())`;

/**
 * Bandeja de salida de correos (patrón outbox). La API solo guarda aquí; no conoce la cola ni el
 * proveedor. Si se pasa `client`, el correo se confirma o se descarta junto con la operación.
 */
export class BandejaCorreo {
  constructor(db) {
    this.db = db;
  }

  /**
   * @param mensaje { to, subject, text }
   * @param opciones.vence    fecha ISO en la que el contenido deja de servir
   * @param opciones.vigencia [tipo, clave] del código o enlace que debe seguir vigente al enviar
   */
  async guardar({ to, subject, text }, { vence = null, vigencia = [null, null] } = {}, client) {
    await this.db.queryRaw(
      `INSERT INTO "CorreoPendiente" (destinatario,asunto,cuerpo,vence,"vigenciaTipo","vigenciaClave") VALUES ($1,$2,$3,$4,$5,$6)`,
      [this.db.datos.cifrar('correo', to), subject, this.db.datos.cifrar('cuerpo', text), vence, ...vigencia],
      client,
    );
  }

  /**
   * atrasados: ya deberían haber salido, así que el worker está apagado o atascado;
   * reenviables: agotaron sus intentos pero todavía sirven; causa: código del último fallo.
   */
  async estado() {
    const [fila] = await this.db.queryRaw(
      `SELECT count(*) FILTER (WHERE (estado='PENDIENTE' AND "creadoEn" < now() - interval '1 minute' AND intentos=0)
                                  OR (estado='ENCOLADO' AND "creadoEn" < now() - interval '30 minutes' AND intentos=0))::int AS atrasados,
              count(*) FILTER (WHERE estado='FALLIDO' AND "terminadoEn" > now() - interval '1 day')::int AS "fallidosHoy",
              count(*) FILTER (WHERE ${REENVIABLE})::int AS reenviables,
              (array_agg(causa ORDER BY "terminadoEn" DESC) FILTER (WHERE estado='FALLIDO'))[1] AS causa
         FROM "CorreoPendiente"`,
    );
    return fila;
  }

  /** Vuelve a poner por enviar los que agotaron sus intentos y todavía sirven. @returns cuántos */
  async reprocesar(client) {
    const filas = await this.db.queryRaw(
      `UPDATE "CorreoPendiente" SET estado='PENDIENTE',"terminadoEn"=NULL WHERE ${REENVIABLE} RETURNING id`, [], client);
    return filas.length;
  }
}
