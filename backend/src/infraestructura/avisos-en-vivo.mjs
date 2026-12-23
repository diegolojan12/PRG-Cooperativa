import pg from 'pg';

const CANAL = 'suma_notificaciones';
const MAXIMO_POR_PERSONA = 5;

/**
 * Avisa al navegador, por Server-Sent Events, que la bandeja de la persona cambió. Escucha a PostgreSQL
 * (LISTEN/NOTIFY), así que funciona aunque la notificación la cree otra copia de la API.
 * El aviso no lleva datos: el navegador consulta la bandeja, que vuelve a comprobar sesión y permisos.
 */
export class AvisosEnVivo {
  #db;
  #conexiones = new Map(); // usuarioId → Set<{ res, token }>
  #escucha = null; // promesa del primer intento de conexión
  #cliente = null;
  #latido = null;
  #reintento = null;
  #cerrado = false;
  #latidoMs;
  #reintentoMs;

  constructor(db, { latidoMs = 25_000, reintentoMs = 2_000 } = {}) {
    this.#db = db;
    this.#latidoMs = latidoMs;
    this.#reintentoMs = reintentoMs;
  }

  get abiertas() {
    return [...this.#conexiones.values()].reduce((suma, grupo) => suma + grupo.size, 0);
  }

  /** Deja abierta la respuesta. Devuelve `false` si la persona ya tiene demasiadas conexiones. */
  async abrir(usuarioId, token, res) {
    const grupo = this.#conexiones.get(usuarioId) ?? new Set();
    if (this.#cerrado || grupo.size >= MAXIMO_POR_PERSONA) return false;
    const conexion = { res, token };
    grupo.add(conexion);
    this.#conexiones.set(usuarioId, grupo);
    const quitar = () => {
      grupo.delete(conexion);
      if (!grupo.size && this.#conexiones.get(usuarioId) === grupo) this.#conexiones.delete(usuarioId);
    };
    res.once('close', quitar);
    // Un fallo de escritura es de esta conexión: se cierra y las demás siguen recibiendo avisos.
    res.on('error', (error) => {
      console.error('Avisos en vivo: falló una conexión.', error.message);
      quitar();
    });
    if (res.destroyed) quitar();
    this.#latido ??= setInterval(() => void this.#latir(), this.#latidoMs).unref();
    await (this.#escucha ??= this.#escuchar());
    if (res.destroyed || res.writableEnded) return true;
    res.status(200).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no', // un proxy Nginx no debe retener los avisos
    });
    // Si el servidor se reinicia, cada navegador vuelve en un momento distinto.
    res.write(`retry: ${3_000 + Math.floor(Math.random() * 5_000)}\n\n`);
    return true;
  }

  async detener() {
    this.#cerrado = true;
    clearInterval(this.#latido);
    clearTimeout(this.#reintento);
    for (const { res } of this.#todas()) res.end();
    await this.#cliente?.end().catch(() => {});
  }

  #todas() {
    return [...this.#conexiones.values()].flatMap((grupo) => [...grupo]);
  }

  /** Observer: escribe a cada navegador; se salta los que aún no empiezan y los que ya se están cerrando. */
  #enviar(conexiones, texto) {
    for (const { res } of conexiones) if (res.headersSent && !res.writableEnded && !res.destroyed) res.write(texto);
  }

  #avisar(conexiones) {
    this.#enviar(conexiones, 'data: nuevo\n\n');
  }

  async #escuchar() {
    const cliente = new pg.Client({ connectionString: this.#db.url, keepAlive: true, application_name: this.#db.esquema ?? 'suma-avisos' });
    let perdida = false;
    const reconectar = (error) => {
      if (perdida || this.#cerrado) return;
      perdida = true;
      console.error('Avisos en vivo: se perdió la conexión con PostgreSQL.', error?.message ?? '');
      cliente.end().catch(() => {});
      this.#reintento = setTimeout(() => void this.#escuchar(), this.#reintentoMs).unref();
    };
    cliente.on('error', reconectar);
    cliente.on('end', () => reconectar());
    try {
      await cliente.connect();
      const esquema = this.#db.esquema ?? (await cliente.query('SELECT current_schema() AS s')).rows[0].s;
      cliente.on('notification', ({ payload }) => {
        const [origen, id] = payload.split(':');
        if (origen === esquema) this.#avisar(this.#conexiones.get(Number(id)) ?? []);
      });
      await cliente.query('LISTEN ' + CANAL);
      this.#cliente = cliente;
      if (this.#cerrado) return void (await cliente.end());
      // Durante un corte pudo perderse algún aviso: todos vuelven a consultar su bandeja.
      this.#avisar(this.#todas());
    } catch (error) {
      reconectar(error);
    }
  }

  /** Mantiene viva la conexión y cierra la de las sesiones terminadas, con una sola consulta para todas. */
  async #latir() {
    const todas = this.#todas();
    if (!todas.length) return;
    try {
      const vigentes = new Set((await this.#db.query(
        'SELECT s.token FROM "Sesion" s JOIN "Usuario" u ON u.id=s."usuarioId" WHERE s.token=ANY($1) AND s.expira>$2 AND u.activo',
        [[...new Set(todas.map((c) => c.token))], new Date().toISOString()],
      )).map((fila) => fila.token));
      for (const { res, token } of todas) if (!vigentes.has(token)) res.end();
      this.#enviar(todas, ':\n\n');
    } catch (error) {
      console.error('Avisos en vivo:', error.message);
    }
  }
}
