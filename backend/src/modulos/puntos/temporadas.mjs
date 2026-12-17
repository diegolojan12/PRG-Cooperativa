import { hoyEcuador } from '../../comun/dominio/calendario.mjs';
import { TemporadaPuntos } from './dominio/gamificacion.mjs';

/** HU-064: resuelve (y abre o cierra) la campaña de premios vigente. */
export class Temporadas {
  constructor(db, auditar = async () => {}) {
    this.db = db;
    this.auditar = auditar;
  }
  async meses(client) {
    const [fila] = await this.db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['temporadaMeses'], client);
    const n = Number(fila?.valor);
    return Number.isInteger(n) && n >= 1 && n <= 12 ? n : TemporadaPuntos.MESES_DEFECTO;
  }
  async abrir(inicio, client) {
    const p = TemporadaPuntos.periodo(inicio, await this.meses(client));
    await this.db.query(
      `INSERT INTO "TemporadaPuntos" (nombre,inicio,fin,estado) VALUES ($1,$2,$3,'ABIERTA')
       ON CONFLICT (estado) WHERE estado='ABIERTA' DO NOTHING`,
      [p.nombre, p.inicio, p.fin],
      client,
    );
  }
  async vigente(client, ahora = new Date()) {
    const hoy = hoyEcuador(ahora);
    const abierta = async () => (await this.db.query(`SELECT * FROM "TemporadaPuntos" WHERE estado='ABIERTA'`, [], client))[0];
    let t = await abierta();
    if (!t) {
      await this.abrir(hoy, client);
      t = await abierta();
      // Los puntos ganados antes de existir las campañas pertenecen a la primera.
      await this.db.query('UPDATE "MovimientoPuntos" SET "temporadaId"=$1 WHERE "temporadaId" IS NULL', [t.id], client);
    }
    for (let vueltas = 0; t.fin <= hoy && vueltas < 24; vueltas++) {
      const [cerrada] = await this.db.query(
        `UPDATE "TemporadaPuntos" SET estado='CERRADA',"cerradaEn"=$2 WHERE id=$1 AND estado='ABIERTA' RETURNING id,nombre`,
        [t.id, ahora.toISOString()],
        client,
      );
      if (cerrada) {
        await this.auditar('Temporada cerrada', cerrada.nombre + ': los puntos canjeables vuelven a 0', client, { objetivoId: cerrada.id });
        await this.abrir(t.fin, client);
      }
      t = await abierta();
      if (cerrada) await this.auditar('Temporada abierta', t.nombre, client, { objetivoId: t.id });
    }
    return t;
  }
}
