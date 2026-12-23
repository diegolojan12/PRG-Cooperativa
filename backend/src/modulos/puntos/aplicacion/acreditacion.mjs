import { ETIQUETAS_ACTIVIDAD, MovimientoPuntos, PARAMETRO_ACTIVIDAD } from '../dominio/movimientos.mjs';

/**
 * Registra los puntos de una actividad confirmada, dentro de la transacción de esa actividad.
 * @param {{ movimientos: import('./puertos.mjs').Movimientos, parametros: import('./puertos.mjs').Parametros,
 *   notificar: import('./puertos.mjs').Notificar, temporadaDe: (tx: unknown) => Promise<number|null> }} puertos
 *   temporadaDe: campaña de premios vigente (HU-064)
 */
export function crearAcreditacion({ movimientos, parametros, notificar, temporadaDe }) {
  /**
   * @param {string} actividad
   * @param {number} eventoId
   * @param {number[]} usuarios
   * @param {string} fecha
   * @param {import('./puertos.mjs').Tx} tx
   * @param {{ importes?: Map<number, number>, detalles?: Map<number, string>, campaniaId?: number|null, soloPuntos?: number[] }} [opciones]
   *   importes: puntos por persona; si falta, el valor de Configuración.
   *   soloPuntos: personas que reciben puntos sin que cuente como un logro suyo (la bienvenida del invitado)
   */
  async function registrar(actividad, eventoId, usuarios, fecha, tx, { importes = new Map(), detalles = new Map(), campaniaId = null, soloPuntos = [] } = {}) {
    if (!Object.hasOwn(PARAMETRO_ACTIVIDAD, actividad) || !tx)
      throw new Error('La acreditación exige una actividad válida y una transacción.');
    const parametro = PARAMETRO_ACTIVIDAD[actividad];
    const valor = (await parametros([parametro], tx))[parametro];
    const temporadaId = await temporadaDe(tx);
    for (const usuarioId of new Set(usuarios)) {
      const m = new MovimientoPuntos(usuarioId, actividad, eventoId, importes.get(usuarioId) ?? Number(valor), fecha);
      const creado = await movimientos.agregar({
        ...m, detalle: detalles.get(usuarioId) ?? ETIQUETAS_ACTIVIDAD[actividad], campaniaId, temporadaId, cuentaLogro: !soloPuntos.includes(usuarioId),
      }, tx);
      // RF-38-1 / RNF-20: un solo aviso por movimiento, también ante reintentos.
      if (creado && m.cantidad > 0)
        await notificar(usuarioId, 'Puntos acreditados', 'Ganaste ' + m.cantidad + ' puntos.', tx, 'puntos:' + m.clave);
    }
  }
  return { registrar };
}
