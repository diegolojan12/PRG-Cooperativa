/** Verificación con la Cooperativa a pedido de la administración y estado de las últimas rondas. */

/**
 * @param {{ cooperativa: import('./puertos.mjs').Cooperativa, validaciones: import('./puertos.mjs').RepositorioValidaciones,
 *   validacion: import('./validacion.mjs').ValidacionAutomatica, registrar: import('./puertos.mjs').Registrar }} puertos
 */
export function crearVerificaciones({ cooperativa, validaciones, validacion, registrar }) {
  let enCurso = null;
  return {
    estado: async () => ({
      conectada: await cooperativa.disponible(),
      horas: validacion.turnos.horas,
      proxima: validacion.turnos.proximo().toISOString(),
      ultimas: await validaciones.ultimasVerificaciones(5),
    }),
    /** Dos pedidos a la vez comparten la misma ejecución. */
    async verificarAhora(actor) {
      enCurso ??= validacion.verificarConCooperativa('MANUAL').finally(() => (enCurso = null));
      const resultado = await enCurso;
      await registrar(actor, 'Verificación con la Cooperativa', resultado.completa ? 'Completa' : 'Sin respuesta completa', undefined, {
        datos: { consultadas: resultado.consultadas, nuevosSocios: resultado.nuevosSocios },
      });
      return resultado;
    },
  };
}
