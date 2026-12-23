/** Saldo, nivel y motor de puntos: otros módulos acreditan con `acreditar` dentro de su transacción. */
import { DIA_MS, finDelDia, hoyEcuador, inicioDelDia } from '../../../comun/dominio/calendario.mjs';
import { now } from '../../../comun/entrada.mjs';
import { EscalaNiveles, TemporadaPuntos } from '../dominio/gamificacion.mjs';

/**
 * @param {{ movimientos: import('./puertos.mjs').Movimientos, logros: import('./puertos.mjs').RepositorioLogros,
 *   notificar: import('./puertos.mjs').Notificar, acreditacion: ReturnType<typeof import('./acreditacion.mjs').crearAcreditacion>,
 *   temporadas: ReturnType<typeof import('./temporadas.mjs').crearTemporadas> }} puertos
 */
export function crearSaldo({ movimientos, logros, notificar, acreditacion, temporadas }) {
  async function saldo(usuarioId, tx) {
    const t = await temporadas.vigente(tx);
    const { disponible, acumulado } = await movimientos.saldo(usuarioId, t.id, tx);
    return {
      disponible,
      acumulado,
      nivel: EscalaNiveles.nivelDe(await logros.niveles(tx), acumulado),
      temporada: {
        id: t.id, nombre: t.nombre, inicio: t.inicio, fin: t.fin,
        diasRestantes: TemporadaPuntos.diasRestantes(t.fin, hoyEcuador()),
        ultimoDia: new Date(Date.parse(t.fin + 'T00:00:00Z') - DIA_MS).toISOString().slice(0, 10),
      },
    };
  }
  async function evaluarInsignias(usuarioId, tx) {
    for (const i of await logros.insigniasPendientes(usuarioId, tx)) {
      if ((await movimientos.contar(usuarioId, i.tipoLogro, {}, tx)) < i.meta) continue;
      if (await logros.otorgarInsignia(i.id, usuarioId, now(), tx))
        await notificar(usuarioId, 'Nueva insignia: ' + i.nombre, i.descripcion || 'Ganaste una insignia por tu participación.', tx, 'insignia:' + i.id + ':' + usuarioId);
    }
  }
  async function evaluarRetos(usuarioId, tx) {
    for (const r of await logros.retosPorCumplir(usuarioId, hoyEcuador(), tx)) {
      const hechos = await movimientos.contar(usuarioId, r.actividad, { desde: inicioDelDia(r.inicio), hasta: finDelDia(r.fin) }, tx);
      // RF-18-4: un único crédito al llegar al 100 %.
      if (hechos >= r.meta && (await logros.cumplirReto(r.id, usuarioId, now(), tx)))
        await acreditar('RETO', r.id, usuarioId, tx, { importe: r.puntos, detalle: 'Reto cumplido: ' + r.titulo, evaluar: false });
    }
  }
  /**
   * Acredita una actividad confirmada (dentro de su transacción) y recalcula nivel, insignias y retos.
   * La clave del movimiento evita duplicados (RNF-20).
   * @param {string} actividad
   * @param {number} eventoId
   * @param {number} usuarioId
   * @param {import('./puertos.mjs').Tx} tx
   * @param {{ importe?: number, detalle?: string, evaluar?: boolean }} [opciones]
   */
  async function acreditar(actividad, eventoId, usuarioId, tx, { importe, detalle, evaluar = true } = {}) {
    const antes = (await saldo(usuarioId, tx)).nivel.actual;
    await acreditacion.registrar(actividad, eventoId, [usuarioId], now(), tx, {
      importes: new Map(importe === undefined ? [] : [[usuarioId, importe]]),
      detalles: new Map(detalle ? [[usuarioId, detalle]] : []),
    });
    await recalcular(usuarioId, antes, tx, evaluar);
  }
  /** Tras sumar puntos: otorga insignias y retos y avisa si subió de nivel (`antes` = nivel previo). */
  async function recalcular(usuarioId, antes, tx, evaluar = true) {
    await evaluarInsignias(usuarioId, tx);
    if (evaluar) {
      await evaluarRetos(usuarioId, tx);
      await evaluarInsignias(usuarioId, tx);
    }
    const despues = (await saldo(usuarioId, tx)).nivel.actual;
    if (despues && antes && despues.umbral > antes.umbral)
      await notificar(usuarioId, '¡Subiste a ' + despues.nombre + '!', 'Tu participación te llevó a un nuevo nivel.', tx, 'nivel:' + despues.id + ':' + usuarioId);
  }
  /**
   * Un referido exitoso premia a quien invitó y da la bienvenida a la persona invitada, con los mismos
   * logros que una actividad. Solo a quien invitó le cuenta como referido.
   */
  async function acreditarReferido({ referidoId, socio, invitado, fecha, campaniaId = null }, tx) {
    const personas = [socio, invitado];
    const antes = new Map();
    for (const { id } of personas) antes.set(id, (await saldo(id, tx)).nivel.actual);
    await acreditacion.registrar('REFERIDO', referidoId, personas.map((p) => p.id), fecha, tx, {
      importes: new Map(personas.filter((p) => p.puntos !== undefined).map((p) => [p.id, p.puntos])),
      detalles: new Map(personas.map((p) => [p.id, p.detalle])),
      campaniaId,
      soloPuntos: [invitado.id],
    });
    for (const { id } of personas) await recalcular(id, antes.get(id), tx);
  }
  return { saldo, evaluarRetos, acreditar, recalcular, acreditarReferido };
}
