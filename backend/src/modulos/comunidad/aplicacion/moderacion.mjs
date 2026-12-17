/** Reportes de la comunidad y decisión del equipo (HU-050 · RF-30). */
import { fail, now } from '../../../comun/entrada.mjs';
import { MOTIVOS_REPORTE, MURO, motivoDe } from '../dominio/muro.mjs';
import { crearLectura } from './muro.mjs';

const NOMBRES = { publicacion: 'publicación', comentario: 'comentario' };
const ACCIONES = {
  OCULTAR: ['OCULTA', 'Contenido ocultado', 'El equipo lo ocultó porque puede incumplir las normas de la comunidad.'],
  RESTAURAR: ['ACTIVA', 'Contenido restaurado', 'Cumple las normas y ya está visible otra vez.'],
  ELIMINAR: ['ELIMINADA', 'Contenido eliminado por moderación', 'El equipo lo eliminó porque incumple las normas de la comunidad.'],
};

/**
 * @param {{ muro: import('./puertos.mjs').RepositorioMuro, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, auditar: import('./puertos.mjs').Auditar, notificar: import('./puertos.mjs').Notificar }} puertos
 */
export function crearModeracion({ muro, transaccion, registrar, auditar, notificar }) {
  const { leer, activo } = crearLectura(muro);
  return {
    /** Con varios reportes abiertos el contenido se oculta solo hasta que el equipo decida. */
    async reportar(actor, tipo, id, motivoPedido) {
      const motivo = motivoDe(motivoPedido);
      await transaccion(async (tx) => {
        const fila = await activo(tipo, id, tx, { bloquear: true });
        if (fila.autorId === actor.usuario.id) fail('No puedes reportar tu propio contenido.', 409);
        const reportes = await muro.reportar(tipo, id, actor.usuario.id, motivo, now(), tx);
        if (reportes === null) fail('Ya reportaste este contenido.', 409);
        await registrar(actor, 'Contenido reportado', MOTIVOS_REPORTE[motivo], tx, { objetivoId: id, datos: { tipo } });
        if (reportes < MURO.REPORTES_PARA_OCULTAR) return;
        await muro.cambiarEstado(tipo, id, 'OCULTA', tx);
        await auditar('Contenido ocultado por reportes', 'Se ocultó: ' + NOMBRES[tipo], tx, { objetivoId: id, datos: { tipo, reportes } });
        await notificar(fila.autorId, 'Revisamos tu ' + NOMBRES[tipo], 'Varias personas lo reportaron. Está oculto mientras el equipo lo revisa.', tx);
      });
    },
    pendientes: async () => ({ items: await muro.porModerar(100), motivos: MOTIVOS_REPORTE }),
    async decidir(actor, tipo, id, pedida) {
      if (!Object.hasOwn(ACCIONES, pedida)) fail('Elige ocultar, restaurar o eliminar.');
      const [estado, accion, aviso] = ACCIONES[pedida];
      await transaccion(async (tx) => {
        const fila = await leer(tipo, id, tx, { bloquear: true });
        await muro.cambiarEstado(tipo, id, estado, tx);
        // Al decidir se cierran los reportes: volver a ocultarlo exige otros 3.
        if (estado !== 'OCULTA') await muro.cerrarReportes(tipo, id, tx);
        await registrar(actor, accion, NOMBRES[tipo] + ' ' + id, tx, { objetivoId: id, datos: { tipo, anterior: fila.estado, nuevo: estado } });
        if (fila.estado !== estado) await notificar(fila.autorId, 'Revisamos tu ' + NOMBRES[tipo], aviso, tx);
      });
      return estado;
    },
  };
}
