import { ETIQUETAS_ACTIVIDAD, MovimientoPuntos, PARAMETRO_ACTIVIDAD } from './dominio/movimientos.mjs';

/** Invocar desde una actividad confirmada, dentro de su propia transacción. */
export class AcreditacionPuntos {
  /** @param temporadaDe (client) → id de la campaña de premios vigente (HU-064). */
  constructor(db, notificar, temporadaDe = null) {
    this.db = db;
    this.notificar = notificar;
    this.temporadaDe = temporadaDe;
  }

  async registrar(
    actividad,
    eventoId,
    usuarios,
    fecha,
    client,
    importes = new Map(),
    { detalles = new Map(), campaniaId = null } = {},
  ) {
    const parametro = PARAMETRO_ACTIVIDAD[actividad];
    if (!Object.hasOwn(PARAMETRO_ACTIVIDAD, actividad) || !client)
      throw new Error(
        'La acreditación exige una actividad válida y una transacción.',
      );
    const [config] = await this.db.query(
      'SELECT valor FROM "Configuracion" WHERE clave=$1',
      [parametro],
      client,
    );
    const temporadaId = this.temporadaDe ? await this.temporadaDe(client) : null;
    for (const usuarioId of new Set(usuarios)) {
      const m = new MovimientoPuntos(
        usuarioId,
        actividad,
        eventoId,
        importes.get(usuarioId) ?? Number(config?.valor),
        fecha,
      );
      const [creado] = await this.db.query(
        'INSERT INTO "MovimientoPuntos" (clave,"usuarioId","referidoId",actividad,cantidad,fecha,detalle,"campaniaId","temporadaId") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (clave) DO NOTHING RETURNING clave',
        [
          m.clave,
          m.usuarioId,
          m.referidoId,
          m.actividad,
          m.cantidad,
          m.fecha,
          detalles.get(usuarioId) ?? ETIQUETAS_ACTIVIDAD[actividad],
          campaniaId,
          temporadaId,
        ],
        client,
      );
      // RF-38-1 / RNF-20: un solo aviso por movimiento, también ante reintentos.
      if (creado && m.cantidad > 0)
        await this.notificar(
          usuarioId,
          'Puntos acreditados',
          'Ganaste ' + m.cantidad + ' puntos.',
          client,
          'puntos:' + m.clave,
        );
    }
  }
}
