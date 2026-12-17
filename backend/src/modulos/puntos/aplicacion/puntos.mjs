/** Consultas de puntos, escala de niveles y ajuste manual. */
import { randomInt } from 'node:crypto';
import { fail, nombreDePila, now } from '../../../comun/entrada.mjs';
import { AjustePuntos, EscalaNiveles } from '../dominio/gamificacion.mjs';
import { ETIQUETAS_ACTIVIDAD, SaldoPuntos } from '../dominio/movimientos.mjs';

const POR_PAGINA = 20; // RF-12-3
const EN_RANKING = 10;

/**
 * @param {{ movimientos: import('./puertos.mjs').Movimientos, logros: import('./puertos.mjs').RepositorioLogros,
 *   parametros: import('./puertos.mjs').Parametros, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, notificar: import('./puertos.mjs').Notificar,
 *   personas: import('./puertos.mjs').Personas, saldo: Function, recalcular: Function,
 *   temporadas: ReturnType<typeof import('./temporadas.mjs').crearTemporadas> }} puertos
 */
export function crearConsultaPuntos({ movimientos, logros, parametros, transaccion, registrar, notificar, personas, saldo, recalcular, temporadas }) {
  return {
    /** HU-028 / HU-064: el saldo canjeable es el de la campaña vigente; el acumulado es histórico. */
    async historial(usuarioId, pagina) {
      const temporada = await temporadas.vigente();
      const { total, ...cuenta } = await movimientos.saldo(usuarioId, temporada.id);
      const items = await movimientos.historial(usuarioId, POR_PAGINA, (pagina - 1) * POR_PAGINA);
      return {
        ...new SaldoPuntos(cuenta),
        valorPunto: (await parametros(['valorPunto'])).valorPunto ?? '0.00',
        items: items.map((m) => ({ ...m, detalle: m.detalle ?? ETIQUETAS_ACTIVIDAD[m.actividad] ?? m.actividad })),
        total,
        pagina,
        porPagina: POR_PAGINA,
      };
    },
    resumen: async (usuarioId) => ({ ...(await saldo(usuarioId)), insignias: await logros.insigniasDe(usuarioId) }),
    niveles: () => logros.niveles(),
    async cambiarNiveles(actor, lista) {
      const escala = EscalaNiveles.validar(lista);
      await transaccion(async (tx) => {
        const anterior = await logros.niveles(tx);
        await logros.reemplazarNiveles(escala, tx);
        await registrar(actor, 'Niveles actualizados', escala.length + ' niveles', tx, {
          datos: { anterior: anterior.map(({ nombre, umbral }) => ({ nombre, umbral })), nuevo: escala },
        });
      });
      return logros.niveles();
    },
    async ranking(usuarioId) {
      const temporada = await temporadas.vigente();
      const escala = await logros.niveles();
      const filas = await movimientos.ranking(temporada.id, EN_RANKING);
      return {
        temporada: temporada.nombre,
        items: filas.map((f, i) => ({
          posicion: i + 1, nombre: nombreDePila(f.nombre), puntos: Number(f.puntos),
          nivel: EscalaNiveles.nivelDe(escala, Number(f.acumulado)).actual?.nombre ?? '', yo: f.id === usuarioId,
        })),
      };
    },
    async temporadas() {
      await temporadas.vigente();
      return temporadas.listar();
    },
    /** HU-060 (RF-15). */
    ajustar: (actor, usuarioId, { cantidad, motivo }) =>
      transaccion(async (tx) => {
        const destino = await personas.bloquear(usuarioId, tx);
        if (!destino) fail('No se encontró el usuario.', 404);
        const { disponible, nivel, temporada } = await saldo(usuarioId, tx);
        const ajuste = AjustePuntos.validar({ cantidad, motivo, saldo: disponible });
        const nuevo = disponible + ajuste.cantidad;
        const fecha = now();
        await movimientos.agregar({
          clave: 'ajuste:' + fecha + ':' + usuarioId + ':' + randomInt(1e9), usuarioId, actividad: 'AJUSTE',
          cantidad: ajuste.cantidad, fecha, detalle: 'Ajuste administrativo: ' + ajuste.motivo, temporadaId: temporada.id,
        }, tx);
        await registrar(actor, 'Ajuste de puntos', destino.nombre + ': ' + (ajuste.cantidad > 0 ? '+' : '') + ajuste.cantidad, tx, {
          objetivoId: usuarioId, datos: { cantidad: ajuste.cantidad, motivo: ajuste.motivo, anterior: disponible, nuevo },
        });
        await notificar(usuarioId, 'Ajuste de puntos', (ajuste.cantidad > 0 ? 'Se sumaron ' : 'Se restaron ') + Math.abs(ajuste.cantidad) + ' puntos: ' + ajuste.motivo, tx);
        if (ajuste.cantidad > 0) await recalcular(usuarioId, nivel.actual, tx, false);
        return { anterior: disponible, nuevo };
      }),
  };
}
