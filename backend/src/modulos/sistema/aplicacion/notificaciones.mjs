/** Bandeja de avisos de cada persona (RF-39). */
import { fail } from '../../../comun/entrada.mjs';
import { publicUser } from '../../accesos/dominio/acceso.mjs';

const POR_PAGINA = 20;

/** @param {{ notificaciones: import('./puertos.mjs').RepositorioNotificaciones }} puertos */
export function crearNotificaciones({ notificaciones }) {
  return {
    ultimas: (usuarioId) => notificaciones.ultimas(usuarioId, 100),
    async bandeja(usuario, pagina) {
      const { total, sinLeer } = await notificaciones.conteos(usuario.id);
      const items = await notificaciones.listar(usuario.id, POR_PAGINA, (pagina - 1) * POR_PAGINA);
      const { cuentaEstado, cuentaVerificada } = publicUser(usuario);
      return { items, pagina, porPagina: POR_PAGINA, total, sinLeer, cuentaEstado, cuentaVerificada };
    },
    async leer(usuarioId, id) {
      if (!(await notificaciones.marcarLeida(id, usuarioId))) fail('No se encontró la notificación.', 404);
    },
    leerTodas: (usuarioId) => notificaciones.marcarTodas(usuarioId),
  };
}
