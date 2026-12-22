/** Una cuenta, una cédula y un celular pertenecen a un solo perfil. El bloqueo evita dos altas simultáneas. */
import { fail } from '../../../comun/entrada.mjs';

/** @param {{ cuentas: import('./puertos.mjs').RepositorioCuentas, cifrado: import('./puertos.mjs').Cifrado }} puertos */
export function crearUnicidad({ cuentas, cifrado }) {
  return {
    async validarCuentaDisponible(numero, tx) {
      if (await cuentas.cuentaEnUso(cifrado.cuentaIndice(numero) ?? numero, tx))
        fail('La cuenta ya está vinculada a otro perfil.', 409, { cuenta: 'Ingresa otra cuenta o consulta con soporte.' });
    },
    /** @returns {Promise<Record<string, string>>} el mensaje de cada dato que ya usa otro perfil */
    async contactoOcupado(correo, celular) {
      const [conCorreo, conCelular] = await Promise.all([
        cuentas.correoEnUso(cifrado.correoIndice(correo) ?? correo, null),
        cuentas.celularEnUso(cifrado.celularIndice(celular) ?? celular, null),
      ]);
      return {
        ...(conCorreo ? { correo: 'Este correo ya tiene una cuenta en SUMA.' } : {}),
        ...(conCelular ? { celular: 'Este celular ya está registrado en otra cuenta.' } : {}),
      };
    },
    cedulaRegistrada: (cedula) => cuentas.cedulaEnUso(cifrado.cedulaIndice(cedula) ?? cedula, null),
    async exigirCedulaLibre(cedula, usuarioId, tx) {
      if (await cuentas.cedulaEnUso(cifrado.cedulaIndice(cedula) ?? cedula, usuarioId, tx))
        fail('Esa cédula ya está registrada en SUMA.', 409, { cedula: 'Revisa el número, recupera tu cuenta o escribe a soporte.' });
    },
    /** @returns la huella del celular, para guardarla */
    async exigirCelularLibre(celular, usuarioId, tx, sugerencia = 'Escribe otro número.') {
      const indice = cifrado.celularIndice(celular);
      if (await cuentas.celularEnUso(indice ?? celular, usuarioId, tx)) fail('Ese celular ya está registrado.', 409, { celular: sugerencia });
      return indice;
    },
  };
}
