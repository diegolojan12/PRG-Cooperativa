/** Apertura de cuenta (SUMA solo reenvía el formulario a la Cooperativa) y verificación a pedido. */
import { fail } from '../../../comun/entrada.mjs';
import { publicUser } from '../../accesos/dominio/acceso.mjs';

/**
 * @param {{ cooperativa: import('./puertos.mjs').Cooperativa, validaciones: import('./puertos.mjs').RepositorioValidaciones,
 *   validacion: import('./validacion.mjs').ValidacionAutomatica, registrar: import('./puertos.mjs').Registrar,
 *   esParticipante: (rol: object) => boolean }} puertos
 */
export function crearApertura({ cooperativa, validaciones, validacion, registrar, esParticipante }) {
  let enCurso = null;
  return {
    opciones: () => cooperativa.catalogo(),
    consultar: (id) => cooperativa.consultarSolicitud(id),
    /** @param usuario quien la pide desde su panel: los datos que lo identifican son los de su perfil. null si es pública */
    async solicitar(datos, usuario) {
      if (usuario) {
        if (!esParticipante(usuario.rolInfo)) fail('La apertura desde SUMA es para socios y referidos.', 403);
        if (publicUser(usuario).cuentaVerificada) fail('Tu cuenta de la Cooperativa ya está verificada.', 409);
        if (!usuario.cedula) fail('Primero registra tu cédula en Mi cuenta.', 409, { cedula: 'Regístrala en Mi cuenta.' });
        if (String(datos.cedula ?? '').trim() !== usuario.cedula)
          fail('Usa la cédula de tu perfil de SUMA.', 400, { cedula: 'Debe ser la misma que registraste en SUMA.' });
        if (String(datos.correo ?? '').trim().toLowerCase() !== usuario.correo)
          fail('Usa el correo de tu cuenta de SUMA.', 400, { correo: 'Debe ser el mismo correo con el que ingresas a SUMA.' });
      }
      return cooperativa.solicitarCuenta(datos);
    },
    verificaciones: async () => ({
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
