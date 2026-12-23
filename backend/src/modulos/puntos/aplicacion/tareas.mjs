/** Avisos y cierres que se revisan cada hora: campaña de premios y retos (RF-40). */
import { DIA_MS, HORA_MS, finDelDia, hoyEcuador, inicioDelDia } from '../../../comun/dominio/calendario.mjs';
import { Reto, TemporadaPuntos } from '../dominio/gamificacion.mjs';

/**
 * @param {{ movimientos: import('./puertos.mjs').Movimientos, logros: import('./puertos.mjs').RepositorioLogros,
 *   notificar: import('./puertos.mjs').Notificar, auditar: import('./puertos.mjs').Auditar,
 *   temporadas: ReturnType<typeof import('./temporadas.mjs').crearTemporadas> }} puertos
 */
export function crearTareasPuntos({ movimientos, logros, notificar, auditar, temporadas }) {
  async function revisar(ahora = new Date()) {
    const resultado = { avisosTemporada: 0, recordatoriosReto: 0, retosFinalizados: 0 };
    const fecha = ahora.toISOString();
    const t = await temporadas.vigente(undefined, ahora);
    const hoy = hoyEcuador(ahora);
    // HU-064 CA-04: aviso único 7 días antes del cierre a quien tiene saldo.
    if (TemporadaPuntos.diasRestantes(t.fin, hoy) <= TemporadaPuntos.AVISO_DIAS) {
      const ultimo = new Date(Date.parse(t.fin + 'T00:00:00Z') - DIA_MS).toISOString().slice(0, 10);
      for (const u of await movimientos.conSaldo(t.id))
        resultado.avisosTemporada += (await notificar(
          u.usuarioId, 'Tus puntos vencen el ' + ultimo,
          'Tienes ' + u.saldo + ' puntos de la ' + t.nombre + '. Al cerrar la campaña tu saldo canjeable vuelve a 0; tu nivel se mantiene.',
          undefined, 'temporada-aviso:' + t.id + ':' + u.usuarioId, fecha,
        )).length;
    }
    for (const r of await logros.retosActivos()) {
      // RF-40-2: recordatorio de reto entre 72 y 73 h antes del cierre si el avance es mayor a 0.
      const faltan = Date.parse(finDelDia(r.fin)) - ahora.getTime();
      if (faltan > 72 * HORA_MS && faltan <= 73 * HORA_MS)
        for (const a of await movimientos.avanceDeReto(r, { desde: inicioDelDia(r.inicio), hasta: finDelDia(r.fin) }))
          resultado.recordatoriosReto += (await notificar(
            a.usuarioId, 'Te faltan 3 días: ' + r.titulo,
            'Llevas ' + Reto.avance(a.n, r.meta) + ' %. ¡Termina el reto y gana ' + r.puntos + ' puntos!',
            undefined, 'reto-recordatorio:' + r.id + ':' + a.usuarioId, fecha,
          )).length;
      if (r.fin < hoy && (await logros.finalizarReto(r.id))) {
        await auditar('Reto finalizado', r.titulo + ': terminó por fecha', undefined, { objetivoId: r.id });
        resultado.retosFinalizados++;
      }
    }
    return resultado;
  }
  return { revisar };
}
