/** Código de 6 dígitos que confirma el correo al registrarse (RF-01) o al cambiarlo (HU-055). */
import { createHmac, randomBytes } from 'node:crypto';
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';
import { CodigoVerificacion } from '../dominio/acceso.mjs';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const CLAVE_LOCAL = randomBytes(32);
const seisDigitos = (codigo) => {
  if (typeof codigo !== 'string' || !/^\d{6}$/.test(codigo))
    throw errorDeDominio('Escribe los seis dígitos del correo.', 400, { codigo: 'Escribe un código de seis dígitos.' });
};

/**
 * @param {{ confirmaciones: import('./puertos.mjs').RepositorioConfirmaciones, transaccion: import('./puertos.mjs').Transaccion,
 *   huellaDato: (valor: string) => string | null }} puertos  huellaDato: firma con la clave del servidor, si hay una
 */
export function crearConfirmacionCorreo({ confirmaciones, transaccion, huellaDato }) {
  const firmar = (usuarioId, vence, codigo) => {
    const valor = 'confirmacion:' + usuarioId + ':' + vence + ':' + codigo;
    return huellaDato(valor) ?? createHmac('sha256', CLAVE_LOCAL).update(valor).digest('hex');
  };
  const emitir = (usuarioId, ahora) => {
    const codigo = CodigoVerificacion.segundoFactor();
    const vence = new Date(ahora + 10 * MINUTO).toISOString();
    return { codigo, vence, huella: firmar(usuarioId, vence, codigo) };
  };
  async function vigente(token, ahora, tx) {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw errorDeDominio('La solicitud venció. Inicia sesión para retomarla.', 400);
    const fila = await confirmaciones.vigente(CodigoVerificacion.huella(token), new Date(ahora).toISOString(), tx);
    if (!fila?.activo || fila.correoVerificado) throw errorDeDominio('La solicitud venció o ya se utilizó. Inicia sesión para continuar.', 400);
    return fila;
  }

  return {
    async iniciar(usuarioId, tx) {
      const ahora = Date.now();
      const token = CodigoVerificacion.token();
      const codigo = emitir(usuarioId, ahora);
      await confirmaciones.crear({
        usuarioId, token: CodigoVerificacion.huella(token), tokenExpira: new Date(ahora + 24 * HORA).toISOString(), huella: codigo.huella, vence: codigo.vence,
      }, tx);
      return { token, ...codigo };
    },
    /** Un nuevo token para retomar la confirmación al volver a ingresar. */
    async reanudar(usuarioId) {
      const token = CodigoVerificacion.token();
      return (await confirmaciones.nuevoToken(usuarioId, CodigoVerificacion.huella(token), new Date(Date.now() + 24 * HORA).toISOString())) ? token : null;
    },
    /** @returns el id de la persona confirmada, o false si el código no es válido */
    async confirmar(token, codigo) {
      const ahora = Date.now();
      seisDigitos(codigo);
      return transaccion(async (tx) => {
        const fila = await vigente(token, ahora, tx);
        const valido = fila.intentos < 5 &&
          new CodigoVerificacion(fila.huella, fila.vence).esValido(codigo, new Date(), (valor) => firmar(fila.usuarioId, fila.vence, valor));
        if (!valido) {
          await confirmaciones.fallar(fila.usuarioId, tx);
          return false;
        }
        await confirmaciones.confirmar(fila.usuarioId, tx);
        return fila.usuarioId;
      });
    },
    /** @param alEmitir (correo, codigo, tx) guarda el correo en la misma transacción que el código */
    async reenviar(token, alEmitir) {
      const ahora = Date.now();
      return transaccion(async (tx) => {
        const fila = await vigente(token, ahora, tx);
        const reenvios = JSON.parse(fila.reenvios).filter((fecha) => ahora - fecha < HORA);
        if (reenvios.length >= 3) throw errorDeDominio('Ya solicitaste tres reenvíos en la última hora. Intenta más tarde.', 429);
        reenvios.push(ahora);
        const codigo = emitir(fila.usuarioId, ahora);
        await confirmaciones.reemitir(fila.usuarioId, codigo, reenvios, tx);
        await alEmitir(fila.correo, codigo, tx);
        return codigo;
      });
    },

    /* ---------- HU-055: el correo nuevo solo reemplaza al actual con el código enviado a ese correo (10 min, 5 intentos) ---------- */
    async iniciarCambio(usuarioId, correoCifrado, correoIndice, tx) {
      const codigo = emitir('cambio:' + usuarioId, Date.now());
      await confirmaciones.pedirCambio(usuarioId, correoCifrado, correoIndice, codigo, tx);
      return codigo;
    },
    /** @returns el correo nuevo ya confirmado, o null si el código no es válido */
    async confirmarCambio(usuarioId, codigo, tx) {
      seisDigitos(codigo);
      const fila = await confirmaciones.cambio(usuarioId, tx);
      if (!fila) throw errorDeDominio('No tienes un cambio de correo pendiente.', 404);
      const valido = fila.intentos < 5 &&
        new CodigoVerificacion(fila.huella, fila.vence).esValido(codigo, new Date(), (valor) => firmar('cambio:' + usuarioId, fila.vence, valor));
      if (!valido) {
        await confirmaciones.fallarCambio(usuarioId, tx);
        return null;
      }
      await confirmaciones.olvidarCambio(usuarioId, tx);
      return { correo: fila.correo, correoIndice: fila.correoIndice };
    },
  };
}
