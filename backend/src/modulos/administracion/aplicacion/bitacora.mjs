/** Bitácora (RF-42): quién hizo qué y cuándo. */
import { finDelDia, inicioDelDia } from '../../../comun/dominio/calendario.mjs';
import { fail, fecha, text } from '../../../comun/entrada.mjs';

const POR_PAGINA = 50; // RF-42-2

/** @param {{ bitacora: import('./puertos.mjs').RepositorioBitacora }} puertos */
export function crearBitacora({ bitacora }) {
  return {
    /** @param {{ desde?: string, hasta?: string, usuarioId?: string, accion?: string }} pedido lo que llega del filtro; usuarioId es 'sistema' o un id */
    async buscar(pedido, pagina) {
      const desde = fecha(pedido.desde, 'desde');
      const hasta = fecha(pedido.hasta, 'hasta');
      if (desde && hasta && desde > hasta)
        fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Selecciona una fecha igual o posterior al inicio.' });
      /** @type {import('./puertos.mjs').FiltroBitacora} */
      const filtros = { desde: desde && inicioDelDia(desde), hasta: hasta && finDelDia(hasta) };
      // RF-42-1: las validaciones automáticas se filtran por origen Sistema.
      if (pedido.usuarioId === 'sistema') filtros.sistema = true;
      else if (pedido.usuarioId) {
        filtros.usuarioId = Number(pedido.usuarioId);
        if (!Number.isSafeInteger(filtros.usuarioId) || filtros.usuarioId < 1)
          fail('Elige un usuario válido.', 400, { usuarioId: 'Selecciona un usuario de la lista.' });
      }
      if (pedido.accion) filtros.accion = text(pedido.accion, 100);
      const { total, filas } = await bitacora.buscar(filtros, POR_PAGINA, (pagina - 1) * POR_PAGINA);
      return { items: filas.map((x) => ({ ...x, datos: x.datos ? JSON.parse(x.datos) : {} })), total, pagina, porPagina: POR_PAGINA };
    },
    opciones: async () => ({ usuarios: await bitacora.personas(), sistema: true, acciones: await bitacora.acciones() }),
  };
}
