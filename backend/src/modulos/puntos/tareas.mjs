/** Avisos y cierres que se revisan cada hora: campaña de premios y retos (RF-40). */
import { DIA_MS, HORA_MS, finDelDia, hoyEcuador, inicioDelDia } from '../../comun/dominio/calendario.mjs';
import { Reto, TemporadaPuntos } from './dominio/gamificacion.mjs';

export function crearTareasPuntos({ db, notify, auditar, temporadas }) {
  /* ---------- Tareas horarias (RF-40) ---------- */
  async function revisar(ahora = new Date()) {
    const resultado = { avisosTemporada: 0, recordatoriosReto: 0, retosFinalizados: 0 };
    const t = await temporadas.vigente(undefined, ahora);
    const hoy = hoyEcuador(ahora);
    const dias = TemporadaPuntos.diasRestantes(t.fin, hoy);
    // HU-064 CA-04: aviso único 7 días antes del cierre a quien tiene saldo.
    if (dias <= TemporadaPuntos.AVISO_DIAS) {
      const conSaldo = await db.query(
        'SELECT "usuarioId", SUM(cantidad) AS saldo FROM "MovimientoPuntos" WHERE "temporadaId"=$1 GROUP BY "usuarioId" HAVING SUM(cantidad)>0',
        [t.id],
      );
      const ultimo = new Date(Date.parse(t.fin + 'T00:00:00Z') - DIA_MS).toISOString().slice(0, 10);
      for (const u of conSaldo) {
        resultado.avisosTemporada += (await notify(u.usuarioId, 'Tus puntos vencen el ' + ultimo, 'Tienes ' + u.saldo + ' puntos de la ' + t.nombre + '. Al cerrar la campaña tu saldo canjeable vuelve a 0; tu nivel se mantiene.', undefined, 'temporada-aviso:' + t.id + ':' + u.usuarioId, ahora.toISOString())).length;
      }
    }
    // RF-40-2: recordatorio de reto entre 72 y 73 h antes del cierre si el avance es mayor a 0.
    const retos = await db.query(`SELECT * FROM "Reto" WHERE estado='ACTIVO'`);
    for (const r of retos) {
      const cierre = Date.parse(finDelDia(r.fin));
      const faltan = cierre - ahora;
      if (faltan > 72 * HORA_MS && faltan <= 73 * HORA_MS) {
        const activos = await db.query(
          `SELECT "usuarioId", COUNT(*) AS n FROM "MovimientoPuntos" m WHERE actividad=$1 AND fecha>=$2 AND fecha<=$3
           AND (actividad <> 'REFERIDO' OR EXISTS (SELECT 1 FROM "Referido" rf WHERE rf.id=m."referidoId" AND rf."socioId"=m."usuarioId"))
           AND NOT EXISTS (SELECT 1 FROM "RetoCumplido" c WHERE c."retoId"=$4 AND c."usuarioId"=m."usuarioId") GROUP BY "usuarioId"`,
          [r.actividad, inicioDelDia(r.inicio), finDelDia(r.fin), r.id],
        );
        for (const a of activos) {
          resultado.recordatoriosReto += (await notify(a.usuarioId, 'Te faltan 3 días: ' + r.titulo, 'Llevas ' + Reto.avance(a.n, r.meta) + ' %. ¡Termina el reto y gana ' + r.puntos + ' puntos!', undefined, 'reto-recordatorio:' + r.id + ':' + a.usuarioId, ahora.toISOString())).length;
        }
      }
      if (r.fin < hoy) {
        await db.query(`UPDATE "Reto" SET estado='FINALIZADO' WHERE id=$1`, [r.id]);
        await auditar('Reto finalizado', r.titulo + ': terminó por fecha', undefined, { objetivoId: r.id });
        resultado.retosFinalizados++;
      }
    }
    return resultado;
  }

  return { revisar };
}
