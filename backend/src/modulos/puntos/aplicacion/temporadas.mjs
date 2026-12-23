import { hoyEcuador } from '../../../comun/dominio/calendario.mjs';
import { TemporadaPuntos } from '../dominio/gamificacion.mjs';

/**
 * HU-064: resuelve (y abre o cierra) la campaña de premios vigente.
 * @param {{ temporadas: import('./puertos.mjs').RepositorioTemporadas, movimientos: import('./puertos.mjs').Movimientos,
 *   parametros: import('./puertos.mjs').Parametros, auditar: import('./puertos.mjs').Auditar }} puertos
 */
export function crearTemporadas({ temporadas, movimientos, parametros, auditar }) {
  async function abrir(inicio, tx) {
    const meses = Number((await parametros(['temporadaMeses'], tx)).temporadaMeses);
    const valido = Number.isInteger(meses) && meses >= TemporadaPuntos.MESES_MIN && meses <= TemporadaPuntos.MESES_MAX;
    await temporadas.abrir(TemporadaPuntos.periodo(inicio, valido ? meses : TemporadaPuntos.MESES_DEFECTO), tx);
  }
  /** Tras abrir o cerrar siempre queda una campaña abierta. */
  const abierta = async (tx) => /** @type {import('./puertos.mjs').Temporada} */ (await temporadas.abierta(tx));
  async function vigente(tx, ahora = new Date()) {
    const hoy = hoyEcuador(ahora);
    let t = await abierta(tx);
    if (!t) {
      await abrir(hoy, tx);
      t = await abierta(tx);
      await movimientos.asignarTemporada(t.id, tx);
    }
    for (let vueltas = 0; t.fin <= hoy && vueltas < 24; vueltas++) {
      const cerrada = await temporadas.cerrar(t.id, ahora.toISOString(), tx);
      if (cerrada) {
        await auditar('Temporada cerrada', cerrada.nombre + ': los puntos canjeables vuelven a 0', tx, { objetivoId: cerrada.id });
        await abrir(t.fin, tx);
      }
      t = await abierta(tx);
      if (cerrada) await auditar('Temporada abierta', t.nombre, tx, { objetivoId: t.id });
    }
    return t;
  }
  return { vigente, listar: temporadas.listar };
}
