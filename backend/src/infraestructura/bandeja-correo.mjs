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

  /** Correos que ya deberían haber salido: si hay alguno, el worker está apagado o atascado. */
  async atrasados() {
    const [{ n }] = await this.db.queryRaw(
      `SELECT count(*)::int AS n FROM "CorreoPendiente"
        WHERE (estado='PENDIENTE' AND "creadoEn" < now() - interval '1 minute')
           OR (estado='ENCOLADO' AND "creadoEn" < now() - interval '30 minutes')`,
    );
    return n;
  }
}
